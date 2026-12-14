from django.db import models
from django.db.models.functions import Lower

RESOURCE_TYPES = [
    ('PDF',   'PDF Document'),
    ('WORD',  'Word Document'),
    ('IMAGE', 'Image / Diagram'),
    ('LINK',  'External Link'),
]

def resource_upload_path(instance, filename):
    return f"resources/unit_{instance.unit_id}/{filename}"

class LearningResource(models.Model):
    unit          = models.ForeignKey('assessment.CDACCUnit', on_delete=models.CASCADE, related_name='resources')
    classes       = models.ManyToManyField('programmes.ClassGroup', blank=True, related_name='learning_resources')
    title         = models.CharField(max_length=200)
    description   = models.TextField(blank=True)
    resource_type = models.CharField(max_length=10, choices=RESOURCE_TYPES)
    file          = models.FileField(upload_to=resource_upload_path, null=True, blank=True)
    file_name     = models.CharField(max_length=255, blank=True)
    file_size     = models.IntegerField(default=0)
    external_url  = models.URLField(blank=True)
    uploaded_by   = models.ForeignKey('accounts.User', on_delete=models.SET_NULL, null=True, related_name='uploaded_resources')
    is_published  = models.BooleanField(default=True)
    view_count    = models.IntegerField(default=0)
    created_at    = models.DateTimeField(auto_now_add=True)
    updated_at    = models.DateTimeField(auto_now=True)

    @property
    def file_url(self):
        return f'/resources/{self.pk}/file/' if self.file else None

    @property
    def is_image(self):
        return self.file_name.lower().split('.')[-1] in ('jpg','jpeg','png','gif','webp') if self.file_name else False

    @property
    def comment_count(self):
        return self.comments.count()

    def __str__(self):
        return f"{self.unit.unit_code} — {self.title}"

    class Meta:
        db_table = 'learning_resources'
        ordering = ['-created_at']


class ResourceComment(models.Model):
    resource   = models.ForeignKey(LearningResource, on_delete=models.CASCADE, related_name='comments')
    author     = models.ForeignKey('accounts.User', on_delete=models.CASCADE, related_name='resource_comments')
    text       = models.TextField()
    reply_to   = models.ForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True, related_name='replies')
    is_answer  = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'resource_comments'
        ordering = ['created_at']


class ResourceView(models.Model):
    resource  = models.ForeignKey(LearningResource, on_delete=models.CASCADE, related_name='views')
    user      = models.ForeignKey('accounts.User', on_delete=models.CASCADE)
    viewed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table        = 'resource_views'
        unique_together = ('resource', 'user')


def learning_plan_upload_path(instance, filename):
    return f"learning_plans/unit_{instance.unit_id}/{filename}"


class UnitLearningPlan(models.Model):
    schedule = models.ForeignKey(
        'employment.ModuleSchedule', on_delete=models.CASCADE, related_name='learning_plans'
    )
    unit = models.ForeignKey(
        'assessment.CDACCUnit', on_delete=models.PROTECT, related_name='learning_plans'
    )
    title = models.CharField(max_length=200)
    file = models.FileField(upload_to=learning_plan_upload_path, max_length=255)
    file_name = models.CharField(max_length=255)
    source_text = models.TextField(blank=True)
    objectives = models.JSONField(default=list)
    uploaded_by = models.ForeignKey(
        'accounts.User', on_delete=models.PROTECT, related_name='learning_plan_uploads'
    )
    generated_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-generated_at', '-pk']


