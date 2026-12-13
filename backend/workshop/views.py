from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated, BasePermission
from .models import Workshop, Equipment, PracticalSession
from .serializers import WorkshopSerializer, EquipmentSerializer, PracticalSessionSerializer

class WorkshopAccess(BasePermission):
    message = 'Trainer workshop access is unavailable until practical sessions can be scoped to assigned classes and units.'

    def has_permission(self, request, view):
        return False


class WorkshopViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, WorkshopAccess]
    queryset = Workshop.objects.all()
    serializer_class = WorkshopSerializer

class EquipmentViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, WorkshopAccess]
    queryset = Equipment.objects.all()
    serializer_class = EquipmentSerializer

class PracticalSessionViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, WorkshopAccess]
    queryset = PracticalSession.objects.all()
    serializer_class = PracticalSessionSerializer
