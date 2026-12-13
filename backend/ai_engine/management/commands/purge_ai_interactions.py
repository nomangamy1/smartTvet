from datetime import timedelta
from time import sleep

from django.core.management.base import BaseCommand
from django.utils import timezone

from ai_engine.interaction_views import RETENTION_DAYS
from ai_engine.models import DailyAdvisorUsage, SavedConversation


class Command(BaseCommand):
    help = 'Delete expired saved AI conversations and aggregate usage counts.'

    def add_arguments(self, parser):
        parser.add_argument('--continuous', action='store_true', help='Repeat the cleanup every hour.')

    def handle(self, *args, **options):
        while True:
            cutoff = timezone.now() - timedelta(days=RETENTION_DAYS)
            conversations, _ = SavedConversation.objects.filter(created_at__lte=cutoff).delete()
            usage, _ = DailyAdvisorUsage.objects.filter(
                date__lte=timezone.localdate() - timedelta(days=RETENTION_DAYS)
            ).delete()
            self.stdout.write(f'Deleted {conversations} expired conversations and {usage} expired usage rows.')
            if not options['continuous']:
                return
            sleep(3600)