class SessionPlan(models.Model):
    lesson = models.OneToOneField(
        'employment.TimetableLesson', on_delete=models.CASCADE, related_name='session_plan'
    )
    schedule = models.ForeignKey(
        'employment.ModuleSchedule', on_delete=models.CASCADE, related_name='session_plans'
    )
    unit = models.ForeignKey(
        'assessment.CDACCUnit', on_delete=models.PROTECT, related_name='session_plans'
    )
    learning_plan = models.ForeignKey(
        UnitLearningPlan, on_delete=models.PROTECT, related_name='session_plans'
    )
    title = models.CharField(max_length=200)
    objectives = models.JSONField(default=list)
    content = models.TextField()
    status = models.CharField(
        max_length=20,
        choices=[('DRAFT', 'Draft'), ('APPROVED', 'Approved'), ('SENT', 'Sent')],
        default='DRAFT',
    )
    reviewed_by = models.ForeignKey(
        'accounts.User', on_delete=models.PROTECT, null=True, blank=True, related_name='reviewed_session_plans'
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    sent_at = models.DateTimeField(null=True, blank=True)
    generated_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['lesson__weekday', 'lesson__starts_at', 'pk']


class LearningTask(models.Model):
    schedule = models.ForeignKey('employment.ModuleSchedule', on_delete=models.PROTECT, related_name='learning_tasks')
    unit = models.ForeignKey('assessment.CDACCUnit', on_delete=models.PROTECT, related_name='learning_tasks')
    title = models.CharField(max_length=200)
    instructions = models.TextField()
    due_at = models.DateTimeField(null=True, blank=True)
    previous_task = models.ForeignKey('self', on_delete=models.PROTECT, null=True, blank=True, related_name='next_tasks')
    created_by = models.ForeignKey('accounts.User', on_delete=models.PROTECT, related_name='created_learning_tasks')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at', 'pk']


class LearningSubmission(models.Model):
    task = models.ForeignKey(LearningTask, on_delete=models.PROTECT, related_name='submissions')
    student = models.ForeignKey('students.StudentProfile', on_delete=models.PROTECT, related_name='learning_submissions')
    attempt = models.PositiveIntegerField()
    text = models.TextField(blank=True)
    file = models.FileField(upload_to='learning_submissions/%Y/%m/', null=True, blank=True)
    file_name = models.CharField(max_length=255, blank=True)
    submitted_at = models.DateTimeField(auto_now_add=True)
    is_late = models.BooleanField(default=False)

    class Meta:
        ordering = ['attempt']
        constraints = [
            models.UniqueConstraint(fields=['task', 'student', 'attempt'], name='unique_learning_submission_attempt'),
        ]


class LearningFeedback(models.Model):
    submission = models.ForeignKey(LearningSubmission, on_delete=models.PROTECT, related_name='feedback')
    author = models.ForeignKey('accounts.User', on_delete=models.PROTECT, related_name='learning_feedback')
    text = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at', 'pk']


class PerformanceCriterion(models.Model):
    unit = models.ForeignKey(
        'assessment.CDACCUnit', on_delete=models.PROTECT, related_name='performance_criteria',
    )
    code = models.CharField(max_length=50)
    statement = models.TextField(max_length=2000)
    source_reference = models.CharField(max_length=255, blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order', 'code', 'pk']
        constraints = [
            models.UniqueConstraint(fields=['unit', 'code'], name='unique_unit_performance_criterion_code'),
        ]


class UnitAssessment(models.Model):
    schedule = models.ForeignKey('employment.ModuleSchedule', on_delete=models.PROTECT, related_name='unit_assessments')
    unit = models.ForeignKey('assessment.CDACCUnit', on_delete=models.PROTECT, related_name='unit_assessments')
    title = models.CharField(max_length=200)
    assessment_kind = models.CharField(
        max_length=20,
        choices=[
            ('CAT1', 'CAT 1'), ('CAT2', 'CAT 2'),
            ('INTERNAL1', 'Internal exam 1'), ('INTERNAL2', 'Internal exam 2'),
            ('PRACTICAL', 'Practical assessment'), ('OTHER', 'Other assessment'),
        ],
        default='OTHER',
    )
    assessment_date = models.DateField()
    max_score = models.DecimalField(max_digits=7, decimal_places=2)
    is_practical = models.BooleanField(default=False)
    criteria = models.ManyToManyField(PerformanceCriterion, related_name='assessments')
    created_by = models.ForeignKey('accounts.User', on_delete=models.PROTECT, related_name='unit_assessments_created')
    created_at = models.DateTimeField(auto_now_add=True)
    moderation_status = models.CharField(
        max_length=20,
        choices=[('DRAFT', 'Draft'), ('SUBMITTED', 'Submitted'),
                 ('APPROVED', 'Approved'), ('REVISION_REQUIRED', 'Revision required')],
        default='DRAFT',
    )
    moderated_by = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='moderated_unit_assessments'
    )
    moderated_at = models.DateTimeField(null=True, blank=True)
    moderation_note = models.TextField(blank=True)

    class Meta:
        ordering = ['assessment_date', 'pk']
        constraints = [
            models.UniqueConstraint('schedule', 'unit', Lower('title'), name='unique_unit_assessment_title'),
        ]


class UnitAssessmentMark(models.Model):
    assessment = models.ForeignKey(UnitAssessment, on_delete=models.PROTECT, related_name='marks')
    student = models.ForeignKey('students.StudentProfile', on_delete=models.PROTECT, related_name='unit_assessment_marks')
    score = models.DecimalField(max_digits=7, decimal_places=2)
    author = models.ForeignKey('accounts.User', on_delete=models.PROTECT, related_name='unit_assessment_marks_recorded')
    reason = models.CharField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    approval_status = models.CharField(
        max_length=20,
        choices=[('RECORDED', 'Recorded'), ('PENDING_APPROVAL', 'Pending approval'),
                 ('APPROVED', 'Approved'), ('REJECTED', 'Rejected')],
        default='RECORDED',
    )
    approved_by = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='approved_unit_marks'
    )
    approved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-pk']


