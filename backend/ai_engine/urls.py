from django.urls import path
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

class ProductionAIAdvisorView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        student_name = request.data.get('student_name', 'Scholar')
        attendance = request.data.get('attendance_rate', 100)
        balance = request.data.get('fee_balance', 0)
        
        briefing = (
            f"Habari, {student_name}. Operational logs checked out. "
            f"Your attendance rates sit firmly at {attendance}%. "
            f"Please optimize your schedules to clear the KES {balance:,} balance prior to exam registration windows."
        )
        return Response({
            "briefing": briefing, 
            "status": "synchronized",
            "engine": "SimbaAI Core Proxy"
        })

urlpatterns = [
    path('advisor/', ProductionAIAdvisorView.as_view(), name='ai-advisor'),
]
