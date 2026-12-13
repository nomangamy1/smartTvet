from django.db import models

class Department(models.Model):
    name = models.CharField(max_length=255, unique=True)
    code = models.CharField(max_length=50, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    staff_department = models.OneToOneField(
        'accounts.Department', on_delete=models.PROTECT, null=True, blank=True,
        related_name='academic_department',
    )

    def __str__(self):
        return self.name

class IntakeGroup(models.Model):
    name = models.CharField(max_length=100, unique=True) # e.g., "January Intake"
    code = models.CharField(max_length=20, unique=True)  # e.g., "JAN"

    def __str__(self):
        return self.name

class Programme(models.Model):
    department = models.ForeignKey(Department, on_delete=models.CASCADE, related_name='programmes')
    name = models.CharField(max_length=255) # e.g., "Computer Science"
    code = models.CharField(max_length=50, unique=True)
    level = models.CharField(max_length=50, default="Level 6")
    entry_requirement = models.CharField(max_length=255, blank=True, default='')
    is_active = models.BooleanField(default=True)
    intakes = models.ManyToManyField(IntakeGroup, related_name='programmes', blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} ({self.level})"


class ProgrammeIntake(models.Model):
    MONTHS = [('JAN', 'January'), ('MAR', 'March'), ('JUL', 'July'), ('SEP', 'September')]
    programme = models.ForeignKey(Programme, on_delete=models.PROTECT, related_name='application_intakes')
    month = models.CharField(max_length=3, choices=MONTHS)
    year = models.PositiveSmallIntegerField()
    opens_on = models.DateField()
    closes_on = models.DateField()
    is_open = models.BooleanField(default=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['programme', 'month', 'year'], name='unique_programme_intake'),
            models.CheckConstraint(check=models.Q(closes_on__gte=models.F('opens_on')), name='intake_valid_dates'),
        ]
        ordering = ['programme__name', 'year', 'month']

    def __str__(self):
        return f'{self.programme.code} {self.month} {self.year}'


class ClassGroup(models.Model):
    intake = models.ForeignKey(ProgrammeIntake, on_delete=models.PROTECT, related_name='classes')
    code = models.CharField(max_length=20, unique=True)
    is_active = models.BooleanField(default=True)
    attendance_threshold_percent = models.PositiveSmallIntegerField(default=75)
    class_teacher = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='coordinated_classes',
    )

    def __str__(self):
        return self.code

class Module(models.Model):
    programme = models.ForeignKey(Programme, on_delete=models.CASCADE, related_name='modules')
    name = models.CharField(max_length=255) # e.g., "Module I"
    code = models.CharField(max_length=50, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.programme.name} - {self.name}"

class Unit(models.Model):
    module = models.ForeignKey(Module, on_delete=models.CASCADE, related_name='units')
    name = models.CharField(max_length=255) # e.g., "Introduction to AI & Data Systems"
    code = models.CharField(max_length=50, unique=True)
    credit_hours = models.IntegerField(default=60)

    def __str__(self):
        return f"{self.code}: {self.name}"
