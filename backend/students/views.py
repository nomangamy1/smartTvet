import traceback

from django.contrib.auth import get_user_model
from django.apps import apps
from django.core.mail import send_mail
from django.conf import settings as django_settings
from django.utils import timezone

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny

from .models import StudentProfile, PreallowedAdmission, VerificationToken

User = get_user_model()


class DirectStudentSignupView(APIView):
    """
    Public endpoint for NEW students to self-register.

    Rules:
    - The admission_number + email must exist in PreallowedAdmission
      (pre-loaded by the Registrar) to prevent random signups.
    - Account is created with status=PENDING and is_verified=False.
    - An OTP is generated and emailed to the student.
    - The student must verify via /students/verify/ before the account
      is usable.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        data = request.data
        first_name = data.get('first_name', '').strip()
        last_name = data.get('last_name', '').strip()
        admission_number = data.get('admission_number', '').strip()
        email = data.get('email', '').strip().lower()
        password = data.get('password', '')
        phone_number = data.get('phone_number', '').strip()
        fields_of_interest = data.get('fields_of_interest', [])

        if not all([first_name, last_name, admission_number, email, password, phone_number]):
            return Response(
                {'error': 'Missing required fields: first_name, last_name, admission_number, email, password, phone_number.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # --- Pre-allowance gate ---
        try:
            preallowed = PreallowedAdmission.objects.get(
                admission_number=admission_number,
                student_email=email,
            )
        except PreallowedAdmission.DoesNotExist:
            return Response(
                {'error': 'Your admission number or email is not registered in the system. '
                          'Please contact the Registrar office.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        if preallowed.is_claimed:
            return Response(
                {'error': 'This admission record has already been claimed. '
                          'If this is an error, contact the Registrar.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if User.objects.filter(email=email).exists():
            return Response(
                {'error': 'An account with this email address already exists.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            Programme = apps.get_model('programmes', 'Programme')
            fallback_programme = Programme.objects.first()
            if not fallback_programme:
                return Response(
                    {'error': 'No programmes found. Ask the administrator to configure programmes first.'},
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR,
                )

            pwd = data.get('password', '')
            user = User.objects.create_user(email=email, first_name=first_name, last_name=last_name, **{'password': pwd})

            try:
                Role = apps.get_model('accounts', 'Role')
                student_role, _ = Role.objects.get_or_create(name='Student')
                user.role = student_role
                user.save()
            except Exception:
                user.delete()
                return Response(
                    {'error': 'Failed to assign student role. Please try again.'},
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR,
                )

            try:
                profile = StudentProfile.objects.create(
                    user=user,
                    admission_number=admission_number,
                    phone_number=phone_number,
                    programme=fallback_programme,
                    verification_method='otp',
                    status=StudentProfile.STATUS_PENDING,
                    is_verified=False,
                    fields_of_interest=fields_of_interest,
                )
            except Exception:
                user.delete()
                print(traceback.format_exc())
                return Response(
                    {'error': 'Failed to create student profile. Please try again.'},
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR,
                )

            # Mark the preallowed record as claimed
            preallowed.is_claimed = True
            preallowed.save()

            # Generate OTP and send email
            token = VerificationToken.generate_for(user)
            _send_otp_email(user, token.otp)

            return Response(
                {
                    'message': 'Account created. A verification code has been sent to your email.',
                    'admission_number': admission_number,
                    'email': email,
                    'user_id': user.id,
                    'status': profile.status,
                },
                status=status.HTTP_201_CREATED,
            )

        except Exception:
            print(traceback.format_exc())
            return Response(
                {'error': 'Signup failed due to a server error. Please try again later.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class VerifyStudentAccountView(APIView):
    """
    Verify a student's email using the OTP sent during signup.
    On success, sets is_verified=True and status=ACTIVE.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        otp_code = request.data.get('otp', '').strip()
        email = request.data.get('email', '').strip().lower()

        if not all([otp_code, email]):
            return Response(
                {'error': 'Both email and otp are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            return Response({'error': 'No account found for this email.'}, status=status.HTTP_404_NOT_FOUND)

        token = (
            VerificationToken.objects
            .filter(user=user, otp=otp_code, is_used=False)
            .order_by('-created_at')
            .first()
        )

        if token is None:
            return Response({'error': 'Invalid OTP code.'}, status=status.HTTP_400_BAD_REQUEST)

        if token.is_expired:
            return Response(
                {'error': 'OTP has expired. Please request a new one via /students/resend-otp/.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Mark token used
        token.is_used = True
        token.save()

        # Activate student profile
        try:
            profile = user.student_profile
            profile.is_verified = True
            profile.status = StudentProfile.STATUS_ACTIVE
            profile.save()
        except StudentProfile.DoesNotExist:
            pass

        return Response(
            {'message': 'Email verified successfully. You can now log in.'},
            status=status.HTTP_200_OK,
        )


class ResendOTPView(APIView):
    """Allow a student to request a new OTP if the previous one expired."""
    permission_classes = [AllowAny]

    def post(self, request):
        email = request.data.get('email', '').strip().lower()
        if not email:
            return Response({'error': 'email is required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            return Response({'message': 'If that email is registered, a new OTP has been sent.'})

        try:
            profile = user.student_profile
            if profile.is_verified:
                return Response({'error': 'Account is already verified.'}, status=status.HTTP_400_BAD_REQUEST)
        except StudentProfile.DoesNotExist:
            pass

        token = VerificationToken.generate_for(user)
        _send_otp_email(user, token.otp)

        return Response({'message': 'A new verification code has been sent to your email.'})


# ---------------------------------------------------------------------------
# Internal helper
# ---------------------------------------------------------------------------

def _send_otp_email(user, otp: str):
    """Send OTP verification email. Falls back silently in dev if email not configured."""
    try:
        send_mail(
            subject='SmartTVET – Your Verification Code',
            message=(
                f'Hello {user.first_name},\n\n'
                f'Your verification code is: {otp}\n\n'
                f'This code expires in {VerificationToken.EXPIRY_MINUTES} minutes.\n\n'
                'If you did not request this, please ignore this email.\n\n'
                '— RVTTI SmartTVET System'
            ),
            from_email=getattr(django_settings, 'DEFAULT_FROM_EMAIL', 'noreply@rvtti.ac.ke'),
            recipient_list=[user.email],
            fail_silently=True,
        )
    except Exception:
        print(traceback.format_exc())
