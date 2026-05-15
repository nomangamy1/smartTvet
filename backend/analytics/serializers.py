from rest_framework import serializers

class DashboardSummarySerializer(serializers.Serializer):
    total_students = serializers.IntegerField()
    active_programmes = serializers.IntegerField()
    total_departments = serializers.IntegerField()
