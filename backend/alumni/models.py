"""
employment/models.py — SmartTVET Module 8 v2
=============================================
Module-based job recommendations.

A CDACC programme is divided into modules (Module 1, Module 2, etc.)
Each module has N units. When a student passes ALL units in a module,
that module is "complete" and the AI searches for jobs matching
the combined skills of that module.

Models:
  ProgrammeModule       — defines a module (e.g. "Module 1") within a programme
  ModuleUnit            — links a CDACCUnit to a ProgrammeModule
  StudentModuleProgress — tracks how many units a student has passed per module
  ModuleJobRecommendation — AI-generated job recommendations for a completed module
  JobApplication        — student applies/saves a recommended job
  EmploymentOutcome     — actual hiring outcome
"""

from django.db import models
from django.utils import timezone


# ── Programme Module definition ───────────────────────────────

class ProgrammeModule(models.Model):
    """
    A module within a CDACC programme.
    e.g. Programme: EEE-L5, Module: 1
         Units: Electrical Safety, DC Circuits, AC Circuits, Wiring Installation, Testing

    Created by Registrar/HOD when setting up the programme curriculum.
    """
    programme       = models.ForeignKey(
        'programmes.Programme',
        on_delete=models.CASCADE,
        related_name='programme_modules',
    )
    module_number   = models.IntegerField(
        help_text='e.g. 1 for Module 1, 2 for Module 2'
    )
    module_name     = models.CharField(
        max_length=200,
        help_text='e.g. "Electrical Safety & Basic Circuits"'
    )
    description     = models.TextField(
        blank=True,
        help_text='What skills does completing this module give the student?'
    )
    units           = models.ManyToManyField(
        'assessment.CDACCUnit',
        related_name='programme_modules',
        blank=True,
        help_text='The CDACC units that make up this module'
    )
    # Skills summary used by AI when searching for jobs
    # e.g. "DC circuit wiring, electrical safety, basic fault diagnosis"
    skills_summary  = models.TextField(
        blank=True,
        help_text='Comma-separated skills this module teaches. Used by AI for job search.'
    )
    is_active       = models.BooleanField(default=True)
    created_at      = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.programme.code} — Module {self.module_number}: {self.module_name}"

    class Meta:
        db_table        = 'programme_modules'
        unique_together = ('programme', 'module_number')
        ordering        = ['programme', 'module_number']


# ── Student module progress ───────────────────────────────────

class StudentModuleProgress(models.Model):
    """
    Tracks how many units a student has passed in each module.
    Recomputed automatically when a CDACC result is entered.

    is_complete = True when units_passed == total_units
    Completion triggers AI job search for this module.
    """
    student         = models.ForeignKey(
        'students.StudentProfile',
        on_delete=models.CASCADE,
        related_name='module_progress',
    )
    module          = models.ForeignKey(
        ProgrammeModule,
        on_delete=models.CASCADE,
        related_name='student_progress',
    )
    total_units     = models.IntegerField(default=0)
    units_passed    = models.IntegerField(default=0)
    is_complete     = models.BooleanField(default=False)
    completed_at    = models.DateTimeField(null=True, blank=True)
    computed_at     = models.DateTimeField(auto_now=True)

    @property
    def progress_pct(self):
        if self.total_units == 0:
            return 0
        return round(self.units_passed / self.total_units * 100)

    @property
    def units_remaining(self):
        return max(0, self.total_units - self.units_passed)

    def __str__(self):
        status = "✓ Complete" if self.is_complete else f"{self.units_passed}/{self.total_units}"
        return f"{self.student.admission_number} | {self.module} | {status}"

    class Meta:
        db_table        = 'student_module_progress'
        unique_together = ('student', 'module')
        ordering        = ['module__module_number']


# ── AI Job Recommendations ────────────────────────────────────

