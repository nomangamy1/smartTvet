"""
Department management.

Access matrix:
  PRINCIPAL / DEPUTY_PRINCIPAL — create/edit departments, assign HODs
  HOD                          — assign/remove trainers within their own department
  All authenticated users      — read departments

GET/POST  /api/auth/departments/
GET/PUT   /api/auth/departments/<id>/
POST      /api/auth/departments/<id>/assign-hod/      (Principal only)
POST      /api/auth/departments/<id>/assign-trainer/  (Principal OR owning HOD)
POST      /api/auth/departments/<id>/remove-trainer/  (Principal OR owning HOD)
POST      /api/auth/departments/<id>/add-programme/   (Principal only)
GET       /api/auth/departments/my/                   (HOD/Trainer — own dept)
GET       /api/auth/departments/unassigned/           (Principal OR HOD — role-filtered)
"""
from rest_framework.views import APIView
from rest_framework import permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from .models import User, Department


def _role(user):
    return getattr(user.role, 'name', None)

PRINCIPAL_ROLES = ('PRINCIPAL', 'DEPUTY_PRINCIPAL')


def _serialize_dept(d):
    return {
        'id':            d.id,
        'name':          d.name,
        'code':          d.code,
        'description':   d.description,
        'is_active':     d.is_active,
        'hod': {
            'id':        d.hod.id,
            'name':      d.hod.get_full_name(),
            'email':     d.hod.email,
        } if d.hod else None,
        'programmes': [
            {'id': p.id, 'code': p.code, 'name': p.name}
            for p in d.programmes.all()
        ],
        'trainer_count': d.trainer_count,
        'student_count': d.student_count,
        'trainers': [
            {'id': u.id, 'name': u.get_full_name(), 'email': u.email}
            for u in d.members.filter(role__name='TRAINER')
        ],
    }


class DepartmentListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        depts = Department.objects.filter(is_active=True).prefetch_related('programmes','members','hod')
        return Response([_serialize_dept(d) for d in depts])

    def post(self, request):
        if _role(request.user) not in PRINCIPAL_ROLES:
            return Response({'error': 'Only Principal can create departments.'}, status=403)

        name = request.data.get('name','').strip()
        code = request.data.get('code','').strip().upper()

        if not name or not code:
            return Response({'error': 'Name and code are required.'}, status=400)

        if Department.objects.filter(code=code).exists():
            return Response({'error': f'Department code {code} already exists.'}, status=400)

        dept = Department.objects.create(
            name        = name,
            code        = code,
            description = request.data.get('description',''),
        )

        # Optionally assign HOD immediately
        hod_id = request.data.get('hod_id')
        if hod_id:
            try:
                hod = User.objects.get(pk=hod_id, role__name='HOD')
                dept.hod = hod
                hod.department = dept
                hod.save(update_fields=['department'])
                dept.save(update_fields=['hod'])
            except User.DoesNotExist:
                pass

        # Optionally link programmes
        prog_ids = request.data.get('programme_ids', [])
        if prog_ids:
            from programmes.models import Programme
            dept.programmes.set(Programme.objects.filter(id__in=prog_ids))

        return Response({'message': f'Department {code} created.', 'department': _serialize_dept(dept)}, status=201)


class DepartmentDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        dept = get_object_or_404(Department, pk=pk)
        return Response(_serialize_dept(dept))

    def put(self, request, pk):
        if _role(request.user) not in PRINCIPAL_ROLES:
            return Response({'error': 'Permission denied.'}, status=403)
        dept = get_object_or_404(Department, pk=pk)
        for field in ['name','description','is_active']:
            if field in request.data:
                setattr(dept, field, request.data[field])
        dept.save()
        return Response({'message': 'Updated.', 'department': _serialize_dept(dept)})


