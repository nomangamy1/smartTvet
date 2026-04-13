from django.db import models

class Department(models.Model):
    name = models.CharField(max_length=255)
    code = models.CharField(max_length=10, unique=True)
    description = models.TextField(blank=True)

    def __str__(self):
        return self.name

class Programme(models.Model):
    academic_department = models.ForeignKey(Department, on_delete=models.CASCADE, related_name="academic_dept_programmes", null=True)
    # Renamed from 'department' to 'depts' to stop the clash with the accounts app
    class Meta:
        ordering = ["id"]
    depts = models.ManyToManyField(Department, related_name='programmes')
    name = models.CharField(max_length=255)
    code = models.CharField(max_length=20, unique=True)
    level = models.CharField(max_length=50)
    duration_months = models.IntegerField(default=24)
    is_active = models.BooleanField(default=True)
    def __str__(self): return f"{self.code} - {self.name}"

class Module(models.Model):
    programme = models.ForeignKey(Programme, on_delete=models.CASCADE, related_name='core_modules')
    module_number = models.IntegerField()
    name = models.CharField(max_length=100, blank=True)
    def __str__(self): return f"{self.programme.code} - Module {self.module_number}"

class Unit(models.Model):
    module = models.ForeignKey(Module, on_delete=models.CASCADE, related_name='core_units')
    title = models.CharField(max_length=255)
    code = models.CharField(max_length=20, unique=True)
    def __str__(self): return f"{self.code}: {self.title}"

class IntakeGroup(models.Model):
    programme = models.ForeignKey(Programme, on_delete=models.CASCADE)
    name = models.CharField(max_length=100)
    intake_month = models.CharField(max_length=20, default='January')
    intake_year = models.IntegerField(default=2026)
    status = models.CharField(max_length=20, default='Open')
    capacity = models.IntegerField(default=50)
    start_date = models.DateField()

class UnitTrainerAssignment(models.Model):
    unit = models.ForeignKey(Unit, on_delete=models.CASCADE)
    trainer_name = models.CharField(max_length=255)

class ProgrammeRequest(models.Model):
    code = models.CharField(max_length=20, blank=True)
    name = models.CharField(max_length=255, blank=True)
    requested_by = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=20, default='Pending')
    created_at = models.DateTimeField(auto_now_add=True)
    full_name = models.CharField(max_length=255)
    email = models.EmailField()
    programme_interest = models.CharField(max_length=255)
