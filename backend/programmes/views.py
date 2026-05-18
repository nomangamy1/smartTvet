from rest_framework import generics
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.db.models import Q
from .models import Department, Programme, IntakeGroup
from .serializers import DepartmentSerializer, ProgrammeSerializer, IntakeGroupSerializer

# --- 1. DepartmentListView ---
class DepartmentListView(generics.ListAPIView):
    queryset = Department.objects.all().order_by('id')
    serializer_class = DepartmentSerializer
    permission_classes = [AllowAny]

# --- 2. ProgrammeListView (FIXED: Uses exact schema match) ---
class ProgrammeListView(generics.ListAPIView):
    serializer_class = ProgrammeSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = Programme.objects.all().order_by('id')
        dept_id = self.request.query_params.get('department')
        if dept_id:
            queryset = queryset.filter(department=dept_id)
        return queryset

# --- 3. ProgrammeDetailView ---
class ProgrammeDetailView(generics.RetrieveAPIView):
    queryset = Programme.objects.filter(is_active=True)
    serializer_class = ProgrammeSerializer
    permission_classes = [AllowAny]

# --- 4. IntakeGroupView (ROBUST OVERHAUL: Resolves broken cascading options) ---
class IntakeGroupView(generics.ListAPIView):
    serializer_class = IntakeGroupSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = IntakeGroup.objects.all().order_by('id')
        programme_param = self.request.query_params.get('programme')
        
        if programme_param:
            param = str(programme_param).strip()
            if param.isdigit():
                # Check both primary key ID and code dynamically
                queryset = queryset.filter(
                    Q(programme_id=param) | Q(programme__code__iexact=param)
                )
            else:
                # Case-insensitive string matching for codes (e.g., DI-CS-02)
                queryset = queryset.filter(programme__code__iexact=param)
                
        return queryset

# --- 5. UnitTrainerAssignmentView ---
class UnitTrainerAssignmentView(APIView):
    permission_classes = [AllowAny]
    def get(self, request):
        return Response({"message": "Trainer assignments data fetched."}, status=status.HTTP_200_OK)
    def post(self, request):
        return Response({"message": "Assignment processed successfully."}, status=status.HTTP_201_CREATED)

# --- 6. ProgrammeRequestView ---
class ProgrammeRequestView(APIView):
    permission_classes = [AllowAny]
    def get(self, request, pk=None):
        return Response({"message": "Programme requests list fetched."}, status=status.HTTP_200_OK)
    def post(self, request):
        return Response({"message": "Programme change request submitted."}, status=status.HTTP_201_CREATED)

# --- 7. MyDeptProgrammesView ---
class MyDeptProgrammesView(APIView):
    permission_classes = [AllowAny]
    def get(self, request):
        return Response({"message": "Department-specific curriculum routes initialized."}, status=status.HTTP_200_OK)
