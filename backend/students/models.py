from django.db import models
from django.conf import settings

class PreallowedAdmission(models.Model):
    admission_number = models.CharField(max_length=50, unique=True)
    student_email = models.EmailField(unique=True)
    is_claimed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Preallowed Admission"
        verbose_name_plural = "Preallowed Admissions"

    def __str__(self):
        status = "Claimed" if self.is_claimed else "Unclaimed"
        return f"{self.admission_number} ({self.student_email}) - {status}"

class StudentProfile(models.Model):
    STATUS_CHOICES = [
        ('PENDING', 'Pending Review'),
        ('ACTIVE', 'Active'),
        ('REJECTED', 'Rejected'),
        ('GRADUATED', 'Graduated'),
    ]
    INTAKE_MONTH_CHOICES = [
        ('JAN', 'January'),
        ('MAR', 'March'),
        ('JUL', 'July'),
        ('SEP', 'September'),
    ]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, 
        on_delete=models.CASCADE, 
        related_name='student_profile'
    )
    admission_number = models.CharField(max_length=50, unique=True)
    phone_number = models.CharField(max_length=15)
    programme = models.ForeignKey('programmes.Programme', on_delete=models.PROTECT)
    class_group = models.ForeignKey(
        'programmes.ClassGroup', on_delete=models.PROTECT, null=True, blank=True,
        related_name='students',
    )
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='ACTIVE')
    intake_month = models.CharField(max_length=3, choices=INTAKE_MONTH_CHOICES, null=True, blank=True)
    intake_year = models.PositiveSmallIntegerField(null=True, blank=True)
    rejection_reason = models.TextField(blank=True)
    
    # Swapped CharField to JSONField to store the dynamic array of interest chips
    fields_of_interest = models.JSONField(default=list, help_text="List of selected interest chips")
    
    # Track verification strategy chosen by the student
    verification_method = models.CharField(max_length=10, default='otp')
    registered_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.user.email} ({self.admission_number})"
