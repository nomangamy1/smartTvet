import random
import string
from datetime import timedelta

from django.db import models
from django.conf import settings
from django.utils import timezone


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
    STATUS_PENDING = 'PENDING'
    STATUS_ACTIVE = 'ACTIVE'
    STATUS_REJECTED = 'REJECTED'
    STATUS_SUSPENDED = 'SUSPENDED'

    STATUS_CHOICES = [
        (STATUS_PENDING, 'Pending'),
        (STATUS_ACTIVE, 'Active'),
        (STATUS_REJECTED, 'Rejected'),
        (STATUS_SUSPENDED, 'Suspended'),
    ]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='student_profile'
    )
    admission_number = models.CharField(max_length=50, unique=True)
    phone_number = models.CharField(max_length=15)
    programme = models.ForeignKey('programmes.Programme', on_delete=models.PROTECT)

    # Lifecycle
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_PENDING)
    is_verified = models.BooleanField(default=False, help_text="Email/OTP verified")

    # Swapped CharField to JSONField to store the dynamic array of interest chips
    fields_of_interest = models.JSONField(default=list, help_text="List of selected interest chips")

    # Track verification strategy chosen by the student
    verification_method = models.CharField(max_length=10, default='otp')
    registered_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.user.email} ({self.admission_number})"


class VerificationToken(models.Model):
    """Time-limited OTP token used to verify a student's email address."""

    OTP_LENGTH = 6
    EXPIRY_MINUTES = 15

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='verification_tokens'
    )
    otp = models.CharField(max_length=10)
    created_at = models.DateTimeField(auto_now_add=True)
    is_used = models.BooleanField(default=False)

    class Meta:
        verbose_name = "Verification Token"
        verbose_name_plural = "Verification Tokens"
        ordering = ['-created_at']

    @classmethod
    def generate_for(cls, user):
        """Invalidate previous tokens and create a fresh OTP for the user."""
        cls.objects.filter(user=user, is_used=False).update(is_used=True)
        otp = ''.join(random.choices(string.digits, k=cls.OTP_LENGTH))
        return cls.objects.create(user=user, otp=otp)

    @property
    def is_expired(self):
        return timezone.now() > self.created_at + timedelta(minutes=self.EXPIRY_MINUTES)

    def __str__(self):
        return f"OTP for {self.user.email} ({'used' if self.is_used else 'active'})"
