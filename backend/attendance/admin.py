from django.contrib import admin
from .models import Session, AttendanceRecord, DropoutRiskProfile, InterventionLog


class AttendanceInline(admin.TabularInline):
    model = AttendanceRecord
    extra = 0
    fields = ['student', 'status', 'excuse_reason', 'marked_by']
    readonly_fields = ['marked_by']


@admin.register(Session)
class SessionAdmin(admin.ModelAdmin):
    list_display = ['unit', 'date', 'start_time', 'session_type', 'trainer', 'venue', 'is_cancelled']
    list_filter = ['session_type', 'date', 'is_cancelled', 'unit__programme']
    search_fields = ['unit__name', 'topic', 'trainer__first_name']
    inlines = [AttendanceInline]


@admin.register(AttendanceRecord)
class AttendanceRecordAdmin(admin.ModelAdmin):
    list_display = ['student', 'session', 'status', 'marked_by', 'marked_at']
    list_filter = ['status', 'session__date']
    search_fields = ['student__admission_number', 'student__user__first_name']


@admin.register(DropoutRiskProfile)
class DropoutRiskAdmin(admin.ModelAdmin):
    list_display = [
        'student', 'risk_level', 'risk_percentage',
        'attendance_rate', 'consecutive_absences',
        'mentor_assigned', 'last_computed'
    ]
    list_filter = ['risk_level', 'mentor_assigned']
    search_fields = ['student__admission_number']
    readonly_fields = ['last_computed', 'created_at']


@admin.register(InterventionLog)
class InterventionLogAdmin(admin.ModelAdmin):
    list_display = ['student', 'action_type', 'performed_by', 'performed_at', 'follow_up_date']
    list_filter = ['action_type']
    search_fields = ['student__admission_number']