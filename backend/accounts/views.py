from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from .models import User, AuditLog


class UserMeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        student_profile = getattr(user, 'student_profile', None)
        return Response({
            'id':                  user.id,
            'email':               user.email,
            'full_name':           user.get_full_name(),
            'role':                user.role_name,
            'department_id':       user.department_id,
            'department_name':     user.department.name if user.department else None,
            'department_code':     user.department.code if user.department else None,
            'must_change_password': user.must_change_password,
            'is_active':           user.is_active,
            'student_status':      student_profile.status if student_profile else None,
        })


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        try:
            refresh_token = request.data.get('refresh')
            if refresh_token:
                token = RefreshToken(refresh_token)
                token.blacklist()
        except Exception:
            pass
        return Response({'message': 'Logged out successfully'})


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        user = request.user
        old_password = request.data.get('old_password')
        new_password = request.data.get('new_password')

        if not old_password or not new_password:
            return Response({'error': 'old_password and new_password are required.'}, status=400)

        if not user.check_password(old_password):
            return Response({'error': 'Current password is incorrect.'}, status=400)

        try:
            validate_password(new_password, user)
        except DjangoValidationError as exc:
            return Response({'error': list(exc.messages)}, status=400)

        user.set_password(new_password)
        user.must_change_password = False
        user.save(update_fields=['password', 'must_change_password'])
        return Response({'message': 'Password changed successfully.'})


class DashboardSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        role = user.role_name

        if role in ('PRINCIPAL', 'DEPUTY_PRINCIPAL'):
            from .models import Department
            from students.models import StudentProfile
            return Response({
                'role':              role,
                'total_staff':       User.objects.exclude(role__name__in=['STUDENT', 'ALUMNI']).count(),
                'total_students':    User.objects.filter(role__name='STUDENT', is_active=True).count(),
                'total_departments': Department.objects.filter(is_active=True).count(),
                'hod_count':         User.objects.filter(role__name='HOD', is_active=True).count(),
                'department_count':  Department.objects.filter(is_active=True).count(),
                'trainer_count':     User.objects.filter(role__name='TRAINER', is_active=True).count(),
                'student_count':     StudentProfile.objects.filter(status='ACTIVE', user__is_active=True, user__role__name='STUDENT').count(),
            })

        if role == 'HOD':
            dept = user.department
            if not dept:
                return Response({'role': role, 'department': None})
            return Response({
                'role':            role,
                'department_id':   dept.id,
                'department_name': dept.name,
                'trainer_count':   dept.trainer_count,
                'student_count':   dept.student_count,
            })

        if role == 'TRAINER':
            dept = user.department
            return Response({
                'role':           role,
                'department_id':  dept.id if dept else None,
                'department_name': dept.name if dept else None,
            })

        return Response({'role': role, 'message': 'Dashboard data loaded successfully'})


class AuditLogView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        role = request.user.role_name
        if role not in ('PRINCIPAL', 'DEPUTY_PRINCIPAL'):
            return Response({'error': 'Permission denied.'}, status=403)
        logs = AuditLog.objects.select_related('user').order_by('-timestamp')[:200]
        return Response([
            {
                'id':        log.id,
                'user':      log.user.email if log.user else None,
                'action':    log.action,
                'detail':    log.detail,
                'timestamp': log.timestamp.isoformat(),
            }
            for log in logs
        ])


class RegisterView(APIView):
    def post(self, request):
        from .models import AdmissionRecord
        email = request.data.get('email')
        admission_number = request.data.get('admission_number')
        password = request.data.get('password')
        record = AdmissionRecord.objects.filter(
            admission_number=admission_number, email=email, is_used=False
        ).first()
        if not record:
            return Response({'error': 'Invalid admission details.'}, status=status.HTTP_400_BAD_REQUEST)
        from .models import Role
        student_role = Role.objects.filter(name='STUDENT').first()
        user = User.objects.create_user(email=email, **{"password": password}, role=student_role)
        record.is_used = True
        record.save()
        return Response({'message': 'Success'}, status=status.HTTP_201_CREATED)
