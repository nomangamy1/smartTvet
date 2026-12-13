from datetime import date
from io import BytesIO

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject
from rest_framework.test import APIClient

from accounts.models import Department, Role, User
from assessment.models import CDACCUnit
from employment.models import ModuleSchedule, ProgrammeModule, TeachingAssignment, TrainerAlias
from programmes.models import ClassGroup, Department as AcademicDepartment, Programme, ProgrammeIntake
from students.models import StudentProfile
from .timetable import HEADER, match_trainer_alias


def pdf_file(lines):
    writer = PdfWriter()
    page = writer.add_blank_page(width=800, height=800)
    font = DictionaryObject({
        NameObject('/Type'): NameObject('/Font'),
        NameObject('/Subtype'): NameObject('/Type1'),
        NameObject('/BaseFont'): NameObject('/Helvetica'),
    })
    page[NameObject('/Resources')] = DictionaryObject({
        NameObject('/Font'): DictionaryObject({NameObject('/F1'): writer._add_object(font)}),
    })
    stream = DecodedStreamObject()
    commands = ['BT /F1 9 Tf 20 760 Td 15 TL']
    for line in lines:
        commands.append(f'({line}) Tj T*')
    stream.set_data(('\n'.join(commands) + '\nET').encode())
    page[NameObject('/Contents')] = writer._add_object(stream)
    output = BytesIO()
    writer.write(output)
    return SimpleUploadedFile('timetable.pdf', output.getvalue(), content_type='application/pdf')


def grid_pdf(extra_text=False):
    writer = PdfWriter()
    font = DictionaryObject({
        NameObject('/Type'): NameObject('/Font'),
        NameObject('/Subtype'): NameObject('/Type1'),
        NameObject('/BaseFont'): NameObject('/Helvetica'),
    })
    for label in ('A27', 'B27'):
        page = writer.add_blank_page(width=1200, height=800)
        page[NameObject('/Resources')] = DictionaryObject({
            NameObject('/Font'): DictionaryObject({NameObject('/F1'): writer._add_object(font)}),
        })
        commands = []

        def text(x, y, value):
            commands.append(f'q BT /F1 6 Tf 1 0 0 1 {x} {y} Tm ({value}) Tj ET Q')

        for day_index, day in enumerate(('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday')):
            text(100 + day_index * 200, 760, day)
            for slot in reversed(range(5)):
                x = 100 + (day_index * 5 + slot) * 40
                text(x, 730, '09:00')
                text(x + 15, 730, '-')
                text(x + 18, 730, '10:00')
        text(20, 660, label)
        text(20, 610, 'Other')
        text(98, 678, 'LAB')
        text(98, 666, 'ABBREVIATION')
        text(98, 654, 'TRAINER')
        if extra_text:
            text(98, 550, 'UNLOCATED')
        stream = DecodedStreamObject()
        stream.set_data('\n'.join(commands).encode())
        page[NameObject('/Contents')] = writer._add_object(stream)
    output = BytesIO()
    writer.write(output)
    return SimpleUploadedFile('grid.pdf', output.getvalue(), content_type='application/pdf')


class TimetableTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.roles = {name: Role.objects.create(name=name) for name in ('HOD', 'TRAINER', 'STUDENT')}
        self.first = self.department('A')
        self.second = self.department('B')
        self.client.force_authenticate(self.first['hod'])

    def department(self, code):
        department = Department.objects.create(name=code, code=code)
        hod = User.objects.create_user(email=f'hod{code}@example.test', role=self.roles['HOD'], department=department)
        department.hod = hod
        department.save()
        trainer = User.objects.create_user(email=f'trainer{code}@example.test', role=self.roles['TRAINER'], department=department)
        academic = AcademicDepartment.objects.create(name=code, code=code, staff_department=department)
        programme = Programme.objects.create(name=code, code=code, department=academic)
        intake = ProgrammeIntake.objects.create(programme=programme, month='JAN', year=2027, opens_on=date(2026, 1, 1), closes_on=date(2027, 1, 1))
        group = ClassGroup.objects.create(intake=intake, code=f'{code}27')
        unit = CDACCUnit.objects.create(programme=programme, unit_code=f'{code}1', unit_name=f'{code} Unit', unit_level='Level 5')
        module = ProgrammeModule.objects.create(programme=programme, module_number=1, module_name='Module', intake_year=2027, intake_month='JAN')
        schedule = ModuleSchedule.objects.create(module=module, class_group=group, class_code=group.code, intake_year=2027, intake_month='JAN', start_date=date(2027, 1, 1), end_date=date(2027, 4, 1), exam_deadline=date(2027, 5, 1))
        schedule.assigned_units.add(unit)
        TeachingAssignment.objects.create(schedule=schedule, unit=unit, trainer=trainer, assigned_by=hod)
        student = User.objects.create_user(email=f'student{code}@example.test', role=self.roles['STUDENT'])
        StudentProfile.objects.create(user=student, admission_number=code, phone_number='000', programme=programme, class_group=group)
        return {'department': department, 'hod': hod, 'trainer': trainer, 'class': group, 'unit': unit, 'student': student}

    def row(self, data=None, **changes):
        data = data or self.first
        return {'day': 'Monday', 'start': '09:00', 'end': '10:00', 'class_code': data['class'].code,
                'unit_code': data['unit'].unit_code, 'trainer_email': data['trainer'].email,
                'venue': 'Room 1', **changes}

    def publish(self, rows, confirmed_conflicts=None, **dates):
        return self.client.post('/api/programmes/timetable/publish/', {
            'starts_on': dates.get('starts_on', '2027-01-05'), 'ends_on': dates.get('ends_on', '2027-02-01'),
            'rows': rows, 'confirmed_conflicts': confirmed_conflicts or [],
        }, format='json')

    def validate_rows(self, rows):
        return self.client.post('/api/programmes/timetable/validate/', {
            'starts_on': '2027-01-05', 'ends_on': '2027-02-01', 'rows': rows,
        }, format='json')

    def test_pdf_preview_matches_and_reports_unknown_codes(self):
        response = self.client.post('/api/programmes/timetable/preview/', {'file': pdf_file([
            'SMARTTVET WEEKLY TIMETABLE', HEADER,
            f'Monday | 09:00 | 10:00 | A27 | A1 | {self.first["trainer"].email} | Room 1',
            f'Tuesday | 09:00 | 10:00 | UNKNOWN | A1 | {self.first["trainer"].email} | Room 1',
        ])}, format='multipart')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data['rows'][0]['errors'], {})
        self.assertIn('class_code', response.data['rows'][1]['errors'])
        bad = self.client.post('/api/programmes/timetable/preview/', {'file': pdf_file([HEADER, 'not a row'])}, format='multipart')
        self.assertEqual(bad.status_code, 400)
        invalid = self.client.post('/api/programmes/timetable/preview/', {'file': SimpleUploadedFile('x.pdf', b'not PDF')}, format='multipart')
        self.assertEqual(invalid.status_code, 400)

    def test_student_trainer_and_department_scope_and_partial_weeks(self):
        self.assertEqual(self.publish([self.row(), self.row(day='Tuesday')]).status_code, 201)
        self.client.force_authenticate(self.second['hod'])
        self.assertEqual(self.publish([self.row(self.second)]).status_code, 201)
        self.client.force_authenticate(self.first['student'])
        response = self.client.get('/api/programmes/timetable/my-week/?week=2027-01-06')
        self.assertEqual(response.status_code, 200)
        self.assertEqual([row['day'] for row in response.data['lessons']], ['Tuesday'])
        self.assertEqual(response.data['lessons'][0]['class_code'], 'A27')
        self.client.force_authenticate(self.first['trainer'])
        self.assertEqual(len(self.client.get('/api/programmes/timetable/my-week/?week=2027-01-11').data['lessons']), 2)
        self.client.force_authenticate(self.second['student'])
        self.assertEqual(self.client.get('/api/programmes/timetable/my-week/?week=2027-01-11').data['lessons'][0]['class_code'], 'B27')

    def test_trainer_alias_csv_import_and_grid_preview_matching(self):
        TrainerAlias.objects.create(
            department=self.first['department'],
            trainer=self.first['trainer'],
            name='First Trainer',
            shortform='FT',
        )
        csv_file = SimpleUploadedFile(
            'trainer-map.csv',
            b'name,shortform,email\nFirst Trainer,FT,' + self.first['trainer'].email.encode(),
            content_type='text/csv',
        )
        response = self.client.post(
            '/api/programmes/timetable/trainer-aliases/',
            {'file': csv_file},
            format='multipart',
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(TrainerAlias.objects.count(), 1)

        self.assertEqual(
            match_trainer_alias('LAB FT TRAINER', self.first['department']),
            self.first['trainer'].email,
        )

    def test_grid_preview_keeps_source_and_requires_manual_matching(self):
        response = self.client.post('/api/programmes/timetable/preview/', {'file': grid_pdf()}, format='multipart')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(len(response.data['rows']), 2)
        first, second = response.data['rows']
        self.assertEqual(first['source'], {'page': 1, 'row': 1, 'class_label': 'A27', 'text': 'LAB\nABBREVIATION\nTRAINER'})
        self.assertEqual(first['values']['day'], 'Monday')
        self.assertEqual(first['values']['start'], '09:00')
        self.assertEqual(first['values']['unit_code'], '')
        self.assertIn('trainer_email', first['errors'])
        self.assertEqual(second['source']['page'], 2)
        self.assertEqual(second['source']['class_label'], 'B27')
        self.assertIn('unit_code', second['errors'])

    def test_grid_rejects_text_outside_detected_class_rows(self):
        response = self.client.post('/api/programmes/timetable/preview/', {'file': grid_pdf(extra_text=True)}, format='multipart')
        self.assertEqual(response.status_code, 400)
        self.assertIn('could not be located', str(response.data))

    def test_co_teachers_are_explicit_and_assignment_scoped(self):
        trainer = self.first['trainer']
        trainer.first_name = 'First'
        trainer.save()
        co_trainer = User.objects.create_user(
            email='second@example.test', first_name='Second', role=self.roles['TRAINER'],
            department=self.first['department'],
        )
        rows = [self.row(), self.row(trainer_email=co_trainer.email)]
        self.assertEqual(self.publish(rows).status_code, 400)
        assignment = TeachingAssignment.objects.get(trainer=trainer)
        TeachingAssignment.objects.create(
            schedule=assignment.schedule, unit=assignment.unit, trainer=co_trainer, assigned_by=self.first['hod'],
        )
        self.assertEqual(self.validate_rows(rows).data['conflicts'], [])
        self.assertEqual(self.publish(rows + [self.row()]).status_code, 400)
        self.assertEqual(self.publish([rows[0], {**rows[1], 'venue': 'Room 2'}]).status_code, 400)
        self.assertEqual(self.publish(rows).status_code, 201)
        self.client.force_authenticate(self.first['student'])
        lessons = self.client.get('/api/programmes/timetable/my-week/?week=2027-01-11').data['lessons']
        self.assertEqual(len(lessons), 1)
        self.assertEqual(lessons[0]['trainer'], 'First, Second')
        self.client.force_authenticate(co_trainer)
        lessons = self.client.get('/api/programmes/timetable/my-week/?week=2027-01-11').data['lessons']
        self.assertEqual(lessons[0]['trainer'], 'Second')
        TeachingAssignment.objects.filter(trainer=co_trainer).delete()
        self.assertEqual(self.client.get('/api/programmes/timetable/my-week/?week=2027-01-11').data['lessons'], [])

    def test_confirmed_shared_lesson_requires_each_class_assignment(self):
        group = ClassGroup.objects.create(intake=self.first['class'].intake, code='A27B')
        assignment = TeachingAssignment.objects.get(trainer=self.first['trainer'])
        schedule = ModuleSchedule.objects.create(
            module=assignment.schedule.module, class_group=group, class_code=group.code,
            intake_year=2027, intake_month='JAN', start_date=date(2027, 1, 1),
            end_date=date(2027, 4, 1), exam_deadline=date(2027, 5, 1),
        )
        schedule.assigned_units.add(self.first['unit'])
        rows = [self.row(), self.row(class_code=group.code)]
        self.assertEqual(self.publish(rows).status_code, 400)
        TeachingAssignment.objects.create(
            schedule=schedule, unit=self.first['unit'], trainer=self.first['trainer'], assigned_by=self.first['hod'],
        )
        conflicts = self.validate_rows(rows).data['conflicts']
        self.assertEqual({conflict['kind'] for conflict in conflicts}, {'trainer', 'venue'})
        self.assertEqual(self.publish(rows).status_code, 400)
        self.assertEqual(self.publish(rows, confirmed_conflicts=[conflict['id'] for conflict in conflicts]).status_code, 201)
        self.client.force_authenticate(self.first['trainer'])
        lessons = self.client.get('/api/programmes/timetable/my-week/?week=2027-01-11').data['lessons']
        self.assertEqual({lesson['class_code'] for lesson in lessons}, {'A27', 'A27B'})

    def test_clashes_require_individual_current_confirmation(self):
        group = ClassGroup.objects.create(intake=self.first['class'].intake, code='A27B')
        assignment = TeachingAssignment.objects.get(trainer=self.first['trainer'])
        schedule = ModuleSchedule.objects.create(
            module=assignment.schedule.module, class_group=group, class_code=group.code,
            intake_year=2027, intake_month='JAN', start_date=date(2027, 1, 1),
            end_date=date(2027, 4, 1), exam_deadline=date(2027, 5, 1),
        )
        schedule.assigned_units.add(self.first['unit'])
        TeachingAssignment.objects.create(
            schedule=schedule, unit=self.first['unit'], trainer=self.first['trainer'], assigned_by=self.first['hod'],
        )
        rows = [self.row(), self.row(class_code=group.code, start='09:30', end='10:30', venue='  room   1  ')]
        response = self.validate_rows(rows)
        self.assertEqual(response.status_code, 200, response.data)
        conflicts = response.data['conflicts']
        self.assertEqual({item['kind'] for item in conflicts}, {'trainer', 'venue'})
        self.assertEqual(conflicts[0]['rows'], [1, 2])
        ids = [item['id'] for item in conflicts]
        self.assertEqual(self.publish(rows, confirmed_conflicts=ids[:1]).status_code, 400)
        other_trainer = User.objects.create_user(
            email='other@example.test', role=self.roles['TRAINER'], department=self.first['department'],
        )
        TeachingAssignment.objects.create(
            schedule=schedule, unit=self.first['unit'], trainer=other_trainer, assigned_by=self.first['hod'],
        )
        room_only = [rows[0], {**rows[1], 'trainer_email': other_trainer.email}]
        self.assertEqual([item['kind'] for item in self.validate_rows(room_only).data['conflicts']], ['venue'])
        trainer_only = [rows[0], {**rows[1], 'venue': 'Room 2'}]
        self.assertEqual([item['kind'] for item in self.validate_rows(trainer_only).data['conflicts']], ['trainer'])
        changed = [rows[0], {**rows[1], 'end': '10:45'}]
        self.assertEqual(self.publish(changed, confirmed_conflicts=ids).status_code, 400)
        self.assertEqual(self.publish(rows, confirmed_conflicts=ids).status_code, 201)
        adjacent = [rows[0], {**rows[1], 'start': '10:00'}]
        self.assertEqual(self.validate_rows(adjacent).data['conflicts'], [])
        self.client.force_authenticate(self.first['student'])
        self.assertEqual(self.validate_rows(rows).status_code, 403)

    def test_validation_and_atomic_replacement(self):
        self.assertEqual(self.publish([self.row()]).status_code, 201)
        self.assertEqual(self.publish([self.row(self.second)]).status_code, 400)
        self.assertEqual(self.publish([self.row(), self.row(start='09:30')]).status_code, 400)
        self.assertEqual(self.publish([self.row()], starts_on='2027-01-06').status_code, 400)
        self.client.force_authenticate(self.first['student'])
        self.assertEqual(self.client.get('/api/programmes/timetable/my-week/?week=2027-01-11').data['lessons'][0]['venue'], 'Room 1')
        self.client.force_authenticate(self.first['hod'])
        self.assertEqual(self.publish([self.row(venue='Room 2')]).status_code, 201)
        self.client.force_authenticate(self.first['student'])
        lessons = self.client.get('/api/programmes/timetable/my-week/?week=2027-01-11').data['lessons']
        self.assertEqual([lesson['venue'] for lesson in lessons], ['Room 2'])
        self.assertEqual(self.publish([self.row()]).status_code, 403)
        self.client.force_authenticate(self.first['hod'])
        self.first['department'].hod = None
        self.first['department'].save()
        self.assertEqual(self.publish([self.row()]).status_code, 403)

    def test_ambiguous_unit_codes_and_out_of_range_week_are_rejected(self):
        CDACCUnit.objects.create(
            programme=self.first['unit'].programme, unit_code='a1', unit_name='Other',
            unit_level='Level 5',
        )
        self.assertEqual(self.publish([self.row()]).status_code, 400)
        self.client.force_authenticate(self.first['student'])
        self.assertEqual(self.client.get('/api/programmes/timetable/my-week/?week=9999-12-31').status_code, 400)

    def test_hod_search_returns_trainer_unit_and_class_counts(self):
        self.assertEqual(self.publish([self.row(), self.row(day='Tuesday')]).status_code, 201)
        response = self.client.get('/api/programmes/timetable/search/', {
            'q': self.first['trainer'].email,
        })
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['trainers'][0]['lesson_count'], 2)
        self.assertEqual(response.data['trainers'][0]['unit_codes'], [self.first['unit'].unit_code])
        self.assertEqual(response.data['trainers'][0]['class_codes'], [self.first['class'].code])
        self.assertEqual(response.data['classes'][0]['lesson_count'], 2)

    def test_trainer_lesson_context_reports_previous_current_and_next(self):
        self.assertEqual(self.publish([
            self.row(start='08:00', end='09:00'),
            self.row(day='Tuesday', start='10:00', end='11:00'),
        ]).status_code, 201)
        self.client.force_authenticate(self.first['trainer'])
        response = self.client.get('/api/programmes/timetable/lesson-context/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('previous', response.data)
        self.assertIn('current', response.data)
        self.assertIn('next', response.data)

    def test_removed_assignment_blocks_trainer_and_future_publication(self):
        self.assertEqual(self.publish([self.row()]).status_code, 201)
        TeachingAssignment.objects.filter(trainer=self.first['trainer']).delete()
        self.assertEqual(self.publish([self.row()]).status_code, 400)
        self.client.force_authenticate(self.first['trainer'])
        self.assertEqual(self.client.get('/api/programmes/timetable/my-week/?week=2027-01-11').data['lessons'], [])
        self.client.force_authenticate(self.first['hod'])
        self.assertEqual(len(self.client.get('/api/programmes/timetable/my-week/?week=2027-01-11').data['lessons']), 1)
