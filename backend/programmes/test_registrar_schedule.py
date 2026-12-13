from datetime import timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import Department as StaffDepartment, Role, User
from programmes.models import ClassGroup, Department, Programme, ProgrammeIntake
from students.models import StudentProfile


class RegistrarIntakeScheduleTests(TestCase):
    def setUp(self):
        staff_department = StaffDepartment.objects.create(name='Computing', code='CINF')
        academic_department = Department.objects.create(
            name='Computing', code='CINF', staff_department=staff_department
        )
        programme = Programme.objects.create(
            department=academic_department, name='Computer Science', code='CS6', level='Level 6'
        )
        today = timezone.localdate()
        self.intake = ProgrammeIntake.objects.create(
            programme=programme, month='SEP', year=2027,
            opens_on=today - timedelta(days=1),
            closes_on=today + timedelta(days=30),
        )
        self.class_group = ClassGroup.objects.create(intake=self.intake, code='CS27A')
        student_role = Role.objects.create(name='STUDENT')
        student_user = User.objects.create_user(
            email='student@example.test',
            password='Password-12345!',
            role=student_role,
        )
        StudentProfile.objects.create(
            user=student_user,
            admission_number='CS27/001',
            phone_number='0700000000',
            programme=programme,
            intake_month='SEP',
            intake_year=2027,
            class_group=self.class_group,
            status='ACTIVE',
        )
        self.registrar = User.objects.create_user(
            email='registrar@example.test',
            password='Password-12345!',
            role=Role.objects.create(name='REGISTRAR'),
        )
        self.hod = User.objects.create_user(
            email='hod@example.test',
            password='Password-12345!',
            role=Role.objects.create(name='HOD'),
            department=staff_department,
        )
        self.client = APIClient()

    def test_registrar_can_read_intake_schedule_and_class_counts(self):
        self.client.force_authenticate(self.registrar)
        response = self.client.get('/api/programmes/registrar/intake-schedule/')
        self.assertEqual(response.status_code, 200)
        intake = response.data['intakes'][0]
        self.assertEqual(intake['programme_code'], 'CS6')
        self.assertEqual(intake['month'], 'SEP')
        self.assertEqual(intake['year'], 2027)
        self.assertEqual(intake['classes'][0]['code'], 'CS27A')
        self.assertEqual(intake['classes'][0]['student_count'], 1)

    def test_hod_cannot_read_registrar_schedule_endpoint(self):
        self.client.force_authenticate(self.hod)
        response = self.client.get('/api/programmes/registrar/intake-schedule/')
        self.assertEqual(response.status_code, 403)
