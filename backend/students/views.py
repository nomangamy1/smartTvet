from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny
from django.contrib.auth import get_user_model
from django.apps import apps
from .models import StudentProfile
import traceback
from django.utils import timezone

User = get_user_model()

class DirectStudentSignupView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        data = request.data
        first_name = data.get('first_name')
        last_name = data.get('last_name')
        admission_number = data.get('admission_number')
        email = data.get('email')
        password = data.get('password')
        phone_number = data.get('phone_number')
        
        raw_course = data.get('course', '')       
        raw_class = data.get('class_group', '')  
        fields_of_interest = data.get('fields_of_interest', [])

        if not all([first_name, last_name, admission_number, email, password, phone_number]):
            return Response({'error': 'Missing critical personal identity parameters.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            if User.objects.filter(email=email).exists():
                return Response({'error': 'A registration record already exists for this email address.'}, status=status.HTTP_400_BAD_REQUEST)
                
            Programme = apps.get_model('programmes', 'Programme')
            fallback_programme = Programme.objects.first()
            if not fallback_programme:
                return Response({'error': 'System curriculum configuration table is empty. Please initialize a default department/programme in the Django Admin portal first.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

            # 1. Create user account record (FIX: Use create_user or single save)
            user = User.objects.create_user(
                email=email, 
                username=email,  # Django User requires username
                first_name=first_name, 
                last_name=last_name,
                password=password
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
                user.save()

            # 4. Create Student Profile
            try:
                profile = StudentProfile.objects.create(
                    user=user,
                    admission_number=admission_number,
                    phone_number=phone_number,
                    programme=fallback_programme,  
                    verification_method='manual',
                    registered_at=timezone.now(),
                    fields_of_interest=fields_of_interest
                )
                
                # 5. Store raw course/class data if fields exist
                if hasattr(profile, 'raw_course_text'):
                    profile.raw_course_text = str(raw_course)
                if hasattr(profile, 'raw_class_text'):
                    profile.raw_class_text = str(raw_class)
                profile.save()
                
            except Exception as e:
                # If profile creation fails, delete the user to maintain consistency
                user.delete()
                print(f"Error creating student profile: {traceback.format_exc()}")
                return Response({'error': f'Failed to create student profile: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

            return Response({
                'message': 'Student profile successfully created',
                'admission_number': admission_number,
                'email': email,
                'user_id': user.id
            }, status=status.HTTP_201_CREATED)

        except Exception as e:
            error_msg = traceback.format_exc()
            print("--- SIGNUP ERROR DEBUG START ---")
            print(error_msg)
            print("--- SIGNUP ERROR DEBUG END ---")
            return Response({'error': f'Signup failed: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class VerifyStudentAccountView(APIView):
    permission_classes = [AllowAny]
    
    def post(self, request):
        """
        TODO: Implement proper OTP verification or email verification
        For now, this is a placeholder for verification logic
        """
        otp_code = request.data.get('otp')
        email = request.data.get('email')
        
        if not all([otp_code, email]):
            return Response({'error': 'Missing OTP or email'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            user = User.objects.get(email=email)
            # TODO: Verify OTP from session or database
            # For now, just return success
            return Response({
                'message': 'Email verified successfully',
                'email': email
            }, status=status.HTTP_200_OK)
        except User.DoesNotExist:
            return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)
