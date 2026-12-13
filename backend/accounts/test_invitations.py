from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from django.core import mail
from django.contrib.auth.tokens import default_token_generator
from django.test import TestCase, override_settings
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework.test import APIClient

from accounts.models import Department, Role, User


@override_settings(
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    DEFAULT_FROM_EMAIL='noreply@example.test',
    FRONTEND_PUBLIC_URL='https://school.example.test',
)
class StaffInvitationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        principal_role = Role.objects.create(name='PRINCIPAL')
        Role.objects.create(name='HOD')
        self.principal = User.objects.create_user(email='principal@example.test', password='Valid-Principal-Password-5!', role=principal_role)
        self.department = Department.objects.create(name='Computing', code='COM')
        self.client.force_authenticate(user=self.principal)

    def create_hod(self):
        return self.client.post('/api/auth/staff/', {
            'first_name': 'Head', 'last_name': 'Computing', 'email': 'head@example.test',
            'role': 'HOD', 'department_id': self.department.id,
        }, format='json')

    def test_staff_invitation_is_one_time_and_sets_password(self):
        response = self.create_hod()
        self.assertEqual(response.status_code, 201, response.data)
        self.assertNotIn('default_password', response.data)
        self.assertEqual(len(mail.outbox), 1)
        user = User.objects.get(email='head@example.test')
        self.assertFalse(user.has_usable_password())
        self.department.refresh_from_db()
        self.assertEqual(self.department.hod_id, user.id)
        link = next(word for word in mail.outbox[0].body.split() if word.startswith('https://'))
        params = parse_qs(urlsplit(link).query)
        payload = {'uid': params['uid'][0], 'token': params['token'][0], 'password': 'Unique-Secret-Password-93!'}
        self.client.force_authenticate(user=None)
        accepted = self.client.post('/api/auth/set-password/', payload, format='json')
        self.assertEqual(accepted.status_code, 200, accepted.data)
        self.assertEqual(self.client.post('/api/auth/set-password/', payload, format='json').status_code, 400)
        login = self.client.post('/api/auth/login/', {'email': user.email, 'password': payload['password']}, format='json')
        self.assertEqual(login.status_code, 200, login.data)

    @patch('accounts.staff_views.send_password_link', side_effect=OSError('Mail unavailable'))
    def test_email_failure_rolls_back_staff_creation_and_assignment(self, _send):
        response = self.create_hod()
        self.assertEqual(response.status_code, 503)
        self.assertFalse(User.objects.filter(email='head@example.test').exists())
        self.department.refresh_from_db()
        self.assertIsNone(self.department.hod)

    def test_invalid_department_and_privileged_role_are_rejected(self):
        bad_department = self.client.post('/api/auth/staff/', {
            'first_name': 'Head', 'last_name': 'Computing', 'email': 'head@example.test',
            'role': 'HOD', 'department_id': 999999,
        }, format='json')
        self.assertEqual(bad_department.status_code, 400)
        privileged = self.client.post('/api/auth/staff/', {
            'first_name': 'Other', 'last_name': 'Principal', 'email': 'other@example.test',
            'role': 'PRINCIPAL',
        }, format='json')
        self.assertEqual(privileged.status_code, 400)

    def test_expired_or_invalid_link_is_rejected(self):
        response = self.create_hod()
        self.assertEqual(response.status_code, 201)
        user = User.objects.get(email='head@example.test')
        payload = {
            'uid': urlsafe_base64_encode(force_bytes(user.pk)),
            'token': default_token_generator.make_token(user),
            'password': 'Unique-Secret-Password-93!',
        }
        self.client.force_authenticate(user=None)
        with override_settings(PASSWORD_RESET_TIMEOUT=-1):
            self.assertEqual(self.client.post('/api/auth/set-password/', payload, format='json').status_code, 400)
        payload['uid'] = urlsafe_base64_encode(b'invalid')
        self.assertEqual(self.client.post('/api/auth/set-password/', payload, format='json').status_code, 400)

    def test_password_reset_email_does_not_change_current_password_until_used(self):
        self.assertEqual(self.create_hod().status_code, 201)
        user = User.objects.get(email='head@example.test')
        user.set_password('Existing-Password-123!')
        user.save(update_fields=['password'])
        response = self.client.post(f'/api/auth/staff/{user.id}/reset-password/')
        self.assertEqual(response.status_code, 200)
        self.assertNotIn('password', response.data)
        user.refresh_from_db()
        self.assertTrue(user.check_password('Existing-Password-123!'))

    def test_password_reset_invalidates_existing_access_and_refreshed_access(self):
        self.assertEqual(self.create_hod().status_code, 201)
        user = User.objects.get(email='head@example.test')
        user.set_password('Existing-Password-123!')
        user.save(update_fields=['password'])
        self.client.force_authenticate(user=None)
        login = self.client.post('/api/auth/login/', {'email': user.email, 'password': 'Existing-Password-123!'}, format='json')
        self.assertEqual(login.status_code, 200, login.data)
        self.client.force_authenticate(user=self.principal)
        self.assertEqual(self.client.post(f'/api/auth/staff/{user.id}/reset-password/').status_code, 200)
        link = next(word for word in mail.outbox[-1].body.split() if word.startswith('https://'))
        params = parse_qs(urlsplit(link).query)
        self.client.force_authenticate(user=None)
        response = self.client.post('/api/auth/set-password/', {
            'uid': params['uid'][0], 'token': params['token'][0], 'password': 'Different-Password-678!',
        }, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
        self.assertEqual(self.client.get('/api/auth/me/').status_code, 401)
        self.client.credentials()
        refreshed = self.client.post('/api/auth/token/refresh/', {'refresh': login.data['refresh']}, format='json')
        self.assertEqual(refreshed.status_code, 200, refreshed.data)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {refreshed.data['access']}")
        self.assertEqual(self.client.get('/api/auth/me/').status_code, 401)

    def test_legacy_forced_change_blocks_staff_features(self):
        self.principal.must_change_password = True
        self.principal.save(update_fields=['must_change_password'])
        self.client.force_authenticate(user=None)
        login = self.client.post('/api/auth/login/', {
            'email': self.principal.email, 'password': 'Valid-Principal-Password-5!',
        }, format='json')
        self.assertEqual(login.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
        self.assertEqual(self.client.get('/api/auth/staff/').status_code, 403)
        change = self.client.post('/api/auth/change-password/', {
            'old_password': 'Valid-Principal-Password-5!',
            'new_password': 'Different-Password-678!',
        }, format='json')
        self.assertEqual(change.status_code, 200, change.data)
        self.assertEqual(self.client.get('/api/auth/staff/').status_code, 401)
        self.client.credentials()
        login = self.client.post('/api/auth/login/', {
            'email': self.principal.email, 'password': 'Different-Password-678!',
        }, format='json')
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
        self.assertEqual(self.client.get('/api/auth/staff/').status_code, 200)
