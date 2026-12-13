from datetime import timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import CampusEvent, Department, Role, User
from programmes.models import Department as AcademicDepartment, Programme
from students.models import StudentProfile


class CampusEventTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.roles = {name: Role.objects.create(name=name) for name in (
            'PRINCIPAL', 'REGISTRAR', 'HOD', 'TRAINER', 'STUDENT',
        )}
        self.principal = self.user('principal', 'PRINCIPAL')
        self.registrar = self.user('registrar', 'REGISTRAR')
        self.a, self.hod_a, self.student_a = self.department('A')
        self.b, self.hod_b, self.student_b = self.department('B')
        self.client.force_authenticate(self.principal)

    def user(self, name, role, **kwargs):
        return User.objects.create_user(email=f'{name}@example.test', role=self.roles[role], **kwargs)

    def department(self, name):
        department = Department.objects.create(name=name, code=name)
        hod = self.user('hod' + name, 'HOD', department=department)
        department.hod = hod
        department.save()
        academic = AcademicDepartment.objects.create(name=name, code=name, staff_department=department)
        programme = Programme.objects.create(name=name, code=name, department=academic)
        user = self.user('student' + name, 'STUDENT')
        StudentProfile.objects.create(user=user, programme=programme, admission_number=name, phone_number='000')
        return department, hod, user

    def payload(self, **overrides):
        now = timezone.now()
        return {
            'title': 'Campus event', 'description': '', 'venue': 'Hall',
            'starts_at': (now + timedelta(days=1)).isoformat(),
            'ends_at': (now + timedelta(days=2)).isoformat(),
            'latitude': '-1.000000', 'longitude': '36.000000', 'radius_metres': 100,
            'audience_all': True, 'departments': [], **overrides,
        }

    def create(self, **overrides):
        return self.client.post('/api/auth/campus-events/', self.payload(**overrides), format='json')

    def test_student_audiences_and_expiration(self):
        campus = self.create().data['id']
        first = self.create(audience_all=False, departments=[self.a.id]).data['id']
        second = self.create(audience_all=False, departments=[self.b.id]).data['id']
        both = self.create(audience_all=False, departments=[self.a.id, self.b.id]).data['id']
        expired = CampusEvent.objects.create(
            title='Ended', venue='Hall', starts_at=timezone.now() - timedelta(days=2),
            ends_at=timezone.now() - timedelta(days=1), audience_all=True,
        )
        self.client.force_authenticate(self.student_a)
        ids = {event['id'] for event in self.client.get('/api/auth/campus-events/').data}
        self.assertEqual(ids, {campus, first, both})
        self.assertNotIn(expired.id, ids)
        self.client.force_authenticate(self.student_b)
        self.assertEqual({event['id'] for event in self.client.get('/api/auth/campus-events/').data}, {campus, second, both})
        self.assertEqual(self.create().status_code, 403)
        self.student_b.student_profile.status = 'PENDING'
        self.student_b.student_profile.save()
        self.assertEqual(self.client.get('/api/auth/campus-events/').status_code, 403)

    def test_trainers_and_anonymous_cannot_publish_or_view(self):
        self.client.force_authenticate(self.user('trainer', 'TRAINER', department=self.a))
        self.assertEqual(self.client.get('/api/auth/campus-events/').status_code, 403)
        self.assertEqual(self.create().status_code, 403)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get('/api/auth/campus-events/').status_code, 401)

    def test_hod_scope_and_management(self):
        campus = self.create().data['id']
        self.client.force_authenticate(self.hod_a)
        self.assertEqual(self.create().status_code, 400)
        self.assertEqual(self.create(audience_all=False, departments=[self.b.id]).status_code, 400)
        own = self.create(audience_all=False, departments=[self.a.id])
        self.assertEqual(own.status_code, 201)
        event_id = own.data['id']
        self.assertEqual(self.client.put(f'/api/auth/campus-events/{campus}/', self.payload(), format='json').status_code, 404)
        self.assertEqual(self.client.post(f'/api/auth/campus-events/{campus}/cancel/').status_code, 404)
        update = self.payload(audience_all=False, departments=[self.a.id], title='Changed')
        self.assertEqual(self.client.put(f'/api/auth/campus-events/{event_id}/', update, format='json').status_code, 200)
        self.client.force_authenticate(self.hod_b)
        self.assertEqual(self.client.post(f'/api/auth/campus-events/{event_id}/cancel/').status_code, 404)
        self.client.force_authenticate(self.registrar)
        self.assertEqual(self.client.post(f'/api/auth/campus-events/{event_id}/cancel/').status_code, 200)
        self.client.force_authenticate(self.student_a)
        self.assertEqual({event['id'] for event in self.client.get('/api/auth/campus-events/').data}, {campus})
        self.a.hod = None
        self.a.save()
        self.client.force_authenticate(self.hod_a)
        self.assertEqual(self.client.get('/api/auth/campus-events/').status_code, 403)

    def test_validation_and_target_department_deletion_never_broadens_audience(self):
        for invalid in (
            {'audience_all': False, 'departments': []},
            {'audience_all': True, 'departments': [self.a.id]},
            {'audience_all': False, 'departments': [self.a.id, self.a.id]},
            {'latitude': None},
            {'latitude': '91'},
            {'radius_metres': 19},
            {'ends_at': (timezone.now() - timedelta(days=1)).isoformat()},
        ):
            self.assertEqual(self.create(**invalid).status_code, 400, invalid)
        unattached = Department.objects.create(name='Unused', code='UNUSED')
        response = self.create(audience_all=False, departments=[unattached.id])
        self.assertEqual(response.status_code, 201)
        unattached.delete()
        self.client.force_authenticate(self.student_a)
        self.assertEqual(self.client.get('/api/auth/campus-events/').data, [])

    def test_manager_can_retarget_hod_event_without_leaving_hod_control(self):
        self.client.force_authenticate(self.hod_a)
        event_id = self.create(audience_all=False, departments=[self.a.id]).data['id']
        self.client.force_authenticate(self.principal)
        response = self.client.put(f'/api/auth/campus-events/{event_id}/', self.payload(), format='json')
        self.assertEqual(response.status_code, 200)
        self.client.force_authenticate(self.hod_a)
        self.assertEqual(self.client.post(f'/api/auth/campus-events/{event_id}/cancel/').status_code, 404)
