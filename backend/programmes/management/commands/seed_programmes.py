from django.core.management.base import BaseCommand
from programmes.models import Programme
from accounts.models import Department


class Command(BaseCommand):
    help = 'Seed departments, programmes and units for SmartTVET'

    def handle(self, *args, **kwargs):

        # ── Departments ──────────────────────────────────────
        depts = [
            ('EEE', 'Electrical & Electronic Engineering'),
            ('ICT', 'Information & Communication Technology'),
            ('AUT', 'Automotive Engineering'),
            ('CON', 'Construction & Civil Engineering'),
            ('HOS', 'Hospitality & Tourism'),
            ('FAD', 'Fashion & Design'),
        ]
        dept_objs = {}
        for code, name in depts:
            d, created = Department.objects.get_or_create(code=code, defaults={'name': name})
            dept_objs[code] = d
            self.stdout.write(self.style.SUCCESS(f'  {"✓ Created" if created else "→ Exists"}: Dept {code}'))

        # ── Programmes ────────────────────────────────────────
        programmes = [
            {
                'code': 'EEE-L5', 'name': 'Electrical & Electronic Engineering',
                'dept': 'EEE', 'level': 'L5', 'duration': 24,
                'tags': 'math,physics,electronics,circuits,programming,robotics',
                'min_grade': 'C+', 'capacity': 40,
                'units': [
                    ('EEE501', 'Circuit Analysis & Design', 1),
                    ('EEE502', 'PLC Programming & Automation', 1),
                    ('EEE503', 'Electrical Installations', 2),
                    ('EEE504', 'Fault Diagnosis & Repair', 2),
                    ('EEE505', 'Industrial Safety', 1),
                    ('EEE506', 'Renewable Energy Systems', 3),
                ]
            },
            {
                'code': 'ICT-L5', 'name': 'Information & Communication Technology',
                'dept': 'ICT', 'level': 'L5', 'duration': 24,
                'tags': 'computing,programming,networking,databases,software,math',
                'min_grade': 'C', 'capacity': 45,
                'units': [
                    ('ICT501', 'Web Development', 1),
                    ('ICT502', 'Database Administration', 1),
                    ('ICT503', 'Networking & Security', 2),
                    ('ICT504', 'Systems Analysis', 2),
                    ('ICT505', 'Mobile App Development', 3),
                ]
            },
            {
                'code': 'AUT-L4', 'name': 'Automotive Engineering Technology',
                'dept': 'AUT', 'level': 'L4', 'duration': 18,
                'tags': 'mechanics,engines,vehicles,physics,electronics,diagnostics',
                'min_grade': 'C', 'capacity': 35,
                'units': [
                    ('AUT401', 'Engine Systems', 1),
                    ('AUT402', 'Auto Electrical', 1),
                    ('AUT403', 'Transmission Systems', 2),
                    ('AUT404', 'Vehicle Diagnostics', 2),
                ]
            },
            {
                'code': 'CON-L4', 'name': 'Building & Construction Technology',
                'dept': 'CON', 'level': 'L4', 'duration': 24,
                'tags': 'construction,building,drawing,mathematics,plumbing,surveying',
                'min_grade': 'C-', 'capacity': 40,
                'units': [
                    ('CON401', 'Building Drawing & Design', 1),
                    ('CON402', 'Masonry & Brickwork', 1),
                    ('CON403', 'Plumbing & Sanitation', 2),
                    ('CON404', 'Site Management', 2),
                ]
            },
            {
                'code': 'HOS-L4', 'name': 'Hospitality & Tourism Management',
                'dept': 'HOS', 'level': 'L4', 'duration': 18,
                'tags': 'hospitality,tourism,cooking,customer service,business,food',
                'min_grade': 'C-', 'capacity': 30,
                'units': [
                    ('HOS401', 'Food Production', 1),
                    ('HOS402', 'Front Office Operations', 1),
                    ('HOS403', 'Tour Operations', 2),
                    ('HOS404', 'Food & Beverage Service', 2),
                ]
            },
            {
                'code': 'FAD-L4', 'name': 'Fashion Design & Garment Making',
                'dept': 'FAD', 'level': 'L4', 'duration': 18,
                'tags': 'fashion,design,art,sewing,textiles,creativity,drawing',
                'min_grade': 'D+', 'capacity': 30,
                'units': [
                    ('FAD401', 'Pattern Making', 1),
                    ('FAD402', 'Garment Construction', 1),
                    ('FAD403', 'Fashion Illustration', 2),
                    ('FAD404', 'Textile Technology', 2),
                ]
            },
        ]

        for p_data in programmes:
            dept = dept_objs[p_data['dept']]
            prog, created = Programme.objects.update_or_create(
                code=p_data['code'],
                defaults={
                    'name': p_data['name'],
                    'department': dept,
                    'level': p_data['level'],
                    'duration_months': p_data['duration'],
                    'subject_tags': p_data['tags'],
                    'min_grade': p_data['min_grade'],
                    'capacity': p_data['capacity'],
                }
            )
            self.stdout.write(self.style.SUCCESS(
                f'  {"✓ Created" if created else "→ Exists"}: Programme {p_data["code"]}'
            ))

            for unit_code, unit_name, semester in p_data['units']:
                Unit.objects.get_or_create(
                    programme=prog, code=unit_code,
                    defaults={'name': unit_name, 'semester': semester}
                )

        self.stdout.write(self.style.SUCCESS('\n🎓 Programmes and units seeded successfully!'))