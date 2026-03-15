# students/CourseEnrollment/urls.py  (actual endpoints)
from django.urls import path
from .views import (
    StudentSelfRegisterView,
    StudentProfileView,
    StudentDetailView,
    StudentListView,
    AIPlacementView,
)

urlpatterns = [
    # Self-registration (public)
    path('register/',                    StudentSelfRegisterView.as_view(), name='student-register'),
    # AI placement — called during registration step 3
    path('ai-placement/',               AIPlacementView.as_view(),         name='ai-placement'),
    # Authenticated student views their own profile
    path('me/',                         StudentProfileView.as_view(),       name='student-me'),
    # Staff views
    path('',                            StudentListView.as_view(),          name='student-list'),
    path('<str:admission_number>/',     StudentDetailView.as_view(),        name='student-detail'),
]