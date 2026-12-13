from django.urls import path
from .views import (
    CompetencyUnitListView,
    CompetencyUnitDetailView,
    SubmitAssessmentView,
    AssessmentListView,
    AssessmentDetailView,
    ApproveAssessmentView,
    RetakeRequestView,
    RetakeDecisionView,
    EvidenceUploadView,
    EvidenceFileView,
    StudentCompetencySummaryView,
    SkillGapListView,
    ResolveSkillGapView,
    HODStudentListView, HODStudentResultsView, TrainerStudentListView,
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
    path('assessments/<int:pk>/retake/request/', RetakeRequestView.as_view(), name='assessment-retake-request'),
    path('assessments/<int:pk>/retake/decision/', RetakeDecisionView.as_view(), name='assessment-retake-decision'),
    path('assessments/<int:assessment_id>/evidence/', EvidenceUploadView.as_view(), name='evidence-upload'),
    path('evidence/<int:pk>/file/', EvidenceFileView.as_view(), name='evidence-file'),

    # Student competency summary
    path('summary/me/', StudentCompetencySummaryView.as_view(), name='competency-summary-me'),
    path('summary/<int:student_id>/', StudentCompetencySummaryView.as_view(), name='competency-summary-student'),

    # AI Skill Gaps
    path('skill-gaps/', SkillGapListView.as_view(), name='skill-gap-list'),
    path('skill-gaps/<int:pk>/resolve/', ResolveSkillGapView.as_view(), name='skill-gap-resolve'),
    path('department/students/', HODStudentListView.as_view(), name='hod-student-list'),
    path('my-students/', TrainerStudentListView.as_view(), name='trainer-student-list'),
    path('department/students/<int:student_id>/results/', HODStudentResultsView.as_view(), name='hod-student-results'),
]