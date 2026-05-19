from django.db import models

class Department(models.Model):
    name = models.CharField(max_length=255, unique=True)
    code = models.CharField(max_length=50, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)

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
    intakes = models.ManyToManyField(IntakeGroup, related_name='programmes', blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} ({self.level})"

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
