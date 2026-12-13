import csv
import io
import re
from datetime import datetime, timedelta
from hashlib import sha256
from io import BytesIO
import json

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.parsers import MultiPartParser, FormParser
from django.db.models import Exists, OuterRef

from accounts.models import Department, User
from assessment.models import CDACCUnit
from programmes.hod_views import hod_department
from programmes.models import ClassGroup
from .models import DepartmentTimetable, TimetableLesson, TrainerAlias, LearningPlan, SessionPlan, ModuleSchedule
from .teaching_access import trainer_assignments
from .timetable_grid import extract_grid

DAYS = ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')
HEADER = 'Day | Start | End | Class | Unit | Trainer | Venue'
MAX_PDF_BYTES = 3 * 1024 * 1024
MAX_ALIAS_CSV_BYTES = 1024 * 1024


def normalized_alias(value):
    return re.sub(r'[^a-z0-9]', '', str(value).casefold())


def match_trainer_alias(source_text, department):
    aliases = list(TrainerAlias.objects.filter(
        department=department,
        trainer__is_active=True,
        trainer__role__name='TRAINER',
    ).select_related('trainer'))
    normalized_source = normalized_alias(source_text)
    matches = []
    seen = set()
    for alias in aliases:
        forms = (
            normalized_alias(alias.shortform),
            normalized_alias(alias.name),
            normalized_alias(alias.trainer.get_full_name()),
            normalized_alias(alias.trainer.email.split('@', 1)[0]),
        )
        if any(form and len(form) >= 2 and form in normalized_source for form in forms):
            if alias.trainer_id not in seen:
                seen.add(alias.trainer_id)
                matches.append(alias)
    if len(matches) == 1:
        return matches[0].trainer.email
    return ''


class TimetableRowSerializer(serializers.Serializer):
    day = serializers.ChoiceField(choices=DAYS)
    start = serializers.TimeField(format='%H:%M', input_formats=['%H:%M'])
    end = serializers.TimeField(format='%H:%M', input_formats=['%H:%M'])
    class_code = serializers.CharField(max_length=20)
    unit_code = serializers.CharField(max_length=30)
    trainer_email = serializers.EmailField()
    venue = serializers.CharField(max_length=150)

    def validate(self, attrs):
        if attrs['end'] <= attrs['start']:
            raise ValidationError({'end': 'End time must be after start time.'})
        department = self.context['department']
        groups = list(ClassGroup.objects.filter(
            intake__programme__department__staff_department=department,
            code__iexact=attrs['class_code'], is_active=True,
        )[:2])
        if len(groups) != 1:
            raise ValidationError({'class_code': 'Class code must uniquely match an active class in your department.'})
        group = groups[0]
        units = list(CDACCUnit.objects.filter(
            programme=group.intake.programme, unit_code__iexact=attrs['unit_code'], is_active=True,
        )[:2])
        if len(units) != 1:
            raise ValidationError({'unit_code': 'Unit code must uniquely match an active unit in the class programme.'})
        unit = units[0]
        trainers = list(User.objects.filter(
            email__iexact=attrs['trainer_email'], department=department, is_active=True,
            role__name__in=['TRAINER', 'HOD'],
        )[:2])
        if len(trainers) != 1 or (trainers[0].role_name == 'HOD' and department.hod_id != trainers[0].id):
            raise ValidationError({'trainer_email': 'Email must uniquely match an active trainer or assigned HOD in your department.'})
        trainer = trainers[0]
        if trainer.role_name == 'TRAINER' and not trainer_assignments(trainer).filter(
            schedule__class_group=group, unit=unit,
        ).exists():
            raise ValidationError({'trainer_email': 'Assign this trainer to the class and unit before publishing.'})
        attrs.update(group=group, unit=unit, trainer=trainer)
        return attrs


