from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from django.contrib.auth import authenticate
from rest_framework import serializers

class EmailTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['role'] = getattr(user.role, 'name', None)
        token['department_id'] = user.department_id
        token['department_name'] = user.department.name if user.department else None
        return token

    def validate(self, attrs):
        email = attrs.get('email')
        password = attrs.get('password')
        
        # Authenticate using the custom EmailBackend
        user = authenticate(email=email, password=password)
        
        if user is None:
            raise serializers.ValidationError('No active account found with the given credentials.')
            
        return super().validate({'email': email, 'password': password})
