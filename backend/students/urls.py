# students/urls.py — top-level router
# Pulls in URLs from the CourseEnrollment sub-app
from django.urls import path, include

urlpatterns = [
    path('', include('students.CourseEnrollment.urls')),
]