class PublishTimetableSerializer(serializers.Serializer):
    starts_on = serializers.DateField()
    ends_on = serializers.DateField()
    rows = TimetableRowSerializer(many=True, allow_empty=False, max_length=500)
    confirmed_conflicts = serializers.ListField(child=serializers.CharField(), required=False, default=list)

    def validate(self, attrs):
        if attrs['ends_on'] < attrs['starts_on']:
            raise ValidationError({'ends_on': 'The end date must be on or after the start date.'})
        for index, row in enumerate(attrs['rows']):
            for other in attrs['rows'][:index]:
                if (row['group'].pk == other['group'].pk and row['day'] == other['day']
                        and row['start'] < other['end'] and other['start'] < row['end']):
                    same_lesson = (
                        row['start'] == other['start'] and row['end'] == other['end']
                        and row['unit'].pk == other['unit'].pk and row['venue'] == other['venue']
                    )
                    if not same_lesson:
                        raise ValidationError({'rows': f'Rows for {row["group"].code} overlap on {row["day"]}.'})
                    if row['trainer'].pk == other['trainer'].pk:
                        raise ValidationError({'rows': f'Duplicate trainer for {row["group"].code} on {row["day"]}.'})
        return attrs


def timetable_conflicts(data):
    conflicts = []
    for index, row in enumerate(data['rows']):
        for other_index, other in enumerate(data['rows'][:index]):
            if (row['day'] != other['day'] or row['start'] >= other['end']
                    or other['start'] >= row['end'] or row['group'].pk == other['group'].pk):
                continue
            kinds = []
            if row['trainer'].pk == other['trainer'].pk:
                kinds.append(('trainer', row['trainer'].get_full_name() or row['trainer'].email))
            if ' '.join(row['venue'].split()).casefold() == ' '.join(other['venue'].split()).casefold():
                kinds.append(('venue', row['venue']))
            for kind, label in kinds:
                fingerprint = [
                    str(data['starts_on']), str(data['ends_on']), kind, other_index, index,
                    *[[
                        item['day'], str(item['start']), str(item['end']), item['group'].pk,
                        item['unit'].pk, item['trainer'].pk, item['venue'],
                    ] for item in (other, row)],
                ]
                conflicts.append({
                    'id': sha256(json.dumps(fingerprint).encode()).hexdigest(),
                    'kind': kind,
                    'rows': [other_index + 1, index + 1],
                    'detail': f'{kind.title()} {label}: rows {other_index + 1} and {index + 1} overlap on {row["day"]}.',
                })
    return conflicts


class TimetableValidateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        department = hod_department(request.user)
        serializer = PublishTimetableSerializer(data=request.data, context={'department': department})
        serializer.is_valid(raise_exception=True)
        return Response({'conflicts': timetable_conflicts(serializer.validated_data)})


class TimetablePreviewView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        department = hod_department(request.user)
        upload = request.FILES.get('file')
        if not upload or upload.size > MAX_PDF_BYTES or not upload.name.lower().endswith('.pdf'):
            raise ValidationError({'file': 'Upload a PDF no larger than 3 MB.'})
        content = upload.read()
        if not content.startswith(b'%PDF-'):
            raise ValidationError({'file': 'The file is not a PDF.'})
        try:
            from pypdf import PdfReader
            from pypdf.errors import PdfReadError
        except ImportError:
            return Response({'detail': 'PDF import is unavailable until the backend dependencies are installed.'}, status=503)
        try:
            pdf = PdfReader(BytesIO(content), strict=True)
            if pdf.is_encrypted or len(pdf.pages) > 20:
                raise ValidationError({'file': 'Encrypted PDFs and PDFs over 20 pages are not supported.'})
            text = '\n'.join(page.extract_text() or '' for page in pdf.pages)
        except (PdfReadError, ValueError, UnicodeDecodeError) as exc:
            raise ValidationError({'file': 'Could not read this PDF. Use an unencrypted text-based PDF.'}) from exc
        if len(text) > 100000:
            raise ValidationError({'file': 'PDF text exceeds the import limit.'})
        lines = [line.strip() for line in text.splitlines() if line.strip()]
        rows = []
        if HEADER in lines:
            for line in lines:
                if line in (HEADER, 'SMARTTVET WEEKLY TIMETABLE'):
                    continue
                fields = [part.strip() for part in line.split('|')]
                if len(fields) != 7:
                    raise ValidationError({'file': f'Could not read a timetable row: {line[:120]}. No rows were imported.'})
                row = dict(zip(('day', 'start', 'end', 'class_code', 'unit_code', 'trainer_email', 'venue'), fields))
                rows.append({'values': row})
        else:
            try:
                rows = extract_grid(pdf)
            except (PdfReadError, ValueError, UnicodeDecodeError) as exc:
                raise ValidationError({'file': 'Could not read the PDF grid.'}) from exc
        for row in rows:
            if not row['values'].get('trainer_email') and row.get('source', {}).get('text'):
                matched_email = match_trainer_alias(row['source']['text'], department)
                if matched_email:
                    row['values']['trainer_email'] = matched_email
            serializer = TimetableRowSerializer(data=row['values'], context={'department': department})
            serializer.is_valid()
            row['errors'] = serializer.errors
        if not rows or len(rows) > 500:
            raise ValidationError({'file': 'The PDF must contain between 1 and 500 timetable rows.'})
        return Response({'rows': rows})


