from rest_framework import serializers
from .models import Workshop, Equipment, EquipmentBooking, MaintenanceRecord, Consumable, ConsumableUsage


# ── Workshop ──────────────────────────────────────────────────

class WorkshopSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.name', read_only=True)
    department_code = serializers.CharField(source='department.code', read_only=True)
    workshop_type_display = serializers.CharField(source='get_workshop_type_display', read_only=True)
    equipment_count = serializers.SerializerMethodField()
    available_count = serializers.SerializerMethodField()
    low_stock_count = serializers.SerializerMethodField()

    class Meta:
        model = Workshop
        fields = [
            'id', 'name', 'code', 'workshop_type', 'workshop_type_display',
            'department', 'department_name', 'department_code',
            'capacity', 'location', 'description',
            'is_active', 'is_shared',
            'equipment_count', 'available_count', 'low_stock_count',
            'created_at',
        ]

    def get_equipment_count(self, obj):
        return obj.equipment.filter(is_active=True).count()

    def get_available_count(self, obj):
        return obj.equipment.filter(is_active=True, status='AVAILABLE').count()

    def get_low_stock_count(self, obj):
        return sum(1 for c in obj.consumables.all() if c.is_low_stock)


class WorkshopCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Workshop
        fields = [
            'name', 'code', 'workshop_type', 'department',
            'capacity', 'location', 'description', 'is_shared',
        ]


# ── Equipment ─────────────────────────────────────────────────

