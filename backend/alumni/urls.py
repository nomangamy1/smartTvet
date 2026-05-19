from django.urls import path
from .views import JobRecommendationsView, AlumniListView, MyAlumniProfileView

urlpatterns = [
    path('profile/', MyAlumniProfileView.as_view(), name='my-alumni-profile'),
    path('jobs/', JobRecommendationsView.as_view(), name='job-recommendations'),
    path('alumni/', AlumniListView.as_view(), name='alumni-list'),
]
