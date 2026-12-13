from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from django.core import mail
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import Department, PrincipalTransfer, Role, User
from programmes.models import ClassGroup, Department as AcademicDepartment, Programme, ProgrammeIntake


@override_settings(
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    DEFAULT_FROM_EMAIL='noreply@example.test',
    FRONTEND_PUBLIC_URL='https://school.example.test',
)
class HODTrainerTests(TestCase):
    def setUp(self):
        self.hod_role = Role.objects.create(name='HOD')
        self.trainer_role = Role.objects.create(name='TRAINER')
        self.principal_role = Role.objects.create(name='PRINCIPAL')
        self.department = Department.objects.create(name='Computing', code='COM')
        self.other_department = Department.objects.create(name='Engineering', code='ENG')
        self.hod = User.objects.create_user(email='hod@example.test', password='Password-12345!', role=self.hod_role, department=self.department)
        self.department.hod = self.hod
        self.department.save()
        self.trainer = User.objects.create_user(email='trainer@example.test', password='Password-12345!', role=self.trainer_role, department=self.department)
        self.other = User.objects.create_user(email='other@example.test', password='Password-12345!', role=self.trainer_role, department=self.other_department)
        self.principal = User.objects.create_user(email='principal@example.test', password='Password-12345!', role=self.principal_role)
        self.client = APIClient()
        self.client.force_authenticate(user=self.hod)

    def invite(self):
        return self.client.post('/api/auth/hod/trainers/', {
            'first_name': 'New', 'last_name': 'Trainer', 'email': 'new@example.test',
            'department_id': self.other_department.id,
        }, format='json')

    def test_invitation_uses_hod_department_and_rollback_on_mail_failure(self):
        with patch('accounts.staff_views.send_password_link', side_effect=OSError('unavailable')):
            self.assertEqual(self.invite().status_code, 503)
        self.assertFalse(User.objects.filter(email='new@example.test').exists())
        self.assertEqual(self.invite().status_code, 201)
        user = User.objects.get(email='new@example.test')
        self.assertEqual(user.department_id, self.department.pk)
        self.assertFalse(user.has_usable_password())
        self.assertEqual(len(mail.outbox), 1)

    def test_scope_and_principal_paths(self):
        self.assertEqual([x['id'] for x in self.client.get('/api/auth/hod/trainers/').data], [self.trainer.pk])
        self.assertEqual(self.client.patch(f'/api/auth/hod/trainers/{self.other.pk}/', {'is_active': False}, format='json').status_code, 404)
        self.assertEqual(self.client.post(f'/api/auth/hod/trainers/{self.other.pk}/reset-password/').status_code, 404)
        self.department.hod = None
        self.department.save()
        self.assertEqual(self.client.get('/api/auth/hod/trainers/').status_code, 403)
        self.client.force_authenticate(user=self.principal)
        self.assertEqual(self.client.post('/api/auth/staff/', {'first_name': 'New', 'last_name': 'Trainer', 'email': 'new@example.test', 'role': 'TRAINER', 'department_id': self.department.pk}, format='json').status_code, 400)
        self.assertEqual(self.client.patch(f'/api/auth/staff/{self.trainer.pk}/', {'is_active': False}, format='json').status_code, 403)
        self.assertEqual(self.client.post(f'/api/auth/staff/{self.trainer.pk}/reset-password/').status_code, 403)
        self.assertEqual(self.client.post(f'/api/auth/departments/{self.department.pk}/remove-trainer/', {'trainer_id': self.hod.pk}, format='json').status_code, 403)
        self.hod.refresh_from_db()
        self.assertEqual(self.hod.department_id, self.department.pk)

    def test_deactivation_revokes_access_refresh_and_old_password_links_after_reactivation(self):
        self.assertEqual(self.client.post(f'/api/auth/hod/trainers/{self.trainer.pk}/reset-password/').status_code, 200)
        url = next(word for word in mail.outbox[-1].body.split() if word.startswith('https://'))
        params = parse_qs(urlsplit(url).query)
        self.client.force_authenticate(user=None)
        login = self.client.post('/api/auth/login/', {'email': self.trainer.email, 'password': 'Password-12345!'}, format='json')
        self.assertEqual(login.status_code, 200, login.data)
        self.client.force_authenticate(user=self.hod)
        self.assertEqual(self.client.patch(f'/api/auth/hod/trainers/{self.trainer.pk}/', {'is_active': False}, format='json').status_code, 200)
        self.assertEqual(self.client.patch(f'/api/auth/hod/trainers/{self.trainer.pk}/', {'is_active': True}, format='json').status_code, 200)
        self.client.force_authenticate(user=None)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
        self.assertEqual(self.client.get('/api/auth/me/').status_code, 401)
        self.client.credentials()
        self.assertEqual(self.client.post('/api/auth/token/refresh/', {'refresh': login.data['refresh']}, format='json').status_code, 401)
        self.assertEqual(self.client.post('/api/auth/set-password/', {'uid': params['uid'][0], 'token': params['token'][0], 'password': 'Different-Password-678!'}, format='json').status_code, 400)
        self.assertEqual(self.client.post('/api/auth/login/', {'email': self.trainer.email, 'password': 'Password-12345!'}, format='json').status_code, 200)

    def test_class_teacher_scoped_active_and_retained_when_deactivated(self):
        academic = AcademicDepartment.objects.create(name='Computing', code='COM', staff_department=self.department)
        programme = Programme.objects.create(name='Computing', code='CS', department=academic)
        intake = ProgrammeIntake.objects.create(programme=programme, month='JAN', year=2027, opens_on='2026-01-01', closes_on='2027-01-01')
        group = ClassGroup.objects.create(intake=intake, code='CS27')
        path = f'/api/programmes/hod/classes/{group.pk}/'
        self.assertEqual(self.client.patch(path, {'class_teacher': self.other.pk}, format='json').status_code, 400)
        self.assertEqual(self.client.patch(path, {'class_teacher': self.hod.pk}, format='json').status_code, 400)
        self.assertEqual(self.client.patch(path, {'class_teacher': self.trainer.pk}, format='json').status_code, 200)
        self.assertEqual(self.client.patch(f'/api/auth/hod/trainers/{self.trainer.pk}/', {'is_active': False}, format='json').status_code, 200)
        group.refresh_from_db()
        self.assertEqual(group.class_teacher_id, self.trainer.pk)
        self.assertFalse(self.client.get(path).data['class_teacher_active'])
        self.assertEqual(self.client.patch(path, {'class_teacher': self.trainer.pk}, format='json').status_code, 400)
        self.assertEqual(self.client.patch(path, {'class_teacher': None}, format='json').status_code, 200)

    def test_existing_trainer_handover_is_rejected(self):
        self.client.force_authenticate(user=self.principal)
        payload = {'email': 'incoming@example.test', 'first_name': 'Incoming', 'last_name': 'Principal', 'previous_role': 'TRAINER'}
        self.assertEqual(self.client.post('/api/auth/principal-transfer/', payload, format='json').status_code, 400)
        payload['previous_role'] = None
        self.assertEqual(self.client.post('/api/auth/principal-transfer/', payload, format='json').status_code, 201)
        token = parse_qs(urlsplit(next(word for word in mail.outbox[-1].body.split() if word.startswith('https://'))).query)['transfer'][0]
        transfer = PrincipalTransfer.objects.get(status='PENDING')
        transfer.previous_role = self.trainer_role
        transfer.previous_department = self.department
        transfer.save()
        self.client.force_authenticate(user=None)
        response = self.client.post('/api/auth/principal-transfer/accept/', {'token': token, 'password': 'Strong-New-Password-123!'}, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertIn('Cancel', str(response.data))
        self.principal.refresh_from_db()
        self.assertEqual(self.principal.role_name, 'PRINCIPAL')
