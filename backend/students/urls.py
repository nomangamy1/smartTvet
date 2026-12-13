from django.urls import path
from .registrar_views import (
    ApplicationActionView,
    ApplicationDetailView,
    ApplicationListView,
)
from .views import (
    DirectStudentSignupView,
    RegistrationOptionsView,
    StudentApplicationStatusView,
    StudentListView,
    StudentMeView,
    VerifyStudentAccountView,
)

urlpatterns = [
    path('', StudentListView.as_view(), name='student-list'),
    path('registration-options/', RegistrationOptionsView.as_view(), name='student-registration-options'),
    path('register/direct/', DirectStudentSignupView.as_view(), name='student-direct-signup'),
    path('verify/', VerifyStudentAccountView.as_view(), name='student-verify'),
    path('me/', StudentMeView.as_view(), name='student-me'),
    path('application-status/', StudentApplicationStatusView.as_view(), name='student-application-status'),
    path('applications/', ApplicationListView.as_view(), name='student-application-list'),
    path('applications/<int:pk>/', ApplicationDetailView.as_view(), name='student-application-detail'),
    path(
        'applications/<int:pk>/<str:action>/',
        ApplicationActionView.as_view(),
        name='student-application-action',
    ),
]
