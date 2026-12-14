from decimal import Decimal

from django.db import IntegrityError, transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from employment.models import StudentModuleDeclaration
from students.models import StudentProfile
from .access import student_profile
from .learning_views import workspace
from .models import (
    PerformanceCriterion, PortfolioEntry, PracticalObservation,
    UnitAssessment, UnitAssessmentMark,
)


def enrolled_students(schedule, unit):
    declarations = StudentModuleDeclaration.objects.filter(schedule=schedule, declared_units=unit)
    return StudentProfile.objects.filter(
        pk__in=declarations.values('student_id'), status='ACTIVE', user__is_active=True,
        class_group=schedule.class_group, programme_id=unit.programme_id,
    ).select_related('user').order_by('admission_number')


def below_attendance_threshold(schedule, student):
    from attendance.models import AttendanceRecord

    threshold = schedule.class_group.attendance_threshold_percent
    records = AttendanceRecord.objects.filter(
        student=student,
        session__schedule=schedule,
        session__is_cancelled=False,
    ).exclude(status='ABSENT')
    # Exclude absent yields an artificially high rate if no all-record input.
    all_records = AttendanceRecord.objects.filter(
        student=student,
        session__schedule=schedule,
        session__is_cancelled=False,
    )
    if not all_records.exists():
        return False
    attended = all_records.filter(status__in=('PRESENT', 'LATE')).count()
    rate = (attended * 100 / all_records.count())
    return rate < threshold


def assessment_data(assessment):
    return {
        'id': assessment.pk, 'title': assessment.title, 'assessment_date': assessment.assessment_date,
        'assessment_kind': assessment.assessment_kind,
        'max_score': str(assessment.max_score), 'created_by': assessment.created_by.get_full_name(),
        'is_practical': assessment.is_practical,
        'moderation_status': assessment.moderation_status,
        'moderation_note': assessment.moderation_note,
        'criteria': [criterion_data(item) for item in assessment.criteria.all()],
    }


def criterion_data(criterion):
    return {
        'id': criterion.pk, 'code': criterion.code, 'statement': criterion.statement,
        'source_reference': criterion.source_reference,
    }


class AssessmentInput(serializers.Serializer):
    title = serializers.CharField(max_length=200)
    assessment_kind = serializers.ChoiceField(
        choices=['CAT1', 'CAT2', 'INTERNAL1', 'INTERNAL2', 'PRACTICAL', 'OTHER'],
        default='OTHER',
    )
    assessment_date = serializers.DateField()
    max_score = serializers.DecimalField(max_digits=7, decimal_places=2, min_value=Decimal('0.01'))
    is_practical = serializers.BooleanField(default=False)
    criteria = serializers.ListField(child=serializers.IntegerField(min_value=1), min_length=1, max_length=100)


class MarkInput(serializers.Serializer):
    student = serializers.IntegerField(min_value=1)
    score = serializers.DecimalField(max_digits=7, decimal_places=2, min_value=Decimal('0'))
    reason = serializers.CharField(max_length=500, required=False, allow_blank=True)


class BulkMarkInput(serializers.Serializer):
    rows = serializers.ListField(
        child=serializers.DictField(),
        min_length=1,
        max_length=500,
    )


class EvidenceLinkInput(serializers.Serializer):
    entry = serializers.IntegerField(min_value=1)
    assessment = serializers.IntegerField(min_value=1, allow_null=True)
    criteria = serializers.ListField(child=serializers.IntegerField(min_value=1), required=False, default=list)


class UnitAssessmentsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, schedule_id, unit_id):
        schedule, unit = workspace(request.user, schedule_id, unit_id)
        students = enrolled_students(schedule, unit)
        if request.user.role_name == 'STUDENT':
            students = students.filter(user=request.user)
        students = list(students)
        ids = [student.pk for student in students]
        criteria = list(PerformanceCriterion.objects.filter(unit=unit))
        assessments = list(UnitAssessment.objects.filter(
            schedule=schedule, unit=unit,
        ).select_related('created_by').prefetch_related('criteria'))
        marks = UnitAssessmentMark.objects.filter(
            assessment__in=assessments, student_id__in=ids,
        ).select_related('author')
        evidence = PortfolioEntry.objects.filter(
            schedule=schedule, unit=unit, student_id__in=ids,
        ).order_by('-created_at', '-pk').prefetch_related(
            'criteria', 'reviews__criteria', 'reviews__author',
        )
        result = []
        for student in students:
            student_marks = [mark for mark in marks if mark.student_id == student.pk]
            student_evidence = [entry for entry in evidence if entry.student_id == student.pk]
            records = []
            for assessment in assessments:
                history = [mark for mark in student_marks if mark.assessment_id == assessment.pk]
                linked = [entry for entry in student_evidence if entry.assessment_id == assessment.pk]
                records.append({
                    'assessment': assessment.pk,
                    'history': [{'id': mark.pk, 'score': str(mark.score), 'author': mark.author.get_full_name(),
                                 'reason': mark.reason, 'created_at': mark.created_at,
                                 'approval_status': mark.approval_status}
                                for mark in history],
                    'evidence': [{
                        'id': entry.pk, 'title': entry.title,
                        'files': [{'id': item.pk, 'name': item.file_name, 'url': f'/learning/portfolio/files/{item.pk}/'}
                                  for item in entry.files.all()],
                        'criteria': [criterion_data(item) for item in entry.criteria.all()],
                        'reviewed_criteria': [
                            criterion_data(item) for review in entry.reviews.all() for item in review.criteria.all()
                        ],
                    } for entry in linked],
                })
            result.append({
                'id': student.pk, 'name': student.user.get_full_name(), 'admission_number': student.admission_number,
                'records': records,
                'evidence': [{
                    'id': entry.pk, 'title': entry.title, 'assessment': entry.assessment_id,
                    'criteria': [criterion_data(item) for item in entry.criteria.all()],
                } for entry in student_evidence],
            })
        return Response({
            'criteria': [criterion_data(item) for item in criteria],
            'assessments': [assessment_data(item) for item in assessments],
            'students': result,
        })

    def post(self, request, schedule_id, unit_id):
        if request.user.role_name not in ('TRAINER', 'HOD'):
            raise PermissionDenied('Only assigned teaching staff can create assessments.')
        schedule, unit = workspace(request.user, schedule_id, unit_id)
        serializer = AssessmentInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        criterion_ids = serializer.validated_data.pop('criteria')
        criteria = list(PerformanceCriterion.objects.filter(unit=unit, pk__in=criterion_ids))
        if len(criteria) != len(criterion_ids):
            raise serializers.ValidationError({'criteria': 'Select only criteria configured for this unit.'})
        try:
            with transaction.atomic():
                assessment = UnitAssessment.objects.create(
                    schedule=schedule, unit=unit, created_by=request.user, **serializer.validated_data,
                )
                assessment.criteria.set(criteria)
        except IntegrityError:
            if UnitAssessment.objects.filter(schedule=schedule, unit=unit, title__iexact=serializer.validated_data['title']).exists():
                raise serializers.ValidationError({'title': 'An assessment with this title already exists in this class and unit.'})
            raise
        return Response(assessment_data(assessment), status=status.HTTP_201_CREATED)


class UnitAssessmentMarkView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, schedule_id, unit_id, assessment_id):
        if request.user.role_name not in ('TRAINER', 'HOD'):
            raise PermissionDenied('Only assigned teaching staff can record marks.')
        schedule, unit = workspace(request.user, schedule_id, unit_id)
        serializer = MarkInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data
        student = get_object_or_404(enrolled_students(schedule, unit), pk=values['student'])
        with transaction.atomic():
            assessment = get_object_or_404(
                UnitAssessment.objects.select_for_update(), pk=assessment_id, schedule=schedule, unit=unit,
            )
            if values['score'] > assessment.max_score:
                raise serializers.ValidationError({'score': 'Score cannot exceed the assessment maximum.'})
            if below_attendance_threshold(schedule, student):
                raise serializers.ValidationError({
                    'student': f'Attendance is below the class threshold of {schedule.class_group.attendance_threshold_percent}%.'
                })
            if assessment.marks.filter(student=student).exists() and not values.get('reason'):
                raise serializers.ValidationError({'reason': 'A reason is required when correcting a mark.'})
            UnitAssessmentMark.objects.create(
                assessment=assessment, student=student, score=values['score'],
                reason=values.get('reason', ''), author=request.user,
                approval_status='PENDING_APPROVAL',
            )
        return Response({'detail': 'Mark recorded.'}, status=status.HTTP_201_CREATED)


