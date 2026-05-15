from rest_framework import serializers
from students.models import StudentProfile
from .models import Enrollment

class StudentProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = StudentProfile
        fields = [
            'admission_number', 'course_name', 'department', 
            'intake_period', 'field_of_interest', 'home_county'
        ]

class EnrollmentSerializer(serializers.ModelSerializer):
    student = StudentProfileSerializer(read_only=True)
    
    class Meta:
        model = Enrollment
        fields = ['id', 'student', 'enrollment_date', 'status']
