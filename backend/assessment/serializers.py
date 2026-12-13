"""
assessment/serializers.py — SmartTVET Module 6
"""
from rest_framework import serializers
from .models import (
    CDACCUnit, CDACCExamSeries, StudentResult,
    ResultAuditLog, ProgrammeCompletion, Certificate,
    is_passing_grade,
)


class CDACCUnitSerializer(serializers.ModelSerializer):
    programme_name = serializers.CharField(source='programme.name', read_only=True)
    programme_code = serializers.CharField(source='programme.code', read_only=True)

    class Meta:
        model  = CDACCUnit
        fields = [
            'id', 'programme', 'programme_name', 'programme_code',
            'unit_code', 'unit_name', 'unit_level', 'credits',
            'is_core', 'sequence_number', 'is_active', 'notes',
        ]


class CDACCExamSeriesSerializer(serializers.ModelSerializer):
    class Meta:
        model  = CDACCExamSeries
        fields = [
            'id', 'name', 'year', 'month_start', 'month_end',
            'results_released', 'results_released_date', 'notes', 'created_at',
        ]


class StudentResultSerializer(serializers.ModelSerializer):
    """For Registrar entering/editing results."""
    grade_display       = serializers.CharField(source='get_grade_display', read_only=True)
    unit_code           = serializers.CharField(source='unit.unit_code', read_only=True)
    unit_name           = serializers.CharField(source='unit.unit_name', read_only=True)
    series_name         = serializers.CharField(source='series.name', read_only=True)
    student_name        = serializers.CharField(source='student.user.get_full_name', read_only=True)
    admission_number    = serializers.CharField(source='student.admission_number', read_only=True)
    entered_by_name     = serializers.CharField(source='entered_by.get_full_name', read_only=True, default=None)
    updated_by_name     = serializers.CharField(source='updated_by.get_full_name', read_only=True, default=None)

    class Meta:
        model  = StudentResult
        fields = [
            'id', 'student', 'student_name', 'admission_number',
            'unit', 'unit_code', 'unit_name',
            'series', 'series_name',
            'grade', 'grade_display', 'score', 'is_passing',
            'entered_by_name', 'entered_at',
            'updated_by_name', 'updated_at', 'notes',
        ]
        read_only_fields = ['is_passing', 'entered_by', 'entered_at', 'updated_by', 'updated_at']


class BulkResultSerializer(serializers.Serializer):
    """
    For entering multiple results at once (a full exam series result sheet).
    Body: { "series": 1, "results": [{"student": 1, "unit": 2, "grade": "P"}, ...] }
    """
    series  = serializers.PrimaryKeyRelatedField(queryset=CDACCExamSeries.objects.all())
    results = serializers.ListField(
        child=serializers.DictField(),
        min_length=1,
        max_length=500,
    )

    def validate_results(self, value):
        errors = []
        for i, r in enumerate(value):
            if 'student' not in r:
                errors.append(f"Row {i+1}: missing 'student'")
            if 'unit' not in r:
                errors.append(f"Row {i+1}: missing 'unit'")
            if 'grade' not in r:
                errors.append(f"Row {i+1}: missing 'grade'")
            elif r['grade'] not in dict(StudentResult._meta.get_field('grade').choices):
                errors.append(f"Row {i+1}: invalid grade '{r['grade']}'")
        if errors:
            raise serializers.ValidationError(errors)
        return value


class ResultAuditLogSerializer(serializers.ModelSerializer):
    changed_by_name = serializers.CharField(source='changed_by.full_name', read_only=True)
    action_display  = serializers.CharField(source='get_action_display', read_only=True)

    class Meta:
        model  = ResultAuditLog
        fields = [
            'id', 'action', 'action_display',
            'previous_grade', 'new_grade',
            'changed_by_name', 'changed_at', 'reason', 'ip_address',
        ]


class ProgrammeCompletionSerializer(serializers.ModelSerializer):
    """Student-facing completion tracker."""
    status_display      = serializers.CharField(source='get_status_display', read_only=True)
    completion_percentage = serializers.FloatField(read_only=True)
    programme_name      = serializers.CharField(source='programme.name', read_only=True)
    student_name        = serializers.CharField(source='student.user.full_name', read_only=True)
    admission_number    = serializers.CharField(source='student.admission_number', read_only=True)
    completed_in_series_name = serializers.CharField(
        source='completed_in_series.name', read_only=True
    )

    class Meta:
        model  = ProgrammeCompletion
        fields = [
            'id', 'student', 'student_name', 'admission_number',
            'programme', 'programme_name',
            'status', 'status_display',
            'total_core_units', 'units_passed', 'units_failed', 'units_pending',
            'completion_percentage', 'completion_date',
            'completed_in_series_name', 'computed_at',
        ]


class CertificateSerializer(serializers.ModelSerializer):
    """Full certificate — student and staff."""
    status_display   = serializers.CharField(source='get_status_display', read_only=True)
    issued_by_name   = serializers.CharField(source='issued_by.full_name', read_only=True)

    class Meta:
        model  = Certificate
        fields = [
            'id', 'certificate_number', 'uuid',
            'student_name', 'student_id_number',
            'programme_name', 'cdacc_level',
            'completion_date', 'issued_date',
            'results_snapshot',
            'status', 'status_display',
            'issued_by_name', 'revocation_reason',
            'created_at',
        ]


class StudentResultSummarySerializer(serializers.Serializer):
    """
    Returns a student's full result history grouped by unit —
    showing best grade per unit and all attempts.
    """
    student_name        = serializers.CharField()
    admission_number    = serializers.CharField()
    programme_name      = serializers.CharField()
    programme_code      = serializers.CharField()
    completion          = ProgrammeCompletionSerializer()
    results_by_unit     = serializers.ListField(child=serializers.DictField())
    certificate         = CertificateSerializer(allow_null=True)