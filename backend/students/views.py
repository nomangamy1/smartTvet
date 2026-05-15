from django.db import transaction
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny
from accounts.models import User, Role
from .models import StudentProfile

@api_view(['POST'])
@permission_classes([AllowAny])
@transaction.atomic
def smart_onboard_student(request):
    try:
        data = request.data
        
        # 1. Create Identity (Accounts Module)
        student_role, _ = Role.objects.get_or_create(name=Role.STUDENT)
        user = User.objects.create_user(
            email=data.get('email'),
            password=data.get('password'),
            first_name=data.get('first_name'),
            last_name=data.get('last_name'),
            phone=data.get('phone_number'),
            role=student_role
        )

        # 2. Create Helper Profile (Student Module)
        StudentProfile.objects.create(
            user=user,
            admission_number=data.get('admission_number'),
            course_name=data.get('course_name'),
            department=data.get('department'),
            intake_period=data.get('intake_period'),
            field_of_interest=data.get('field_of_interest'),
            career_goals=data.get('career_goals', ''),
            age=data.get('age'),
            home_county=data.get('home_county'),
            current_residence=data.get('current_residence')
        )

        return Response({
            "message": "Welcome to SmartTVET! Your profile is now active.",
            "sync_status": "Pending verification with registrar"
        }, status=status.HTTP_201_CREATED)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)
