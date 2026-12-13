from rest_framework import generics, status, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.http import FileResponse
from django.db.models import Exists, F, OuterRef, Q
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied

from .models import CompetencyUnit, Assessment, Evidence, SkillGapFlag
from .serializers import (
    CompetencyUnitSerializer,
    AssessmentSerializer,
    AssessmentListSerializer,
    SubmitAssessmentSerializer,
    EvidenceSerializer,
    SkillGapFlagSerializer,
)
from ai_engine.predictors.skill_gap import get_student_competency_summary
from programmes.hod_views import hod_department


def visible_assessments(user):
    qs = Assessment.objects.select_related('student__user', 'competency_unit__unit', 'trainer')
    if user.role_name == 'STUDENT':
        return qs.filter(student__user=user)
    if user.role_name == 'TRAINER':
        from employment.teaching_access import trainer_assignments
        assignments = trainer_assignments(user).filter(
            schedule__class_group_id=OuterRef('student__class_group_id'),
            unit_id=OuterRef('competency_unit__unit_id'),
        )
        return qs.filter(trainer=user).filter(Exists(assignments))
    if user.role_name == 'HOD':
        return qs.filter(student__programme__department__staff_department=hod_department(user))
    if user.role_name in ('PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR'):
        return qs
    return qs.none()


def visible_skill_gaps(user):
    qs = SkillGapFlag.objects.select_related('student__user', 'competency_unit__unit')
    if user.role_name == 'STUDENT':
        return qs.filter(student__user=user)
    if user.role_name == 'TRAINER':
        raise PermissionDenied('Skill-gap reports are unavailable to trainers until they can be scoped to assigned units.')
    if user.role_name == 'HOD':
        return qs.filter(student__programme__department__staff_department=hod_department(user))
    if user.role_name in ('PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR'):
        return qs
    return qs.none()


class IsTrainerOrAbove(permissions.BasePermission):
    ALLOWED = ['PRINCIPAL', 'TRAINER', 'HOD', 'REGISTRAR']

    def has_permission(self, request, view):
        return (
            request.user.is_authenticated and
            request.user.role and
            request.user.role.name in self.ALLOWED
        )


# ── Competency Units ──────────────────────────────────────────

class CompetencyUnitListView(generics.ListAPIView):
    """List all competency units — trainers and students."""
    serializer_class = CompetencyUnitSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = CompetencyUnit.objects.select_related(
            'unit__programme'
        ).prefetch_related('criteria')
        if self.request.user.role_name == 'HOD':
            qs = qs.filter(unit__programme__department__staff_department=hod_department(self.request.user))
        elif self.request.user.role_name == 'TRAINER':
            from employment.teaching_access import trainer_assignments
            qs = qs.filter(unit_id__in=trainer_assignments(self.request.user).values('unit_id'))

        programme_id = self.request.query_params.get('programme')
        if programme_id:
            qs = qs.filter(unit__programme_id=programme_id)
        return qs


class CompetencyUnitDetailView(generics.RetrieveAPIView):
    serializer_class = CompetencyUnitSerializer
    permission_classes = [permissions.IsAuthenticated]
    def get_queryset(self):
        qs = CompetencyUnit.objects.prefetch_related('criteria')
        if self.request.user.role_name == 'HOD':
            qs = qs.filter(unit__programme__department__staff_department=hod_department(self.request.user))
        elif self.request.user.role_name == 'TRAINER':
            from employment.teaching_access import trainer_assignments
            qs = qs.filter(unit_id__in=trainer_assignments(self.request.user).values('unit_id'))
        return qs


# ── Assessments ───────────────────────────────────────────────

