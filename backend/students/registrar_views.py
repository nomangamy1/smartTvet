from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from .models import StudentProfile
from alumni.models import AlumniProfile  # Corrected Import
from programmes.models import Programme

class ApplicationListView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        status_param = request.query_params.get('status', 'ALL').upper()
        profiles = StudentProfile.objects.all() if status_param == 'ALL' else StudentProfile.objects.filter(status=status_param)
        data = []
        for p in profiles:
            enrollment = p.enrollments.first()
            prog_name = enrollment.programme.name if enrollment and enrollment.programme else "Pending Enrollment"
            data.append({
                "id": p.id, 
                "full_name": f"{p.user.first_name} {p.user.last_name}" if p.user else "New Applicant", 
                "email": p.user.email if p.user else p.email, 
                "programme": prog_name, 
                "status": p.status, 
                "gender": p.gender,
                "created_at": p.created_at
            })
        return Response({"students": data, "count": profiles.count()})

class AlumniListView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        alumni = AlumniProfile.objects.all()
        data = [{
            "id": a.id,
            "full_name": f"{a.student.user.first_name} {a.student.user.last_name}" if a.student and a.student.user else "Alumni",
            "graduation_date": a.graduation_date,
            "employment_status": getattr(a, 'current_status', 'Unknown'),
            "linkedin": getattr(a, 'linkedin_url', '')
        } for a in alumni]
        return Response(data)

class ApplicationDetailView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request, pk):
        try:
            p = StudentProfile.objects.get(id=pk)
            enrollment = p.enrollments.first()
            docs = []
            if p.birth_certificate: docs.append({"name": "Birth Certificate", "url": request.build_absolute_uri(p.birth_certificate.url)})
            if p.parent_id_copy: docs.append({"name": "Parent ID", "url": request.build_absolute_uri(p.parent_id_copy.url)})
            
            return Response({
                "id": p.id,
                "full_name": f"{p.user.first_name} {p.user.last_name}" if p.user else "N/A",
                "email": p.user.email if p.user else p.email,
                "phone": p.phone_number,
                "gender": p.gender,
                "national_id": p.national_id,
                "county": p.county,
                "status": p.status,
                "programme": enrollment.programme.name if enrollment and enrollment.programme else "Pending Enrollment",
                "documents": docs
            })
        except StudentProfile.DoesNotExist:
            return Response({"error": "Student not found"}, status=status.HTTP_404_NOT_FOUND)

class ApplicationActionView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request, pk, action):
        try:
            profile = StudentProfile.objects.get(id=pk)
            if action == 'approve':
                funding = request.data.get('funding_source', 'SELF')
                thresholds = {'HELB': 0.20, 'HEF': 0.10, 'SELF': 0.50}
                profile.required_fee_percentage = thresholds.get(funding, 0.50)
                profile.status = 'ACTIVE'
            elif action == 'reject': profile.status = 'REJECTED'
            profile.save()
            return Response({"message": f"Application {action}ed", "status": profile.status})
        except StudentProfile.DoesNotExist:
            return Response({"error": "Student not found"}, status=status.HTTP_404_NOT_FOUND)

class RegistrarAssessmentView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        progs = Programme.objects.all()
        return Response({
            "programmes": [{"id": p.id, "name": p.name, "code": p.code} for p in progs],
            "series": ["JAN 2026", "MAY 2026", "SEPT 2026"],
            "stats": {"total_assessed": 0, "pending_results": StudentProfile.objects.filter(status='ACTIVE').count()}
        })

class BulkActivateView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request):
        ids = request.data.get('student_ids', [])
        count = StudentProfile.objects.filter(id__in=ids).update(status='ACTIVE')
        return Response({"message": f"Activated {count} students"})
