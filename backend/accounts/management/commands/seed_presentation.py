from django.core.management.base import BaseCommand
from django.utils import timezone


class Command(BaseCommand):
    help = 'Create clearly labelled demo accounts and a small demonstration curriculum.'

    def handle(self, *args, **options):
        import os
        if os.environ.get('DEMO_MODE', 'False') != 'True':
            raise Exception('Presentation seeding is disabled outside DEMO_MODE=True.')

        password = os.environ.get('DEMO_PASSWORD', 'DemoAccess@2026!')
        from accounts.models import Department as StaffDepartment, Role, User
        from assessment.models import CDACCUnit
        from employment.models import ProgrammeModule, ModuleSchedule, StudentModuleDeclaration, TeachingAssignment
        from programmes.models import Department as AcademicDepartment, Programme, ProgrammeIntake, ClassGroup
        from students.models import StudentProfile

        role_names = (
            'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR',
            'FINANCE_OFFICER', 'DEAN_OF_STUDENTS', 'HOD',
            'TRAINER', 'STUDENT',
        )
        roles = {}
        for name in role_names:
            roles[name], _ = Role.objects.get_or_create(name=name)

        staff_department, _ = StaffDepartment.objects.get_or_create(
            name='Demonstration Department',
            defaults={'code': 'DEMO', 'description': 'Presentation-only demonstration department'},
        )
        academic_department, _ = AcademicDepartment.objects.get_or_create(
            name='Demonstration Department',
            defaults={'code': 'DEMO'},
        )
        academic_department.staff_department = staff_department
        academic_department.save(update_fields=['staff_department'])

        principal, _ = User.objects.get_or_create(
            email='principal@demo.smarttvet.io',
            defaults={
                'first_name': 'Demo',
                'last_name': 'Principal',
                'role': roles['PRINCIPAL'],
                'is_active': True,
            },
        )
        principal.role = roles['PRINCIPAL']
        principal.set_password(password)
        principal.save(update_fields=['role', 'password', 'first_name', 'last_name'])

        registrar, _ = User.objects.get_or_create(
            email='registrar@demo.smarttvet.io',
            defaults={
                'first_name': 'Demo',
                'last_name': 'Registrar',
                'role': roles['REGISTRAR'],
                'is_active': True,
            },
        )
        registrar.role = roles['REGISTRAR']
        registrar.set_password(password)
        registrar.save(update_fields=['role', 'password', 'first_name', 'last_name'])

        hod, _ = User.objects.get_or_create(
            email='hod@demo.smarttvet.io',
            defaults={
                'first_name': 'Demo',
                'last_name': 'HOD',
                'role': roles['HOD'],
                'department': staff_department,
                'is_active': True,
            },
        )
        hod.role = roles['HOD']
        hod.department = staff_department
        hod.set_password(password)
        hod.save(update_fields=['role', 'department', 'password', 'first_name', 'last_name'])

        trainer, _ = User.objects.get_or_create(
            email='trainer@demo.smarttvet.io',
            defaults={
                'first_name': 'Demo',
                'last_name': 'Trainer',
                'role': roles['TRAINER'],
                'department': staff_department,
                'is_active': True,
            },
        )
        trainer.role = roles['TRAINER']
        trainer.department = staff_department
        trainer.set_password(password)
        trainer.save(update_fields=['role', 'department', 'password', 'first_name', 'last_name'])
        staff_department.hod = hod
        staff_department.save(update_fields=['hod'])

        programme, _ = Programme.objects.get_or_create(
            code='DEMO-L6',
            defaults={
                'department': academic_department,
                'name': 'Demonstration Programme',
                'level': 'Level 6',
                'entry_requirement': 'Demonstration entry requirement',
                'is_active': True,
            },
        )
        programme.department = academic_department
        programme.save(update_fields=['department'])

        today = timezone.localdate()
        intake, _ = ProgrammeIntake.objects.get_or_create(
            programme=programme,
            month='JAN',
            year=today.year,
            defaults={
                'opens_on': today,
                'closes_on': today.replace(month=12, day=28),
                'is_open': True,
            },
        )
        class_group, _ = ClassGroup.objects.get_or_create(
            intake=intake,
            code='DEMO-L6-01',
        )

        unit, _ = CDACCUnit.objects.get_or_create(
            programme=programme,
            unit_code='DEMO-UNIT-001',
            defaults={
                'unit_name': 'Demonstration Unit',
                'unit_level': 'Level 6',
                'credits': 1,
                'is_core': True,
            },
        )
        module, _ = ProgrammeModule.objects.get_or_create(
            programme=programme,
            module_number=1,
            intake_year=today.year,
            intake_month='JAN',
            defaults={
                'module_name': 'Demonstration Module',
                'description': 'Presentation-only curriculum module.',
                'skills_summary': 'Problem solving, workplace communication, digital practice',
            },
        )
        module.units.set([unit])
        schedule, _ = ModuleSchedule.objects.get_or_create(
            module=module,
            class_group=class_group,
            defaults={
                'class_code': class_group.code,
                'intake_year': today.year,
                'intake_month': 'JAN',
                'start_date': today,
                'exam_deadline': today.replace(month=12, day=28),
                'end_date': today.replace(month=12, day=28),
            },
        )
        schedule.assigned_units.set([unit])
        TeachingAssignment.objects.get_or_create(
            schedule=schedule,
            unit=unit,
            trainer=trainer,
            defaults={'assigned_by': hod},
        )

        demo_students = (
            ('alice.demo@demo.smarttvet.io', 'Alice', 'Demo', 'DEMO-STUDENT-001'),
            ('brian.demo@demo.smarttvet.io', 'Brian', 'Demo', 'DEMO-STUDENT-002'),
            ('carol.demo@demo.smarttvet.io', 'Carol', 'Demo', 'DEMO-STUDENT-003'),
        )
        for email, first_name, last_name, admission_number in demo_students:
            student_user, _ = User.objects.get_or_create(
                email=email,
                defaults={
                    'first_name': first_name,
                    'last_name': last_name,
                    'role': roles['STUDENT'],
                    'is_active': True,
                },
            )
            student_user.role = roles['STUDENT']
            student_user.set_password(password)
            student_user.save(update_fields=['role', 'password', 'first_name', 'last_name'])
            profile, _ = StudentProfile.objects.get_or_create(
                user=student_user,
                defaults={
                    'admission_number': admission_number,
                    'phone_number': '0700000000',
                    'programme': programme,
                    'class_group': class_group,
                    'status': 'ACTIVE',
                    'intake_month': 'JAN',
                    'intake_year': today.year,
                    'fields_of_interest': ['Demonstration Unit', 'Digital practice'],
                },
            )
            declaration, _ = StudentModuleDeclaration.objects.get_or_create(
                student=profile,
                schedule=schedule,
            )
            declaration.declared_units.set([unit])

        self.stdout.write(self.style.SUCCESS('Presentation demo data created.'))
        self.stdout.write('Principal: principal@demo.smarttvet.io')
        self.stdout.write('Registrar: registrar@demo.smarttvet.io')
        self.stdout.write('HOD: hod@demo.smarttvet.io')
        self.stdout.write('Trainer: trainer@demo.smarttvet.io')
        self.stdout.write('Students: alice.demo@demo.smarttvet.io, brian.demo@demo.smarttvet.io, carol.demo@demo.smarttvet.io')
        self.stdout.write(f'Demo password: {password}')
