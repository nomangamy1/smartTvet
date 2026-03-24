"""
Django signals that auto-create notifications on key events.
Connect these in accounts/apps.py ready() method.
"""
from django.db.models.signals import post_save
from django.dispatch import receiver


@receiver(post_save, sender='students.Enrollment')
def notify_application_status(sender, instance, created, **kwargs):
    """Notify student when their application is approved or rejected."""
    if not created and instance.status in ('ACTIVE', 'REJECTED'):
        from accounts.models import notify
        if instance.status == 'ACTIVE':
            notify(
                recipient  = instance.student.user,
                title      = 'Application approved!',
                body       = f'Your application for {instance.programme.name} has been approved. Welcome to RVTTI!',
                notif_type = 'APPLICATION',
                link       = '/dashboard/student',
            )
        elif instance.status == 'REJECTED':
            notify(
                recipient  = instance.student.user,
                title      = 'Application returned for corrections',
                body       = 'Your application has been returned. Please check the Registrar\'s feedback and resubmit.',
                notif_type = 'APPLICATION',
                link       = '/register',
            )


@receiver(post_save, sender='assessment.StudentResult')
def notify_result_posted(sender, instance, created, **kwargs):
    """Notify student when a new CDACC result is entered."""
    if created:
        from accounts.models import notify
        status = 'passed' if instance.is_passing else 'not yet passed'
        notify(
            recipient  = instance.student.user,
            title      = f'Result posted: {instance.unit.unit_name}',
            body       = f'Your result for {instance.unit.unit_code} — {instance.unit.unit_name} has been entered. You {status} this unit.',
            notif_type = 'RESULT',
            link       = '/dashboard/student/assessment',
        )


@receiver(post_save, sender='attachment.AttachmentPlacement')
def notify_attachment_update(sender, instance, created, **kwargs):
    """Notify student when their attachment placement status changes."""
    from accounts.models import notify
    if not created and instance.status == 'CONFIRMED':
        notify(
            recipient  = instance.student.user,
            title      = 'Attachment placement confirmed!',
            body       = f'Your industrial attachment at {instance.company.name if instance.company else "a company"} has been confirmed. Check the Attachment page for details.',
            notif_type = 'ATTACHMENT',
            link       = '/dashboard/student/attachment',
        )
    elif not created and instance.status == 'COMPLETED':
        notify(
            recipient  = instance.student.user,
            title      = 'Attachment completed',
            body       = 'Your industrial attachment has been marked as completed. Remember to submit your final report.',
            notif_type = 'ATTACHMENT',
            link       = '/dashboard/student/attachment',
        )


@receiver(post_save, sender='knowledge.StudentContribution')
def notify_contribution_moderated(sender, instance, created, **kwargs):
    """Notify student when their knowledge contribution is approved or rejected."""
    if not created and instance.status in ('APPROVED', 'REJECTED'):
        from accounts.models import notify
        if instance.status == 'APPROVED':
            notify(
                recipient  = instance.author,
                title      = f'Contribution approved: {instance.title}',
                body       = 'Your contribution has been approved and is now visible to your classmates. You earned +2 points!',
                notif_type = 'KNOWLEDGE',
                link       = '/dashboard/student/knowledge',
            )
        else:
            note = instance.moderation_note or 'Does not meet quality standards.'
            notify(
                recipient  = instance.author,
                title      = f'Contribution not approved: {instance.title}',
                body       = f'Reason: {note}. You can submit an improved version.',
                notif_type = 'KNOWLEDGE',
                link       = '/dashboard/student/knowledge',
            )


@receiver(post_save, sender='finance.Payment')
def notify_fee_confirmed(sender, instance, created, **kwargs):
    """Notify student when a fee payment is confirmed."""
    if created and instance.status == 'CONFIRMED':
        from accounts.models import notify
        notify(
            recipient  = instance.student.user,
            title      = f'Payment confirmed: KES {instance.amount:,.0f}',
            body       = f'Your payment of KES {instance.amount:,.0f} has been confirmed. Reference: {instance.reference}',
            notif_type = 'FEE',
            link       = '/dashboard/student/finance',
        )
