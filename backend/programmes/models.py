from django.db import models


class Programme(models.Model):
    LEVEL_CHOICES = [
        ('L1', 'Certificate I'),
        ('L2', 'Certificate II'),
        ('L3', 'Certificate III'),
        ('L4', 'Diploma'),
        ('L5', 'Higher Diploma'),
        ('L6', 'Bachelor of Technology'),
    ]
    DURATION_CHOICES = [
        (6,  '6 Months'),  (12, '1 Year'),
        (18, '1.5 Years'), (24, '2 Years'), (36, '3 Years'),
    ]

    name            = models.CharField(max_length=200)
    code            = models.CharField(max_length=20, unique=True)
    level           = models.CharField(max_length=5, choices=LEVEL_CHOICES)
    duration_months = models.IntegerField(choices=DURATION_CHOICES, default=24)
    description     = models.TextField(blank=True)
    capacity        = models.IntegerField(default=40)
    is_active       = models.BooleanField(default=True)
    subject_tags    = models.TextField(blank=True)
    min_grade       = models.CharField(max_length=5, default='C')
    created_at      = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} ({self.get_level_display()})"

    @property
    def tags_list(self):
        return [t.strip().lower() for t in self.subject_tags.split(',') if t.strip()]

    class Meta:
        db_table = 'programmes'


class IntakeGroup(models.Model):
    """
    A cohort of students — e.g. EEE-L5 September 2024.
    Created by HOD. Links students, trainer assignments, timetable.
    """
    INTAKE_MONTHS = [
        ('JAN','January'), ('MAR','March'),
        ('JUL','July'),    ('SEP','September'),
    ]
    STATUS_CHOICES = [
        ('UPCOMING',   'Upcoming'),
        ('ACTIVE',     'Active'),
        ('COMPLETED',  'Completed'),
    ]

    programme     = models.ForeignKey(
        Programme, on_delete=models.CASCADE, related_name='intake_groups'
    )
    name          = models.CharField(
        max_length=100,
        help_text='Auto-generated e.g. EEE-L5 SEP 2024'
    )
    intake_month  = models.CharField(max_length=3, choices=INTAKE_MONTHS)
    intake_year   = models.IntegerField()
    status        = models.CharField(max_length=20, choices=STATUS_CHOICES, default='UPCOMING')
    capacity      = models.IntegerField(default=40)
    created_by    = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL,
        null=True, related_name='created_intakes'
    )
    created_at    = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.name:
            self.name = f"{self.programme.code} {self.intake_month} {self.intake_year}"
        super().save(*args, **kwargs)

    @property
    def student_count(self):
        from students.models import StudentProfile
        return StudentProfile.objects.filter(
            intake_month=self.intake_month,
            intake_year=self.intake_year,
            enrollments__programme=self.programme,
        ).distinct().count()

    def __str__(self):
        return self.name

    class Meta:
        db_table        = 'intake_groups'
        unique_together = ('programme', 'intake_month', 'intake_year')
        ordering        = ['-intake_year', 'intake_month']


class UnitTrainerAssignment(models.Model):
    """
    Assigns a trainer to teach a specific CDACC unit for a specific intake.
    HOD creates these assignments.
    """
    intake_group  = models.ForeignKey(
        IntakeGroup, on_delete=models.CASCADE, related_name='trainer_assignments'
    )
    unit          = models.ForeignKey(
        'assessment.CDACCUnit', on_delete=models.CASCADE, related_name='trainer_assignments'
    )
    trainer       = models.ForeignKey(
        'accounts.User', on_delete=models.CASCADE,
        related_name='unit_assignments',
        limit_choices_to={'role__name': 'TRAINER'},
    )
    assigned_at   = models.DateTimeField(auto_now_add=True)
    assigned_by   = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL,
        null=True, related_name='made_unit_assignments'
    )

    def __str__(self):
        return f"{self.trainer.get_full_name()} → {self.unit.unit_code} ({self.intake_group})"

    class Meta:
        db_table        = 'unit_trainer_assignments'
        unique_together = ('intake_group', 'unit')


class ProgrammeRequest(models.Model):
    """
    HOD requests a new programme. Principal approves.
    """
    STATUS_CHOICES = [
        ('PENDING',   'Pending Principal Review'),
        ('APPROVED',  'Approved'),
        ('REJECTED',  'Rejected'),
    ]

    requested_by  = models.ForeignKey(
        'accounts.User', on_delete=models.CASCADE, related_name='programme_requests'
    )
    name          = models.CharField(max_length=200)
    code          = models.CharField(max_length=20)
    level         = models.CharField(max_length=5, choices=Programme.LEVEL_CHOICES)
    duration_months = models.IntegerField(default=24)
    description   = models.TextField(blank=True)
    justification = models.TextField(
        help_text='Why is this programme needed? Market demand, student interest etc.'
    )
    status        = models.CharField(max_length=20, choices=STATUS_CHOICES, default='PENDING')
    reviewed_by   = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL,
        null=True, blank=True, related_name='reviewed_programme_requests'
    )
    review_notes  = models.TextField(blank=True)
    created_at    = models.DateTimeField(auto_now_add=True)
    reviewed_at   = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"{self.code} — {self.name} [{self.status}]"

    class Meta:
        db_table = 'programme_requests'
        ordering = ['-created_at']
