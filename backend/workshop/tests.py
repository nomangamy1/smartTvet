from datetime import date, time

from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import Department, Role, User
from assessment.models import CDACCUnit
from employment.models import DepartmentTimetable, ModuleSchedule, ProgrammeModule, TeachingAssignment, TimetableLesson
from programmes.models import ClassGroup, Department as AcademicDepartment, Programme, ProgrammeIntake
from .models import Equipment, Workshop, WorkshopLessonLink


class WorkshopManagementTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.roles = {name: Role.objects.create(name=name) for name in ('HOD', 'TRAINER', 'STUDENT', 'PRINCIPAL')}
        self.department = Department.objects.create(name='Mechanical', code='MECH')
        self.hod = User.objects.create_user(email='hod@example.test', role=self.roles['HOD'], department=self.department)
        self.department.hod = self.hod
        self.department.save()
        self.trainer = User.objects.create_user(email='trainer@example.test', role=self.roles['TRAINER'], department=self.department)
        self.unassigned = User.objects.create_user(email='other@example.test', role=self.roles['TRAINER'], department=self.department)
        academic = AcademicDepartment.objects.create(name='Mechanical', code='MECH', staff_department=self.department)
        programme = Programme.objects.create(name='Mechanical', code='MEC', department=academic)
        intake = ProgrammeIntake.objects.create(programme=programme, month='JAN', year=2027, opens_on=date(2026, 1, 1), closes_on=date(2027, 1, 1))
        group = ClassGroup.objects.create(intake=intake, code='M27')
        unit = CDACCUnit.objects.create(programme=programme, unit_code='M1', unit_name='Mechanical', unit_level='Level 5')
        module = ProgrammeModule.objects.create(programme=programme, module_number=1, module_name='Module', intake_year=2027, intake_month='JAN')
        schedule = ModuleSchedule.objects.create(module=module, class_group=group, class_code=group.code, intake_year=2027, intake_month='JAN', start_date=date(2027, 1, 1), end_date=date(2027, 4, 1), exam_deadline=date(2027, 5, 1))
        schedule.assigned_units.add(unit)
        self.assignment = TeachingAssignment.objects.create(schedule=schedule, unit=unit, trainer=self.trainer, assigned_by=self.hod)
        timetable = DepartmentTimetable.objects.create(department=self.department, starts_on=date(2027, 1, 1), ends_on=date(2027, 4, 1), published_by=self.hod)
        self.lesson = TimetableLesson.objects.create(timetable=timetable, class_group=group, unit=unit, trainer=self.trainer, weekday=0, starts_at=time(9), ends_at=time(10), venue='Room 7')
        self.space = Workshop.objects.create(name='Mechanical lab', code='LAB', workshop_type='LAB', department=self.department)
        self.asset = Equipment.objects.create(workshop=self.space, name='Lathe', asset_number='EQ1')
        self.client.force_authenticate(self.hod)

    def test_scoped_trainer_access_requires_link_and_assignment(self):
        self.client.force_authenticate(self.trainer)
        self.assertEqual(self.client.get('/api/workshop/spaces/').data, [])
        self.assertEqual(self.client.post('/api/workshop/faults/', {'equipment': self.asset.pk, 'description': 'Broken'}, format='json').status_code, 404)
        self.client.force_authenticate(self.hod)
        self.assertEqual(self.client.post(f'/api/workshop/timetable-lessons/{self.lesson.pk}/link/', {'workshop': self.space.pk}, format='json').status_code, 200)
        self.client.force_authenticate(self.trainer)
        self.assertEqual(len(self.client.get('/api/workshop/spaces/').data), 1)
        result = self.client.post('/api/workshop/faults/', {'equipment': self.asset.pk, 'description': 'Broken'}, format='json')
        self.assertEqual(result.status_code, 201, result.data)
        self.assertEqual(self.client.post(f'/api/workshop/faults/{result.data["id"]}/resolve/', {'resolution': 'Fixed'}, format='json').status_code, 403)
        self.client.force_authenticate(self.hod)
        self.assertEqual(self.client.post(f'/api/workshop/faults/{result.data["id"]}/resolve/', {'resolution': 'Fixed'}, format='json').status_code, 200)
        self.assertEqual(self.client.delete(f'/api/workshop/timetable-lessons/{self.lesson.pk}/link/').status_code, 204)
        self.client.force_authenticate(self.trainer)
        self.assertEqual(self.client.get('/api/workshop/spaces/').data, [])
        self.client.force_authenticate(self.hod)
        self.assertEqual(self.client.post(f'/api/workshop/timetable-lessons/{self.lesson.pk}/link/', {'workshop': self.space.pk}, format='json').status_code, 200)
        self.assignment.delete()
        self.client.force_authenticate(self.trainer)
        self.assertEqual(self.client.get('/api/workshop/spaces/').data, [])
        self.assertEqual(self.client.get('/api/workshop/assets/').data, [])
        self.client.force_authenticate(self.unassigned)
        self.assertEqual(self.client.get('/api/workshop/spaces/').data, [])

    def test_overlap_requires_confirmed_lesson_and_is_revoked_with_timetable(self):
        other_group = ClassGroup.objects.create(intake=self.lesson.class_group.intake, code='M27B')
        other = TimetableLesson.objects.create(timetable=self.lesson.timetable, class_group=other_group, unit=self.lesson.unit, trainer=self.trainer, weekday=0, starts_at=time(9, 30), ends_at=time(10, 30), venue='Another name')
        WorkshopLessonLink.objects.create(lesson=other, workshop=self.space, linked_by=self.hod)
        url = f'/api/workshop/timetable-lessons/{self.lesson.pk}/link/'
        response = self.client.post(url, {'workshop': self.space.pk}, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data['conflicts'], [other.pk])
        self.assertEqual(self.client.post(url, {'workshop': self.space.pk, 'confirmed_conflicts': [other.pk]}, format='json').status_code, 200)
        self.client.force_authenticate(self.trainer)
        self.assertEqual(len(self.client.get('/api/workshop/spaces/').data), 1)
        self.lesson.timetable.published = False
        self.lesson.timetable.save(update_fields=['published'])
        self.assertEqual(self.client.get('/api/workshop/spaces/').data, [])

    def test_other_roles_and_departments_cannot_manage(self):
        student = User.objects.create_user(email='student@example.test', role=self.roles['STUDENT'])
        self.client.force_authenticate(student)
        self.assertEqual(self.client.get('/api/workshop/spaces/').status_code, 403)
        self.assertEqual(self.client.get('/api/workshop/workshops/').status_code, 403)
        principal = User.objects.create_user(email='principal@example.test', role=self.roles['PRINCIPAL'])
        self.client.force_authenticate(principal)
        self.assertEqual(len(self.client.get('/api/workshop/spaces/').data), 1)
        self.assertEqual(self.client.post('/api/workshop/assets/', {'workshop': self.space.pk, 'name': 'Tool', 'asset_number': 'EQ2'}, format='json').status_code, 403)
        another = Department.objects.create(name='Welding', code='WELD')
        hod = User.objects.create_user(email='otherhod@example.test', role=self.roles['HOD'], department=another)
        another.hod = hod
        another.save()
        self.client.force_authenticate(hod)
        self.assertEqual(self.client.get('/api/workshop/spaces/').data, [])
        self.assertEqual(self.client.post(f'/api/workshop/timetable-lessons/{self.lesson.pk}/link/', {'workshop': self.space.pk}, format='json').status_code, 404)
