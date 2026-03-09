from django.contrib import admin
from .models import Department, Programme, Unit


class UnitInline(admin.TabularInline):
    model = Unit
    extra = 1
    fields = ['code', 'name', 'credit_hours', 'semester', 'is_core']


@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ['code', 'name', 'head']
    search_fields = ['name', 'code']


@admin.register(Programme)
class ProgrammeAdmin(admin.ModelAdmin):
    list_display = ['code', 'name', 'department', 'level', 'duration_months', 'capacity', 'is_active']
    list_filter = ['level', 'department', 'is_active']
    search_fields = ['name', 'code']
    inlines = [UnitInline]


@admin.register(Unit)
class UnitAdmin(admin.ModelAdmin):
    list_display = ['code', 'name', 'programme', 'semester', 'is_core', 'credit_hours']
    list_filter = ['programme', 'semester', 'is_core']
    search_fields = ['name', 'code']