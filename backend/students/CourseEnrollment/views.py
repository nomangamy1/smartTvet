from rest_framework import generics
from students.models import StudentProfile
from .models import Enrollment
from .serializers import StudentProfileSerializer, EnrollmentSerializer

class StudentListView(generics.ListAPIView):
    queryset = StudentProfile.objects.all()
    serializer_class = StudentProfileSerializer

class EnrollmentListView(generics.ListCreateAPIView):
    queryset = Enrollment.objects.all()
    serializer_class = EnrollmentSerializer
