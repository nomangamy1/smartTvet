from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions
from rest_framework.permissions import AllowAny, IsAuthenticated
from django.contrib.auth import get_user_model
from django.apps import apps
from django.utils import timezone
from .models import StudentProfile

User = get_user_model()


class DirectStudentSignupView(APIView):
    """
    POST /api/students/register/direct/
    Student self-registration — creates User + StudentProfile.
    Admission number provided by student (Registrar verifies later).
    """
    permission_classes = [AllowAny]

    def post(self, request):
        data = request.data

        first_name       = data.get('first_name', '').strip()
        last_name        = data.get('last_name', '').strip()
        email            = data.get('email', '').strip().lower()
        password         = data.get('password', '')
        phone_number     = data.get('phone_number', '').strip()
        admission_number = data.get('admission_number', '').strip()
        fields_of_interest = data.get('fields_of_interest', [])

        if not all([first_name, last_name, email, password]):
            return Response(
                {'error': 'First name, last name, email and password are required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if User.objects.filter(email=email).exists():
            return Response(
                {'error': 'An account with this email already exists.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Get student role
        try:
            Role = apps.get_model('accounts', 'Role')
            student_role = Role.objects.filter(name='STUDENT').first()
        except Exception:
            student_role = None

        # Get a default programme
        try:
            Programme = apps.get_model('programmes', 'Programme')
            programme = Programme.objects.first()
        except Exception:
            programme = None

        try:
            # Create user — NO username field
            user = User.objects.create_user(
                email=email, 
                username=email,  # Django User requires username
                first_name=first_name, 
                last_name=last_name,
                **{"password": password}
            )
            
            # 2. Assign role to user
            try:
                Role = apps.get_model('accounts', 'Role')
                student_role, _ = Role.objects.get_or_create(name='Student')
                user.role = student_role
                user.save()  # Save once after role assignment
            except Exception as e:
                print(f"Error assigning role: {traceback.format_exc()}")
                return Response({'error': f'Failed to assign student role: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

            # 3. Add phone to user if field exists
            if hasattr(user, 'phone'):
                user.phone = phone_number
                user.save(update_fields=['phone'])

        except Exception as e:
            return Response(
                {'error': f'Failed to create account: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        # Create student profile
        try:
            # Generate admission number if not provided
            if not admission_number:
                year  = timezone.now().year
                count = StudentProfile.objects.count() + 1
                admission_number = f"TVET/{year}/{str(count).zfill(4)}"

            profile = StudentProfile.objects.create(
                user             = user,
                admission_number = admission_number,
                programme        = programme,
                status           = 'PENDING',
                intake_month     = 'SEP',
                intake_year      = timezone.now().year,
            )
            if phone_number and hasattr(profile, 'phone'):
                profile.phone = phone_number
                profile.save(update_fields=['phone'])

        except Exception as e:
            user.delete()
            return Response(
                {'error': f'Failed to create student profile: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        return Response({
            'message':          'Registration successful! Your application is pending Registrar approval.',
            'email':            email,
            'admission_number': admission_number,
            'status':           'PENDING',
        }, status=status.HTTP_201_CREATED)


class VerifyStudentAccountView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = request.data.get('email', '')
        try:
            user = User.objects.get(email=email)
            return Response({'message': 'Account found.', 'email': email})
        except User.DoesNotExist:
            return Response({'error': 'Account not found.'}, status=status.HTTP_404_NOT_FOUND)


class StudentProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        try:
            profile = StudentProfile.objects.select_related(
                'user', 'programme', 'department'
            ).get(user=request.user)
            return Response({
                'full_name':        request.user.get_full_name(),
                'email':            request.user.email,
                'admission_number': profile.admission_number,
                'programme':        profile.programme.name if profile.programme else None,
                'programme_code':   profile.programme.code if profile.programme else None,
                'department':       profile.department.name if hasattr(profile, 'department') and profile.department else None,
                'status':           profile.status,
                'intake_month':     profile.intake_month,
                'intake_year':      profile.intake_year,
            })
        except StudentProfile.DoesNotExist:
            return Response({
                'full_name':  request.user.get_full_name(),
                'email':      request.user.email,
                'status':     'STAFF',
            })