class ModuleJobRecommendation(models.Model):
    """
    AI-generated job recommendations for a student who completed a module.

    Stored so we don't call the AI on every page load.
    Refreshed every 7 days (jobs market changes).
    Each recommendation = one job found via web search.

    jobs_data JSON structure:
    [
      {
        "title":        "Electrical Installation Technician",
        "organisation": "Kenya Power & Lighting Company",
        "location":     "Eldoret / Nairobi",
        "job_type":     "Full-Time",
        "sector":       "Parastatal",
        "description":  "...",
        "why_match":    "You passed DC Circuits and Electrical Wiring units",
        "how_to_apply": "careers.kplc.co.ke or email ...",
        "salary":       "KES 35,000–50,000/month",
        "source_url":   "https://...",
        "urgency":      "Open"
      },
      ...
    ]
    """
    student         = models.ForeignKey(
        'students.StudentProfile',
        on_delete=models.CASCADE,
        related_name='job_recommendations',
    )
    module          = models.ForeignKey(
        ProgrammeModule,
        on_delete=models.CASCADE,
        related_name='job_recommendations',
    )
    jobs_data       = models.JSONField(
        default=list,
        help_text='List of job recommendation dicts from AI web search'
    )
    search_query    = models.TextField(
        blank=True,
        help_text='The search query used to generate these recommendations'
    )
    generated_at    = models.DateTimeField(auto_now_add=True)
    refreshed_at    = models.DateTimeField(auto_now=True)

    @property
    def is_stale(self):
        """Recommendations older than 7 days should be refreshed."""
        cutoff = timezone.now() - __import__('datetime').timedelta(days=7)
        return self.refreshed_at < cutoff

    def __str__(self):
        return f"{self.student.admission_number} | {self.module} | {len(self.jobs_data)} jobs"

    class Meta:
        db_table        = 'module_job_recommendations'
        unique_together = ('student', 'module')
        ordering        = ['module__module_number']


# ── Job Application ───────────────────────────────────────────

class JobApplication(models.Model):
    """
    Student saves or applies for a recommended job.
    Since jobs come from external sources, we store the job details
    as a snapshot rather than linking to an internal JobListing.
    """
    STATUS_CHOICES = [
        ('SAVED',      'Saved'),
        ('APPLIED',    'Applied'),
        ('SHORTLISTED','Shortlisted'),
        ('OFFERED',    'Offer Received'),
        ('ACCEPTED',   'Accepted'),
        ('REJECTED',   'Rejected'),
    ]

    student         = models.ForeignKey(
        'students.StudentProfile',
        on_delete=models.CASCADE,
        related_name='job_applications',
    )
    module          = models.ForeignKey(
        ProgrammeModule,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='applications',
    )
    # Snapshot of the job at time of saving
    job_title       = models.CharField(max_length=200)
    organisation    = models.CharField(max_length=200)
    location        = models.CharField(max_length=100, blank=True)
    job_type        = models.CharField(max_length=50, blank=True)
    source_url      = models.URLField(blank=True)
    how_to_apply    = models.TextField(blank=True)

    status          = models.CharField(max_length=20, choices=STATUS_CHOICES, default='SAVED')
    notes           = models.TextField(blank=True)
    applied_at      = models.DateTimeField(auto_now_add=True)
    updated_at      = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.student.admission_number} → {self.job_title} [{self.status}]"

    class Meta:
        db_table = 'job_applications'
        ordering = ['-applied_at']


# ── Employment Outcome ────────────────────────────────────────

class EmploymentOutcome(models.Model):
    """
    Records actual employment — when a student confirms they were hired.
    Feeds into Module 9 alumni tracking and institution reports.
    """
    JOB_TYPE_CHOICES = [
        ('FULL_TIME',  'Full-Time'),
        ('PART_TIME',  'Part-Time'),
        ('INTERNSHIP', 'Internship/Attachment'),
        ('CONTRACT',   'Contract'),
        ('SELF',       'Self Employed'),
    ]
    SECTOR_CHOICES = [
        ('GOVERNMENT', 'Government/County'),
        ('PRIVATE',    'Private Sector'),
        ('NGO',        'NGO/International'),
        ('PARASTATAL', 'Parastatal'),
        ('SELF',       'Self Employment'),
    ]

    student         = models.ForeignKey(
        'students.StudentProfile',
        on_delete=models.CASCADE,
        related_name='employment_outcomes',
    )
    employer_name   = models.CharField(max_length=200)
    job_title       = models.CharField(max_length=200)
    job_type        = models.CharField(max_length=20, choices=JOB_TYPE_CHOICES)
    sector          = models.CharField(max_length=20, choices=SECTOR_CHOICES)
    location        = models.CharField(max_length=100, blank=True)
    salary          = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    start_date      = models.DateField()
    is_current      = models.BooleanField(default=True)
    recorded_by     = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL,
        null=True, related_name='recorded_outcomes'
    )
    created_at      = models.DateTimeField(auto_now_add=True)
    notes           = models.TextField(blank=True)

    def __str__(self):
        return f"{self.student.admission_number} → {self.job_title} @ {self.employer_name}"

    class Meta:
        db_table = 'employment_outcomes'
        ordering = ['-start_date']