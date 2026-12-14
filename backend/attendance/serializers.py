from rest_framework import serializers
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from .access import enrolled_students, teaching_department, visible_sessions
from .models import Session, AttendanceRecord, AttendanceChange, CheckInWindow, DropoutRiskProfile, InterventionLog


class SessionSerializer(serializers.ModelSerializer):
    unit_name = serializers.CharField(source='unit.unit_name', read_only=True)
    unit_code = serializers.CharField(source='unit.unit_code', read_only=True)
    trainer_name = serializers.SerializerMethodField()
    class_code = serializers.CharField(source='schedule.class_group.code', read_only=True, default=None)
    module_name = serializers.CharField(source='schedule.module.module_name', read_only=True, default=None)
    session_type_display = serializers.CharField(source='get_session_type_display', read_only=True)
    duration_minutes = serializers.ReadOnlyField()
    attendance_count = serializers.SerializerMethodField()

    class Meta:
        model = Session
        fields = [
            'id', 'unit', 'unit_name', 'unit_code', 'schedule', 'class_code', 'module_name',
            'trainer_name', 'session_type', 'session_type_display',
            'date', 'start_time', 'end_time', 'duration_minutes',
            'venue', 'topic', 'notes', 'is_cancelled', 'attendance_count',
            'delivery_status', 'rescheduled_from', 'replacement_reason', 'status_updated_at',
            'created_at',
        ]
        read_only_fields = fields

    def get_attendance_count(self, obj):
        return obj.attendance_records.count()

    def get_trainer_name(self, obj):
        return obj.trainer.get_full_name() if obj.trainer else None


class SessionCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Session
        fields = ['unit', 'schedule', 'session_type', 'date', 'start_time',
                  'end_time', 'venue', 'topic', 'notes']
        extra_kwargs = {'schedule': {'required': True, 'allow_null': False}}

    def validate(self, attrs):
        user = self.context['request'].user
        if user.role_name not in ('TRAINER', 'HOD'):
            raise serializers.ValidationError('Only a trainer or HOD can create a teaching session.')
        department = teaching_department(user)
        schedule = attrs['schedule']
        unit = attrs['unit']
        if not schedule.class_group_id or not schedule.class_group.is_active:
            raise serializers.ValidationError({'schedule': 'Choose an active class schedule.'})
        if schedule.class_group.intake.programme.department.staff_department_id != department.pk:
            raise serializers.ValidationError({'schedule': 'Choose a schedule from your department.'})
        if (schedule.module.programme_id != schedule.class_group.intake.programme_id
                or unit.programme_id != schedule.class_group.intake.programme_id
                or not schedule.assigned_units.filter(pk=unit.pk).exists()):
            raise serializers.ValidationError({'unit': 'Choose a unit assigned to this class and module.'})
        if user.role_name == 'TRAINER':
            from employment.teaching_access import trainer_assignments
            if not trainer_assignments(user).filter(schedule=schedule, unit=unit).exists():
                raise serializers.ValidationError({'unit': 'You are not assigned to teach this class and unit.'})
        if attrs['start_time'] >= attrs['end_time']:
            raise serializers.ValidationError({'end_time': 'End time must be after start time.'})
        return attrs

    def create(self, validated_data):
        validated_data['trainer'] = self.context['request'].user
        return super().create(validated_data)


# ── Attendance Record ─────────────────────────────────────────

class AttendanceRecordSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.user.full_name', read_only=True)
    admission_number = serializers.CharField(source='student.admission_number', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = AttendanceRecord
        fields = [
            'id', 'student', 'student_name', 'admission_number',
            'status', 'status_display', 'excuse_reason', 'notes', 'marked_at',
        ]


class BulkAttendanceSerializer(serializers.Serializer):
    """
    Mark attendance for multiple students in one API call.
    Used by the trainer's class register view.
    """
    session_id = serializers.IntegerField()
    checkin_revision = serializers.IntegerField(min_value=0, required=False, allow_null=True)
    class RecordSerializer(serializers.Serializer):
        student_id = serializers.IntegerField(min_value=1)
        status = serializers.ChoiceField(choices=AttendanceRecord.STATUS_CHOICES)

    records = serializers.ListField(
        child=RecordSerializer(), allow_empty=False,
        help_text="[{student_id, status, excuse_reason?, notes?}]"
    )

    def validate_session_id(self, value):
        session = get_object_or_404(visible_sessions(self.context['request'].user), pk=value)
        if not session.schedule_id:
            raise serializers.ValidationError('This legacy session has no class schedule and cannot be marked.')
        if session.is_cancelled:
            raise serializers.ValidationError('Cancelled sessions cannot be marked.')
        return session

    def validate(self, attrs):
        student_ids = [record['student_id'] for record in attrs['records']]
        if len(set(student_ids)) != len(student_ids):
            raise serializers.ValidationError({'records': 'A student may appear only once.'})
        expected = set(enrolled_students(attrs['session_id']).values_list('id', flat=True))
        if not expected or set(student_ids) != expected:
            raise serializers.ValidationError({'records': 'Mark every currently enrolled student in this class and unit.'})
        return attrs

    @transaction.atomic
    def save(self):
        session = Session.objects.select_for_update().get(pk=self.validated_data['session_id'].pk)
        window = CheckInWindow.objects.filter(session=session).first()
        if window:
            if not window.closed_at and window.expires_at > timezone.now():
                raise serializers.ValidationError('Close check-in before saving the register.')
            if self.validated_data.get('checkin_revision') != window.revision:
                raise serializers.ValidationError('The check-in register changed. Reload it before saving.')
        records = self.validated_data['records']
        marker = self.context['request'].user

        created, updated = 0, 0
        for rec in records:
            student = enrolled_students(session).get(pk=rec['student_id'])
            status = rec['status']

            record = AttendanceRecord.objects.filter(session=session, student=student).first()
            was_created = record is None
            previous = record.status if record else ''
            if was_created:
                record = AttendanceRecord.objects.create(session=session, student=student, status=status, marked_by=marker)
            elif previous != status:
                record.status = status
                record.marked_by = marker
                record.save(update_fields=['status', 'marked_by'])
            if was_created or previous != status:
                AttendanceChange.objects.create(record=record, actor=marker, previous_status=previous, new_status=status)
            if was_created:
                created += 1
            else:
                updated += 1

        if window:
            window.revision += 1
            window.save(update_fields=['revision'])
        return {'created': created, 'updated': updated, 'session_id': session.id}


# ── Dropout Risk ──────────────────────────────────────────────

class DropoutRiskSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.user.get_full_name', read_only=True)
    admission_number = serializers.CharField(source='student.admission_number', read_only=True)
    risk_level_display = serializers.CharField(source='get_risk_level_display', read_only=True)
    mentor_name = serializers.CharField(source='mentor.get_full_name', read_only=True, default=None)

    class Meta:
        model = DropoutRiskProfile
        fields = [
            'id', 'student_name', 'admission_number',
            'risk_percentage', 'risk_level', 'risk_level_display',
            'attendance_rate', 'consecutive_absences',
            'avg_competency_score', 'has_skill_gaps', 'fee_defaulting',
            'risk_factors', 'recommendations',
            'mentor_assigned', 'mentor_name',
            'alert_sent', 'intervention_notes',
            'last_computed',
        ]


# ── Intervention Log ──────────────────────────────────────────

class InterventionLogSerializer(serializers.ModelSerializer):
    performed_by_name = serializers.CharField(source='performed_by.get_full_name', read_only=True, allow_null=True)
    action_display = serializers.CharField(source='get_action_type_display', read_only=True)

    class Meta:
        model = InterventionLog
        fields = [
            'id', 'student', 'action_type', 'action_display',
            'performed_by_name', 'notes', 'outcome',
            'performed_at', 'follow_up_date',
        ]
        read_only_fields = ['performed_by_name', 'performed_at']

    def create(self, validated_data):
        validated_data['performed_by'] = self.context['request'].user
        return super().create(validated_data)

    def validate_student(self, student):
        from .access import intervention_students

        if not intervention_students(self.context['request'].user).filter(pk=student.pk).exists():
            raise serializers.ValidationError('Choose a student within your permitted scope.')
        return student