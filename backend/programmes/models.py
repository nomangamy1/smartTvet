from django.db import models


class Department(models.Model):
    name = models.CharField(max_length=120)
    code = models.CharField(max_length=10, unique=True)
    head = models.ForeignKey(
        'accounts.User', null=True, blank=True,
        on_delete=models.SET_NULL, related_name='headed_department'
    )
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.code} — {self.name}"

    class Meta:
        db_table = 'departments'


class Programme(models.Model):
    LEVEL_1 = 'L1'
    LEVEL_2 = 'L2'
    LEVEL_3 = 'L3'
    LEVEL_4 = 'L4'
    LEVEL_5 = 'L5'
    LEVEL_6 = 'L6'

    LEVEL_CHOICES = [
        (LEVEL_1, 'Certificate I'),
        (LEVEL_2, 'Certificate II'),
        (LEVEL_3, 'Certificate III'),
        (LEVEL_4, 'Diploma'),
        (LEVEL_5, 'Higher Diploma'),
        (LEVEL_6, 'Bachelor of Technology'),
    ]

    DURATION_CHOICES = [
        (6,  '6 Months'),
        (12, '1 Year'),
        (18, '1.5 Years'),
        (24, '2 Years'),
        (36, '3 Years'),
    ]

    name = models.CharField(max_length=200)
    code = models.CharField(max_length=20, unique=True)
    department = models.ForeignKey(Department, on_delete=models.CASCADE, related_name='programmes')
    level = models.CharField(max_length=5, choices=LEVEL_CHOICES)
    duration_months = models.IntegerField(choices=DURATION_CHOICES, default=24)
    description = models.TextField(blank=True)
    capacity = models.IntegerField(default=40)
    is_active = models.BooleanField(default=True)

    # AI placement tags — comma-separated keywords for matching
    subject_tags = models.TextField(
        blank=True,
        help_text="Comma-separated subjects e.g. 'math,physics,electronics'"
    )
    min_grade = models.CharField(
        max_length=5, default='C',
        help_text="Minimum KCSE mean grade for AI placement"
    )

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} ({self.get_level_display()})"

    @property
    def tags_list(self):
        return [t.strip().lower() for t in self.subject_tags.split(',') if t.strip()]

    class Meta:
        db_table = 'programmes'


class Unit(models.Model):
    programme = models.ForeignKey(Programme, on_delete=models.CASCADE, related_name='units')
    name = models.CharField(max_length=200)
    code = models.CharField(max_length=20)
    credit_hours = models.IntegerField(default=3)
    semester = models.IntegerField(default=1)
    is_core = models.BooleanField(default=True)
    description = models.TextField(blank=True)

    def __str__(self):
        return f"{self.code}: {self.name}"

    class Meta:
        db_table = 'units'
        unique_together = ('programme', 'code')