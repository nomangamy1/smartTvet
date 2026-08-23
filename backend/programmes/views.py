from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework import permissions
from accounts.models import Department
from .models import Programme, IntakeGroup

PRINCIPAL_ROLES = ('PRINCIPAL', 'DEPUTY_PRINCIPAL')


class IsPrincipalOrReadOnly(permissions.BasePermission):
    """Write operations restricted to Principal/Deputy Principal; reads open to all authenticated users."""
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.method in permissions.SAFE_METHODS:
            return True
        return getattr(request.user.role, 'name', None) in PRINCIPAL_ROLES


class DepartmentViewSet(viewsets.ModelViewSet):
    permission_classes = [IsPrincipalOrReadOnly]

    def get_queryset(self):
        user = self.request.user
        role = getattr(user.role, 'name', None)
        # Principal/Deputy see all departments (including inactive) so they can reactivate
        if role in PRINCIPAL_ROLES:
            return Department.objects.all()
        # Everyone else sees only active departments
        return Department.objects.filter(is_active=True)

    def get_serializer_class(self):
        from .serializers import DepartmentSerializer
        return DepartmentSerializer

    @action(detail=False, methods=['get'], url_path='my', permission_classes=[IsAuthenticated])
    def my_department(self, request):
        """GET /api/programmes/departments/my/ — returns the calling user's department."""
        dept = getattr(request.user, 'department', None)
        if not dept:
            return Response({'error': 'You are not assigned to a department yet.'}, status=404)
        from .serializers import DepartmentSerializer
        return Response(DepartmentSerializer(dept).data)


class ProgrammeViewSet(viewsets.ModelViewSet):
    queryset = Programme.objects.all()
    permission_classes = [IsPrincipalOrReadOnly]

    def get_serializer_class(self):
        from .serializers import ProgrammeSerializer
        return ProgrammeSerializer


class IntakeGroupViewSet(viewsets.ModelViewSet):
    queryset = IntakeGroup.objects.all()
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        from .serializers import IntakeGroupSerializer
        return IntakeGroupSerializer
