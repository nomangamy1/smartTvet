from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import AlumniProfile

class AlumniListView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        # We remove the 'is_active' filter because it doesn't exist in your model
        alumni = AlumniProfile.objects.all()
        
        data = []
        for a in alumni:
            data.append({
                "id": a.id,
                "full_name": f"{a.student.user.first_name} {a.student.user.last_name}" if a.student and a.student.user else "Alumni",
                "graduation_date": a.graduation_date,
                "employment_status": a.current_status,
                "bio": a.bio,
                "linkedin": a.linkedin_url
            })
        return Response({"alumni": data})
