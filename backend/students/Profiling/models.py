from django.db import models
from django.utils import timezone
from accounts.models import User

class StudentProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    # Allow null/blank for the self-registration phase
    admission_number = models.CharField(max_length=25, unique=True, null=True, blank=True)
    intake_year = models.IntegerField(default=timezone.now().year)
    status = models.CharField(
        max_length=20, 
        choices=[('PENDING', 'Pending'), ('ADMITTED', 'Admitted')],
        default='PENDING'
    )
    # ... keep your existing fields below ...
    
    def generate_and_assign_adm(self):
        """Called manually by the Registrar during the approval process"""
        if not self.admission_number:
            year = timezone.now().year
            count = StudentProfile.objects.filter(intake_year=year).count() + 1
            self.admission_number = f"TVET/{year}/{str(count).zfill(4)}"
            self.save()

    def __str__(self):
        return f"{self.admission_number or 'PENDING'} — {self.user.get_full_name()}"
