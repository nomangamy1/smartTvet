from django.contrib import admin
from .models import PreallowedAdmission, StudentProfile

@admin.register(PreallowedAdmission)
class PreallowedAdmissionAdmin(admin.ModelAdmin):
    list_display = ('admission_number', 'student_email', 'is_claimed', 'created_at')
    search_fields = ('admission_number', 'student_email')
    list_filter = ('is_claimed',)

@admin.register(StudentProfile)
class StudentProfileAdmin(admin.ModelAdmin):
    # CHANGED: Updated 'field_of_interest' to 'fields_of_interest' to match models.py
    list_display = ('admission_number', 'user', 'programme', 'fields_of_interest')
    search_fields = ('admission_number', 'user__email', 'fields_of_interest')
