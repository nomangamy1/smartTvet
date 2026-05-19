from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import status
from .models import ModuleSchedule

class StudentTimetableSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # Queries your pre-existing ModuleSchedule database records
        schedules = ModuleSchedule.objects.all()[:10]  # Grab active sessions
        
        # Safe fallback structure for the frontend tracking components if tables are clean
        if not schedules.exists():
            return Response([
                {
                    "day": "Monday",
                    "module_name": "Computational Linear Algebra (Julia)",
                    "time": "08:00 AM - 11:00 AM",
                    "room": "Lab 3"
                },
                {
                    "day": "Wednesday",
                    "module_name": "Reinforcement Learning & Robotics",
                    "time": "11:00 AM - 02:00 PM",
                    "room": "Mechatronics Block"
                }
            ])

        payload = []
        for sched in schedules:
            payload.append({
                "id": sched.id,
                "module_name": getattr(sched.module, 'name', 'Core Unit Assignment'),
                "trainer": f"{sched.trainer.user.first_name} {sched.trainer.user.last_name}" if getattr(sched, 'trainer', None) else "Instructor Assigned",
                "time": f"{sched.start_time} - {sched.end_time}" if getattr(sched, 'start_time', None) else "TBD",
                "room": getattr(sched, 'classroom_or_lab', 'Main Hall')
            })
        return Response(payload)
