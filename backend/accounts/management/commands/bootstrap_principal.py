import getpass

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.core.validators import validate_email
from django.db import transaction

from accounts.models import Role, User


class Command(BaseCommand):
    help = 'Interactively create the first Principal without a shared password.'

    def handle(self, *args, **options):
        if User.objects.filter(role__name='PRINCIPAL').exists():
            raise CommandError('A Principal already exists; use the staff management interface.')
        email = input('Principal email: ').strip().lower()
        try:
            validate_email(email)
        except ValidationError as exc:
            raise CommandError('Enter a valid email address.') from exc
        if User.objects.filter(email__iexact=email).exists():
            raise CommandError('An account with this email already exists.')
        first_name = input('Principal first name: ').strip()
        last_name = input('Principal last name: ').strip()
        if not first_name or not last_name or len(first_name) > 150 or len(last_name) > 150:
            raise CommandError('First and last name are required and must be at most 150 characters each.')
        password = getpass.getpass('Principal password: ')
        confirmation = getpass.getpass('Confirm password: ')
        if password != confirmation:
            raise CommandError('Passwords do not match.')
        user = User(email=email, first_name=first_name, last_name=last_name)
        try:
            validate_password(password, user)
        except ValidationError as exc:
            raise CommandError(' '.join(exc.messages)) from exc
        with transaction.atomic():
            role, _ = Role.objects.get_or_create(name='PRINCIPAL')
            role = Role.objects.select_for_update().get(pk=role.pk)
            if User.objects.filter(role=role).exists():
                raise CommandError('A Principal already exists; use the Principal handover workflow.')
            for name in (
                'DEPUTY_PRINCIPAL', 'REGISTRAR', 'FINANCE_OFFICER',
                'DEAN_OF_STUDENTS', 'HOD', 'TRAINER', 'STUDENT',
                'ADMINISTRATOR',
            ):
                Role.objects.get_or_create(name=name)
            User.objects.create_user(email=email, password=password, role=role, first_name=first_name, last_name=last_name)
        self.stdout.write(self.style.SUCCESS('Principal created.'))
