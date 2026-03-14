from django.contrib import admin
from .models import AlumniProfile, EmploymentUpdate, EducationUpdate, AlumniStory

@admin.register(AlumniProfile)
class AlumniProfileAdmin(admin.ModelAdmin):
    list_display  = ['student', 'programme_completed', 'graduation_year', 'employment_status', 'employer_name', 'profile_complete']
    list_filter   = ['graduation_year', 'programme_completed', 'employment_status', 'profile_complete']
    search_fields = ['student__admission_number', 'student__user__first_name', 'student__user__last_name', 'employer_name']
    readonly_fields = ['created_at', 'last_updated_by_alumni', 'profile_complete']

@admin.register(EmploymentUpdate)
class EmploymentUpdateAdmin(admin.ModelAdmin):
    list_display  = ['alumni', 'employment_status', 'employer_name', 'job_title', 'recorded_at']
    list_filter   = ['employment_status', 'sector']
    readonly_fields = ['recorded_at']

@admin.register(EducationUpdate)
class EducationUpdateAdmin(admin.ModelAdmin):
    list_display  = ['alumni', 'institution', 'course', 'level', 'study_status', 'start_year']
    list_filter   = ['study_status', 'level']

@admin.register(AlumniStory)
class AlumniStoryAdmin(admin.ModelAdmin):
    list_display  = ['alumni', 'headline', 'status', 'submitted_at', 'reviewed_at']
    list_filter   = ['status']
    search_fields = ['headline', 'alumni__student__user__first_name']
    readonly_fields = ['submitted_at', 'reviewed_at']