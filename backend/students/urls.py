from django.urls import path
from .views import DirectStudentSignupView, VerifyStudentAccountView

urlpatterns = [
    path('register/direct/', DirectStudentSignupView.as_view(), name='student-direct-signup'),
    path('register/verify/', VerifyStudentAccountView.as_view(), name='student-verify-account'),
]
