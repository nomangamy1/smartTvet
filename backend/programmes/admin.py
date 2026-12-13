from django.contrib import admin
from .models import ClassGroup, Department, Programme, ProgrammeIntake, IntakeGroup, Module, Unit

admin.site.register(ProgrammeIntake)
admin.site.register(ClassGroup)

@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'code', 'created_at')
    search_fields = ('name', 'code')

@admin.register(IntakeGroup)
class IntakeGroupAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'code')
    search_fields = ('name', 'code')

@admin.register(Programme)
class ProgrammeAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'code', 'level', 'display_intakes', 'department')
    list_filter = ('level', 'department')
    search_fields = ('name', 'code')

    def display_intakes(self, obj):
        return ", ".join([intake.code for intake in obj.intakes.all()])
    display_intakes.short_description = 'Intake Cycles'

@admin.register(Module)
class ModuleAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'code', 'programme')
    list_filter = ('programme',)
    search_fields = ('name', 'code')

@admin.register(Unit)
class UnitAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'code', 'credit_hours', 'module')
    list_filter = ('module',)
    search_fields = ('name', 'code')
