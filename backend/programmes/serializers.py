from rest_framework import serializers
from .models import Department, Programme

class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = ['id', 'code', 'name']

class ProgrammeListSerializer(serializers.ModelSerializer):
    class Meta:
        model = Programme
        fields = ['id', 'code', 'name', 'level', 'duration_months', 'is_active']

class ProgrammeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Programme
        fields = '__all__'

class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = '__all__'
