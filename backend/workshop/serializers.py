from rest_framework import serializers
from .models import Workshop, Equipment, PracticalSession

class WorkshopSerializer(serializers.ModelSerializer):
    class Meta:
        model = Workshop
        fields = '__all__'

class EquipmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Equipment
        fields = '__all__'

class PracticalSessionSerializer(serializers.ModelSerializer):
    class Meta:
        model = PracticalSession
        fields = '__all__'
