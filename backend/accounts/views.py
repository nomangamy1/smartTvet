from rest_framework import status, generics
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import get_user_model

from .models import AuditLog, Role
from .serializers import (
    SmartTVETTokenSerializer,
    UserSerializer,
    RegisterSerializer,
    ChangePasswordSerializer,
)

User = get_user_model()


def get_client_ip(request):
    x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded_for:
        return x_forwarded_for.split(',')[0]
    return request.META.get('REMOTE_ADDR')


def log_action(user, action, request, details=None):
    AuditLog.objects.create(
        user=user,
        action=action,
        ip_address=get_client_ip(request),
        user_agent=request.META.get('HTTP_USER_AGENT', ''),
        details=details or {},
    )


class LoginView(TokenObtainPairView):
    serializer_class = SmartTVETTokenSerializer
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        email = request.data.get('email', '')
        user = None

        # Pre-check to provide clearer 403/401 outcomes
        try:
            user = User.objects.get(email=email)
            if user.is_locked:
                return Response(
                    {'error': 'Account is locked. Contact your administrator.'},
                    status=status.HTTP_403_FORBIDDEN
                )
        except User.DoesNotExist:
            log_action(None, AuditLog.ACTION_FAILED_LOGIN, request, {'email': email})
            return Response(
                {'error': 'Invalid credentials.', 'details': {'email': ['User not found']}},
                status=status.HTTP_401_UNAUTHORIZED
            )

        try:
            response = super().post(request, *args, **kwargs)
        except Exception as exc:
            # SimpleJWT / serializer errors may raise instead of returning a Response.
            # Normalize into a consistent 401 payload for the frontend.
            details = {}
            status_code = status.HTTP_401_UNAUTHORIZED

            if hasattr(exc, 'detail'):
                details = exc.detail
            elif hasattr(exc, 'args') and exc.args:
                details = {'error': str(exc.args[0])}

            # Update lock counters if we have a user
            if user is not None:
                user.failed_login_attempts += 1
                if user.failed_login_attempts >= 5:
                    user.is_locked = True
                user.save(update_fields=['failed_login_attempts', 'is_locked'])
                log_action(user, AuditLog.ACTION_FAILED_LOGIN, request, {'details': details})

            return Response(
                {
                    'error': 'Login failed',
                    'details': details,
                    'user_state': {
                        'is_active': getattr(user, 'is_active', None),
                        'is_locked': getattr(user, 'is_locked', None),
                        'must_change_password': getattr(user, 'must_change_password', None),
                        'role': getattr(getattr(user, 'role', None), 'name', None),
                    },
                },
                status=status_code,
            )

        if response.status_code == 200:
            user.failed_login_attempts = 0
            user.last_login_ip = get_client_ip(request)
            user.save(update_fields=['failed_login_attempts', 'last_login_ip'])
            log_action(user, AuditLog.ACTION_LOGIN, request)
            # Inject user data into response
            response.data['user'] = {
                'id':                   user.id,
                'email':                user.email,
                'first_name':           user.first_name,
                'last_name':            user.last_name,
                'full_name':            user.get_full_name(),
                'role':                 user.role.name if user.role else None,
                'department_id':        user.department_id,
                'department_name':      user.department.name if user.department else None,
                'department_code':      user.department.code if user.department else None,
                'must_change_password': user.must_change_password,
            }
            return response

        # Non-200 response: normalize debug payload if possible
        if user is not None:
            user.failed_login_attempts += 1
            if user.failed_login_attempts >= 5:
                user.is_locked = True
            user.save(update_fields=['failed_login_attempts', 'is_locked'])
            log_action(user, AuditLog.ACTION_FAILED_LOGIN, request)

        response.data = {
            'error': 'Login failed',
            'details': response.data,
            'user_state': {
                'is_active': getattr(user, 'is_active', None),
                'is_locked': getattr(user, 'is_locked', None),
                'must_change_password': getattr(user, 'must_change_password', None),
                'role': getattr(getattr(user, 'role', None), 'name', None),
            },
        }
        return response


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        try:
            refresh_token = request.data.get('refresh')
            token = RefreshToken(refresh_token)
            token.blacklist()
            log_action(request.user, AuditLog.ACTION_LOGOUT, request)
            return Response({'message': 'Successfully logged out.'}, status=status.HTTP_200_OK)
        except Exception:
            return Response({'error': 'Invalid token.'}, status=status.HTTP_400_BAD_REQUEST)


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        log_action(user, AuditLog.ACTION_LOGIN, request, {'action': 'registration'})
        return Response(
            {'message': f'Account created for {user.full_name}.'},
            status=status.HTTP_201_CREATED
        )


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        return self.request.user

    def update(self, request, *args, **kwargs):
        response = super().update(request, *args, **kwargs)
        log_action(request.user, AuditLog.ACTION_PROFILE_UPDATE, request)
        return response


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            request.user.set_password(serializer.validated_data['new_password'])
            request.user.save()
            log_action(request.user, AuditLog.ACTION_PASSWORD_CHANGE, request)
            return Response({'message': 'Password updated successfully.'})
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class AuditLogView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # Only principals can see full audit logs
        user = request.user
        if user.role and user.role.name == Role.PRINCIPAL:
            from .models import AuditLog
            logs = AuditLog.objects.all()[:100]
        else:
            from .models import AuditLog
            logs = AuditLog.objects.filter(user=user)[:50]

        data = [
            {
                'id': log.id,
                'user': log.user.full_name if log.user else 'Unknown',
                'action': log.action,
                'ip_address': log.ip_address,
                'timestamp': log.timestamp,
                'details': log.details,
            }
            for log in logs
        ]
        return Response(data)
class DashboardSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # Only allow Principal, Registrar or Deputy to see global stats
        if not hasattr(request.user, 'role') or request.user.role.name not in ['PRINCIPAL', 'REGISTRAR', 'DEPUTY_PRINCIPAL']:
            return Response({"error": "Unauthorized"}, status=status.HTTP_403_FORBIDDEN)

        data = {
            "total_students": User.objects.filter(role__name='STUDENT').count(),
            "total_trainers": User.objects.filter(role__name='TRAINER').count(),
            "total_hods": User.objects.filter(role__name='HOD').count(),
            "department_stats": [
                {"name": "ICT", "count": User.objects.filter(department__code='ICT', role__name='STUDENT').count()},
                {"name": "EEE", "count": User.objects.filter(department__code='EEE', role__name='STUDENT').count()},
            ],
            "recent_activities": list(AuditLog.objects.order_by('-timestamp').values('action', 'timestamp')[:5])
        }
        return Response(data)

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .serializers import UserSerializer

class UserMeView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data)

class NotificationsView(APIView):
    def get(self, request):
        return Response([], status=200)

class AuditLogView(APIView):
    def get(self, request):
        return Response([], status=200)
