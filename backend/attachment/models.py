"""
attachment/models.py — SmartTVET Module 11
==========================================
Industrial Attachment Tracking

Models:
  AttachmentCompany     — companies that accept RVTTI students
  AttachmentPlacement   — a student's attachment at a company
  AttachmentReport      — weekly/monthly student progress reports
  CompanySaturation     — tracks how many students are at each company
"""
from django.db import models
from django.utils import timezone


ATTACHMENT_STATUS = [
    ('SEARCHING',  'Searching for Placement'),
    ('APPLIED',    'Application Sent'),
    ('CONFIRMED',  'Placement Confirmed'),
    ('ONGOING',    'Currently on Attachment'),
    ('COMPLETED',  'Attachment Completed'),
    ('CANCELLED',  'Cancelled / Withdrawn'),
]

SECTOR_CHOICES = [
    ('MANUFACTURING',  'Manufacturing & Production'),
    ('ELECTRICAL',     'Electrical & Power'),
    ('ICT',            'ICT & Computing'),
    ('AUTOMOTIVE',     'Automotive & Transport'),
    ('CONSTRUCTION',   'Construction & Civil'),
    ('HOSPITALITY',    'Hospitality & Tourism'),
    ('FASHION',        'Fashion & Design'),
    ('GOVERNMENT',     'Government & County'),
    ('PARASTATAL',     'Parastatal / State Corp'),
    ('NGO',            'NGO / International'),
    ('OTHER',          'Other'),
]


class AttachmentCompany(models.Model):
    """
    A company or organisation that accepts attachment students.
    Built up over time as students go on placement.
    Also populated by AI search recommendations.
    """
    name             = models.CharField(max_length=200)
    sector           = models.CharField(max_length=20, choices=SECTOR_CHOICES)
    county           = models.CharField(max_length=100)
    town             = models.CharField(max_length=100, blank=True)
    physical_address = models.TextField(blank=True)
    contact_person   = models.CharField(max_length=150, blank=True)
    contact_phone    = models.CharField(max_length=20, blank=True)
    contact_email    = models.EmailField(blank=True)
    website          = models.URLField(blank=True)

    # Which programmes this company is suitable for
    suitable_programmes = models.ManyToManyField(
        'programmes.Programme',
        blank=True,
        related_name='attachment_companies',
    )

    # Capacity and saturation
    max_students_per_intake = models.IntegerField(
        default=2,
        help_text='Maximum RVTTI students at this company at one time'
    )
    is_verified      = models.BooleanField(
        default=False,
        help_text='Verified by RVTTI staff — real company with confirmed contact'
    )
    is_active        = models.BooleanField(default=True)
    accepts_attachment = models.BooleanField(default=True)

    # Track history
    total_students_hosted = models.IntegerField(default=0)
    avg_supervisor_rating = models.DecimalField(
        max_digits=3, decimal_places=1, null=True, blank=True,
        help_text='Average rating given by supervisors to RVTTI students'
    )
    hire_after_attachment_count = models.IntegerField(
        default=0,
        help_text='How many RVTTI students were hired after attachment here'
    )

    # AI-generated or staff-added
    added_by_ai      = models.BooleanField(default=False)
    notes            = models.TextField(blank=True)
    created_at       = models.DateTimeField(auto_now_add=True)
    updated_at       = models.DateTimeField(auto_now=True)

    def current_student_count(self):
        """How many students are currently on attachment here."""
        return self.placements.filter(status='ONGOING').count()

    def saturation_score(self):
        """0.0 = empty, 1.0 = full, >1.0 = over capacity."""
        if self.max_students_per_intake == 0:
            return 1.0
        return self.current_student_count() / self.max_students_per_intake

    def is_saturated(self):
        return self.saturation_score() >= 1.0

    def __str__(self):
        return f"{self.name} — {self.county} [{self.sector}]"

    class Meta:
        db_table  = 'attachment_companies'
        ordering  = ['county', 'name']


