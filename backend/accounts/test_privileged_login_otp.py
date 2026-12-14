import re

from django.core import mail
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import PrivilegedLoginOTP, Role, User


@override_settings(
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    DEFAULT_FROM_EMAIL='noreply@example.test',
)
class PrivilegedLoginOTPTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        hod_role = Role.objects.create(name='HOD')
        trainer_role = Role.objects.create(name='TRAINER')
        registrar_role = Role.objects.create(name='REGISTRAR')
        self.hod = User.objects.create_user(
            email='hod@example.test',
            password='Long-Valid-Password-123!',
            role=hod_role,
        )
        self.trainer = User.objects.create_user(
            email='trainer@example.test',
            password='Long-Valid-Password-123!',
            role=trainer_role,
        )
        self.registrar = User.objects.create_user(
            email='registrar@example.test',
            password='Long-Valid-Password-123!',
            role=registrar_role,
        )

    def test_hod_password_login_requires_one_time_code(self):
        response = self.client.post('/api/auth/login/', {
            'email': self.hod.email,
            'password': 'Long-Valid-Password-123!',
        }, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertTrue(response.data['otp_required'])
        self.assertEqual(len(mail.outbox), 1)
        code = re.search(r'(\d{6})', mail.outbox[0].body).group(1)

        verified = self.client.post('/api/auth/login/verify-otp/', {
            'challenge': response.data['challenge'],
            'otp': code,
        }, format='json')
        self.assertEqual(verified.status_code, 200, verified.data)
        self.assertIn('access', verified.data)
        self.assertIn('refresh', verified.data)
        self.assertTrue(PrivilegedLoginOTP.objects.get().consumed_at is not None)

    @override_settings(DEMO_MODE=True)
    def test_demo_principal_password_login_remains_direct(self):
        principal_role = Role.objects.create(name='PRINCIPAL')
        principal = User.objects.create_user(
            email='demo-principal@example.test',
            password='Long-Valid-Password-123!',
            role=principal_role,
        )
        response = self.client.post('/api/auth/login/', {
            'email': principal.email,
            'password': 'Long-Valid-Password-123!',
        }, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertIn('access', response.data)
        self.assertFalse(PrivilegedLoginOTP.objects.exists())

    def test_trainer_password_login_remains_direct(self):
        response = self.client.post('/api/auth/login/', {
            'email': self.trainer.email,
            'password': 'Long-Valid-Password-123!',
        }, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertIn('access', response.data)
        self.assertFalse(PrivilegedLoginOTP.objects.exists())

    def test_registrar_password_login_requires_one_time_code(self):
        response = self.client.post('/api/auth/login/', {
            'email': self.registrar.email,
            'password': 'Long-Valid-Password-123!',
        }, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertTrue(response.data['otp_required'])
        self.assertEqual(len(mail.outbox), 1)

    def test_invalid_otp_is_attempt_limited(self):
        response = self.client.post('/api/auth/login/', {
            'email': self.hod.email,
            'password': 'Long-Valid-Password-123!',
        }, format='json')
        challenge = response.data['challenge']
        for _ in range(5):
            rejected = self.client.post('/api/auth/login/verify-otp/', {
                'challenge': challenge,
                'otp': '000000',
            }, format='json')
        self.assertIn(rejected.status_code, (400, 429))
