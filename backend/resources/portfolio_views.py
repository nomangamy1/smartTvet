import os
import uuid

from django.db import transaction
from django.db.models import Exists, OuterRef
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from PIL import Image, UnidentifiedImageError
from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from employment.teaching_access import trainer_assignments
from programmes.hod_views import hod_department
from .access import student_profile
from .learning_views import workspace
from .models import PortfolioEntry, PortfolioFile, PortfolioReview, UnitCompletionEvent
from employment.models import StudentModuleDeclaration

MAX_FILES = 10
MAX_FILE_BYTES = 10 * 1024 * 1024
MAX_TOTAL_BYTES = 50 * 1024 * 1024
IMAGE_FORMATS = {'.jpg': 'JPEG', '.jpeg': 'JPEG', '.png': 'PNG'}


def visible_portfolio(user):
    entries = PortfolioEntry.objects.filter(student__status='ACTIVE', student__user__is_active=True)
    if user.role_name == 'STUDENT':
        return entries.filter(student__user=user)
    if user.role_name == 'TRAINER':
        assigned = trainer_assignments(user).filter(schedule_id=OuterRef('schedule_id'), unit_id=OuterRef('unit_id'))
        return entries.filter(Exists(assigned))
    if user.role_name == 'HOD':
        return entries.filter(student__programme__department__staff_department=hod_department(user))
    raise PermissionDenied('Portfolios are restricted to students and assigned teaching staff.')


def entry_data(entry):
    return {
        'id': entry.pk, 'student_name': entry.student.user.get_full_name(),
        'admission_number': entry.student.admission_number, 'title': entry.title,
        'class_code': entry.schedule.class_group.code, 'module_number': entry.schedule.module.module_number,
        'module_name': entry.schedule.module.module_name, 'unit_code': entry.unit.unit_code,
        'unit_name': entry.unit.unit_name,
        'evidence_type': entry.evidence_type, 'assessment_date': entry.assessment_date,
        'description': entry.description, 'created_at': entry.created_at,
        'assessment_title': entry.assessment.title if entry.assessment_id else None,
        'criteria': [{'id': item.pk, 'code': item.code, 'statement': item.statement,
                      'source_reference': item.source_reference} for item in entry.criteria.all()],
        'files': [{'id': item.pk, 'name': item.file_name, 'url': f'/learning/portfolio/files/{item.pk}/'}
                  for item in entry.files.all()],
        'reviews': [{'id': review.pk, 'author': review.author.get_full_name(), 'comment': review.comment,
                     'created_at': review.created_at,
                     'criteria': [{'id': item.pk, 'code': item.code} for item in review.criteria.all()]}
                    for review in entry.reviews.all()],
    }


def portfolio_queryset(user):
    return visible_portfolio(user).select_related(
        'student__user', 'schedule__class_group', 'schedule__module', 'unit', 'assessment',
    ).prefetch_related('files', 'criteria', 'reviews__author', 'reviews__criteria')


class PortfolioHistoryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response([entry_data(entry) for entry in portfolio_queryset(request.user)])


class PortfolioSearchInput(serializers.Serializer):
    admission_number = serializers.CharField(max_length=50)
    class_code = serializers.CharField(max_length=20)
    unit_code = serializers.CharField(max_length=30)


class PortfolioSearchView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role_name not in ('TRAINER', 'HOD'):
            raise PermissionDenied('Portfolio search is restricted to teaching staff.')
        serializer = PortfolioSearchInput(data=request.query_params)
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data
        entries = portfolio_queryset(request.user).filter(
            student__admission_number__iexact=values['admission_number'],
            schedule__class_group__code__iexact=values['class_code'],
            unit__unit_code__iexact=values['unit_code'],
        )
        response = Response([entry_data(entry) for entry in entries])
        response['Cache-Control'] = 'private, no-store'
        return response


class PortfolioClassSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, schedule_id, unit_id):
        if request.user.role_name not in ('TRAINER', 'HOD'):
            raise PermissionDenied('Portfolio summaries are restricted to teaching staff.')
        schedule, unit = workspace(request.user, schedule_id, unit_id)
        students = (
            StudentModuleDeclaration.objects
            .filter(schedule=schedule, declared_units=unit, student__status='ACTIVE', student__user__is_active=True)
            .select_related('student__user')
            .distinct()
        )
        assessments = list(unit.unit_assessments.filter(schedule=schedule).values_list('pk', flat=True))
        summary = {'total': 0, 'fully_uploaded': 0, 'partially_uploaded': 0, 'missing': 0}
        attention = []

        for declaration in students:
            student = declaration.student
            summary['total'] += 1
            entries = PortfolioEntry.objects.filter(
                student=student,
                schedule=schedule,
                unit=unit,
            ).prefetch_related('files')
            entries_with_files = [entry for entry in entries if entry.files.exists()]

            if assessments:
                covered = {
                    entry.assessment_id
                    for entry in entries_with_files
                    if entry.assessment_id in assessments
                }
                if covered and len(covered) == len(set(assessments)):
                    status_name = 'fully_uploaded'
                elif entries_with_files or entries.exists():
                    status_name = 'partially_uploaded'
                else:
                    status_name = 'missing'
            elif entries_with_files:
                status_name = 'fully_uploaded'
            elif entries.exists():
                status_name = 'partially_uploaded'
            else:
                status_name = 'missing'

            summary[status_name] += 1
            if status_name != 'fully_uploaded':
                attention.append({
                    'student_id': student.pk,
                    'admission_number': student.admission_number,
                    'full_name': student.user.get_full_name(),
                    'status': status_name,
                })

        total = summary['total']
        for key in ('fully_uploaded', 'partially_uploaded', 'missing'):
            summary[f'{key}_percent'] = round((summary[key] * 100.0 / total), 1) if total else 0.0

        return Response({
            'schedule_id': schedule.pk,
            'unit_id': unit.pk,
            'unit_code': unit.unit_code,
            'unit_name': unit.unit_name,
            'summary': summary,
            'needs_attention': attention,
        })


