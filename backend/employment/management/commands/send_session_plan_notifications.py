import time
from datetime import datetime, timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from accounts.models import notify
from employment.models import SessionPlan


class Command(BaseCommand):
    help = 'Send published session-plan notifications one hour before class.'

    def add_arguments(self, parser):
        parser.add_argument('--continuous', action='store_true')
        parser.add_argument('--interval', type=int, default=60)

    def handle(self, *args, **options):
        if options['continuous']:
            while True:
                self.send_due()
                time.sleep(max(30, options['interval']))
        self.send_due()

    def send_due(self):
        now = timezone.localtime()
        start = now + timedelta(minutes=55)
        end = now + timedelta(minutes=65)
        sent = 0
        plans = SessionPlan.objects.filter(
            status='PUBLISHED',
            notify_sent=False,
        ).select_related(
            'schedule__class_group',
            'unit',
        )
        for plan in plans:
            lesson_start = timezone.make_aware(
                datetime.combine(plan.planned_date, plan.starts_at),
                timezone.get_default_timezone(),
            )
            if start <= lesson_start <= end:
                students = plan.schedule.class_group.students.filter(status='ACTIVE', user__is_active=True)
                for student in students:
                    notify(
                        recipient=student.user,
                        title=f'Session plan: {plan.title}',
                        body=f'Starts at {plan.starts_at.strftime("%H:%M")} · {plan.unit.unit_name}. Objectives and activities are ready.',
                        notif_type='GENERAL',
                        link='/dashboard/learning',
                    )
                plan.notify_sent = True
                plan.notify_sent_at = timezone.now()
                plan.save(update_fields=['notify_sent', 'notify_sent_at'])
                sent += 1
        if sent:
            self.stdout.write(self.style.SUCCESS(f'Sent {sent} session-plan notification batch(es).'))
