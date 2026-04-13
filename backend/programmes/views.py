from rest_framework import generics, permissions
from .models import Programme
from .models import Department
from .serializers import DepartmentSerializer, ProgrammeSerializer, ProgrammeListSerializer


class ProgrammeListView(generics.ListAPIView):
    """Public endpoint — used in registration dropdown."""
    queryset = Programme.objects.filter(is_active=True).prefetch_related('department')
    serializer_class = ProgrammeListSerializer
    permission_classes = [permissions.AllowAny]


class ProgrammeDetailView(generics.RetrieveAPIView):
    queryset = Programme.objects.filter(is_active=True).prefetch_related('units')
    serializer_class = ProgrammeSerializer
    permission_classes = [permissions.AllowAny]


class MyDeptProgrammesView(generics.ListAPIView):
    serializer_class = ProgrammeListSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role and user.role.name == 'HOD' and user.department:
            return Programme.objects.filter(department=user.department, is_active=True)
        return Programme.objects.none()

# ── HOD Academic Management ───────────────────────────────────
from rest_framework.views import APIView
from rest_framework import permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.utils import timezone
from .models import IntakeGroup, UnitTrainerAssignment, ProgrammeRequest


def _role(user):
    return getattr(user.role, 'name', None)


class IntakeGroupView(APIView):
    """GET/POST /api/programmes/intakes/"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        role = _role(request.user)
        qs   = IntakeGroup.objects.select_related('programme','created_by')
        # Scope to department
        if role in ('HOD','TRAINER') and request.user.department:
            dept_progs = request.user.department.programmes.values_list('id', flat=True)
            qs = qs.filter(programme_id__in=dept_progs)
        return Response([{
            'id':            g.id,
            'name':          g.name,
            'programme_id':  g.programme_id,
            'programme_code':g.programme.code,
            'programme_name':g.programme.name,
            'intake_month':  g.intake_month,
            'intake_year':   g.intake_year,
            'status':        g.status,
            'capacity':      g.capacity,
            'student_count': g.student_count,
            'created_by':    g.created_by.get_full_name() if g.created_by else '',
        } for g in qs.order_by('-intake_year','intake_month')])

    def post(self, request):
        if _role(request.user) not in ('HOD','PRINCIPAL','DEPUTY_PRINCIPAL'):
            return Response({'error': 'Only HOD or Principal can create intake groups.'}, status=403)

        programme_id = request.data.get('programme_id')
        intake_month = request.data.get('intake_month')
        intake_year  = request.data.get('intake_year')

        if not all([programme_id, intake_month, intake_year]):
            return Response({'error': 'programme_id, intake_month and intake_year required.'}, status=400)

        from .models import Programme
        try:
            programme = Programme.objects.get(pk=programme_id)
        except Programme.DoesNotExist:
            return Response({'error': 'Programme not found.'}, status=404)

        if IntakeGroup.objects.filter(programme=programme, intake_month=intake_month, intake_year=intake_year).exists():
            return Response({'error': 'An intake group already exists for this programme and intake period.'}, status=400)

        group = IntakeGroup.objects.create(
            programme    = programme,
            intake_month = intake_month,
            intake_year  = int(intake_year),
            capacity     = request.data.get('capacity', 40),
            status       = request.data.get('status', 'UPCOMING'),
            created_by   = request.user,
        )
        return Response({'message': f'Intake group {group.name} created.', 'id': group.id, 'name': group.name}, status=201)


class UnitTrainerAssignmentView(APIView):
    """GET/POST /api/programmes/unit-assignments/"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        intake_id = request.query_params.get('intake')
        qs = UnitTrainerAssignment.objects.select_related('unit','trainer','intake_group')
        if intake_id:
            qs = qs.filter(intake_group_id=intake_id)
        return Response([{
            'id':           a.id,
            'unit_id':      a.unit_id,
            'unit_code':    a.unit.unit_code,
            'unit_name':    a.unit.unit_name,
            'trainer_id':   a.trainer_id,
            'trainer_name': a.trainer.get_full_name(),
            'trainer_email':a.trainer.email,
            'intake_name':  a.intake_group.name,
        } for a in qs])

    def post(self, request):
        if _role(request.user) not in ('HOD','PRINCIPAL','DEPUTY_PRINCIPAL'):
            return Response({'error': 'Only HOD can assign trainers to units.'}, status=403)

        from assessment.models import CDACCUnit
        from accounts.models import User

        intake_id  = request.data.get('intake_group_id')
        unit_id    = request.data.get('unit_id')
        trainer_id = request.data.get('trainer_id')

        if not all([intake_id, unit_id, trainer_id]):
            return Response({'error': 'intake_group_id, unit_id and trainer_id required.'}, status=400)

        intake  = get_object_or_404(IntakeGroup,  pk=intake_id)
        unit    = get_object_or_404(CDACCUnit,    pk=unit_id)
        trainer = get_object_or_404(User,         pk=trainer_id)

        assignment, created = UnitTrainerAssignment.objects.update_or_create(
            intake_group = intake,
            unit         = unit,
            defaults={'trainer': trainer, 'assigned_by': request.user},
        )
        return Response({
            'message': f'{trainer.get_full_name()} assigned to {unit.unit_code} for {intake.name}.',
            'created': created,
        }, status=201 if created else 200)


