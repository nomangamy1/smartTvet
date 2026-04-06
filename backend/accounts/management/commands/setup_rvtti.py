"""
setup_rvtti — First deployment command for RVTTI.

Creates:
  - Django superuser (System Admin)
  - Principal account
  - Registrar account
  - One HOD per department

Usage:
  python manage.py setup_rvtti

Or with custom emails:
  python manage.py setup_rvtti --principal-email principal@rvtti.ac.ke

Safe: skips if accounts already exist.
All accounts get password: RVTTIsmartTvet@2024 (must change on first login)
"""
from django.core.management.base import BaseCommand
from django.utils import timezone

DEFAULT_PASSWORD = 'RVTTIsmartTvet@2024'

STAFF_ACCOUNTS = [
    {
        'role':       'PRINCIPAL',
        'first_name': 'Principal',
        'last_name':  'RVTTI',
        'email':      'principal@rvtti.ac.ke',
    },
    {
        'role':       'REGISTRAR',
        'first_name': 'Registrar',
        'last_name':  'RVTTI',
        'email':      'registrar@rvtti.ac.ke',
    },
]

HOD_ACCOUNTS = [
    { 'dept_code': 'EEE', 'first_name': 'HOD', 'last_name': 'Electrical',   'email': 'hod.eee@rvtti.ac.ke' },
    { 'dept_code': 'ICT', 'first_name': 'HOD', 'last_name': 'ICT',          'email': 'hod.ict@rvtti.ac.ke' },
    { 'dept_code': 'AUT', 'first_name': 'HOD', 'last_name': 'Automotive',   'email': 'hod.aut@rvtti.ac.ke' },
    { 'dept_code': 'CON', 'first_name': 'HOD', 'last_name': 'Construction', 'email': 'hod.con@rvtti.ac.ke' },
    { 'dept_code': 'HOS', 'first_name': 'HOD', 'last_name': 'Hospitality',  'email': 'hod.hos@rvtti.ac.ke' },
    { 'dept_code': 'FAD', 'first_name': 'HOD', 'last_name': 'Fashion',      'email': 'hod.fad@rvtti.ac.ke' },
]


class Command(BaseCommand):
    help = 'First-time RVTTI setup — creates staff accounts'

    def add_arguments(self, parser):
        parser.add_argument('--principal-email', type=str, default='principal@rvtti.ac.ke')
        parser.add_argument('--admin-email',     type=str, default='admin@rvtti.ac.ke')
        parser.add_argument('--password',        type=str, default=DEFAULT_PASSWORD)
        parser.add_argument('--force',  action='store_true', help='Re-run even if accounts exist')

    def handle(self, *args, **options):
        from accounts.models import User, Role, Department

        self.stdout.write('\n╔══════════════════════════════════════════╗')
        self.stdout.write('║     SmartTVET — RVTTI First-Time Setup   ║')
        self.stdout.write('╚══════════════════════════════════════════╝\n')

        password = options['password']

        # Guard — skip if Principal already exists
        if not options['force'] and User.objects.filter(role__name='PRINCIPAL').exists():
            self.stdout.write(self.style.WARNING(
                '⚠  Principal account already exists. Use --force to re-run.'
            ))
            return

        created_count = 0

        # ── System Admin (Django superuser) ───────────────────
        admin_email = options['admin_email']
        if not User.objects.filter(email=admin_email).exists():
            User.objects.create_user(
                email      = admin_email,
                password   = password,
                first_name = 'System',
                last_name  = 'Admin',
                is_staff   = True,
                is_superuser = True,
            )
            self.stdout.write(f'   ✅ System Admin:  {admin_email}')
            created_count += 1
        else:
            self.stdout.write(f'   ⏭  System Admin already exists')

        # ── Principal + Registrar ─────────────────────────────
        for account in STAFF_ACCOUNTS:
            email = account['email']
            if account['role'] == 'PRINCIPAL':
                email = options['principal_email']

            if User.objects.filter(email=email).exists():
                self.stdout.write(f'   ⏭  {account["role"]} already exists ({email})')
                continue

            try:
                role_obj = Role.objects.get(name=account['role'])
            except Role.DoesNotExist:
                self.stdout.write(self.style.ERROR(f'   ❌ Role {account["role"]} not found — run create_roles first'))
                continue

            user = User.objects.create_user(
                email      = email,
                password   = password,
                first_name = account['first_name'],
                last_name  = account['last_name'],
                role       = role_obj,
            )
            user.must_change_password = True
            user.save(update_fields=['must_change_password'])
            self.stdout.write(f'   ✅ {account["role"]:20} {email}')
            created_count += 1

        # ── HODs — one per department ─────────────────────────
        self.stdout.write('\n   Creating HOD accounts...')
        try:
            hod_role = Role.objects.get(name='HOD')
        except Role.DoesNotExist:
            self.stdout.write(self.style.ERROR('   ❌ HOD role not found'))
            hod_role = None

        if hod_role:
            for hod in HOD_ACCOUNTS:
                email = hod['email']
                if User.objects.filter(email=email).exists():
                    self.stdout.write(f'   ⏭  HOD {hod["dept_code"]} already exists')
                    continue

                user = User.objects.create_user(
                    email      = email,
                    password   = password,
                    first_name = hod['first_name'],
                    last_name  = hod['last_name'],
                    role       = hod_role,
                )

                # Link to department if it exists
                try:
                    dept = Department.objects.get(code=hod['dept_code'])
                    dept.hod       = user
                    user.department= dept
                    dept.save(update_fields=['hod'])
                    user.save(update_fields=['department'])
                    self.stdout.write(f'   ✅ HOD {hod["dept_code"]:6} {email} → linked to {dept.name}')
                except Department.DoesNotExist:
                    self.stdout.write(f'   ✅ HOD {hod["dept_code"]:6} {email} (dept not seeded yet)')

                created_count += 1

        # ── Summary ───────────────────────────────────────────
        self.stdout.write(f'\n{"="*46}')
        self.stdout.write(self.style.SUCCESS(f'✅ Setup complete — {created_count} accounts created'))
        self.stdout.write(f'\n   Default password: {password}')
        self.stdout.write(f'   ⚠  All staff MUST change password on first login\n')
        self.stdout.write('   Login at: http://your-domain/login')
        self.stdout.write('   Admin at: http://your-domain/admin/\n')
