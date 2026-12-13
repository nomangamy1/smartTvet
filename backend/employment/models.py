"""
employment/models.py — SmartTVET Module 8 v2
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


class TrainerAlias(models.Model):
    department = models.ForeignKey(
        'accounts.Department',
        on_delete=models.CASCADE,
        related_name='timetable_trainer_aliases',
    )
    trainer = models.ForeignKey(
        'accounts.User',
        on_delete=models.CASCADE,
        related_name='timetable_aliases',
    )
    name = models.CharField(max_length=200)
    shortform = models.CharField(max_length=50)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['department', 'shortform'],
                name='unique_department_trainer_shortform',
            ),
        ]
        ordering = ['shortform', 'name']

    def __str__(self):
        return f'{self.shortform} — {self.trainer.email}'


class DepartmentTimetable(models.Model):
    department = models.ForeignKey('accounts.Department', on_delete=models.PROTECT, related_name='timetables')
    starts_on = models.DateField()
    ends_on = models.DateField()
    published = models.BooleanField(default=True)
    published_by = models.ForeignKey('accounts.User', null=True, on_delete=models.SET_NULL)
    published_at = models.DateTimeField(auto_now_add=True)


class TimetableLesson(models.Model):
    timetable = models.ForeignKey(DepartmentTimetable, on_delete=models.CASCADE, related_name='lessons')
    class_group = models.ForeignKey('programmes.ClassGroup', on_delete=models.PROTECT)
    unit = models.ForeignKey('assessment.CDACCUnit', on_delete=models.PROTECT)
    trainer = models.ForeignKey('accounts.User', on_delete=models.PROTECT)
    weekday = models.PositiveSmallIntegerField()
    starts_at = models.TimeField()
    ends_at = models.TimeField()
    venue = models.CharField(max_length=150)


class LearningPlan(models.Model):
    schedule = models.ForeignKey(
        'employment.ModuleSchedule',
        on_delete=models.CASCADE,
        related_name='learning_plans',
    )
    unit = models.ForeignKey(
        'assessment.CDACCUnit',
        on_delete=models.CASCADE,
        related_name='learning_plans',
    )
    title = models.CharField(max_length=200)
    file = models.FileField(upload_to='learning_plans/%Y/%m/', max_length=255)
    file_name = models.CharField(max_length=255)
    extracted_text = models.TextField(blank=True)
    objectives = models.JSONField(default=list, blank=True)
    uploaded_by = models.ForeignKey(
        'accounts.User',
        on_delete=models.PROTECT,
        related_name='uploaded_learning_plans',
    )
    reviewed = models.BooleanField(default=False)
    uploaded_at = models.DateTimeField(auto_now_add=True)


class SessionPlan(models.Model):
    STATUS_CHOICES = [
        ('DRAFT', 'Draft'),
        ('PUBLISHED', 'Published'),
        ('CANCELLED', 'Cancelled'),
    ]
    schedule = models.ForeignKey(
        'employment.ModuleSchedule',
        on_delete=models.CASCADE,
        related_name='session_plans',
    )
    unit = models.ForeignKey(
        'assessment.CDACCUnit',
        on_delete=models.CASCADE,
        related_name='session_plans',
    )
    lesson = models.ForeignKey(
        TimetableLesson,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='session_plans',
    )
    learning_plan = models.ForeignKey(
        LearningPlan,
        on_delete=models.PROTECT,
        related_name='session_plans',
    )
    planned_date = models.DateField()
    starts_at = models.TimeField()
    ends_at = models.TimeField()
    title = models.CharField(max_length=200)
    objectives = models.JSONField(default=list, blank=True)
    content = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='DRAFT')
    notify_sent = models.BooleanField(default=False)
    notify_sent_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        'accounts.User',
        on_delete=models.PROTECT,
        related_name='created_session_plans',
    )
    created_at = models.DateTimeField(auto_now_add=True)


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
    # Specific to intake/class
    intake_year     = models.IntegerField(help_text='e.g. 2023 for CCSB23S')
    intake_month    = models.CharField(max_length=3, choices=[
        ('JAN', 'January'), ('MAR', 'March'), ('JUL', 'July'), ('SEP', 'September')
    ], help_text='Intake month for this class')
    # Module timeline
    start_date      = models.DateField(null=True, blank=True, help_text='When the module officially starts')
    end_date        = models.DateField(null=True, blank=True, help_text='When syllabus coverage should be complete')
    exam_deadline   = models.DateField(null=True, blank=True, help_text='Deadline for submitting exam results')
    is_active       = models.BooleanField(default=True)
    created_at      = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        intake_label = f"{self.get_intake_month_display()} {self.intake_year}"
        return f"{self.programme.code} — Module {self.module_number}: {self.module_name} ({intake_label})"

    class Meta:
        db_table        = 'programme_modules'
        unique_together = ('programme', 'module_number', 'intake_year', 'intake_month')
        ordering        = ['programme', 'intake_year', 'intake_month', 'module_number']


class ModulePhase(models.Model):
    PHASE_CHOICES = [('1', 'Phase 1'), ('2', 'Phase 2'), ('3', 'Phase 3')]
    module = models.ForeignKey(
        ProgrammeModule, on_delete=models.CASCADE, related_name='phases'
    )
    phase = models.CharField(max_length=1, choices=PHASE_CHOICES)
    name = models.CharField(max_length=200)
    starts_on = models.DateField()
    ends_on = models.DateField()

    class Meta:
        db_table = 'programme_module_phases'
        constraints = [
            models.UniqueConstraint(fields=['module', 'phase'], name='unique_module_phase')
        ]


# ── Module Schedule ───────────────────────────────────────────

class ModuleSchedule(models.Model):
    """
    Schedules a ProgrammeModule for a specific class/intake.
    HOD sets start_date, end_date, exam_deadline for each class.
    """
    module          = models.ForeignKey(
        ProgrammeModule,
        on_delete=models.CASCADE,
        related_name='schedules',
    )
    class_group     = models.ForeignKey(
        'programmes.ClassGroup', on_delete=models.PROTECT, null=True, blank=True,
        related_name='module_schedules',
    )
    class_code      = models.CharField(
        max_length=20,
        help_text='e.g. CCSB23S (Computer Science Batch 2023 September)'
    )
    intake_year     = models.IntegerField()
    intake_month    = models.CharField(max_length=3, choices=[
        ('JAN', 'January'), ('MAR', 'March'), ('JUL', 'July'), ('SEP', 'September')
    ])
    start_date      = models.DateField()
    end_date        = models.DateField()
    exam_deadline   = models.DateField()
    assigned_units  = models.ManyToManyField(
        'assessment.CDACCUnit',
        related_name='module_schedules',
        help_text='Units assigned to this class for this module'
    )
    created_by      = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True,
        related_name='created_schedules'
    )
    created_at      = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.module} | {self.class_code} | {self.start_date}"

    class Meta:
        db_table = 'module_schedules'
        unique_together = ('module', 'class_code')


class TeachingAssignment(models.Model):
    schedule = models.ForeignKey(ModuleSchedule, on_delete=models.CASCADE, related_name='teaching_assignments')
    unit = models.ForeignKey('assessment.CDACCUnit', on_delete=models.PROTECT, related_name='teaching_assignments')
    trainer = models.ForeignKey('accounts.User', on_delete=models.PROTECT, related_name='teaching_assignments')
    assigned_by = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True, related_name='created_teaching_assignments',
    )
    assigned_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['schedule', 'unit', 'trainer'], name='unique_teaching_assignment'),
        ]


# ── Student Module Declaration ────────────────────────────────

class StudentModuleDeclaration(models.Model):
    """
    At the start of a module, student declares which units they will take.
    Must match the assigned_units for their class schedule.
    """
    student         = models.ForeignKey(
        'students.StudentProfile',
        on_delete=models.CASCADE,
        related_name='module_declarations',
    )
    schedule        = models.ForeignKey(
        ModuleSchedule,
        on_delete=models.CASCADE,
        related_name='student_declarations',
    )
    declared_units  = models.ManyToManyField(
        'assessment.CDACCUnit',
        related_name='student_declarations',
        help_text='Units the student declares they will take in this module'
    )
    declared_at     = models.DateTimeField(auto_now_add=True)
    is_locked       = models.BooleanField(default=False, help_text='Locked after exam deadline')

    def __str__(self):
        return f"{self.student.admission_number} declared {self.declared_units.count()} units for {self.schedule}"

    class Meta:
        db_table        = 'student_module_declarations'
        unique_together = ('student', 'schedule')


# ── Student Self-Reported Result ──────────────────────────────

class StudentSelfReportedResult(models.Model):
    """
    Student uploads CDACC transcript for verification.
    HOD/Trainer reviews the entire transcript.
    """
    STATUS_CHOICES = [
        ('PENDING',   'Pending Verification'),
        ('VERIFIED',  'Verified by HOD/Trainer'),
        ('REJECTED',  'Rejected — Needs Correction'),
    ]

    student         = models.ForeignKey(
        'students.StudentProfile',
        on_delete=models.CASCADE,
        related_name='self_reported_results',
    )
    module          = models.ForeignKey(
        ProgrammeModule,
        on_delete=models.CASCADE,
        related_name='self_reported_results',
    )
    transcript_scan = models.FileField(
        upload_to='students/transcripts/',
        help_text='Scanned CDACC transcript'
    )
    submitted_at    = models.DateTimeField(auto_now_add=True)
    status          = models.CharField(max_length=20, choices=STATUS_CHOICES, default='PENDING')
    reviewed_by     = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='reviewed_transcripts'
    )
    reviewed_at     = models.DateTimeField(null=True, blank=True)
    review_notes    = models.TextField(blank=True)

    def __str__(self):
        return f"{self.student.admission_number} transcript for {self.module} | {self.status}"

    class Meta:
        db_table        = 'student_self_reported_results'
        unique_together = ('student', 'module')


# ── Student module progress ───────────────────────────────────

class StudentModuleProgress(models.Model):
    """
    Tracks how many units a student has passed in each module.
    Recomputed automatically when self-reported results are verified.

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