from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import permissions
from students.models import Student
from programmes.models import Programme, Department
from .serializers import DashboardSummarySerializer

class DashboardSummaryView(APIView):
    permission_classes = [permissions.AllowAny]  # Temporary for testing

    def get(self, request):
        data = {
            'total_students': Student.objects.count(),
            'active_programmes': Programme.objects.count(),
            'total_departments': Department.objects.count(),
        }
        serializer = DashboardSummarySerializer(data)
        return Response(serializer.data)
