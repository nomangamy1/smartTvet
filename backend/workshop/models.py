from django.db import models
from django.core.validators import MinValueValidator
from django.utils import timezone

class Workshop(models.Model):
    WORKSHOP_TYPES = [
        ('LAB', 'Computer / Science Lab'),
        ('WORKSHOP', 'Trade Workshop'),
        ('STUDIO', 'Design / Art Studio'),
        ('KITCHEN', 'Training Kitchen'),
        ('CLINIC', 'Clinical Skills Room'),
        ('GARAGE', 'Automotive Garage'),
        ('FARM', 'Agricultural Farm Unit'),
        ('LIBRARY', 'Resource / Library Room'),
        ('CLASSROOM', 'Classroom'),
        ('FIELD', 'Field Site'),
    ]
    name = models.CharField(max_length=150)
    code = models.CharField(max_length=30, unique=True)
    workshop_type = models.CharField(max_length=20, choices=WORKSHOP_TYPES)
    department = models.ForeignKey('programmes.Department', on_delete=models.SET_NULL, null=True, related_name='workshops')
    capacity = models.IntegerField(default=25)
    location = models.CharField(max_length=150, blank=True)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    is_shared = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.code} — {self.name}"

    class Meta:
        db_table = 'workshops'
        ordering = ['department__name', 'name']

class Equipment(models.Model):
    CONDITION_CHOICES = [('EXCELLENT', 'Excellent'), ('GOOD', 'Good'), ('FAIR', 'Fair'), ('POOR', 'Poor'), ('CONDEMNED', 'Condemned')]
    STATUS_CHOICES = [('AVAILABLE', 'Available'), ('IN_USE', 'In Use'), ('MAINTENANCE', 'Maintenance'), ('DECOMMISSIONED', 'Decommissioned')]
    
    workshop = models.ForeignKey(Workshop, on_delete=models.SET_NULL, null=True, related_name='equipment')
    name = models.CharField(max_length=200)
    asset_number = models.CharField(max_length=60, unique=True)
    condition = models.CharField(max_length=20, choices=CONDITION_CHOICES, default='GOOD')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='AVAILABLE')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.asset_number

    class Meta:
        db_table = 'equipment'

class PracticalSession(models.Model):
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name

# Note: Additional models like Consumable can be added here once the migrations clear.
