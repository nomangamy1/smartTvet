from django.db import models
from django.contrib.auth.models import AbstractUser, UserManager

class CustomUserManager(UserManager):
    def create_user(self, email, password=None, **extra_fields):
        # Remove username if it's passed to avoid "unexpected keyword argument"
        extra_fields.pop('username', None)
        return super().create_user(email, password, **extra_fields)

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.pop('username', None)
        return super().create_superuser(email, password, **extra_fields)

class User(AbstractUser):
    # Disable username field
    username = None 
    
    # Required fields
    email = models.EmailField(unique=True)
    role = models.ForeignKey('accounts.Role', on_delete=models.SET_NULL, null=True, blank=True)
    department = models.CharField(max_length=100, null=True, blank=True)
    
    # Configure Auth
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = [] 

    objects = CustomUserManager()

    def __str__(self):
        return self.email
