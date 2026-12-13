from django.contrib import admin
from .models import (
    EmploymentOutcome,
    JobApplication,
    ModuleJobRecommendation,
    ModuleSchedule,
    ProgrammeModule,
    StudentModuleProgress,
)

@admin.register(ProgrammeModule)
class ProgrammeModuleAdmin(admin.ModelAdmin):
    list_display  = ['programme', 'module_number', 'module_name', 'is_active']
    list_filter   = ['programme', 'is_active']
    filter_horizontal = ['units']
    ordering      = ['programme', 'module_number']


@admin.register(ModuleSchedule)
class ModuleScheduleAdmin(admin.ModelAdmin):
    list_display = ['class_code', 'module', 'intake_month', 'intake_year', 'start_date', 'end_date']
    list_filter = ['intake_month', 'intake_year', 'module__programme']
    search_fields = ['class_code', 'module__module_name', 'module__programme__code']
    filter_horizontal = ['assigned_units']


@admin.register(StudentModuleProgress)
class StudentModuleProgressAdmin(admin.ModelAdmin):
    list_display  = ['student', 'module', 'units_passed', 'total_units', 'is_complete', 'completed_at']
    list_filter   = ['is_complete', 'module__programme']
    search_fields = ['student__admission_number']

@admin.register(ModuleJobRecommendation)
class ModuleJobRecommendationAdmin(admin.ModelAdmin):
    list_display  = ['student', 'module', 'job_count', 'refreshed_at']
    search_fields = ['student__admission_number']

    def job_count(self, obj):
        return len(obj.jobs_data)
    job_count.short_description = 'Jobs'

@admin.register(JobApplication)
class JobApplicationAdmin(admin.ModelAdmin):
    list_display  = ['student', 'job_title', 'organisation', 'status', 'applied_at']
    list_filter   = ['status']
    search_fields = ['student__admission_number', 'job_title', 'organisation']

@admin.register(EmploymentOutcome)
class EmploymentOutcomeAdmin(admin.ModelAdmin):
    list_display  = ['student', 'employer_name', 'job_title', 'sector', 'is_current', 'start_date']
    list_filter   = ['sector', 'job_type', 'is_current']