"""
assessment/models.py — SmartTVET Module 6
==========================================
CDACC Examination Results & Digital Certificates

Key design decisions:
  - RVTTI has NO control over results — they only receive and record them
  - Registrar enters results manually from CDACC paper/PDF
  - A student is certified only when ALL required CDACC units are passed
  - Certificates are generated and stored — never regenerated (immutable record)
  - Results are editable by Registrar (CDACC sometimes issues corrections)
    but every edit creates an audit entry

Models:
  CDACCUnit         — a CDACC examination unit (e.g. "Electrical Installation Work I")
  CDACCExamSeries   — an exam sitting (e.g. "July/August 2025 Series")
  StudentResult     — one result per student per CDACC unit per series
  ResultAuditLog    — immutable log of every result entry or change
  ProgrammeCompletion — when a student passes all required units
  Certificate       — the digital certificate record
"""

from django.db import models
from django.utils import timezone
import uuid


# ── Grade constants ──────────────────────────────────────────

GRADE_CHOICES = [
    ('D',  'Distinction'),
    ('C',  'Credit'),
    ('P',  'Pass'),
    ('F',  'Fail'),
    ('ABS','Absent'),
    ('W',  'Withheld'),
    ('X',  'Cancelled'),
]

GRADE_ORDER = {'D': 4, 'C': 3, 'P': 2, 'F': 1, 'ABS': 0, 'W': 0, 'X': 0}

def is_passing_grade(grade):
    """D, C, P are passing. F, ABS, W, X are not."""
    return grade in ('D', 'C', 'P')


# ── CDACC Units ──────────────────────────────────────────────

class CDACCUnit(models.Model):
    """
    A CDACC examination unit.
    These map to the national CDACC curriculum — not RVTTI's internal units.
    Created by Registrar/Principal when setting up a programme.
    """
    programme       = models.ForeignKey(
        'programmes.Programme', on_delete=models.CASCADE,
        related_name='cdacc_units'
    )
    unit_code       = models.CharField(
        max_length=30,
        help_text='CDACC unit code e.g. EEE/OS/CU/001'
    )
    unit_name       = models.CharField(max_length=200)
    unit_level      = models.CharField(
        max_length=10,
        help_text='CDACC level e.g. Level 4, Level 5'
    )
    credits         = models.IntegerField(default=1)
    is_core         = models.BooleanField(
        default=True,
        help_text='Core units are required for certification. Electives are optional.'
    )
    sequence_number = models.IntegerField(
        default=1,
        help_text='Order in which this unit is normally examined (1, 2, 3...)'
    )
    is_active       = models.BooleanField(default=True)
    notes           = models.TextField(blank=True)

    def __str__(self):
        return f"{self.unit_code} — {self.unit_name} ({self.programme.code})"

    class Meta:
        db_table        = 'cdacc_units'
        unique_together = ('programme', 'unit_code')
        ordering        = ['programme', 'sequence_number']


# ── Exam Series ──────────────────────────────────────────────

class CDACCExamSeries(models.Model):
    """
    A CDACC examination sitting period.
    e.g. "March/April 2025 Series" or "July/August 2025 Series"
    CDACC typically runs 2-3 series per year.
    """
    name        = models.CharField(
        max_length=100,
        help_text='e.g. March/April 2025 Series'
    )
    year        = models.IntegerField()
    month_start = models.IntegerField(help_text='Start month (1=Jan, 7=Jul)')
    month_end   = models.IntegerField(help_text='End month')
    results_released = models.BooleanField(
        default=False,
        help_text='True when CDACC has officially released results for this series'
    )
    results_released_date = models.DateField(null=True, blank=True)
    notes       = models.TextField(blank=True)
    created_at  = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name

    class Meta:
        db_table = 'cdacc_exam_series'
        ordering = ['-year', '-month_start']


# ── Student Results ──────────────────────────────────────────

class StudentResult(models.Model):
    """
    One CDACC result per student per unit per exam series.
    Entered manually by the Registrar from CDACC paper/PDF results.

    Editable — CDACC sometimes issues corrections or re-marks.
    Every edit is recorded in ResultAuditLog.

    unique_together ensures a student can't have two results
    for the same unit in the same series.
    """
    student     = models.ForeignKey(
        'students.StudentProfile', on_delete=models.CASCADE,
        related_name='cdacc_results'
    )
    unit        = models.ForeignKey(
        CDACCUnit, on_delete=models.CASCADE,
        related_name='student_results'
    )
    series      = models.ForeignKey(
        CDACCExamSeries, on_delete=models.CASCADE,
        related_name='student_results'
    )
    grade       = models.CharField(max_length=3, choices=GRADE_CHOICES)
    score       = models.DecimalField(
        max_digits=5, decimal_places=2, null=True, blank=True,
        help_text='Raw score if provided on the result slip (optional)'
    )
    is_passing  = models.BooleanField(default=False)

    # Who entered/last updated this result
    entered_by  = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True,
        related_name='results_entered'
    )
    entered_at  = models.DateTimeField(auto_now_add=True)
    updated_by  = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='results_updated'
    )
    updated_at  = models.DateTimeField(auto_now=True)
    notes       = models.TextField(
        blank=True,
        help_text='e.g. "Re-mark applied per CDACC letter dated 12 Jan 2025"'
    )

    def save(self, *args, **kwargs):
        self.is_passing = is_passing_grade(self.grade)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.student.admission_number} | {self.unit.unit_code} | {self.grade} | {self.series.name}"

    class Meta:
        db_table        = 'student_results'
        unique_together = ('student', 'unit', 'series')
        ordering        = ['student', 'unit__sequence_number']


