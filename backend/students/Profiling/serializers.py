from rest_framework import serializers
from .models import StudentProfile

class StudentProfileSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    programme_name = serializers.CharField(source='enrollments.first.programme.name', read_only=True)

    class Meta:
        model = StudentProfile
        fields = [
            'id', 'admission_number', 'status', 'full_name', 
            'phone_number', 'county', 'intake_year', 'intake_month',
            'programme_name', 'photo'
        ]

    def get_full_name(self, obj):
        return f"{obj.user.first_name} {obj.user.last_name}"
