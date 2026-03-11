from django.db import models
from django.core.validators import MinValueValidator


class Workshop(models.Model):
    """
    Physical lab / workshop space owned by a department at RVTTI.
    A department like Computing & Informatics may have multiple labs
    (Programming Lab, Networking Lab, Graphics Lab, etc.)
    """
    WORKSHOP_TYPES = [
        ('LAB',        'Computer / Science Lab'),
        ('WORKSHOP',   'Trade Workshop'),
        ('STUDIO',     'Design / Art Studio'),
        ('KITCHEN',    'Training Kitchen'),
        ('CLINIC',     'Clinical Skills Room'),
        ('GARAGE',     'Automotive Garage'),
        ('FARM',       'Agricultural Farm Unit'),
        ('LIBRARY',    'Resource / Library Room'),
        ('CLASSROOM',  'Classroom'),
        ('FIELD',      'Field Site'),
    ]

    name = models.CharField(max_length=150)
    code = models.CharField(max_length=30, unique=True)
    workshop_type = models.CharField(max_length=20, choices=WORKSHOP_TYPES)
    department = models.ForeignKey(
        'programmes.Department', on_delete=models.SET_NULL,
        null=True, related_name='workshops'
    )
    capacity = models.IntegerField(default=25)
    location = models.CharField(max_length=150, blank=True,
        help_text="Block/Floor/Room e.g. Block C, Ground Floor, Room 01")
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    # Shared across departments? e.g. a common IT lab
    is_shared = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.code} — {self.name}"

    class Meta:
        db_table = 'workshops'
        ordering = ['department__name', 'name']


