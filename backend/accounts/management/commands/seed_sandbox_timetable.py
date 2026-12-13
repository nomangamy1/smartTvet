import secrets
from datetime import date

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts.models import Department, Role, User
from assessment.models import CDACCUnit
from employment.models import ModuleSchedule, ProgrammeModule, TeachingAssignment
from programmes.models import ClassGroup, Department as AcademicDepartment, Programme, ProgrammeIntake

TRAINERS = ['josephine', 'patrick', 'purity', 'levi', 'mutunga']
CLASSES = ['CSL6/01/25', 'CSL6/02/25']
UNITS = ['IS', 'MCS', 'DBES', 'AI', 'FP']


class Command(BaseCommand):
    help = 'Create fictitious timetable test data. Refuses to run outside the isolated sandbox database.'

    @transaction.atomic
    def handle(self, *args, **options):
        if settings.DATABASES['default']['NAME'] != 'smarttvet_sandbox' or settings.DEBUG is not True:
            raise CommandError('This command only runs against the sandbox database.')
        roles = {name: Role.objects.get_or_create(name=name)[0] for name in ('HOD', 'TRAINER')}
        department, _ = Department.objects.get_or_create(code='CI-TEST', defaults={'name': 'Computing & Informatics (test)'})
        academic, _ = AcademicDepartment.objects.get_or_create(
            code='CI-TEST', defaults={'name': department.name, 'staff_department': department},
        )
        programme, _ = Programme.objects.get_or_create(code='CI-TEST', defaults={'name': 'Computing test programme', 'department': academic})
        intake, _ = ProgrammeIntake.objects.get_or_create(
            programme=programme, month='SEP', year=2026,
            defaults={'opens_on': date(2026, 1, 1), 'closes_on': date(2026, 12, 31)},
        )
        credentials = []

        def account(email, role, first, last):
            user = User.objects.filter(email=email).first()
            if user:
                return user
            password = secrets.token_urlsafe(12)
            credentials.append((email, password))
            return User.objects.create_user(
                email=email, password=password, role=role, department=department, first_name=first, last_name=last,
            )

        hod = account('hod.test@example.test', roles['HOD'], 'Test', 'HOD')
        department.hod = hod
        department.save(update_fields=['hod'])
        trainers = {name: account(f'{name}.test@example.test', roles['TRAINER'], name.title(), 'Test') for name in TRAINERS}
        units = {code: CDACCUnit.objects.get_or_create(
            programme=programme, unit_code=code, defaults={'unit_name': f'{code} test unit', 'unit_level': 'Level 6'},
        )[0] for code in UNITS}
        module, _ = ProgrammeModule.objects.get_or_create(
            programme=programme, module_number=1, intake_year=2026, intake_month='SEP',
            defaults={'module_name': 'Test module'},
        )
        for code in CLASSES:
            group, _ = ClassGroup.objects.get_or_create(intake=intake, code=code)
            schedule, _ = ModuleSchedule.objects.get_or_create(
                module=module, class_code=code,
                defaults={'class_group': group, 'intake_year': 2026, 'intake_month': 'SEP',
                          'start_date': date(2026, 9, 1), 'end_date': date(2026, 11, 30), 'exam_deadline': date(2026, 12, 15)},
            )
            schedule.assigned_units.add(*units.values())
            for trainer in trainers.values():
                for unit in units.values():
                    TeachingAssignment.objects.get_or_create(
                        schedule=schedule, unit=unit, trainer=trainer, defaults={'assigned_by': hod},
                    )
        self.stdout.write('Fictitious sandbox accounts (new passwords are shown only once):')
        for email, password in credentials:
            self.stdout.write(f'{email}  {password}')
        if not credentials:
            self.stdout.write('All test accounts already existed; existing passwords were not changed.')
