from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User, AdmissionRecord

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

    def save_model(self, request, obj, form, change):
        if obj.role_name in {
            'ADMINISTRATOR', 'PRINCIPAL', 'DEPUTY_PRINCIPAL',
            'REGISTRAR', 'FINANCE_OFFICER', 'DEAN_OF_STUDENTS',
        }:
            obj.department = None
        super().save_model(request, obj, form, change)

