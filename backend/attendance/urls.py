from django.urls import path
from .views import (
    SessionListCreateView, SessionDetailView, SessionRosterView, CheckInWindowView, StudentCheckInView,
    TeachingOptionsView, HODAttendanceView,
    BulkMarkAttendanceView,
    StudentAttendanceSummaryView,
    InterventionLogView,
    DropoutRiskListView,
    DropoutRiskSummaryView,
    RecalculateRiskView,
    MyDropoutRiskView,
    MyAttendanceSessionsView,
    SessionStatusView,
    TrainerAccountabilitySummaryView,
    LessonIssueView,
    LessonIssueReviewView,
)

urlpatterns = [
    # Sessions
    path('sessions/', SessionListCreateView.as_view(), name='session-list'),
    path('sessions/<int:pk>/', SessionDetailView.as_view(), name='session-detail'),
    path('sessions/<int:session_id>/status/', SessionStatusView.as_view(), name='session-status'),
    path('trainer-accountability/', TrainerAccountabilitySummaryView.as_view(), name='trainer-accountability'),
    path('lesson-issues/', LessonIssueView.as_view(), name='lesson-issues'),
    path('lesson-issues/<int:issue_id>/review/', LessonIssueReviewView.as_view(), name='lesson-issue-review'),
    path('sessions/<int:session_id>/roster/', SessionRosterView.as_view(), name='session-roster'),
    path('sessions/<int:session_id>/check-in-window/', CheckInWindowView.as_view(), name='check-in-window'),
    path('check-in/', StudentCheckInView.as_view(), name='student-check-in'),
    path('teaching-options/', TeachingOptionsView.as_view(), name='teaching-options'),
    path('department/', HODAttendanceView.as_view(), name='hod-attendance'),

    # Mark attendance
    path('mark/', BulkMarkAttendanceView.as_view(), name='bulk-attendance'),

    # Student summary
    path('summary/me/', StudentAttendanceSummaryView.as_view(), name='attendance-summary-me'),
    path('summary/<int:student_id>/', StudentAttendanceSummaryView.as_view(), name='attendance-summary-student'),

    # Dropout risk
    path('my-risk/', MyDropoutRiskView.as_view(), name='my-dropout-risk'),
    path('my-sessions/', MyAttendanceSessionsView.as_view(), name='my-attendance-sessions'),
    path('dropout-risk/', DropoutRiskListView.as_view(), name='dropout-risk-list'),
    path('dropout-risk/summary/', DropoutRiskSummaryView.as_view(), name='dropout-risk-summary'),
    path('dropout-risk/<int:student_id>/recalculate/', RecalculateRiskView.as_view(), name='dropout-risk-recalculate'),

    # Interventions
    path('interventions/', InterventionLogView.as_view(), name='intervention-list'),
]