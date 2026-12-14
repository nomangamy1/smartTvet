from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.contrib.auth.models import AbstractUser, UserManager as DjangoUserManager
from django.core.exceptions import ValidationError

class Department(models.Model):
    """Department model shared across HODs, Trainers, and Students."""
    name = models.CharField(max_length=255, unique=True)
    code = models.CharField(max_length=50, unique=True)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    hod = models.OneToOneField(
        'accounts.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='headed_department',
    )
    programmes = models.ManyToManyField(
        'programmes.Programme',
        blank=True,
        related_name='departments',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    setup_checklist = models.JSONField(default=dict, blank=True)

    def __str__(self):
        return f'{self.code} – {self.name}'

    @property
    def trainer_count(self):
        return self.members.filter(role__name='TRAINER').count()

    @property
    def student_count(self):
        return self.members.filter(role__name='STUDENT', is_active=True).count()

    class Meta:
        db_table = 'accounts_department'
        verbose_name = 'Department'
        verbose_name_plural = 'Departments'
        ordering = ['name']

class CustomUserManager(DjangoUserManager):
    """
    Custom manager that COMPLETELY strips 'username' from all creation flows.
    This prevents Django's internal AbstractUser from ever seeing the username parameter.
    
    KEY FIX: Override _create_user at the LOWEST level to intercept all calls.
    """
    
    def _create_user(self, email, password, **extra_fields):
        """
        Internal method override - strip username at the SOURCE before super() is called.
        This catches ALL internal Django calls (simplejwt, auth backends, etc.)
        """
        # Remove username BEFORE any super() call
        extra_fields.pop('username', None)
        
        # Validate email
        if not email:
            raise ValueError('Email is required')
        email = self.normalize_email(email)
        user  = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra_fields):
        extra_fields.pop('username', None)
        if not email:
            raise ValueError('Email is required')
        return self._create_user(email, password, **extra_fields)

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('is_staff',     True)
        extra_fields.setdefault('is_superuser', True)
        return self.create_user(email, password, **extra_fields)


class User(AbstractUser):
    """
    Custom User model using EMAIL as the primary authentication field.
    
    ✅ CRITICAL FIXES APPLIED:
    - username field is set to None (completely removed from model)
    - USERNAME_FIELD = 'email' tells Django to use email everywhere
    - REQUIRED_FIELDS = [] (only email + password are always required)
    - Custom __init__ and __setattr__ provide defensive barriers
    - Custom manager (_create_user) strips username at source
    
    HOW THE FIX WORKS:
    1. Manager's _create_user() strips 'username' before creating model instance
    2. Model's __init__() catches any stragglers with kwargs.pop('username', None)
    3. Model's __setattr__() prevents username from ever being set as attribute
    4. Meta configuration tells Django to ignore username everywhere
    """
    
    # Remove the username field completely
    username = None
    
    # Email is the unique identifier
    email = models.EmailField(unique=True)
    
    # Custom fields
    role = models.ForeignKey(
        'accounts.Role',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='users'
    )
    department = models.ForeignKey(
        'accounts.Department',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='members',
    )

    # Auth / security fields
    must_change_password = models.BooleanField(default=False)
    token_version = models.PositiveIntegerField(default=0)
    failed_login_attempts = models.PositiveSmallIntegerField(default=0)
    is_locked = models.BooleanField(default=False)
    
    # Tell Django to use email for authentication
    USERNAME_FIELD = 'email'
    
    # Tell Django NOT to ask for anything else during createsuperuser
    # (email and password are always required)
    REQUIRED_FIELDS = []
    
    # Use custom manager that strips username
    objects = CustomUserManager()
    
    class Meta:
        db_table = 'audit_logs'
        ordering = ["-date_joined"]

    def __str__(self):
        return self.email

    @property
    def role_name(self):
        """Return the role name string, or None."""
        return getattr(self.role, 'name', None)

    def get_full_name(self):
        """Return the first and last name, falling back to email."""
        full = f'{self.first_name} {self.last_name}'.strip()
        return full if full else self.email
    
    def __init__(self, *args, **kwargs):
        """
        DEFENSIVE BARRIER #1: Strip username before calling parent __init__
        This catches external code that tries to pass username
        """
        if 'username' in kwargs:
            kwargs.pop('username')
        super().__init__(*args, **kwargs)
    
    def __setattr__(self, name, value):
        """
        DEFENSIVE BARRIER #2: Prevent username attribute from ever being set
        This catches internal code trying to set self.username
        """
        if name == 'username':
            # Silently ignore attempts to set username
            return
        super().__setattr__(name, value)
    
    def clean(self):
        """
        DEFENSIVE BARRIER #3: Validation layer
        Ensure username stays None during full_clean()
        """
        super().clean()
        if hasattr(self, 'username') and self.username is not None:
            self.username = None
        if self.role_name in {
            'ADMINISTRATOR', 'PRINCIPAL', 'DEPUTY_PRINCIPAL',
            'REGISTRAR', 'FINANCE_OFFICER', 'DEAN_OF_STUDENTS',
        }:
            self.department = None
        if self.role_name in {'HOD', 'TRAINER'} and self.department_id is None:
            raise ValidationError('A department is required for HOD and trainer accounts.')
    
    def save(self, *args, **kwargs):
        """
        DEFENSIVE BARRIER #4: Pre-save hook
        Ensure username is None before saving to database
        """
        self.username = None
        if getattr(self.role, 'name', None) in {
            'ADMINISTRATOR', 'PRINCIPAL', 'DEPUTY_PRINCIPAL',
            'REGISTRAR', 'FINANCE_OFFICER', 'DEAN_OF_STUDENTS',
        }:
            self.department = None
        super().save(*args, **kwargs)


