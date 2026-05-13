from django.contrib import admin
from .Profiling.models import StudentProfile, NextOfKin, DisabilityRecord, Enrollment

class NextOfKinInline(admin.StackedInline):
    model = NextOfKin
    extra = 0

class DisabilityInline(admin.StackedInline):
    model = DisabilityRecord
    extra = 0

class EnrollmentInline(admin.TabularInline):
    model = Enrollment
    extra = 0
    fields = ['programme', 'status', 'academic_year']
    readonly_fields = ['enrolled_at']

@admin.register(StudentProfile)
class StudentProfileAdmin(admin.ModelAdmin):
    list_display = (
        'admission_number', 
        'get_first_name', 
        'get_last_name', 
        'gender', 
        'county', 
        'status', 
        'intake_year'
    )
    list_filter = ('status', 'gender', 'county', 'intake_year')
    search_fields = ('admission_number', 'user__first_name', 'user__last_name')
    readonly_fields = ['admission_number', 'created_at', 'updated_at']
    inlines = [NextOfKinInline, DisabilityInline, EnrollmentInline]

    def get_first_name(self, obj):
        return obj.user.first_name if obj.user else "-"
    get_first_name.short_description = 'First Name'
    get_first_name.admin_order_field = 'user__first_name'

    def get_last_name(self, obj):
        return obj.user.last_name if obj.user else "-"
    get_last_name.short_description = 'Last Name'
    get_last_name.admin_order_field = 'user__last_name'