class ProgrammeRequestView(APIView):
    """
    GET  /api/programmes/requests/         — list requests
    POST /api/programmes/requests/         — HOD submits new programme request
    PUT  /api/programmes/requests/<id>/    — Principal approves/rejects
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        role = _role(request.user)
        qs   = ProgrammeRequest.objects.select_related('requested_by','reviewed_by')
        if role in ('HOD',):
            qs = qs.filter(requested_by=request.user)
        return Response([{
            'id':            r.id,
            'code':          r.code,
            'name':          r.name,
            'level':         r.level,
            'justification': r.justification,
            'status':        r.status,
            'requested_by':  r.requested_by.get_full_name(),
            'review_notes':  r.review_notes,
            'created_at':    r.created_at.isoformat(),
            'reviewed_at':   r.reviewed_at.isoformat() if r.reviewed_at else None,
        } for r in qs.order_by('-created_at')])

    def post(self, request):
        if _role(request.user) not in ('HOD','PRINCIPAL','DEPUTY_PRINCIPAL'):
            return Response({'error': 'Only HOD can request new programmes.'}, status=403)

        req = ProgrammeRequest.objects.create(
            requested_by  = request.user,
            name          = request.data.get('name',''),
            code          = request.data.get('code','').upper(),
            level         = request.data.get('level','L5'),
            duration_months = int(request.data.get('duration_months', 24)),
            description   = request.data.get('description',''),
            justification = request.data.get('justification',''),
        )
        return Response({'message': 'Programme request submitted for Principal review.', 'id': req.id}, status=201)

    def put(self, request, pk):
        if _role(request.user) not in ('PRINCIPAL','DEPUTY_PRINCIPAL'):
            return Response({'error': 'Only Principal can approve programme requests.'}, status=403)

        req    = get_object_or_404(ProgrammeRequest, pk=pk)
        action = request.data.get('action')  # 'approve' or 'reject'

        if action == 'approve':
            # Create the actual programme
            from .models import Programme
            prog = Programme.objects.create(
                name            = req.name,
                code            = req.code,
                level           = req.level,
                duration_months = req.duration_months,
                description     = req.description,
            )
            # Link to HOD's department
            if req.requested_by.department:
                req.requested_by.department.programmes.add(prog)

            req.status      = 'APPROVED'
            req.review_notes= request.data.get('notes','')
            req.reviewed_by = request.user
            req.reviewed_at = timezone.now()
            req.save()
            return Response({'message': f'Programme {req.code} approved and created.', 'programme_id': prog.id})

        elif action == 'reject':
            req.status       = 'REJECTED'
            req.review_notes = request.data.get('notes','Rejected by Principal.')
            req.reviewed_by  = request.user
            req.reviewed_at  = timezone.now()
            req.save()
            return Response({'message': f'Programme request rejected.'})

        return Response({'error': 'action must be approve or reject.'}, status=400)

class DepartmentListView(generics.ListAPIView):
    """
    API endpoint that allows departments to be viewed.
    Used by the Principal to oversee ICT, EEE, etc.
    """
    queryset = Department.objects.all()
    serializer_class = DepartmentSerializer
    permission_classes = [permissions.IsAuthenticated]

class DepartmentListView(generics.ListAPIView):
    """
    API endpoint that allows departments to be viewed.
    Required for the Principal and Registration dashboards.
    """
    queryset = Department.objects.all()
    serializer_class = DepartmentSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]
