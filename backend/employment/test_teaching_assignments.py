from datetime import date

from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import Department as StaffDepartment, Role, User
from assessment.models import CDACCUnit
from employment.models import ModuleSchedule, ProgrammeModule, TeachingAssignment
from employment.teaching_access import trainer_assignments
from programmes.models import ClassGroup, Department, Programme, ProgrammeIntake


class TeachingAssignmentTests(TestCase):
    def setUp(self):
        self.hod_role = Role.objects.create(name='HOD')
        self.trainer_role = Role.objects.create(name='TRAINER')
        self.department = StaffDepartment.objects.create(name='Engineering', code='ENG')
        self.other_department = StaffDepartment.objects.create(name='Business', code='BUS')
        self.hod = User.objects.create_user(email='hod@example.test', role=self.hod_role, department=self.department)
        self.department.hod = self.hod
        self.department.save()
        self.trainer = User.objects.create_user(email='trainer@example.test', role=self.trainer_role, department=self.department)
        self.cotrainer = User.objects.create_user(email='cotrainer@example.test', role=self.trainer_role, department=self.department)
        self.outsider = User.objects.create_user(email='outsider@example.test', role=self.trainer_role, department=self.other_department)
        academic = Department.objects.create(name='Engineering', code='ENG', staff_department=self.department)
        programme = Programme.objects.create(name='Engineering', code='ENG', department=academic)
        intake = ProgrammeIntake.objects.create(programme=programme, month='JAN', year=2027, opens_on=date(2026, 1, 1), closes_on=date(2027, 1, 1))
        group = ClassGroup.objects.create(intake=intake, code='ENG27')
        self.unit = CDACCUnit.objects.create(programme=programme, unit_code='ENG-1', unit_name='Unit', unit_level='Level 5')
        self.unscheduled = CDACCUnit.objects.create(programme=programme, unit_code='ENG-2', unit_name='Other', unit_level='Level 5')
        module = ProgrammeModule.objects.create(programme=programme, module_number=1, module_name='Module', intake_year=2027, intake_month='JAN')
        self.schedule = ModuleSchedule.objects.create(module=module, class_group=group, class_code=group.code, intake_year=2027, intake_month='JAN', start_date=date(2027, 1, 1), end_date=date(2027, 4, 1), exam_deadline=date(2027, 5, 1))
        self.schedule.assigned_units.add(self.unit)
        self.client = APIClient()
        self.client.force_authenticate(self.hod)
        self.url = '/api/programmes/hod/teaching-assignments/'

    def assign(self, trainer=None, unit=None):
        return self.client.post(self.url, {
            'schedule': self.schedule.pk, 'unit': (unit or self.unit).pk,
            'trainer': (trainer or self.trainer).pk,
        }, format='json')

    def test_hod_can_assign_multiple_trainers_and_remove_one(self):
        self.assertEqual(self.assign().status_code, 201)
        second = self.assign(self.cotrainer)
        self.assertEqual(second.status_code, 201, second.data)
        self.assertEqual(self.assign().status_code, 400)
        self.assertEqual(self.client.delete(f'{self.url}{second.data["id"]}/').status_code, 204)
        self.assertEqual(TeachingAssignment.objects.count(), 1)
        self.client.force_authenticate(self.trainer)
        own = self.client.get('/api/programmes/my-teaching-assignments/')
        self.assertEqual(own.status_code, 200)
        self.assertEqual([item['unit'] for item in own.data], [self.unit.pk])

    def test_rejects_outside_inactive_and_unscheduled_assignments(self):
        self.assertEqual(self.assign(self.outsider).status_code, 400)
        self.assertEqual(self.assign(unit=self.unscheduled).status_code, 400)
        self.trainer.is_active = False
        self.trainer.save(update_fields=['is_active'])
        self.assertEqual(self.assign().status_code, 400)
        self.client.force_authenticate(self.outsider)
        self.assertEqual(self.client.get(self.url).status_code, 403)

    def test_access_expires_if_class_unit_or_trainer_is_deactivated(self):
        self.assertEqual(self.assign().status_code, 201)
        self.assertTrue(trainer_assignments(self.trainer).exists())
        self.schedule.assigned_units.remove(self.unit)
        self.assertFalse(trainer_assignments(self.trainer).exists())
        self.schedule.assigned_units.add(self.unit)
        self.schedule.class_group.is_active = False
        self.schedule.class_group.save(update_fields=['is_active'])
        self.assertFalse(trainer_assignments(self.trainer).exists())
        self.schedule.class_group.is_active = True
        self.schedule.class_group.save(update_fields=['is_active'])
        self.trainer.is_active = False
        self.trainer.save(update_fields=['is_active'])
        self.assertFalse(trainer_assignments(self.trainer).exists())
