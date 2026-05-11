from django.db import models
from django.utils import timezone

INTAKE_MONTHS = [
    ('JAN', 'January'),
    ('MAR', 'March'),
    ('JUL', 'July'),
    ('SEP', 'September'),
]

def student_photo_path(instance, filename):
    ext = filename.split('.')[-1]
    return f'students/photos/{instance.admission_number}.{ext}'

class StudentProfile(models.Model):
    GENDER_CHOICES = [
        ('M', 'Male'), ('F', 'Female'), ('O', 'Other'), ('N', 'Prefer not to say')
    ]
    COUNTY_CHOICES = [
        ('Nairobi', 'Nairobi'), ('Mombasa', 'Mombasa'), ('Kisumu', 'Kisumu'),
        ('Nakuru', 'Nakuru'), ('Eldoret', 'Eldoret'), ('Thika', 'Thika'),
        ('Nyeri', 'Nyeri'), ('Machakos', 'Machakos'), ('Kakamega', 'Kakamega'),
        ('Kisii', 'Kisii'), ('Meru', 'Meru'), ('Garissa', 'Garissa'),
        ('Kitale', 'Kitale'), ('Malindi', 'Malindi'), ('Other', 'Other'),
    ]
    MARITAL_CHOICES = [
        ('S', 'Single'), ('M', 'Married'), ('D', 'Divorced'), ('W', 'Widowed')
    ]
    RELIGION_CHOICES = [
        ('Christian', 'Christian'), ('Muslim', 'Muslim'),
        ('Hindu', 'Hindu'), ('Other', 'Other'), ('None', 'None')
    ]
    STATUS_CHOICES = [
        ('PENDING',   'Pending - Awaiting fee payment'),
        ('ACTIVE',    'Active - Fully Enrolled'),
        ('DEFERRED',  'Deferred'),
        ('WITHDRAWN', 'Withdrawn'),
        ('GRADUATED', 'Graduated'),
        ('SUSPENDED', 'Suspended'),
    ]

    user = models.OneToOneField(
        'accounts.User', on_delete=models.CASCADE, related_name='student_profile'
    )
    admission_number = models.CharField(max_length=20, unique=True, null=True, blank=True)
    intake_term = models.CharField(max_length=50, null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='PENDING')

    date_of_birth         = models.DateField()
    gender                = models.CharField(max_length=1, choices=GENDER_CHOICES)
    national_id           = models.CharField(max_length=20, blank=True)
    birth_certificate_no  = models.CharField(max_length=30, blank=True)
    nationality           = models.CharField(max_length=60, default='Kenyan')
    religion              = models.CharField(max_length=20, choices=RELIGION_CHOICES, blank=True)
    marital_status        = models.CharField(max_length=1, choices=MARITAL_CHOICES, default='S')
    photo                 = models.ImageField(upload_to=student_photo_path, null=True, blank=True)

    phone_number          = models.CharField(max_length=15)
    alternative_phone     = models.CharField(max_length=15, blank=True)
    email                 = models.EmailField(blank=True)
    county                = models.CharField(max_length=40, choices=COUNTY_CHOICES)
    sub_county            = models.CharField(max_length=60, blank=True)
    ward                  = models.CharField(max_length=60, blank=True)
    postal_address        = models.CharField(max_length=100, blank=True)

    kcse_index_number     = models.CharField(max_length=20, blank=True)
    kcse_year             = models.IntegerField(null=True, blank=True)
    kcse_mean_grade       = models.CharField(max_length=5, blank=True)
    kcse_points           = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    previous_institution  = models.CharField(max_length=200, blank=True)
    highest_qualification = models.CharField(max_length=100, blank=True)
    areas_of_interest     = models.TextField(blank=True)
    birth_certificate = models.FileField(upload_to='students/docs/birth_certs/', null=True, blank=True)
    parent_id_copy = models.FileField(upload_to='students/docs/parents/', null=True, blank=True)
    parent_death_cert = models.FileField(upload_to='students/docs/parents/', null=True, blank=True, help_text="Required for orphans")

    intake_month = models.CharField(max_length=3, choices=INTAKE_MONTHS, blank=True)
    intake_year  = models.IntegerField(null=True, blank=True)

    ai_recommended_programme = models.ForeignKey(
        'programmes.Programme', null=True, blank=True,
        on_delete=models.SET_NULL, related_name='ai_recommended_students'
    )
    ai_placement_confidence = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    ai_placement_reason     = models.TextField(blank=True)

    # Verified credentials based on official results
    verified_competencies   = models.JSONField(default=list, help_text='List of verified competency badges earned')

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        if not self.admission_number:
            self.admission_number = self._generate_admission_number()
        super().save(*args, **kwargs)

    def _generate_admission_number(self):
        year  = timezone.now().year
        count = StudentProfile.objects.filter(intake_year=year).count() + 1
        return f"TVET/{year}/{str(count).zfill(4)}"

    def __str__(self):
        return f"{self.admission_number} — {self.user.get_full_name()}"

    @property
    def age(self):
        today = timezone.now().date()
        return today.year - self.date_of_birth.year - ((today.month, today.day) < (self.date_of_birth.month, self.date_of_birth.day))

    @property
    @property
    def is_cleared(self):
        # Link to the Finance Ledger
        try:
            ledger = self.ledger
            total_fees = ledger.total_charged or 0
            paid = ledger.total_paid or 0
            if total_fees == 0: return False
            return float(paid) >= (float(total_fees) * self.required_fee_percentage)
        except Exception:
            return False
            (today.month, today.day) < (self.date_of_birth.month, self.date_of_birth.day)
 
    @property
    @property
    def is_cleared(self):
        # Link to the Finance Ledger
        try:
            ledger = self.ledger
            total_fees = ledger.total_charged or 0
            paid = ledger.total_paid or 0
            if total_fees == 0: return False
            return float(paid) >= (float(total_fees) * self.required_fee_percentage)
        except Exception:
            return False
        )
 
    @property
    @property
    def is_cleared(self):
        # Link to the Finance Ledger
        try:
            ledger = self.ledger
            total_fees = ledger.total_charged or 0
            paid = ledger.total_paid or 0
            if total_fees == 0: return False
            return float(paid) >= (float(total_fees) * self.required_fee_percentage)
        except Exception:
            return False

    @property
    def interests_list(self):
        return [i.strip().lower() for i in self.areas_of_interest.split(',') if i.strip()]

    class Meta:
        db_table = 'student_profiles'
        ordering = ['-created_at']


