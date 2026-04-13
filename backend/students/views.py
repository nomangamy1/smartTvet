from rest_framework.views import APIView
from rest_framework.response import Response
from .models import StudentProfile

class StudentStatsView(APIView):
    def get(self, request):
        return Response({
            "total": StudentProfile.objects.count(),
            "active": StudentProfile.objects.filter(status='ACTIVE').count(),
            "pending": StudentProfile.objects.filter(status='PENDING').count(),
            "graduated": StudentProfile.objects.filter(status='GRADUATED').count(),
            "deferred": StudentProfile.objects.filter(status='DEFERRED').count(),
        })
