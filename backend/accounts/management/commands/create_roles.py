from django.core.management.base import BaseCommand

ROLES = [
    'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR',
    'FINANCE_OFFICER', 'HOD', 'TRAINER', 'STUDENT',
    'ALUMNI', 'INDUSTRY_PARTNER', 'ALUMNI_OFFICER',
]

class Command(BaseCommand):
    help = 'Create all SmartTVET roles'

    def handle(self, *args, **kwargs):
        from accounts.models import Role
        created = 0
        for name in ROLES:
            _, was_created = Role.objects.get_or_create(name=name)
            if was_created:
                created += 1
                self.stdout.write(f'   Created role: {name}')
        self.stdout.write(self.style.SUCCESS(f'✅ Roles ready — {created} new'))
