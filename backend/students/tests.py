from datetime import timedelta
import re

from django.core import mail
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import Department as StaffDepartment, Role, User
from assessment.models import CDACCUnit
from employment.models import ModuleSchedule, ProgrammeModule, StudentModuleDeclaration
from programmes.models import ClassGroup, Department, Programme, ProgrammeIntake
from students.models import StudentProfile


@override_settings(
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    DEFAULT_FROM_EMAIL='noreply@example.test',
)
class StudentApplicationWorkflowTests(TestCase):
    def setUp(self):
        self.department = Department.objects.create(name='Engineering', code='ENG')
        self.programme = Programme.objects.create(department=self.department, name='Electrical Installation', code='EIM')
        today = timezone.localdate()
        self.intake = ProgrammeIntake.objects.create(
            programme=self.programme, month='JAN', year=2027,
            opens_on=today - timedelta(days=1), closes_on=today + timedelta(days=1),
        )
        self.client = APIClient()

    def test_dean_of_students_has_institution_wide_student_list_without_department(self):
        role = Role.objects.create(name='DEAN_OF_STUDENTS')
        department = StaffDepartment.objects.create(name='Student Affairs', code='SA')
        dean = User.objects.create_user(
            email='dean@example.test',
            password='Long-Valid-Password-10!',
            role=role,
        )
        dean.department = department
        dean.save()
        dean.refresh_from_db()
        self.assertIsNone(dean.department)

        profile = self.submit_application()
        profile.status = 'ACTIVE'
        profile.save(update_fields=['status'])
        self.client.force_authenticate(user=dean)
        response = self.client.get('/api/students/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['results'][0]['admission_number'], profile.admission_number)

    def submit_application(self):
        response = self.client.post('/api/students/register/direct/', {
            'first_name': 'Jamie', 'last_name': 'Student', 'admission_number': 'EIM/2027/001',
            'email': 'jamie@example.test', 'password': 'Long-Valid-Password-8!',
            'phone_number': '+254700000000', 'programme': self.programme.id,
            'intake_month': 'JAN', 'intake_year': 2027,
        }, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        return StudentProfile.objects.get(admission_number='EIM/2027/001')

    def registrar(self):
        role = Role.objects.create(name='REGISTRAR')
        return User.objects.create_user(email='registrar@example.test', password='Long-Valid-Password-9!', role=role)

    def test_application_available_without_classes_or_modules(self):
        options = self.client.get('/api/students/registration-options/')
        self.assertEqual(options.data['programmes'][0]['intakes'], [{'month': 'JAN', 'year': 2027}])
        profile = self.submit_application()
        self.assertEqual(profile.status, 'PENDING')
        self.assertFalse(profile.module_declarations.exists())

    def test_principal_dashboard_counts_persisted_active_records(self):
        profile = self.submit_application()
        StaffDepartment.objects.create(name='Computing', code='COM')
        StaffDepartment.objects.create(name='Inactive', code='OLD', is_active=False)
        principal_role = Role.objects.create(name='PRINCIPAL')
        principal = User.objects.create_user(email='principal@example.test', password='Password-12345!', role=principal_role)
        hod_role = Role.objects.create(name='HOD')
        User.objects.create_user(email='hod@example.test', password='Password-12345!', role=hod_role)
        User.objects.create_user(email='inactive-hod@example.test', password='Password-12345!', role=hod_role, is_active=False)
        self.client.force_authenticate(user=principal)
        summary = self.client.get('/api/auth/dashboard/summary/')
        self.assertEqual(summary.status_code, 200)
        self.assertEqual(summary.data['department_count'], 1)
        self.assertEqual(summary.data['hod_count'], 1)
        self.assertEqual(summary.data['student_count'], 0)
        profile.status = 'ACTIVE'
        profile.save(update_fields=['status'])
        self.assertEqual(self.client.get('/api/auth/dashboard/summary/').data['student_count'], 1)

    def test_closed_intakes_are_hidden_and_reject_signup(self):
        self.intake.closes_on = timezone.localdate() - timedelta(days=1)
        self.intake.opens_on = self.intake.closes_on
        self.intake.save()
        self.assertEqual(self.client.get('/api/students/registration-options/').data['programmes'], [])
        response = self.client.post('/api/students/register/direct/', {
            'first_name': 'Jamie', 'last_name': 'Student', 'admission_number': 'EIM/2027/001',
            'email': 'jamie@example.test', 'password': 'Long-Valid-Password-8!',
            'phone_number': '+254700000000', 'programme': self.programme.id,
            'intake_month': 'JAN', 'intake_year': 2027,
        }, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertFalse(StudentProfile.objects.exists())

    def test_login_review_and_approval_without_module_schedule(self):
        profile = self.submit_application()
        student_login = self.client.post('/api/auth/login/', {
            'email': profile.user.email, 'password': 'Long-Valid-Password-8!',
        }, format='json')
        self.assertEqual(student_login.status_code, 200, student_login.data)
        student_token = student_login.data['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {student_token}')
        self.assertEqual(self.client.get('/api/auth/me/').data['student_status'], 'PENDING')
        self.assertEqual(self.client.get('/api/students/application-status/').data['status'], 'PENDING')
        self.assertEqual(self.client.get('/api/students/me/').status_code, 403)

        registrar = self.registrar()
        self.client.credentials()
        login = self.client.post('/api/auth/login/', {
            'email': registrar.email, 'password': 'Long-Valid-Password-9!',
        }, format='json')
        self.assertEqual(login.status_code, 200, login.data)
        code = re.search(r'(\d{6})', mail.outbox[-1].body).group(1)
        verified = self.client.post('/api/auth/login/verify-otp/', {
            'challenge': login.data['challenge'],
            'otp': code,
        }, format='json')
        self.assertEqual(verified.status_code, 200, verified.data)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {verified.data['access']}")
        detail_url = f'/api/students/applications/{profile.id}/'
        self.assertEqual(self.client.get(detail_url).data['available_classes'], [])
        class_group = ClassGroup.objects.create(intake=self.intake, code='EIM27J')
        detail = self.client.get(detail_url)
        self.assertEqual(detail.data['available_classes'], [{'id': class_group.id, 'class_code': 'EIM27J'}])
        approval = self.client.post(f'{detail_url}approve/', {
            'class_id': class_group.id, 'admission_number_confirmation': profile.admission_number,
        }, format='json')
        self.assertEqual(approval.status_code, 200, approval.data)
        self.assertEqual(self.client.get(detail_url).data['assigned_class']['class_code'], 'EIM27J')
        profile.refresh_from_db()
        self.assertEqual(profile.class_group, class_group)
        self.assertFalse(profile.module_declarations.exists())
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {student_token}')
        self.assertEqual(self.client.get('/api/auth/me/').data['student_status'], 'ACTIVE')
        self.assertEqual(self.client.get('/api/students/application-status/').data['class_code'], 'EIM27J')
        student_profile = self.client.get('/api/students/me/')
        self.assertEqual(student_profile.status_code, 200)
        self.assertEqual(student_profile.data['class_code'], 'EIM27J')
        self.assertEqual(student_profile.data['intake_label'], 'JAN 2027')

    def test_registrar_cannot_assign_wrong_or_inactive_class(self):
        profile = self.submit_application()
        other_intake = ProgrammeIntake.objects.create(
            programme=self.programme, month='SEP', year=2027,
            opens_on=self.intake.opens_on, closes_on=self.intake.closes_on,
        )
        other = ClassGroup.objects.create(intake=other_intake, code='EIM27S')
        inactive = ClassGroup.objects.create(intake=self.intake, code='OLD27J', is_active=False)
        self.client.force_authenticate(user=self.registrar())
        for class_id in [other.id, inactive.id, 'invalid']:
            response = self.client.post(f'/api/students/applications/{profile.id}/approve/', {
                'class_id': class_id, 'admission_number_confirmation': profile.admission_number,
            }, format='json')
            self.assertEqual(response.status_code, 400)
        profile.refresh_from_db()
        self.assertEqual(profile.status, 'PENDING')

    def test_legacy_declaration_still_displays_assigned_class(self):
        profile = self.submit_application()
        module = ProgrammeModule.objects.create(
            programme=self.programme, module_number=1, module_name='Foundations',
            intake_month='JAN', intake_year=2027,
        )
        schedule = ModuleSchedule.objects.create(
            module=module, class_code='OLD27J', intake_month='JAN', intake_year=2027,
            start_date=self.intake.opens_on, end_date=self.intake.closes_on,
            exam_deadline=self.intake.closes_on,
        )
        unit = CDACCUnit.objects.create(programme=self.programme, unit_code='EIM-101', unit_name='Safety', unit_level='Level 5')
        declaration = StudentModuleDeclaration.objects.create(student=profile, schedule=schedule)
        declaration.declared_units.add(unit)
        self.client.force_authenticate(user=self.registrar())
        detail = self.client.get(f'/api/students/applications/{profile.id}/')
        self.assertEqual(detail.data['assigned_class']['class_code'], 'OLD27J')
        self.assertTrue(declaration.declared_units.filter(pk=unit.pk).exists())


class HODAdmissionsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.department = StaffDepartment.objects.create(name='Computing', code='COM')
        role = Role.objects.create(name='HOD')
        self.hod = User.objects.create_user(email='hod@example.test', password='Password-12345!', role=role, department=self.department)
        self.department.hod = self.hod
        self.department.save()
        self.client.force_authenticate(user=self.hod)

    def test_hod_can_create_course_intake_and_class(self):
        course = self.client.post('/api/programmes/hod/courses/', {'name': 'Computer Science', 'code': 'CS', 'level': 'Level 6'}, format='json')
        self.assertEqual(course.status_code, 201, course.data)
        self.assertTrue(self.department.programmes.filter(pk=course.data['id']).exists())
        today = timezone.localdate()
        intake = self.client.post('/api/programmes/hod/intakes/', {
            'programme': course.data['id'], 'month': 'SEP', 'year': 2027,
            'opens_on': str(today), 'closes_on': str(today + timedelta(days=30)),
        }, format='json')
        self.assertEqual(intake.status_code, 201, intake.data)
        group = self.client.post('/api/programmes/hod/classes/', {'intake': intake.data['id'], 'code': 'ccsb27s'}, format='json')
        self.assertEqual(group.status_code, 201, group.data)
        self.assertEqual(group.data['code'], 'CCSB27S')
        self.assertEqual(self.client.get('/api/students/registration-options/').data['programmes'][0]['code'], 'CS')
        duplicate = self.client.post('/api/programmes/hod/courses/', {'name': 'Another', 'code': 'cs', 'level': 'Level 6'}, format='json')
        self.assertEqual(duplicate.status_code, 400)
        dates = self.client.patch(f"/api/programmes/hod/intakes/{intake.data['id']}/", {'closes_on': str(today - timedelta(days=1))}, format='json')
        self.assertEqual(dates.status_code, 400)
        closed = self.client.patch(f"/api/programmes/hod/intakes/{intake.data['id']}/", {'is_open': False}, format='json')
        self.assertEqual(closed.status_code, 200, closed.data)
        self.assertEqual(self.client.get('/api/students/registration-options/').data['programmes'], [])
        group_update = self.client.patch(f"/api/programmes/hod/classes/{group.data['id']}/", {'is_active': False}, format='json')
        self.assertEqual(group_update.status_code, 200, group_update.data)

    def test_hod_cannot_use_another_departments_programme_or_intake(self):
        other = Department.objects.create(name='Engineering', code='ENG')
        course = Programme.objects.create(department=other, name='Engineering', code='ENG1')
        self.department.programmes.add(course)
        today = timezone.localdate()
        intake = ProgrammeIntake.objects.create(programme=course, month='SEP', year=2027, opens_on=today, closes_on=today)
        response = self.client.post('/api/programmes/hod/intakes/', {
            'programme': course.id, 'month': 'JAN', 'year': 2027,
            'opens_on': str(today), 'closes_on': str(today),
        }, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertEqual(self.client.post('/api/programmes/hod/classes/', {'intake': intake.id, 'code': 'X'}, format='json').status_code, 400)
        self.assertEqual(self.client.get('/api/programmes/hod/courses/').data, [])
        self.department.hod = None
        self.department.save()
        self.assertEqual(self.client.get('/api/programmes/hod/courses/').status_code, 403)

    def test_principal_can_assign_hod_for_course_management(self):
        principal_role = Role.objects.create(name='PRINCIPAL')
        principal = User.objects.create_user(email='principal@example.test', password='Password-12345!', role=principal_role)
        self.client.force_authenticate(user=principal)
        department_response = self.client.post('/api/auth/departments/', {'name': 'Science', 'code': 'SCI'}, format='json')
        self.assertEqual(department_response.status_code, 201, department_response.data)
        department_id = department_response.data['department']['id']
        new_hod = User.objects.create_user(email='science@example.test', password='Password-12345!', role=self.hod.role)
        assigned = self.client.post(f'/api/auth/departments/{department_id}/assign-hod/', {'hod_id': new_hod.id}, format='json')
        self.assertEqual(assigned.status_code, 200, assigned.data)
        new_hod.refresh_from_db()
        self.client.force_authenticate(user=new_hod)
        course = self.client.post('/api/programmes/hod/courses/', {'name': 'Chemistry', 'code': 'CHM', 'level': 'Level 6'}, format='json')
        self.assertEqual(course.status_code, 201, course.data)

    def test_existing_or_inactive_hod_cannot_be_assigned_to_another_department(self):
        principal_role = Role.objects.create(name='PRINCIPAL')
        principal = User.objects.create_user(email='principal@example.test', password='Password-12345!', role=principal_role)
        self.client.force_authenticate(user=principal)
        response = self.client.post('/api/auth/departments/', {'name': 'Science', 'code': 'SCI', 'hod_id': self.hod.id}, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertFalse(StaffDepartment.objects.filter(code='SCI').exists())
        other = StaffDepartment.objects.create(name='Science', code='SCI')
        response = self.client.post(f'/api/auth/departments/{other.id}/assign-hod/', {'hod_id': self.hod.id}, format='json')
        self.assertEqual(response.status_code, 400)
        self.hod.is_active = False
        self.hod.save(update_fields=['is_active'])
        response = self.client.post(f'/api/auth/departments/{other.id}/assign-hod/', {'hod_id': self.hod.id}, format='json')
        self.assertEqual(response.status_code, 404)


class ClassModuleEnrolmentTests(TestCase):
    def setUp(self):
        staff_department = StaffDepartment.objects.create(name='Computing', code='COM')
        hod_role = Role.objects.create(name='HOD')
        self.hod = User.objects.create_user(email='hod@example.test', password='Password-12345!', role=hod_role, department=staff_department)
        staff_department.hod = self.hod
        staff_department.save()
        department = Department.objects.create(name='Computing', code='COM', staff_department=staff_department)
        self.programme = Programme.objects.create(department=department, name='Computer Science', code='CS')
        today = timezone.localdate()
        intake = ProgrammeIntake.objects.create(programme=self.programme, month='SEP', year=2027, opens_on=today, closes_on=today)
        self.group = ClassGroup.objects.create(intake=intake, code='CS27A')
        self.other_group = ClassGroup.objects.create(intake=intake, code='CS27B')
        self.unit = CDACCUnit.objects.create(programme=self.programme, unit_code='CS1', unit_name='Computing', unit_level='Level 6')
        self.other_unit = CDACCUnit.objects.create(programme=self.programme, unit_code='CS2', unit_name='Networking', unit_level='Level 6')
        self.student_role = Role.objects.create(name='STUDENT')
        self.registrar = User.objects.create_user(email='reg@example.test', password='Password-12345!', role=Role.objects.create(name='REGISTRAR'))
        self.client = APIClient()
        self.client.force_authenticate(user=self.hod)

    def student(self, email, status, group=None):
        user = User.objects.create_user(email=email, password='Password-12345!', role=self.student_role)
        return StudentProfile.objects.create(
            user=user, admission_number=email, phone_number='1234567890', programme=self.programme,
            intake_month='SEP', intake_year=2027, status=status, class_group=group,
        )

    def schedule(self, group, units):
        return self.client.post('/api/programmes/hod/schedules/', {
            'class_group': group.pk, 'module_number': 1, 'module_name': 'Fundamentals',
            'start_date': '2027-09-01', 'end_date': '2027-12-01',
            'exam_deadline': '2027-12-15', 'units': [unit.pk for unit in units],
        }, format='json')

    def test_existing_and_later_students_get_their_own_class_units(self):
        active = self.student('active@example.test', 'ACTIVE', self.group)
        pending = self.student('pending@example.test', 'PENDING')
        other = self.student('other@example.test', 'ACTIVE', self.other_group)
        response = self.schedule(self.group, [self.unit])
        self.assertEqual(response.status_code, 201, response.data)
        response = self.schedule(self.other_group, [self.other_unit])
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(list(active.module_declarations.get().declared_units.all()), [self.unit])
        self.assertEqual(list(other.module_declarations.get().declared_units.all()), [self.other_unit])
        self.assertFalse(pending.module_declarations.exists())
        self.client.force_authenticate(user=self.registrar)
        approval = self.client.post(f'/api/students/applications/{pending.pk}/approve/', {
            'class_id': self.group.pk, 'admission_number_confirmation': pending.admission_number,
        }, format='json')
        self.assertEqual(approval.status_code, 200, approval.data)
        self.assertEqual(list(pending.module_declarations.get().declared_units.all()), [self.unit])

    def test_existing_locked_declaration_is_not_overwritten_on_approval(self):
        pending = self.student('pending@example.test', 'PENDING')
        response = self.schedule(self.group, [self.unit])
        self.assertEqual(response.status_code, 201, response.data)
        declaration = StudentModuleDeclaration.objects.create(student=pending, schedule_id=response.data['id'], is_locked=True)
        declaration.declared_units.add(self.other_unit)
        self.client.force_authenticate(user=self.registrar)
        approval = self.client.post(f'/api/students/applications/{pending.pk}/approve/', {
            'class_id': self.group.pk, 'admission_number_confirmation': pending.admission_number,
        }, format='json')
        self.assertEqual(approval.status_code, 200, approval.data)
        self.assertEqual(list(declaration.declared_units.all()), [self.other_unit])

    def test_rejects_other_department_units_duplicates_and_class_rename(self):
        other_department = Department.objects.create(name='Other', code='OTH')
        other_course = Programme.objects.create(department=other_department, name='Other', code='OTH')
        foreign_unit = CDACCUnit.objects.create(programme=other_course, unit_code='OTHER', unit_name='Other', unit_level='Level 6')
        self.assertEqual(self.schedule(self.group, [foreign_unit]).status_code, 400)
        self.assertEqual(self.schedule(self.group, [self.unit]).status_code, 201)
        self.assertEqual(self.schedule(self.group, [self.unit]).status_code, 400)
        self.assertEqual(self.client.patch(f'/api/programmes/hod/classes/{self.group.pk}/', {'code': 'NEW'}, format='json').status_code, 400)
        self.assertEqual(self.client.post('/api/programmes/hod/units/', {
            'programme': other_course.pk, 'unit_code': 'X', 'unit_name': 'X', 'unit_level': 'Level 6',
        }, format='json').status_code, 400)
