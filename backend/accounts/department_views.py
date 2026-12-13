"""
Department management — Principal only.
GET/POST  /api/departments/
GET/PUT   /api/departments/<id>/
POST      /api/departments/<id>/assign-hod/
POST      /api/departments/<id>/assign-trainer/
POST      /api/departments/<id>/remove-trainer/
POST      /api/departments/<id>/add-programme/
GET       /api/departments/<id>/members/
GET       /api/departments/my/   — HOD/Trainer sees their own dept
"""
from rest_framework.views import APIView
from rest_framework import permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.db import transaction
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
        'setup_checklist': d.setup_checklist,
    }


class DepartmentListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        depts = Department.objects.filter(is_active=True).prefetch_related('programmes','members','hod')
        return Response([_serialize_dept(d) for d in depts])

    @transaction.atomic
    def post(self, request):
        if _role(request.user) not in PRINCIPAL_ROLES:
            return Response({'error': 'Only Principal can create departments.'}, status=403)

        name = request.data.get('name','').strip()
        code = request.data.get('code','').strip().upper()

        if not name or not code:
            return Response({'error': 'Name and code are required.'}, status=400)

        if Department.objects.filter(code=code).exists():
            return Response({'error': f'Department code {code} already exists.'}, status=400)

        hod_id = request.data.get('hod_id')
        hod = None
        if hod_id:
            try:
                hod = User.objects.select_for_update().get(pk=hod_id, role__name='HOD', is_active=True)
            except (User.DoesNotExist, ValueError, TypeError):
                return Response({'error': 'User not found or not an active HOD.'}, status=400)
            if Department.objects.filter(hod=hod).exists():
                return Response({'error': 'This HOD is already assigned to another department.'}, status=400)

        dept = Department.objects.create(
            name        = name,
            code        = code,
            description = request.data.get('description',''),
        )

        # Optionally assign HOD immediately
        if hod:
            dept.hod = hod
            hod.department = dept
            hod.save(update_fields=['department'])
            dept.save(update_fields=['hod'])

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

    @transaction.atomic
    def post(self, request, pk):
        if _role(request.user) not in PRINCIPAL_ROLES:
            return Response({'error': 'Permission denied.'}, status=403)
        dept = get_object_or_404(Department.objects.select_for_update(), pk=pk)
        try:
            hod = User.objects.select_for_update().get(pk=request.data.get('hod_id'), role__name='HOD', is_active=True)
        except (User.DoesNotExist, ValueError, TypeError):
            return Response({'error': 'User not found or not an HOD.'}, status=404)
        if Department.objects.exclude(pk=dept.pk).filter(hod=hod).exists():
            return Response({'error': 'This HOD is already assigned to another department.'}, status=400)

        # Remove old HOD's department link
        if dept.hod and dept.hod != hod:
            dept.hod.department = None
            dept.hod.save(update_fields=['department'])
        dept.hod  = hod
        hod.department = dept
        hod.save(update_fields=['department'])
        dept.save(update_fields=['hod'])
        return Response({'message': f'{hod.get_full_name()} assigned as HOD of {dept.code}.'})


class AssignTrainerView(APIView):
    """POST /api/departments/<id>/assign-trainer/ — { trainer_id }"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        return Response({'error': 'Trainers are invited and managed by their assigned HOD.'}, status=403)

class RemoveTrainerView(APIView):
    """POST /api/departments/<id>/remove-trainer/ — { trainer_id }"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        return Response({'error': 'Trainers are managed by their assigned HOD.'}, status=403)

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

    def patch(self, request):
        if request.user.role_name != 'HOD' or not request.user.department:
            return Response({'error': 'Only an assigned HOD can update the setup checklist.'}, status=403)
        checklist = request.data.get('setup_checklist')
        if not isinstance(checklist, dict):
            return Response({'error': 'setup_checklist must be an object.'}, status=400)
        request.user.department.setup_checklist = checklist
        request.user.department.save(update_fields=['setup_checklist'])
        return Response(_serialize_dept(request.user.department))


class UnassignedUsersView(APIView):
    """GET /api/departments/unassigned/ — users with no department yet"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if _role(request.user) not in PRINCIPAL_ROLES:
            return Response({'error': 'Permission denied.'}, status=403)
        role_filter = request.query_params.get('role')
        qs = User.objects.filter(department=None, is_active=True).exclude(role__name__in=['STUDENT','ALUMNI','PRINCIPAL','DEPUTY_PRINCIPAL','REGISTRAR','FINANCE_OFFICER'])
        if role_filter:
            qs = qs.filter(role__name=role_filter)
        return Response([
            {'id': u.id, 'name': u.get_full_name(), 'email': u.email, 'role': u.role_name}
            for u in qs
        ])
