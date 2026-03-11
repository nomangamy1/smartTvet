from django.contrib import admin
from django.utils.html import format_html
from .models import Workshop, Equipment, EquipmentBooking, MaintenanceRecord, Consumable, ConsumableUsage


class EquipmentInline(admin.TabularInline):
    model = Equipment
    extra = 0
    fields = ['asset_number', 'name', 'category', 'condition', 'status', 'next_service_due']
    readonly_fields = ['asset_number']


class ConsumableInline(admin.TabularInline):
    model = Consumable
    extra = 0
    fields = ['name', 'category', 'unit', 'stock_quantity', 'reorder_level']


@admin.register(Workshop)
class WorkshopAdmin(admin.ModelAdmin):
    list_display = ['code', 'name', 'workshop_type', 'department', 'capacity', 'is_shared', 'is_active']
    list_filter = ['workshop_type', 'department', 'is_active', 'is_shared']
    search_fields = ['code', 'name', 'location']
    inlines = [EquipmentInline, ConsumableInline]


@admin.register(Equipment)
class EquipmentAdmin(admin.ModelAdmin):
    list_display = [
        'asset_number', 'name', 'category',
        'workshop', 'condition_badge', 'status_badge',
        'next_service_due', 'service_status',
    ]
    list_filter = ['status', 'condition', 'workshop__department', 'funding_source']
    search_fields = ['asset_number', 'name', 'serial_number', 'make']
    readonly_fields = ['total_bookings', 'total_hours_used', 'created_at', 'updated_at']

    def condition_badge(self, obj):
        colors = {'EXCELLENT':'#00d4aa','GOOD':'#3b82f6','FAIR':'#f59e0b','POOR':'#f87171','CONDEMNED':'#ef4444'}
        return format_html('<span style="color:{};font-weight:bold">{}</span>', colors.get(obj.condition,'#999'), obj.condition)
    condition_badge.short_description = 'Condition'

    def status_badge(self, obj):
        colors = {'AVAILABLE':'#00d4aa','IN_USE':'#3b82f6','MAINTENANCE':'#f59e0b','RESERVED':'#a78bfa'}
        return format_html('<span style="color:{};font-weight:bold">{}</span>', colors.get(obj.status,'#999'), obj.status)
    status_badge.short_description = 'Status'

    def service_status(self, obj):
        if obj.is_service_overdue:
            return format_html('<span style="color:#ef4444;font-weight:bold">OVERDUE</span>')
        return format_html('<span style="color:#00d4aa">OK</span>')
    service_status.short_description = 'Service'


@admin.register(EquipmentBooking)
class BookingAdmin(admin.ModelAdmin):
    list_display = ['equipment', 'booked_by', 'booking_date', 'start_time', 'end_time', 'status', 'intake']
    list_filter = ['status', 'booking_date', 'equipment__workshop__department']
    search_fields = ['equipment__asset_number', 'booked_by__first_name', 'purpose', 'intake']


@admin.register(MaintenanceRecord)
class MaintenanceAdmin(admin.ModelAdmin):
    list_display = ['equipment', 'maintenance_type', 'status', 'scheduled_date', 'completed_date', 'vendor_type', 'cost_kes']
    list_filter = ['status', 'maintenance_type', 'vendor_type', 'equipment__workshop__department']
    search_fields = ['equipment__asset_number', 'performed_by', 'lpo_number']


@admin.register(Consumable)
class ConsumableAdmin(admin.ModelAdmin):
    list_display = ['name', 'category', 'workshop', 'unit', 'stock_quantity', 'reorder_level', 'low_stock_flag']
    list_filter = ['category', 'workshop__department']
    search_fields = ['name', 'supplier_name']

    def low_stock_flag(self, obj):
        if obj.is_out_of_stock:
            return format_html('<span style="color:#ef4444;font-weight:bold">OUT OF STOCK</span>')
        if obj.is_low_stock:
            return format_html('<span style="color:#f59e0b;font-weight:bold">LOW</span>')
        return format_html('<span style="color:#00d4aa">OK</span>')
    low_stock_flag.short_description = 'Stock Status'