class TimetablePublishView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        department = hod_department(request.user)
        department = Department.objects.select_for_update().get(pk=department.pk)
        if not department.is_active or department.hod_id != request.user.pk:
            raise PermissionDenied('You must be the assigned HOD of an active department.')
        serializer = PublishTimetableSerializer(data=request.data, context={'department': department})
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        conflicts = timetable_conflicts(data)
        confirmed = set(data['confirmed_conflicts'])
        if any(conflict['id'] not in confirmed for conflict in conflicts):
            return Response({
                'detail': 'Review and confirm every trainer and venue clash before publishing.',
                'conflicts': conflicts,
            }, status=status.HTTP_400_BAD_REQUEST)
        overlaps = DepartmentTimetable.objects.filter(
            department=department, published=True, starts_on__lte=data['ends_on'], ends_on__gte=data['starts_on'],
        )
        if overlaps.exclude(starts_on=data['starts_on'], ends_on=data['ends_on']).exists():
            raise ValidationError('The dates overlap another published term. Use the same dates to replace it.')
        overlaps.update(published=False)
        timetable = DepartmentTimetable.objects.create(
            department=department, starts_on=data['starts_on'], ends_on=data['ends_on'], published_by=request.user,
        )
        TimetableLesson.objects.bulk_create([
            TimetableLesson(
                timetable=timetable, class_group=row['group'], unit=row['unit'], trainer=row['trainer'],
                weekday=DAYS.index(row['day']), starts_at=row['start'], ends_at=row['end'], venue=row['venue'],
            ) for row in data['rows']
        ])
        from accounts.models import notify
        notified_users = set()
        for row in data['rows']:
            for student in row['group'].students.filter(status='ACTIVE', user__is_active=True):
                key = ('student', student.user_id)
                if key not in notified_users:
                    notified_users.add(key)
                    notify(
                        recipient=student.user,
                        title='Timetable published',
                        body=f'A new timetable is available for {row["group"].code}.',
                        notif_type='GENERAL',
                        link='/dashboard/timetable',
                    )
            key = ('trainer', row['trainer'].id)
            if key not in notified_users:
                notified_users.add(key)
                notify(
                    recipient=row['trainer'],
                    title='Teaching timetable published',
                    body=f'Your lessons are available for {row["group"].code}.',
                    notif_type='GENERAL',
                    link='/dashboard/timetable',
                )
        return Response({'id': timetable.id, 'message': 'Timetable published.'}, status=status.HTTP_201_CREATED)


