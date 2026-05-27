from django.db import models
from django.contrib.auth.models import AbstractUser, UserManager

class CustomUserManager(UserManager):
    def create_user(self, email, password=None, **extra_fields):
        extra_fields.pop('username', None) # Force remove
        return super().create_user(email, password, **extra_fields)

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.pop('username', None) # Force remove
        return super().create_superuser(email, password, **extra_fields)

class User(AbstractUser):
    username = None # This must be here
    email = models.EmailField(unique=True)
    role = models.ForeignKey('accounts.Role', on_delete=models.SET_NULL, null=True, blank=True)
    department = models.CharField(max_length=100, null=True, blank=True)
    
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = []

    objects = CustomUserManager()

    def __init__(self, *args, **kwargs):
        kwargs.pop('username', None) # Force remove
        super().__init__(*args, **kwargs)
