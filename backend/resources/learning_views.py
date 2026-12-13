from django.db import transaction
from django.db.models import Exists, F, OuterRef
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from assessment.models import CDACCUnit
from employment.models import ModuleSchedule, StudentModuleDeclaration
from employment.teaching_access import trainer_assignments
from programmes.hod_views import hod_department
from students.models import StudentProfile
from .access import student_profile, visible_resources
from .models import LearningFeedback, LearningResource, LearningSubmission, LearningTask

MAX_SUBMISSION_BYTES = 25 * 1024 * 1024


def workspaces(user):
    pairs = []
    if user.role_name == 'TRAINER':
        assignments = trainer_assignments(user).select_related(
            'schedule__class_group', 'schedule__module', 'unit',
        )
        pairs = [(item.schedule, item.unit) for item in assignments]
    elif user.role_name == 'HOD':
        schedules = ModuleSchedule.objects.filter(
            class_group__is_active=True,
            class_group__intake__programme__department__staff_department=hod_department(user),
            module__programme_id=F('class_group__intake__programme_id'),
        ).select_related('class_group', 'module').prefetch_related('assigned_units')
        pairs = [(schedule, unit) for schedule in schedules for unit in schedule.assigned_units.all()
                 if unit.is_active and unit.programme_id == schedule.module.programme_id]
    elif user.role_name == 'STUDENT':
        student = student_profile(user)
        if student:
            declarations = StudentModuleDeclaration.objects.filter(
                student=student, schedule__class_group=student.class_group,
                schedule__class_group__is_active=True,
                schedule__module__programme_id=student.programme_id,
            ).select_related('schedule__class_group', 'schedule__module').prefetch_related(
                'declared_units', 'schedule__assigned_units',
            )
            for declaration in declarations:
                scheduled = {unit.pk for unit in declaration.schedule.assigned_units.all()}
                pairs.extend((declaration.schedule, unit) for unit in declaration.declared_units.all()
                             if unit.pk in scheduled and unit.is_active and unit.programme_id == student.programme_id)
    else:
        raise PermissionDenied('Learning workspaces are available to active students, trainers and assigned HODs.')
    return sorted(pairs, key=lambda pair: (pair[0].class_group.code, pair[0].module.module_number, pair[1].unit_code))


def workspace(user, schedule_id, unit_id):
    for schedule, unit in workspaces(user):
        if schedule.pk == schedule_id and unit.pk == unit_id:
            return schedule, unit
    raise PermissionDenied('This class and unit are not available to you.')


def visible_tasks(user):
    tasks = LearningTask.objects.filter(
        schedule__class_group__is_active=True,
        schedule__assigned_units=F('unit_id'),
        schedule__module__programme_id=F('unit__programme_id'),
        schedule__class_group__intake__programme_id=F('unit__programme_id'),
        unit__is_active=True,
    )
    if user.role_name == 'TRAINER':
        assigned = trainer_assignments(user).filter(schedule_id=OuterRef('schedule_id'), unit_id=OuterRef('unit_id'))
        return tasks.filter(Exists(assigned))
    if user.role_name == 'HOD':
        return tasks.filter(schedule__class_group__intake__programme__department__staff_department=hod_department(user))
    if user.role_name == 'STUDENT':
        student = student_profile(user)
        if not student:
            return tasks.none()
        declared = StudentModuleDeclaration.objects.filter(
            student=student, schedule_id=OuterRef('schedule_id'), declared_units=OuterRef('unit_id'),
        )
        return tasks.filter(schedule__class_group=student.class_group).filter(Exists(declared))
    raise PermissionDenied('Learning tasks are restricted to students and teaching staff.')


def visible_submissions(user):
    submissions = LearningSubmission.objects.filter(task__in=visible_tasks(user)).select_related(
        'student__user', 'task', 'task__schedule__class_group',
    ).prefetch_related('feedback__author')
    if user.role_name == 'STUDENT':
        return submissions.filter(student__user=user)
    enrolled = StudentModuleDeclaration.objects.filter(
        student_id=OuterRef('student_id'), schedule_id=OuterRef('task__schedule_id'),
        declared_units=OuterRef('task__unit_id'),
    )
    return submissions.filter(
        student__status='ACTIVE', student__class_group_id=F('task__schedule__class_group_id'),
    ).filter(Exists(enrolled))


def task_data(task, student=None):
    result = {
        'id': task.pk, 'schedule': task.schedule_id, 'unit': task.unit_id,
        'title': task.title, 'instructions': task.instructions,
        'due_at': task.due_at, 'previous_task': task.previous_task_id,
        'previous_title': task.previous_task.title if task.previous_task else None,
        'created_at': task.created_at,
    }
    if student:
        latest = task.submissions.filter(student=student).order_by('-attempt').first()
        result['status'] = 'not_submitted' if latest is None else (
            'feedback_received' if latest.feedback.exists() else 'submitted'
        )
    return result


def submission_data(submission):
    return {
        'id': submission.pk, 'task': submission.task_id, 'attempt': submission.attempt,
        'student_id': submission.student_id, 'student_name': submission.student.user.get_full_name(),
        'admission_number': submission.student.admission_number,
        'text': submission.text, 'file_name': submission.file_name,
        'file_url': f'/learning/submissions/{submission.pk}/file/' if submission.file else None,
        'submitted_at': submission.submitted_at, 'is_late': submission.is_late,
        'feedback': [{'id': feedback.pk, 'text': feedback.text, 'author': feedback.author.get_full_name(),
                      'created_at': feedback.created_at} for feedback in submission.feedback.all()],
    }


class WorkspaceListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response([{
            'schedule': schedule.pk, 'class_code': schedule.class_group.code,
            'module_name': schedule.module.module_name, 'unit': unit.pk,
            'unit_code': unit.unit_code, 'unit_name': unit.unit_name,
        } for schedule, unit in workspaces(request.user)])


class WorkspaceDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, schedule_id, unit_id):
        schedule, unit = workspace(request.user, schedule_id, unit_id)
        resources = visible_resources(
            request.user, LearningResource.objects.filter(unit=unit, classes=schedule.class_group),
        ).distinct()
        tasks = visible_tasks(request.user).filter(schedule=schedule, unit=unit).select_related('previous_task')
        student = student_profile(request.user) if request.user.role_name == 'STUDENT' else None
        return Response({
            'class_code': schedule.class_group.code, 'module_name': schedule.module.module_name,
            'unit_code': unit.unit_code, 'unit_name': unit.unit_name,
            'resources': [{
                'id': resource.pk, 'title': resource.title, 'description': resource.description,
                'file_url': f'/resources/{resource.pk}/file/' if resource.file else None,
                'file_name': resource.file_name, 'external_url': resource.external_url,
            } for resource in resources],
            'tasks': [task_data(task, student) for task in tasks],
        })


class TaskInputSerializer(serializers.Serializer):
    schedule = serializers.PrimaryKeyRelatedField(queryset=ModuleSchedule.objects.all())
    unit = serializers.PrimaryKeyRelatedField(queryset=CDACCUnit.objects.all())
    title = serializers.CharField(max_length=200)
    instructions = serializers.CharField(max_length=10000)
    due_at = serializers.DateTimeField(required=False, allow_null=True)
    previous_task = serializers.PrimaryKeyRelatedField(queryset=LearningTask.objects.all(), required=False, allow_null=True)

    def validate(self, attrs):
        user = self.context['request'].user
        if user.role_name not in ('TRAINER', 'HOD'):
            raise PermissionDenied('Only trainers and assigned HODs can create learning tasks.')
        workspace(user, attrs['schedule'].pk, attrs['unit'].pk)
        previous = attrs.get('previous_task')
        if previous and (previous.schedule_id != attrs['schedule'].pk or previous.unit_id != attrs['unit'].pk
                         or not visible_tasks(user).filter(pk=previous.pk).exists()):
            raise serializers.ValidationError({'previous_task': 'Choose an earlier task in this class and unit.'})
        return attrs


class TaskCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = TaskInputSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        task = LearningTask.objects.create(created_by=request.user, **serializer.validated_data)
        return Response(task_data(task), status=status.HTTP_201_CREATED)


class TaskDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        task = get_object_or_404(visible_tasks(request.user).select_related('previous_task'), pk=pk)
        student = student_profile(request.user) if request.user.role_name == 'STUDENT' else None
        submissions = visible_submissions(request.user).filter(task=task).order_by('student__admission_number', 'attempt')
        return Response({**task_data(task, student), 'submissions': [submission_data(item) for item in submissions]})


class SubmissionInputSerializer(serializers.Serializer):
    text = serializers.CharField(max_length=10000, allow_blank=True, required=False)
    file = serializers.FileField(required=False, allow_null=True)

    def validate_file(self, file):
        if file and file.size > MAX_SUBMISSION_BYTES:
            raise serializers.ValidationError('The file must be no larger than 25 MB.')
        return file

    def validate(self, attrs):
        if not attrs.get('text', '').strip() and not attrs.get('file'):
            raise serializers.ValidationError('Enter a response or upload a file.')
        return attrs


class SubmissionCreateView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    @transaction.atomic
    def post(self, request, pk):
        if request.user.role_name != 'STUDENT':
            raise PermissionDenied('Only students can submit their own work.')
        student = get_object_or_404(StudentProfile.objects.select_for_update(), user=request.user, status='ACTIVE')
        task = get_object_or_404(visible_tasks(request.user), pk=pk)
        serializer = SubmissionInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        last = LearningSubmission.objects.filter(task=task, student=student).order_by('-attempt').first()
        upload = data.get('file')
        submission = LearningSubmission.objects.create(
            task=task, student=student, attempt=(last.attempt + 1 if last else 1),
            text=data.get('text', ''), file=upload, file_name=upload.name if upload else '',
            is_late=bool(task.due_at and timezone.now() > task.due_at),
        )
        return Response(submission_data(submission), status=status.HTTP_201_CREATED)


class FeedbackInputSerializer(serializers.Serializer):
    text = serializers.CharField(max_length=10000)


class SubmissionFeedbackView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if request.user.role_name not in ('TRAINER', 'HOD'):
            raise PermissionDenied('Only trainers and assigned HODs can give feedback.')
        submission = get_object_or_404(visible_submissions(request.user), pk=pk)
        serializer = FeedbackInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        LearningFeedback.objects.create(submission=submission, author=request.user, **serializer.validated_data)
        submission = visible_submissions(request.user).get(pk=submission.pk)
        return Response(submission_data(submission), status=status.HTTP_201_CREATED)


class SubmissionFileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        submission = get_object_or_404(visible_submissions(request.user), pk=pk)
        if not submission.file:
            raise ValidationError('This submission has no file.')
        response = FileResponse(submission.file.open('rb'), as_attachment=True, filename=submission.file_name)
        response['Cache-Control'] = 'private, no-store'
        response['X-Content-Type-Options'] = 'nosniff'
        return response
