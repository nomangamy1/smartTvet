from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from .models import User, Department, Role
from programmes.models import Programme 

class PrincipalSummaryView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        hods = User.objects.filter(role__name='HOD')
        trainers = User.objects.filter(role__name='TRAINER')
        depts = Department.objects.all()
        
        return Response({
            "hod_count": hods.count(),
            "trainer_count": trainers.count(),
            "department_count": depts.count(),
            "student_count": User.objects.filter(role__name='STUDENT').count(),
            "staff": [
                {"id": u.id, "full_name": f"{u.first_name} {u.last_name}", "email": u.email, "role": u.role.name} 
                for u in (list(hods) + list(trainers))
            ],
            "departments": [
                {"id": d.id, "name": d.name, "hod": f"{d.hod.first_name} {d.hod.last_name}" if d.hod else "Unassigned"} 
                for d in depts
            ],
            "programmes": [
                {"id": p.id, "name": p.name} for p in Programme.objects.all()
            ]
        })

class CreateDepartmentView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request):
        name = request.data.get('name')
        if not name:
            return Response({"error": "Name required"}, status=status.HTTP_400_BAD_REQUEST)
        dept = Department.objects.create(name=name)
        return Response({"message": "Department created", "id": dept.id})

class CreateHODView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request):
        data = request.data
        try:
            role_hod = Role.objects.get(name='HOD')
            user = User.objects.create_user(
                email=data.get('email'),
                **{"password": data.get('password', 'Admin@2026')},
                first_name=data.get('first_name'),
                last_name=data.get('last_name'),
                role=role_hod
            )
            return Response({"message": "HOD created", "id": user.id})
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)
