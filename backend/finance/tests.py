from datetime import date

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import Role, User
from finance.models import FeeSnapshot
from programmes.models import Department, Programme, ProgrammeIntake
from students.models import StudentProfile


class FeeSnapshotTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.registrar = User.objects.create_user(email='registrar@example.test', role=Role.objects.create(name='REGISTRAR'))
        self.role = Role.objects.create(name='STUDENT')
        self.department = Department.objects.create(name='Computing', code='COM')
        self.programme = Programme.objects.create(department=self.department, name='Computing', code='CS')
        self.intake = ProgrammeIntake.objects.create(
            programme=self.programme, month='JAN', year=2026,
            opens_on=date(2025, 1, 1), closes_on=date(2026, 1, 1),
        )
        self.first = self.student('A1')
        self.second = self.student('A2')
        self.client.force_authenticate(self.registrar)

    def student(self, admission):
        user = User.objects.create_user(email=f'{admission}@example.test', role=self.role)
        return StudentProfile.objects.create(
            user=user, admission_number=admission, phone_number='000', programme=self.programme,
            intake_month='JAN', intake_year=2026,
        )

    def upload(self, content, as_of='2026-01-10'):
        return self.client.post('/api/finance/snapshots/', {
            'intake': self.intake.pk, 'as_of': as_of,
            'file': SimpleUploadedFile('balances.csv', content.encode(), content_type='text/csv'),
        }, format='multipart')

    def ledger(self, student):
        self.client.force_authenticate(student.user)
        response = self.client.get('/api/finance/my-ledger/')
        self.client.force_authenticate(self.registrar)
        return response

    def test_complete_replacement_and_student_privacy(self):
        response = self.upload('admission_number,balance\nA1,100.00\nA2,-50.25\n')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(self.ledger(self.first).data['balance'], '100.00')
        self.assertEqual(self.ledger(self.second).data['balance'], '-50.25')
        response = self.upload('admission_number,balance\nA1,25.00\n', as_of='2026-01-11')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(self.ledger(self.first).data['balance'], '25.00')
        self.assertIsNone(self.ledger(self.second).data['balance'])
        self.assertEqual(self.ledger(self.second).data['as_of'], '2026-01-11')
        self.assertEqual(FeeSnapshot.objects.count(), 2)

    def test_invalid_upload_is_atomic_and_does_not_replace(self):
        self.assertEqual(self.upload('admission_number,balance\nA1,100\n').status_code, 201)
        for content in (
            'admission_number,balance\nA1,1\nA1,2\n',
            'admission_number,balance\nA1,1\nunknown,2\n',
            'admission_number,balance\nA1,NaN\n',
            'admission_number,balance\nA1,1.234\n',
            'admission_number,balance\n',
            'admission,balance\nA1,1\n',
        ):
            self.assertEqual(self.upload(content, '2026-01-11').status_code, 400, content)
        self.assertEqual(self.upload('admission_number,balance\nA1,1\n', '2026-01-01').status_code, 400)
        self.assertEqual(FeeSnapshot.objects.count(), 1)
        self.assertEqual(self.ledger(self.first).data['balance'], '100.00')

    def test_restrict_uploads_and_exclude_wrong_cohort(self):
        self.second.intake_year = 2025
        self.second.save(update_fields=['intake_year'])
        self.assertEqual(self.upload('admission_number,balance\nA2,1\n').status_code, 400)
        self.client.force_authenticate(self.first.user)
        self.assertEqual(self.client.get('/api/finance/snapshot-options/').status_code, 403)
        self.assertEqual(self.upload('admission_number,balance\nA1,1\n').status_code, 403)
        self.client.force_authenticate(self.registrar)
        self.assertEqual(self.client.get('/api/finance/my-ledger/').status_code, 403)
        self.assertEqual(self.client.get('/api/finance/snapshot-options/').data[0]['id'], self.intake.id)
