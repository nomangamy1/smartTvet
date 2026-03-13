"""
management/commands/seed_fee_structures.py
Realistic RVTTI fee structures per programme and intake.
Run: python manage.py seed_fee_structures
"""

from django.core.management.base import BaseCommand
from django.utils import timezone
from finance.models import FeeStructure, FeeItem
from programmes.models import Programme


CURRENT_YEAR  = timezone.now().year
INTAKES       = ['JAN', 'JUL']   # RVTTI's two main annual intakes
ACADEMIC_YEAR = f"{CURRENT_YEAR}/{CURRENT_YEAR + 1}"

# Fee templates per programme code
# Format: { fee_type: (name, amount, frequency, is_mandatory) }
FEE_TEMPLATES = {
    # ── Electrical & Electronic Engineering (EEE) Level 5
    'EEE-L5': [
        ('REGISTRATION', 'Registration Fee',            5000,  'INTAKE', True),
        ('TUITION',      'Tuition Fee',                35000,  'TERM',   True),
        ('EXAMINATION',  'Examination Fee',             3500,  'TERM',   True),
        ('PRACTICAL',    'Practical / Lab Fee',         4000,  'TERM',   True),
        ('CAUTION',      'Caution Money (Refundable)',  2000,  'ONCE',   True),
        ('ID_CARD',      'Student ID Card',              500,  'ONCE',   True),
        ('MEDICAL',      'Medical Levy',                1000,  'ANNUAL', True),
        ('ACTIVITY',     'Student Activity Fee',         500,  'TERM',   True),
        ('ICT',          'ICT Resource Fee',            1500,  'TERM',   True),
        ('UNIFORM',      'PPE / Safety Gear',           3000,  'ONCE',   True),
    ],
    # ── Information & Communication Technology (ICT) Level 5
    'ICT-L5': [
        ('REGISTRATION', 'Registration Fee',            5000,  'INTAKE', True),
        ('TUITION',      'Tuition Fee',                32000,  'TERM',   True),
        ('EXAMINATION',  'Examination Fee',             3500,  'TERM',   True),
        ('PRACTICAL',    'Computer Lab Fee',            3000,  'TERM',   True),
        ('CAUTION',      'Caution Money (Refundable)',  2000,  'ONCE',   True),
        ('ID_CARD',      'Student ID Card',              500,  'ONCE',   True),
        ('MEDICAL',      'Medical Levy',                1000,  'ANNUAL', True),
        ('ACTIVITY',     'Student Activity Fee',         500,  'TERM',   True),
        ('ICT',          'Software Licence Fee',        2000,  'ANNUAL', True),
    ],
    # ── Automotive Engineering (AUT) Level 4
    'AUT-L4': [
        ('REGISTRATION', 'Registration Fee',            4500,  'INTAKE', True),
        ('TUITION',      'Tuition Fee',                28000,  'TERM',   True),
        ('EXAMINATION',  'Examination Fee',             3000,  'TERM',   True),
        ('PRACTICAL',    'Workshop / Lab Fee',          5000,  'TERM',   True),
        ('CAUTION',      'Caution Money (Refundable)',  2000,  'ONCE',   True),
        ('ID_CARD',      'Student ID Card',              500,  'ONCE',   True),
        ('MEDICAL',      'Medical Levy',                1000,  'ANNUAL', True),
        ('ACTIVITY',     'Student Activity Fee',         500,  'TERM',   True),
        ('UNIFORM',      'Overalls & Safety Boots',     2500,  'ONCE',   True),
    ],
    # ── Construction Technology (CON) Level 4
    'CON-L4': [
        ('REGISTRATION', 'Registration Fee',            4500,  'INTAKE', True),
        ('TUITION',      'Tuition Fee',                27000,  'TERM',   True),
        ('EXAMINATION',  'Examination Fee',             3000,  'TERM',   True),
        ('PRACTICAL',    'Workshop Materials Fee',      4500,  'TERM',   True),
        ('CAUTION',      'Caution Money (Refundable)',  2000,  'ONCE',   True),
        ('ID_CARD',      'Student ID Card',              500,  'ONCE',   True),
        ('MEDICAL',      'Medical Levy',                1000,  'ANNUAL', True),
        ('ACTIVITY',     'Student Activity Fee',         500,  'TERM',   True),
        ('UNIFORM',      'Safety Gear & PPE',           2000,  'ONCE',   True),
    ],
    # ── Hospitality & Tourism (HOS) Level 4
    'HOS-L4': [
        ('REGISTRATION', 'Registration Fee',            4500,  'INTAKE', True),
        ('TUITION',      'Tuition Fee',                25000,  'TERM',   True),
        ('EXAMINATION',  'Examination Fee',             3000,  'TERM',   True),
        ('PRACTICAL',    'Kitchen & Restaurant Fee',    4000,  'TERM',   True),
        ('CAUTION',      'Caution Money (Refundable)',  2000,  'ONCE',   True),
        ('ID_CARD',      'Student ID Card',              500,  'ONCE',   True),
        ('MEDICAL',      'Medical Levy',                1000,  'ANNUAL', True),
        ('ACTIVITY',     'Student Activity Fee',         500,  'TERM',   True),
        ('UNIFORM',      'Uniform & Chef Whites',       3500,  'ONCE',   True),
        ('LIBRARY',      'Library & Resource Fee',      500,  'TERM',   False),
    ],
    # ── Fashion & Design (FAD) Level 4
    'FAD-L4': [
        ('REGISTRATION', 'Registration Fee',            4500,  'INTAKE', True),
        ('TUITION',      'Tuition Fee',                24000,  'TERM',   True),
        ('EXAMINATION',  'Examination Fee',             3000,  'TERM',   True),
        ('PRACTICAL',    'Design Studio & Materials',   5000,  'TERM',   True),
        ('CAUTION',      'Caution Money (Refundable)',  2000,  'ONCE',   True),
        ('ID_CARD',      'Student ID Card',              500,  'ONCE',   True),
        ('MEDICAL',      'Medical Levy',                1000,  'ANNUAL', True),
        ('ACTIVITY',     'Student Activity Fee',         500,  'TERM',   True),
    ],
}


