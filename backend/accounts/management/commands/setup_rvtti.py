from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = 'The legacy shared-password setup is disabled.'

    def handle(self, *args, **options):
        raise CommandError(
            'The legacy setup used shared passwords and is disabled. '
            'Use bootstrap_principal and invite other staff through the Principal dashboard.'
        )
