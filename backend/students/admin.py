from django.contrib import admin
from .models import PreallowedAdmission, StudentProfile, VerificationToken

@admin.register(PreallowedAdmission)
class PreallowedAdmissionAdmin(admin.ModelAdmin):
    list_display = ('admission_number', 'student_email', 'is_claimed', 'created_at')
    search_fields = ('admission_number', 'student_email')
    list_filter = ('is_claimed',)

@admin.register(StudentProfile)
class StudentProfileAdmin(admin.ModelAdmin):
    list_display = ('admission_number', 'user', 'programme', 'status', 'is_verified', 'registered_at')
    search_fields = ('admission_number', 'user__email')
    list_filter = ('status', 'is_verified', 'verification_method')

@admin.register(VerificationToken)
class VerificationTokenAdmin(admin.ModelAdmin):
    list_display = ('user', 'otp', 'created_at', 'is_used')
    search_fields = ('user__email',)
    list_filter = ('is_used',)
    readonly_fields = ('otp', 'created_at')
