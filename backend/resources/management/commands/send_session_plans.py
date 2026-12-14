from datetime import datetime, timedelta
import time

from django.core.management.base import BaseCommand
from django.utils import timezone

from accounts.models import notify
from employment.models import ModuleSchedule, TimetableLesson
from resources.models import SessionPlan, UnitLearningPlan
from students.models import StudentProfile


class Command(BaseCommand):
    help = 'Generate and share approved session plans one hour before timetable lessons.'

    def add_arguments(self, parser):
        parser.add_argument('--continuous', action='store_true', help='Run every five minutes.')

    def handle(self, *args, **options):
        if options['continuous']:
            while True:
                self.send_due_plans()
                time.sleep(300)
        self.send_due_plans()

    def send_due_plans(self):
        now = timezone.localtime()
        shared = 0

        lessons = TimetableLesson.objects.filter(timetable__published=True).select_related(
            'timetable', 'class_group', 'unit'
        )
        for lesson in lessons:
            offset = (lesson.weekday - lesson.timetable.starts_on.weekday()) % 7
            first_date = lesson.timetable.starts_on + timedelta(days=offset)
            lesson_date = first_date
            while lesson_date <= lesson.timetable.ends_on:
                lesson_start = timezone.make_aware(datetime.combine(lesson_date, lesson.starts_at))
                minutes_to_start = (lesson_start - now).total_seconds() / 60
                if 50 <= minutes_to_start <= 70:
                    schedule = ModuleSchedule.objects.filter(
                        class_group=lesson.class_group,
                        assigned_units=lesson.unit,
                    ).order_by('-start_date', '-pk').first()
                    if not schedule:
                        break
                    learning_plan = UnitLearningPlan.objects.filter(
                        schedule=schedule,
                        unit=lesson.unit,
                    ).order_by('-generated_at').first()
                    if not learning_plan:
                        break

                    session_plan, _ = SessionPlan.objects.get_or_create(
                        lesson=lesson,
                        defaults={
                            'schedule': schedule,
                            'unit': lesson.unit,
                            'learning_plan': learning_plan,
                            'title': f'{lesson.unit.unit_name} session',
                            'objectives': learning_plan.objectives,
                            'content': (
                                f'{learning_plan.title}\n\nSession objectives:\n'
                                + '\n'.join(f'- {item}' for item in learning_plan.objectives)
                                + '\n\nSource: uploaded learning plan. Review before delivery.'
                            ),
                        },
                    )
                    if session_plan.status != 'APPROVED' or session_plan.sent_at:
                        break

                    students = StudentProfile.objects.filter(
                        status='ACTIVE',
                        user__is_active=True,
                        class_group=lesson.class_group,
                        module_declarations__schedule=schedule,
                        module_declarations__declared_units=lesson.unit,
                    ).distinct().select_related('user')
                    for student in students:
                        notify(
                            recipient=student.user,
                            title=f'Session plan: {lesson.unit.unit_name}',
                            body=(
                                f'Your approved session plan is ready for {lesson.starts_at.strftime("%H:%M")}. '
                                'Open the learning workspace to review the objectives.'
                            ),
                            notif_type='GENERAL',
                            link='/dashboard/student/learning',
                        )
                    session_plan.status = 'SENT'
                    session_plan.sent_at = now
                    session_plan.save(update_fields=['status', 'sent_at', 'updated_at'])
                    shared += 1
                    break
                lesson_date += timedelta(days=7)

        self.stdout.write(self.style.SUCCESS(f'Sent {shared} approved session plan(s).'))
