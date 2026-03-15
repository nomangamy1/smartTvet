from django.contrib import admin
from .models import Workshop, Equipment, PracticalSession

@admin.register(Workshop)
class WorkshopAdmin(admin.ModelAdmin):
    list_display = ('code', 'name', 'workshop_type', 'department', 'is_active')
    list_filter = ('workshop_type', 'is_active', 'department')
    search_fields = ('name', 'code')

@admin.register(Equipment)
class EquipmentAdmin(admin.ModelAdmin):
    list_display = ('asset_number', 'name', 'workshop', 'status', 'condition')
    list_filter = ('status', 'condition', 'workshop')
    search_fields = ('name', 'asset_number')

@admin.register(PracticalSession)
class PracticalSessionAdmin(admin.ModelAdmin):
    list_display = ('name', 'created_at')
    search_fields = ('name',)
