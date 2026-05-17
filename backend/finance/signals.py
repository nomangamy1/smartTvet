from django.db.models.signals import post_save
from django.dispatch import receiver
from students.Profiling.models import StudentProfile
from .models import StudentLedger

@receiver(post_save, sender=StudentProfile)
def create_student_ledger(sender, instance, created, **kwargs):
    if created:
        StudentLedger.objects.get_or_create(student=instance)