class AttachmentPlacement(models.Model):
    """
    A student's industrial attachment placement.
    One record per student per attachment period.
    """
    student          = models.ForeignKey(
        'students.StudentProfile',
        on_delete=models.CASCADE,
        related_name='attachments',
    )
    company          = models.ForeignKey(
        AttachmentCompany,
        on_delete=models.SET_NULL,
        null=True,
        related_name='placements',
    )
    programme        = models.ForeignKey(
        'programmes.Programme',
        on_delete=models.SET_NULL,
        null=True,
    )
    status           = models.CharField(
        max_length=20, choices=ATTACHMENT_STATUS, default='SEARCHING'
    )

    # Dates
    start_date       = models.DateField(null=True, blank=True)
    end_date         = models.DateField(null=True, blank=True)
    expected_weeks   = models.IntegerField(default=12)

    # Supervisor at the company
    supervisor_name  = models.CharField(max_length=150, blank=True)
    supervisor_phone = models.CharField(max_length=20, blank=True)
    supervisor_email = models.EmailField(blank=True)

    # Outcomes
    supervisor_score = models.IntegerField(
        null=True, blank=True,
        help_text='Score given by company supervisor (1-10)'
    )
    supervisor_feedback = models.TextField(blank=True)
    was_hired_after  = models.BooleanField(
        null=True,
        help_text='Was the student offered a job after attachment?'
    )
    hire_details     = models.TextField(blank=True)

    # RVTTI tracking
    assigned_by      = models.ForeignKey(
        'accounts.User',
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='assigned_attachments',
    )
    notes            = models.TextField(blank=True)
    created_at       = models.DateTimeField(auto_now_add=True)
    updated_at       = models.DateTimeField(auto_now=True)

    def duration_weeks(self):
        if self.start_date and self.end_date:
            return (self.end_date - self.start_date).days // 7
        return None

    def __str__(self):
        return f"{self.student.admission_number} @ {self.company} [{self.status}]"

    class Meta:
        db_table = 'attachment_placements'
        ordering = ['-created_at']


class AttachmentReport(models.Model):
    """
    Weekly or monthly report submitted by student during attachment.
    Feeds back into competency record.
    """
    REPORT_TYPES = [
        ('WEEKLY',   'Weekly Report'),
        ('MONTHLY',  'Monthly Report'),
        ('FINAL',    'Final Report'),
    ]
    placement        = models.ForeignKey(
        AttachmentPlacement,
        on_delete=models.CASCADE,
        related_name='reports',
    )
    report_type      = models.CharField(max_length=10, choices=REPORT_TYPES)
    week_number      = models.IntegerField(null=True, blank=True)
    activities       = models.TextField(help_text='What did the student do this week?')
    skills_practiced = models.TextField(blank=True, help_text='Which CDACC skills were applied?')
    challenges       = models.TextField(blank=True)
    supervisor_comment = models.TextField(blank=True)
    file             = models.FileField(
        upload_to='attachment/reports/', null=True, blank=True
    )
    submitted_at     = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.placement.student.admission_number} — {self.report_type} {self.week_number or ''}"

    class Meta:
        db_table = 'attachment_reports'
        ordering = ['-submitted_at']


class AIAttachmentRecommendation(models.Model):
    """
    AI-generated attachment recommendations for a student.
    Generated ~3 months before their attachment semester.
    Cached and refreshed monthly.
    """
    student          = models.ForeignKey(
        'students.StudentProfile',
        on_delete=models.CASCADE,
        related_name='attachment_recommendations',
    )
    programme        = models.ForeignKey(
        'programmes.Programme',
        on_delete=models.SET_NULL,
        null=True,
    )
    recommendations_json = models.TextField(
        help_text='JSON array of recommended companies/locations'
    )
    generated_at     = models.DateTimeField(auto_now_add=True)
    search_context   = models.TextField(blank=True)
    is_active        = models.BooleanField(default=True)

    class Meta:
        db_table = 'ai_attachment_recommendations'
        ordering = ['-generated_at']
