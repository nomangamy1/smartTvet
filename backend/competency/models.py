from django.db import models
from django.core.validators import MinValueValidator


class CompetencyUnit(models.Model):
    """
    Wraps a programme Unit with CBET-specific config.
    One Unit → one CompetencyUnit → many RubricCriteria.
    """
    unit = models.OneToOneField(
        'assessment.CDACCUnit',
        on_delete=models.CASCADE,
        related_name='competency_unit'
    )
    description = models.TextField(blank=True)
    passing_score = models.IntegerField(
        default=70,
        help_text="Minimum % to be marked Competent"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Competency: {self.unit.unit_name}"

    class Meta:
        db_table = 'competency_units'


class RubricCriteria(models.Model):
    CATEGORY_CHOICES = [
        ('KNOWLEDGE',     'Knowledge & Understanding'),
        ('SKILLS',        'Practical Skills'),
        ('ATTITUDE',      'Attitude & Behaviour'),
        ('SAFETY',        'Safety & Compliance'),
        ('COMMUNICATION', 'Communication'),
    ]

    competency_unit = models.ForeignKey(
        CompetencyUnit, on_delete=models.CASCADE,
        related_name='criteria'
    )
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES)
    max_score = models.IntegerField(default=100)
    weight = models.DecimalField(max_digits=5, decimal_places=2, default=1.0)
    order = models.IntegerField(default=0)

    def __str__(self):
        return f"{self.competency_unit.unit.unit_code} — {self.name}"

    class Meta:
        db_table = 'rubric_criteria'
        ordering = ['order']


class Assessment(models.Model):
    STATUS_CHOICES = [
        ('DRAFT',     'Draft'),
        ('SUBMITTED', 'Submitted'),
        ('APPROVED',  'Approved'),
        ('APPEALED',  'Appealed'),
    ]
    ATTEMPT_CHOICES = [(1, '1st'), (2, '2nd'), (3, '3rd')]

    student = models.ForeignKey(
        'students.StudentProfile',
        on_delete=models.CASCADE,
        related_name='assessments'
    )
    competency_unit = models.ForeignKey(
        CompetencyUnit, on_delete=models.CASCADE,
        related_name='assessments'
    )
    trainer = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL,
        null=True, related_name='conducted_assessments'
    )
    attempt_number = models.IntegerField(choices=ATTEMPT_CHOICES, default=1)
    assessment_date = models.DateField()
    venue = models.CharField(max_length=100, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='DRAFT')
    total_score = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    is_competent = models.BooleanField(null=True, blank=True)
    trainer_remarks = models.TextField(blank=True)
    retake_status = models.CharField(
        max_length=20,
        choices=[
            ('NONE', 'No retake'), ('REQUESTED', 'Retake requested'),
            ('APPROVED', 'Retake approved'), ('REJECTED', 'Retake rejected'),
        ],
        default='NONE',
    )
    retake_reason = models.TextField(blank=True)
    reviewed_by = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='reviewed_assessment_attempts'
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    moderation_note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def compute_and_save_score(self):
        scores = self.rubric_scores.select_related('criteria').all()
        if not scores:
            return
        total_weight = sum(float(s.criteria.weight) for s in scores)
        if total_weight == 0:
            return
        weighted = sum(
            (float(s.score) / s.criteria.max_score) * 100 * float(s.criteria.weight)
            for s in scores
        )
        self.total_score = round(weighted / total_weight, 2)
        self.is_competent = self.total_score >= self.competency_unit.passing_score
        Assessment.objects.filter(pk=self.pk).update(
            total_score=self.total_score,
            is_competent=self.is_competent
        )

    def __str__(self):
        return f"{self.student.admission_number} — {self.competency_unit.unit.unit_code} Attempt {self.attempt_number}"

    class Meta:
        db_table = 'assessments'
        ordering = ['-assessment_date']
        unique_together = ('student', 'competency_unit', 'attempt_number')


class RubricScore(models.Model):
    assessment = models.ForeignKey(
        Assessment, on_delete=models.CASCADE,
        related_name='rubric_scores'
    )
    criteria = models.ForeignKey(RubricCriteria, on_delete=models.CASCADE)
    score = models.DecimalField(
        max_digits=5, decimal_places=2,
        validators=[MinValueValidator(0)]
    )
    assessor_comment = models.TextField(blank=True)

    class Meta:
        db_table = 'rubric_scores'
        unique_together = ('assessment', 'criteria')

    def __str__(self):
        return f"{self.criteria.name}: {self.score}"


class Evidence(models.Model):
    EVIDENCE_TYPES = [
        ('PHOTO',       'Photograph'),
        ('VIDEO',       'Video'),
        ('DOCUMENT',    'Document'),
        ('OBSERVATION', 'Observation Checklist'),
        ('PRODUCT',     'Work Product'),
        ('TESTIMONY',   'Testimony'),
    ]

    assessment = models.ForeignKey(
        Assessment, on_delete=models.CASCADE,
        related_name='evidence'
    )
    evidence_type = models.CharField(max_length=20, choices=EVIDENCE_TYPES)
    title = models.CharField(max_length=200)
    file = models.FileField(upload_to='evidence/%Y/%m/', null=True, blank=True)
    description = models.TextField(blank=True)
    uploaded_by = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True
    )
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'evidence'

    def __str__(self):
        return f"{self.title} — {self.assessment}"


class SkillGapFlag(models.Model):
    """AI-generated flag when student consistently underperforms."""
    SEVERITY_CHOICES = [
        ('LOW',    'Low — Monitor'),
        ('MEDIUM', 'Medium — Intervene'),
        ('HIGH',   'High — Urgent'),
    ]

    student = models.ForeignKey(
        'students.StudentProfile',
        on_delete=models.CASCADE,
        related_name='skill_gap_flags'
    )
    competency_unit = models.ForeignKey(
        CompetencyUnit, on_delete=models.SET_NULL,
        null=True, blank=True
    )
    category = models.CharField(max_length=20, blank=True)
    severity = models.CharField(max_length=10, choices=SEVERITY_CHOICES)
    description = models.TextField()
    recommendation = models.TextField(blank=True)
    is_resolved = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'skill_gap_flags'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.student.admission_number} — {self.severity} in {self.category}"