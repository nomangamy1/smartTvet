from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import date
import random

STUDENTS = [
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
    help = 'Seed demo students for presentation'

    def handle(self, *args, **kwargs):
        from accounts.models import Role
        from students.Profiling.models import StudentProfile, Enrollment
        from programmes.models import Programme
        from accounts.models import User

        if User.objects.filter(email='james.kipchoge@student.rvtti.ac.ke').exists():
            self.stdout.write('   ⏭  Demo students already exist')
            return

        try:
            role     = Role.objects.get(name='STUDENT')
            prog     = Programme.objects.filter(code='EEE-L5').first() or Programme.objects.first()
            if not prog:
                self.stdout.write('   ⚠  No programmes — run seed_programmes first')
                return
        except Exception as e:
            self.stdout.write(f'   ❌ {e}')
            return

        created = 0
        year = timezone.now().year
        for i, (first, last, email) in enumerate(STUDENTS):
            try:
                user = User.objects.create_user(
                    email=email, password='SmartTVET@2024',
                    first_name=first, last_name=last, role=role,
                )
                adm = f"TVET/{year}/{str(100+i).zfill(4)}"
                profile = StudentProfile.objects.create(
                    user=user,
                    admission_number=adm,
                    status='ACTIVE',
                    intake_month='SEP',
                    intake_year=year,
                    county=random.choice(['Uasin Gishu','Trans Nzoia','Nandi','Baringo']),
                    phone=f"07{random.randint(10000000,99999999)}",
                    date_of_birth=date(2002, (i%12)+1, (i%28)+1),
                )
                Enrollment.objects.create(
                    student=profile,
                    programme=prog,
                    status='ENROLLED',
                    intake_month='SEP',
                    intake_year=year,
                )
                created += 1
                self.stdout.write(f'   ✅ {first} {last} ({adm})')
            except Exception as e:
                self.stdout.write(f'   ⚠  {first} {last}: {e}')

        self.stdout.write(self.style.SUCCESS(f'\n✅ {created} demo students created'))
        self.stdout.write('   Password: SmartTVET@2024')
