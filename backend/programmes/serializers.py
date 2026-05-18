from rest_framework import serializers
from .models import Department, Programme, IntakeGroup

class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = ['id', 'name', 'code', 'description']

class ProgrammeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Programme
        fields = ['id', 'academic_department', 'name', 'code', 'level', 'duration_months', 'is_active']

class IntakeGroupSerializer(serializers.ModelSerializer):
    class Meta:
        model = IntakeGroup
        fields = ['id', 'programme', 'name', 'intake_month', 'intake_year', 'status', 'capacity', 'start_date']
