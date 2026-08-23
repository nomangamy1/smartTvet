from django.db import models
from django.contrib.auth.models import AbstractUser, UserManager as DjangoUserManager
from django.core.exceptions import ValidationError
from django.conf import settings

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
            raise ValueError('The Email field must be set')
        
        # Create user object directly - bypass AbstractUser's username handling
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra_fields):
        """
        Create and save a regular user with the given email and password.
        NO username parameter is accepted.
        """
        extra_fields.setdefault('is_staff', False)
        extra_fields.setdefault('is_superuser', False)
        return self._create_user(email, password, **extra_fields)

    def create_superuser(self, email, password=None, **extra_fields):
        """
        Create and save a superuser with the given email and password.
        NO username parameter is accepted.
        """
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        
        if extra_fields.get('is_staff') is not True:
            raise ValueError('Superuser must have is_staff=True.')
        if extra_fields.get('is_superuser') is not True:
            raise ValueError('Superuser must have is_superuser=True.')
        
        return self._create_user(email, password, **extra_fields)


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
    
    # ========== FIELD CONFIGURATION ==========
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
    must_change_password = models.BooleanField(default=False)
    failed_login_attempts = models.IntegerField(default=0)
    is_locked = models.BooleanField(default=False)
    
    # ========== AUTHENTICATION CONFIGURATION ==========
    # Tell Django to use email for authentication
    USERNAME_FIELD = 'email'
    
    # Tell Django NOT to ask for anything else during createsuperuser
    # (email and password are always required)
    REQUIRED_FIELDS = []
    
    # Use custom manager that strips username
    objects = CustomUserManager()
    
    # ========== META CONFIGURATION ==========
    class Meta:
        db_table = 'accounts_user'
        verbose_name = 'User'
        verbose_name_plural = 'Users'
        # Prevent Django from looking for username field in migrations
        unique_together = []
    
    def __str__(self):
        return self.email

    @property
    def role_name(self):
        return getattr(self.role, 'name', None)
    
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
    
    def save(self, *args, **kwargs):
        """
        DEFENSIVE BARRIER #4: Pre-save hook
        Ensure username is None before saving to database
        """
        self.username = None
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
    
    def __str__(self):
        return self.name
    
    class Meta:
        db_table = 'accounts_role'
        verbose_name = 'Role'
        verbose_name_plural = 'Roles'
        ordering = ['name']


class Department(models.Model):
    """Canonical department model. HOD and Trainer Users link here via User.department."""
    name = models.CharField(max_length=255, unique=True)
    code = models.CharField(max_length=50, unique=True)
    description = models.TextField(blank=True, default='')
    is_active = models.BooleanField(default=True)
    hod = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='hod_of',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def trainer_count(self):
        return self.members.filter(role__name='TRAINER').count()

    @property
    def student_count(self):
        from students.models import StudentProfile
        return StudentProfile.objects.filter(
            programme__department=self
        ).count()

    def __str__(self):
        return f"{self.code} — {self.name}"

    class Meta:
        db_table = 'accounts_department'
        verbose_name = 'Department'
        verbose_name_plural = 'Departments'
        ordering = ['name']
