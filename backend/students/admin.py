from django.contrib import admin
from .models import StudentProfile

@admin.register(StudentProfile)
class StudentProfileAdmin(admin.ModelAdmin):
    list_display = ('admission_number', 'user', 'course_name', 'home_county', 'is_synced_with_school')
    search_fields = ('admission_number', 'user__email', 'course_name')
    list_filter = ('is_synced_with_school', 'department', 'intake_period')
