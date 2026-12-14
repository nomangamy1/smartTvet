from datetime import date, timedelta
from io import BytesIO
from tempfile import TemporaryDirectory

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.utils import timezone
from PIL import Image
from rest_framework.test import APIClient

from accounts.models import Department as StaffDepartment, Role, User
from assessment.models import CDACCUnit
from employment.models import ModuleSchedule, ProgrammeModule, StudentModuleDeclaration, TeachingAssignment
from knowledge.models import StudentContribution
from programmes.models import ClassGroup, Department, Programme, ProgrammeIntake
from resources.models import (
    LearningResource, LearningSubmission, PerformanceCriterion, PortfolioEntry, PortfolioFile, ResourceComment, UnitCompletionEvent,
)
from students.models import StudentProfile


class TeachingResourceAccessTests(TestCase):
    def setUp(self):
        self.media = TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(self.media.cleanup)
        settings = override_settings(MEDIA_ROOT=self.media.name, DEBUG=True)
        settings.enable()
        self.addCleanup(settings.disable)
        self.client = APIClient()
        self.roles = {name: Role.objects.create(name=name) for name in ('HOD', 'TRAINER', 'STUDENT')}
        self.staff = StaffDepartment.objects.create(name='Engineering', code='ENG')
        self.hod = User.objects.create_user(email='hod@example.test', role=self.roles['HOD'], department=self.staff)
        self.staff.hod = self.hod
        self.staff.save(update_fields=['hod'])
        self.trainer = User.objects.create_user(email='trainer@example.test', role=self.roles['TRAINER'], department=self.staff)
        academic = Department.objects.create(name='Engineering', code='ENG', staff_department=self.staff)
        programme = Programme.objects.create(name='Engineering', code='ENG', department=academic)
        intake = ProgrammeIntake.objects.create(programme=programme, month='JAN', year=2027, opens_on=date(2026, 1, 1), closes_on=date(2027, 1, 1))
        self.group = ClassGroup.objects.create(intake=intake, code='ENG-A')
        self.other_group = ClassGroup.objects.create(intake=intake, code='ENG-B')
        self.unit = CDACCUnit.objects.create(programme=programme, unit_code='ENG-1', unit_name='Unit', unit_level='Level 5')
        module = ProgrammeModule.objects.create(programme=programme, module_number=1, module_name='Module', intake_year=2027, intake_month='JAN')
        self.schedules = []
        for group in (self.group, self.other_group):
            schedule = ModuleSchedule.objects.create(module=module, class_group=group, class_code=group.code, intake_year=2027, intake_month='JAN', start_date=date(2027, 1, 1), end_date=date(2027, 4, 1), exam_deadline=date(2027, 5, 1))
            schedule.assigned_units.add(self.unit)
            self.schedules.append(schedule)
        TeachingAssignment.objects.create(schedule=self.schedules[0], unit=self.unit, trainer=self.trainer, assigned_by=self.hod)
        self.student = self.make_student('one', self.schedules[0])
        self.peer = self.make_student('peer', self.schedules[0])
        self.other_student = self.make_student('other', self.schedules[1])
        self.unenrolled = self.make_student('unenrolled', self.schedules[0], enrolled=False)
        other_staff = StaffDepartment.objects.create(name='Business', code='BUS')
        self.other_trainer = User.objects.create_user(email='other-trainer@example.test', role=self.roles['TRAINER'], department=other_staff)

    def make_student(self, name, schedule, enrolled=True):
        user = User.objects.create_user(email=f'{name}@example.test', role=self.roles['STUDENT'])
        student = StudentProfile.objects.create(user=user, admission_number=name, phone_number='000', programme=self.unit.programme, class_group=schedule.class_group)
        if enrolled:
            declaration = StudentModuleDeclaration.objects.create(student=student, schedule=schedule)
            declaration.declared_units.add(self.unit)
        return student

    def test_staff_upload_and_cross_class_file_access(self):
        self.client.force_authenticate(self.trainer)
        response = self.client.post('/api/resources/', {
            'unit_id': self.unit.id, 'title': 'Notes', 'resource_type': 'PDF',
            'class_ids': [str(self.group.id)], 'file': SimpleUploadedFile('notes.pdf', b'private notes'),
        }, format='multipart')
        self.assertEqual(response.status_code, 201, response.data)
        resource = LearningResource.objects.get(pk=response.data['id'])
        self.client.force_authenticate(self.student.user)
        self.assertEqual(len(self.client.get(f'/api/resources/unit/{self.unit.id}/').data), 1)
        response = self.client.get(f'/api/resources/{resource.pk}/file/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response['Cache-Control'], 'private, no-store')
        self.assertEqual(b''.join(response.streaming_content), b'private notes')
        self.assertEqual(self.client.get(resource.file.url).status_code, 404)
        self.client.force_authenticate(self.other_student.user)
        for url in (f'/api/resources/{resource.pk}/', f'/api/resources/{resource.pk}/file/', f'/api/resources/{resource.pk}/comments/'):
            self.assertEqual(self.client.get(url).status_code, 404)
        self.assertEqual(self.client.post(f'/api/resources/{resource.pk}/comments/', {'text': 'test'}).status_code, 404)
        self.client.force_authenticate(self.unenrolled.user)
        self.assertEqual(self.client.get(f'/api/resources/{resource.pk}/').status_code, 404)
        self.client.force_authenticate(self.other_trainer)
        self.assertEqual(self.client.get(f'/api/resources/{resource.pk}/').status_code, 404)
        self.assertEqual(self.client.delete(f'/api/resources/{resource.pk}/').status_code, 404)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(f'/api/resources/{resource.pk}/file/').status_code, 401)

    def test_staff_target_validation_and_legacy_review(self):
        legacy = LearningResource.objects.create(unit=self.unit, title='Old', resource_type='LINK', uploaded_by=self.trainer)
        self.client.force_authenticate(self.student.user)
        self.assertEqual(self.client.get(f'/api/resources/{legacy.pk}/').status_code, 404)
        self.client.force_authenticate(self.trainer)
        self.assertEqual(self.client.get(f'/api/resources/{legacy.pk}/').status_code, 404)
        self.assertEqual(self.client.post('/api/resources/', {'unit_id': self.unit.pk, 'title': 'Missing classes'}, format='json').status_code, 400)
        unscheduled = ClassGroup.objects.create(intake=self.group.intake, code='ENG-C')
        self.assertEqual(self.client.post('/api/resources/', {'unit_id': self.unit.pk, 'title': 'Wrong class', 'class_ids': [unscheduled.pk]}, format='json').status_code, 400)
        self.client.force_authenticate(self.hod)
        self.assertEqual(self.client.patch(f'/api/resources/{legacy.pk}/', {'class_ids': [999999]}, format='json').status_code, 400)
        self.assertEqual(self.client.patch(f'/api/resources/{legacy.pk}/', {'class_ids': [self.group.id, self.other_group.id]}, format='json').status_code, 200)
        self.client.force_authenticate(self.other_student.user)
        self.assertEqual(self.client.get(f'/api/resources/{legacy.pk}/').status_code, 200)
        self.client.force_authenticate(self.hod)
        self.staff.hod = None
        self.staff.save(update_fields=['hod'])
        self.assertEqual(self.client.get('/api/resources/teaching-options/').status_code, 403)

    def test_contribution_interactions_and_legacy_assignment(self):
        self.client.force_authenticate(self.student.user)
        response = self.client.post('/api/knowledge/', {
            'unit_id': self.unit.id, 'title': 'Question', 'contribution_type': 'QUESTION',
            'answer': 'Answer', 'file': SimpleUploadedFile('answer.txt', b'private answer'),
        }, format='multipart')
        self.assertEqual(response.status_code, 201, response.data)
        contribution = StudentContribution.objects.get(pk=response.data['id'])
        self.assertEqual(list(contribution.classes.all()), [self.group])
        self.client.force_authenticate(self.other_trainer)
        self.assertEqual(self.client.post(f'/api/knowledge/{contribution.pk}/moderate/', {'action': 'approve'}).status_code, 404)
        self.client.force_authenticate(self.trainer)
        self.assertEqual(self.client.post(f'/api/knowledge/{contribution.pk}/moderate/', {'action': 'approve'}).status_code, 200)
        self.client.force_authenticate(self.peer.user)
        self.assertEqual(self.client.post(f'/api/knowledge/{contribution.pk}/reveal-answer/').data['answer'], 'Answer')
        self.assertEqual(self.client.post(f'/api/knowledge/{contribution.pk}/vote/').status_code, 200)
        response = self.client.get(f'/api/knowledge/{contribution.pk}/file/')
        self.assertEqual(b''.join(response.streaming_content), b'private answer')
        self.assertEqual(self.client.get(contribution.file.url).status_code, 404)
        self.client.force_authenticate(self.other_student.user)
        for suffix in ('', 'file/', 'comments/'):
            self.assertEqual(self.client.get(f'/api/knowledge/{contribution.pk}/{suffix}').status_code, 404)
        for suffix in ('vote/', 'reveal-answer/', 'comments/'):
            self.assertEqual(self.client.post(f'/api/knowledge/{contribution.pk}/{suffix}', {'text': 'test'}).status_code, 404)
        legacy = StudentContribution.objects.create(unit=self.unit, author=self.student.user, title='Old', contribution_type='NOTE', status='APPROVED')
        self.client.force_authenticate(self.student.user)
        self.assertEqual(self.client.get(f'/api/knowledge/{legacy.pk}/').status_code, 404)
        self.client.force_authenticate(self.hod)
        url = f'/api/knowledge/{legacy.pk}/moderate/'
        self.assertEqual(self.client.post(url, {'action': 'assign', 'class_ids': [self.other_group.pk]}, format='json').status_code, 400)
        self.assertEqual(self.client.post(url, {'action': 'assign', 'class_ids': [self.group.pk]}, format='json').status_code, 200)
        self.client.force_authenticate(self.peer.user)
        self.assertEqual(self.client.get(f'/api/knowledge/{legacy.pk}/').status_code, 200)

    def test_trainer_cannot_read_other_or_shared_class_material_or_after_revocation(self):
        own = LearningResource.objects.create(unit=self.unit, title='Own', resource_type='LINK')
        own.classes.add(self.group)
        shared = LearningResource.objects.create(unit=self.unit, title='Shared', resource_type='LINK')
        shared.classes.add(self.group, self.other_group)
        other = LearningResource.objects.create(unit=self.unit, title='Other', resource_type='LINK')
        other.classes.add(self.other_group)
        self.client.force_authenticate(self.trainer)
        self.assertEqual(self.client.get('/api/knowledge/leaderboard/').status_code, 403)
        self.assertEqual(self.client.get(f'/api/resources/{own.pk}/').status_code, 200)
        self.assertEqual(self.client.get(f'/api/resources/{shared.pk}/').status_code, 404)
        self.assertEqual(self.client.get(f'/api/resources/{other.pk}/').status_code, 404)
        TeachingAssignment.objects.filter(trainer=self.trainer).delete()
        self.assertEqual(self.client.get(f'/api/resources/{own.pk}/').status_code, 404)
        self.client.force_authenticate(self.hod)
        self.assertEqual(self.client.get(f'/api/resources/{shared.pk}/').status_code, 200)

    def test_learning_tasks_respect_class_assignment_and_link_only_same_workspace(self):
        self.client.force_authenticate(self.trainer)
        task = {'schedule': self.schedules[0].pk, 'unit': self.unit.pk, 'title': 'Plan a project', 'instructions': 'Describe your plan.'}
        first = self.client.post('/api/learning/tasks/', task, format='json')
        self.assertEqual(first.status_code, 201, first.data)
        second = self.client.post('/api/learning/tasks/', {**task, 'title': 'Build the project', 'previous_task': first.data['id']}, format='json')
        self.assertEqual(second.status_code, 201, second.data)
        self.assertEqual(second.data['previous_title'], 'Plan a project')
        self.assertEqual(self.client.post('/api/learning/tasks/', {**task, 'schedule': self.schedules[1].pk}, format='json').status_code, 403)
        self.client.force_authenticate(self.hod)
        wrong_link = self.client.post('/api/learning/tasks/', {**task, 'schedule': self.schedules[1].pk, 'previous_task': first.data['id']}, format='json')
        self.assertEqual(wrong_link.status_code, 400)
        self.client.force_authenticate(self.student.user)
        response = self.client.post(f'/api/learning/tasks/{second.data["id"]}/submissions/', {'text': 'Started with the second task'}, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        self.client.force_authenticate(self.other_student.user)
        self.assertEqual(self.client.get(f'/api/learning/tasks/{first.data["id"]}/').status_code, 404)
        self.assertEqual(self.client.post('/api/learning/tasks/', task, format='json').status_code, 403)

    def test_learning_submission_feedback_revision_and_private_file(self):
        resource = LearningResource.objects.create(unit=self.unit, title='Project guide', resource_type='LINK', external_url='https://example.test/guide')
        resource.classes.add(self.group)
        self.client.force_authenticate(self.trainer)
        response = self.client.post('/api/learning/tasks/', {
            'schedule': self.schedules[0].pk, 'unit': self.unit.pk, 'title': 'Practical project',
            'instructions': 'Submit the result.', 'due_at': (timezone.now() - timedelta(days=1)).isoformat(),
        }, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        task_id = response.data['id']
        self.client.force_authenticate(self.student.user)
        workspace = self.client.get(f'/api/learning/workspaces/{self.schedules[0].pk}/{self.unit.pk}/')
        self.assertEqual(workspace.status_code, 200, workspace.data)
        self.assertEqual(workspace.data['resources'][0]['title'], 'Project guide')
        self.assertEqual(workspace.data['tasks'][0]['status'], 'not_submitted')
        self.assertEqual(self.client.post(f'/api/learning/tasks/{task_id}/submissions/', {}, format='json').status_code, 400)
        submitted = self.client.post(f'/api/learning/tasks/{task_id}/submissions/', {
            'text': 'First attempt', 'file': SimpleUploadedFile('work.txt', b'private work'),
        }, format='multipart')
        self.assertEqual(submitted.status_code, 201, submitted.data)
        self.assertTrue(submitted.data['is_late'])
        submission = LearningSubmission.objects.get(pk=submitted.data['id'])
        url = f'/api/learning/submissions/{submission.pk}/file/'
        self.assertEqual(b''.join(self.client.get(url).streaming_content), b'private work')
        self.assertEqual(self.client.get(submission.file.url).status_code, 404)
        self.client.force_authenticate(self.peer.user)
        self.assertEqual(self.client.get(url).status_code, 404)
        self.assertEqual(self.client.get(f'/api/learning/tasks/{task_id}/').data['submissions'], [])
        self.client.force_authenticate(self.trainer)
        feedback = self.client.post(f'/api/learning/submissions/{submission.pk}/feedback/', {'text': 'Improve the plan.'}, format='json')
        self.assertEqual(feedback.status_code, 201, feedback.data)
        self.assertEqual(feedback.data['feedback'][0]['text'], 'Improve the plan.')
        self.client.force_authenticate(self.student.user)
        self.assertEqual(self.client.get(f'/api/learning/tasks/{task_id}/').data['status'], 'feedback_received')
        cotrainer = User.objects.create_user(email='co-trainer@example.test', role=self.roles['TRAINER'], department=self.staff)
        TeachingAssignment.objects.create(schedule=self.schedules[0], unit=self.unit, trainer=cotrainer, assigned_by=self.hod)
        self.client.force_authenticate(cotrainer)
        self.assertEqual(self.client.post(f'/api/learning/submissions/{submission.pk}/feedback/', {'text': 'Good effort.'}, format='json').status_code, 201)
        self.client.force_authenticate(self.student.user)
        revision = self.client.post(f'/api/learning/tasks/{task_id}/submissions/', {'text': 'Revised plan'}, format='json')
        self.assertEqual(revision.status_code, 201, revision.data)
        self.assertEqual(revision.data['attempt'], 2)
        detail = self.client.get(f'/api/learning/tasks/{task_id}/').data
        self.assertEqual([item['text'] for item in detail['submissions']], ['First attempt', 'Revised plan'])
        self.assertEqual(detail['submissions'][0]['feedback'][0]['text'], 'Improve the plan.')
        self.assertEqual(detail['submissions'][0]['feedback'][1]['text'], 'Good effort.')
        self.assertEqual(detail['status'], 'submitted')
        TeachingAssignment.objects.filter(trainer=self.trainer).delete()
        self.client.force_authenticate(self.trainer)
        self.assertEqual(self.client.get(url).status_code, 404)
        self.client.force_authenticate(self.hod)
        self.assertEqual(self.client.get(url).status_code, 200)

    def test_learning_access_ends_when_enrollment_or_class_is_inactive(self):
        self.client.force_authenticate(self.trainer)
        response = self.client.post('/api/learning/tasks/', {
            'schedule': self.schedules[0].pk, 'unit': self.unit.pk,
            'title': 'Task', 'instructions': 'Respond.',
        }, format='json')
        task_id = response.data['id']
        self.client.force_authenticate(self.student.user)
        submission = self.client.post(f'/api/learning/tasks/{task_id}/submissions/', {'text': 'Response'}, format='json')
        declaration = StudentModuleDeclaration.objects.get(student=self.student, schedule=self.schedules[0])
        declaration.declared_units.remove(self.unit)
        self.assertEqual(self.client.get(f'/api/learning/tasks/{task_id}/').status_code, 404)
        self.client.force_authenticate(self.trainer)
        self.assertEqual(self.client.post(f'/api/learning/submissions/{submission.data["id"]}/feedback/', {'text': 'Feedback'}, format='json').status_code, 404)
        declaration.declared_units.add(self.unit)
        self.group.is_active = False
        self.group.save(update_fields=['is_active'])
        self.assertEqual(self.client.get(f'/api/learning/tasks/{task_id}/').status_code, 404)
        self.client.force_authenticate(self.student.user)
        self.assertEqual(self.client.get(f'/api/learning/tasks/{task_id}/').status_code, 404)

    def test_portfolio_upload_review_and_revoked_access(self):
        image = BytesIO()
        Image.new('RGB', (1, 1)).save(image, format='PNG')
        url = f'/api/learning/workspaces/{self.schedules[0].pk}/{self.unit.pk}/portfolio/'
        self.client.force_authenticate(self.student.user)
        response = self.client.post(url, {
            'title': 'CAT paper', 'evidence_type': 'CAT', 'assessment_date': '2027-02-01',
            'files': [SimpleUploadedFile('page.png', image.getvalue()), SimpleUploadedFile('page.pdf', b'%PDF-1.4\nsample')],
        }, format='multipart')
        self.assertEqual(response.status_code, 201, response.data)
        entry = response.data
        self.assertEqual(len(entry['files']), 2)
        file_url = '/api' + entry['files'][0]['url']
        stored = PortfolioFile.objects.get(pk=entry['files'][0]['id'])
        self.assertEqual(self.client.get(stored.file.url).status_code, 404)
        download = self.client.get(file_url)
        self.assertEqual(download.status_code, 200)
        self.assertEqual(b''.join(download.streaming_content), image.getvalue())
        self.assertEqual(download['Cache-Control'], 'private, no-store')
        self.client.force_authenticate(self.peer.user)
        self.assertEqual(self.client.get(url).data, [])
        self.assertEqual(self.client.get(file_url).status_code, 404)
        self.assertEqual(self.client.post(f'/api/learning/portfolio/{entry["id"]}/reviews/', {'comment': 'Peer'}).status_code, 403)
        self.client.force_authenticate(self.other_trainer)
        self.assertEqual(self.client.get(file_url).status_code, 404)
        self.client.force_authenticate(self.trainer)
        review = self.client.post(f'/api/learning/portfolio/{entry["id"]}/reviews/', {'comment': 'Seen'}, format='json')
        self.assertEqual(review.status_code, 201, review.data)
        self.assertEqual(review.data['reviews'][0]['comment'], 'Seen')
        self.client.force_authenticate(self.student.user)
        self.assertEqual(self.client.get(url).data[0]['reviews'][0]['comment'], 'Seen')
        TeachingAssignment.objects.filter(trainer=self.trainer).delete()
        self.client.force_authenticate(self.trainer)
        self.assertEqual(self.client.get(file_url).status_code, 404)
        self.client.force_authenticate(self.hod)
        self.assertEqual(self.client.get(file_url).status_code, 200)
        StudentModuleDeclaration.objects.get(student=self.student, schedule=self.schedules[0]).declared_units.remove(self.unit)
        self.assertEqual(self.client.get(file_url).status_code, 200)

    def test_portfolio_rejects_bad_files_and_unenrolled_uploads(self):
        url = f'/api/learning/workspaces/{self.schedules[0].pk}/{self.unit.pk}/portfolio/'
        self.client.force_authenticate(self.student.user)
        base = {'title': 'CAT', 'evidence_type': 'CAT'}
        for files in (
            [],
            [SimpleUploadedFile('fake.png', b'not an image')],
            [SimpleUploadedFile('script.txt', b'hello')],
            [SimpleUploadedFile('large.pdf', b'%PDF-' + b'x' * (10 * 1024 * 1024))],
            [SimpleUploadedFile(f'{i}.pdf', b'%PDF-1.4') for i in range(11)],
        ):
            response = self.client.post(url, {**base, 'files': files}, format='multipart')
            self.assertEqual(response.status_code, 400, response.data)
        self.client.force_authenticate(self.unenrolled.user)
        response = self.client.post(url, {**base, 'files': [SimpleUploadedFile('a.pdf', b'%PDF-1.4')]}, format='multipart')
        self.assertEqual(response.status_code, 403)

    def test_portfolio_accepts_disk_backed_upload(self):
        url = f'/api/learning/workspaces/{self.schedules[0].pk}/{self.unit.pk}/portfolio/'
        self.client.force_authenticate(self.student.user)
        content = b'%PDF-1.4\n' + b'x' * (3 * 1024 * 1024)
        response = self.client.post(url, {
            'title': 'Scanned paper', 'evidence_type': 'INTERNAL_EXAM',
            'files': [SimpleUploadedFile('paper.pdf', content)],
        }, format='multipart')
        self.assertEqual(response.status_code, 201, response.data)
        download = self.client.get('/api' + response.data['files'][0]['url'])
        self.assertEqual(b''.join(download.streaming_content), content)

    def test_unit_assessments_marks_and_evidence_are_scoped(self):
        base = f'/api/learning/workspaces/{self.schedules[0].pk}/{self.unit.pk}/'
        other_base = f'/api/learning/workspaces/{self.schedules[1].pk}/{self.unit.pk}/'
        criterion = PerformanceCriterion.objects.create(
            unit=self.unit, code='PC-1', statement='Official criterion text entered by the institution.',
            source_reference='Learning Guide Level 6, p. 20',
        )
        unselected_criterion = PerformanceCriterion.objects.create(
            unit=self.unit, code='PC-2', statement='Another configured criterion.',
        )
        assessment_data = {
            'title': 'CAT 1', 'assessment_date': '2027-02-01', 'max_score': '50',
            'criteria': [criterion.pk], 'is_practical': True,
        }
        self.client.force_authenticate(self.student.user)
        self.assertEqual(self.client.post(base + 'assessments/', assessment_data, format='json').status_code, 403)
        upload = self.client.post(base + 'portfolio/', {
            'title': 'Marked paper', 'evidence_type': 'CAT',
            'files': [SimpleUploadedFile('cat.pdf', b'%PDF-1.4')],
        }, format='multipart')
        entry = upload.data['id']
        self.client.force_authenticate(self.trainer)
        self.assertEqual(self.client.post(base + 'assessments/', {**assessment_data, 'max_score': '0'}, format='json').status_code, 400)
        created = self.client.post(base + 'assessments/', assessment_data, format='json')
        self.assertEqual(created.status_code, 201, created.data)
        self.assertTrue(created.data['is_practical'])
        self.assertEqual([item['code'] for item in created.data['criteria']], ['PC-1'])
        assessment = created.data['id']
        moderation_url = base + f'assessments/{assessment}/moderation/'
        self.assertEqual(
            self.client.post(moderation_url, {'action': 'SUBMIT'}, format='json').status_code,
            200,
        )
        self.client.force_authenticate(self.hod)
        self.assertEqual(
            self.client.post(moderation_url, {'action': 'APPROVE'}, format='json').status_code,
            200,
        )
        self.client.force_authenticate(self.trainer)
        self.assertEqual(self.client.post(base + 'assessments/', {**assessment_data, 'title': 'cat 1'}, format='json').status_code, 400)
        mark_url = base + f'assessments/{assessment}/marks/'
        for student, score in ((self.other_student.pk, '20'), (self.unenrolled.pk, '20'), (self.student.pk, '51'), (self.student.pk, '-1')):
            self.assertIn(self.client.post(mark_url, {'student': student, 'score': score}, format='json').status_code, (400, 404))
        first = self.client.post(mark_url, {'student': self.student.pk, 'score': '35.5'}, format='json')
        self.assertEqual(first.status_code, 201, first.data)
        self.assertEqual(self.client.post(mark_url, {'student': self.student.pk, 'score': '40'}, format='json').status_code, 400)
        correction = self.client.post(mark_url, {'student': self.student.pk, 'score': '40', 'reason': 'Addition error'}, format='json')
        self.assertEqual(correction.status_code, 201, correction.data)
        self.client.force_authenticate(self.peer.user)
        self.assertEqual(self.client.post(base + 'assessment-evidence/', {'entry': entry, 'assessment': assessment}, format='json').status_code, 404)
        self.assertEqual(self.client.get(base + 'assessments/').data['students'][0]['records'][0]['history'], [])
        self.client.force_authenticate(self.student.user)
        self.assertEqual(self.client.post(mark_url, {'student': self.student.pk, 'score': '50'}, format='json').status_code, 403)
        self.assertEqual(self.client.post(base + 'assessment-evidence/', {'entry': entry, 'assessment': 999999}, format='json').status_code, 404)
        invalid_link = self.client.post(base + 'assessment-evidence/', {
            'entry': entry, 'assessment': assessment, 'criteria': [unselected_criterion.pk],
        }, format='json')
        self.assertEqual(invalid_link.status_code, 400)
        linked = self.client.post(base + 'assessment-evidence/', {
            'entry': entry, 'assessment': assessment, 'criteria': [criterion.pk],
        }, format='json')
        self.assertEqual(linked.status_code, 200, linked.data)
        record = self.client.get(base + 'assessments/').data['students'][0]['records'][0]
        self.assertEqual([mark['score'] for mark in record['history']], ['40.00', '35.50'])
        self.assertEqual(record['history'][0]['reason'], 'Addition error')
        self.assertEqual(record['evidence'][0]['id'], entry)
        self.assertEqual([item['code'] for item in record['evidence'][0]['criteria']], ['PC-1'])
        self.assertEqual(self.client.get('/api/learning/portfolio/').data[0]['assessment_title'], 'CAT 1')
        self.client.force_authenticate(self.trainer)
        bad_review = self.client.post(f'/api/learning/portfolio/{entry}/reviews/', {
            'comment': 'Checked', 'criteria': [unselected_criterion.pk],
        }, format='json')
        self.assertEqual(bad_review.status_code, 400)
        review = self.client.post(f'/api/learning/portfolio/{entry}/reviews/', {
            'comment': 'Checked against the source criterion.', 'criteria': [criterion.pk],
        }, format='json')
        self.assertEqual(review.status_code, 201, review.data)
        self.assertEqual([item['code'] for item in review.data['reviews'][0]['criteria']], ['PC-1'])
        self.client.force_authenticate(self.student.user)
        record = self.client.get(base + 'assessments/').data['students'][0]['records'][0]
        self.assertEqual([item['code'] for item in record['evidence'][0]['reviewed_criteria']], ['PC-1'])
        self.client.force_authenticate(self.hod)
        other = self.client.post(other_base + 'assessments/', {**assessment_data, 'title': 'Other class assessment'}, format='json')
        self.client.force_authenticate(self.student.user)
        self.assertEqual(self.client.post(base + 'assessment-evidence/', {'entry': entry, 'assessment': other.data['id']}, format='json').status_code, 404)
        self.assertEqual(self.client.post(base + 'assessment-evidence/', {'entry': entry, 'assessment': None}, format='json').status_code, 200)
        self.assertEqual(self.client.get(base + 'assessments/').data['students'][0]['records'][0]['evidence'], [])
        TeachingAssignment.objects.filter(trainer=self.trainer).delete()
        self.client.force_authenticate(self.trainer)
        self.assertEqual(self.client.get(base + 'assessments/').status_code, 403)
        self.assertEqual(self.client.post(mark_url, {'student': self.student.pk, 'score': '42', 'reason': 'Correction'}, format='json').status_code, 403)

    def test_unit_completion_is_scoped_and_uploads_remain_open(self):
        url = f'/api/learning/workspaces/{self.schedules[0].pk}/{self.unit.pk}/completion/'
        portfolio = f'/api/learning/workspaces/{self.schedules[0].pk}/{self.unit.pk}/portfolio/'
        self.client.force_authenticate(self.student.user)
        self.assertFalse(self.client.get(url).data['completed'])
        self.assertEqual(self.client.post(url, {'completed': True}, format='json').status_code, 403)
        self.client.force_authenticate(self.other_trainer)
        self.assertEqual(self.client.post(url, {'completed': True}, format='json').status_code, 403)
        self.client.force_authenticate(self.trainer)
        self.assertTrue(self.client.post(url, {'completed': True}, format='json').data['completed'])
        self.client.force_authenticate(self.student.user)
        self.assertTrue(self.client.get(url).data['completed'])
        upload = self.client.post(portfolio, {
            'title': 'Field CAT', 'evidence_type': 'CAT', 'files': [SimpleUploadedFile('cat.pdf', b'%PDF-1.4')],
        }, format='multipart')
        self.assertEqual(upload.status_code, 201, upload.data)
        self.client.force_authenticate(self.hod)
        self.assertFalse(self.client.post(url, {'completed': False}, format='json').data['completed'])
        self.assertEqual(list(UnitCompletionEvent.objects.values_list('completed', flat=True)), [False, True])

    def test_portfolio_history_survives_transfer_and_keeps_modules_separate(self):
        self.client.force_authenticate(self.student.user)
        url = f'/api/learning/workspaces/{self.schedules[0].pk}/{self.unit.pk}/portfolio/'
        first = self.client.post(url, {
            'title': 'Module 1 CAT', 'evidence_type': 'CAT', 'files': [SimpleUploadedFile('cat.pdf', b'%PDF-1.4')],
        }, format='multipart')
        self.assertEqual(first.status_code, 201, first.data)
        module = ProgrammeModule.objects.create(programme=self.unit.programme, module_number=2, module_name='Second', intake_year=2027, intake_month='JAN')
        schedule = ModuleSchedule.objects.create(module=module, class_group=self.group, class_code=self.group.code, intake_year=2027, intake_month='JAN', start_date=date(2027, 5, 1), end_date=date(2027, 8, 1), exam_deadline=date(2027, 9, 1))
        schedule.assigned_units.add(self.unit)
        StudentModuleDeclaration.objects.create(student=self.student, schedule=schedule).declared_units.add(self.unit)
        second_url = f'/api/learning/workspaces/{schedule.pk}/{self.unit.pk}/portfolio/'
        second = self.client.post(second_url, {
            'title': 'Module 2 CAT', 'evidence_type': 'CAT', 'files': [SimpleUploadedFile('cat.pdf', b'%PDF-1.4')],
        }, format='multipart')
        self.assertEqual(second.status_code, 201, second.data)
        self.assertEqual([item['title'] for item in self.client.get(url).data], ['Module 1 CAT'])
        self.assertEqual([item['title'] for item in self.client.get(second_url).data], ['Module 2 CAT'])
        self.student.class_group = self.other_group
        self.student.save(update_fields=['class_group'])
        self.group.is_active = False
        self.group.save(update_fields=['is_active'])
        self.unit.is_active = False
        self.unit.save(update_fields=['is_active'])
        history = self.client.get('/api/learning/portfolio/')
        self.assertEqual({item['module_number'] for item in history.data}, {1, 2})
        file_url = '/api' + first.data['files'][0]['url']
        self.assertEqual(self.client.get(file_url).status_code, 200)
        self.client.force_authenticate(self.peer.user)
        self.assertEqual(self.client.get(file_url).status_code, 404)
        self.client.force_authenticate(self.hod)
        self.assertEqual(self.client.get(file_url).status_code, 200)
        self.client.force_authenticate(self.trainer)
        self.assertEqual(self.client.get(file_url).status_code, 404)
        self.student.status = 'REJECTED'
        self.student.save(update_fields=['status'])
        self.client.force_authenticate(self.student.user)
        self.assertEqual(self.client.get(file_url).status_code, 404)
        self.client.force_authenticate(self.hod)
        self.assertEqual(self.client.get(file_url).status_code, 404)

    def test_staff_portfolio_search_is_exact_and_preserves_history_permissions(self):
        first = PortfolioEntry.objects.create(
            student=self.student, schedule=self.schedules[0], unit=self.unit, title='First module', evidence_type='CAT',
        )
        PortfolioEntry.objects.create(
            student=self.peer, schedule=self.schedules[0], unit=self.unit, title='Another student', evidence_type='CAT',
        )
        PortfolioEntry.objects.create(
            student=self.student, schedule=self.schedules[1], unit=self.unit, title='Another class', evidence_type='CAT',
        )
        other_unit = CDACCUnit.objects.create(
            programme=self.unit.programme, unit_code='ENG-2', unit_name='Other unit', unit_level='Level 5',
        )
        PortfolioEntry.objects.create(
            student=self.student, schedule=self.schedules[0], unit=other_unit, title='Another unit', evidence_type='CAT',
        )
        module = ProgrammeModule.objects.create(
            programme=self.unit.programme, module_number=2, module_name='Second', intake_year=2027, intake_month='JAN',
        )
        schedule = ModuleSchedule.objects.create(
            module=module, class_group=self.group, class_code=self.group.code, intake_year=2027, intake_month='JAN',
            start_date=date(2027, 5, 1), end_date=date(2027, 8, 1), exam_deadline=date(2027, 9, 1),
        )
        schedule.assigned_units.add(self.unit)
        second = PortfolioEntry.objects.create(
            student=self.student, schedule=schedule, unit=self.unit, title='Second module', evidence_type='CAT',
        )
        TeachingAssignment.objects.create(schedule=schedule, unit=self.unit, trainer=self.trainer, assigned_by=self.hod)
        url = '/api/learning/portfolio/search/'
        query = {'admission_number': ' ONE ', 'class_code': 'eng-a', 'unit_code': 'eng-1'}
        self.client.force_authenticate(self.trainer)
        self.assertEqual(self.client.get(url, {'admission_number': 'one'}).status_code, 400)
        self.assertEqual(self.client.get(url, {**query, 'unit_code': ' '}).status_code, 400)
        result = self.client.get(url, query)
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result['Cache-Control'], 'private, no-store')
        self.assertEqual({entry['id'] for entry in result.data}, {first.pk, second.pk})
        self.assertEqual(self.client.get(url, {**query, 'admission_number': 'on'}).data, [])
        self.client.force_authenticate(self.student.user)
        self.assertEqual(self.client.get(url, query).status_code, 403)
        self.client.force_authenticate(self.other_trainer)
        self.assertEqual(self.client.get(url, query).data, [])
        other_staff = self.other_trainer.department
        other_hod = User.objects.create_user(email='other-hod@example.test', role=self.roles['HOD'], department=other_staff)
        other_staff.hod = other_hod
        other_staff.save(update_fields=['hod'])
        self.client.force_authenticate(other_hod)
        self.assertEqual(self.client.get(url, query).data, [])
        self.student.class_group = self.other_group
        self.student.save(update_fields=['class_group'])
        self.group.is_active = False
        self.group.save(update_fields=['is_active'])
        self.client.force_authenticate(self.hod)
        self.assertEqual({entry['id'] for entry in self.client.get(url, query).data}, {first.pk, second.pk})
        self.client.force_authenticate(self.trainer)
        self.assertEqual(self.client.get(url, query).data, [])
        self.group.is_active = True
        self.group.save(update_fields=['is_active'])
        TeachingAssignment.objects.filter(trainer=self.trainer).delete()
        self.assertEqual(self.client.get(url, query).data, [])
        self.student.status = 'REJECTED'
        self.student.save(update_fields=['status'])
        self.client.force_authenticate(self.hod)
        self.assertEqual(self.client.get(url, query).data, [])

    def test_portfolio_history_follows_current_department_and_trainer_assignment(self):
        self.client.force_authenticate(self.student.user)
        url = f'/api/learning/workspaces/{self.schedules[0].pk}/{self.unit.pk}/portfolio/'
        response = self.client.post(url, {
            'title': 'Field CAT', 'evidence_type': 'CAT', 'files': [SimpleUploadedFile('cat.pdf', b'%PDF-1.4')],
        }, format='multipart')
        self.assertEqual(response.status_code, 201, response.data)
        file_url = '/api' + response.data['files'][0]['url']
        other_staff = self.other_trainer.department
        other_hod = User.objects.create_user(email='business-hod@example.test', role=self.roles['HOD'], department=other_staff)
        other_staff.hod = other_hod
        other_staff.save(update_fields=['hod'])
        other_department = Department.objects.create(name='Business', code='BUS', staff_department=other_staff)
        self.student.programme = Programme.objects.create(name='Business', code='BUS', department=other_department)
        self.student.class_group = None
        self.student.save(update_fields=['programme', 'class_group'])
        self.client.force_authenticate(other_hod)
        self.assertEqual(self.client.get(file_url).status_code, 200)
        self.client.force_authenticate(self.hod)
        self.assertEqual(self.client.get(file_url).status_code, 404)
        self.client.force_authenticate(self.trainer)
        self.assertEqual(self.client.get(file_url).status_code, 200)
        TeachingAssignment.objects.filter(trainer=self.trainer).delete()
        self.assertEqual(self.client.get(file_url).status_code, 404)

    def test_unit_lookup_and_comment_marking_are_scoped(self):
        resource = LearningResource.objects.create(unit=self.unit, title='Notes', resource_type='LINK')
        resource.classes.add(self.group)
        comment = ResourceComment.objects.create(resource=resource, author=self.student.user, text='Question')
        self.client.force_authenticate(self.student.user)
        response = self.client.get('/api/resources/my-units/')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data['units'][0]['resource_count'], 1)
        self.client.force_authenticate(self.other_trainer)
        self.assertEqual(self.client.post(f'/api/resources/comments/{comment.pk}/mark-answer/').status_code, 404)
        self.client.force_authenticate(self.unenrolled.user)
        self.assertEqual(self.client.get('/api/resources/my-units/').data['units'], [])
        self.assertEqual(self.client.post('/api/knowledge/', {'unit_id': self.unit.pk, 'title': 'Not enrolled'}, format='json').status_code, 404)
