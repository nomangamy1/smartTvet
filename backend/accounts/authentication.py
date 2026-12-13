from rest_framework.exceptions import PermissionDenied, AuthenticationFailed
from rest_framework_simplejwt.authentication import JWTAuthentication


class StudentApplicationJWTAuthentication(JWTAuthentication):
    password_change_allowed_paths = {
        '/api/auth/me/',
        '/api/auth/logout/',
        '/api/auth/change-password/',
    }
    pending_student_allowed_paths = {
        '/api/auth/me/',
        '/api/auth/logout/',
        '/api/auth/change-password/',
        '/api/students/application-status/',
    }

    def authenticate(self, request):
        result = super().authenticate(request)
        if result is None:
            return None

        user, token = result
        if token.get('token_version', 0) != user.token_version:
            raise AuthenticationFailed('This session is no longer valid.', code='session_revoked')
        if user.must_change_password and request.path not in self.password_change_allowed_paths:
            raise PermissionDenied('You must change your password before continuing.')
        if user.role_name == 'STUDENT':
            profile = getattr(user, 'student_profile', None)
            if (
                (profile is None or profile.status != 'ACTIVE')
                and request.path not in self.pending_student_allowed_paths
            ):
                raise PermissionDenied('Your application is not active yet.')

        return user, token
