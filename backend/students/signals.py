from django.db.models.signals import post_save
from django.dispatch import receiver
from .Profiling.models import StudentProfile
from finance.models import StudentLedger

@receiver(post_save, sender=StudentProfile)
def create_student_ledger(sender, instance, created, **kwargs):
    """
    Automatically creates a financial ledger record when a new 
    StudentProfile is created.
    """
    if created:
        StudentLedger.objects.get_or_create(student=instance)
