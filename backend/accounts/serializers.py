from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from django.contrib.auth import authenticate
from rest_framework import serializers

class EmailTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['role'] = user.role
        return token

    def validate(self, attrs):
        email = attrs.get('email')
        password = attrs.get('password')
        
        # Authenticate using the custom EmailBackend
        user = authenticate(username=email, password=password)
        
        if user is None:
            raise serializers.ValidationError('No active account found with the given credentials.')
            
        return super().validate({'username': email, 'password': password})
