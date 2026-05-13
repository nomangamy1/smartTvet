from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from .models import User, Role


class RoleSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Role
        fields = ['id', 'name', 'description']


class UserSerializer(serializers.ModelSerializer):
    role = serializers.SerializerMethodField()

    def get_role(self, obj):
        return obj.role.name if obj.role else None

    class Meta:
        model  = User
        fields = [
            'id', 'email', 'first_name', 'last_name',
            'role', 'department_id', 'department_name',
            'department_code', 'must_change_password', 'is_active',
        ]


class SmartTVETTokenSerializer(TokenObtainPairSerializer):
    # Ensure SimpleJWT validates credentials using our custom user field.
    # User.USERNAME_FIELD is set to 'email' in accounts/models.py.
    username_field = User.USERNAME_FIELD

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['email'] = user.email
        token['role']  = user.role.name if user.role else None
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        user = self.user
        data['user'] = {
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
        return data


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)
    # Frontend RegisterPage sends phone_number; make it optional so simple self-registration works.
    phone_number = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model  = User
        fields = ['email', 'first_name', 'last_name', 'password', 'phone_number']

    def create(self, validated_data):
        from accounts.models import Role

        student_role = Role.objects.filter(name='STUDENT').first()

        # Only pass phone_number if the User model/create_user supports it.
        create_kwargs = dict(validated_data)
        create_kwargs.pop('phone_number', None)

        user = User.objects.create_user(role=student_role, **create_kwargs)

        if 'phone_number' in validated_data:
            try:
                setattr(user, 'phone_number', validated_data.get('phone_number', ''))
                user.save(update_fields=['phone_number'])
            except Exception:
                # If the custom user model doesn't have phone_number, ignore.
                pass

        return user



class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(required=True)
    new_password = serializers.CharField(required=True, min_length=8)

    def validate_old_password(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError('Old password is not correct.')
        return value

    def save(self):
        user = self.context['request'].user
        user.set_password(self.validated_data['new_password'])
        user.must_change_password = False
        user.save()
        return user
