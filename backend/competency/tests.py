from datetime import date
from tempfile import TemporaryDirectory

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import Department as StaffDepartment, Role, User
from assessment.models import CDACCExamSeries, CDACCUnit, StudentResult
from competency.models import Assessment, CompetencyUnit, Evidence, RubricCriteria, SkillGapFlag
from employment.models import ModuleSchedule, ProgrammeModule, StudentModuleDeclaration, TeachingAssignment
from programmes.models import ClassGroup, Department, Programme, ProgrammeIntake
from students.models import StudentProfile


class CompetencyDepartmentTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.hod_role = Role.objects.create(name='HOD')
        self.trainer_role = Role.objects.create(name='TRAINER')
        self.student_role = Role.objects.create(name='STUDENT')
        self.hod, self.trainer, self.student, self.unit, self.criteria = self.make_department('ENG')
        self.other_hod, self.other_trainer, self.other_student, self.other_unit, self.other_criteria = self.make_department('BUS')
        self.assessment = self.make_assessment(self.trainer, self.student, self.unit)
        self.other_assessment = self.make_assessment(self.other_trainer, self.other_student, self.other_unit)
        self.series = CDACCExamSeries.objects.create(name='2027 exams', year=2027, month_start=1, month_end=2)
        StudentResult.objects.create(student=self.student, unit=self.unit.unit, series=self.series, grade='P', entered_by=self.trainer)
        StudentResult.objects.create(student=self.other_student, unit=self.other_unit.unit, series=self.series, grade='F', entered_by=self.other_trainer)

    def make_department(self, code):
        staff = StaffDepartment.objects.create(name=code, code=code)
        hod = User.objects.create_user(email=f'hod-{code}@example.test', role=self.hod_role, department=staff)
        staff.hod = hod
        staff.save(update_fields=['hod'])
        trainer = User.objects.create_user(email=f'trainer-{code}@example.test', role=self.trainer_role, department=staff)
        academic = Department.objects.create(name=code, code=code, staff_department=staff)
        programme = Programme.objects.create(name=code, code=code, department=academic)
        intake = ProgrammeIntake.objects.create(programme=programme, month='JAN', year=2027, opens_on=date(2026, 1, 1), closes_on=date(2027, 1, 1))
        group = ClassGroup.objects.create(intake=intake, code=f'{code}27')
        cdacc = CDACCUnit.objects.create(programme=programme, unit_code=f'{code}-1', unit_name=f'{code} Unit', unit_level='Level 5')
        unit = CompetencyUnit.objects.create(unit=cdacc)
        criteria = RubricCriteria.objects.create(competency_unit=unit, name='Knowledge', category='KNOWLEDGE', max_score=100)
        module = ProgrammeModule.objects.create(programme=programme, module_number=1, module_name='Module 1', intake_year=2027, intake_month='JAN')
        schedule = ModuleSchedule.objects.create(module=module, class_group=group, class_code=group.code, intake_year=2027, intake_month='JAN', start_date=date(2027, 1, 1), end_date=date(2027, 4, 1), exam_deadline=date(2027, 5, 1))
        schedule.assigned_units.add(cdacc)
        TeachingAssignment.objects.create(schedule=schedule, unit=cdacc, trainer=trainer, assigned_by=hod)
        user = User.objects.create_user(email=f'student-{code}@example.test', role=self.student_role, first_name=code)
        student = StudentProfile.objects.create(user=user, admission_number=code, phone_number='000', programme=programme, class_group=group, status='ACTIVE')
        declaration = StudentModuleDeclaration.objects.create(student=student, schedule=schedule)
        declaration.declared_units.add(cdacc)
        return hod, trainer, student, unit, criteria

    def make_assessment(self, trainer, student, unit):
        return Assessment.objects.create(
            trainer=trainer, student=student, competency_unit=unit, attempt_number=1,
            assessment_date=date(2027, 2, 1), status='SUBMITTED', total_score=75, is_competent=True,
        )

    def test_hod_can_review_department_students_and_both_result_types(self):
        self.client.force_authenticate(self.hod)
        students = self.client.get('/api/competency/department/students/')
        self.assertEqual(students.status_code, 200)
        self.assertEqual([item['id'] for item in students.data['results']], [self.student.id])
        report = self.client.get(f'/api/competency/department/students/{self.student.id}/results/')
        self.assertEqual(report.status_code, 200, report.data)
        self.assertEqual(report.data['student']['name'], 'ENG')
        self.assertEqual(report.data['competency_assessments'][0]['unit_code'], 'ENG-1')
        self.assertEqual(report.data['cdacc_results'][0]['grade'], 'P')
        assessments = self.client.get('/api/competency/assessments/')
        self.assertEqual([a['id'] for a in assessments.data['results']], [self.assessment.id])
        self.assertEqual(assessments.data['results'][0]['student_name'], 'ENG')
        self.assertEqual(assessments.data['results'][0]['unit_name'], 'ENG Unit')
        self.assertEqual(self.client.get(f'/api/competency/assessments/{self.assessment.id}/').status_code, 200)
        self.assertEqual(self.client.get(f'/api/assessment/students/{self.student.id}/results/').status_code, 200)

    def test_hod_and_students_cannot_read_other_department_results(self):
        self.client.force_authenticate(self.hod)
        self.assertEqual(self.client.get(f'/api/competency/department/students/{self.other_student.id}/results/').status_code, 404)
        self.assertEqual(self.client.get(f'/api/competency/assessments/{self.other_assessment.id}/').status_code, 404)
        self.assertEqual(self.client.get(f'/api/assessment/students/{self.other_student.id}/results/').status_code, 404)
        self.assertEqual([item['student'] for item in self.client.get('/api/assessment/results/').data['results']], [self.student.id])
        self.client.force_authenticate(self.student.user)
        self.assertEqual(self.client.get(f'/api/competency/assessments/{self.other_assessment.id}/').status_code, 404)
        self.assertEqual(self.client.get(f'/api/competency/summary/{self.other_student.id}/').status_code, 404)
        self.assertEqual(self.client.get('/api/competency/department/students/').status_code, 403)

    def test_teaching_hod_can_submit_only_enrolled_units_with_valid_rubric(self):
        self.client.force_authenticate(self.hod)
        payload = {'student_id': self.student.id, 'competency_unit_id': self.unit.id, 'attempt_number': 2, 'assessment_date': '2027-03-01', 'scores': [{'criteria_id': self.criteria.id, 'score': 80}]}
        response = self.client.post('/api/competency/assessments/submit/', payload, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(float(response.data['total_score']), 80)
        self.assertEqual(Assessment.objects.get(pk=response.data['assessment_id']).trainer, self.hod)
        self.assertEqual(self.client.post('/api/competency/assessments/submit/', payload, format='json').status_code, 400)
        payload['attempt_number'] = 3
        payload['scores'][0]['score'] = 101
        self.assertEqual(self.client.post('/api/competency/assessments/submit/', payload, format='json').status_code, 400)
        payload['scores'][0]['score'] = 50
        payload['student_id'] = self.other_student.id
        self.assertEqual(self.client.post('/api/competency/assessments/submit/', payload, format='json').status_code, 400)
        self.assertEqual(Assessment.objects.filter(trainer=self.hod).count(), 1)

    def test_trainer_submission_and_detail_require_current_assignment(self):
        self.client.force_authenticate(self.trainer)
        payload = {'student_id': self.student.pk, 'competency_unit_id': self.unit.pk, 'attempt_number': 2, 'assessment_date': '2027-03-01', 'scores': [{'criteria_id': self.criteria.pk, 'score': 80}]}
        self.assertEqual([s['id'] for s in self.client.get('/api/competency/my-students/').data['results']], [self.student.pk])
        self.assertEqual(self.client.get(f'/api/competency/assessments/{self.assessment.pk}/').status_code, 200)
        self.assertEqual(self.client.post('/api/competency/assessments/submit/', payload, format='json').status_code, 201)
        TeachingAssignment.objects.filter(trainer=self.trainer).delete()
        self.assertEqual(self.client.get('/api/competency/my-students/').data['results'], [])
        self.assertEqual(self.client.get(f'/api/competency/assessments/{self.assessment.pk}/').status_code, 404)
        payload['attempt_number'] = 3
        self.assertEqual(self.client.post('/api/competency/assessments/submit/', payload, format='json').status_code, 400)
        self.assertEqual(self.client.get('/api/assessment/results/').status_code, 403)
        self.assertEqual(self.client.get('/api/competency/skill-gaps/').status_code, 403)
        self.assertEqual(self.client.get(f'/api/competency/summary/{self.student.pk}/').status_code, 403)
        self.assertEqual(self.client.get('/api/workshop/sessions/').status_code, 403)
        self.client.force_authenticate(self.hod)
        self.assertEqual(self.client.get(f'/api/competency/assessments/{self.assessment.pk}/').status_code, 200)

    def test_evidence_file_is_authorized_and_revocation_applies(self):
        with TemporaryDirectory(ignore_cleanup_errors=True) as directory, override_settings(MEDIA_ROOT=directory, DEBUG=True):
            evidence = Evidence.objects.create(
                assessment=self.assessment, title='Evidence', evidence_type='DOCUMENT',
                file=SimpleUploadedFile('evidence.txt', b'private evidence'),
            )
            self.client.force_authenticate(self.trainer)
            url = f'/api/competency/evidence/{evidence.pk}/file/'
            response = self.client.get(url)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(b''.join(response.streaming_content), b'private evidence')
            self.assertEqual(self.client.get(evidence.file.url).status_code, 404)
            TeachingAssignment.objects.filter(trainer=self.trainer).delete()
            self.assertEqual(self.client.get(url).status_code, 404)
            self.client.force_authenticate(self.hod)
            self.assertEqual(self.client.get(url).status_code, 200)

    def test_hod_skill_gaps_and_summary_are_scoped(self):
        own = SkillGapFlag.objects.create(student=self.student, severity='HIGH', description='Needs support')
        other = SkillGapFlag.objects.create(student=self.other_student, severity='HIGH', description='Other department')
        self.client.force_authenticate(self.hod)
        gaps = self.client.get('/api/competency/skill-gaps/')
        self.assertEqual([item['id'] for item in gaps.data['results']], [own.id])
        self.assertEqual(self.client.post(f'/api/competency/skill-gaps/{other.id}/resolve/').status_code, 404)
        summary = self.client.get(f'/api/competency/summary/{self.student.id}/')
        self.assertEqual(summary.status_code, 200, summary.data)
        self.assertEqual(summary.data['units'][0]['unit_code'], 'ENG-1')

    def test_hod_without_active_assignment_is_denied(self):
        self.hod.department.hod = None
        self.hod.department.save(update_fields=['hod'])
        self.client.force_authenticate(self.hod)
        self.assertEqual(self.client.get('/api/competency/department/students/').status_code, 403)
        self.assertEqual(self.client.get('/api/competency/assessments/').status_code, 403)

    def test_administrator_can_find_and_open_competency_rubrics(self):
        admin = User.objects.create_superuser(email='admin@example.test', password='Test-Password-123!')
        self.client.force_login(admin)
        listing = self.client.get('/admin/competency/competencyunit/', {'q': 'ENG-1'})
        self.assertEqual(listing.status_code, 200)
        self.assertContains(listing, 'ENG Unit')
        change = self.client.get(f'/admin/competency/competencyunit/{self.unit.id}/change/')
        self.assertEqual(change.status_code, 200)