class TrainerAliasView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        department = hod_department(request.user)
        aliases = TrainerAlias.objects.filter(department=department).select_related('trainer').order_by('shortform')
        return Response([
            {
                'id': item.id,
                'name': item.name,
                'shortform': item.shortform,
                'email': item.trainer.email,
                'trainer_name': item.trainer.get_full_name(),
            }
            for item in aliases
        ])

    def post(self, request):
        department = hod_department(request.user)
        upload = request.FILES.get('file')
        if not upload:
            raise ValidationError({'file': 'Upload a CSV file.'})
        if upload.size > MAX_ALIAS_CSV_BYTES:
            raise ValidationError({'file': 'CSV must be no larger than 1 MB.'})
        if not upload.name.lower().endswith('.csv'):
            raise ValidationError({'file': 'Upload a .csv file.'})

        try:
            text = upload.read().decode('utf-8-sig')
        except UnicodeDecodeError as exc:
            raise ValidationError({'file': 'CSV must use UTF-8 encoding.'}) from exc

        reader = csv.DictReader(io.StringIO(text))
        headers = [str(header).strip().lower() for header in (reader.fieldnames or [])]
        if not {'name', 'shortform', 'email'}.issubset(set(headers)):
            raise ValidationError({'file': 'CSV headers must include name,shortform,email.'})

        records = []
        errors = []
        for row_number, row in enumerate(reader, start=2):
            normalized = {str(key).strip().lower(): str(value).strip() for key, value in row.items() if key}
            name = normalized.get('name', '')
            shortform = normalized.get('shortform', '')
            email = normalized.get('email', '').lower()
            if not name or not shortform or not email:
                errors.append(f'Row {row_number}: name, shortform and email are required.')
                continue
            trainer = User.objects.filter(
                email__iexact=email,
                department=department,
                is_active=True,
                role__name='TRAINER',
            ).first()
            if not trainer:
                errors.append(f'Row {row_number}: {email} is not an active trainer in this department.')
                continue
            records.append((name, shortform, trainer))
        if errors:
            raise ValidationError({'errors': errors})

        imported = 0
        with transaction.atomic():
            for name, shortform, trainer in records:
                alias = TrainerAlias.objects.filter(
                    department=department,
                    shortform__iexact=shortform,
                ).first()
                if alias:
                    alias.trainer = trainer
                    alias.name = name
                    alias.shortform = shortform
                    alias.save(update_fields=['trainer', 'name', 'shortform'])
                else:
                    TrainerAlias.objects.create(
                        department=department,
                        trainer=trainer,
                        name=name,
                        shortform=shortform,
                    )
                imported += 1
        return Response({
            'message': f'{imported} trainer alias record(s) imported.',
            'imported': imported,
        }, status=status.HTTP_200_OK)


class TrainerAliasDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, pk):
        department = hod_department(request.user)
        alias = TrainerAlias.objects.filter(pk=pk, department=department).first()
        if not alias:
            raise ValidationError({'alias': 'Trainer alias not found.'})
        alias.delete()
        return Response({'message': 'Trainer alias removed.'})


class TimetableOptionsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        department = hod_department(request.user)
        classes = ClassGroup.objects.filter(
            intake__programme__department__staff_department=department, is_active=True,
        ).select_related('intake__programme')
        units = CDACCUnit.objects.filter(programme__department__staff_department=department, is_active=True)
        trainers = User.objects.filter(department=department, is_active=True, role__name='TRAINER')
        return Response({
            'classes': [{'code': group.code, 'programme': group.intake.programme.name} for group in classes],
            'units': [{'code': unit.unit_code, 'name': unit.unit_name, 'programme_id': unit.programme_id} for unit in units],
            'trainers': [{'email': user.email, 'name': user.get_full_name()} for user in [*trainers, request.user]],
        })


