"""Staff management views — Principal only."""
import logging
import smtplib

from django.core.exceptions import ImproperlyConfigured
from django.db import transaction
from rest_framework import serializers
from rest_framework.views import APIView
from rest_framework import permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from programmes.models import Programme
from programmes.hod_views import hod_department
from .models import User, Role, Department
from .invitations import send_password_link

logger = logging.getLogger(__name__)

def _role(user):
    return getattr(user.role, 'name', None)

PRINCIPAL_ROLES = ('PRINCIPAL', 'DEPUTY_PRINCIPAL')
STAFF_ROLES = (
    'DEPUTY_PRINCIPAL', 'REGISTRAR', 'FINANCE_OFFICER',
    'DEAN_OF_STUDENTS', 'HOD', 'TRAINER',
)


class StaffIdentitySerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)
    email = serializers.EmailField()

    def validate_email(self, value):
        value = value.lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return value


class StaffCreateSerializer(StaffIdentitySerializer):
    role = serializers.ChoiceField(choices=tuple(role for role in STAFF_ROLES if role != 'TRAINER'))
    department_id = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.filter(is_active=True), required=False, allow_null=True,
    )

    def validate(self, attrs):
        if attrs['role'] in ('HOD', 'TRAINER') and not attrs.get('department_id'):
            raise serializers.ValidationError({'department_id': 'A department is required for this role.'})
        if attrs['role'] not in ('HOD', 'TRAINER') and attrs.get('department_id'):
            raise serializers.ValidationError({'department_id': 'This institutional role must not be assigned to a department.'})
        return attrs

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
    """GET/POST /api/auth/staff/"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if _role(request.user) not in PRINCIPAL_ROLES:
            return Response({'error': 'Permission denied.'}, status=403)
        staff = User.objects.exclude(
            role__name__in=['STUDENT','ALUMNI']
        ).exclude(role__isnull=True).select_related('role','department').order_by('role__name','first_name')
        return Response([_serialize_user(u) for u in staff])

    def post(self, request):
        if _role(request.user) not in PRINCIPAL_ROLES:
            return Response({'error': 'Permission denied.'}, status=403)

        serializer = StaffCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            role_obj = Role.objects.get(name=data['role'])
        except Role.DoesNotExist:
            return Response({'error': 'Staff roles are not configured. Contact the administrator.'}, status=400)
        try:
            with transaction.atomic():
                department = data.get('department_id')
                if department:
                    department = Department.objects.select_for_update().get(pk=department.pk)
                user = User.objects.create_user(
                    email=data['email'], password=None, first_name=data['first_name'],
                    last_name=data['last_name'], role=role_obj, department=department,
                )
                if department and data['role'] == 'HOD':
                    if department.hod:
                        department.hod.department = None
                        department.hod.save(update_fields=['department'])
                    department.hod = user
                    department.save(update_fields=['hod'])
                send_password_link(user)
        except (ImproperlyConfigured, OSError, smtplib.SMTPException):
            logger.exception('Could not send staff invitation')
            return Response({'error': 'Could not send the invitation. Check email configuration and try again.'}, status=503)
        return Response({
            'message':          'Staff account created and invitation sent.',
            'id':               user.id,
            'email':            user.email,
        }, status=201)


class StaffDetailView(APIView):
    """PATCH /api/auth/staff/<id>/ — toggle active"""
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, pk):
        if _role(request.user) not in PRINCIPAL_ROLES:
            return Response({'error': 'Permission denied.'}, status=403)
        user = get_object_or_404(User, pk=pk)
        if user.role_name == 'TRAINER':
            return Response({'error': 'Trainers are managed by their assigned HOD.'}, status=403)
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
        if user.role_name == 'TRAINER':
            return Response({'error': 'Trainers are managed by their assigned HOD.'}, status=403)
        if user.role_name not in STAFF_ROLES or not user.is_active:
            return Response({'error': 'Choose an active staff account.'}, status=400)
        try:
            send_password_link(user)
        except (ImproperlyConfigured, OSError, smtplib.SMTPException):
            logger.exception('Could not send staff password link')
            return Response({'error': 'Could not send the email. Check email configuration and try again.'}, status=503)
        return Response({'message': 'Password setup link sent. The existing password remains valid until changed.'})


class HODTrainerListView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        department = hod_department(request.user)
        trainers = User.objects.filter(department=department, role__name='TRAINER').select_related('role', 'department').order_by('first_name', 'last_name')
        return Response([_serialize_user(user) for user in trainers])

    def post(self, request):
        department = hod_department(request.user)
        serializer = StaffIdentitySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            with transaction.atomic():
                department = Department.objects.select_for_update().get(pk=department.pk)
                if not department.is_active or department.hod_id != request.user.pk:
                    return Response({'error': 'You are no longer the assigned HOD.'}, status=403)
                role = Role.objects.get(name='TRAINER')
                user = User.objects.create_user(
                    email=data['email'], password=None, first_name=data['first_name'],
                    last_name=data['last_name'], role=role, department=department,
                )
                send_password_link(user)
        except Role.DoesNotExist:
            return Response({'error': 'Trainer role is not configured. Contact the administrator.'}, status=400)
        except (ImproperlyConfigured, OSError, smtplib.SMTPException):
            logger.exception('Could not send trainer invitation')
            return Response({'error': 'Could not send the invitation. Check email configuration and try again.'}, status=503)
        return Response({'message': 'Trainer invitation sent.', 'id': user.pk}, status=201)


class HODTrainerDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def patch(self, request, pk):
        department = hod_department(request.user)
        department = Department.objects.select_for_update().get(pk=department.pk)
        if not department.is_active or department.hod_id != request.user.pk:
            return Response({'error': 'You are no longer the assigned HOD.'}, status=403)
        user = get_object_or_404(User.objects.select_for_update(), pk=pk, department=department, role__name='TRAINER')
        serializer = serializers.Serializer(data=request.data)
        serializer.fields['is_active'] = serializers.BooleanField()
        serializer.is_valid(raise_exception=True)
        active = serializer.validated_data['is_active']
        if user.is_active and not active:
            user.token_version += 1
        user.is_active = active
        user.save(update_fields=['is_active', 'token_version'])
        return Response({'message': f"Trainer {'activated' if active else 'deactivated'}."})


class HODTrainerResetView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        department = hod_department(request.user)
        user = get_object_or_404(User, pk=pk, department=department, role__name='TRAINER')
        if not user.is_active:
            return Response({'error': 'Choose an active trainer.'}, status=400)
        try:
            send_password_link(user)
        except (ImproperlyConfigured, OSError, smtplib.SMTPException):
            logger.exception('Could not send trainer password link')
            return Response({'error': 'Could not send the email. Check email configuration and try again.'}, status=503)
        return Response({'message': 'Password setup link sent. The existing password remains valid until changed.'})


class SystemInfoView(APIView):
    """GET /api/auth/system-info/"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if _role(request.user) not in PRINCIPAL_ROLES:
            return Response({'error': 'Permission denied.'}, status=403)
        from students.models import StudentProfile
        return Response({
            'total_users':      User.objects.filter(is_active=True).count(),
            'active_students':  User.objects.filter(role__name='STUDENT', is_active=True).count(),
            'staff_count':      User.objects.exclude(role__name__in=['STUDENT', 'ALUMNI']).count(),
            'department_count': Department.objects.filter(is_active=True).count(),
            'programme_count':  Programme.objects.count(),
        })
