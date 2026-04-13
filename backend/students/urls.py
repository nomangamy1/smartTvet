from .CourseEnrollment.views import StudentListView
from rest_framework.routers import DefaultRouter
from django.urls import path
from .registrar_views import (
    ApplicationListView, 
    ApplicationDetailView, 
    BulkActivateView, 
    RegistrarAssessmentView,
    ApplicationActionView,
    AlumniListView
)


urlpatterns = [
    path("", StudentListView.as_view(), name="student-list"),
    path('applications/', ApplicationListView.as_view(), name='application-list'),
    path('applications/<int:pk>/', ApplicationDetailView.as_view(), name='application-detail'),
    path('applications/bulk-activate/', BulkActivateView.as_view(), name='bulk-activate'),
    path('applications/<int:pk>/<str:action>/', ApplicationActionView.as_view(), name='application-action'),
    path('assessment/', RegistrarAssessmentView.as_view(), name='registrar-assessment'),
    path('alumni/', AlumniListView.as_view(), name='alumni-list'),
]