class NextOfKin(models.Model):
    RELATIONSHIP_CHOICES = [
        ('Father', 'Father'), ('Mother', 'Mother'), ('Guardian', 'Guardian'),
        ('Sibling', 'Sibling'), ('Spouse', 'Spouse'), ('Uncle', 'Uncle'),
        ('Aunt', 'Aunt'), ('Other', 'Other'),
    ]
    student           = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name='next_of_kin')
    full_name         = models.CharField(max_length=150)
    relationship      = models.CharField(max_length=20, choices=RELATIONSHIP_CHOICES)
    phone_number      = models.CharField(max_length=15)
    alternative_phone = models.CharField(max_length=15, blank=True)
    email             = models.EmailField(blank=True)
    id_number         = models.CharField(max_length=20, blank=True)
    occupation        = models.CharField(max_length=100, blank=True)
    postal_address    = models.CharField(max_length=100, blank=True)
    county            = models.CharField(max_length=60, blank=True)
    is_primary        = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.full_name} ({self.relationship}) → {self.student.admission_number}"

    class Meta:
        db_table = 'next_of_kin'


class DisabilityRecord(models.Model):
    DISABILITY_TYPES = [
        ('VISUAL', 'Visual Impairment'), ('HEARING', 'Hearing Impairment'),
        ('PHYSICAL', 'Physical/Motor Disability'), ('COGNITIVE', 'Cognitive/Learning Disability'),
        ('SPEECH', 'Speech/Communication'), ('MENTAL', 'Mental Health Condition'),
        ('CHRONIC', 'Chronic Illness'), ('OTHER', 'Other'),
    ]
    SEVERITY_CHOICES = [('MILD', 'Mild'), ('MODERATE', 'Moderate'), ('SEVERE', 'Severe')]

    student             = models.OneToOneField(StudentProfile, on_delete=models.CASCADE, related_name='disability_record')
    has_disability      = models.BooleanField(default=False)
    disability_type     = models.CharField(max_length=20, choices=DISABILITY_TYPES, blank=True)
    severity            = models.CharField(max_length=10, choices=SEVERITY_CHOICES, blank=True)
    description         = models.TextField(blank=True)
    support_required    = models.TextField(blank=True)
    medical_certificate = models.FileField(upload_to='students/medical/', null=True, blank=True)
    birth_certificate = models.FileField(upload_to='students/documents/birth_certs/', null=True, blank=True)
    parent_id_copy = models.FileField(upload_to='students/documents/parents/', null=True, blank=True)
    admission_letter = models.FileField(upload_to='students/documents/admission/', null=True, blank=True)
    created_at          = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        if self.has_disability:
            return f"{self.student.admission_number} — {self.get_disability_type_display()}"
        return f"{self.student.admission_number} — No disability declared"

    class Meta:
        db_table = 'disability_records'


class Enrollment(models.Model):
    STATUS_CHOICES = [
        ('ENROLLED', 'Enrolled'), ('DEFERRED', 'Deferred'),
        ('COMPLETED', 'Completed'), ('WITHDRAWN', 'Withdrawn'),
    ]
    student           = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name='enrollments')
    programme         = models.ForeignKey('programmes.Programme', on_delete=models.CASCADE, related_name='enrollments')
    enrolled_at       = models.DateTimeField(auto_now_add=True)
    status            = models.CharField(max_length=20, choices=STATUS_CHOICES, default='ENROLLED')
    is_ai_recommended = models.BooleanField(default=False)
    academic_year     = models.CharField(max_length=10, default='2024/2025')
    term              = models.CharField(max_length=20, default='Term 1')
    notes             = models.TextField(blank=True)

    def __str__(self):
        return f"{self.student.admission_number} → {self.programme.name}"

    class Meta:
        db_table        = 'enrollments'
        unique_together = ('student', 'programme', 'academic_year')
