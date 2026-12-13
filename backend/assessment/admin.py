from django.contrib import admin
from .models import (
    CDACCUnit, CDACCExamSeries, StudentResult,
    ResultAuditLog, ProgrammeCompletion, Certificate,
)


@admin.register(CDACCUnit)
class CDACCUnitAdmin(admin.ModelAdmin):
    list_display  = ['unit_code', 'unit_name', 'programme', 'unit_level', 'is_core', 'credits', 'is_active']
    list_filter   = ['programme', 'is_core', 'is_active', 'unit_level']
    search_fields = ['unit_code', 'unit_name']
    ordering      = ['programme', 'sequence_number']


@admin.register(CDACCExamSeries)
class CDACCExamSeriesAdmin(admin.ModelAdmin):
    list_display  = ['name', 'year', 'results_released', 'results_released_date']
    list_filter   = ['year', 'results_released']
    ordering      = ['-year', '-month_start']


@admin.register(StudentResult)
class StudentResultAdmin(admin.ModelAdmin):
    list_display  = ['student', 'unit', 'series', 'grade', 'is_passing', 'entered_by', 'entered_at']
    list_filter   = ['grade', 'is_passing', 'series', 'unit__programme']
    search_fields = ['student__admission_number', 'student__user__first_name', 'unit__unit_code']
    readonly_fields = ['is_passing', 'entered_by', 'entered_at', 'updated_by', 'updated_at']

    def save_model(self, request, obj, form, change):
        if change:
            obj.updated_by = request.user
        else:
            obj.entered_by = request.user
        super().save_model(request, obj, form, change)


@admin.register(ResultAuditLog)
class ResultAuditLogAdmin(admin.ModelAdmin):
    list_display  = ['result', 'action', 'previous_grade', 'new_grade', 'changed_by', 'changed_at']
    list_filter   = ['action', 'changed_at']
    readonly_fields = [f.name for f in ResultAuditLog._meta.get_fields() if hasattr(f, 'name')]

    def has_add_permission(self, request):    return False
    def has_change_permission(self, request, obj=None): return False
    def has_delete_permission(self, request, obj=None): return False


@admin.register(ProgrammeCompletion)
class ProgrammeCompletionAdmin(admin.ModelAdmin):
    list_display  = ['student', 'programme', 'status', 'units_passed', 'total_core_units', 'completion_percentage', 'completion_date']
    list_filter   = ['status', 'programme']
    search_fields = ['student__admission_number', 'student__user__first_name']
    readonly_fields = ['computed_at']


@admin.register(Certificate)
class CertificateAdmin(admin.ModelAdmin):
    list_display  = ['certificate_number', 'student_name', 'programme_name', 'cdacc_level', 'issued_date', 'status']
    list_filter   = ['status', 'issued_date', 'programme']
    search_fields = ['certificate_number', 'student_name', 'student_id_number']
    readonly_fields = ['certificate_number', 'uuid', 'results_snapshot', 'created_at']

    def has_delete_permission(self, request, obj=None):
        return False  # Certificates cannot be deleted — only revoked