class ResultAuditLog(models.Model):
    """
    Immutable log of every result entry or change.
    Created automatically whenever a StudentResult is saved.
    """
    result          = models.ForeignKey(StudentResult, on_delete=models.CASCADE, related_name='audit_logs')
    action          = models.CharField(max_length=10, choices=[('CREATE','Created'),('UPDATE','Updated')])
    previous_grade  = models.CharField(max_length=3, blank=True)
    new_grade       = models.CharField(max_length=3)
    changed_by      = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True,
        related_name='result_audit_logs'
    )
    changed_at      = models.DateTimeField(auto_now_add=True)
    reason          = models.TextField(blank=True)
    ip_address      = models.GenericIPAddressField(null=True, blank=True)

    class Meta:
        db_table = 'result_audit_logs'
        ordering = ['-changed_at']


# ── Programme Completion ─────────────────────────────────────

class ProgrammeCompletion(models.Model):
    """
    Records when a student has passed ALL required CDACC core units
    for their programme.

    Computed automatically when results are entered — if every core
    CDACCUnit for the student's programme has a passing result,
    a ProgrammeCompletion is created.

    This is the trigger for certificate generation.
    """
    STATUS_CHOICES = [
        ('COMPLETE',    'Complete — All Units Passed'),
        ('IN_PROGRESS', 'In Progress — Some Units Pending'),
        ('FAILED',      'Has Failed Units — Resit Required'),
    ]

    student         = models.OneToOneField(
        'students.StudentProfile', on_delete=models.CASCADE,
        related_name='programme_completion'
    )
    programme       = models.ForeignKey(
        'programmes.Programme', on_delete=models.CASCADE,
        related_name='completions'
    )
    status          = models.CharField(max_length=20, choices=STATUS_CHOICES, default='IN_PROGRESS')

    # Completion tracking
    total_core_units    = models.IntegerField(default=0)
    units_passed        = models.IntegerField(default=0)
    units_failed        = models.IntegerField(default=0)
    units_pending       = models.IntegerField(default=0)
    completion_date     = models.DateField(null=True, blank=True)

    # The series in which the final unit was passed
    completed_in_series = models.ForeignKey(
        CDACCExamSeries, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='completions'
    )

    computed_at     = models.DateTimeField(auto_now=True)
    notes           = models.TextField(blank=True)

    @property
    def completion_percentage(self):
        if self.total_core_units == 0:
            return 0
        return round(self.units_passed / self.total_core_units * 100, 1)

    @property
    def is_complete(self):
        return self.status == 'COMPLETE'

    def __str__(self):
        return f"{self.student.admission_number} | {self.programme.code} | {self.status} ({self.completion_percentage}%)"

    class Meta:
        db_table = 'programme_completions'


# ── Certificate ──────────────────────────────────────────────

class Certificate(models.Model):
    """
    Digital certificate record.
    Generated once when ProgrammeCompletion.status becomes COMPLETE.
    Immutable after generation — represents the official RVTTI record
    of a student completing their CDACC-assessed programme.

    Note: This is an RVTTI completion record, NOT a CDACC certificate.
    CDACC issues their own physical certificates separately.
    This records RVTTI's acknowledgement of the student's completion.
    """
    STATUS_CHOICES = [
        ('DRAFT',   'Draft'),
        ('ISSUED',  'Issued'),
        ('REVOKED', 'Revoked'),
    ]

    # Unique certificate identifier
    certificate_number  = models.CharField(max_length=40, unique=True)
    uuid                = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)

    student             = models.OneToOneField(
        'students.StudentProfile', on_delete=models.CASCADE,
        related_name='certificate'
    )
    completion          = models.OneToOneField(
        ProgrammeCompletion, on_delete=models.CASCADE,
        related_name='certificate'
    )
    programme           = models.ForeignKey(
        'programmes.Programme', on_delete=models.CASCADE,
        related_name='certificates'
    )

    # Certificate content (snapshot at time of issue — never changes)
    student_name        = models.CharField(max_length=200)
    student_id_number   = models.CharField(max_length=30)   # National ID or Birth Cert
    programme_name      = models.CharField(max_length=200)
    cdacc_level         = models.CharField(max_length=50)
    completion_date     = models.DateField()
    issued_date         = models.DateField(default=timezone.now)

    # Results snapshot — stored as JSON so certificate is self-contained
    # Format: [{"unit_code": "...", "unit_name": "...", "grade": "P", "series": "..."}, ...]
    results_snapshot    = models.JSONField(default=list)

    status              = models.CharField(max_length=10, choices=STATUS_CHOICES, default='DRAFT')
    issued_by           = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True,
        related_name='certificates_issued'
    )
    revocation_reason   = models.TextField(blank=True)
    created_at          = models.DateTimeField(auto_now_add=True)

    @staticmethod
    def generate_certificate_number(year, student_id):
        count = Certificate.objects.filter(issued_date__year=year).count() + 1
        return f"RVTTI/CERT/{year}/{str(count).zfill(5)}"

    def __str__(self):
        return f"{self.certificate_number} — {self.student_name} — {self.programme_name}"

    class Meta:
        db_table = 'certificates'
        ordering = ['-issued_date']