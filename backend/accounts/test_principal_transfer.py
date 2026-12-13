from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from django.core import mail
from django.core.management import call_command
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import Department, PrincipalTransfer, Role, User


@override_settings(
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    DEFAULT_FROM_EMAIL='noreply@example.test',
    FRONTEND_PUBLIC_URL='https://school.example.test',
)
class PrincipalTransferTests(TestCase):
    def setUp(self):
        self.principal_role = Role.objects.create(name='PRINCIPAL')
        self.hod_role = Role.objects.create(name='HOD')
        self.registrar_role = Role.objects.create(name='REGISTRAR')
        self.principal = User.objects.create_user(email='principal@example.test', password='Password-12345!', role=self.principal_role)
        self.client = APIClient()
        self.client.force_authenticate(user=self.principal)

    def start(self, **overrides):
        data = {'email': 'new@example.test', 'first_name': 'New', 'last_name': 'Principal', 'previous_role': None}
        data.update(overrides)
        return self.client.post('/api/auth/principal-transfer/', data, format='json')

    def invitation_token(self):
        url = next(word for word in mail.outbox[-1].body.split() if word.startswith('https://'))
        return parse_qs(urlsplit(url).query)['transfer'][0]

    def accept(self, token):
        self.client.force_authenticate(user=None)
        return self.client.post('/api/auth/principal-transfer/accept/', {'token': token, 'password': 'Strong-New-Password-123!'}, format='json')

    def test_new_principal_takes_over_only_when_invitation_is_used(self):
        self.client.force_authenticate(user=None)
        login = self.client.post('/api/auth/login/', {'email': self.principal.email, 'password': 'Password-12345!'}, format='json')
        self.assertEqual(login.status_code, 200)
        self.client.force_authenticate(user=self.principal)
        response = self.start()
        self.assertEqual(response.status_code, 201, response.data)
        token = self.invitation_token()
        incoming = User.objects.get(email='new@example.test')
        self.assertFalse(incoming.has_usable_password())
        self.assertEqual(self.principal.role_name, 'PRINCIPAL')
        self.assertTrue(self.principal.is_active)
        self.assertNotIn(incoming.pk, [item['id'] for item in self.client.get('/api/auth/staff/').data])
        self.assertEqual(self.accept(token).status_code, 200)
        self.principal.refresh_from_db()
        incoming.refresh_from_db()
        self.assertFalse(self.principal.is_active)
        self.assertIsNone(self.principal.role)
        self.assertEqual(incoming.role_name, 'PRINCIPAL')
        self.assertTrue(incoming.check_password('Strong-New-Password-123!'))
        self.assertEqual(self.accept(token).status_code, 400)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
        self.assertEqual(self.client.get('/api/auth/me/').status_code, 401)

    def test_existing_hod_can_succeed_but_department_needs_a_new_head(self):
        department = Department.objects.create(name='Computing', code='COM')
        incoming = User.objects.create_user(email='hod@example.test', password='Old-Password-123!', role=self.hod_role, department=department)
        department.hod = incoming
        department.save()
        response = self.start(email=incoming.email, previous_role='REGISTRAR')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(self.accept(self.invitation_token()).status_code, 200)
        department.refresh_from_db()
        incoming.refresh_from_db()
        self.principal.refresh_from_db()
        self.assertIsNone(department.hod_id)
        self.assertEqual(self.principal.role_name, 'REGISTRAR')
        self.assertIsNone(self.principal.department)
        self.assertEqual(incoming.role_name, 'PRINCIPAL')
        self.assertIsNone(incoming.department)

    def test_only_principal_can_initiate_and_pending_can_be_cancelled(self):
        registrar = User.objects.create_user(email='reg@example.test', password='Password-12345!', role=self.registrar_role)
        self.client.force_authenticate(user=registrar)
        self.assertEqual(self.start().status_code, 403)
        self.client.force_authenticate(user=self.principal)
        self.assertEqual(self.start().status_code, 201)
        token = self.invitation_token()
        self.assertEqual(self.start(email='another@example.test').status_code, 400)
        self.assertEqual(self.client.delete('/api/auth/principal-transfer/').status_code, 200)
        self.assertEqual(self.accept(token).status_code, 400)
        self.principal.refresh_from_db()
        self.assertTrue(self.principal.is_active)
        self.assertEqual(self.principal.role_name, 'PRINCIPAL')

    @patch('accounts.principal_transfer.send_mail', side_effect=OSError('Mail unavailable'))
    def test_send_failure_rolls_back_transfer_and_new_account(self, _send):
        self.assertEqual(self.start().status_code, 503)
        self.assertFalse(PrincipalTransfer.objects.exists())
        self.assertFalse(User.objects.filter(email='new@example.test').exists())

    def test_expired_invitation_leaves_principal_in_place(self):
        self.assertEqual(self.start().status_code, 201)
        with override_settings(PASSWORD_RESET_TIMEOUT=-1):
            self.assertEqual(self.accept(self.invitation_token()).status_code, 400)
        self.principal.refresh_from_db()
        self.assertEqual(self.principal.role_name, 'PRINCIPAL')

    def test_former_principal_cannot_become_hod_using_same_account(self):
        department = Department.objects.create(name='Computing', code='COM')
        self.assertEqual(self.start(previous_role='HOD', previous_department_id=department.pk).status_code, 400)
        self.assertFalse(PrincipalTransfer.objects.exists())

    def test_existing_hod_handover_is_rejected_without_changing_accounts(self):
        response = self.start()
        self.assertEqual(response.status_code, 201)
        transfer = PrincipalTransfer.objects.get(status='PENDING')
        transfer.previous_role = self.hod_role
        transfer.save(update_fields=['previous_role'])
        self.assertEqual(self.accept(self.invitation_token()).status_code, 400)
        self.principal.refresh_from_db()
        self.assertEqual(self.principal.role_name, 'PRINCIPAL')
        self.assertTrue(self.principal.is_active)

    def test_student_cannot_become_principal_through_staff_handover(self):
        student = User.objects.create_user(email='student@example.test', password='Password-12345!', role=Role.objects.create(name='STUDENT'))
        self.assertEqual(self.start(email=student.email).status_code, 400)

    def test_administrator_privileges_are_not_carried_through_handover(self):
        self.principal.is_staff = True
        self.principal.save(update_fields=['is_staff'])
        self.assertEqual(self.start().status_code, 400)


class PrincipalBootstrapTests(TestCase):
    @patch('accounts.management.commands.bootstrap_principal.getpass.getpass', side_effect=['Strong-Password-123!', 'Strong-Password-123!'])
    @patch('builtins.input', side_effect=['principal@example.test', 'Real', 'Principal'])
    def test_bootstrap_records_name_without_a_default_password(self, _input, _password):
        call_command('bootstrap_principal')
        user = User.objects.get(email='principal@example.test')
        self.assertEqual(user.get_full_name(), 'Real Principal')
        self.assertEqual(user.role_name, 'PRINCIPAL')
        self.assertTrue(user.check_password('Strong-Password-123!'))