class UnitCompletionView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, schedule_id, unit_id):
        schedule, unit = workspace(request.user, schedule_id, unit_id)
        event = UnitCompletionEvent.objects.filter(schedule=schedule, unit=unit).select_related('author').first()
        return Response({
            'completed': event.completed if event else False,
            'updated_by': event.author.get_full_name() if event else None,
            'updated_at': event.created_at if event else None,
        })

    def post(self, request, schedule_id, unit_id):
        if request.user.role_name not in ('TRAINER', 'HOD'):
            raise PermissionDenied('Only assigned teaching staff can change unit completion.')
        schedule, unit = workspace(request.user, schedule_id, unit_id)
        serializer = UnitCompletionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        event = UnitCompletionEvent.objects.create(
            schedule=schedule, unit=unit, author=request.user, **serializer.validated_data,
        )
        return Response({'completed': event.completed, 'updated_by': request.user.get_full_name(),
                         'updated_at': event.created_at})


class UnitCompletionSerializer(serializers.Serializer):
    completed = serializers.BooleanField()


class PortfolioInputSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=200)
    evidence_type = serializers.ChoiceField(choices=PortfolioEntry.TYPES)
    assessment_date = serializers.DateField(required=False, allow_null=True)
    description = serializers.CharField(max_length=10000, required=False, allow_blank=True)
    files = serializers.ListField(child=serializers.FileField(), min_length=1, max_length=MAX_FILES)

    def validate_files(self, files):
        if sum(item.size for item in files) > MAX_TOTAL_BYTES:
            raise serializers.ValidationError('The combined files must be no larger than 50 MiB.')
        for item in files:
            if item.size > MAX_FILE_BYTES:
                raise serializers.ValidationError('Each file must be no larger than 10 MiB.')
            if len(item.name) > 255:
                raise serializers.ValidationError('File names must not exceed 255 characters.')
            extension = os.path.splitext(item.name)[1].lower()
            if extension == '.pdf':
                valid = item.read(5) == b'%PDF-'
            elif extension in IMAGE_FORMATS:
                try:
                    with Image.open(item) as image:
                        valid = image.format == IMAGE_FORMATS[extension]
                        image.verify()
                except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
                    valid = False
            else:
                valid = False
            item.seek(0)
            if not valid:
                raise serializers.ValidationError('Upload valid JPEG, PNG or PDF files only.')
        return files


class PortfolioListCreateView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def get(self, request, schedule_id, unit_id):
        workspace(request.user, schedule_id, unit_id)
        entries = portfolio_queryset(request.user).filter(schedule_id=schedule_id, unit_id=unit_id)
        return Response([entry_data(entry) for entry in entries])

    def post(self, request, schedule_id, unit_id):
        if request.user.role_name != 'STUDENT':
            raise PermissionDenied('Only students can upload their own portfolio evidence.')
        schedule, unit = workspace(request.user, schedule_id, unit_id)
        student = student_profile(request.user)
        data = {key: request.data[key] for key in ('title', 'evidence_type', 'assessment_date', 'description')
                if key in request.data}
        data['files'] = request.FILES.getlist('files')
        serializer = PortfolioInputSerializer(data=data)
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data
        files = values.pop('files')
        saved = []
        try:
            with transaction.atomic():
                entry = PortfolioEntry.objects.create(student=student, schedule=schedule, unit=unit, **values)
                for upload in files:
                    original_name = upload.name
                    upload.name = f'{uuid.uuid4().hex}{os.path.splitext(original_name)[1].lower()}'
                    item = PortfolioFile(entry=entry, file_name=original_name)
                    item.file.save(upload.name, upload, save=False)
                    saved.append((item.file.storage, item.file.name))
                    item.save()
        except Exception:
            for storage, name in saved:
                storage.delete(name)
            raise
        return Response(entry_data(entry), status=status.HTTP_201_CREATED)


class PortfolioReviewSerializer(serializers.Serializer):
    comment = serializers.CharField(max_length=10000, allow_blank=True, required=False)
    criteria = serializers.ListField(child=serializers.IntegerField(min_value=1), required=False, default=list)


class PortfolioReviewView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if request.user.role_name not in ('TRAINER', 'HOD'):
            raise PermissionDenied('Only assigned teaching staff can review evidence.')
        entry = get_object_or_404(visible_portfolio(request.user), pk=pk)
        serializer = PortfolioReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        criteria_ids = serializer.validated_data.pop('criteria')
        allowed = set(entry.criteria.values_list('pk', flat=True))
        if len(set(criteria_ids)) != len(criteria_ids) or not set(criteria_ids).issubset(allowed):
            raise serializers.ValidationError({'criteria': 'Choose only criteria linked to this evidence.'})
        review = PortfolioReview.objects.create(entry=entry, author=request.user, **serializer.validated_data)
        review.criteria.set(criteria_ids)
        return Response(entry_data(entry), status=status.HTTP_201_CREATED)


class PortfolioFileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        item = get_object_or_404(PortfolioFile.objects.filter(entry__in=visible_portfolio(request.user)), pk=pk)
        response = FileResponse(item.file.open('rb'), as_attachment=True, filename=item.file_name)
        response['Cache-Control'] = 'private, no-store'
        response['X-Content-Type-Options'] = 'nosniff'
        return response