class Equipment(models.Model):
    """
    Individual asset tracked by RVTTI asset tag number.
    Condition and service tracking aligned with GoK asset management guidelines.
    """
    CONDITION_CHOICES = [
        ('EXCELLENT', 'Excellent — Like New'),
        ('GOOD',      'Good — Normal Wear'),
        ('FAIR',      'Fair — Minor Faults'),
        ('POOR',      'Poor — Needs Repair'),
        ('CONDEMNED', 'Condemned — Decommission'),
    ]
    STATUS_CHOICES = [
        ('AVAILABLE',       'Available'),
        ('IN_USE',          'In Use'),
        ('MAINTENANCE',     'Under Maintenance'),
        ('RESERVED',        'Reserved'),
        ('DECOMMISSIONED',  'Decommissioned'),
        ('MISSING',         'Missing / Lost'),
    ]
    # Source of funding — important for GoK/donor accountability
    FUNDING_SOURCES = [
        ('GOVERNMENT',  'GoK / TVETA Funded'),
        ('ADB',         'African Development Bank'),
        ('WORLD_BANK',  'World Bank / IDA'),
        ('DONOR',       'Other Donor Funded'),
        ('OWN_FUNDS',   'Own Institutional Funds'),
        ('PPP',         'Public-Private Partnership'),
    ]

    workshop = models.ForeignKey(
        Workshop, on_delete=models.SET_NULL,
        null=True, related_name='equipment'
    )
    name = models.CharField(max_length=200)
    asset_number = models.CharField(max_length=60, unique=True,
        help_text="RVTTI asset tag e.g. RVTTI/ICT/LAB1/001")
    category = models.CharField(max_length=100, blank=True)
    make = models.CharField(max_length=100, blank=True)
    model_number = models.CharField(max_length=100, blank=True)
    serial_number = models.CharField(max_length=100, blank=True, unique=True)
    purchase_date = models.DateField(null=True, blank=True)
    purchase_cost = models.DecimalField(
        max_digits=12, decimal_places=2, null=True, blank=True,
        help_text="Cost in KES"
    )
    funding_source = models.CharField(
        max_length=20, choices=FUNDING_SOURCES, default='GOVERNMENT'
    )
    condition = models.CharField(max_length=20, choices=CONDITION_CHOICES, default='GOOD')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='AVAILABLE')
    description = models.TextField(blank=True)

    # Maintenance scheduling
    last_serviced = models.DateField(null=True, blank=True)
    next_service_due = models.DateField(null=True, blank=True)
    service_interval_days = models.IntegerField(default=180,
        help_text="How often this equipment needs servicing (days)")

    # Usage stats
    total_bookings = models.IntegerField(default=0)
    total_hours_used = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    is_active = models.BooleanField(default=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    @property
    def is_service_overdue(self):
        if not self.next_service_due:
            return False
        from django.utils import timezone
        return self.next_service_due < timezone.now().date()

    @property
    def age_years(self):
        if not self.purchase_date:
            return None
        from django.utils import timezone
        delta = timezone.now().date() - self.purchase_date
        return round(delta.days / 365, 1)

    def __str__(self):
        return f"{self.asset_number} — {self.name}"

    class Meta:
        db_table = 'equipment'
        ordering = ['workshop', 'category', 'name']


class EquipmentBooking(models.Model):
    """
    Equipment booking by a trainer or student for a specific session.
    Supports RVTTI's 4 intakes: January, March, July, September.
    """
    BOOKING_STATUS = [
        ('PENDING',   'Pending Approval'),
        ('APPROVED',  'Approved'),
        ('ACTIVE',    'Currently in Use'),
        ('COMPLETED', 'Completed & Returned'),
        ('CANCELLED', 'Cancelled'),
        ('NO_SHOW',   'No Show'),
    ]

    equipment = models.ForeignKey(
        Equipment, on_delete=models.CASCADE, related_name='bookings'
    )
    booked_by = models.ForeignKey(
        'accounts.User', on_delete=models.CASCADE, related_name='equipment_bookings'
    )
    approved_by = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL,
        null=True, blank=True, related_name='approved_bookings'
    )
    # Link to attendance session (optional)
    session = models.ForeignKey(
        'attendance.Session', on_delete=models.SET_NULL,
        null=True, blank=True, related_name='equipment_bookings'
    )
    purpose = models.CharField(max_length=250)
    # Which class/intake is using it
    programme = models.ForeignKey(
        'programmes.Programme', on_delete=models.SET_NULL,
        null=True, blank=True, related_name='equipment_bookings'
    )
    intake = models.CharField(max_length=20, blank=True,
        help_text="e.g. JAN-2025, JULY-2025, SEPT-2025, MAR-2026")

    booking_date = models.DateField()
    start_time = models.TimeField()
    end_time = models.TimeField()
    status = models.CharField(max_length=20, choices=BOOKING_STATUS, default='PENDING')
    notes = models.TextField(blank=True)

    # Return info
    returned_at = models.DateTimeField(null=True, blank=True)
    condition_on_return = models.CharField(
        max_length=20, choices=Equipment.CONDITION_CHOICES, blank=True
    )
    return_notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def duration_hours(self):
        from datetime import datetime, date as d
        s = datetime.combine(d.today(), self.start_time)
        e = datetime.combine(d.today(), self.end_time)
        diff = (e - s).seconds
        return round(diff / 3600, 2) if diff > 0 else 0

    def __str__(self):
        return f"{self.equipment.asset_number} — {self.booked_by.full_name} — {self.booking_date}"

    class Meta:
        db_table = 'equipment_bookings'
        ordering = ['-booking_date', '-start_time']


class MaintenanceRecord(models.Model):
    """
    Service/repair history. Supports RVTTI's internal technicians
    and external service contracts (common for GoK-funded equipment).
    """
    MAINTENANCE_TYPES = [
        ('ROUTINE',       'Routine Servicing'),
        ('REPAIR',        'Repair'),
        ('CALIBRATION',   'Calibration & Testing'),
        ('INSPECTION',    'Annual Inspection'),
        ('REPLACEMENT',   'Part / Component Replacement'),
        ('EMERGENCY',     'Emergency Breakdown Repair'),
        ('INSTALLATION',  'New Installation / Setup'),
    ]
    STATUS_CHOICES = [
        ('SCHEDULED',   'Scheduled'),
        ('IN_PROGRESS', 'In Progress'),
        ('AWAITING_PARTS', 'Awaiting Spare Parts'),
        ('COMPLETED',   'Completed'),
        ('CANCELLED',   'Cancelled'),
    ]
    VENDOR_TYPES = [
        ('INTERNAL',  'RVTTI Internal Technician'),
        ('EXTERNAL',  'External Service Company'),
        ('SUPPLIER',  'Equipment Supplier / OEM'),
        ('TVETA',     'TVETA Technical Team'),
    ]

    equipment = models.ForeignKey(
        Equipment, on_delete=models.CASCADE, related_name='maintenance_records'
    )
    maintenance_type = models.CharField(max_length=20, choices=MAINTENANCE_TYPES)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='SCHEDULED')
    vendor_type = models.CharField(max_length=20, choices=VENDOR_TYPES, default='INTERNAL')
    scheduled_date = models.DateField()
    completed_date = models.DateField(null=True, blank=True)
    performed_by = models.CharField(max_length=150, blank=True,
        help_text="Technician name or company")
    cost_kes = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True,
        help_text="Cost in Kenyan Shillings"
    )
    lpo_number = models.CharField(max_length=50, blank=True,
        help_text="Local Purchase Order number if external vendor")
    description = models.TextField(blank=True)
    findings = models.TextField(blank=True)
    parts_replaced = models.TextField(blank=True)
    next_service_date = models.DateField(null=True, blank=True)
    created_by = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL,
        null=True, related_name='maintenance_logged'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if self.status == 'COMPLETED' and self.completed_date:
            Equipment.objects.filter(pk=self.equipment_id).update(
                last_serviced=self.completed_date,
                next_service_due=self.next_service_date,
                status='AVAILABLE',
            )

    def __str__(self):
        return f"{self.equipment.asset_number} — {self.maintenance_type} [{self.status}]"

    class Meta:
        db_table = 'maintenance_records'
        ordering = ['-scheduled_date']


