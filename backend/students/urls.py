from django.urls import path
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .views import DirectStudentSignupView, VerifyStudentAccountView, ResendOTPView
from .registrar_views import RegistrarCreateStudentView
from .models import StudentProfile

class StudentMeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        try:
            profile = StudentProfile.objects.get(user=request.user)
            return Response({
                "full_name": f"{request.user.first_name} {request.user.last_name}".strip() or "TVET Scholar",
                "admission_number": profile.admission_number,
                "programme_name": profile.programme.name if profile.programme else "Diploma in Computer Science (CDACC)",
                "status": profile.status,
                "is_verified": profile.is_verified,
            })
        except StudentProfile.DoesNotExist:
            return Response({
                "full_name": "Staff / System Admin",
                "admission_number": "N/A",
                "programme_name": "Management Operations",
                "status": "STAFF"
            })

urlpatterns = [
    # Student self-registration (requires pre-allowance by Registrar)
    path('register/direct/', DirectStudentSignupView.as_view(), name='student-direct-signup'),
    # OTP verification after self-signup
    path('verify/', VerifyStudentAccountView.as_view(), name='student-verify'),
    # Resend OTP if expired
    path('resend-otp/', ResendOTPView.as_view(), name='student-resend-otp'),
    # Registrar creates a student account directly (prior/walk-in students)
    path('register/by-registrar/', RegistrarCreateStudentView.as_view(), name='student-registrar-create'),
    # Authenticated student info
    path('me/', StudentMeView.as_view(), name='student-me'),
]