class UnitAssessmentBulkMarkView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, schedule_id, unit_id, assessment_id):
        if request.user.role_name not in ('TRAINER', 'HOD'):
            raise PermissionDenied('Only assigned teaching staff can record marks.')
        schedule, unit = workspace(request.user, schedule_id, unit_id)
        serializer = BulkMarkInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        assessment = get_object_or_404(
            UnitAssessment.objects.select_for_update(),
            pk=assessment_id,
            schedule=schedule,
            unit=unit,
        )
        students = {student.pk: student for student in enrolled_students(schedule, unit)}
        seen = set()
        created = 0
        corrected = 0
        with transaction.atomic():
            for row in serializer.validated_data['rows']:
                try:
                    student_id = int(row['student'])
                    score = Decimal(str(row['score']))
                    reason = str(row.get('reason', '')).strip()
                except (KeyError, TypeError, ValueError):
                    raise serializers.ValidationError({'rows': 'Each row requires a student and score.'})
                if student_id not in students:
                    raise serializers.ValidationError({'student': f'Student {student_id} is not enrolled in this unit.'})
                if student_id in seen:
                    raise serializers.ValidationError({'student': f'Duplicate mark row for student {student_id}.'})
                seen.add(student_id)
                if score < 0 or score > assessment.max_score:
                    raise serializers.ValidationError({'score': f'Score for student {student_id} must be between 0 and {assessment.max_score}.'})
                student = students[student_id]
                if below_attendance_threshold(schedule, student):
                    raise serializers.ValidationError({
                        'student': f'Student {student_id} is below the class attendance threshold.'
                    })
                existing = assessment.marks.filter(student=student).exists()
                if existing and not reason:
                    raise serializers.ValidationError({'reason': f'A correction reason is required for student {student_id}.'})
                UnitAssessmentMark.objects.create(
                    assessment=assessment,
                    student=student,
                    score=score,
                    reason=reason,
                    author=request.user,
                    approval_status='PENDING_APPROVAL',
                )
                if existing:
                    corrected += 1
                else:
                    created += 1
        return Response({
            'detail': 'Class marks recorded.',
            'created': created,
            'corrected': corrected,
            'status': 'PENDING_APPROVAL',
        }, status=status.HTTP_201_CREATED)


class UnitAssessmentModerationView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, schedule_id, unit_id, assessment_id):
        schedule, unit = workspace(request.user, schedule_id, unit_id)
        assessment = get_object_or_404(
            UnitAssessment.objects.select_for_update(),
            pk=assessment_id, schedule=schedule, unit=unit,
        )
        action = str(request.data.get('action', '')).upper()
        if action not in ('SUBMIT', 'APPROVE', 'REVISION_REQUIRED'):
            raise serializers.ValidationError({'action': 'Action must be SUBMIT, APPROVE, or REVISION_REQUIRED.'})
        if action == 'SUBMIT':
            if request.user.role_name not in ('TRAINER', 'HOD'):
                raise PermissionDenied('Only assigned trainers or HODs may submit assessments.')
            assessment.moderation_status = 'SUBMITTED'
        else:
            if request.user.role_name != 'HOD':
                raise PermissionDenied('Only the assigned HOD may approve or return assessments.')
            if assessment.moderation_status != 'SUBMITTED':
                raise serializers.ValidationError({'action': 'Submit the assessment for moderation first.'})
            assessment.moderation_status = 'APPROVED' if action == 'APPROVE' else 'REVISION_REQUIRED'
            assessment.moderated_by = request.user
            assessment.moderated_at = timezone.now()
            assessment.moderation_note = str(request.data.get('moderation_note', '')).strip()
        assessment.save(update_fields=[
            'moderation_status', 'moderated_by', 'moderated_at', 'moderation_note'
        ] if action != 'SUBMIT' else ['moderation_status'])
        return Response(assessment_data(assessment))


