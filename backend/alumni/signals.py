"""
alumni/signals.py — SmartTVET Module 9
Auto-create AlumniProfile when a student completes their programme.

Triggered by: assessment.ProgrammeCompletion post_save
When:         completion.status changes to 'COMPLETE'
Action:
  1. Create AlumniProfile (if not exists)
  2. Update student status to 'GRADUATED'
  3. Snapshot certificate number from Certificate model if available
"""

from django.db.models.signals import post_save
from django.dispatch import receiver
from django.utils import timezone


@receiver(post_save, sender='assessment.ProgrammeCompletion')
def create_alumni_on_completion(sender, instance, created, **kwargs):
    """
    Fires every time a ProgrammeCompletion is saved.
    Only acts when status transitions to COMPLETE.
    """
    if instance.status != 'COMPLETE':
        return

    try:
        from alumni.models import AlumniProfile
        from accounts.models import Role

        student = instance.student

        # Avoid duplicate creation
        if AlumniProfile.objects.filter(student=student).exists():
            return

        # Get certificate number if issued
        cert_number = ''
        try:
            cert = student.certificate
            cert_number = cert.certificate_number if cert else ''
        except Exception:
            pass

        # Get intake info
        intake_month = getattr(student, 'intake_month', '') or ''

        # Create alumni profile
        AlumniProfile.objects.create(
            student             = student,
            graduation_date     = instance.completion_date or timezone.now().date(),
            programme_completed = instance.programme,
            certificate_number  = cert_number,
            graduation_year     = (instance.completion_date or timezone.now().date()).year,
            intake_month        = intake_month,
        )

        alumni_role, _ = Role.objects.get_or_create(name='ALUMNI')
        student.user.role = alumni_role
        student.user.save(update_fields=['role'])
        student.status = 'GRADUATED'
        student.save(update_fields=['status'])

    except Exception as e:
        # Never crash the result-saving flow due to alumni creation failure
        import logging
        logging.getLogger('alumni').error(f'Failed to create alumni profile: {e}')