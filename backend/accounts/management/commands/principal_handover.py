import smtplib

from django.core.exceptions import ImproperlyConfigured
from django.core.management.base import BaseCommand, CommandError
from rest_framework.exceptions import ValidationError

from accounts.principal_transfer import cancel_transfer, start_transfer
from accounts.principal_transfer_views import TransferSerializer


class Command(BaseCommand):
    help = 'Start or cancel a Principal handover as a trusted server administrator.'

    def add_arguments(self, parser):
        parser.add_argument('action', choices=['start', 'cancel'])

    def handle(self, *args, **options):
        try:
            if options['action'] == 'cancel':
                cancel_transfer()
                self.stdout.write(self.style.SUCCESS('Handover cancelled.'))
                return
            email = input('Incoming Principal email: ').strip()
            first_name = input('First name (required for a new account): ').strip()
            last_name = input('Last name (required for a new account): ').strip()
            role = input('Previous Principal: DEACTIVATE, DEPUTY_PRINCIPAL, REGISTRAR, or FINANCE_OFFICER: ').strip().upper()
            data = {
                'email': email, 'first_name': first_name, 'last_name': last_name,
                'previous_role': None if role == 'DEACTIVATE' else role,
                'previous_department_id': None,
            }
            serializer = TransferSerializer(data=data)
            serializer.is_valid(raise_exception=True)
            start_transfer(**serializer.validated_data)
        except ValidationError as exc:
            raise CommandError(str(exc.detail)) from exc
        except (ImproperlyConfigured, OSError, smtplib.SMTPException) as exc:
            raise CommandError('Could not send the invitation. Check email configuration.') from exc
        self.stdout.write(self.style.SUCCESS('Invitation sent. The current Principal remains in place until acceptance.'))