class Consumable(models.Model):
    """
    Workshop consumable stocks for RVTTI departments.
    Covers: lab chemicals, stationery, trade materials, PPE, etc.
    """
    CONSUMABLE_CATEGORIES = [
        ('PPE',         'Personal Protective Equipment'),
        ('ELECTRONIC',  'Electronic Components'),
        ('CHEMICAL',    'Chemicals & Reagents'),
        ('TRADE',       'Trade / Workshop Materials'),
        ('STATIONERY',  'Stationery & Print'),
        ('FOOD',        'Food & Hospitality Supplies'),
        ('MEDICAL',     'Medical / Clinical Supplies'),
        ('AGRICULTURAL','Agricultural Inputs'),
        ('ICT',         'ICT Consumables'),
        ('OTHER',       'Other'),
    ]

    workshop = models.ForeignKey(
        Workshop, on_delete=models.CASCADE, related_name='consumables'
    )
    name = models.CharField(max_length=200)
    category = models.CharField(max_length=20, choices=CONSUMABLE_CATEGORIES, default='OTHER')
    unit = models.CharField(max_length=50,
        help_text="e.g. pieces, kg, litres, boxes, rolls, reams")
    stock_quantity = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    reorder_level = models.DecimalField(
        max_digits=10, decimal_places=2, default=10,
        help_text="AI flags for reorder when stock falls to this level"
    )
    max_stock = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True,
        help_text="Maximum storage capacity"
    )
    unit_cost_kes = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True
    )
    supplier_name = models.CharField(max_length=150, blank=True)
    supplier_contact = models.CharField(max_length=100, blank=True)
    last_restocked = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    @property
    def is_low_stock(self):
        return self.stock_quantity <= self.reorder_level

    @property
    def is_out_of_stock(self):
        return self.stock_quantity <= 0

    @property
    def stock_value_kes(self):
        if self.unit_cost_kes:
            return round(float(self.stock_quantity) * float(self.unit_cost_kes), 2)
        return None

    def __str__(self):
        return f"{self.name} [{self.workshop.code}]"

    class Meta:
        db_table = 'consumables'
        ordering = ['workshop', 'category', 'name']


class ConsumableUsage(models.Model):
    consumable = models.ForeignKey(
        Consumable, on_delete=models.CASCADE, related_name='usage_logs'
    )
    quantity_used = models.DecimalField(
        max_digits=10, decimal_places=2,
        validators=[MinValueValidator(0)]
    )
    used_by = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True
    )
    session = models.ForeignKey(
        'attendance.Session', on_delete=models.SET_NULL,
        null=True, blank=True
    )
    programme = models.ForeignKey(
        'programmes.Programme', on_delete=models.SET_NULL,
        null=True, blank=True
    )
    intake = models.CharField(max_length=20, blank=True)
    notes = models.CharField(max_length=200, blank=True)
    used_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        # Atomic deduction
        Consumable.objects.filter(pk=self.consumable_id).update(
            stock_quantity=models.F('stock_quantity') - self.quantity_used
        )

    def __str__(self):
        return f"{self.consumable.name} — {self.quantity_used} {self.consumable.unit}"

    class Meta:
        db_table = 'consumable_usage'
        ordering = ['-used_at']