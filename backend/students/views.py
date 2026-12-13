from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import Role
from programmes.models import Programme, ProgrammeIntake
from .models import StudentProfile

User = get_user_model()


def open_intakes():
    today = timezone.localdate()
    return ProgrammeIntake.objects.filter(
        is_open=True, opens_on__lte=today, closes_on__gte=today,
    ).select_related('programme__department')


class StudentSignupSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)
    admission_number = serializers.CharField(max_length=50)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    phone_number = serializers.CharField(max_length=15)
    programme = serializers.PrimaryKeyRelatedField(queryset=Programme.objects.all())
    intake_month = serializers.ChoiceField(choices=StudentProfile.INTAKE_MONTH_CHOICES)
    intake_year = serializers.IntegerField(min_value=2000, max_value=2100)
    fields_of_interest = serializers.ListField(
        child=serializers.CharField(max_length=80),
        max_length=20,
        required=False,
        default=list,
    )

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return value

    def validate_admission_number(self, value):
        value = value.strip()
        if StudentProfile.objects.filter(admission_number__iexact=value).exists():
            raise serializers.ValidationError('This admission number is already registered.')
        return value

    def validate_password(self, value):
        try:
            validate_password(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc
        return value

    def validate(self, attrs):
        is_open = open_intakes().filter(
            programme=attrs['programme'],
            month=attrs['intake_month'],
            year=attrs['intake_year'],
        ).exists()
        if not is_open:
            raise serializers.ValidationError({
                'intake_month': 'Applications are not open for this programme and intake.'
            })
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        fields_of_interest = validated_data.pop('fields_of_interest')
        password = validated_data.pop('password')
        role, _ = Role.objects.get_or_create(name='STUDENT')
        user = User.objects.create_user(
            email=validated_data.pop('email'),
            password=password,
            first_name=validated_data.pop('first_name').strip(),
            last_name=validated_data.pop('last_name').strip(),
            role=role,
        )
        return StudentProfile.objects.create(
            user=user,
            status='PENDING',
            fields_of_interest=fields_of_interest,
            **validated_data,
        )


class RegistrationOptionsView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        programmes = {}
        for intake in open_intakes():
            programme = intake.programme
            item = programmes.setdefault(programme.id, {
                'id': programme.id,
                'name': programme.name,
                'code': programme.code,
                'level': programme.level,
                'entry_requirement': programme.entry_requirement,
                'department': programme.department.name,
                'intakes': [],
            })
            item['intakes'].append({'month': intake.month, 'year': intake.year})

        return Response({'programmes': list(programmes.values())})


class DirectStudentSignupView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = StudentSignupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile = serializer.save()
        return Response({
            'message': 'Application submitted. You can sign in to check its status while the Registrar reviews it.',
            'email': profile.user.email,
            'admission_number': profile.admission_number,
            'status': profile.status,
        }, status=status.HTTP_201_CREATED)


class VerifyStudentAccountView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = request.data.get('email', '').strip().lower()
        if not email:
            return Response({'error': 'Email is required.'}, status=status.HTTP_400_BAD_REQUEST)
        if not User.objects.filter(email__iexact=email).exists():
            return Response({'error': 'Account not found.'}, status=status.HTTP_404_NOT_FOUND)
        return Response({'message': 'Account found.', 'email': email})


class StudentApplicationStatusView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = get_object_or_404(
            StudentProfile.objects.select_related('user', 'programme__department', 'class_group'),
            user=request.user,
        )
        declarations = profile.module_declarations.select_related('schedule__module')
        if profile.class_group:
            declarations = declarations.filter(schedule__class_code=profile.class_group.code)
        declaration = declarations.order_by('-declared_at').first()
        schedule = declaration.schedule if declaration else None
        return Response({
            'full_name': request.user.get_full_name(),
            'email': request.user.email,
            'admission_number': profile.admission_number,
            'phone_number': profile.phone_number,
            'status': profile.status,
            'rejection_reason': profile.rejection_reason,
            'programme': profile.programme.name,
            'programme_code': profile.programme.code,
            'department': profile.programme.department.name,
            'intake_month': profile.intake_month,
            'intake_year': profile.intake_year,
            'class_code': profile.class_group.code if profile.class_group else (schedule.class_code if schedule else None),
            'module_name': schedule.module.module_name if schedule else None,
        })


class StudentListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role_name not in {
            'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR',
            'DEAN_OF_STUDENTS',
        }:
            return Response({'error': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)

        profiles = StudentProfile.objects.select_related(
            'user', 'programme', 'programme__department', 'class_group'
        ).order_by('admission_number')
        return Response({
            'results': [
                {
                    'id': profile.id,
                    'admission_number': profile.admission_number,
                    'full_name': profile.user.get_full_name(),
                    'email': profile.user.email,
                    'programme_name': profile.programme.name,
                    'status': profile.status,
                    'class_code': profile.class_group.code if profile.class_group else None,
                }
                for profile in profiles
            ]
        })


class StudentMeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = StudentProfile.objects.filter(user=request.user).select_related(
            'programme', 'programme__department'
        ).first()
        if profile is None:
            return Response({
                'full_name': request.user.get_full_name(),
                'admission_number': None,
                'programme_name': None,
                'department_name': None,
                'intake_month': None,
                'intake_year': None,
                'intake_label': None,
                'class_code': None,
                'status': None,
            })

        return Response({
            'full_name': request.user.get_full_name(),
            'admission_number': profile.admission_number,
            'programme_name': profile.programme.name,
            'department_name': profile.programme.department.name,
            'intake_month': profile.intake_month,
            'intake_year': profile.intake_year,
            'intake_label': (
                f'{profile.intake_month} {profile.intake_year}'
                if profile.intake_month and profile.intake_year
                else None
            ),
            'class_code': profile.class_group.code if profile.class_group else None,
            'status': profile.status,
        })
