from datetime import date, time, timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import Department as StaffDepartment, Role, User
from assessment.models import CDACCUnit
from attendance.models import AttendanceChange, AttendanceRecord, CheckInWindow, DropoutRiskProfile, InterventionLog, Session, StudentCheckIn
from employment.models import ModuleSchedule, ProgrammeModule, StudentModuleDeclaration, TeachingAssignment
from programmes.models import ClassGroup, Department, Programme, ProgrammeIntake
from students.models import StudentProfile


class DepartmentAttendanceTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.hod_role = Role.objects.create(name='HOD')
        self.trainer_role = Role.objects.create(name='TRAINER')
        self.student_role = Role.objects.create(name='STUDENT')
        self.department, self.hod, self.trainer, self.schedule, self.unit = self.make_department('ENG')
        self.other_department, self.other_hod, self.other_trainer, self.other_schedule, self.other_unit = self.make_department('BUS')
        self.student = self.make_student('one', self.schedule, self.unit)
        self.not_enrolled = self.make_student('two', self.schedule, None)
        self.other_student = self.make_student('other', self.other_schedule, self.other_unit)

    def make_department(self, code):
        department = StaffDepartment.objects.create(name=code, code=code)
        hod = User.objects.create_user(email=f'hod-{code}@example.test', role=self.hod_role, department=department)
        department.hod = hod
        department.save(update_fields=['hod'])
        trainer = User.objects.create_user(email=f'trainer-{code}@example.test', role=self.trainer_role, department=department)
        academic = Department.objects.create(name=code, code=code, staff_department=department)
        programme = Programme.objects.create(name=code, code=code, department=academic)
        intake = ProgrammeIntake.objects.create(programme=programme, month='JAN', year=2027, opens_on=date(2026, 1, 1), closes_on=date(2027, 1, 1))
        group = ClassGroup.objects.create(intake=intake, code=f'{code}27')
        unit = CDACCUnit.objects.create(programme=programme, unit_code=f'{code}-1', unit_name='Unit', unit_level='Level 5')
        module = ProgrammeModule.objects.create(programme=programme, module_number=1, module_name='Module 1', intake_year=2027, intake_month='JAN')
        schedule = ModuleSchedule.objects.create(module=module, class_group=group, class_code=group.code, intake_year=2027, intake_month='JAN', start_date=date(2027, 1, 1), end_date=date(2027, 4, 1), exam_deadline=date(2027, 5, 1))
        schedule.assigned_units.add(unit)
        TeachingAssignment.objects.create(schedule=schedule, unit=unit, trainer=trainer, assigned_by=hod)
        return department, hod, trainer, schedule, unit

    def make_student(self, name, schedule, unit):
        user = User.objects.create_user(email=f'{name}@example.test', role=self.student_role, first_name=name)
        student = StudentProfile.objects.create(user=user, admission_number=name, phone_number='000', programme=schedule.module.programme, class_group=schedule.class_group, status='ACTIVE')
        if unit:
            declaration = StudentModuleDeclaration.objects.create(student=student, schedule=schedule)
            declaration.declared_units.add(unit)
        return student

    def create_session(self, trainer=None, schedule=None, unit=None):
        return Session.objects.create(
            trainer=trainer or self.trainer, schedule=schedule or self.schedule, unit=unit or self.unit,
            date=date(2027, 2, 1), start_time=time(8), end_time=time(10),
        )

    def test_trainer_session_creation_and_enrolled_roster(self):
        self.client.force_authenticate(self.trainer)
        options = self.client.get('/api/attendance/teaching-options/')
        self.assertEqual(options.status_code, 200)
        self.assertEqual([item['id'] for item in options.data], [self.schedule.id])
        payload = {'schedule': self.schedule.id, 'unit': self.unit.id, 'date': '2027-02-01', 'start_time': '08:00', 'end_time': '10:00'}
        response = self.client.post('/api/attendance/sessions/', payload, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        session = Session.objects.get()
        roster = self.client.get(f'/api/attendance/sessions/{session.id}/roster/')
        self.assertEqual(roster.status_code, 200)
        self.assertEqual([item['student_id'] for item in roster.data['roster']], [self.student.id])
        payload.update(schedule=self.other_schedule.id, unit=self.other_unit.id)
        self.assertEqual(self.client.post('/api/attendance/sessions/', payload, format='json').status_code, 400)

    def test_student_can_report_lesson_issue_and_trainer_can_review_it(self):
        session = self.create_session()
        self.client.force_authenticate(self.student.user)
        response = self.client.post('/api/attendance/lesson-issues/', {
            'session': session.id,
            'category': 'LESSON_NOT_HELD',
            'description': 'The trainer did not attend and no lesson took place.',
        }, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        self.client.force_authenticate(self.trainer)
        issues = self.client.get('/api/attendance/lesson-issues/')
        self.assertEqual(issues.status_code, 200)
        self.assertEqual(len(issues.data), 1)
        reviewed = self.client.post(
            f"/api/attendance/lesson-issues/{response.data['id']}/review/",
            {'status': 'INVESTIGATING', 'resolution': 'Checking the attendance record.'},
            format='json',
        )
        self.assertEqual(reviewed.status_code, 200, reviewed.data)

    def test_trainer_can_reschedule_and_notifies_enrolled_student(self):
        session = self.create_session()
        self.client.force_authenticate(self.trainer)
        response = self.client.post(f'/api/attendance/sessions/{session.id}/status/', {
            'action': 'RESCHEDULE',
            'date': '2027-02-03',
            'start_time': '10:00',
            'end_time': '12:00',
            'reason': 'Trainer had an approved department meeting.',
        }, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        session.refresh_from_db()
        self.assertEqual(session.delivery_status, 'MISSED')
        replacement = Session.objects.get(rescheduled_from=session)
        self.assertEqual(replacement.delivery_status, 'RESCHEDULED')
        self.assertTrue(self.student.user.notifications.filter(title='Lesson rescheduled').exists())

    def test_assignment_revocation_removes_session_and_creation_access(self):
        session = self.create_session()
        self.client.force_authenticate(self.trainer)
        self.assertEqual(self.client.get(f'/api/attendance/sessions/{session.pk}/roster/').status_code, 200)
        TeachingAssignment.objects.filter(schedule=self.schedule, trainer=self.trainer).delete()
        self.assertEqual(self.client.get('/api/attendance/teaching-options/').data, [])
        self.assertEqual(self.client.get(f'/api/attendance/sessions/{session.pk}/roster/').status_code, 404)
        payload = {'schedule': self.schedule.pk, 'unit': self.unit.pk, 'date': '2027-02-01', 'start_time': '08:00', 'end_time': '10:00'}
        self.assertEqual(self.client.post('/api/attendance/sessions/', payload, format='json').status_code, 400)
        self.client.force_authenticate(self.hod)
        self.assertEqual(self.client.get(f'/api/attendance/sessions/{session.pk}/roster/').status_code, 200)

    def test_co_trainer_can_create_own_session_but_not_edit_colleagues(self):
        colleague = User.objects.create_user(email='co-trainer@example.test', role=self.trainer_role, department=self.department)
        TeachingAssignment.objects.create(schedule=self.schedule, unit=self.unit, trainer=colleague, assigned_by=self.hod)
        session = self.create_session()
        self.client.force_authenticate(colleague)
        self.assertEqual(self.client.get(f'/api/attendance/sessions/{session.pk}/roster/').status_code, 404)
        payload = {'schedule': self.schedule.pk, 'unit': self.unit.pk, 'date': '2027-02-01', 'start_time': '10:00', 'end_time': '11:00'}
        self.assertEqual(self.client.post('/api/attendance/sessions/', payload, format='json').status_code, 201)

    def test_register_validation_and_live_hod_report(self):
        session = self.create_session()
        self.client.force_authenticate(self.trainer)
        url = '/api/attendance/mark/'
        bad = {'session_id': session.id, 'records': [{'student_id': self.student.id, 'status': 'PRESENT'}, {'student_id': self.not_enrolled.id, 'status': 'ABSENT'}]}
        self.assertEqual(self.client.post(url, bad, format='json').status_code, 400)
        self.assertFalse(AttendanceRecord.objects.exists())
        declaration = StudentModuleDeclaration.objects.create(student=self.not_enrolled, schedule=self.schedule)
        declaration.declared_units.add(self.unit)
        self.assertEqual(self.client.post(url, {'session_id': session.id, 'records': [{'student_id': self.student.id, 'status': 'ABSENT'}]}, format='json').status_code, 400)
        response = self.client.post(url, {'session_id': session.id, 'records': [{'student_id': self.student.id, 'status': 'ABSENT'}, {'student_id': self.not_enrolled.id, 'status': 'PRESENT'}]}, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertFalse(DropoutRiskProfile.objects.exists())
        self.client.force_authenticate(self.hod)
        report = self.client.get('/api/attendance/department/')
        self.assertEqual(report.status_code, 200)
        self.assertEqual(len(report.data), 1)
        self.assertEqual((report.data[0]['absent'], report.data[0]['present']), (1, 1))
        self.assertEqual(report.data[0]['class_code'], self.schedule.class_group.code)
        edit = self.client.post(url, {'session_id': session.id, 'records': [{'student_id': self.student.id, 'status': 'LATE'}, {'student_id': self.not_enrolled.id, 'status': 'PRESENT'}]}, format='json')
        self.assertEqual(edit.status_code, 200, edit.data)
        self.assertEqual(self.client.get('/api/attendance/department/').data[0]['late'], 1)

    def test_hod_cannot_view_or_modify_other_department(self):
        own = self.create_session()
        other = self.create_session(self.other_trainer, self.other_schedule, self.other_unit)
        AttendanceRecord.objects.create(session=own, student=self.student, status='PRESENT', marked_by=self.trainer)
        AttendanceRecord.objects.create(session=other, student=self.other_student, status='ABSENT', marked_by=self.other_trainer)
        self.client.force_authenticate(self.hod)
        self.assertEqual([item['id'] for item in self.client.get('/api/attendance/sessions/').data], [own.id])
        self.assertEqual([item['id'] for item in self.client.get('/api/attendance/department/').data], [own.id])
        self.assertEqual(self.client.get(f'/api/attendance/sessions/{other.id}/roster/').status_code, 404)
        self.assertEqual(self.client.post('/api/attendance/mark/', {'session_id': other.id, 'records': [{'student_id': self.other_student.id, 'status': 'PRESENT'}]}, format='json').status_code, 404)
        self.department.hod = None
        self.department.save(update_fields=['hod'])
        self.assertEqual(self.client.get('/api/attendance/department/').status_code, 403)

    def test_trainer_cannot_mark_another_trainers_session(self):
        trainer = User.objects.create_user(email='colleague@example.test', role=self.trainer_role, department=self.department)
        other = self.create_session(trainer)
        self.client.force_authenticate(self.trainer)
        self.assertEqual(self.client.get(f'/api/attendance/sessions/{other.id}/roster/').status_code, 404)
        self.assertEqual(self.client.post('/api/attendance/mark/', {'session_id': other.id, 'records': [{'student_id': self.student.id, 'status': 'PRESENT'}]}, format='json').status_code, 404)

    def test_legacy_sessions_are_not_automatically_assigned_to_a_class(self):
        legacy = Session.objects.create(trainer=self.trainer, unit=self.unit, date=date(2027, 2, 1), start_time=time(8), end_time=time(10))
        self.client.force_authenticate(self.trainer)
        self.assertEqual(self.client.get(f'/api/attendance/sessions/{legacy.id}/roster/').status_code, 404)
        self.client.force_authenticate(self.hod)
        self.assertEqual(self.client.get('/api/attendance/department/').data, [])

    def test_checkin_requires_review_and_preserves_audit_history(self):
        session = self.create_session()
        window_url = f'/api/attendance/sessions/{session.pk}/check-in-window/'
        self.client.force_authenticate(self.trainer)
        response = self.client.post(window_url, {'minutes': 60}, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response['Cache-Control'], 'no-store')
        code = response.data['code']
        self.assertNotEqual(CheckInWindow.objects.get(session=session).code_hash, code)
        self.client.force_authenticate(self.student.user)
        response = self.client.post('/api/attendance/check-in/', {'code': code}, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertFalse(response.data['already_checked_in'])
        self.assertFalse(AttendanceRecord.objects.filter(session=session).exists())
        self.assertTrue(self.client.post('/api/attendance/check-in/', {'code': code}, format='json').data['already_checked_in'])
        self.assertEqual(StudentCheckIn.objects.filter(session=session).count(), 1)
        self.client.force_authenticate(self.trainer)
        roster = self.client.get(f'/api/attendance/sessions/{session.pk}/roster/').data
        self.assertTrue(roster['checkin_open'])
        self.assertIsNotNone(roster['roster'][0]['checked_in_at'])
        payload = {'session_id': session.pk, 'checkin_revision': roster['checkin_revision'],
                   'records': [{'student_id': self.student.pk, 'status': 'PRESENT'}]}
        self.assertEqual(self.client.post('/api/attendance/mark/', payload, format='json').status_code, 400)
        self.assertEqual(self.client.delete(window_url).status_code, 200)
        self.assertEqual(self.client.post('/api/attendance/mark/', payload, format='json').status_code, 400)
        payload['checkin_revision'] = self.client.get(f'/api/attendance/sessions/{session.pk}/roster/').data['checkin_revision']
        self.assertEqual(self.client.post('/api/attendance/mark/', payload, format='json').status_code, 200)
        payload['records'][0]['status'] = 'LATE'
        self.assertEqual(self.client.post('/api/attendance/mark/', payload, format='json').status_code, 400)
        payload['checkin_revision'] = self.client.get(f'/api/attendance/sessions/{session.pk}/roster/').data['checkin_revision']
        self.assertEqual(self.client.post('/api/attendance/mark/', payload, format='json').status_code, 200)
        changes = list(AttendanceChange.objects.filter(record__session=session).order_by('pk').values_list('previous_status', 'new_status', 'actor_id'))
        self.assertEqual(changes, [('', 'PRESENT', self.trainer.pk), ('PRESENT', 'LATE', self.trainer.pk)])
        self.client.force_authenticate(self.student.user)
        self.assertEqual(self.client.post('/api/attendance/check-in/', {'code': code}, format='json').status_code, 400)

    def test_checkin_scope_expiry_and_window_limits(self):
        session = self.create_session()
        url = f'/api/attendance/sessions/{session.pk}/check-in-window/'
        self.client.force_authenticate(self.other_trainer)
        self.assertEqual(self.client.post(url, {'minutes': 5}, format='json').status_code, 404)
        self.client.force_authenticate(self.trainer)
        for minutes in (0, 61):
            self.assertEqual(self.client.post(url, {'minutes': minutes}, format='json').status_code, 400)
        code = self.client.post(url, {'minutes': 5}, format='json').data['code']
        for student in (self.other_student, self.not_enrolled):
            self.client.force_authenticate(student.user)
            self.assertEqual(self.client.post('/api/attendance/check-in/', {'code': code}, format='json').status_code, 403)
        self.client.force_authenticate(self.trainer)
        next_code = self.client.post(url, {'minutes': 5}, format='json').data['code']
        self.client.force_authenticate(self.student.user)
        self.assertEqual(self.client.post('/api/attendance/check-in/', {'code': code}, format='json').status_code, 400)
        CheckInWindow.objects.filter(session=session).update(expires_at=timezone.now() - timedelta(seconds=1))
        self.assertEqual(self.client.post('/api/attendance/check-in/', {'code': next_code}, format='json').status_code, 400)
        self.assertFalse(StudentCheckIn.objects.exists())

    def test_attendance_summary_is_scoped_to_authorized_records(self):
        own = self.create_session()
        other = self.create_session(self.other_trainer, self.other_schedule, self.other_unit)
        colleague = User.objects.create_user(email='colleague@example.test', role=self.trainer_role, department=self.department)
        colleague_session = self.create_session(colleague)
        AttendanceRecord.objects.create(session=own, student=self.student, status='LATE')
        AttendanceRecord.objects.create(session=colleague_session, student=self.student, status='ABSENT')
        AttendanceRecord.objects.create(session=other, student=self.other_student, status='PRESENT')
        self.client.force_authenticate(self.trainer)
        result = self.client.get(f'/api/attendance/summary/{self.student.pk}/')
        self.assertEqual(result.status_code, 200, result.data)
        self.assertIn('no-store', result['Cache-Control'])
        self.assertEqual((result.data['total_sessions'], result.data['late'], result.data['attendance_rate']), (1, 1, 100))
        self.assertEqual(result.data['unit_breakdown'][self.unit.unit_code]['late'], 1)
        self.assertEqual(self.client.get(f'/api/attendance/summary/{self.other_student.pk}/').status_code, 404)
        self.client.force_authenticate(self.hod)
        self.assertEqual(self.client.get(f'/api/attendance/summary/{self.student.pk}/').data['total_sessions'], 2)
        self.assertEqual(self.client.get(f'/api/attendance/summary/{self.other_student.pk}/').status_code, 404)
        self.client.force_authenticate(self.student.user)
        self.assertEqual(self.client.get(f'/api/attendance/summary/{self.other_student.pk}/').status_code, 404)
        self.assertEqual(self.client.get('/api/attendance/summary/me/').data['total_sessions'], 2)
        self.client.force_authenticate(self.not_enrolled.user)
        empty = self.client.get('/api/attendance/summary/me/')
        self.assertIsNone(empty.data['attendance_rate'])
        self.assertIsNone(empty.data['threshold_met'])
        finance_role = Role.objects.create(name='FINANCE_OFFICER')
        finance = User.objects.create_user(email='finance@example.test', role=finance_role)
        self.client.force_authenticate(finance)
        self.assertEqual(self.client.get(f'/api/attendance/summary/{self.student.pk}/').status_code, 403)
        self.department.hod = None
        self.department.save()
        self.client.force_authenticate(self.hod)
        self.assertEqual(self.client.get(f'/api/attendance/summary/{self.student.pk}/').status_code, 403)

    def test_interventions_are_management_only_and_department_scoped(self):
        principal_role = Role.objects.create(name='PRINCIPAL')
        registrar_role = Role.objects.create(name='REGISTRAR')
        principal = User.objects.create_user(email='principal@example.test', role=principal_role)
        registrar = User.objects.create_user(email='registrar@example.test', role=registrar_role)
        InterventionLog.objects.create(student=self.other_student, action_type='COUNSELLING', performed_by=registrar, notes='private')
        path = '/api/attendance/interventions/'
        payload = {'student': self.student.pk, 'action_type': 'COUNSELLING', 'notes': 'Support', 'performed_by': registrar.pk}
        self.client.force_authenticate(self.trainer)
        self.assertEqual(self.client.get(path).status_code, 403)
        self.assertEqual(self.client.post(path, payload, format='json').status_code, 403)
        self.client.force_authenticate(self.hod)
        response = self.client.get(path)
        self.assertEqual(len(response.data['results']), 0)
        self.assertIn('no-store', response['Cache-Control'])
        denied = dict(payload, student=self.other_student.pk)
        self.assertEqual(self.client.post(path, denied, format='json').status_code, 400)
        created = self.client.post(path, payload, format='json')
        self.assertEqual(created.status_code, 201, created.data)
        log = InterventionLog.objects.get(pk=created.data['id'])
        self.assertEqual(log.performed_by_id, self.hod.pk)
        self.assertEqual(len(self.client.get(path).data['results']), 1)
        for user in (principal, registrar):
            self.client.force_authenticate(user)
            self.assertEqual(len(self.client.get(path).data['results']), 2)
        self.department.hod = None
        self.department.save()
        self.client.force_authenticate(self.hod)
        self.assertEqual(self.client.get(path).status_code, 403)
        self.assertEqual(self.client.post(path, payload, format='json').status_code, 403)
