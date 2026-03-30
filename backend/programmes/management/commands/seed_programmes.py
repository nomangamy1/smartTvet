from django.core.management.base import BaseCommand
from programmes.models import Department, Programme, Module, Unit

class Command(BaseCommand):
    def handle(self, *args, **options):
        # Dictionary mapping Dept to [Level, Full Name]
        data = {
            'ICT': [('L5', 'Cert in ICT L5'), ('L6', 'Diploma in ICT L6')],
            'EEE': [('L5', 'Electrical L5'), ('L6', 'Electrical Engineering L6')],
            'AUT': [('L4', 'Automotive L4')],
            'CON': [('L4', 'Construction L4')],
            'HOS': [('L4', 'Hospitality L4')],
            'FAD': [('L4', 'Fashion & Design L4')],
        }

        for dept_code, progs in data.items():
            dept, _ = Department.objects.get_or_create(code=dept_code, defaults={'name': dept_code})
            for level, full_name in progs:
                # This creates 'ICT-L5', 'AUT-L4', etc.
                prog_code = f"{dept_code}-{level}"
                prog, _ = Programme.objects.get_or_create(
                    code=prog_code,
                    defaults={'name': full_name}
                )
                prog.depts.add(dept)

                module, _ = Module.objects.get_or_create(
                    programme=prog,
                    name=f"Module 1 for {prog_code}",
                    defaults={'module_number': 1}
                )
                Unit.objects.get_or_create(
                    module=module,
                    code=f"{prog_code}-U1",
                    defaults={'title': f"Core Unit for {prog_code}"}
                )
        self.stdout.write("Programmes aligned with Finance codes.")