class DepartmentTimetableSearchView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        department = hod_department(request.user)
        lessons = TimetableLesson.objects.filter(
            timetable__published=True,
            timetable__department=department,
        ).select_related(
            'timetable', 'class_group', 'unit', 'trainer'
        )

        q = request.query_params.get('q', '').strip()
        trainer_email = request.query_params.get('trainer', '').strip()
        class_code = request.query_params.get('class_code', '').strip()
        unit_code = request.query_params.get('unit_code', '').strip()

        if q:
            from django.db.models import Q
            lessons = lessons.filter(
                Q(trainer__email__icontains=q)
                | Q(trainer__first_name__icontains=q)
                | Q(trainer__last_name__icontains=q)
                | Q(class_group__code__icontains=q)
                | Q(unit__unit_code__icontains=q)
                | Q(unit__unit_name__icontains=q)
                | Q(venue__icontains=q)
            )
        if trainer_email:
            lessons = lessons.filter(trainer__email__iexact=trainer_email)
        if class_code:
            lessons = lessons.filter(class_group__code__iexact=class_code)
        if unit_code:
            lessons = lessons.filter(unit__unit_code__iexact=unit_code)

        lessons = lessons.order_by('weekday', 'starts_at', 'class_group__code', 'unit__unit_code')

        trainer_stats = {}
        class_stats = {}
        unit_stats = {}
        result = []
        for lesson in lessons:
            trainer = lesson.trainer
            class_code_value = lesson.class_group.code
            unit_code_value = lesson.unit.unit_code

            trainer_stats.setdefault(trainer.id, {
                'id': trainer.id,
                'name': trainer.get_full_name(),
                'email': trainer.email,
                'unit_codes': set(),
                'class_codes': set(),
                'lesson_count': 0,
            })
            trainer_stats[trainer.id]['unit_codes'].add(unit_code_value)
            trainer_stats[trainer.id]['class_codes'].add(class_code_value)
            trainer_stats[trainer.id]['lesson_count'] += 1

            class_stats.setdefault(class_code_value, {
                'code': class_code_value,
                'unit_codes': set(),
                'trainer_emails': set(),
                'lesson_count': 0,
            })
            class_stats[class_code_value]['unit_codes'].add(unit_code_value)
            class_stats[class_code_value]['trainer_emails'].add(trainer.email)
            class_stats[class_code_value]['lesson_count'] += 1

            unit_stats.setdefault(unit_code_value, {
                'code': unit_code_value,
                'name': lesson.unit.unit_name,
                'class_codes': set(),
                'trainer_emails': set(),
                'lesson_count': 0,
            })
            unit_stats[unit_code_value]['class_codes'].add(class_code_value)
            unit_stats[unit_code_value]['trainer_emails'].add(trainer.email)
            unit_stats[unit_code_value]['lesson_count'] += 1

            offset = (lesson.weekday - lesson.timetable.starts_on.weekday()) % 7
            date = lesson.timetable.starts_on + timedelta(days=offset)
            result.append({
                'day': DAYS[lesson.weekday],
                'date': date.isoformat(),
                'start': lesson.starts_at.strftime('%H:%M'),
                'end': lesson.ends_at.strftime('%H:%M'),
                'class_code': class_code_value,
                'unit_code': unit_code_value,
                'unit_name': lesson.unit.unit_name,
                'trainer_name': trainer.get_full_name(),
                'trainer_email': trainer.email,
                'venue': lesson.venue,
            })

        def serialize_stats(items, set_fields):
            serialized = []
            for item in items.values():
                row = dict(item)
                for field in set_fields:
                    row[field] = sorted(row[field])
                serialized.append(row)
            return serialized

        return Response({
            'lessons': result,
            'trainers': serialize_stats(trainer_stats, ('unit_codes', 'class_codes')),
            'classes': serialize_stats(class_stats, ('unit_codes', 'trainer_emails')),
            'units': serialize_stats(unit_stats, ('class_codes', 'trainer_emails')),
        })


class LearningPlanView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def get(self, request):
        if request.user.role_name not in ('TRAINER', 'HOD'):
            raise PermissionDenied('Only trainers and HODs can view learning plans.')
        plans = LearningPlan.objects.select_related(
            'schedule', 'unit', 'uploaded_by'
        )
        schedule_id = request.query_params.get('schedule')
        unit_id = request.query_params.get('unit')
        if schedule_id:
            plans = plans.filter(schedule_id=schedule_id)
        if unit_id:
            plans = plans.filter(unit_id=unit_id)
        if request.user.role_name == 'TRAINER':
            from .teaching_access import trainer_assignments
            assigned = trainer_assignments(request.user)
            plans = plans.filter(
                schedule__in=assigned.values('schedule'),
                unit_id__in=assigned.values('unit'),
            )
        else:
            department = hod_department(request.user)
            plans = plans.filter(
                schedule__class_group__intake__programme__department__staff_department=department
            )
        return Response([
            {
                'id': plan.id,
                'title': plan.title,
                'file_name': plan.file_name,
                'objectives': plan.objectives,
                'reviewed': plan.reviewed,
                'uploaded_at': plan.uploaded_at,
                'schedule': plan.schedule_id,
                'unit': plan.unit_id,
            }
            for plan in plans.order_by('-uploaded_at')
        ])

    def post(self, request):
        if request.user.role_name not in ('TRAINER', 'HOD'):
            raise PermissionDenied('Only trainers and HODs can upload learning plans.')
        schedule_id = request.data.get('schedule')
        unit_id = request.data.get('unit')
        title = str(request.data.get('title', '')).strip()
        upload = request.FILES.get('file')
        if not schedule_id or not unit_id or not title or not upload:
            raise ValidationError({'detail': 'Schedule, unit, title and file are required.'})
        if upload.size > 10 * 1024 * 1024:
            raise ValidationError({'file': 'The learning plan must be no larger than 10 MB.'})
        if not upload.name.lower().endswith('.pdf'):
            raise ValidationError({'file': 'Upload a text-based PDF learning plan.'})

        schedule = get_object_or_404(ModuleSchedule, pk=schedule_id)
        unit = get_object_or_404(schedule.assigned_units, pk=unit_id)
        if request.user.role_name == 'TRAINER':
            from .teaching_access import trainer_assignments
            if not trainer_assignments(request.user).filter(schedule=schedule, unit=unit).exists():
                raise PermissionDenied('You are not assigned to this class and unit.')
        else:
            department = hod_department(request.user)
            if schedule.class_group.intake.programme.department.staff_department_id != department.pk:
                raise PermissionDenied('This schedule is outside your department.')

        extracted = ''
        try:
            from pypdf import PdfReader
            reader = PdfReader(upload, strict=True)
            extracted = '\n'.join(page.extract_text() or '' for page in reader.pages[:20])
        except Exception as exc:
            raise ValidationError({'file': 'Could not read the PDF text.'}) from exc

        objectives = []
        for line in extracted.splitlines():
            clean = re.sub(r'^[\s•\-0-9.)]+', '', line).strip()
            if clean and ('objective' in clean.casefold() or len(clean) < 180):
                if clean not in objectives:
                    objectives.append(clean)
            if len(objectives) >= 8:
                break

        plan = LearningPlan.objects.create(
            schedule=schedule,
            unit=unit,
            title=title,
            file=upload,
            file_name=upload.name,
            extracted_text=extracted[:100000],
            objectives=objectives,
            uploaded_by=request.user,
        )
        return Response({
            'id': plan.id,
            'title': plan.title,
            'objectives': plan.objectives,
            'reviewed': plan.reviewed,
            'message': 'Learning plan uploaded. Review the extracted objectives before generating session plans.',
        }, status=status.HTTP_201_CREATED)


