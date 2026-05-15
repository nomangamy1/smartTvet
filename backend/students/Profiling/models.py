import os
from django.db import models
from django.utils import timezone
from accounts.models import User

def student_photo_path(instance, filename):
    ext = filename.split('.')[-1]
    filename = f"{instance.admission_number or instance.user.id}.{ext}"
    return os.path.join('students/photos/', filename)

INTAKE_MONTHS = [(1, 'January'), (5, 'May'), (9, 'September')]

class StudentProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    admission_number = models.CharField(max_length=25, unique=True, null=True, blank=True)
    intake_year = models.IntegerField(default=timezone.now().year)
    intake_month = models.IntegerField(choices=INTAKE_MONTHS, default=1)
    status = models.CharField(
        max_length=20, 
        choices=[('PENDING', 'Pending'), ('ADMITTED', 'Admitted')],
        default='PENDING'
    )
    # Restore the photo field for the migration
    photo = models.ImageField(upload_to=student_photo_path, null=True, blank=True)
    
    # Metadata fields
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    # Additional fields
    phone_number = models.CharField(max_length=15, blank=True)
    county = models.CharField(max_length=100, blank=True)
    date_of_birth = models.DateField(null=True, blank=True)
    gender = models.CharField(max_length=10, blank=True)

    def generate_and_assign_adm(self):
        """Called manually by the Registrar during approval"""
        if not self.admission_number:
            year = timezone.now().year
            count = StudentProfile.objects.filter(intake_year=year).count() + 1
            self.admission_number = f"TVET/{year}/{str(count).zfill(4)}"
            self.save()

    def __str__(self):
        return f"{self.admission_number or 'PENDING'} — {self.user.get_full_name()}"

class NextOfKin(models.Model):
    student = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name='next_of_kin')
    full_name = models.CharField(max_length=150)
    relationship = models.CharField(max_length=50)
    phone_number = models.CharField(max_length=15)
    is_primary = models.BooleanField(default=True)

class DisabilityRecord(models.Model):
    student = models.OneToOneField(StudentProfile, on_delete=models.CASCADE, related_name='disability_record')
    has_disability = models.BooleanField(default=False)
    description = models.TextField(blank=True)

class Enrollment(models.Model):
    student = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name='enrollments')
    programme = models.ForeignKey('programmes.Programme', on_delete=models.CASCADE)
    status = models.CharField(max_length=20, default='ENROLLED')
    is_ai_recommended = models.BooleanField(default=False)
    enrolled_at = models.DateTimeField(auto_now_add=True)
