from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User
from students.models import AdmissionRecord  # Assuming it lives in the students app

@admin.register(User)
class CustomUserAdmin(UserAdmin):
    # Remove 'username' from list_display and search
    list_display = ('email', 'role', 'is_staff')
    ordering = ('email',)
    search_fields = ('email',)

    # CRITICAL: Override fieldsets to exclude 'username'
    fieldsets = (
        (None, {'fields': ('email', 'password')}),
        ('Personal info', {'fields': ('first_name', 'last_name', 'role', 'department')}),
        ('Permissions', {'fields': ('is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions')}),
        ('Important dates', {'fields': ('last_login', 'date_joined')}),
    )

    # CRITICAL: Override add_fieldsets for the "Add User" page to exclude 'username'
    add_fieldsets = (
        (None, {
            'classes': ('wide',),
            'fields': ('email', 'password', 'role', 'department'),
        }),
    )

@admin.register(AdmissionRecord)
class AdmissionRecordAdmin(admin.ModelAdmin):
    list_display = ('admission_number', 'email', 'department', 'is_used')