class SessionPlanView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        schedule_id = request.query_params.get('schedule')
        unit_id = request.query_params.get('unit')
        plans = SessionPlan.objects.select_related(
            'schedule', 'unit', 'learning_plan', 'lesson'
        )
        if schedule_id:
            plans = plans.filter(schedule_id=schedule_id)
        if unit_id:
            plans = plans.filter(unit_id=unit_id)
        if request.user.role_name == 'STUDENT':
            from students.models import StudentProfile
            profile = getattr(request.user, 'student_profile', None)
            if not profile or profile.status != 'ACTIVE':
                raise PermissionDenied('Only active students can view published session plans.')
            plans = plans.filter(
                status='PUBLISHED',
                schedule__class_group=profile.class_group,
            )
        elif request.user.role_name == 'TRAINER':
            from .teaching_access import trainer_assignments
            assigned = trainer_assignments(request.user)
            plans = plans.filter(
                schedule__in=assigned.values('schedule'),
                unit_id__in=assigned.values('unit'),
            )
        elif request.user.role_name == 'HOD':
            department = hod_department(request.user)
            plans = plans.filter(
                schedule__class_group__intake__programme__department__staff_department=department
            )
        else:
            raise PermissionDenied('Session plans are restricted to the class, trainer or HOD.')
        return Response([
            {
                'id': plan.id,
                'title': plan.title,
                'planned_date': plan.planned_date,
                'starts_at': plan.starts_at,
                'ends_at': plan.ends_at,
                'objectives': plan.objectives,
                'content': plan.content,
                'status': plan.status,
                'notify_sent': plan.notify_sent,
                'notify_sent_at': plan.notify_sent_at,
                'learning_plan': plan.learning_plan_id,
            }
            for plan in plans.order_by('planned_date', 'starts_at')
        ])

    def post(self, request):
        if request.user.role_name not in ('TRAINER', 'HOD'):
            raise PermissionDenied('Only trainers and HODs can create session plans.')
        learning_plan_id = request.data.get('learning_plan')
        plan = get_object_or_404(LearningPlan, pk=learning_plan_id)
        schedule = plan.schedule
        unit = plan.unit
        if request.user.role_name == 'TRAINER':
            from .teaching_access import trainer_assignments
            if not trainer_assignments(request.user).filter(schedule=schedule, unit=unit).exists():
                raise PermissionDenied('You are not assigned to this class and unit.')
        else:
            department = hod_department(request.user)
            if schedule.class_group.intake.programme.department.staff_department_id != department.pk:
                raise PermissionDenied('This schedule is outside your department.')

        try:
            planned_date = serializers.DateField().run_validation(request.data.get('planned_date'))
            starts_at = serializers.TimeField().run_validation(request.data.get('starts_at'))
            ends_at = serializers.TimeField().run_validation(request.data.get('ends_at'))
        except serializers.ValidationError:
            raise
        if ends_at <= starts_at:
            raise ValidationError({'ends_at': 'End time must be after start time.'})

        objectives = request.data.get('objectives')
        if objectives is None:
            objectives = plan.objectives
        if not isinstance(objectives, list) or not objectives:
            raise ValidationError({'objectives': 'At least one reviewed objective is required.'})
        title = str(request.data.get('title', f'Session plan — {unit.unit_name}')).strip()
        content = str(request.data.get('content', '')).strip()
        if not content:
            content = '\n'.join([
                f'Unit: {unit.unit_name}',
                f'Class: {schedule.class_group.code}',
                'Objectives:',
                *[f'- {objective}' for objective in objectives],
                'Activities:',
                '- Review prior learning',
                '- Trainer explanation and guided practice',
                '- Student practical activity',
                '- Recap and questions',
            ])
        lesson_id = request.data.get('lesson')
        lesson = None
        if lesson_id:
            lesson = get_object_or_404(TimetableLesson, pk=lesson_id)

        session_plan = SessionPlan.objects.create(
            schedule=schedule,
            unit=unit,
            lesson=lesson,
            learning_plan=plan,
            planned_date=planned_date,
            starts_at=starts_at,
            ends_at=ends_at,
            title=title,
            objectives=objectives,
            content=content,
            status='DRAFT',
            created_by=request.user,
        )
        plan.reviewed = True
        plan.save(update_fields=['reviewed'])
        return Response({
            'id': session_plan.id,
            'status': session_plan.status,
            'title': session_plan.title,
            'objectives': session_plan.objectives,
            'content': session_plan.content,
        }, status=status.HTTP_201_CREATED)


