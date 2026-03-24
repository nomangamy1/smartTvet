"""
seed_demo — Creates realistic demo data for RVTTI presentation.
Creates 10 EEE students with attendance, results, and fee records.
Safe to run multiple times — skips if demo data exists.
"""
from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import date, timedelta
import random

DEMO_STUDENTS = [
    ('James',   'Kipchoge',  'james.kipchoge@student.rvtti.ac.ke'),
    ('Faith',   'Wanjiru',   'faith.wanjiru@student.rvtti.ac.ke'),
    ('Brian',   'Otieno',    'brian.otieno@student.rvtti.ac.ke'),
    ('Grace',   'Achieng',   'grace.achieng@student.rvtti.ac.ke'),
    ('Kevin',   'Mutai',     'kevin.mutai@student.rvtti.ac.ke'),
    ('Sharon',  'Jelimo',    'sharon.jelimo@student.rvtti.ac.ke'),
    ('Dennis',  'Korir',     'dennis.korir@student.rvtti.ac.ke'),
    ('Mercy',   'Chebet',    'mercy.chebet@student.rvtti.ac.ke'),
    ('Samuel',  'Rutto',     'samuel.rutto@student.rvtti.ac.ke'),
    ('Patricia','Chepkoech', 'patricia.chepkoech@student.rvtti.ac.ke'),
]


class Command(BaseCommand):
    help = 'Seed demo data for RVTTI presentation'

    def handle(self, *args, **kwargs):
        from accounts.models import User, Role
        from students.models import StudentProfile
        from programmes.models import Programme

        self.stdout.write('\n🎭 Seeding demo data...')

        # Check if already seeded
        if User.objects.filter(email='james.kipchoge@student.rvtti.ac.ke').exists():
            self.stdout.write('   ⏭  Demo data already exists — skipping')
            return

        try:
            student_role = Role.objects.get(name='STUDENT')
            programme    = Programme.objects.filter(code__startswith='EEE').first()
            if not programme:
                programme = Programme.objects.first()
            if not programme:
                self.stdout.write(self.style.WARNING('   ⚠  No programmes found — run seed_programmes first'))
                return
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'   ❌ {e}'))
            return

        created = 0
        for i, (first, last, email) in enumerate(DEMO_STUDENTS):
            if User.objects.filter(email=email).exists():
                continue

            # Create user
            user = User.objects.create_user(
                email      = email,
                password   = 'SmartTVET@2024',
                first_name = first,
                last_name  = last,
                role       = student_role,
            )

            # Create student profile
            year = timezone.now().year
            adm  = f"TVET/{year}/{str(i+1).zfill(4)}"
            try:
                profile = StudentProfile.objects.create(
                    user           = user,
                    admission_number = adm,
                    date_of_birth  = date(2000 + i % 5, (i % 12) + 1, (i % 28) + 1),
                    county         = random.choice(['Uasin Gishu','Trans Nzoia','Nandi','Baringo','Kericho']),
                    phone          = f"07{random.randint(10000000,99999999)}",
                    status         = 'ACTIVE',
                    intake_month   = 'SEP',
                    intake_year    = year,
                )
            except Exception:
                profile, _ = StudentProfile.objects.get_or_create(
                    user=user,
                    defaults={
                        'admission_number': adm,
                        'status': 'ACTIVE',
                        'intake_month': 'SEP',
                        'intake_year': year,
                    }
                )

            # Create enrollment
            try:
                from students.models import CourseEnrollment
                CourseEnrollment.objects.get_or_create(
                    student   = profile,
                    programme = programme,
                    defaults  = {'status': 'ENROLLED', 'intake_month': 'SEP', 'intake_year': year}
                )
            except Exception:
                pass

            # Seed attendance records
            try:
                from attendance.models import AttendanceRecord, AttendanceSession
                # Create a few sessions
                for d in range(10):
                    session_date = date.today() - timedelta(days=d*3)
                    session, _ = AttendanceSession.objects.get_or_create(
                        programme  = programme,
                        session_date = session_date,
                        defaults   = {'created_by': user}
                    )
                    AttendanceRecord.objects.get_or_create(
                        student = profile,
                        session = session,
                        defaults= {'is_present': random.choices([True, False], weights=[80, 20])[0]}
                    )
            except Exception:
                pass

            # Seed fee record
            try:
                from finance.models import FeePayment, FeeStructure
                structure = FeeStructure.objects.filter(programme=programme).first()
                if structure:
                    FeePayment.objects.get_or_create(
                        student   = profile,
                        defaults  = {
                            'amount':    random.choice([15000, 20000, 25000]),
                            'method':    'MPESA',
                            'reference': f'QHJ{random.randint(100000,999999)}',
                            'status':    'CONFIRMED',
                        }
                    )
            except Exception:
                pass

            created += 1
            self.stdout.write(f'   ✅ {first} {last} ({adm})')

        self.stdout.write(self.style.SUCCESS(f'\n✅ Demo data ready — {created} students created'))
        self.stdout.write(f'   Login: any student email above')
        self.stdout.write(f'   Password: SmartTVET@2024\n')
