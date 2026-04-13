from rest_framework import serializers
from django.contrib.auth import get_user_model
from django.db import transaction
from .models import StudentProfile, NextOfKin, DisabilityRecord, Enrollment
from programmes.models import Programme

User = get_user_model()


# ── Sub-serializers ───────────────────────────────────────────

class NextOfKinSerializer(serializers.ModelSerializer):
    class Meta:
        model = NextOfKin
        exclude = ['student']


class DisabilityRecordSerializer(serializers.ModelSerializer):
    disability_type_display = serializers.CharField(
        source='get_disability_type_display', read_only=True
    )
    severity_display = serializers.CharField(
        source='get_severity_display', read_only=True
    )

    class Meta:
        model = DisabilityRecord
        exclude = ['student']


class EnrollmentSerializer(serializers.ModelSerializer):
    programme_name = serializers.CharField(source='programme.name', read_only=True)
    programme_code = serializers.CharField(source='programme.code', read_only=True)
    level_display = serializers.CharField(source='programme.get_level_display', read_only=True)

    class Meta:
        model = Enrollment
        fields = [
            'id', 'programme', 'programme_name', 'programme_code',
            'level_display', 'status', 'is_ai_recommended',
            'academic_year', 'term', 'enrolled_at'
        ]


# ── Main Registration Serializer ──────────────────────────────

class StudentRegistrationSerializer(serializers.Serializer):
    """
    All-in-one serializer for the multi-step self-registration form.
    Wraps: User account + StudentProfile + NextOfKin + DisabilityRecord + Enrollment
    """

    # Step 1 — Account
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100)
    phone = serializers.CharField(max_length=15)

    # Step 2 — Personal details
    date_of_birth = serializers.DateField()
    gender = serializers.ChoiceField(choices=[('M','Male'),('F','Female'),('O','Other'),('N','Prefer not to say')])
    national_id = serializers.CharField(max_length=20, required=False, allow_blank=True)
    nationality = serializers.CharField(default='Kenyan')
    religion = serializers.CharField(required=False, allow_blank=True)
    marital_status = serializers.ChoiceField(
        choices=[('S','Single'),('M','Married'),('D','Divorced'),('W','Widowed')],
        default='S'
    )

    # Step 2 — Location
    county = serializers.CharField(max_length=40)
    sub_county = serializers.CharField(max_length=60, required=False, allow_blank=True)
    ward = serializers.CharField(max_length=60, required=False, allow_blank=True)
    postal_address = serializers.CharField(max_length=100, required=False, allow_blank=True)

    # Step 3 — Academic background
    kcse_index_number = serializers.CharField(required=False, allow_blank=True)
    kcse_year = serializers.IntegerField(required=False, allow_null=True)
    kcse_mean_grade = serializers.CharField(max_length=5, required=False, allow_blank=True)
    kcse_points = serializers.DecimalField(max_digits=4, decimal_places=1, required=False, allow_null=True)
    previous_institution = serializers.CharField(required=False, allow_blank=True)
    areas_of_interest = serializers.CharField(required=False, allow_blank=True)

    # Step 4 — Next of kin
    kin_full_name = serializers.CharField(max_length=150)
    kin_relationship = serializers.ChoiceField(choices=[
        ('Father','Father'),('Mother','Mother'),('Guardian','Guardian'),
        ('Sibling','Sibling'),('Spouse','Spouse'),('Uncle','Uncle'),
        ('Aunt','Aunt'),('Other','Other'),
    ])
    kin_phone_number = serializers.CharField(max_length=15)
    kin_alternative_phone = serializers.CharField(required=False, allow_blank=True)
    kin_email = serializers.EmailField(required=False, allow_blank=True)
    kin_id_number = serializers.CharField(required=False, allow_blank=True)
    kin_occupation = serializers.CharField(required=False, allow_blank=True)
    kin_county = serializers.CharField(required=False, allow_blank=True)

    # Step 5 — Disability
    has_disability = serializers.BooleanField(default=False)
    disability_type = serializers.CharField(required=False, allow_blank=True)
    disability_severity = serializers.CharField(required=False, allow_blank=True)
    disability_description = serializers.CharField(required=False, allow_blank=True, style={'base_template': 'textarea.html'})
    support_required = serializers.CharField(required=False, allow_blank=True)

    # Step 6 — Programme enrollment
    programme_id = serializers.IntegerField()
    accept_ai_recommendation = serializers.BooleanField(default=False)

    def validate_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate_programme_id(self, value):
        try:
            return Programme.objects.get(pk=value, is_active=True)
        except Programme.DoesNotExist:
            raise serializers.ValidationError("Selected programme does not exist or is inactive.")

    @transaction.atomic
    def create(self, validated_data):
        from accounts.models import Role

        # 1. Create User account with STUDENT role
        student_role = Role.objects.get(name=Role.STUDENT)
        user = User.objects.create_user(
            email=validated_data['email'],
            password=validated_data['password'],
            first_name=validated_data['first_name'],
            last_name=validated_data['last_name'],
            phone=validated_data.get('phone', ''),
        )
        user.role = student_role
        user.save()

        # 2. Create StudentProfile
        programme = validated_data['programme_id']  # already resolved to Programme obj
        profile = StudentProfile.objects.create(
            user=user,
            date_of_birth=validated_data['date_of_birth'],
            gender=validated_data['gender'],
            national_id=validated_data.get('national_id', ''),
            nationality=validated_data.get('nationality', 'Kenyan'),
            religion=validated_data.get('religion', ''),
            marital_status=validated_data.get('marital_status', 'S'),
            phone_number=validated_data.get('phone', ''),
            county=validated_data['county'],
            sub_county=validated_data.get('sub_county', ''),
            ward=validated_data.get('ward', ''),
            postal_address=validated_data.get('postal_address', ''),
            kcse_index_number=validated_data.get('kcse_index_number', ''),
            kcse_year=validated_data.get('kcse_year'),
            kcse_mean_grade=validated_data.get('kcse_mean_grade', ''),
            kcse_points=validated_data.get('kcse_points'),
            previous_institution=validated_data.get('previous_institution', ''),
            areas_of_interest=validated_data.get('areas_of_interest', ''),
        )

        # 3. Apply AI placement result if stored in context
        ai_result = self.context.get('ai_result')
        if ai_result:
            profile.ai_recommended_programme_id = ai_result.get('programme_id')
            profile.ai_placement_confidence = ai_result.get('confidence')
            profile.ai_placement_reason = ai_result.get('reason', '')
            profile.save()

        # 4. Create Next of Kin
        NextOfKin.objects.create(
            student=profile,
            full_name=validated_data['kin_full_name'],
            relationship=validated_data['kin_relationship'],
            phone_number=validated_data['kin_phone_number'],
            alternative_phone=validated_data.get('kin_alternative_phone', ''),
            email=validated_data.get('kin_email', ''),
            id_number=validated_data.get('kin_id_number', ''),
            occupation=validated_data.get('kin_occupation', ''),
            county=validated_data.get('kin_county', ''),
            is_primary=True,
        )

        # 5. Create Disability Record
        DisabilityRecord.objects.create(
            student=profile,
            has_disability=validated_data.get('has_disability', False),
            disability_type=validated_data.get('disability_type', ''),
            severity=validated_data.get('disability_severity', ''),
            description=validated_data.get('disability_description', ''),
            support_required=validated_data.get('support_required', ''),
        )

        # 6. Create Enrollment
        is_ai_pick = (
            ai_result and
            str(ai_result.get('programme_id')) == str(programme.id) and
            validated_data.get('accept_ai_recommendation', False)
        )
        Enrollment.objects.create(
            student=profile,
            programme=programme,
            is_ai_recommended=is_ai_pick,
        )

        return profile


