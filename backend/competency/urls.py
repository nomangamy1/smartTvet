from django.urls import path
from .views import (
    CompetencyUnitListView,
    CompetencyUnitDetailView,
    SubmitAssessmentView,
    AssessmentListView,
    AssessmentDetailView,
    ApproveAssessmentView,
    EvidenceUploadView,
    StudentCompetencySummaryView,
    SkillGapListView,
    ResolveSkillGapView,
)

urlpatterns = [
    # Competency Units
    path('units/', CompetencyUnitListView.as_view(), name='competency-unit-list'),
    path('units/<int:pk>/', CompetencyUnitDetailView.as_view(), name='competency-unit-detail'),

    # Assessments
    path('assessments/', AssessmentListView.as_view(), name='assessment-list'),
    path('assessments/submit/', SubmitAssessmentView.as_view(), name='assessment-submit'),
    path('assessments/<int:pk>/', AssessmentDetailView.as_view(), name='assessment-detail'),
    path('assessments/<int:pk>/approve/', ApproveAssessmentView.as_view(), name='assessment-approve'),
    path('assessments/<int:assessment_id>/evidence/', EvidenceUploadView.as_view(), name='evidence-upload'),

    # Student competency summary
    path('summary/me/', StudentCompetencySummaryView.as_view(), name='competency-summary-me'),
    path('summary/<int:student_id>/', StudentCompetencySummaryView.as_view(), name='competency-summary-student'),

    # AI Skill Gaps
    path('skill-gaps/', SkillGapListView.as_view(), name='skill-gap-list'),
    path('skill-gaps/<int:pk>/resolve/', ResolveSkillGapView.as_view(), name='skill-gap-resolve'),
]