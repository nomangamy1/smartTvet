from rest_framework import serializers
from .models import Department, Programme, Unit


class UnitSerializer(serializers.ModelSerializer):
    class Meta:
        model = Unit
        fields = ['id', 'name', 'code', 'credit_hours', 'semester', 'is_core', 'description']


class ProgrammeSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.name', read_only=True)
    level_display = serializers.CharField(source='get_level_display', read_only=True)
    duration_display = serializers.CharField(source='get_duration_months_display', read_only=True)
    units = UnitSerializer(many=True, read_only=True)
    unit_count = serializers.SerializerMethodField()

    class Meta:
        model = Programme
        fields = [
            'id', 'name', 'code', 'department', 'department_name',
            'level', 'level_display', 'duration_months', 'duration_display',
            'description', 'capacity', 'is_active', 'subject_tags',
            'min_grade', 'unit_count', 'units',
        ]

    def get_unit_count(self, obj):
        return obj.units.count()


class ProgrammeListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for dropdowns."""
    department_name = serializers.CharField(source='department.name', read_only=True)
    level_display = serializers.CharField(source='get_level_display', read_only=True)

    class Meta:
        model = Programme
        fields = ['id', 'name', 'code', 'department_name', 'level_display', 'duration_months']


class DepartmentSerializer(serializers.ModelSerializer):
    programme_count = serializers.SerializerMethodField()

    class Meta:
        model = Department
        fields = ['id', 'name', 'code', 'description', 'programme_count']

    def get_programme_count(self, obj):
        return obj.programmes.filter(is_active=True).count()