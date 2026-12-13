from django.core.management.base import BaseCommand
from assessment.models import CDACCUnit as Unit
from competency.models import CompetencyUnit, RubricCriteria


RUBRIC_TEMPLATES = {
    # Generic rubric applied to every unit
    'DEFAULT': [
        ('Knowledge of theory and concepts',       'KNOWLEDGE', 100, 1.0, 1),
        ('Correct use of tools and equipment',      'SKILLS',    100, 1.5, 2),
        ('Quality of practical work produced',      'SKILLS',    100, 1.5, 3),
        ('Adherence to safety procedures',          'SAFETY',    100, 2.0, 4),
        ('Work organisation and time management',   'ATTITUDE',  100, 1.0, 5),
        ('Communication and reporting',             'COMMUNICATION', 100, 0.5, 6),
    ],
    # Override for specific unit codes
    'EEE501': [
        ('Circuit theory knowledge',         'KNOWLEDGE', 100, 1.0, 1),
        ('Correct circuit construction',     'SKILLS',    100, 2.0, 2),
        ('Measurement accuracy',             'SKILLS',    100, 1.5, 3),
        ('Safety with live circuits',        'SAFETY',    100, 2.5, 4),
        ('Circuit diagram reading',          'KNOWLEDGE', 100, 1.0, 5),
    ],
    'EEE502': [
        ('PLC programming logic',            'KNOWLEDGE', 100, 1.5, 1),
        ('Ladder diagram construction',      'SKILLS',    100, 2.0, 2),
        ('I/O wiring accuracy',              'SKILLS',    100, 1.5, 3),
        ('Fault isolation procedure',        'SKILLS',    100, 1.0, 4),
        ('Safety lockout/tagout compliance', 'SAFETY',    100, 2.0, 5),
    ],
    'ICT501': [
        ('HTML/CSS proficiency',             'KNOWLEDGE', 100, 1.0, 1),
        ('Responsive design implementation', 'SKILLS',    100, 1.5, 2),
        ('JavaScript functionality',         'SKILLS',    100, 2.0, 3),
        ('Code quality and documentation',   'ATTITUDE',  100, 1.0, 4),
        ('Deployment and testing',           'SKILLS',    100, 1.0, 5),
    ],
}


class Command(BaseCommand):
    help = 'Seed competency units and rubric criteria for all programme units'

    def handle(self, *args, **kwargs):
        units = Unit.objects.select_related('programme').all()
        created_cu = 0
        created_criteria = 0

        for unit in units:
            cu, cu_created = CompetencyUnit.objects.get_or_create(
                unit=unit,
                defaults={'passing_score': 70}
            )
            if cu_created:
                created_cu += 1
                self.stdout.write(f'  ✓ CompetencyUnit: {unit.code} — {unit.name}')

            # Pick rubric template
            template = RUBRIC_TEMPLATES.get(unit.code, RUBRIC_TEMPLATES['DEFAULT'])

            for name, category, max_score, weight, order in template:
                _, cr_created = RubricCriteria.objects.get_or_create(
                    competency_unit=cu,
                    name=name,
                    defaults={
                        'category': category,
                        'max_score': max_score,
                        'weight': weight,
                        'order': order,
                    }
                )
                if cr_created:
                    created_criteria += 1

        self.stdout.write(self.style.SUCCESS(
            f'\n✅ Seeded {created_cu} competency units, {created_criteria} rubric criteria.'
        ))