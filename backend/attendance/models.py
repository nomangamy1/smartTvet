from django.db import models
from django.utils import timezone


class Session(models.Model):
    """
    A scheduled class/workshop session.
    Trainers create sessions; attendance is marked against them.
    """
    SESSION_TYPES = [
        ('THEORY',    'Theory Class'),
        ('PRACTICAL', 'Practical / Workshop'),
        ('FIELD',     'Field Trip'),
        ('ONLINE',    'Online Session'),
        ('EXAM',      'Examination'),
    ]

    unit = models.ForeignKey(
        'assessment.CDACCUnit', on_delete=models.CASCADE,
        related_name='sessions'
    )
    trainer = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL,
        null=True, related_name='sessions'
    )
    schedule = models.ForeignKey(
        'employment.ModuleSchedule', on_delete=models.PROTECT,
        null=True, blank=True, related_name='attendance_sessions'
    )
    session_type = models.CharField(max_length=20, choices=SESSION_TYPES, default='THEORY')
    date = models.DateField()
    start_time = models.TimeField()
    end_time = models.TimeField()
    venue = models.CharField(max_length=100, blank=True)
    topic = models.CharField(max_length=200, blank=True)
    notes = models.TextField(blank=True)
    is_cancelled = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.unit.code} — {self.date} ({self.session_type})"

    @property
    def duration_minutes(self):
        from datetime import datetime, date
        start = datetime.combine(date.today(), self.start_time)
        end = datetime.combine(date.today(), self.end_time)
        return int((end - start).seconds / 60)

    class Meta:
        db_table = 'sessions'
        ordering = ['-date', '-start_time']


class AttendanceRecord(models.Model):
    """
    One record per student per session.
    """
    STATUS_CHOICES = [
        ('PRESENT',  'Present'),
        ('ABSENT',   'Absent'),
        ('LATE',     'Late'),
        ('EXCUSED',  'Excused Absence'),
    ]

    session = models.ForeignKey(
        Session, on_delete=models.CASCADE,
        related_name='attendance_records'
    )
    student = models.ForeignKey(
        'students.StudentProfile', on_delete=models.CASCADE,
        related_name='attendance_records'
    )
    status = models.CharField(max_length=10, choices=STATUS_CHOICES)
    marked_at = models.DateTimeField(auto_now_add=True)
    marked_by = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL,
        null=True, related_name='marked_attendance'
    )
    excuse_reason = models.TextField(blank=True)
    notes = models.CharField(max_length=200, blank=True)

    def __str__(self):
        return f"{self.student.admission_number} — {self.session} — {self.status}"

    class Meta:
        db_table = 'attendance_records'
        unique_together = ('session', 'student')
        ordering = ['-session__date']


class CheckInWindow(models.Model):
    session = models.OneToOneField(Session, on_delete=models.CASCADE, related_name='checkin_window')
    code_hash = models.CharField(max_length=64, unique=True)
    opened_by = models.ForeignKey('accounts.User', on_delete=models.SET_NULL, null=True)
    opened_at = models.DateTimeField()
    expires_at = models.DateTimeField()
    closed_at = models.DateTimeField(null=True, blank=True)
    revision = models.PositiveIntegerField(default=0)


class StudentCheckIn(models.Model):
    session = models.ForeignKey(Session, on_delete=models.CASCADE, related_name='checkins')
    student = models.ForeignKey('students.StudentProfile', on_delete=models.CASCADE, related_name='attendance_checkins')
    checked_in_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['session', 'student'], name='unique_student_session_checkin')]


class AttendanceChange(models.Model):
    record = models.ForeignKey(AttendanceRecord, on_delete=models.CASCADE, related_name='changes')
    actor = models.ForeignKey('accounts.User', on_delete=models.SET_NULL, null=True)
    previous_status = models.CharField(max_length=10, blank=True)
    new_status = models.CharField(max_length=10, choices=AttendanceRecord.STATUS_CHOICES)
    changed_at = models.DateTimeField(auto_now_add=True)


class DropoutRiskProfile(models.Model):
    """
    AI-computed dropout risk for each student.
    Recalculated after every attendance update.
    """
    RISK_LEVELS = [
        ('LOW',      'Low Risk'),
        ('MEDIUM',   'Medium Risk'),
        ('HIGH',     'High Risk — Intervene'),
        ('CRITICAL', 'Critical — Immediate Action'),
    ]

    student = models.OneToOneField(
        'students.StudentProfile', on_delete=models.CASCADE,
        related_name='dropout_risk'
    )

    # Risk scores
    risk_percentage = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    risk_level = models.CharField(max_length=10, choices=RISK_LEVELS, default='LOW')

    # Contributing factors (stored for dashboard transparency)
    attendance_rate = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    consecutive_absences = models.IntegerField(default=0)
    avg_competency_score = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    has_skill_gaps = models.BooleanField(default=False)
    fee_defaulting = models.BooleanField(default=False)

    # AI output
    risk_factors = models.JSONField(default=list)
    recommendations = models.JSONField(default=list)

    # Intervention tracking
    mentor_assigned = models.BooleanField(default=False)
    mentor = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL,
        null=True, blank=True, related_name='mentored_students'
    )
    intervention_notes = models.TextField(blank=True)
    alert_sent = models.BooleanField(default=False)

    last_computed = models.DateTimeField(auto_now=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.student.admission_number} — {self.risk_level} ({self.risk_percentage}%)"

    class Meta:
        db_table = 'dropout_risk_profiles'
        ordering = ['-risk_percentage']


class InterventionLog(models.Model):
    """
    Tracks every intervention action taken for at-risk students.
    """
    ACTION_TYPES = [
        ('MENTOR_ASSIGNED',    'Mentor Assigned'),
        ('COUNSELLING',        'Counselling Session'),
        ('PARENT_CONTACTED',   'Parent/Guardian Contacted'),
        ('WARNING_ISSUED',     'Academic Warning Issued'),
        ('REMEDIAL_CLASS',     'Remedial Class Scheduled'),
        ('HOME_VISIT',         'Home Visit'),
        ('SMS_SENT',           'SMS Alert Sent'),
        ('EMAIL_SENT',         'Email Alert Sent'),
    ]

    student = models.ForeignKey(
        'students.StudentProfile', on_delete=models.CASCADE,
        related_name='interventions'
    )
    action_type = models.CharField(max_length=30, choices=ACTION_TYPES)
    performed_by = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL,
        null=True, related_name='interventions_performed'
    )
    notes = models.TextField(blank=True)
    outcome = models.TextField(blank=True)
    performed_at = models.DateTimeField(auto_now_add=True)
    follow_up_date = models.DateField(null=True, blank=True)

    def __str__(self):
        return f"{self.student.admission_number} — {self.action_type}"

    class Meta:
        db_table = 'intervention_logs'
        ordering = ['-performed_at']