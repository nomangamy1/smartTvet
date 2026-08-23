from rest_framework import serializers
from accounts.models import Department
from .models import Programme, IntakeGroup

class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = ['id', 'name', 'code', 'description', 'is_active']

class ProgrammeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Programme
        fields = ['id', 'department', 'name', 'code', 'level']

class IntakeGroupSerializer(serializers.ModelSerializer):
    class Meta:
        model = IntakeGroup
        fields = ['id', 'name', 'code']
