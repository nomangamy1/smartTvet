from django.db import models
from django.utils import timezone
from accounts.models import User
from programmes.models import Programme

# Intake months for UI/forms
INTAKE_MONTHS = [
    ('JAN', 'January'),
    ('MAR', 'March'),
    ('JUL', 'July'),
    ('SEP', 'September'),
]


def student_photo_path(instance, filename):
    # instance: StudentProfile
    return f"students/photos/{instance.id}/{filename}"


class StudentProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='student_profile')

    admission_number = models.CharField(max_length=20, null=True, blank=True, unique=True)

    # Intake
    intake_term = models.CharField(max_length=50, null=True, blank=True)
    intake_month = models.CharField(max_length=3, null=True, blank=True, choices=INTAKE_MONTHS)
    intake_year = models.IntegerField(null=True, blank=True)

    STATUS_CHOICES = [
        ('PENDING', 'Pending - Awaiting fee payment'),
        ('ACTIVE', 'Active - Fully Enrolled'),
        ('DEFERRED', 'Deferred'),
        ('WITHDRAWN', 'Withdrawn'),
        ('GRADUATED', 'Graduated'),
        ('SUSPENDED', 'Suspended'),
    ]

    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='PENDING')

    # Bio
    date_of_birth = models.DateField()
    gender = models.CharField(
        max_length=1,
        choices=[
            ('M', 'Male'),
            ('F', 'Female'),
            ('O', 'Other'),
            ('N', 'Prefer not to say'),
        ],
    )

    national_id = models.CharField(max_length=20, blank=True)
    birth_certificate_no = models.CharField(max_length=30, blank=True)
    nationality = models.CharField(max_length=60, default='Kenyan')
    religion = models.CharField(
        max_length=20,
        blank=True,
        choices=[('Christian', 'Christian'), ('Muslim', 'Muslim'), ('Hindu', 'Hindu'), ('Other', 'Other'), ('None', 'None')],
    )

    MARITAL_CHOICES = [('S', 'Single'), ('M', 'Married'), ('D', 'Divorced'), ('W', 'Widowed')]
    marital_status = models.CharField(max_length=1, choices=MARITAL_CHOICES, default='S')

    photo = models.ImageField(blank=True, null=True, upload_to=student_photo_path)

    phone_number = models.CharField(max_length=15)
    alternative_phone = models.CharField(max_length=15, blank=True)
    email = models.EmailField(max_length=254, blank=True)

    # Location
    county = models.CharField(
        max_length=40,
        choices=[
            ('Nairobi', 'Nairobi'),
            ('Mombasa', 'Mombasa'),
            ('Kisumu', 'Kisumu'),
            ('Nakuru', 'Nakuru'),
            ('Eldoret', 'Eldoret'),
            ('Thika', 'Thika'),
            ('Nyeri', 'Nyeri'),
            ('Machakos', 'Machakos'),
            ('Kakamega', 'Kakamega'),
            ('Kisii', 'Kisii'),
            ('Meru', 'Meru'),
            ('Garissa', 'Garissa'),
            ('Kitale', 'Kitale'),
            ('Malindi', 'Malindi'),
            ('Other', 'Other'),
        ],
    )
    sub_county = models.CharField(max_length=60, blank=True)
    ward = models.CharField(max_length=60, blank=True)
    postal_address = models.CharField(max_length=100, blank=True)

    # KCSE / Academics
    kcse_index_number = models.CharField(max_length=20, blank=True)
    kcse_year = models.IntegerField(null=True, blank=True)
    kcse_mean_grade = models.CharField(max_length=5, blank=True)
    kcse_points = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)

    previous_institution = models.CharField(max_length=200, blank=True)
    highest_qualification = models.CharField(max_length=100, blank=True)
    areas_of_interest = models.TextField(blank=True)

    # Documents
    birth_certificate = models.FileField(blank=True, null=True, upload_to='students/docs/birth_certs/')
    parent_id_copy = models.FileField(blank=True, null=True, upload_to='students/docs/parents/')
    parent_death_cert = models.FileField(
        blank=True,
        null=True,
        help_text='Required for orphans',
        upload_to='students/docs/parents/',
    )

    # AI placement
    ai_recommended_programme = models.ForeignKey(
        Programme,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='ai_recommended_students',
    )
    ai_placement_confidence = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    ai_placement_reason = models.TextField(blank=True)

    verified_competencies = models.JSONField(
        default=list,
        help_text='List of verified competency badges earned',
    )

    # Finance fields are added by later migrations; keep defaults here to avoid mismatches.
    is_cleared = models.BooleanField(default=False, help_text='Finance clearance status')
    required_fee_percentage = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=50.0,
        help_text='Percentage of fees required for active status',
    )

    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def generate_and_assign_adm(self):
        """Called manually by the Registrar during the approval process"""
        if not self.admission_number:
            year = timezone.now().year
            count = StudentProfile.objects.filter(intake_year=year).count() + 1
            self.admission_number = f"TVET/{year}/{str(count).zfill(4)}"
            self.save(update_fields=['admission_number', 'updated_at'])

    def __str__(self):
        return f"{self.admission_number or 'PENDING'} — {self.user.get_full_name()}"


