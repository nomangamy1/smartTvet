"""
Seed the 6 RVTTI departments.
Links each department to its programmes by code.
Safe to run multiple times — skips existing.
"""
from django.core.management.base import BaseCommand

DEPARTMENTS = [
    {
        'code': 'EEE',
        'name': 'Electrical & Electronics Engineering',
        'programmes': ['EEE-L5', 'EEE-L4'],
    },
    {
        'code': 'ICT',
        'name': 'ICT & Computing',
        'programmes': ['ICT-L5'],
    },
    {
        'code': 'AUT',
        'name': 'Automotive Engineering',
        'programmes': ['AUT-L4'],
    },
    {
        'code': 'CON',
        'name': 'Construction & Plumbing',
        'programmes': ['CON-L4'],
    },
    {
        'code': 'HOS',
        'name': 'Hospitality & Tourism',
        'programmes': ['HOS-L4'],
    },
    {
        'code': 'FAD',
        'name': 'Fashion & Design',
        'programmes': ['FAD-L4'],
    },
]


class Command(BaseCommand):
    help = 'Seed RVTTI departments'

    def handle(self, *args, **kwargs):
        from accounts.models import Department
        from programmes.models import Programme

        created = 0
        for dept_data in DEPARTMENTS:
            dept, was_created = Department.objects.get_or_create(
                code=dept_data['code'],
                defaults={'name': dept_data['name']}
            )
            if was_created:
                created += 1
                self.stdout.write(f'   Created: {dept.code} — {dept.name}')
            else:
                self.stdout.write(f'   Exists:  {dept.code}')

            # Link programmes
            for prog_code in dept_data['programmes']:
                try:
                    prog = Programme.objects.get(code=prog_code)
                    dept.programmes.add(prog)
                except Programme.DoesNotExist:
                    pass

        self.stdout.write(
            self.style.SUCCESS(f'✅ Departments seeded — {created} new, {len(DEPARTMENTS)-created} existing')
        )
