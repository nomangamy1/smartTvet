from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import permissions
from django.apps import apps
from .serializers import DashboardSummarySerializer

class DashboardSummaryView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        Student = apps.get_model('students', 'StudentProfile')
        Programme = apps.get_model('programmes', 'Programme')
        Department = apps.get_model('programmes', 'Department')

        data = {
            'total_students': Student.objects.count(),
            'active_programmes': Programme.objects.count(),
            'total_departments': Department.objects.count(),
        }
        serializer = DashboardSummarySerializer(data)
        return Response(serializer.data)
