from django.urls import path
from .views import AIAdvisorView, TelemetryView

urlpatterns = [
    path('advisor/', AIAdvisorView.as_view(), name='ai-advisor'),
    path('telemetry/', TelemetryView.as_view(), name='ai-telemetry'),
]