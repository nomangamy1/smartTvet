from django.urls import path
from .views import DashboardSummaryView, UnavailableAnalyticsView

urlpatterns = [
    # Master KPI scorecard (fast — one call loads the top row)
    path('summary/',    DashboardSummaryView.as_view(),    name='analytics-summary'),
    # Section drilldowns
    path('enrolment/',  UnavailableAnalyticsView.as_view(), name='analytics-enrolment'),
    path('finance/',    UnavailableAnalyticsView.as_view(), name='analytics-finance'),
    path('attendance/', UnavailableAnalyticsView.as_view(), name='analytics-attendance'),
    path('assessment/', UnavailableAnalyticsView.as_view(), name='analytics-assessment'),
    path('workshop/',   UnavailableAnalyticsView.as_view(), name='analytics-workshop'),
]