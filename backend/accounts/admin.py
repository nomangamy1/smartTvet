from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User, Department, HODProfile

@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ('name', 'code')
    search_fields = ('name', 'code')

@admin.register(HODProfile)
class HODProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'department', 'id_number', 'staff_reference_number', 'date_appointed')
    search_fields = ('user__username', 'id_number', 'staff_reference_number')

class CustomUserAdmin(UserAdmin):
    fieldsets = UserAdmin.fieldsets + (
        ('TVET Role Configuration', {'fields': ('role', 'department')}),
    )
    list_display = ('username', 'email', 'first_name', 'last_name', 'role', 'department', 'is_staff')
    list_filter = ('role', 'department', 'is_staff')

admin.site.register(User, CustomUserAdmin)