class UnitAssessmentMarkApprovalView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, schedule_id, unit_id, assessment_id, mark_id):
        if request.user.role_name != 'HOD':
            raise PermissionDenied('Only the assigned HOD may approve marks.')
        schedule, unit = workspace(request.user, schedule_id, unit_id)
        mark = get_object_or_404(
            UnitAssessmentMark.objects.select_for_update(),
            pk=mark_id, assessment_id=assessment_id,
            assessment__schedule=schedule, assessment__unit=unit,
        )
        action = str(request.data.get('action', '')).upper()
        if action not in ('APPROVE', 'REJECT'):
            raise serializers.ValidationError({'action': 'Action must be APPROVE or REJECT.'})
        mark.approval_status = 'APPROVED' if action == 'APPROVE' else 'REJECTED'
        mark.approved_by = request.user
        mark.approved_at = timezone.now()
        mark.save(update_fields=['approval_status', 'approved_by', 'approved_at'])
        return Response({'detail': f'Mark {action.lower()}d.', 'approval_status': mark.approval_status})


class PracticalObservationView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, schedule_id, unit_id, assessment_id, student_id):
        if request.user.role_name not in ('TRAINER', 'HOD'):
            raise PermissionDenied('Only assigned teaching staff can record practical observations.')
        schedule, unit = workspace(request.user, schedule_id, unit_id)
        assessment = get_object_or_404(
            UnitAssessment, pk=assessment_id, schedule=schedule, unit=unit, is_practical=True,
        )
        student = get_object_or_404(enrolled_students(schedule, unit), pk=student_id)
        observation, _ = PracticalObservation.objects.get_or_create(
            assessment=assessment, student=student,
        )
        checklist = request.data.get('checklist')
        if isinstance(checklist, dict):
            observation.checklist = checklist
        observation.assessor_comments = str(request.data.get('assessor_comments', observation.assessor_comments)).strip()
        observation.assessor_signature = str(request.data.get('assessor_signature', '')).strip()
        observation.student_signature = str(request.data.get('student_signature', '')).strip()
        observation.hod_signature = str(request.data.get('hod_signature', '')).strip()
        result = str(request.data.get('result', observation.result)).upper()
        if result not in ('NOT_ASSESSED', 'COMPETENT', 'NOT_YET_COMPETENT'):
            raise serializers.ValidationError({'result': 'Invalid practical result.'})
        observation.result = result
        now = timezone.now()
        if observation.assessor_signature:
            observation.assessor_signed_at = now
        if observation.student_signature:
            observation.student_signed_at = now
        if observation.hod_signature:
            if request.user.role_name != 'HOD':
                raise serializers.ValidationError({'hod_signature': 'Only an HOD can add the HOD signature.'})
            observation.hod_signed_at = now
        observation.save()
        return Response({
            'id': observation.pk,
            'result': observation.result,
            'checklist': observation.checklist,
            'assessor_signature': observation.assessor_signature,
            'student_signature': observation.student_signature,
            'hod_signature': observation.hod_signature,
        }, status=status.HTTP_200_OK)


class AssessmentEvidenceLinkView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, schedule_id, unit_id):
        if request.user.role_name != 'STUDENT':
            raise PermissionDenied('Only students can link their own evidence.')
        schedule, unit = workspace(request.user, schedule_id, unit_id)
        serializer = EvidenceLinkInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        student = student_profile(request.user)
        entry = get_object_or_404(
            PortfolioEntry, pk=serializer.validated_data['entry'], student=student, schedule=schedule, unit=unit,
        )
        assessment_id = serializer.validated_data['assessment']
        criterion_ids = serializer.validated_data['criteria']
        if assessment_id is None:
            if criterion_ids:
                raise serializers.ValidationError({'criteria': 'Choose an assessment before linking criteria.'})
            assessment = None
        else:
            assessment = get_object_or_404(
                UnitAssessment.objects.prefetch_related('criteria'), pk=assessment_id,
                schedule=schedule, unit=unit,
            )
            allowed = set(assessment.criteria.values_list('pk', flat=True))
            if len(set(criterion_ids)) != len(criterion_ids) or not set(criterion_ids).issubset(allowed):
                raise serializers.ValidationError({'criteria': 'Choose criteria covered by the selected assessment.'})
        entry.assessment = assessment
        entry.save(update_fields=['assessment'])
        entry.criteria.set(criterion_ids)
        return Response({'detail': 'Evidence link updated.'})
