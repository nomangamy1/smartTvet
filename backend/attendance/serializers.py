from rest_framework import serializers
from django.db import transaction
from .models import Session, AttendanceRecord, DropoutRiskProfile, InterventionLog


class SessionSerializer(serializers.ModelSerializer):
    unit_name = serializers.CharField(source='unit.name', read_only=True)
    unit_code = serializers.CharField(source='unit.code', read_only=True)
    trainer_name = serializers.CharField(source='trainer.full_name', read_only=True)
    session_type_display = serializers.CharField(source='get_session_type_display', read_only=True)
    duration_minutes = serializers.ReadOnlyField()
    attendance_count = serializers.SerializerMethodField()

    class Meta:
        model = Session
        fields = [
            'id', 'unit', 'unit_name', 'unit_code',
            'trainer_name', 'session_type', 'session_type_display',
            'date', 'start_time', 'end_time', 'duration_minutes',
            'venue', 'topic', 'notes', 'is_cancelled', 'attendance_count',
            'created_at',
        ]

    def get_attendance_count(self, obj):
        return obj.attendance_records.count()


class SessionCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Session
        fields = ['unit', 'session_type', 'date', 'start_time',
                  'end_time', 'venue', 'topic', 'notes']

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
    records = serializers.ListField(
        child=serializers.DictField(),
        help_text="[{student_id, status, excuse_reason?, notes?}]"
    )

    def validate_session_id(self, value):
        try:
            return Session.objects.get(pk=value)
        except Session.DoesNotExist:
            raise serializers.ValidationError("Session not found.")

    @transaction.atomic
    def save(self):
        from students.models import StudentProfile
        from ai_engine.predictors.dropout_risk import update_dropout_risk

        session = self.validated_data['session_id']
        records = self.validated_data['records']
        marker = self.context['request'].user

        created, updated = 0, 0
        for rec in records:
            student_id = rec.get('student_id')
            status = rec.get('status', 'PRESENT')
            try:
                student = StudentProfile.objects.get(pk=student_id)
            except StudentProfile.DoesNotExist:
                continue

            _, was_created = AttendanceRecord.objects.update_or_create(
                session=session,
                student=student,
                defaults={
                    'status': status,
                    'marked_by': marker,
                    'excuse_reason': rec.get('excuse_reason', ''),
                    'notes': rec.get('notes', ''),
                }
            )
            if was_created:
                created += 1
            else:
                updated += 1

            # Trigger AI risk update for each student
            update_dropout_risk(student)

        return {'created': created, 'updated': updated, 'session_id': session.id}


# ── Dropout Risk ──────────────────────────────────────────────

class DropoutRiskSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.user.full_name', read_only=True)
    admission_number = serializers.CharField(source='student.admission_number', read_only=True)
    risk_level_display = serializers.CharField(source='get_risk_level_display', read_only=True)
    mentor_name = serializers.CharField(source='mentor.full_name', read_only=True, default=None)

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
    performed_by_name = serializers.CharField(source='performed_by.full_name', read_only=True)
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