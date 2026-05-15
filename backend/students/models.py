from django.db import models
from django.conf import settings

class StudentProfile(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='helper_profile')
    
    # Bridge to Official TVET Records
    admission_number = models.CharField(max_length=30, unique=True)
    
    # Educational Context
    course_name = models.CharField(max_length=100) # e.g., "Diploma in AI & Software Engineering"
    department = models.CharField(max_length=100) # e.g., "ICT Department"
    intake_period = models.CharField(max_length=20) # e.g., "Sept 2025"
    
    # AI Engine Data Points
    field_of_interest = models.CharField(max_length=255) # For personalized coaching
    career_goals = models.TextField(blank=True) # For AI job matching
    
    # Personal & Location
    age = models.IntegerField()
    home_county = models.CharField(max_length=50) # To suggest local bursaries/opportunities
    current_residence = models.CharField(max_length=100) # For logistics/attendance analytics
    
    # Sync Status
    is_synced_with_school = models.BooleanField(default=False)
    last_data_pull = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.user.first_name} | {self.admission_number} | {self.course_name}"
