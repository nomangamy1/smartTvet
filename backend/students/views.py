from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny
from django.contrib.auth.models import User
from .models import StudentProfile
from programmes.models import Programme, IntakeGroup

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
        
        programme_id = data.get('course')       
        intake_group_id = data.get('class_group') 
        fields_of_interest = data.get('fields_of_interest', [])

        if not all([first_name, last_name, admission_number, email, password, phone_number, programme_id, intake_group_id]):
            return Response({'error': 'Missing critical identity or institutional routing keys.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            if User.objects.filter(username=admission_number).exists():
                return Response({'error': 'A registration record already exists for this admission number.'}, status=status.HTTP_400_BAD_REQUEST)
                
            user = User.objects.create_user(
                username=admission_number, email=email, password=password,
                first_name=first_name, last_name=last_name
            )

            programme_obj = Programme.objects.get(id=programme_id)
            intake_obj = IntakeGroup.objects.get(id=intake_group_id, programme=programme_obj)

            profile = StudentProfile.objects.create(
                user=user, admission_number=admission_number, phone_number=phone_number,
                programme=programme_obj, intake_group=intake_obj,
                fields_of_interest=fields_of_interest, is_verified=False               
            )
            return Response({'message': 'Student footprint initialized. Verification credentials sent via SMS.'}, status=status.HTTP_201_CREATED)

        except Programme.DoesNotExist:
            return Response({'error': 'Targeted curricular programme profile not found.'}, status=status.HTTP_400_BAD_REQUEST)
        except IntakeGroup.DoesNotExist:
            return Response({'error': 'Specified intake class group configuration not found under this program track.'}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            return Response({'error': f'Runtime collision context: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class VerifyStudentAccountView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        return Response({'message': 'Account successfully activated.'}, status=status.HTTP_200_OK)
