from django.db import models
from django.contrib.auth.models import AbstractUser

class Department(models.Model):
    name = models.CharField(max_length=100, unique=True)
    code = models.CharField(max_length=20, unique=True)

    def __str__(self):
        return self.name

class User(AbstractUser):
    class Roles(models.TextChoices):
        ADMIN = 'ADMIN', 'System Admin'
        REGISTRAR = 'REGISTRAR', 'Registrar'
        HOD = 'HOD', 'Head of Department'
        TRAINER = 'TRAINER', 'Trainer'
        STUDENT = 'STUDENT', 'Student'

    role = models.CharField(max_length=20, choices=Roles.choices, default=Roles.ADMIN)
    department = models.ForeignKey(
        Department, 
        on_delete=models.SET_NULL, 
        null=True, 
        blank=True, 
        related_name='staff'
    )

class HODProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='hod_profile')
    department = models.OneToOneField(Department, on_delete=models.PROTECT, related_name='hod')
    id_number = models.CharField(max_length=20, unique=True)
    staff_reference_number = models.CharField(max_length=50, unique=True)
    date_appointed = models.DateField(auto_now_add=True)

    def __str__(self):
        return f"HOD {self.user.get_full_name()} - {self.department.name}"

class AdmissionRecord(models.Model):
    admission_number = models.CharField(max_length=50, unique=True)
    email = models.EmailField(unique=True)
    is_used = models.BooleanField(default=False)

    def __str__(self):
        return f"{self.admission_number} - {self.email}"
