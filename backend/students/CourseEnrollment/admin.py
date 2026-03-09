from django.contrib import admin
from .models import StudentProfile, NextOfKin, DisabilityRecord, Enrollment


class NextOfKinInline(admin.StackedInline):
    model = NextOfKin
    extra = 0


class DisabilityInline(admin.StackedInline):
    model = DisabilityRecord
    extra = 0


class EnrollmentInline(admin.TabularInline):
    model = Enrollment
    extra = 0
    fields = ['programme', 'status', 'is_ai_recommended', 'academic_year', 'enrolled_at']
    readonly_fields = ['enrolled_at']


@admin.register(StudentProfile)
class StudentProfileAdmin(admin.ModelAdmin):
    list_display = [
        'admission_number', 'get_full_name', 'gender', 'county',
        'status', 'intake_year', 'ai_placement_confidence'
    ]
    list_filter = ['status', 'gender', 'county', 'intake_year']
    search_fields = ['admission_number', 'user__first_name', 'user__last_name', 'national_id']
    readonly_fields = ['admission_number', 'created_at', 'updated_at']
    inlines = [NextOfKinInline, DisabilityInline, EnrollmentInline]

    def get_full_name(self, obj):
        return obj.user.full_name
    get_full_name.short_description = 'Full Name'


@admin.register(Enrollment)
class EnrollmentAdmin(admin.ModelAdmin):
    list_display = ['student', 'programme', 'status', 'is_ai_recommended', 'academic_year', 'enrolled_at']
    list_filter = ['status', 'is_ai_recommended', 'academic_year']