class AssignHODView(APIView):
    """POST /api/departments/<id>/assign-hod/ — { hod_id }"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        if _role(request.user) not in PRINCIPAL_ROLES:
            return Response({'error': 'Permission denied.'}, status=403)
        dept = get_object_or_404(Department, pk=pk)
        try:
            hod = User.objects.get(pk=request.data.get('hod_id'), role__name='HOD')
        except User.DoesNotExist:
            return Response({'error': 'User not found or not an HOD.'}, status=404)

        # Remove old HOD's department link
        if dept.hod and dept.hod != hod:
            dept.hod.department = None
            dept.hod.save(update_fields=['department'])
        dept.hod = hod
        hod.department = dept
        hod.save(update_fields=['department'])
        dept.save(update_fields=['hod'])
        return Response({'message': f'{hod.get_full_name()} assigned as HOD of {dept.code}.'})


class AssignTrainerView(APIView):
    """
    POST /api/auth/departments/<id>/assign-trainer/ — { trainer_id }

    Allowed: Principal/Deputy OR the HOD who owns this department.
    HODs can only assign trainers to their own department.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        dept = get_object_or_404(Department, pk=pk)
        role = _role(request.user)

        if role not in PRINCIPAL_ROLES:
            # HOD can only manage their own department
            if role != 'HOD' or request.user.department_id != dept.pk:
                return Response({'error': 'Permission denied.'}, status=403)

        try:
            trainer = User.objects.get(pk=request.data.get('trainer_id'), role__name='TRAINER')
        except User.DoesNotExist:
            return Response({'error': 'User not found or not a Trainer.'}, status=404)

        trainer.department = dept
        trainer.save(update_fields=['department'])
        return Response({'message': f'{trainer.get_full_name()} assigned to {dept.code}.'})

class RemoveTrainerView(APIView):
    """
    POST /api/auth/departments/<id>/remove-trainer/ — { trainer_id }

    Allowed: Principal/Deputy OR the HOD who owns this department.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        dept = get_object_or_404(Department, pk=pk)
        role = _role(request.user)

        if role not in PRINCIPAL_ROLES:
            if role != 'HOD' or request.user.department_id != dept.pk:
                return Response({'error': 'Permission denied.'}, status=403)

        try:
            trainer = User.objects.get(pk=request.data.get('trainer_id'), department=dept)
            trainer.department = None
            trainer.save(update_fields=['department'])
            return Response({'message': f'{trainer.get_full_name()} removed from department.'})
        except User.DoesNotExist:
            return Response({'error': 'Trainer not found in this department.'}, status=404)

class AddProgrammeView(APIView):
    """POST /api/departments/<id>/add-programme/ — { programme_id, remove: true/false }"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        if _role(request.user) not in PRINCIPAL_ROLES:
            return Response({'error': 'Permission denied.'}, status=403)
        dept = get_object_or_404(Department, pk=pk)
        from programmes.models import Programme
        try:
            prog = Programme.objects.get(pk=request.data.get('programme_id'))
        except Programme.DoesNotExist:
            return Response({'error': 'Programme not found.'}, status=404)

        if request.data.get('remove'):
            dept.programmes.remove(prog)
            return Response({'message': f'{prog.code} removed from {dept.code}.'})
        else:
            dept.programmes.add(prog)
            return Response({'message': f'{prog.code} added to {dept.code}.'})


class MyDepartmentView(APIView):
    """GET /api/departments/my/ — HOD or Trainer sees their own department"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if not request.user.department:
            return Response({'error': 'You are not assigned to a department yet. Contact the Principal.'}, status=404)
        return Response(_serialize_dept(request.user.department))


class UnassignedUsersView(APIView):
    """
    GET /api/auth/departments/unassigned/  — users with no department yet.

    Principal sees HODs and Trainers (unassigned).
    HOD sees only unassigned Trainers (to add to their own department).
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        role = _role(request.user)
        if role not in PRINCIPAL_ROLES and role != 'HOD':
            return Response({'error': 'Permission denied.'}, status=403)

        role_filter = request.query_params.get('role')

        if role in PRINCIPAL_ROLES:
            # Principal can see unassigned HODs and Trainers
            qs = User.objects.filter(department=None, is_active=True).exclude(
                role__name__in=['STUDENT', 'ALUMNI', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR', 'FINANCE_OFFICER']
            )
        else:
            # HOD can only see unassigned Trainers
            qs = User.objects.filter(department=None, is_active=True, role__name='TRAINER')

        if role_filter:
            qs = qs.filter(role__name=role_filter)

        return Response([
            {'id': u.id, 'name': u.get_full_name(), 'email': u.email, 'role': u.role_name}
            for u in qs
        ])
