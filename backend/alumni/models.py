from django.db import models
from django.conf import settings

class AlumniProfile(models.Model):
    student = models.OneToOneField('students.StudentProfile', on_delete=models.CASCADE, related_name='alumni_profile')
    graduation_date = models.DateField(null=True, blank=True)
    current_status = models.CharField(max_length=100, default='Graduate')
    bio = models.TextField(blank=True)
    linkedin_url = models.URLField(blank=True)

    def __str__(self):
        return f"Alumni: {self.student.admission_number}"

class EmploymentUpdate(models.Model):
    alumni = models.ForeignKey(AlumniProfile, on_delete=models.CASCADE, related_name='employment_history')
    company = models.CharField(max_length=255)
    position = models.CharField(max_length=255)
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)
    is_current = models.BooleanField(default=False)

class EducationUpdate(models.Model):
    alumni = models.ForeignKey(AlumniProfile, on_delete=models.CASCADE, related_name='education_history')
    institution = models.CharField(max_length=255)
    qualification = models.CharField(max_length=255)
    completion_year = models.IntegerField()

class AlumniStory(models.Model):
    alumni = models.ForeignKey(AlumniProfile, on_delete=models.CASCADE)
    title = models.CharField(max_length=255)
    content = models.TextField()
    is_published = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
class Job(models.Model):
    title = models.CharField(max_length=255)
    company = models.CharField(max_length=255)
    location = models.CharField(max_length=255)
    description = models.TextField()
    required_module = models.CharField(max_length=100)  # Links to CDACC completed tracks
    salary_range = models.CharField(max_length=100, blank=True)
    posted_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.title} at {self.company}"