# ── Profile Read Serializer ────────────────────────────────────

class StudentProfileSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source='user.full_name', read_only=True)
    email = serializers.CharField(source='user.email', read_only=True)
    gender_display = serializers.CharField(source='get_gender_display', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    next_of_kin = NextOfKinSerializer(many=True, read_only=True)
    disability_record = DisabilityRecordSerializer(read_only=True)
    enrollments = EnrollmentSerializer(many=True, read_only=True)
    ai_recommended_programme_name = serializers.CharField(
        source='ai_recommended_programme.name', read_only=True
    )
    age = serializers.ReadOnlyField()

    class Meta:
        model = StudentProfile
        fields = [
            'id', 'admission_number', 'full_name', 'email',
            'date_of_birth', 'age', 'gender', 'gender_display',
            'national_id', 'nationality', 'county', 'sub_county',
            'phone_number', 'status', 'status_display',
            'kcse_mean_grade', 'kcse_points', 'areas_of_interest',
            'intake_year', 'intake_term',
            'ai_recommended_programme_name', 'ai_placement_confidence', 'ai_placement_reason',
            'next_of_kin', 'disability_record', 'enrollments',
            'created_at',
        ]


class StudentListSerializer(serializers.ModelSerializer):
    """Lightweight — for tables and lists."""
    full_name = serializers.CharField(source='user.full_name', read_only=True)
    email = serializers.CharField(source='user.email', read_only=True)
    programme = serializers.SerializerMethodField()
    programme_name = serializers.SerializerMethodField()
    programme_code = serializers.SerializerMethodField()

    class Meta:
        model = StudentProfile
        fields = [
            'id', 'admission_number', 'full_name', 'email',
            'gender', 'county', 'status', 'intake_month','intake_year', 'programme', 'programme_name', 'programme_code', 'created_at'
        ]

    def get_programme(self, obj):
        enrollment = obj.enrollments.filter(status='ENROLLED').first()
        return enrollment.programme.name if enrollment else None

    def get_programme_name(self, obj):
        enrollment = obj.enrollments.filter(status='ENROLLED').select_related('programme').first()
        return enrollment.programme.name if enrollment else None

    def get_programme_code(self, obj):
        enrollment = obj.enrollments.filter(status='ENROLLED').select_related('programme').first()
        return enrollment.programme.code if enrollment else None