from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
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
        return token

    def validate(self, attrs):
        email = attrs.get('email')
        pw = attrs.get('password')

        # Authenticate using the custom EmailBackend
        user = authenticate(email=email, **{"password": pw})

        if user is None:
            raise serializers.ValidationError('No active account found with the given credentials.')

        return super().validate({'email': email, 'password': pw})
