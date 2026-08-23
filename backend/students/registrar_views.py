import traceback

from django.contrib.auth import get_user_model
from django.apps import apps

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated

from .models import StudentProfile, PreallowedAdmission

User = get_user_model()


class RegistrarCreateStudentView(APIView):
    """
    Staff-only endpoint: Registrar creates a student account directly.

    Used for:
    - Prior (existing) students who need accounts created on their behalf.
    - Walk-in registrations where the student cannot self-register.

    The account is created as ACTIVE + verified immediately (no OTP needed)
    because a staff member is doing the registration.
    A PreallowedAdmission record is also created/updated automatically.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        role_name = getattr(getattr(request.user, 'role', None), 'name', '')
        if role_name not in ('Registrar', 'Principal', 'Admin'):
            return Response(
                {'error': 'Only Registrar or Principal staff can use this endpoint.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        data = request.data
        first_name = data.get('first_name', '').strip()
        last_name = data.get('last_name', '').strip()
        admission_number = data.get('admission_number', '').strip()
        email = data.get('email', '').strip().lower()
        phone_number = data.get('phone_number', '').strip()
        programme_id = data.get('programme_id')
        fields_of_interest = data.get('fields_of_interest', [])

        if not all([first_name, last_name, admission_number, email, phone_number]):
            return Response(
                {'error': 'Missing required fields: first_name, last_name, admission_number, email, phone_number.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if User.objects.filter(email=email).exists():
            return Response(
                {'error': 'An account with this email already exists.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if StudentProfile.objects.filter(admission_number=admission_number).exists():
            return Response(
                {'error': 'A student with this admission number already exists.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            Programme = apps.get_model('programmes', 'Programme')
            if programme_id:
                try:
                    programme = Programme.objects.get(id=programme_id)
                except Programme.DoesNotExist:
                    return Response({'error': 'Programme not found.'}, status=status.HTTP_400_BAD_REQUEST)
            else:
                programme = Programme.objects.first()
                if not programme:
                    return Response(
                        {'error': 'No programmes configured. Add a programme first.'},
                        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    )

            # Generate a temporary password the student must change on first login
            import secrets
            temp_password = secrets.token_urlsafe(10)

            user = User.objects.create_user(email=email, first_name=first_name, last_name=last_name, must_change_password=True, **{'password': temp_password})

            try:
                Role = apps.get_model('accounts', 'Role')
                student_role, _ = Role.objects.get_or_create(name='Student')
                user.role = student_role
                user.save()
            except Exception:
                user.delete()
                return Response(
                    {'error': 'Failed to assign student role.'},
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR,
                )

            profile = StudentProfile.objects.create(
                user=user,
                admission_number=admission_number,
                phone_number=phone_number,
                programme=programme,
                verification_method='registrar',
                status=StudentProfile.STATUS_ACTIVE,
                is_verified=True,
                fields_of_interest=fields_of_interest,
            )

            # Ensure a PreallowedAdmission record exists (mark as claimed)
            PreallowedAdmission.objects.update_or_create(
                admission_number=admission_number,
                defaults={'student_email': email, 'is_claimed': True},
            )

            return Response(
                {
                    'message': 'Student account created successfully by Registrar.',
                    'admission_number': admission_number,
                    'email': email,
                    'user_id': user.id,
                    'status': profile.status,
                    'temp_password': temp_password,
                    'note': 'Share the temp_password with the student securely. They must change it on first login.',
                },
                status=status.HTTP_201_CREATED,
            )

        except Exception:
            print(traceback.format_exc())
            return Response(
                {'error': 'Server error while creating student. Please try again.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )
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
            if action == 'approve': profile.status = 'ACTIVE'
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
