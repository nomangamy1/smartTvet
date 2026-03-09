from rest_framework import generics, permissions
from .models import Department, Programme
from .serializers import DepartmentSerializer, ProgrammeSerializer, ProgrammeListSerializer


class ProgrammeListView(generics.ListAPIView):
    """Public endpoint — used in registration dropdown."""
    queryset = Programme.objects.filter(is_active=True).select_related('department')
    serializer_class = ProgrammeListSerializer
    permission_classes = [permissions.AllowAny]


class ProgrammeDetailView(generics.RetrieveAPIView):
    queryset = Programme.objects.filter(is_active=True).prefetch_related('units')
    serializer_class = ProgrammeSerializer
    permission_classes = [permissions.AllowAny]


class DepartmentListView(generics.ListAPIView):
    queryset = Department.objects.all()
    serializer_class = DepartmentSerializer
    permission_classes = [permissions.AllowAny]