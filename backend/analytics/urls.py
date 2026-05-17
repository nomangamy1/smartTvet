from django.urls import path
from .views import (
    DashboardSummaryView,
    EnrolmentTrendsView,
    FinanceSummaryView,
    AttendanceSummaryView,
    AssessmentSummaryView,
    WorkshopSummaryView,
)

urlpatterns = [
    # Master KPI scorecard (fast — one call loads the top row)
    path('summary/',    DashboardSummaryView.as_view(),    name='analytics-summary'),
    # Section drilldowns
    path('enrolment/',  EnrolmentTrendsView.as_view(),     name='analytics-enrolment'),
    path('finance/',    FinanceSummaryView.as_view(),       name='analytics-finance'),
    path('attendance/', AttendanceSummaryView.as_view(),    name='analytics-attendance'),
    path('assessment/', AssessmentSummaryView.as_view(),    name='analytics-assessment'),
    path('workshop/',   WorkshopSummaryView.as_view(),      name='analytics-workshop'),
]