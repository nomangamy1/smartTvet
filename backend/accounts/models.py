from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone


class Role(models.Model):
    PRINCIPAL        = 'PRINCIPAL'
    TRAINER          = 'TRAINER'
    STUDENT          = 'STUDENT'
    REGISTRAR        = 'REGISTRAR'
    FINANCE_OFFICER  = 'FINANCE_OFFICER'
    HOD              = 'HOD'
    DEPARTMENT_ADMIN = 'DEPARTMENT_ADMIN'
    INDUSTRY_PARTNER = 'INDUSTRY_PARTNER'
    ALUMNI_OFFICER   = 'ALUMNI_OFFICER'
    DEPUTY_PRINCIPAL = 'DEPUTY_PRINCIPAL'
    ALUMNI           = 'ALUMNI'

    ROLE_CHOICES = [
        (PRINCIPAL,        'Principal'),
        (TRAINER,          'Trainer'),
        (STUDENT,          'Student'),
        (REGISTRAR,        'Registrar'),
        (FINANCE_OFFICER,  'Finance Officer'),
        (HOD,              'Head of Department'),
        (DEPARTMENT_ADMIN, 'Department Admin'),
        (INDUSTRY_PARTNER, 'Industry Partner'),
        (ALUMNI_OFFICER,   'Alumni Officer'),
        (DEPUTY_PRINCIPAL, 'Deputy Principal'),
        (ALUMNI,           'Alumni'),
    ]

    name        = models.CharField(max_length=50, choices=ROLE_CHOICES, unique=True)
    description = models.TextField(blank=True)
    created_at  = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.get_name_display()

    class Meta:
        db_table = 'roles'


class Department(models.Model):
    hod = models.OneToOneField("User", on_delete=models.SET_NULL, null=True, blank=True, related_name="managed_department")
    name        = models.CharField(max_length=200, unique=True)
    code        = models.CharField(max_length=20, unique=True)
    description = models.TextField(blank=True)
    hod         = models.OneToOneField(
        'User', on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='hod_of_department',
    )
    programmes  = models.ManyToManyField(
        'programmes.Programme',
        blank=True,
        related_name='department',
    )
    is_active   = models.BooleanField(default=True)
    created_at  = models.DateTimeField(auto_now_add=True)
    updated_at  = models.DateTimeField(auto_now=True)

    @property
    def trainer_count(self):
        return self.members.filter(role__name='TRAINER').count()

    @property
    def student_count(self):
        try:
            from students.models import StudentProfile
            programme_ids = self.programmes.values_list('id', flat=True)
            return StudentProfile.objects.filter(
                enrollments__programme_id__in=programme_ids,
                status='ACTIVE'
            ).distinct().count()
        except Exception:
            return 0

    def __str__(self):
        return f"{self.code} — {self.name}"

    class Meta:
        db_table = 'departments'
        ordering = ['code']


class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError('Email is required')
        email = self.normalize_email(email)
        user  = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('is_staff',     True)
        extra_fields.setdefault('is_superuser', True)
        return self.create_user(email, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    email                 = models.EmailField(unique=True)
    first_name            = models.CharField(max_length=100)
    last_name             = models.CharField(max_length=100)
    phone                 = models.CharField(max_length=20, blank=True)
    role                  = models.ForeignKey(
        Role, on_delete=models.SET_NULL, null=True, blank=True
    )
    department            = models.ForeignKey(
        Department, on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='members',
    )
    profile_photo         = models.ImageField(upload_to='profiles/', null=True, blank=True)
    is_active             = models.BooleanField(default=True)
    is_staff              = models.BooleanField(default=False)
    date_joined           = models.DateTimeField(default=timezone.now)
    last_login_ip         = models.GenericIPAddressField(null=True, blank=True)
    failed_login_attempts = models.IntegerField(default=0)
    is_locked             = models.BooleanField(default=False)
    must_change_password  = models.BooleanField(default=False)

    objects = UserManager()

    USERNAME_FIELD  = 'email'
    REQUIRED_FIELDS = ['first_name', 'last_name']

    def __str__(self):
        return f"{self.first_name} {self.last_name} ({self.role})"

    def get_full_name(self):
        return f"{self.first_name} {self.last_name}".strip()

    def get_short_name(self):
        return self.first_name

    @property
    def full_name(self):
        return self.get_full_name()

    @property
    def role_name(self):
        return self.role.name if self.role else None

    @property
    def department_name(self):
        return self.department.name if self.department else None

    @property
    def department_code(self):
        return self.department.code if self.department else None

    class Meta:
        db_table = 'users'


class AuditLog(models.Model):
    ACTION_LOGIN           = 'LOGIN'
    ACTION_LOGOUT          = 'LOGOUT'
    ACTION_FAILED_LOGIN    = 'FAILED_LOGIN'
    ACTION_PASSWORD_CHANGE = 'PASSWORD_CHANGE'
    ACTION_PROFILE_UPDATE  = 'PROFILE_UPDATE'

    ACTION_CHOICES = [
        (ACTION_LOGIN,           'Login'),
        (ACTION_LOGOUT,          'Logout'),
        (ACTION_FAILED_LOGIN,    'Failed Login'),
        (ACTION_PASSWORD_CHANGE, 'Password Change'),
        (ACTION_PROFILE_UPDATE,  'Profile Update'),
    ]

    user       = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    action     = models.CharField(max_length=50)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.TextField(blank=True)
    timestamp  = models.DateTimeField(auto_now_add=True)
    details    = models.JSONField(default=dict, blank=True)
    target     = models.CharField(max_length=200, blank=True)

    class Meta:
        db_table = 'audit_logs'
        ordering = ['-timestamp']

    def __str__(self):
        return f"{self.user} — {self.action} at {self.timestamp}"


class Notification(models.Model):
    TYPES = [
        ('RESULT',      'Result Posted'),
        ('ATTACHMENT',  'Attachment Update'),
        ('APPLICATION', 'Application Update'),
        ('FEE',         'Fee Payment'),
        ('KNOWLEDGE',   'Contribution Update'),
        ('PASSWORD',    'Password Reset'),
        ('SYSTEM',      'System Notice'),
        ('ATTENDANCE',  'Attendance Alert'),
        ('GENERAL',     'General'),
    ]

    recipient  = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notifications')
    notif_type = models.CharField(max_length=20, choices=TYPES, default='GENERAL')
    title      = models.CharField(max_length=200)
    body       = models.TextField(blank=True)
    link       = models.CharField(max_length=200, blank=True)
    is_read    = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'notifications'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.recipient.get_full_name()} — {self.title}"


def notify(recipient, title, body='', notif_type='GENERAL', link=''):
    Notification.objects.create(
        recipient=recipient, title=title,
        body=body, notif_type=notif_type, link=link,
    )
