from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from .models import Department, Programme, IntakeGroup
from rest_framework.response import Response
from rest_framework.decorators import action

# Placeholder Viewsets matching your URL structures
class DepartmentViewSet(viewsets.ModelViewSet):
    queryset = Department.objects.all()
    permission_classes = [IsAuthenticated]

class ProgrammeViewSet(viewsets.ModelViewSet):
    queryset = Programme.objects.all()
    permission_classes = [IsAuthenticated]

class IntakeGroupViewSet(viewsets.ModelViewSet):
    queryset = IntakeGroup.objects.all()
    permission_classes = [IsAuthenticated]
