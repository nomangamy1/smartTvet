"""
Django signals that auto-create notifications on key events.
Connect these in accounts/apps.py ready() method.
"""
from django.db.models.signals import post_save
from django.dispatch import receiver


@receiver(post_save, sender='attendance.Session')
def notify_enrolled_students_of_session(sender, instance, created, **kwargs):
    if not created or not instance.schedule_id or instance.is_cancelled:
        return
    from accounts.models import notify
    from students.models import StudentProfile
    students = StudentProfile.objects.filter(
        status='ACTIVE',
        class_group=instance.schedule.class_group,
        module_declarations__schedule=instance.schedule,
        module_declarations__declared_units=instance.unit,
    ).distinct().select_related('user')
    for student in students:
        date_value = (
            instance.date.isoformat()
            if hasattr(instance.date, 'isoformat')
            else str(instance.date)
        )
        start_value = (
            instance.start_time.strftime('%H:%M')
            if hasattr(instance.start_time, 'strftime')
            else str(instance.start_time)[:5]
        )
        end_value = (
            instance.end_time.strftime('%H:%M')
            if hasattr(instance.end_time, 'strftime')
            else str(instance.end_time)[:5]
        )
        notify(
            recipient=student.user,
            title=f'New attendance session: {instance.unit.unit_name}',
            body=f'{date_value} · {start_value}–{end_value} · {instance.topic or "Class session"} · {instance.venue or "Venue to be confirmed"}',
            notif_type='GENERAL',
            link='/dashboard/student/attendance',
        )


@receiver(post_save, sender='attendance.CheckInWindow')
def notify_students_checkin_open(sender, instance, created, **kwargs):
    if instance.closed_at:
        return
    from accounts.models import notify
    from students.models import StudentProfile
    session = instance.session
    if not session.schedule_id or session.is_cancelled:
        return
    students = StudentProfile.objects.filter(
        status='ACTIVE',
        class_group=session.schedule.class_group,
        module_declarations__schedule=session.schedule,
        module_declarations__declared_units=session.unit,
    ).distinct().select_related('user')
    for student in students:
        notify(
            recipient=student.user,
            title='Attendance check-in is open',
            body=f'{session.unit.unit_name} · {session.topic or "Class session"} · Check in before the window closes.',
            notif_type='GENERAL',
            link='/dashboard/student/attendance',
        )


@receiver(post_save, sender='employment.StudentSelfReportedResult')
def recompute_module_progress_on_verification(sender, instance, created, **kwargs):
    """Recompute module progress when a self-reported result is verified."""
    if instance.status == 'VERIFIED':
        from employment.views import _recompute_module_progress
        _recompute_module_progress(instance.student)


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
def create_ledger_entry_on_payment(sender, instance, created, **kwargs):
    """Create a LedgerEntry when a payment is verified."""
    if created and instance.status == 'VERIFIED':
        from finance.models import LedgerEntry
        ledger = instance.ledger
        balance_before = ledger.balance
        balance_after = balance_before - instance.amount
        LedgerEntry.objects.create(
            ledger=ledger,
            entry_type='PAYMENT',
            amount=instance.amount,
            description=f'Payment via {instance.get_payment_method_display()}',
            reference=instance.account_reference or instance.mpesa_code or str(instance.id),
            balance_before=balance_before,
            balance_after=balance_after,
            created_by=instance.recorded_by,
        )
        # Refresh cached totals
        ledger.refresh_totals()


@receiver(post_save, sender='finance.Payment')
def notify_fee_confirmed(sender, instance, created, **kwargs):
    """Notify student when a fee payment is confirmed."""
    if created and instance.status == 'VERIFIED':
        from accounts.models import notify
        notify(
            recipient  = instance.ledger.student.user,
            title      = f'Payment confirmed: KES {instance.amount:,.0f}',
            body       = f'Your payment of KES {instance.amount:,.0f} has been confirmed. Reference: {instance.account_reference}',
            notif_type = 'FEE',
            link       = '/dashboard/student/finance',
        )
