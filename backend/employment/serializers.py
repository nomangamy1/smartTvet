# ── serializers.py ───────────────────────────────────────────
from rest_framework import serializers
from .models import ProgrammeModule, StudentModuleProgress, JobApplication, EmploymentOutcome


class ProgrammeModuleSerializer(serializers.ModelSerializer):
    programme_name = serializers.CharField(source='programme.name', read_only=True)
    programme_code = serializers.CharField(source='programme.code', read_only=True)
    unit_count     = serializers.SerializerMethodField()
    unit_names     = serializers.SerializerMethodField()

    def get_unit_count(self, obj):
        return obj.units.count()

    def get_unit_names(self, obj):
        return list(obj.units.values_list('unit_name', flat=True))

    class Meta:
        model  = ProgrammeModule
        fields = [
            'id', 'programme', 'programme_name', 'programme_code',
            'module_number', 'module_name', 'description',
            'skills_summary', 'units', 'unit_count', 'unit_names',
            'is_active', 'created_at',
        ]


class JobApplicationSerializer(serializers.ModelSerializer):
    student_name     = serializers.CharField(source='student.user.get_full_name', read_only=True)
    admission_number = serializers.CharField(source='student.admission_number', read_only=True)
    module_name      = serializers.CharField(source='module.module_name', read_only=True)
    status_display   = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model  = JobApplication
        fields = [
            'id', 'student', 'student_name', 'admission_number',
            'module', 'module_name',
            'job_title', 'organisation', 'location', 'job_type',
            'source_url', 'how_to_apply',
            'status', 'status_display', 'notes',
            'applied_at', 'updated_at',
        ]
        read_only_fields = ['student', 'applied_at', 'updated_at']


class EmploymentOutcomeSerializer(serializers.ModelSerializer):
    student_name     = serializers.CharField(source='student.user.get_full_name', read_only=True)
    admission_number = serializers.CharField(source='student.admission_number',   read_only=True)
    job_type_display = serializers.CharField(source='get_job_type_display',       read_only=True)
    sector_display   = serializers.CharField(source='get_sector_display',         read_only=True)

    class Meta:
        model  = EmploymentOutcome
        fields = [
            'id', 'student', 'student_name', 'admission_number',
            'employer_name', 'job_title',
            'job_type', 'job_type_display',
            'sector', 'sector_display',
            'location', 'salary', 'start_date',
            'is_current', 'created_at', 'notes',
        ]
        read_only_fields = ['recorded_by', 'created_at']