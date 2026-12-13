from datetime import time, timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import Department as StaffDepartment, Role, User
from assessment.models import CDACCUnit
from attendance.models import AttendanceRecord, Session
from competency.models import Assessment, CompetencyUnit
from employment.models import ModuleSchedule, ProgrammeModule, StudentModuleDeclaration, TeachingAssignment
from programmes.models import ClassGroup, Department, Programme, ProgrammeIntake
from students.models import StudentProfile


class AnalyticsTests(TestCase):
    def setUp(self):
        self.roles = {name: Role.objects.create(name=name) for name in ('PRINCIPAL', 'HOD', 'TRAINER', 'STUDENT')}
        self.client = APIClient()
        self.principal = User.objects.create_user(email='principal@example.test', role=self.roles['PRINCIPAL'])
        self.first = self.department('A')
        self.second = self.department('B')
        self.colleague = User.objects.create_user(email='colleague@example.test', role=self.roles['TRAINER'], department=self.first['department'])

    def department(self, code):
        department = StaffDepartment.objects.create(name=code, code=code)
        hod = User.objects.create_user(email=f'hod-{code}@example.test', role=self.roles['HOD'], department=department)
        department.hod = hod
        department.save()
        trainer = User.objects.create_user(email=f'trainer-{code}@example.test', role=self.roles['TRAINER'], department=department)
        academic = Department.objects.create(name=code, code=code, staff_department=department)
        programme = Programme.objects.create(name=code, code=code, department=academic)
        today = timezone.localdate()
        intake = ProgrammeIntake.objects.create(programme=programme, month='JAN', year=2027, opens_on=today, closes_on=today)
        group = ClassGroup.objects.create(intake=intake, code=f'{code}27')
        unit = CDACCUnit.objects.create(programme=programme, unit_code=f'{code}1', unit_name='Unit', unit_level='5')
        module = ProgrammeModule.objects.create(programme=programme, module_number=1, module_name='Module', intake_year=2027, intake_month='JAN')
        schedule = ModuleSchedule.objects.create(module=module, class_group=group, class_code=group.code, intake_year=2027, intake_month='JAN', start_date=today, end_date=today, exam_deadline=today)
        schedule.assigned_units.add(unit)
        TeachingAssignment.objects.create(schedule=schedule, unit=unit, trainer=trainer, assigned_by=hod)
        student_user = User.objects.create_user(email=f'student-{code}@example.test', role=self.roles['STUDENT'])
        student = StudentProfile.objects.create(user=student_user, admission_number=code, phone_number='000', programme=programme, class_group=group, status='ACTIVE')
        declaration = StudentModuleDeclaration.objects.create(student=student, schedule=schedule)
        declaration.declared_units.add(unit)
        return dict(department=department, hod=hod, trainer=trainer, schedule=schedule, unit=unit, student=student)

    def record(self, data, status, *, trainer=None, days_ago=0, cancelled=False, linked=True):
        session = Session.objects.create(
            unit=data['unit'], trainer=trainer or data['trainer'], schedule=data['schedule'] if linked else None,
            date=timezone.localdate() - timedelta(days=days_ago), start_time=time(8), end_time=time(9), is_cancelled=cancelled,
        )
        AttendanceRecord.objects.create(session=session, student=data['student'], status=status)

    def test_scoped_counts_and_approved_attempts(self):
        self.record(self.first, 'PRESENT')
        self.record(self.first, 'LATE', trainer=self.colleague)
        self.record(self.first, 'ABSENT', days_ago=29)
        self.record(self.first, 'ABSENT', days_ago=30)
        self.record(self.first, 'ABSENT', cancelled=True)
        self.record(self.first, 'ABSENT', linked=False)
        self.record(self.second, 'EXCUSED')
        AttendanceRecord.objects.create(session=Session.objects.filter(trainer=self.first['trainer'], schedule=self.first['schedule'], is_cancelled=False).order_by('-date').first(), student=self.second['student'], status='ABSENT')
        unit = CompetencyUnit.objects.create(unit=self.first['unit'])
        Assessment.objects.create(student=self.first['student'], competency_unit=unit, trainer=self.first['trainer'], assessment_date=timezone.localdate(), status='APPROVED', is_competent=True)
        Assessment.objects.create(student=self.first['student'], competency_unit=unit, trainer=self.colleague, assessment_date=timezone.localdate(), status='APPROVED', is_competent=False, attempt_number=2)
        Assessment.objects.create(student=self.first['student'], competency_unit=unit, trainer=self.first['trainer'], assessment_date=timezone.localdate(), status='DRAFT', is_competent=False, attempt_number=3)
        other_unit = CompetencyUnit.objects.create(unit=self.second['unit'])
        Assessment.objects.create(student=self.second['student'], competency_unit=other_unit, trainer=self.second['trainer'], assessment_date=timezone.localdate(), status='APPROVED', is_competent=False)

        self.client.force_authenticate(self.principal)
        institution = self.client.get('/api/analytics/summary/').data
        self.assertEqual((institution['active_students'], institution['active_classes']), (2, 2))
        self.assertEqual((institution['attendance']['total'], institution['attendance']['rate']), (5, 40.0))
        self.assertEqual(institution['competency'], {'total': 3, 'competent': 1, 'not_yet_competent': 2})

        self.client.force_authenticate(self.first['hod'])
        department = self.client.get('/api/analytics/summary/').data
        self.assertEqual((department['active_students'], department['active_classes']), (1, 1))
        self.assertEqual((department['attendance']['total'], department['attendance']['rate']), (3, 66.7))
        self.assertEqual(department['competency']['total'], 2)

        self.client.force_authenticate(self.first['trainer'])
        trainer = self.client.get('/api/analytics/summary/').data
        self.assertNotIn('active_students', trainer)
        self.assertEqual((trainer['attendance']['total'], trainer['attendance']['rate']), (2, 50.0))
        self.assertEqual(trainer['competency'], {'total': 1, 'competent': 1, 'not_yet_competent': 0})

    def test_empty_zero_and_permissions(self):
        self.client.force_authenticate(self.first['trainer'])
        response = self.client.get('/api/analytics/summary/')
        self.assertIsNone(response.data['attendance']['rate'])
        self.record(self.first, 'ABSENT')
        self.assertEqual(self.client.get('/api/analytics/summary/').data['attendance']['rate'], 0)
        self.client.force_authenticate(self.first['student'].user)
        self.assertEqual(self.client.get('/api/analytics/summary/').status_code, 403)
        self.client.force_authenticate(self.first['hod'])
        self.first['department'].hod = None
        self.first['department'].save()
        self.assertEqual(self.client.get('/api/analytics/summary/').status_code, 403)
        self.assertEqual(self.client.get('/api/analytics/finance/').status_code, 403)
        self.client.force_authenticate(self.principal)
        for section in ('finance', 'enrolment', 'attendance', 'assessment', 'workshop'):
            self.assertEqual(self.client.get(f'/api/analytics/{section}/').status_code, 503)
        self.assertEqual(self.client.get('/api/attendance/dropout-risk/').status_code, 200)
        self.assertEqual(self.client.get('/api/attendance/dropout-risk/summary/').status_code, 200)
        self.assertEqual(self.client.post(f"/api/attendance/dropout-risk/{self.first['student'].pk}/recalculate/").status_code, 200)
