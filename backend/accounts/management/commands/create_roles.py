from django.core.management.base import BaseCommand
from accounts.models import Role, User


class Command(BaseCommand):
    help = 'Create default roles and a superadmin user'

    def handle(self, *args, **kwargs):
        roles_data = [
            (Role.PRINCIPAL, 'Overall head of the institution with full system access'),
            (Role.DEPUTY_PRINCIPAL, 'Supports the principal in administrative duties'),
            (Role.REGISTRAR, 'Manages student admissions and records'),
            (Role.FINANCE_OFFICER, 'Manages fees, budgets, and financial reports'),
            (Role.TRAINER, 'Delivers training and assesses competencies'),
            (Role.HOD, 'Head of Department - oversees trainers and units'),
            (Role.INDUSTRY_PARTNER, 'External partner for internships and job matching'),
            (Role.ALUMNI_OFFICER, 'Tracks alumni outcomes and impact'),
            (Role.STUDENT, 'Enrolled learner accessing their own records'),
        ]

        for role_name, description in roles_data:
            role, created = Role.objects.get_or_create(
                name=role_name,
                defaults={'description': description}
            )
            if created:
                self.stdout.write(self.style.SUCCESS(f'  ✓ Created role: {role_name}'))
            else:
                self.stdout.write(f'  → Role exists: {role_name}')

        # Create default principal account
        principal_role = Role.objects.get(name=Role.PRINCIPAL)
        if not User.objects.filter(email='principal@smarttvet.ac.ke').exists():
            user = User.objects.create_user(
                email='principal@smarttvet.ac.ke',
                password='SmartTVET@2024',
                first_name='System',
                last_name='Principal',
                is_staff=True,
            )
            user.role = principal_role
            user.save()
            self.stdout.write(self.style.SUCCESS('  ✓ Default principal created: principal@smarttvet.ac.ke / SmartTVET@2024'))

        # Create default trainer account
        trainer_role = Role.objects.get(name=Role.TRAINER)
        if not User.objects.filter(email='trainer@smarttvet.ac.ke').exists():
            user = User.objects.create_user(
                email='trainer@smarttvet.ac.ke',
                password='SmartTVET@2024',
                first_name='Jane',
                last_name='Trainer',
            )
            user.role = trainer_role
            user.save()
            self.stdout.write(self.style.SUCCESS('  ✓ Default trainer created: trainer@smarttvet.ac.ke / SmartTVET@2024'))

        # Create default student account
        student_role = Role.objects.get(name=Role.STUDENT)
        if not User.objects.filter(email='student@smarttvet.ac.ke').exists():
            user = User.objects.create_user(
                email='student@smarttvet.ac.ke',
                password='SmartTVET@2024',
                first_name='John',
                last_name='Student',
            )
            user.role = student_role
            user.save()
            self.stdout.write(self.style.SUCCESS('  ✓ Default student created: student@smarttvet.ac.ke / SmartTVET@2024'))

        self.stdout.write(self.style.SUCCESS('\n🚀 SmartTVET roles and seed users ready!'))