from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from .models import User

class UserMeView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        u = request.user
        return Response({
            'id':              u.id,
            'email':           u.email,
            'first_name':      u.first_name,
            'last_name':       u.last_name,
            'role':            getattr(u.role, 'name', None),
            'department_id':   u.department_id,
            'department_name': u.department.name if u.department else None,
            'department_code': u.department.code if u.department else None,
            'must_change_password': u.must_change_password,
        })

class LogoutView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request):
        return Response({'message': 'Logged out successfully'})

class DashboardSummaryView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        # Add logic to aggregate data based on role
        return Response({'message': 'Dashboard data loaded successfully', 'role': request.user.role})

class RegisterView(APIView):
    def post(self, request):
        email = request.data.get('email')
        admission_number = request.data.get('admission_number')
        password = request.data.get('password')
        record = AdmissionRecord.objects.filter(admission_number=admission_number, email=email, is_used=False).first()
        if not record:
            return Response({'error': 'Invalid admission details.'}, status=status.HTTP_400_BAD_REQUEST)
        user = User.objects.create_user(email=email, password=password, role='STUDENT')
        record.is_used = True
        record.save()
        return Response({'message': 'Success'}, status=status.HTTP_201_CREATED)

class StaffCreationView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request):
        if request.user.role != 'PRINCIPAL':
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
        email = request.data.get('email')
        role = request.data.get('role')
        password = request.data.get('password')
        user = User.objects.create_user(email=email, password=password, role=role)
        return Response({'message': f'{role} created successfully'}, status=status.HTTP_201_CREATED)

class HODOnboardingView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request):
        if request.user.role != 'HOD':
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
        AdmissionRecord.objects.create(
            admission_number=request.data.get('admission_number'),
            email=request.data.get('email'),
            department=request.data.get('department')
        )
        return Response({'message': 'Student added successfully'}, status=status.HTTP_201_CREATED)