class PublishSessionPlanView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        plan = get_object_or_404(SessionPlan, pk=pk)
        if request.user.role_name not in ('TRAINER', 'HOD'):
            raise PermissionDenied('Only trainers and HODs can publish session plans.')
        if request.user.role_name == 'TRAINER':
            from .teaching_access import trainer_assignments
            if not trainer_assignments(request.user).filter(
                schedule=plan.schedule,
                unit=plan.unit,
            ).exists():
                raise PermissionDenied('You are not assigned to this class and unit.')
        else:
            department = hod_department(request.user)
            if plan.schedule.class_group.intake.programme.department.staff_department_id != department.pk:
                raise PermissionDenied('This session plan is outside your department.')
        if plan.status == 'PUBLISHED':
            return Response({'message': 'Session plan already published.', 'id': plan.id})

        plan.status = 'PUBLISHED'
        plan.save(update_fields=['status'])
        from accounts.models import notify
        students = plan.schedule.class_group.students.filter(status='ACTIVE', user__is_active=True)
        for student in students:
            notify(
                recipient=student.user,
                title=f'Session plan: {plan.title}',
                body=f'{plan.planned_date} {plan.starts_at.strftime("%H:%M")}–{plan.ends_at.strftime("%H:%M")} · {plan.schedule.class_group.code} · {plan.unit.unit_name}',
                notif_type='GENERAL',
                link='/dashboard/learning',
            )
        return Response({
            'message': 'Session plan published.',
            'id': plan.id,
            'student_notifications': students.count(),
        })


