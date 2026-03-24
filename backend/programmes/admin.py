from django.contrib import admin
from accounts.models import Department
from .models import Programme, IntakeGroup, ProgrammeRequest


@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display  = ['code', 'name', 'hod', 'is_active']
    search_fields = ['code', 'name']


@admin.register(Programme)
class ProgrammeAdmin(admin.ModelAdmin):
    list_display  = ['code', 'name', 'level', 'duration_months', 'is_active']
    list_filter   = ['level', 'is_active']
    search_fields = ['code', 'name']


@admin.register(IntakeGroup)
class IntakeGroupAdmin(admin.ModelAdmin):
    list_display = ['name', 'programme', 'intake_month', 'intake_year', 'status', 'capacity']
    list_filter  = ['status', 'intake_month']


@admin.register(ProgrammeRequest)
class ProgrammeRequestAdmin(admin.ModelAdmin):
    list_display = ['code', 'name', 'requested_by', 'status', 'created_at']
    list_filter  = ['status']