class SubmitAssessmentView(APIView):
    """
    POST /api/competency/assessments/submit/
    Trainer submits full assessment + rubric scores in one call.
    AI skill gap detection runs automatically.
    """
    permission_classes = [IsTrainerOrAbove]

    def post(self, request):
        serializer = SubmitAssessmentSerializer(
            data=request.data,
            context={'request': request}
        )
        if serializer.is_valid():
            assessment = serializer.save()
            return Response({
                'message': 'Assessment submitted successfully.',
                'assessment_id': assessment.id,
                'total_score': assessment.total_score,
                'is_competent': assessment.is_competent,
                'result': 'COMPETENT ✓' if assessment.is_competent else 'NOT YET COMPETENT',
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class AssessmentListView(generics.ListAPIView):
    """
    GET /api/competency/assessments/
    Trainers see all, students see only their own.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get_serializer_class(self):
        return AssessmentListSerializer

    def get_queryset(self):
        user = self.request.user
        qs = visible_assessments(user)

        # Filters
        unit_id = self.request.query_params.get('unit')
        if unit_id:
            qs = qs.filter(competency_unit__unit_id=unit_id)

        student_id = self.request.query_params.get('student')
        if student_id:
            qs = qs.filter(student_id=student_id)

        return qs.order_by('-assessment_date')


class AssessmentDetailView(generics.RetrieveAPIView):
    serializer_class = AssessmentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return visible_assessments(self.request.user).prefetch_related(
            'rubric_scores__criteria', 'evidence'
        )


class ApproveAssessmentView(APIView):
    """HOD/Principal approves a submitted assessment."""
    permission_classes = [IsTrainerOrAbove]

    def post(self, request, pk):
        if request.user.role_name not in ('HOD', 'PRINCIPAL', 'REGISTRAR'):
            return Response({'error': 'Only an HOD or management may approve an assessment.'}, status=403)
        assessment = get_object_or_404(visible_assessments(request.user), pk=pk)
        if assessment.status != 'SUBMITTED':
            return Response(
                {'error': 'Only submitted assessments can be approved.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        assessment.status = 'APPROVED'
        assessment.reviewed_by = request.user
        assessment.reviewed_at = timezone.now()
        assessment.moderation_note = str(request.data.get('moderation_note', '')).strip()
        assessment.save(update_fields=['status', 'reviewed_by', 'reviewed_at', 'moderation_note'])
        return Response({'message': 'Assessment approved.', 'id': assessment.id})


class RetakeRequestView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        assessment = get_object_or_404(visible_assessments(request.user), pk=pk)
        if request.user.role_name != 'STUDENT' or assessment.student.user_id != request.user.id:
            return Response({'error': 'Only the assessed student can request a retake.'}, status=403)
        reason = str(request.data.get('reason', '')).strip()
        if not reason:
            return Response({'error': 'A reason is required.'}, status=400)
        assessment.retake_status = 'REQUESTED'
        assessment.retake_reason = reason
        assessment.reviewed_by = None
        assessment.reviewed_at = None
        assessment.save(update_fields=['retake_status', 'retake_reason', 'reviewed_by', 'reviewed_at'])
        return Response({'message': 'Retake request submitted.', 'retake_status': assessment.retake_status})


class RetakeDecisionView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        if request.user.role_name not in ('HOD', 'PRINCIPAL', 'REGISTRAR'):
            return Response({'error': 'Only HOD or management can decide retake requests.'}, status=403)
        assessment = get_object_or_404(visible_assessments(request.user), pk=pk)
        decision = str(request.data.get('decision', '')).upper()
        if decision not in ('APPROVED', 'REJECTED'):
            return Response({'error': 'Decision must be APPROVED or REJECTED.'}, status=400)
        if assessment.retake_status != 'REQUESTED':
            return Response({'error': 'This assessment has no pending retake request.'}, status=400)
        assessment.retake_status = decision
        assessment.reviewed_by = request.user
        assessment.reviewed_at = timezone.now()
        assessment.moderation_note = str(request.data.get('moderation_note', '')).strip()
        assessment.save(update_fields=['retake_status', 'reviewed_by', 'reviewed_at', 'moderation_note'])
        return Response({'message': f'Retake request {decision.lower()}.', 'retake_status': assessment.retake_status})


# ── Evidence ──────────────────────────────────────────────────

class EvidenceUploadView(generics.CreateAPIView):
    """
    POST /api/competency/assessments/<id>/evidence/
    Upload evidence file for an assessment.
    """
    serializer_class = EvidenceSerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        assessment = get_object_or_404(visible_assessments(self.request.user), pk=self.kwargs['assessment_id'])
        serializer.save(
            assessment=assessment,
            uploaded_by=self.request.user
        )


class EvidenceFileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        evidence = get_object_or_404(Evidence, pk=pk, assessment__in=visible_assessments(request.user))
        if not evidence.file:
            return Response({'detail': 'Evidence file not found.'}, status=404)
        response = FileResponse(evidence.file.open('rb'), as_attachment=True)
        response['Cache-Control'] = 'private, no-store'
        return response


# ── Student Competency Summary ────────────────────────────────

class StudentCompetencySummaryView(APIView):
    """
    GET /api/competency/summary/me/          ← student's own
    GET /api/competency/summary/<student_id>/ ← trainer/principal views
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, student_id=None):
        from students.models import StudentProfile

        if student_id:
            if request.user.role_name == 'HOD':
                students = StudentProfile.objects.filter(programme__department__staff_department=hod_department(request.user))
            elif request.user.role_name == 'TRAINER':
                return Response({'detail': 'Trainer access to whole-student summaries is unavailable until it can be scoped to assigned units.'}, status=403)
            elif request.user.role_name in ('PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR'):
                students = StudentProfile.objects.all()
            else:
                students = StudentProfile.objects.filter(user=request.user)
            profile = get_object_or_404(students, pk=student_id)
        else:
            profile = get_object_or_404(StudentProfile, user=request.user)

        summary = get_student_competency_summary(profile)
        return Response(summary)


# ── Skill Gap Flags ───────────────────────────────────────────

class SkillGapListView(generics.ListAPIView):
    """
    GET /api/competency/skill-gaps/
    Trainers/Principal see all flags.
    Students see their own.
    """
    serializer_class = SkillGapFlagSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = visible_skill_gaps(user).filter(is_resolved=False)
        return qs.order_by('-created_at')


class ResolveSkillGapView(APIView):
    permission_classes = [IsTrainerOrAbove]

    def post(self, request, pk):
        from django.utils import timezone
        flag = get_object_or_404(visible_skill_gaps(request.user), pk=pk)
        flag.is_resolved = True
        flag.resolved_at = timezone.now()
        flag.save(update_fields=['is_resolved', 'resolved_at'])
        return Response({'message': 'Skill gap marked as resolved.'})


class HODStudentListView(generics.ListAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_serializer_class(self):
        from .serializers import HODStudentSerializer
        return HODStudentSerializer

    def get_queryset(self):
        from students.models import StudentProfile
        department = hod_department(self.request.user)
        students = StudentProfile.objects.filter(
            status='ACTIVE', programme__department__staff_department=department
        ).select_related('user', 'programme', 'class_group').order_by('admission_number')
        query = self.request.query_params.get('search', '').strip()
        if query:
            students = students.filter(
                Q(admission_number__icontains=query) | Q(user__first_name__icontains=query)
                | Q(user__last_name__icontains=query)
            )
        return students


class TrainerStudentListView(generics.ListAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_serializer_class(self):
        from .serializers import HODStudentSerializer
        return HODStudentSerializer

    def get_queryset(self):
        from employment.teaching_access import trainer_assignments
        from students.models import StudentProfile
        if self.request.user.role_name != 'TRAINER':
            raise PermissionDenied('Only trainers can view their assigned students.')
        assigned = trainer_assignments(self.request.user).filter(
            schedule__class_group_id=OuterRef('class_group_id'),
            schedule__student_declarations__student_id=OuterRef('pk'),
            schedule__student_declarations__declared_units=F('unit_id'),
        )
        return StudentProfile.objects.filter(status='ACTIVE').filter(Exists(assigned)).select_related(
            'user', 'programme', 'class_group',
        ).order_by('admission_number')


class HODStudentResultsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, student_id):
        from assessment.models import StudentResult
        from students.models import StudentProfile
        from .serializers import HODStudentSerializer

        department = hod_department(request.user)
        student = get_object_or_404(
            StudentProfile.objects.select_related('user', 'programme', 'class_group'),
            pk=student_id, status='ACTIVE', programme__department__staff_department=department,
        )
        assessments = visible_assessments(request.user).filter(student=student).order_by('-assessment_date', '-id')
        results = StudentResult.objects.filter(student=student, unit__programme=student.programme).select_related('unit', 'series').order_by('-series__year', 'unit__unit_code')
        return Response({
            'student': HODStudentSerializer(student).data,
            'competency_assessments': AssessmentListSerializer(assessments, many=True).data,
            'cdacc_results': [{
                'id': result.pk, 'unit_code': result.unit.unit_code, 'unit_name': result.unit.unit_name,
                'series': result.series.name, 'grade': result.grade, 'grade_display': result.get_grade_display(),
                'score': result.score, 'is_passing': result.is_passing,
            } for result in results],
        })