from django.urls import path

from .learning_views import (
    SubmissionCreateView, SubmissionFeedbackView, SubmissionFileView,
    TaskCreateView, TaskDetailView, WorkspaceDetailView, WorkspaceListView,
)
from .learning_plan_views import LearningPlanView, SessionPlanApproveView
from .portfolio_views import (
    PortfolioFileView, PortfolioHistoryView, PortfolioListCreateView, PortfolioReviewView, PortfolioSearchView,
    PortfolioClassSummaryView, UnitCompletionView,
)
from .unit_assessment_views import (
    AssessmentEvidenceLinkView, PracticalObservationView,
    UnitAssessmentBulkMarkView,
    UnitAssessmentMarkApprovalView, UnitAssessmentMarkView,
    UnitAssessmentModerationView, UnitAssessmentsView,
)

urlpatterns = [
    path('workspaces/', WorkspaceListView.as_view(), name='learning-workspaces'),
    path('workspaces/<int:schedule_id>/<int:unit_id>/', WorkspaceDetailView.as_view(), name='learning-workspace'),
    path('tasks/', TaskCreateView.as_view(), name='learning-task-create'),
    path('tasks/<int:pk>/', TaskDetailView.as_view(), name='learning-task-detail'),
    path('tasks/<int:pk>/submissions/', SubmissionCreateView.as_view(), name='learning-submission-create'),
    path('submissions/<int:pk>/feedback/', SubmissionFeedbackView.as_view(), name='learning-feedback'),
    path('submissions/<int:pk>/file/', SubmissionFileView.as_view(), name='learning-submission-file'),
    path('workspaces/<int:schedule_id>/<int:unit_id>/portfolio/', PortfolioListCreateView.as_view(), name='portfolio-list'),
    path('workspaces/<int:schedule_id>/<int:unit_id>/completion/', UnitCompletionView.as_view(), name='unit-completion'),
    path('workspaces/<int:schedule_id>/<int:unit_id>/learning-plan/', LearningPlanView.as_view(), name='learning-plan'),
    path('workspaces/<int:schedule_id>/<int:unit_id>/session-plans/<int:pk>/approve/', SessionPlanApproveView.as_view(), name='session-plan-approve'),
    path('workspaces/<int:schedule_id>/<int:unit_id>/portfolio-summary/', PortfolioClassSummaryView.as_view(), name='portfolio-class-summary'),
    path('workspaces/<int:schedule_id>/<int:unit_id>/assessments/', UnitAssessmentsView.as_view(), name='unit-assessments'),
    path('workspaces/<int:schedule_id>/<int:unit_id>/assessments/<int:assessment_id>/marks/', UnitAssessmentMarkView.as_view(), name='unit-assessment-mark'),
    path('workspaces/<int:schedule_id>/<int:unit_id>/assessments/<int:assessment_id>/marks/bulk/', UnitAssessmentBulkMarkView.as_view(), name='unit-assessment-mark-bulk'),
    path('workspaces/<int:schedule_id>/<int:unit_id>/assessments/<int:assessment_id>/moderation/', UnitAssessmentModerationView.as_view(), name='unit-assessment-moderation'),
    path('workspaces/<int:schedule_id>/<int:unit_id>/assessments/<int:assessment_id>/marks/<int:mark_id>/approval/', UnitAssessmentMarkApprovalView.as_view(), name='unit-assessment-mark-approval'),
    path('workspaces/<int:schedule_id>/<int:unit_id>/assessments/<int:assessment_id>/practical/<int:student_id>/', PracticalObservationView.as_view(), name='practical-observation'),
    path('workspaces/<int:schedule_id>/<int:unit_id>/assessment-evidence/', AssessmentEvidenceLinkView.as_view(), name='assessment-evidence-link'),
    path('portfolio/', PortfolioHistoryView.as_view(), name='portfolio-history'),
    path('portfolio/search/', PortfolioSearchView.as_view(), name='portfolio-search'),
    path('portfolio/<int:pk>/reviews/', PortfolioReviewView.as_view(), name='portfolio-review'),
    path('portfolio/files/<int:pk>/', PortfolioFileView.as_view(), name='portfolio-file'),
]
