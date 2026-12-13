from django.core.management.base import BaseCommand
from workshop.models import Workshop, Equipment

class Command(BaseCommand):
    help = 'Seed Workshops and Equipment'

    def handle(self, *args, **options):
        w, _ = Workshop.objects.get_or_create(name="General Engineering Workshop")
        Equipment.objects.get_or_create(name="Basic Lathe", workshop=w)
        self.stdout.write(self.style.SUCCESS('Basic Workshop data seeded.'))
