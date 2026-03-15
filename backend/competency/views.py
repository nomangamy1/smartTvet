from rest_framework import generics, status, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from django.shortcuts import get_object_or_404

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

        programme_id = self.request.query_params.get('programme')
        if programme_id:
            qs = qs.filter(unit__programme_id=programme_id)
        return qs


class CompetencyUnitDetailView(generics.RetrieveAPIView):
    serializer_class = CompetencyUnitSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = CompetencyUnit.objects.prefetch_related('criteria')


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
        qs = Assessment.objects.select_related(
            'student__user', 'competency_unit__unit', 'trainer'
        )
        if user.role and user.role.name == 'STUDENT':
            qs = qs.filter(student__user=user)
        elif user.role and user.role.name in ['TRAINER', 'HOD']:
            qs = qs.filter(trainer=user)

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
        return Assessment.objects.prefetch_related(
            'rubric_scores__criteria', 'evidence'
        ).select_related('student__user', 'competency_unit__unit', 'trainer')


class ApproveAssessmentView(APIView):
    """HOD/Principal approves a submitted assessment."""
    permission_classes = [IsTrainerOrAbove]

    def post(self, request, pk):
        assessment = get_object_or_404(Assessment, pk=pk)
        if assessment.status != 'SUBMITTED':
            return Response(
                {'error': 'Only submitted assessments can be approved.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        assessment.status = 'APPROVED'
        assessment.save(update_fields=['status'])
        return Response({'message': 'Assessment approved.', 'id': assessment.id})


# ── Evidence ──────────────────────────────────────────────────

class EvidenceUploadView(generics.CreateAPIView):
    """
    POST /api/competency/assessments/<id>/evidence/
    Upload evidence file for an assessment.
    """
    serializer_class = EvidenceSerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        assessment = get_object_or_404(Assessment, pk=self.kwargs['assessment_id'])
        serializer.save(
            assessment=assessment,
            uploaded_by=self.request.user
        )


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
            profile = get_object_or_404(StudentProfile, pk=student_id)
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
        qs = SkillGapFlag.objects.filter(is_resolved=False).select_related(
            'student__user', 'competency_unit__unit'
        )
        if user.role and user.role.name == 'STUDENT':
            qs = qs.filter(student__user=user)
        return qs.order_by('-created_at')


class ResolveSkillGapView(APIView):
    permission_classes = [IsTrainerOrAbove]

    def post(self, request, pk):
        from django.utils import timezone
        flag = get_object_or_404(SkillGapFlag, pk=pk)
        flag.is_resolved = True
        flag.resolved_at = timezone.now()
        flag.save(update_fields=['is_resolved', 'resolved_at'])
        return Response({'message': 'Skill gap marked as resolved.'})