class NextOfKin(models.Model):
    relationship_choices = [
        ('Father', 'Father'),
        ('Mother', 'Mother'),
        ('Guardian', 'Guardian'),
        ('Sibling', 'Sibling'),
        ('Spouse', 'Spouse'),
        ('Uncle', 'Uncle'),
        ('Aunt', 'Aunt'),
        ('Other', 'Other'),
    ]

    student = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name='next_of_kin')

    full_name = models.CharField(max_length=150)
    relationship = models.CharField(max_length=20, choices=relationship_choices)

    phone_number = models.CharField(max_length=15)
    alternative_phone = models.CharField(max_length=15, blank=True)
    email = models.EmailField(max_length=254, blank=True)

    id_number = models.CharField(max_length=20, blank=True)
    occupation = models.CharField(max_length=100, blank=True)

    postal_address = models.CharField(max_length=100, blank=True)
    county = models.CharField(max_length=60, blank=True)

    is_primary = models.BooleanField(default=True)

    class Meta:
        db_table = 'next_of_kin'

    def __str__(self):
        return f"{self.full_name} ({self.relationship})"


class DisabilityRecord(models.Model):
    disability_type_choices = [
        ('VISUAL', 'Visual Impairment'),
        ('HEARING', 'Hearing Impairment'),
        ('PHYSICAL', 'Physical/Motor Disability'),
        ('COGNITIVE', 'Cognitive/Learning Disability'),
        ('SPEECH', 'Speech/Communication'),
        ('MENTAL', 'Mental Health Condition'),
        ('CHRONIC', 'Chronic Illness'),
        ('OTHER', 'Other'),
    ]

    severity_choices = [('MILD', 'Mild'), ('MODERATE', 'Moderate'), ('SEVERE', 'Severe')]

    # Migration showed student as OneToOneField
    student = models.OneToOneField(StudentProfile, on_delete=models.CASCADE, related_name='disability_record')

    has_disability = models.BooleanField(default=False)
    disability_type = models.CharField(max_length=20, blank=True, choices=disability_type_choices)
    severity = models.CharField(max_length=10, blank=True, choices=severity_choices)

    description = models.TextField(blank=True)
    support_required = models.TextField(blank=True)

    medical_certificate = models.FileField(blank=True, null=True, upload_to='students/medical/')
    birth_certificate = models.FileField(blank=True, null=True, upload_to='students/documents/birth_certs/')
    parent_id_copy = models.FileField(blank=True, null=True, upload_to='students/documents/parents/')
    admission_letter = models.FileField(blank=True, null=True, upload_to='students/documents/admission/')

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'disability_records'

    def __str__(self):
        return f"Disability for {self.student.user.get_full_name()}"


class Enrollment(models.Model):
    STATUS_CHOICES = [
        ('ENROLLED', 'Enrolled'),
        ('DEFERRED', 'Deferred'),
        ('COMPLETED', 'Completed'),
        ('WITHDRAWN', 'Withdrawn'),
    ]

    student = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name='enrollments')
    programme = models.ForeignKey(Programme, on_delete=models.CASCADE, related_name='enrollments')

    enrolled_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='ENROLLED')
    is_ai_recommended = models.BooleanField(default=False)

    academic_year = models.CharField(max_length=10, default='2024/2025')
    term = models.CharField(max_length=20, default='Term 1')
    notes = models.TextField(blank=True)

    class Meta:
        db_table = 'enrollments'
        unique_together = ('student', 'programme', 'academic_year')

    def __str__(self):
        return f"{self.student.admission_number} -> {self.programme} ({self.academic_year})"

