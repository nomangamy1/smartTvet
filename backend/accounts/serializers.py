from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer, TokenRefreshSerializer
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.exceptions import AuthenticationFailed
from django.contrib.auth import get_user_model
from django.contrib.auth import authenticate
from rest_framework import serializers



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