class PortfolioEntry(models.Model):
    TYPES = [('CAT', 'CAT'), ('INTERNAL_EXAM', 'Internal exam'), ('OTHER', 'Other evidence')]
    student = models.ForeignKey('students.StudentProfile', on_delete=models.PROTECT, related_name='portfolio_entries')
    schedule = models.ForeignKey('employment.ModuleSchedule', on_delete=models.PROTECT, related_name='portfolio_entries')
    unit = models.ForeignKey('assessment.CDACCUnit', on_delete=models.PROTECT, related_name='portfolio_entries')
    assessment = models.ForeignKey(UnitAssessment, on_delete=models.PROTECT, related_name='evidence', null=True, blank=True)
    criteria = models.ManyToManyField(PerformanceCriterion, related_name='portfolio_entries', blank=True)
    title = models.CharField(max_length=200)
    evidence_type = models.CharField(max_length=20, choices=TYPES)
    assessment_date = models.DateField(null=True, blank=True)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at', '-pk']


class PortfolioFile(models.Model):
    entry = models.ForeignKey(PortfolioEntry, on_delete=models.PROTECT, related_name='files')
    file = models.FileField(upload_to='portfolio/%Y/%m/', max_length=255)
    file_name = models.CharField(max_length=255)


class PortfolioReview(models.Model):
    entry = models.ForeignKey(PortfolioEntry, on_delete=models.PROTECT, related_name='reviews')
    author = models.ForeignKey('accounts.User', on_delete=models.PROTECT, related_name='portfolio_reviews')
    criteria = models.ManyToManyField(PerformanceCriterion, related_name='portfolio_reviews', blank=True)
    comment = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at', 'pk']


class PracticalObservation(models.Model):
    assessment = models.ForeignKey(
        UnitAssessment, on_delete=models.PROTECT, related_name='practical_observations'
    )
    student = models.ForeignKey(
        'students.StudentProfile', on_delete=models.PROTECT, related_name='practical_observations'
    )
    checklist = models.JSONField(default=dict, blank=True)
    assessor_comments = models.TextField(blank=True)
    assessor_signature = models.CharField(max_length=150, blank=True)
    assessor_signed_at = models.DateTimeField(null=True, blank=True)
    student_signature = models.CharField(max_length=150, blank=True)
    student_signed_at = models.DateTimeField(null=True, blank=True)
    hod_signature = models.CharField(max_length=150, blank=True)
    hod_signed_at = models.DateTimeField(null=True, blank=True)
    result = models.CharField(
        max_length=20,
        choices=[('NOT_ASSESSED', 'Not assessed'), ('COMPETENT', 'Competent'), ('NOT_YET_COMPETENT', 'Not yet competent')],
        default='NOT_ASSESSED',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['assessment', 'student'], name='unique_practical_observation')
        ]


class UnitCompletionEvent(models.Model):
    schedule = models.ForeignKey('employment.ModuleSchedule', on_delete=models.PROTECT, related_name='completion_events')
    unit = models.ForeignKey('assessment.CDACCUnit', on_delete=models.PROTECT, related_name='completion_events')
    completed = models.BooleanField()
    author = models.ForeignKey('accounts.User', on_delete=models.PROTECT, related_name='unit_completion_events')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-pk']
