from rest_framework import views, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import AlumniProfile, Job

class JobRecommendationsView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        jobs = Job.objects.all().order_by('-posted_at')
        data = [{
            "id": j.id, "title": j.title, "company": j.company,
            "location": j.location, "description": j.description,
            "required_module": j.required_module, "salary": j.salary_range
        } for j in jobs]
        return Response(data, status=status.HTTP_OK)

class AlumniListView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        alumni = AlumniProfile.objects.select_related('user').all()
        data = [{
            "id": a.id, 
            "name": f"{a.user.first_name} {a.user.last_name}" if a.user.first_name else a.user.username,
            "role": getattr(a, 'current_role', 'Graduate'), 
            "company": getattr(a, 'current_company', 'N/A'),
            "sector": getattr(a, 'industry_sector', 'Technical'), 
            "linkedin": getattr(a, 'linkedin_url', '')
        } for a in alumni]
        return Response(data, status=status.HTTP_OK)

class MyAlumniProfileView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        try:
            profile = AlumniProfile.objects.get(user=request.user)
            return Response({
                "id": profile.id,
                "graduation_year": profile.graduation_year,
                "current_role": getattr(profile, 'current_role', ''),
                "current_company": getattr(profile, 'current_company', ''),
            }, status=status.HTTP_OK)
        except AlumniProfile.DoesNotExist:
            return Response({"detail": "Profile not found."}, status=status.HTTP_404_NOT_FOUND)