class MyLessonContextView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role_name != 'TRAINER':
            raise PermissionDenied('Only trainers can view their lesson context.')

        local_now = timezone.localtime()
        today = local_now.date()
        now_time = local_now.time().replace(tzinfo=None)
        lessons = TimetableLesson.objects.filter(
            timetable__published=True,
            timetable__department=request.user.department,
            trainer=request.user,
        ).select_related(
            'timetable', 'class_group', 'unit'
        )

        dated_lessons = []
        for lesson in lessons:
            offset = (lesson.weekday - lesson.timetable.starts_on.weekday()) % 7
            date = lesson.timetable.starts_on + timedelta(days=offset)
            while date <= lesson.timetable.ends_on:
                dated_lessons.append({
                    'date': date,
                    'start': lesson.starts_at,
                    'end': lesson.ends_at,
                    'class_code': lesson.class_group.code,
                    'unit_code': lesson.unit.unit_code,
                    'unit_name': lesson.unit.unit_name,
                    'venue': lesson.venue,
                })
                date += timedelta(days=7)

        dated_lessons.sort(key=lambda item: (item['date'], item['start'], item['end']))
        future_or_now = []
        ended = []
        current = None
        for lesson in dated_lessons:
            lesson_start = datetime.combine(lesson['date'], lesson['start'])
            lesson_end = datetime.combine(lesson['date'], lesson['end'])
            now = datetime.combine(today, now_time)
            if lesson_start <= now <= lesson_end:
                current = lesson
            elif lesson_end < now:
                ended.append(lesson)
            else:
                future_or_now.append(lesson)

        previous = ended[-1] if ended else None
        next_lesson = None
        if future_or_now:
            next_lesson = future_or_now[0]

        def serialize_lesson(lesson):
            if lesson is None:
                return None
            return {
                'date': lesson['date'].isoformat(),
                'start': lesson['start'].strftime('%H:%M'),
                'end': lesson['end'].strftime('%H:%M'),
                'class_code': lesson['class_code'],
                'unit_code': lesson['unit_code'],
                'unit_name': lesson['unit_name'],
                'venue': lesson['venue'],
            }

        return Response({
            'now': local_now.isoformat(),
            'previous': serialize_lesson(previous),
            'current': serialize_lesson(current),
            'next': serialize_lesson(next_lesson),
        })


class MyWeeklyTimetableView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        try:
            selected = datetime.strptime(request.query_params.get('week', str(timezone.localdate())), '%Y-%m-%d').date()
        except ValueError as exc:
            raise ValidationError({'week': 'Use a valid YYYY-MM-DD date.'}) from exc
        try:
            monday = selected - timedelta(days=selected.weekday())
            sunday = monday + timedelta(days=6)
        except OverflowError as exc:
            raise ValidationError({'week': 'The requested week is outside the supported date range.'}) from exc
        lessons = TimetableLesson.objects.filter(
            timetable__published=True, timetable__starts_on__lte=sunday, timetable__ends_on__gte=monday,
        ).select_related('timetable', 'class_group', 'unit', 'trainer')
        if user.role_name == 'STUDENT':
            profile = getattr(user, 'student_profile', None)
            if not profile or profile.status != 'ACTIVE' or not profile.class_group_id:
                raise PermissionDenied('An active student assigned to a class is required.')
            lessons = lessons.filter(class_group_id=profile.class_group_id)
        elif user.role_name == 'TRAINER':
            assignments = trainer_assignments(user).filter(
                schedule__class_group_id=OuterRef('class_group_id'), unit_id=OuterRef('unit_id'),
            )
            lessons = lessons.filter(trainer=user, timetable__department=user.department).filter(Exists(assignments))
        elif user.role_name == 'HOD':
            lessons = lessons.filter(timetable__department=hod_department(user))
        else:
            raise PermissionDenied('Timetables are available to students, trainers and assigned HODs.')
        result = []
        grouped = {}
        for lesson in lessons.order_by('weekday', 'starts_at', 'pk'):
            date = monday + timedelta(days=lesson.weekday)
            if lesson.timetable.starts_on <= date <= lesson.timetable.ends_on:
                key = (lesson.timetable_id, lesson.class_group_id, lesson.unit_id, lesson.weekday,
                       lesson.starts_at, lesson.ends_at, lesson.venue)
                if key in grouped:
                    grouped[key]['trainer'] += ', ' + lesson.trainer.get_full_name()
                    continue
                item = {
                    'date': date.isoformat(), 'day': DAYS[lesson.weekday],
                    'start': lesson.starts_at.strftime('%H:%M'), 'end': lesson.ends_at.strftime('%H:%M'),
                    'class_code': lesson.class_group.code, 'unit_code': lesson.unit.unit_code,
                    'unit_name': lesson.unit.unit_name, 'trainer': lesson.trainer.get_full_name(),
                    'venue': lesson.venue,
                }
                grouped[key] = item
                result.append(item)
        return Response({'week_start': monday.isoformat(), 'week_end': sunday.isoformat(), 'lessons': result})