class Command(BaseCommand):
    help = 'Seed realistic RVTTI fee structures per programme and intake'

    def handle(self, *args, **options):
        self.stdout.write(self.style.MIGRATE_HEADING('\n📋 Seeding RVTTI Fee Structures...\n'))
        created_count = 0
        skipped_count = 0

        for prog_code, fee_items in FEE_TEMPLATES.items():
            try:
                programme = Programme.objects.get(code=prog_code)
            except Programme.DoesNotExist:
                self.stdout.write(self.style.WARNING(f'  ⚠️  Programme {prog_code} not found — run seed_programmes first'))
                continue

            for intake_month in INTAKES:
                for category in ['DAY']:  # Start with day scholars; boarding can be added
                    existing = FeeStructure.objects.filter(
                        programme=programme,
                        intake_month=intake_month,
                        intake_year=CURRENT_YEAR,
                        student_category=category,
                    ).first()

                    if existing:
                        skipped_count += 1
                        continue

                    structure = FeeStructure.objects.create(
                        programme       = programme,
                        intake_month    = intake_month,
                        intake_year     = CURRENT_YEAR,
                        student_category= category,
                        academic_year   = ACADEMIC_YEAR,
                        is_active       = True,
                        notes           = f'Standard fee structure for {prog_code} {intake_month} {CURRENT_YEAR} intake',
                    )

                    total = 0
                    for fee_type, name, amount, frequency, mandatory in fee_items:
                        FeeItem.objects.create(
                            structure    = structure,
                            fee_type     = fee_type,
                            name         = name,
                            amount       = amount,
                            frequency    = frequency,
                            is_mandatory = mandatory,
                            due_days     = 14 if fee_type == 'REGISTRATION' else 30,
                        )
                        total += amount

                    created_count += 1
                    self.stdout.write(
                        f'  ✅ {prog_code} | {intake_month} {CURRENT_YEAR} | {category} | '
                        f'KES {total:,.0f} total'
                    )

        self.stdout.write(self.style.SUCCESS(
            f'\n✅ Done — {created_count} fee structures created, {skipped_count} already existed.\n'
        ))
        self.stdout.write('  Next: python manage.py runserver\n')
        self.stdout.write('  Endpoint: GET /api/finance/fee-structures/\n')