class EquipmentSerializer(serializers.ModelSerializer):
    workshop_name = serializers.CharField(source='workshop.name', read_only=True)
    workshop_code = serializers.CharField(source='workshop.code', read_only=True)
    department_name = serializers.CharField(source='workshop.department.name', read_only=True)
    condition_display = serializers.CharField(source='get_condition_display', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    funding_source_display = serializers.CharField(source='get_funding_source_display', read_only=True)
    is_service_overdue = serializers.ReadOnlyField()
    age_years = serializers.ReadOnlyField()

    class Meta:
        model = Equipment
        fields = [
            'id', 'name', 'asset_number', 'category',
            'make', 'model_number', 'serial_number',
            'workshop', 'workshop_name', 'workshop_code', 'department_name',
            'condition', 'condition_display',
            'status', 'status_display',
            'funding_source', 'funding_source_display',
            'description', 'notes',
            'purchase_date', 'purchase_cost', 'age_years',
            'last_serviced', 'next_service_due', 'service_interval_days',
            'is_service_overdue',
            'total_bookings', 'total_hours_used',
            'is_active', 'created_at', 'updated_at',
        ]


class EquipmentListSerializer(serializers.ModelSerializer):
    """Lightweight — for tables and grid cards."""
    workshop_code = serializers.CharField(source='workshop.code', read_only=True)
    department_name = serializers.CharField(source='workshop.department.name', read_only=True)
    is_service_overdue = serializers.ReadOnlyField()

    class Meta:
        model = Equipment
        fields = [
            'id', 'name', 'asset_number', 'category',
            'workshop_code', 'department_name',
            'condition', 'status', 'is_service_overdue',
            'total_bookings', 'next_service_due',
        ]


class EquipmentCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Equipment
        fields = [
            'workshop', 'name', 'asset_number', 'category',
            'make', 'model_number', 'serial_number',
            'purchase_date', 'purchase_cost', 'funding_source',
            'condition', 'description', 'notes',
            'service_interval_days',
        ]


# ── Equipment Booking ─────────────────────────────────────────

class EquipmentBookingSerializer(serializers.ModelSerializer):
    equipment_name = serializers.CharField(source='equipment.name', read_only=True)
    asset_number = serializers.CharField(source='equipment.asset_number', read_only=True)
    workshop_name = serializers.CharField(source='equipment.workshop.name', read_only=True)
    department_name = serializers.CharField(source='equipment.workshop.department.name', read_only=True)
    booked_by_name = serializers.CharField(source='booked_by.full_name', read_only=True)
    booked_by_role = serializers.CharField(source='booked_by.role.name', read_only=True, default='')
    approved_by_name = serializers.CharField(source='approved_by.full_name', read_only=True, default=None)
    programme_name = serializers.CharField(source='programme.name', read_only=True, default=None)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    duration_hours = serializers.ReadOnlyField()

    class Meta:
        model = EquipmentBooking
        fields = [
            'id', 'equipment', 'equipment_name', 'asset_number',
            'workshop_name', 'department_name',
            'booked_by_name', 'booked_by_role',
            'approved_by_name',
            'programme', 'programme_name', 'intake',
            'session', 'purpose',
            'booking_date', 'start_time', 'end_time', 'duration_hours',
            'status', 'status_display',
            'notes',
            'returned_at', 'condition_on_return', 'return_notes',
            'created_at',
        ]
        read_only_fields = ['booked_by_name', 'approved_by_name', 'status', 'duration_hours']


class CreateBookingSerializer(serializers.ModelSerializer):
    class Meta:
        model = EquipmentBooking
        fields = [
            'equipment', 'session', 'programme', 'intake',
            'purpose', 'booking_date', 'start_time', 'end_time', 'notes',
        ]

    def validate(self, data):
        equipment = data['equipment']
        date = data['booking_date']
        start = data['start_time']
        end = data['end_time']

        if start >= end:
            raise serializers.ValidationError("End time must be after start time.")

        if equipment.status == 'DECOMMISSIONED':
            raise serializers.ValidationError("This equipment has been decommissioned.")

        if equipment.status == 'MISSING':
            raise serializers.ValidationError("This equipment is currently marked as missing.")

        # Check for time conflicts on the same date
        conflict = EquipmentBooking.objects.filter(
            equipment=equipment,
            booking_date=date,
            status__in=['APPROVED', 'ACTIVE'],
        ).filter(
            start_time__lt=end,
            end_time__gt=start
        ).exists()

        if conflict:
            raise serializers.ValidationError(
                f"Conflict: {equipment.name} is already booked for that time slot on {date}."
            )
        return data

    def create(self, validated_data):
        validated_data['booked_by'] = self.context['request'].user
        return super().create(validated_data)


class ReturnEquipmentSerializer(serializers.Serializer):
    condition_on_return = serializers.ChoiceField(choices=Equipment.CONDITION_CHOICES)
    return_notes = serializers.CharField(required=False, allow_blank=True)


# ── Maintenance ───────────────────────────────────────────────

class MaintenanceRecordSerializer(serializers.ModelSerializer):
    equipment_name = serializers.CharField(source='equipment.name', read_only=True)
    asset_number = serializers.CharField(source='equipment.asset_number', read_only=True)
    department_name = serializers.CharField(source='equipment.workshop.department.name', read_only=True)
    maintenance_type_display = serializers.CharField(source='get_maintenance_type_display', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    vendor_type_display = serializers.CharField(source='get_vendor_type_display', read_only=True)
    created_by_name = serializers.CharField(source='created_by.full_name', read_only=True, default=None)

    class Meta:
        model = MaintenanceRecord
        fields = [
            'id', 'equipment', 'equipment_name', 'asset_number', 'department_name',
            'maintenance_type', 'maintenance_type_display',
            'status', 'status_display',
            'vendor_type', 'vendor_type_display',
            'scheduled_date', 'completed_date', 'performed_by',
            'cost_kes', 'lpo_number',
            'description', 'findings', 'parts_replaced',
            'next_service_date',
            'created_by_name', 'created_at',
        ]
        read_only_fields = ['created_by_name', 'created_at']

    def create(self, validated_data):
        validated_data['created_by'] = self.context['request'].user
        return super().create(validated_data)


# ── Consumables ───────────────────────────────────────────────

class ConsumableSerializer(serializers.ModelSerializer):
    workshop_name = serializers.CharField(source='workshop.name', read_only=True)
    workshop_code = serializers.CharField(source='workshop.code', read_only=True)
    department_name = serializers.CharField(source='workshop.department.name', read_only=True)
    category_display = serializers.CharField(source='get_category_display', read_only=True)
    is_low_stock = serializers.ReadOnlyField()
    is_out_of_stock = serializers.ReadOnlyField()
    stock_value_kes = serializers.ReadOnlyField()

    class Meta:
        model = Consumable
        fields = [
            'id', 'workshop', 'workshop_name', 'workshop_code', 'department_name',
            'name', 'category', 'category_display',
            'unit', 'stock_quantity', 'reorder_level', 'max_stock',
            'unit_cost_kes', 'stock_value_kes',
            'supplier_name', 'supplier_contact',
            'last_restocked',
            'is_low_stock', 'is_out_of_stock',
            'created_at', 'updated_at',
        ]


class ConsumableCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Consumable
        fields = [
            'workshop', 'name', 'category', 'unit',
            'stock_quantity', 'reorder_level', 'max_stock',
            'unit_cost_kes', 'supplier_name', 'supplier_contact',
        ]


class RestockSerializer(serializers.Serializer):
    quantity = serializers.DecimalField(max_digits=10, decimal_places=2)
    supplier_name = serializers.CharField(required=False, allow_blank=True)
    notes = serializers.CharField(required=False, allow_blank=True)


class ConsumableUsageSerializer(serializers.ModelSerializer):
    consumable_name = serializers.CharField(source='consumable.name', read_only=True)
    unit = serializers.CharField(source='consumable.unit', read_only=True)
    used_by_name = serializers.CharField(source='used_by.full_name', read_only=True)
    programme_name = serializers.CharField(source='programme.name', read_only=True, default=None)

    class Meta:
        model = ConsumableUsage
        fields = [
            'id', 'consumable', 'consumable_name', 'unit',
            'quantity_used', 'used_by_name',
            'session', 'programme', 'programme_name', 'intake',
            'notes', 'used_at',
        ]
        read_only_fields = ['used_at', 'used_by_name']

    def validate_quantity_used(self, value):
        return value

    def create(self, validated_data):
        # Prevent negative stock
        consumable = validated_data['consumable']
        if float(consumable.stock_quantity) < float(validated_data['quantity_used']):
            raise serializers.ValidationError(
                f"Insufficient stock. Available: {consumable.stock_quantity} {consumable.unit}"
            )
        validated_data['used_by'] = self.context['request'].user
        return super().create(validated_data)