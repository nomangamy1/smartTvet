from datetime import date

from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import Role, User
from assessment.models import ProgrammeCompletion
from programmes.models import Department, Programme
from students.models import StudentProfile
from .models import Job


class PrincipalRegistryTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.principal = User.objects.create_user(email='principal@example.test', role=Role.objects.create(name='PRINCIPAL'))
        self.deputy = User.objects.create_user(email='deputy@example.test', role=Role.objects.create(name='DEPUTY_PRINCIPAL'))
        self.hod = User.objects.create_user(email='hod@example.test', role=Role.objects.create(name='HOD'))
        department = Department.objects.create(name='Computing', code='COM')
        programme = Programme.objects.create(name='Computing', code='CS', department=department)
        student = User.objects.create_user(email='student@example.test', first_name='Example', role=Role.objects.create(name='STUDENT'))
        profile = StudentProfile.objects.create(user=student, admission_number='A1', phone_number='000', programme=programme)
        self.completion = ProgrammeCompletion.objects.create(student=profile, programme=programme, status='COMPLETE', completion_date=date(2026, 1, 2))

    def test_registry_returns_only_recorded_completions(self):
        self.client.force_authenticate(self.principal)
        response = self.client.get('/api/alumni/principal/completions/')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data['count'], 1)
        self.assertEqual(response.data['results'][0]['student_name'], 'Example')
        self.assertEqual(response.data['results'][0]['admission_number'], 'A1')
        self.assertNotIn('employment_status', response.data['results'][0])
        self.completion.status = 'FAILED'
        self.completion.save()
        self.assertEqual(self.client.get('/api/alumni/principal/completions/').data['count'], 0)
        self.client.force_authenticate(self.deputy)
        self.assertEqual(self.client.get('/api/alumni/principal/completions/').status_code, 200)

    def test_other_roles_cannot_read_or_modify_registry(self):
        self.client.force_authenticate(self.hod)
        self.assertEqual(self.client.get('/api/alumni/principal/completions/').status_code, 403)
        self.client.force_authenticate(self.principal)
        self.assertEqual(self.client.post('/api/alumni/principal/completions/', {}, format='json').status_code, 405)

    def test_completion_creates_profile_and_registrar_can_manage_registry(self):
        registrar_role = Role.objects.create(name='REGISTRAR')
        registrar = User.objects.create_user(email='registrar-alumni@example.test', role=registrar_role)
        self.completion.save()
        profile = getattr(self.completion.student, 'alumni_profile')
        self.assertEqual(profile.student, self.completion.student)
        self.assertEqual(profile.programme_completed, self.completion.programme)
        self.completion.student.refresh_from_db()
        self.assertEqual(self.completion.student.status, 'GRADUATED')
        self.completion.student.user.refresh_from_db()
        self.assertEqual(self.completion.student.user.role_name, 'ALUMNI')

        self.client.force_authenticate(registrar)
        registry = self.client.get('/api/alumni/registrar/')
        self.assertEqual(registry.status_code, 200)
        self.assertEqual(registry.data['count'], 1)
        self.assertEqual(registry.data['results'][0]['admission_number'], 'A1')

    def test_alumni_profile_and_employment_history_are_self_service(self):
        role, _ = Role.objects.get_or_create(name='ALUMNI')
        student_profile = self.completion.student
        student_profile.user.role = role
        student_profile.user.save(update_fields=['role'])
        student_profile.status = 'GRADUATED'
        student_profile.save(update_fields=['status'])
        from .models import AlumniProfile
        profile, _ = AlumniProfile.objects.get_or_create(
            student=student_profile,
            defaults={
                'programme_completed': student_profile.programme,
                'graduation_date': date(2026, 1, 2),
                'graduation_year': 2026,
            },
        )
        self.client.force_authenticate(student_profile.user)
        get_profile = self.client.get('/api/alumni/profile/')
        self.assertEqual(get_profile.status_code, 200)
        updated = self.client.patch('/api/alumni/profile/', {
            'current_role': 'Technician',
            'current_company': 'Example Ltd',
            'industry_sector': 'ICT',
        }, format='json')
        self.assertEqual(updated.status_code, 200)
        employment = self.client.post('/api/alumni/employment/', {
            'company': 'Example Ltd',
            'position': 'Technician',
            'start_date': '2026-02-01',
            'is_current': True,
        }, format='json')
        self.assertEqual(employment.status_code, 201)
        history = self.client.get('/api/alumni/employment/')
        self.assertEqual(history.status_code, 200)
        self.assertEqual(history.data[0]['company'], 'Example Ltd')

    def test_jobs_are_readable_by_trainer_and_savable_by_student(self):
        job = Job.objects.create(
            title='ICT Technician',
            company='Example Ltd',
            location='Eldoret',
            description='Maintain computer systems.',
            required_module='Computer Science',
        )
        trainer = User.objects.create_user(
            email='trainer-jobs@example.test',
            role=Role.objects.create(name='TRAINER'),
        )
        self.client.force_authenticate(trainer)
        listed = self.client.get('/api/alumni/jobs/')
        self.assertEqual(listed.status_code, 200)
        self.assertEqual(listed.data[0]['title'], 'ICT Technician')
        self.assertEqual(
            self.client.post(f'/api/alumni/jobs/{job.id}/apply/', {}, format='json').status_code,
            403,
        )

        student = self.completion.student
        self.client.force_authenticate(student.user)
        saved = self.client.post(f'/api/alumni/jobs/{job.id}/apply/', {}, format='json')
        self.assertEqual(saved.status_code, 201, saved.data)
