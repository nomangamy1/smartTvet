import os
import re
import uuid

from django.utils import timezone
from pypdf import PdfReader
from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from employment.models import TimetableLesson
from .learning_views import workspace
from .models import SessionPlan, UnitLearningPlan


MAX_PLAN_BYTES = 10 * 1024 * 1024


def extract_objectives(text):
    lines = [re.sub(r'\s+', ' ', line).strip(' -*•\t') for line in text.splitlines()]
    candidates = []
    for line in lines:
        if not line:
            continue
        if re.match(r'(?i)^(unit\s+)?(learning\s+)?objective(s)?[:\-]?', line) or re.search(
            r'(?i)\b(by the end|learner should|students should|will be able to|session objective)\b', line
        ):
            cleaned = re.sub(r'(?i)^(unit\s+)?(learning\s+)?objectives?\s*[:\-]?\s*', '', line)
            if len(cleaned) >= 8:
                candidates.append(cleaned[:500])
    if not candidates:
        candidates = [line[:500] for line in lines if len(line) >= 20][:5]
    unique = []
    for item in candidates:
        if item not in unique:
            unique.append(item)
    return unique[:5]


def extract_pdf_text(upload):
    upload.seek(0)
    reader = PdfReader(upload)
    pages = []
    for page in reader.pages:
        pages.append(page.extract_text() or '')
    return '\n'.join(pages).strip()


class LearningPlanUploadSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=200)
    file = serializers.FileField()

    def validate_file(self, upload):
        if upload.size > MAX_PLAN_BYTES:
            raise serializers.ValidationError('The learning plan must be no larger than 10 MiB.')
        if os.path.splitext(upload.name)[1].lower() != '.pdf':
            raise serializers.ValidationError('Upload a PDF learning plan.')
        upload.seek(0)
        if upload.read(5) != b'%PDF-':
            raise serializers.ValidationError('Upload a valid PDF learning plan.')
        upload.seek(0)
        return upload


class LearningPlanView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def get(self, request, schedule_id, unit_id):
        schedule, unit = workspace(request.user, schedule_id, unit_id)
        plan = UnitLearningPlan.objects.filter(schedule=schedule, unit=unit).first()
        plans = SessionPlan.objects.filter(schedule=schedule, unit=unit).select_related(
            'lesson', 'learning_plan', 'reviewed_by'
        )
        return Response({
            'learning_plan': {
                'id': plan.pk,
                'title': plan.title,
                'file_name': plan.file_name,
                'objectives': plan.objectives,
                'generated_at': plan.generated_at,
            } if plan else None,
            'session_plans': [{
                'id': item.pk,
                'lesson_id': item.lesson_id,
                'weekday': item.lesson.weekday,
                'starts_at': item.lesson.starts_at,
                'ends_at': item.lesson.ends_at,
                'venue': item.lesson.venue,
                'title': item.title,
                'objectives': item.objectives,
                'content': item.content,
                'status': item.status,
                'approved_at': item.approved_at,
                'sent_at': item.sent_at,
            } for item in plans],
        })

    def post(self, request, schedule_id, unit_id):
        if request.user.role_name not in ('TRAINER', 'HOD'):
            raise PermissionDenied('Only trainers and HODs can upload learning plans.')
        schedule, unit = workspace(request.user, schedule_id, unit_id)
        serializer = LearningPlanUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        upload = serializer.validated_data['file']
        text = extract_pdf_text(upload)
        objectives = extract_objectives(text)
        original_name = upload.name
        upload.name = f'{uuid.uuid4().hex}.pdf'

        plan = UnitLearningPlan.objects.create(
            schedule=schedule,
            unit=unit,
            title=serializer.validated_data['title'],
            file_name=original_name,
            source_text=text,
            objectives=objectives,
            uploaded_by=request.user,
        )
        plan.file.save(upload.name, upload, save=True)

        lessons = TimetableLesson.objects.filter(
            timetable__published=True,
            class_group=schedule.class_group,
            unit=unit,
        )
        generated = []
        for lesson in lessons:
            content = (
                f'{plan.title}\n\n'
                f'Session objectives:\n' + '\n'.join(f'- {item}' for item in objectives)
                + '\n\nSource: uploaded learning plan. Review before delivery.'
            )
            session_plan, _ = SessionPlan.objects.update_or_create(
                lesson=lesson,
                defaults={
                    'schedule': schedule,
                    'unit': unit,
                    'learning_plan': plan,
                    'title': f'{unit.unit_name} session',
                    'objectives': objectives,
                    'content': content,
                },
            )
            generated.append(session_plan.pk)
        return Response({
            'learning_plan_id': plan.pk,
            'objectives': objectives,
            'generated_session_plan_ids': generated,
        }, status=status.HTTP_201_CREATED)


class SessionPlanApproveView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, schedule_id, unit_id, pk):
        if request.user.role_name not in ('TRAINER', 'HOD'):
            raise PermissionDenied('Only trainers and HODs can approve session plans.')
        schedule, unit = workspace(request.user, schedule_id, unit_id)
        session_plan = SessionPlan.objects.filter(
            pk=pk,
            schedule=schedule,
            unit=unit,
        ).first()
        if not session_plan:
            return Response({'error': 'Session plan not found.'}, status=404)
        if session_plan.status == 'SENT':
            return Response({'error': 'Sent session plans cannot be changed.'}, status=400)
        session_plan.status = 'APPROVED'
        session_plan.reviewed_by = request.user
        session_plan.approved_at = timezone.now()
        session_plan.save(update_fields=['status', 'reviewed_by', 'approved_at', 'updated_at'])
        return Response({
            'id': session_plan.pk,
            'status': session_plan.status,
            'approved_at': session_plan.approved_at,
        })
