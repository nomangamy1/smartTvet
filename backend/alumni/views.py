from rest_framework import views, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.pagination import PageNumberPagination
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework import serializers
from django.shortcuts import get_object_or_404
from assessment.models import ProgrammeCompletion
from .models import AlumniProfile, EmploymentUpdate, Job
from employment.models import JobApplication


class PrincipalCompletionRegistryView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role_name not in ('PRINCIPAL', 'DEPUTY_PRINCIPAL'):
            raise PermissionDenied('Only the Principal or Deputy Principal can view this registry.')
        completions = ProgrammeCompletion.objects.filter(status='COMPLETE').select_related(
            'student__user', 'programme__department'
        ).order_by('-completion_date', 'pk')
        paginator = PageNumberPagination()
        paginator.page_size = 50
        page = paginator.paginate_queryset(completions, request, view=self)
        return paginator.get_paginated_response([
            {
                'id': record.pk,
                'student_name': record.student.user.get_full_name(),
                'admission_number': record.student.admission_number,
                'programme': record.programme.name,
                'department': record.programme.department.name,
                'completion_date': record.completion_date,
            }
            for record in page
        ])

class JobRecommendationsView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        jobs = Job.objects.all().order_by('-posted_at')
        data = [{
            "id": j.id, "title": j.title, "company": j.company,
            "location": j.location, "description": j.description,
            "required_module": j.required_module, "salary": j.salary_range
        } for j in jobs]
        return Response(data, status=status.HTTP_200_OK)

    def post(self, request):
        raise PermissionDenied('Use the job application endpoint to save interest.')

class AlumniListView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        alumni = AlumniProfile.objects.select_related(
            'student__user', 'programme_completed'
        ).order_by('student__admission_number')
        data = [{
            "id": a.id, 
            "name": a.student.user.get_full_name() or a.student.user.email,
            "role": a.current_role or 'Graduate',
            "company": a.current_company or 'Not stated',
            "sector": a.industry_sector or 'Technical',
            "linkedin": a.linkedin_url,
            "programme": a.programme_completed.name if a.programme_completed else '',
            "admission_number": a.student.admission_number,
        } for a in alumni]
        return Response(data, status=status.HTTP_OK)

class JobApplicationView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if request.user.role_name not in ('STUDENT', 'ALUMNI'):
            raise PermissionDenied('Only students or alumni can save job interest.')

        job = get_object_or_404(Job, pk=pk)
        from students.models import StudentProfile
        student = get_object_or_404(
            StudentProfile,
            user=request.user,
        )
        existing = JobApplication.objects.filter(
            student=student,
            job_title=job.title,
            organisation=job.company,
        ).first()
        if existing:
            return Response({
                'message': 'You already saved interest in this opportunity.',
                'id': existing.id,
                'status': existing.status,
            })
        application = JobApplication.objects.create(
            student=student,
            job_title=job.title,
            organisation=job.company,
            location=job.location,
            source_url='',
            how_to_apply=job.description,
            status='SAVED',
        )
        return Response({
            'message': 'Interest saved.',
            'id': application.id,
            'status': application.status,
        }, status=status.HTTP_201_CREATED)


class MyAlumniProfileView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = AlumniProfile.objects.filter(student__user=request.user).select_related(
            'student__user', 'programme_completed'
        ).first()
        if not profile:
            return Response({"detail": "Profile not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response({
            "id": profile.id,
            "graduation_year": profile.graduation_year,
            "graduation_date": profile.graduation_date,
            "current_status": profile.current_status,
            "current_role": profile.current_role,
            "current_company": profile.current_company,
            "industry_sector": profile.industry_sector,
            "linkedin_url": profile.linkedin_url,
            "bio": profile.bio,
            "programme": profile.programme_completed.name if profile.programme_completed else None,
            "certificate_number": profile.certificate_number,
        }, status=status.HTTP_200_OK)

    def patch(self, request):
        profile = AlumniProfile.objects.filter(student__user=request.user).first()
        if not profile:
            return Response({"detail": "Profile not found."}, status=404)
        allowed = (
            'current_status', 'bio', 'linkedin_url', 'current_role',
            'current_company', 'industry_sector',
        )
        for field in allowed:
            if field in request.data:
                setattr(profile, field, request.data[field])
        profile.save()
        return Response({"message": "Alumni profile updated."})


class RegistrarAlumniRegistryView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role_name not in ('REGISTRAR', 'PRINCIPAL', 'DEPUTY_PRINCIPAL'):
            raise PermissionDenied('Only Registrar or management may view alumni records.')
        profiles = AlumniProfile.objects.select_related(
            'student__user', 'student__programme', 'programme_completed'
        ).order_by('-graduation_date', 'student__admission_number')
        return Response({
            'count': profiles.count(),
            'results': [{
                'id': profile.id,
                'student_name': profile.student.user.get_full_name(),
                'admission_number': profile.student.admission_number,
                'programme': (
                    profile.programme_completed.name
                    if profile.programme_completed
                    else profile.student.programme.name
                ),
                'graduation_date': profile.graduation_date,
                'certificate_number': profile.certificate_number,
                'current_role': profile.current_role,
                'current_company': profile.current_company,
            } for profile in profiles],
        })


class EmploymentHistoryView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = get_object_or_404(AlumniProfile, student__user=request.user)
        history = profile.employment_history.order_by('-start_date', '-pk')
        return Response([{
            'id': item.id,
            'company': item.company,
            'position': item.position,
            'start_date': item.start_date,
            'end_date': item.end_date,
            'is_current': item.is_current,
        } for item in history])

    def post(self, request):
        profile = get_object_or_404(AlumniProfile, student__user=request.user)
        company = str(request.data.get('company', '')).strip()
        position = str(request.data.get('position', '')).strip()
        start_date = request.data.get('start_date')
        if not company or not position or not start_date:
            raise ValidationError({'detail': 'Company, position and start date are required.'})
        item = EmploymentUpdate.objects.create(
            alumni=profile,
            company=company,
            position=position,
            start_date=start_date,
            end_date=request.data.get('end_date') or None,
            is_current=bool(request.data.get('is_current', False)),
        )
        return Response({'message': 'Employment record added.', 'id': item.id}, status=201)
