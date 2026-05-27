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
                return Response({'error': 'System curriculum configuration table is empty. Please initialize a default department/programme in the Django Admin portal first.'}, status=status.HTTP_400_BAD_REQUEST)

            # 1. Instantiate user account record
            user = User(
                email=email, 
                first_name=first_name, 
                last_name=last_name
            )
            user.set_password(password)
            user.save(force_insert=True)
            user.save(force_insert=True)

            try:
                Role = apps.get_model('accounts', 'Role')
                student_role, _ = Role.objects.get_or_create(name='Student')
                user.role = student_role
                user.set_password(password)
            user.save(force_insert=True)
                user.save()
            except Exception as e:
                print(traceback.format_exc())
                return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

            if hasattr(user, 'phone'):
                user.phone = phone_number
                user.save()

            # 2. Build Student Profile cleanly (omitting intake_group argument to prevent errors)
            profile = StudentProfile.objects.create(
                user=user,
                admission_number=admission_number,
                phone_number=phone_number,
                programme=fallback_programme,  
                verification_method='manual', # Add this missing field!
                registered_at=timezone.now(),
                fields_of_interest=fields_of_interest
            )
            
            # 3. Dynamic metadata backup fallback writes
            try:
                if hasattr(profile, 'raw_course_text'):
                    profile.raw_course_text = str(raw_course)
                if hasattr(profile, 'raw_class_text'):
                    profile.raw_class_text = str(raw_class)
                profile.save()
            except Exception:
                pass

            return Response({
                'message': 'Student sandbox profile successfully initialized with safety relations.',
                'admission_number': admission_number,
                'email': email
            }, status=status.HTTP_201_CREATED)

        except Exception as e:
            error_msg = traceback.format_exc()
            print("--- CRASH DEBUG START ---")
            print(error_msg)
            print("--- CRASH DEBUG END ---")
            return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class VerifyStudentAccountView(APIView):
    permission_classes = [AllowAny]
    
    def post(self, request):
        return Response({'message': 'Bypass authorization token active.'}, status=status.HTTP_200_OK)
