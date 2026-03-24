from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from .models import User, Role


class RoleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Role
        fields = ['id', 'name', 'description']


class UserSerializer(serializers.ModelSerializer):
    role = RoleSerializer(read_only=True)
    full_name = serializers.ReadOnlyField()
    role_name = serializers.ReadOnlyField()

    class Meta:
        model = User
        fields = [
            'id', 'email', 'first_name', 'last_name',
            'full_name', 'phone', 'role', 'role_name',
            'profile_photo', 'date_joined', 'is_active',
            'must_change_password', 'department_id'
        ]
        read_only_fields = ['id', 'date_joined']


class SmartTVETTokenSerializer(TokenObtainPairSerializer):
    """Custom JWT serializer that injects role info into token."""

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['email'] = user.email
        token['full_name'] = user.full_name
        token['role'] = user.role_name
        token['role_display'] = str(user.role) if user.role else None
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        user = self.user
        data['user'] = {
            'id': user.id,
            'email': user.email,
            'full_name': user.full_name,
            'role': user.role_name,
            'role_display': str(user.role) if user.role else None,
            'profile_photo': user.profile_photo.url if user.profile_photo else None,
            'must_change_password': user.must_change_password,
            'department_name': user.department.name if user.department else None,
            'department_code': user.department.code if user.department else None,
        }
        return data


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    role = serializers.CharField()

    class Meta:
        model = User
        fields = ['email', 'first_name', 'last_name', 'phone', 'password', 'role']

    def validate_role(self, value):
        try:
            return Role.objects.get(name=value.upper())
        except Role.DoesNotExist:
            raise serializers.ValidationError(f"Role '{value}' does not exist.")

    def create(self, validated_data):
        role = validated_data.pop('role')
        user = User.objects.create_user(**validated_data)
        user.role = role
        user.save()
        return user


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(required=True)
    new_password = serializers.CharField(required=True, min_length=8)

    def validate_old_password(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError("Old password is incorrect.")
        return value