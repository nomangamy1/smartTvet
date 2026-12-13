from django.db import transaction
from rest_framework import serializers, viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from assessment.models import CDACCUnit
from accounts.models import User
from employment.enrolment import enrol_student_in_schedule
from employment.models import ModuleSchedule, ModulePhase, ProgrammeModule, TeachingAssignment
from .models import ClassGroup, Department, Programme, ProgrammeIntake


def hod_department(user):
    department = user.department
    if (
        user.role_name != 'HOD'
        or department is None
        or not department.is_active
        or department.hod_id != user.id
    ):
        raise PermissionDenied('You must be the assigned HOD of an active department.')
    return department


class ProgrammeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Programme
        fields = ['id', 'name', 'code', 'level', 'entry_requirement', 'is_active']

    def validate_code(self, value):
        value = value.upper()
        duplicates = Programme.objects.filter(code__iexact=value)
        if self.instance:
            duplicates = duplicates.exclude(pk=self.instance.pk)
        if duplicates.exists():
            raise ValidationError('This course code is already in use.')
        return value


class ProgrammeIntakeSerializer(serializers.ModelSerializer):
    programme_name = serializers.CharField(source='programme.name', read_only=True)

    class Meta:
        model = ProgrammeIntake
        fields = ['id', 'programme', 'programme_name', 'month', 'year', 'opens_on', 'closes_on', 'is_open']
        validators = []

    def validate(self, attrs):
        department = hod_department(self.context['request'].user)
        programme = attrs.get('programme', getattr(self.instance, 'programme', None))
        month = attrs.get('month', getattr(self.instance, 'month', None))
        year = attrs.get('year', getattr(self.instance, 'year', None))
        opens_on = attrs.get('opens_on', getattr(self.instance, 'opens_on', None))
        closes_on = attrs.get('closes_on', getattr(self.instance, 'closes_on', None))
        if programme.department.staff_department_id != department.pk:
            raise ValidationError({'programme': 'Choose a programme from your department.'})
        if self.instance and (programme != self.instance.programme or month != self.instance.month or year != self.instance.year):
            raise ValidationError('The programme, month and year of an intake cannot be changed.')
        if year < 2000 or year > 2100:
            raise ValidationError({'year': 'Enter a year between 2000 and 2100.'})
        if closes_on < opens_on:
            raise ValidationError({'closes_on': 'Closing date must be on or after the opening date.'})
        duplicates = ProgrammeIntake.objects.filter(programme=programme, month=month, year=year)
        if self.instance:
            duplicates = duplicates.exclude(pk=self.instance.pk)
        if duplicates.exists():
            raise ValidationError('This programme and intake already exist.')
        return attrs


class ClassGroupSerializer(serializers.ModelSerializer):
    intake_label = serializers.CharField(source='intake.__str__', read_only=True)
    class_teacher = serializers.PrimaryKeyRelatedField(queryset=User.objects.all(), required=False, allow_null=True)
    class_teacher_name = serializers.CharField(source='class_teacher.get_full_name', read_only=True, allow_null=True)
    class_teacher_active = serializers.BooleanField(source='class_teacher.is_active', read_only=True, allow_null=True)

    class Meta:
        model = ClassGroup
        fields = ['id', 'intake', 'intake_label', 'code', 'is_active',
                  'attendance_threshold_percent', 'class_teacher',
                  'class_teacher_name', 'class_teacher_active']

    def validate_class_teacher(self, teacher):
        if teacher and (teacher.role_name != 'TRAINER' or not teacher.is_active or teacher.department_id != hod_department(self.context['request'].user).pk):
            raise ValidationError('Choose an active trainer from your department.')
        return teacher

    def validate_code(self, value):
        value = value.upper()
        duplicates = ClassGroup.objects.filter(code__iexact=value)
        if self.instance:
            duplicates = duplicates.exclude(pk=self.instance.pk)
        if duplicates.exists():
            raise ValidationError('This class code is already in use.')
        return value

    def validate_attendance_threshold_percent(self, value):
        if value < 50 or value > 100:
            raise ValidationError('Attendance threshold must be between 50% and 100%.')
        return value

    def validate_intake(self, intake):
        department = hod_department(self.context['request'].user)
        if intake.programme.department.staff_department_id != department.pk:
            raise ValidationError('Choose an intake from your department.')
        if self.instance and intake.pk != self.instance.intake_id:
            raise ValidationError('A class cannot be moved to another intake.')
        return intake


class HODProgrammeViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    pagination_class = None
    serializer_class = ProgrammeSerializer
    http_method_names = ['get', 'post', 'patch', 'head', 'options']

    def get_queryset(self):
        return Programme.objects.filter(department__staff_department=hod_department(self.request.user)).order_by('name')

    @transaction.atomic
    def perform_create(self, serializer):
        staff_department = hod_department(self.request.user)
        academic_department = Department.objects.filter(staff_department=staff_department).first()
        if academic_department is None:
            if Department.objects.filter(code__iexact=staff_department.code).exists() or Department.objects.filter(name__iexact=staff_department.name).exists():
                raise ValidationError({'department': 'An academic department with this name or code already exists. An administrator must link it to your department.'})
            academic_department = Department.objects.create(
                staff_department=staff_department, code=staff_department.code, name=staff_department.name,
            )
        programme = serializer.save(department=academic_department)
        staff_department.programmes.add(programme)


class HODIntakeViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    pagination_class = None
    serializer_class = ProgrammeIntakeSerializer
    http_method_names = ['get', 'post', 'patch', 'head', 'options']

    def get_queryset(self):
        department = hod_department(self.request.user)
        return ProgrammeIntake.objects.filter(programme__department__staff_department=department).select_related('programme')


class HODClassViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    pagination_class = None
    serializer_class = ClassGroupSerializer
    http_method_names = ['get', 'post', 'patch', 'head', 'options']

    def get_queryset(self):
        department = hod_department(self.request.user)
        return ClassGroup.objects.filter(intake__programme__department__staff_department=department).select_related('intake__programme', 'class_teacher').order_by('code')

    def lock_teacher(self, serializer):
        teacher = serializer.validated_data.get('class_teacher')
        if teacher:
            teacher = User.objects.select_for_update().get(pk=teacher.pk)
            serializer.validate_class_teacher(teacher)
            serializer.validated_data['class_teacher'] = teacher

    @transaction.atomic
    def perform_create(self, serializer):
        self.lock_teacher(serializer)
        serializer.save()

    @transaction.atomic
    def perform_update(self, serializer):
        group = ClassGroup.objects.select_for_update().get(pk=serializer.instance.pk)
        if 'code' in serializer.validated_data and serializer.validated_data['code'] != group.code:
            if group.module_schedules.exists():
                raise ValidationError({'code': 'A class code cannot be changed after modules are assigned.'})
        self.lock_teacher(serializer)
        serializer.save()


class HODUnitSerializer(serializers.ModelSerializer):
    class Meta:
        model = CDACCUnit
        fields = ['id', 'programme', 'unit_code', 'unit_name', 'unit_level', 'is_active']

    def validate_programme(self, programme):
        if programme.department.staff_department_id != hod_department(self.context['request'].user).pk:
            raise ValidationError('Choose a course from your department.')
        return programme


class HODUnitViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    pagination_class = None
    serializer_class = HODUnitSerializer
    http_method_names = ['get', 'post', 'patch', 'head', 'options']

    def get_queryset(self):
        return CDACCUnit.objects.filter(
            programme__department__staff_department=hod_department(self.request.user),
        ).select_related('programme')


class HODScheduleSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    class_group = serializers.PrimaryKeyRelatedField(queryset=ClassGroup.objects.all())
    class_code = serializers.CharField(source='class_group.code', read_only=True)
    module_number = serializers.IntegerField(min_value=1)
    module_name = serializers.CharField(max_length=200)
    description = serializers.CharField(required=False, allow_blank=True, default='')
    skills_summary = serializers.CharField(required=False, allow_blank=True, default='')
    phases = serializers.ListField(
        child=serializers.DictField(), required=False, default=list,
    )
    start_date = serializers.DateField()
    end_date = serializers.DateField()
    exam_deadline = serializers.DateField()
    units = serializers.PrimaryKeyRelatedField(
        queryset=CDACCUnit.objects.filter(is_active=True), many=True, allow_empty=False,
    )

    def validate(self, attrs):
        group = attrs['class_group']
        if group.intake.programme.department.staff_department_id != hod_department(self.context['request'].user).pk:
            raise ValidationError({'class_group': 'Choose a class from your department.'})
        if not group.is_active:
            raise ValidationError({'class_group': 'Choose an active class.'})
        if any(unit.programme_id != group.intake.programme_id for unit in attrs['units']):
            raise ValidationError({'units': 'Every unit must belong to the class course.'})
        if attrs['end_date'] < attrs['start_date'] or attrs['exam_deadline'] < attrs['end_date']:
            raise ValidationError('Dates must be in order: start, end, exam deadline.')
        allowed_phases = {'1', '2', '3'}
        seen = set()
        for phase in attrs.get('phases', []):
            phase_number = str(phase.get('phase', '')).strip()
            if phase_number not in allowed_phases or phase_number in seen:
                raise ValidationError({'phases': 'Use each phase 1, 2, and 3 only once.'})
            seen.add(phase_number)
            name = str(phase.get('name', '')).strip()
            starts = phase.get('starts_on')
            ends = phase.get('ends_on')
            if not name or not starts or not ends:
                raise ValidationError({'phases': 'Each phase requires name, start date and end date.'})
            try:
                from datetime import date
                starts_date = date.fromisoformat(str(starts))
                ends_date = date.fromisoformat(str(ends))
            except ValueError:
                raise ValidationError({'phases': 'Phase dates must use YYYY-MM-DD.'})
            if ends_date < starts_date:
                raise ValidationError({'phases': 'A phase end date cannot be before its start date.'})
        return attrs

    def to_representation(self, instance):
        return {
            'id': instance.id, 'class_group': instance.class_group_id,
            'class_code': instance.class_group.code, 'module_number': instance.module.module_number,
            'module_name': instance.module.module_name, 'start_date': instance.start_date.isoformat(),
            'end_date': instance.end_date.isoformat(), 'exam_deadline': instance.exam_deadline.isoformat(),
            'description': instance.module.description, 'skills_summary': instance.module.skills_summary,
            'phases': [
                {'phase': item.phase, 'name': item.name, 'starts_on': item.starts_on.isoformat(), 'ends_on': item.ends_on.isoformat()}
                for item in instance.module.phases.order_by('phase')
            ],
            'units': list(instance.assigned_units.values_list('id', flat=True)),
        }

    @transaction.atomic
    def create(self, validated_data):
        group = ClassGroup.objects.select_for_update().select_related('intake__programme').get(
            pk=validated_data['class_group'].pk,
        )
        if not group.is_active:
            raise ValidationError({'class_group': 'Choose an active class.'})
        intake = group.intake
        module, created = ProgrammeModule.objects.get_or_create(
            programme=intake.programme, intake_month=intake.month, intake_year=intake.year,
            module_number=validated_data['module_number'],
            defaults={
                'module_name': validated_data['module_name'],
                'description': validated_data.get('description', ''),
                'skills_summary': validated_data.get('skills_summary', ''),
            },
        )
        if not created and module.module_name != validated_data['module_name']:
            raise ValidationError({'module_name': 'This module number already has a different name for this intake.'})
        if not created:
            module.description = validated_data.get('description', '')
            module.skills_summary = validated_data.get('skills_summary', '')
            module.save(update_fields=['description', 'skills_summary'])
        ModulePhase.objects.filter(module=module).delete()
        for phase in validated_data.get('phases', []):
            ModulePhase.objects.create(
                module=module, phase=str(phase['phase']), name=str(phase['name']).strip(),
                starts_on=phase['starts_on'], ends_on=phase['ends_on'],
            )
        if ModuleSchedule.objects.filter(module=module, class_code=group.code).exists():
            raise ValidationError('A schedule for this class and module already exists, including legacy schedules.')
        schedule = ModuleSchedule.objects.create(
            module=module, class_group=group, class_code=group.code,
            intake_month=intake.month, intake_year=intake.year,
            start_date=validated_data['start_date'], end_date=validated_data['end_date'],
            exam_deadline=validated_data['exam_deadline'], created_by=self.context['request'].user,
        )
        schedule.assigned_units.set(validated_data['units'])
        module.units.add(*validated_data['units'])
        for student in group.students.filter(status='ACTIVE'):
            enrol_student_in_schedule(student, schedule)
        return schedule


class HODScheduleViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    pagination_class = None
    serializer_class = HODScheduleSerializer
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        return ModuleSchedule.objects.filter(
            class_group__intake__programme__department__staff_department=hod_department(self.request.user),
        ).select_related('class_group', 'module').prefetch_related('assigned_units')


class TeachingAssignmentSerializer(serializers.ModelSerializer):
    class_code = serializers.CharField(source='schedule.class_group.code', read_only=True)
    module_name = serializers.CharField(source='schedule.module.module_name', read_only=True)
    unit_name = serializers.CharField(source='unit.unit_name', read_only=True)
    unit_code = serializers.CharField(source='unit.unit_code', read_only=True)
    trainer_name = serializers.CharField(source='trainer.get_full_name', read_only=True)
    trainer_active = serializers.BooleanField(source='trainer.is_active', read_only=True)

    class Meta:
        model = TeachingAssignment
        fields = ['id', 'schedule', 'class_code', 'module_name', 'unit', 'unit_name', 'unit_code',
                  'trainer', 'trainer_name', 'trainer_active', 'assigned_at']
        validators = []

    def validate(self, attrs):
        department = hod_department(self.context['request'].user)
        schedule, unit, trainer = attrs['schedule'], attrs['unit'], attrs['trainer']
        if not schedule.class_group_id or not schedule.class_group.is_active or (
            schedule.class_group.intake.programme.department.staff_department_id != department.pk
        ):
            raise ValidationError({'schedule': 'Choose an active class schedule in your department.'})
        if (not unit.is_active or unit.programme_id != schedule.class_group.intake.programme_id
                or schedule.module.programme_id != unit.programme_id
                or not schedule.assigned_units.filter(pk=unit.pk).exists()):
            raise ValidationError({'unit': 'Choose an active unit scheduled for this class and module.'})
        if not trainer.is_active or trainer.role_name != 'TRAINER' or trainer.department_id != department.pk:
            raise ValidationError({'trainer': 'Choose an active trainer from your department.'})
        if TeachingAssignment.objects.filter(schedule=schedule, unit=unit, trainer=trainer).exists():
            raise ValidationError('This trainer is already assigned to this class and unit.')
        return attrs


class HODTeachingAssignmentViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    pagination_class = None
    serializer_class = TeachingAssignmentSerializer
    http_method_names = ['get', 'post', 'delete', 'head', 'options']

    def get_queryset(self):
        return TeachingAssignment.objects.filter(
            schedule__class_group__intake__programme__department__staff_department=hod_department(self.request.user),
        ).select_related('schedule__class_group', 'schedule__module', 'unit', 'trainer').order_by(
            'schedule__class_group__code', 'unit__unit_code', 'trainer__first_name',
        )

    @transaction.atomic
    def perform_create(self, serializer):
        schedule = ModuleSchedule.objects.select_for_update().get(pk=serializer.validated_data['schedule'].pk)
        trainer = User.objects.select_for_update().get(pk=serializer.validated_data['trainer'].pk)
        attrs = {**serializer.validated_data, 'schedule': schedule, 'trainer': trainer}
        serializer.validate(attrs)
        serializer.save(schedule=schedule, trainer=trainer, assigned_by=self.request.user)


class MyTeachingAssignmentsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role_name != 'TRAINER':
            raise PermissionDenied('Only trainers can view their teaching assignments.')
        from employment.teaching_access import trainer_assignments
        assignments = trainer_assignments(request.user).select_related(
            'schedule__class_group', 'schedule__module', 'unit', 'trainer',
        ).order_by('schedule__class_group__code', 'unit__unit_code')
        return Response(TeachingAssignmentSerializer(assignments, many=True).data)
