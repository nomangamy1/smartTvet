"""Staff management views — Principal only."""
from rest_framework.views import APIView
from rest_framework import permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from .models import User, Role, Department

DEFAULT_PASSWORD = 'RVTTIsmartTvet@2024'

def _role(user):
    return getattr(user.role, 'name', None)

PRINCIPAL_ROLES = ('PRINCIPAL', 'DEPUTY_PRINCIPAL')

def _serialize_user(u):
    return {
        'id':              u.id,
        'full_name':       u.get_full_name(),
        'email':           u.email,
        'role':            u.role_name,
        'department_name': u.department.name if u.department else None,
        'department_code': u.department.code if u.department else None,
        'is_active':       u.is_active,
        'date_joined':     u.date_joined.isoformat(),
    }


class StaffListCreateView(APIView):
    """
    GET  /api/auth/staff/  — list staff
    POST /api/auth/staff/  — create staff account

    Principal can create any role and assign to any department.
    HOD can create TRAINER accounts, automatically assigned to their own department.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        role = _role(request.user)
        if role not in PRINCIPAL_ROLES and role != 'HOD':
            return Response({'error': 'Permission denied.'}, status=403)

        if role in PRINCIPAL_ROLES:
            staff = User.objects.exclude(
                role__name__in=['STUDENT', 'ALUMNI']
            ).select_related('role', 'department').order_by('role__name', 'first_name')
        else:
            # HOD sees only trainers in their own department
            staff = User.objects.filter(
                role__name='TRAINER',
                department=request.user.department,
            ).select_related('role', 'department').order_by('first_name')

        return Response([_serialize_user(u) for u in staff])

    def post(self, request):
        role = _role(request.user)
        if role not in PRINCIPAL_ROLES and role != 'HOD':
            return Response({'error': 'Permission denied.'}, status=403)

        email = request.data.get('email', '').lower().strip()
        role_name = request.data.get('role', '')

        if not all([request.data.get('first_name'), request.data.get('last_name'), email, role_name]):
            return Response({'error': 'first_name, last_name, email and role are required.'}, status=400)

        # HODs may only create Trainer accounts
        if role == 'HOD' and role_name != 'TRAINER':
            return Response({'error': 'HOD can only create Trainer accounts.'}, status=403)

        if User.objects.filter(email=email).exists():
            return Response({'error': f'A user with email {email} already exists.'}, status=400)

        try:
            role_obj = Role.objects.get(name=role_name)
        except Role.DoesNotExist:
            return Response({'error': f'Invalid role: {role_name}'}, status=400)

        user = User.objects.create_user(
            email      = email,
            password   = DEFAULT_PASSWORD,
            first_name = request.data.get('first_name', '').strip(),
            last_name  = request.data.get('last_name', '').strip(),
            role       = role_obj,
        )
        user.must_change_password = True
        user.save(update_fields=['must_change_password'])

        # Determine department to assign
        if role == 'HOD':
            # HOD always assigns the trainer to their own department
            dept = request.user.department
            if not dept:
                user.delete()
                return Response({'error': 'You are not assigned to a department.'}, status=400)
        else:
            dept_id = request.data.get('department_id')
            dept = None
            if dept_id:
                try:
                    dept = Department.objects.get(pk=dept_id)
                except Department.DoesNotExist:
                    pass

        if dept:
            user.department = dept
            user.save(update_fields=['department'])
            # If creating an HOD, wire them as department HOD
            if role_name == 'HOD':
                if dept.hod and dept.hod != user:
                    dept.hod.department = None
                    dept.hod.save(update_fields=['department'])
                dept.hod = user
                dept.save(update_fields=['hod'])

        return Response({
            'message':          f'{user.get_full_name()} ({role_name}) account created successfully.',
            'default_password': DEFAULT_PASSWORD,
            'id':               user.id,
            'email':            email,
        }, status=201)


class StaffDetailView(APIView):
    """PATCH /api/auth/staff/<id>/ — toggle active"""
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, pk):
        if _role(request.user) not in PRINCIPAL_ROLES:
            return Response({'error': 'Permission denied.'}, status=403)
        user = get_object_or_404(User, pk=pk)
        if user.role and user.role.name == 'PRINCIPAL':
            return Response({'error': 'Cannot deactivate the Principal account.'}, status=400)
        user.is_active = request.data.get('is_active', user.is_active)
        user.save(update_fields=['is_active'])
        status = 'activated' if user.is_active else 'deactivated'
        return Response({'message': f'{user.get_full_name()} {status}.'})


class ResetPasswordView(APIView):
    """POST /api/auth/staff/<id>/reset-password/"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        if _role(request.user) not in PRINCIPAL_ROLES:
            return Response({'error': 'Permission denied.'}, status=403)
        user = get_object_or_404(User, pk=pk)
        user.set_password(DEFAULT_PASSWORD)
        user.failed_login_attempts = 0
        user.is_locked = False
        user.save()
        return Response({
            'message':  f'Password reset for {user.get_full_name()}. New password: {DEFAULT_PASSWORD}',
            'password': DEFAULT_PASSWORD,
        })


class SystemInfoView(APIView):
    """GET /api/auth/system-info/"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if _role(request.user) not in PRINCIPAL_ROLES:
            return Response({'error': 'Permission denied.'}, status=403)
        from students.models import StudentProfile
        return Response({
            'total_users':      User.objects.filter(is_active=True).count(),
            'active_students':  StudentProfile.objects.filter(status='ACTIVE').count(),
            'staff_count':      User.objects.exclude(role__name__in=['STUDENT','ALUMNI']).count(),
            'department_count': Department.objects.filter(is_active=True).count(),
            'programme_count':  __import__('programmes.models', fromlist=['Programme']).Programme.objects.filter(is_active=True).count(),
        })
