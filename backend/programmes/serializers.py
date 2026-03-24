from rest_framework import serializers
from accounts.models import Department
from .models import Programme


class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Department
        fields = ['id', 'code', 'name', 'description', 'is_active']


class ProgrammeSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Programme
        fields = ['id', 'code', 'name', 'level', 'duration_months',
                  'description', 'capacity', 'is_active', 'min_grade']


class ProgrammeListSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Programme
        fields = ['id', 'code', 'name', 'level', 'duration_months', 'is_active']
