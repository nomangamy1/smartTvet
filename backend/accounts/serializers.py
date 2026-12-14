from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer, TokenRefreshSerializer
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.exceptions import AuthenticationFailed
from django.contrib.auth import get_user_model
from django.contrib.auth import authenticate
from rest_framework import serializers
import hashlib
import secrets

from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone
from datetime import timedelta



class SmartTVETTokenSerializer(TokenObtainPairSerializer):
    """Login serializer — returns tokens + full user object."""
    username_field = 'email'

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['role'] = user.role_name
        token['department_id'] = user.department_id
        token['department_name'] = user.department.name if user.department else None
        token['full_name'] = user.get_full_name()
        token['must_change_password'] = user.must_change_password
        token['token_version'] = user.token_version
        return token

    def validate(self, attrs):
        email = attrs.get('email')
        pw = attrs.get('password')

        # Authenticate using the custom EmailBackend
        user = authenticate(email=email, **{"password": pw})

        if user is None:
            raise serializers.ValidationError('No active account found with the given credentials.')

        if getattr(settings, 'DEMO_MODE', False) is not True and user.role_name in ('PRINCIPAL', 'DEPUTY_PRINCIPAL', 'HOD', 'REGISTRAR'):
            from .models import PrivilegedLoginOTP
            PrivilegedLoginOTP.objects.filter(user=user, consumed_at=None).delete()
            code = f'{secrets.randbelow(1000000):06d}'
            challenge = secrets.token_urlsafe(32)
            otp = PrivilegedLoginOTP.objects.create(
                user=user,
                challenge=challenge,
                code_hash=hashlib.sha256(code.encode()).hexdigest(),
                expires_at=timezone.now() + timedelta(minutes=5),
                request_ip=self.context['request'].META.get('REMOTE_ADDR') if self.context.get('request') else None,
            )
            try:
                send_mail(
                    'Your SmartTVET privileged login code',
                    f'Your verification code is {code}. It expires in 5 minutes.',
                    settings.DEFAULT_FROM_EMAIL,
                    [user.email],
                    fail_silently=False,
                )
            except Exception as exc:
                otp.delete()
                raise serializers.ValidationError('Verification email could not be sent.') from exc
            return {
                'otp_required': True,
                'challenge': challenge,
                'expires_at': otp.expires_at.isoformat(),
            }

        return super().validate({'email': email, 'password': pw})


class SmartTVETTokenRefreshSerializer(TokenRefreshSerializer):
    def validate(self, attrs):
        token = self.token_class(attrs['refresh'])
        user = get_user_model().objects.filter(
            **{api_settings.USER_ID_FIELD: token.get(api_settings.USER_ID_CLAIM)}
        ).first()
        if not user or not user.is_active or token.get('token_version', 0) != user.token_version:
            raise AuthenticationFailed('This session is no longer valid.', code='session_revoked')
        return super().validate(attrs)