class Role(models.Model):
    """Role model for role-based access control (RBAC)"""
    name = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True)
    permissions = models.ManyToManyField(
        'auth.Permission',
        blank=True,
        related_name='roles'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'notifications'
        ordering = ['-created_at']

    def __str__(self):
        return self.name
    
    class Meta:
        db_table = 'accounts_role'
        verbose_name = 'Role'
        verbose_name_plural = 'Roles'
        ordering = ['name']


class PrivilegedLoginOTP(models.Model):
    user = models.ForeignKey(
        'accounts.User',
        on_delete=models.CASCADE,
        related_name='login_otps',
    )
    challenge = models.CharField(max_length=64, unique=True)
    code_hash = models.CharField(max_length=64)
    expires_at = models.DateTimeField()
    attempts = models.PositiveSmallIntegerField(default=0)
    consumed_at = models.DateTimeField(null=True, blank=True)
    request_ip = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'accounts_privileged_login_otp'
        ordering = ['-created_at']


class AuditLog(models.Model):
    """Simple audit trail for user actions."""
    user = models.ForeignKey(
        'accounts.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='audit_logs',
    )
    action = models.CharField(max_length=100)
    detail = models.TextField(blank=True)
    timestamp = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'{self.timestamp} — {self.action}'

    class Meta:
        db_table = 'accounts_auditlog'
        ordering = ["-timestamp"]


class PrincipalTransfer(models.Model):
    outgoing = models.ForeignKey(User, on_delete=models.PROTECT, related_name='outgoing_principal_transfers')
    incoming = models.ForeignKey(User, on_delete=models.PROTECT, related_name='incoming_principal_transfers')
    initiated_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='initiated_principal_transfers')
    previous_role = models.ForeignKey(Role, on_delete=models.PROTECT, null=True, blank=True, related_name='+')
    previous_department = models.ForeignKey(Department, on_delete=models.PROTECT, null=True, blank=True, related_name='+')
    status = models.CharField(max_length=10, choices=[('PENDING', 'Pending'), ('ACCEPTED', 'Accepted'), ('CANCELLED', 'Cancelled')], default='PENDING')
    created_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['status'], condition=models.Q(status='PENDING'), name='one_pending_principal_transfer'),
        ]


class AdmissionRecord(models.Model):
    """Pre-admission records used to gate student self-registration."""
    admission_number = models.CharField(max_length=50, unique=True)
    email = models.EmailField()
    department = models.CharField(max_length=100, blank=True)
    is_used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.admission_number

    class Meta:
        db_table = 'accounts_admissionrecord'


class Notification(models.Model):
    """In-app notifications sent to users."""
    TYPES = [
        ('RESULT', 'Result'),
        ('ATTACHMENT', 'Attachment'),
        ('KNOWLEDGE', 'Knowledge'),
        ('FEE', 'Fee'),
        ('GENERAL', 'General'),
    ]
    recipient = models.ForeignKey(
        'accounts.User',
        on_delete=models.CASCADE,
        related_name='notifications',
    )
    title = models.CharField(max_length=255)
    body = models.TextField(blank=True)
    notif_type = models.CharField(max_length=20, choices=TYPES, default='GENERAL')
    link = models.CharField(max_length=255, blank=True)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'{self.recipient.email}: {self.title}'

    class Meta:
        db_table = 'accounts_notification'
        ordering = ['-created_at']


class CampusEvent(models.Model):
    title = models.CharField(max_length=150)
    description = models.TextField(blank=True, max_length=2000)
    venue = models.CharField(max_length=150)
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    radius_metres = models.PositiveIntegerField(null=True, blank=True)
    audience_all = models.BooleanField(default=False)
    departments = models.ManyToManyField(Department, blank=True, related_name='campus_events')
    managed_department = models.ForeignKey(Department, null=True, blank=True, on_delete=models.PROTECT, related_name='managed_events')
    created_by = models.ForeignKey('accounts.User', null=True, on_delete=models.SET_NULL, related_name='created_campus_events')
    is_cancelled = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['starts_at', 'pk']


def notify(recipient, title, body='', notif_type='GENERAL', link=''):
    """Helper to create a Notification record."""
    Notification.objects.create(
        recipient=recipient,
        title=title,
        body=body,
        notif_type=notif_type,
        link=link,
    )
