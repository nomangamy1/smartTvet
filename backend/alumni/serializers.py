from rest_framework import serializers
from .models import AlumniProfile, EmploymentUpdate, EducationUpdate, AlumniStory

class AlumniProfileSerializer(serializers.ModelSerializer):
    student_name = serializers.ReadOnlyField(source='student.get_full_name')
    programme_name = serializers.ReadOnlyField(source='programme_completed.name')

    class Meta:
        model = AlumniProfile
        fields = [
            'id', 'student', 'student_name', 'programme_completed', 
            'programme_name', 'graduation_date', 'graduation_year', 
            'intake_month', 'certificate_number', 'employment_status', 
            'current_employer', 'job_title', 'industry_sector', 
            'is_visible', 'linkedin_url'
        ]
        read_only_fields = ['student', 'graduation_date', 'graduation_year']

class AlumniProfileUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = AlumniProfile
        fields = [
            'employment_status', 'current_employer', 'job_title', 
            'industry_sector', 'is_visible', 'linkedin_url'
        ]

class EmploymentUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = EmploymentUpdate
        fields = '__all__'

class EducationUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = EducationUpdate
        fields = '__all__'

class AlumniStorySerializer(serializers.ModelSerializer):
    class Meta:
        model = AlumniStory
        fields = '__all__'
