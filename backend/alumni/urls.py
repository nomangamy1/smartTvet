from django.urls import path
from .views import (
    AlumniListView, EmploymentHistoryView, JobRecommendationsView,
    MyAlumniProfileView, PrincipalCompletionRegistryView,
    RegistrarAlumniRegistryView, JobApplicationView,
)

urlpatterns = [
    path('profile/', MyAlumniProfileView.as_view(), name='my-alumni-profile'),
    path('jobs/', JobRecommendationsView.as_view(), name='job-recommendations'),
    path('jobs/<int:pk>/apply/', JobApplicationView.as_view(), name='job-application'),
    path('alumni/', AlumniListView.as_view(), name='alumni-list'),
    path('principal/completions/', PrincipalCompletionRegistryView.as_view(), name='principal-completion-registry'),
    path('registrar/', RegistrarAlumniRegistryView.as_view(), name='registrar-alumni-registry'),
    path('employment/', EmploymentHistoryView.as_view(), name='alumni-employment-history'),
]
