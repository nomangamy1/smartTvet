from rest_framework import viewsets
from .models import Workshop, Equipment, PracticalSession
from .serializers import WorkshopSerializer, EquipmentSerializer, PracticalSessionSerializer

class WorkshopViewSet(viewsets.ModelViewSet):
    queryset = Workshop.objects.all()
    serializer_class = WorkshopSerializer

class EquipmentViewSet(viewsets.ModelViewSet):
    queryset = Equipment.objects.all()
    serializer_class = EquipmentSerializer

class PracticalSessionViewSet(viewsets.ModelViewSet):
    queryset = PracticalSession.objects.all()
    serializer_class = PracticalSessionSerializer
