from django.urls import path, include
from .CourseEnrollment.views import StudentListView
from .CourseEnrollment.registration_views import FullRegistrationView

urlpatterns = [
    path('list/', StudentListView.as_view(), name='student-list'),
    path('register/', FullRegistrationView.as_view(), name='student-registration'),
]
