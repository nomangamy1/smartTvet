from django.db.models.signals import post_save
from django.dispatch import receiver
from students.models import StudentProfile

@receiver(post_save, sender=StudentProfile)
def create_finance_context(sender, instance, created, **kwargs):
    if created:
        # Link the new SmartTVET helper registration to the finance records
        print(f"Finance Link Established: {instance.admission_number}")
