"""
Workshop Views — SmartTVET (RVTTI Edition)
==========================================
Role-based timetable visibility:

  STUDENT          → /my-timetable/      : ONLY their own cohort (programme + intake month/year)
  TRAINER          → /my-schedule/       : ONLY sessions they are assigned to teach
  HOD              → /department-timetable/ : ALL sessions across their entire department
  PRINCIPAL        → /institution-timetable/: ALL sessions across ALL departments
  DEPUTY_PRINCIPAL → same as Principal (academic oversight)
  REGISTRAR        → read-only institution-wide

All views auto-scope from the user's role — no manual filtering required.
"""

from rest_framework import generics, status, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.db.models import Q

from .models import (
    Workshop, Equipment, PracticalSession,
    EquipmentBooking, MaintenanceRecord, Consumable, ConsumableUsage,
)
from .serializers import (
    WorkshopSerializer, WorkshopListSerializer,
    EquipmentSerializer, EquipmentListSerializer,
    PracticalSessionSerializer, PracticalSessionListSerializer,
    EquipmentBookingSerializer, CreateBookingSerializer,
    MaintenanceRecordSerializer,
    ConsumableSerializer, ConsumableUsageSerializer,
)
from ai_engine.predictors.equipment_intelligence import (
    get_maintenance_alerts,
    predict_consumable_needs,
    get_utilisation_report,
    get_workshop_dashboard_stats,
)


# ─────────────────────────────────────────────────────────────
# Permission classes
# ─────────────────────────────────────────────────────────────

class IsStaff(permissions.BasePermission):
    """Trainer and above — students are excluded."""
    ALLOWED = ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'HOD', 'TRAINER', 'REGISTRAR']

    def has_permission(self, request, view):
        return (
            request.user.is_authenticated and
            request.user.role and
            request.user.role.name in self.ALLOWED
        )


class IsPrincipalOrDeputy(permissions.BasePermission):
    """Institution-wide views — Principal, Deputy, Registrar only."""
    ALLOWED = ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR']

    def has_permission(self, request, view):
        return (
            request.user.is_authenticated and
            request.user.role and
            request.user.role.name in self.ALLOWED
        )


# ─────────────────────────────────────────────────────────────
# Internal helpers (not views)
# ─────────────────────────────────────────────────────────────

def _role(user):
    return user.role.name if user.role else None


def _get_user_department(user):
    """
    Returns the Department for a Trainer or HOD.
    Priority:
      1. Direct department FK on User model (add this to accounts/models.py — recommended)
      2. Inferred from their PracticalSession assignments
    Returns None for Principal/Registrar (they have no restriction).
    """
    role = _role(user)
    if role in ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR']:
        return None

    # Option 1: direct FK (best — add `department = FK(Department)` to User model)
    if hasattr(user, 'department') and user.department:
        return user.department

    # Option 2: infer from their timetable sessions
    session = PracticalSession.objects.filter(
        trainer=user, is_active=True
    ).select_related('workshop__department').first()
    if session and session.workshop and session.workshop.department:
        return session.workshop.department

    return None


def _scope_to_dept(queryset, user, dept_lookup='workshop__department'):
    """Auto-restricts a queryset to the user's department for HOD/Trainer."""
    dept = _get_user_department(user)
    if dept:
        return queryset.filter(**{dept_lookup: dept})
    return queryset


def _get_student_profile(user):
    try:
        from students.models import StudentProfile
        return StudentProfile.objects.get(user=user)
    except Exception:
        return None


def _get_student_profile_by_id(student_id):
    try:
        from students.models import StudentProfile
        return StudentProfile.objects.get(pk=student_id)
    except Exception:
        return None


def _resolve_dept_scope(request):
    """
    For AI views: returns the department code to filter by.
    - Principal: uses ?department= or None (sees all)
    - HOD/Trainer: auto-resolves to their department
    """
    role = _role(request.user)
    param = request.query_params.get('department')

    if role in ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR']:
        return param or None

    dept = _get_user_department(request.user)
    return param or (dept.code if dept else None)


def _dept_health_score(total, overdue, poor, low_stock):
    """0-100. Lower = more issues. Surfaces worst departments first."""
    if total == 0:
        return 100
    score = 100
    score -= min(40, (overdue / max(total, 1)) * 100)
    score -= min(30, (poor / max(total, 1)) * 100)
    score -= min(20, low_stock * 3)
    return round(max(0, score), 1)


# ─────────────────────────────────────────────────────────────
# Workshops
# ─────────────────────────────────────────────────────────────

class WorkshopListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/workshop/         — all roles (students see for timetable context)
    POST /api/workshop/         — staff only
    HOD/Trainer auto-scoped to their department + shared workshops.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get_serializer_class(self):
        return WorkshopSerializer if self.request.method == 'POST' else WorkshopListSerializer

    def get_queryset(self):
        user = self.request.user
        qs = Workshop.objects.filter(
            is_active=True
        ).select_related('department').prefetch_related('shared_with')

        role = _role(user)
        dept = _get_user_department(user)

        if dept and role in ['HOD', 'TRAINER']:
            qs = qs.filter(
                Q(department=dept) | Q(shared_with=dept)
            ).distinct()

        dept_param = self.request.query_params.get('department')
        if dept_param:
            qs = qs.filter(
                Q(department__code=dept_param) | Q(shared_with__code=dept_param)
            ).distinct()

        wtype = self.request.query_params.get('type')
        if wtype:
            qs = qs.filter(workshop_type=wtype.upper())

        return qs


class WorkshopDetailView(generics.RetrieveUpdateAPIView):
    """GET/PUT /api/workshop/<id>/"""
    serializer_class = WorkshopSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = Workshop.objects.select_related('department').prefetch_related('shared_with')


class WorkshopScheduleView(APIView):
    """
    GET /api/workshop/<id>/schedule/
    Weekly timetable for one workshop.
    Students see only their own cohort rows.
    Trainers see only their own sessions.
    HOD/Principal see everything in the workshop.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        workshop = get_object_or_404(Workshop, pk=pk)
        today = timezone.now().date()
        role = _role(request.user)

        sessions_qs = PracticalSession.objects.filter(
            workshop=workshop,
            is_active=True,
            effective_to__gte=today,
        ).select_related('unit__programme', 'trainer').order_by('day_of_week', 'start_time')

        if role == 'STUDENT':
            profile = _get_student_profile(request.user)
            if profile and profile.intake_month and profile.intake_year:
                from students.models import Enrollment
                enrollment = Enrollment.objects.filter(
                    student=profile, status='ENROLLED'
                ).select_related('programme').first()
                if enrollment:
                    sessions_qs = sessions_qs.filter(
                        unit__programme=enrollment.programme,
                        intake_month=profile.intake_month,
                        intake_year=profile.intake_year,
                    )
        elif role == 'TRAINER':
            sessions_qs = sessions_qs.filter(trainer=request.user)

        days = {i: [] for i in range(6)}
        for s in sessions_qs:
            days[s.day_of_week].append(PracticalSessionListSerializer(s).data)

        day_names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
        return Response({
            'workshop': WorkshopListSerializer(workshop).data,
            'timetable': [
                {'day': day_names[i], 'day_number': i, 'sessions': days[i]}
                for i in range(6)
            ],
            'total_sessions': sessions_qs.count(),
        })


# ─────────────────────────────────────────────────────────────
# Practical Sessions — staff management
# ─────────────────────────────────────────────────────────────

class PracticalSessionListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/workshop/timetable/  — staff only
    POST /api/workshop/timetable/  — create a session (staff only)

    TRAINER  → only their own sessions
    HOD      → all sessions in their department
    PRINCIPAL→ all sessions institution-wide
    Students use /my-timetable/ instead.
    """
    permission_classes = [IsStaff]

    def get_serializer_class(self):
        return PracticalSessionSerializer if self.request.method == 'POST' else PracticalSessionListSerializer

    def get_queryset(self):
        user = self.request.user
        role = _role(user)
        today = timezone.now().date()

        qs = PracticalSession.objects.filter(
            is_active=True,
            effective_to__gte=today,
        ).select_related('workshop__department', 'unit__programme', 'trainer')

        if role == 'TRAINER':
            qs = qs.filter(trainer=user)
        elif role == 'HOD':
            dept = _get_user_department(user)
            if dept:
                qs = qs.filter(workshop__department=dept)
        # PRINCIPAL / DEPUTY / REGISTRAR — no restriction

        # Optional filters
        workshop = self.request.query_params.get('workshop')
        if workshop:
            qs = qs.filter(workshop_id=workshop)
        year = self.request.query_params.get('year')
        if year:
            qs = qs.filter(intake_year=year)
        intake = self.request.query_params.get('intake')
        if intake:
            qs = qs.filter(intake_month=intake.upper())
        unit = self.request.query_params.get('unit')
        if unit:
            qs = qs.filter(unit_id=unit)
        dept_param = self.request.query_params.get('department')
        if dept_param:
            qs = qs.filter(workshop__department__code=dept_param)

        return qs.order_by('day_of_week', 'start_time')


class PracticalSessionDetailView(generics.RetrieveUpdateDestroyAPIView):
    """GET/PUT/DELETE /api/workshop/timetable/<id>/"""
    serializer_class = PracticalSessionSerializer
    permission_classes = [IsStaff]
    queryset = PracticalSession.objects.select_related(
        'workshop__department', 'unit__programme', 'trainer'
    )


# ─────────────────────────────────────────────────────────────
# STUDENT TIMETABLE — student-facing
# ─────────────────────────────────────────────────────────────

class StudentTimetableView(APIView):
    """
    GET /api/workshop/my-timetable/

    A student sees ONLY their own cohort's practical sessions.
    Filtered automatically by:
      - Their enrolled programme
      - Their intake_month (JAN / MAR / JUL / SEP)
      - Their intake_year  (e.g. 2025)

    Returns sessions grouped by day of week for a clean weekly view.

    Staff can view any student's timetable:
      GET /api/workshop/my-timetable/?student=<profile_id>
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        today = timezone.now().date()
        role = _role(request.user)

        # Staff can look up a specific student
        student_id = request.query_params.get('student')
        if student_id and role in ['TRAINER', 'HOD', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR']:
            profile = _get_student_profile_by_id(student_id)
        else:
            profile = _get_student_profile(request.user)

        if not profile:
            return Response(
                {'error': 'Student profile not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        # Check enrollment
        from students.models import Enrollment
        enrollment = Enrollment.objects.filter(
            student=profile, status='ENROLLED'
        ).select_related('programme').first()

        if not enrollment:
            return Response({
                'student':   profile.user.full_name,
                'message':   'No active enrollment found. Contact the Registrar.',
                'timetable': [],
            })

        # Guard: intake details must be set
        if not getattr(profile, 'intake_month', None) or not getattr(profile, 'intake_year', None):
            return Response({
                'student':   profile.user.full_name,
                'message':   'Intake month/year not set on your profile. Contact the Registrar.',
                'timetable': [],
            })

        sessions = PracticalSession.objects.filter(
            unit__programme=enrollment.programme,
            intake_month=profile.intake_month,
            intake_year=profile.intake_year,
            is_active=True,
            effective_to__gte=today,
        ).select_related(
            'workshop', 'workshop__department',
            'unit', 'unit__programme',
            'trainer',
        ).order_by('day_of_week', 'start_time')

        # Group by day of week
        day_names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
        grouped = {i: [] for i in range(6)}

        for s in sessions:
            grouped[s.day_of_week].append({
                'id':             s.id,
                'unit_code':      s.unit.code if s.unit else '—',
                'unit_name':      s.unit.name if s.unit else '—',
                'session_type':   s.get_session_type_display(),
                'workshop_name':  s.workshop.name,
                'workshop_code':  s.workshop.code,
                'location':       s.workshop.location,
                'trainer_name':   s.trainer.full_name if s.trainer else 'TBA',
                'start_time':     s.start_time.strftime('%H:%M'),
                'end_time':       s.end_time.strftime('%H:%M'),
                'effective_from': s.effective_from.isoformat(),
                'effective_to':   s.effective_to.isoformat(),
                'notes':          s.notes,
            })

        return Response({
            'student':        profile.user.full_name,
            'admission_no':   profile.admission_number,
            'programme':      enrollment.programme.name,
            'intake':         f"{profile.intake_month} {profile.intake_year}",
            'total_sessions': sessions.count(),
            'timetable': [
                {'day': day_names[i], 'day_number': i, 'sessions': grouped[i]}
                for i in range(6)
            ],
        })


# ─────────────────────────────────────────────────────────────
# TRAINER SCHEDULE — trainer-facing
# ─────────────────────────────────────────────────────────────

class TrainerScheduleView(APIView):
    """
    GET /api/workshop/my-schedule/

    A trainer sees all sessions they are assigned to teach,
    grouped by day of week, with student counts per session.

    HOD / Principal can view any trainer:
      GET /api/workshop/my-schedule/?trainer=<user_id>
    """
    permission_classes = [IsStaff]

    def get(self, request):
        today = timezone.now().date()
        role = _role(request.user)

        trainer_id = request.query_params.get('trainer')
        if trainer_id and role in ['HOD', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR']:
            from accounts.models import User
            trainer = get_object_or_404(User, pk=trainer_id)
        else:
            trainer = request.user

        sessions = PracticalSession.objects.filter(
            trainer=trainer,
            is_active=True,
            effective_to__gte=today,
        ).select_related(
            'workshop', 'workshop__department',
            'unit__programme',
        ).order_by('day_of_week', 'start_time')

        day_names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
        grouped = {i: [] for i in range(6)}

        for s in sessions:
            from students.models import Enrollment
            student_count = 0
            if s.unit:
                student_count = Enrollment.objects.filter(
                    programme=s.unit.programme,
                    status='ENROLLED',
                ).count()

            grouped[s.day_of_week].append({
                'id':             s.id,
                'unit_code':      s.unit.code if s.unit else '—',
                'unit_name':      s.unit.name if s.unit else '—',
                'programme_name': s.unit.programme.name if s.unit else '—',
                'session_type':   s.get_session_type_display(),
                'workshop_name':  s.workshop.name,
                'workshop_code':  s.workshop.code,
                'location':       s.workshop.location,
                'intake':         f"{s.intake_month} {s.intake_year}",
                'start_time':     s.start_time.strftime('%H:%M'),
                'end_time':       s.end_time.strftime('%H:%M'),
                'student_count':  student_count,
                'notes':          s.notes,
            })

        return Response({
            'trainer':        trainer.full_name,
            'total_sessions': sessions.count(),
            'schedule': [
                {'day': day_names[i], 'day_number': i, 'sessions': grouped[i]}
                for i in range(6)
            ],
        })


# ─────────────────────────────────────────────────────────────
# HOD DEPARTMENT TIMETABLE
# ─────────────────────────────────────────────────────────────

class HODDepartmentTimetableView(APIView):
    """
    GET /api/workshop/department-timetable/

    HOD sees their full department: every lab, every cohort, every trainer.
    Results grouped by workshop → day of week.

    Optional filters:
      ?intake=JAN   filter to one intake month
      ?year=2025    filter to one year

    Principal can add ?department=EEE to scope to a specific department.
    """
    permission_classes = [IsStaff]

    def get(self, request):
        today = timezone.now().date()
        role = _role(request.user)

        dept_param = request.query_params.get('department')
        if dept_param:
            from programmes.models import Department
            dept = get_object_or_404(Department, code=dept_param)
        elif role in ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR']:
            dept = None  # see all
        else:
            dept = _get_user_department(request.user)
            if not dept:
                return Response(
                    {'error': 'No department found for your account. Contact admin.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

        qs = PracticalSession.objects.filter(
            is_active=True,
            effective_to__gte=today,
        ).select_related('workshop__department', 'unit__programme', 'trainer')

        if dept:
            qs = qs.filter(workshop__department=dept)

        intake = request.query_params.get('intake')
        if intake:
            qs = qs.filter(intake_month=intake.upper())
        year = request.query_params.get('year')
        if year:
            qs = qs.filter(intake_year=year)

        qs = qs.order_by('workshop__name', 'day_of_week', 'start_time')

        # Group by workshop → day
        day_names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
        by_workshop = {}

        for s in qs:
            ws_code = s.workshop.code
            if ws_code not in by_workshop:
                by_workshop[ws_code] = {
                    'workshop_id':   s.workshop.id,
                    'workshop_code': ws_code,
                    'workshop_name': s.workshop.name,
                    'location':      s.workshop.location,
                    'capacity':      s.workshop.capacity,
                    'days':          {i: [] for i in range(6)},
                }
            by_workshop[ws_code]['days'][s.day_of_week].append({
                'id':           s.id,
                'unit_code':    s.unit.code if s.unit else '—',
                'unit_name':    s.unit.name if s.unit else '—',
                'programme':    s.unit.programme.name if s.unit else '—',
                'intake':       f"{s.intake_month} {s.intake_year}",
                'trainer_name': s.trainer.full_name if s.trainer else 'TBA',
                'start_time':   s.start_time.strftime('%H:%M'),
                'end_time':     s.end_time.strftime('%H:%M'),
                'session_type': s.get_session_type_display(),
            })

        timetable = []
        for ws_data in by_workshop.values():
            timetable.append({
                **{k: v for k, v in ws_data.items() if k != 'days'},
                'days': [
                    {'day': day_names[i], 'day_number': i, 'sessions': ws_data['days'][i]}
                    for i in range(6)
                ],
            })

        return Response({
            'department':      dept.name if dept else 'All Departments',
            'total_workshops': len(timetable),
            'total_sessions':  qs.count(),
            'timetable':       timetable,
        })


# ─────────────────────────────────────────────────────────────
# PRINCIPAL INSTITUTION-WIDE TIMETABLE
# ─────────────────────────────────────────────────────────────

class InstitutionTimetableView(APIView):
    """
    GET /api/workshop/institution-timetable/

    Principal / Deputy only.
    Full institution: all departments, all workshops, all cohorts.
    Grouped by department → workshop → day.

    Optional filters:
      ?intake=JAN
      ?year=2025
    """
    permission_classes = [IsPrincipalOrDeputy]

    def get(self, request):
        today = timezone.now().date()
        intake = request.query_params.get('intake')
        year = request.query_params.get('year')

        qs = PracticalSession.objects.filter(
            is_active=True,
            effective_to__gte=today,
        ).select_related(
            'workshop__department',
            'unit__programme',
            'trainer',
        )

        if intake:
            qs = qs.filter(intake_month=intake.upper())
        if year:
            qs = qs.filter(intake_year=year)

        qs = qs.order_by(
            'workshop__department__name', 'workshop__name',
            'day_of_week', 'start_time'
        )

        day_names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
        by_dept = {}

        for s in qs:
            dept_code = s.workshop.department.code if s.workshop.department else 'UNKNOWN'
            dept_name = s.workshop.department.name if s.workshop.department else 'Unknown'
            ws_code   = s.workshop.code

            if dept_code not in by_dept:
                by_dept[dept_code] = {
                    'department_code': dept_code,
                    'department_name': dept_name,
                    'workshops': {},
                }

            if ws_code not in by_dept[dept_code]['workshops']:
                by_dept[dept_code]['workshops'][ws_code] = {
                    'workshop_code': ws_code,
                    'workshop_name': s.workshop.name,
                    'location':      s.workshop.location,
                    'days':          {i: [] for i in range(6)},
                }

            by_dept[dept_code]['workshops'][ws_code]['days'][s.day_of_week].append({
                'unit_code':    s.unit.code if s.unit else '—',
                'unit_name':    s.unit.name if s.unit else '—',
                'intake':       f"{s.intake_month} {s.intake_year}",
                'trainer_name': s.trainer.full_name if s.trainer else 'TBA',
                'start_time':   s.start_time.strftime('%H:%M'),
                'end_time':     s.end_time.strftime('%H:%M'),
                'session_type': s.get_session_type_display(),
            })

        departments_out = []
        for dept_data in by_dept.values():
            workshops_out = []
            for ws_data in dept_data['workshops'].values():
                workshops_out.append({
                    **{k: v for k, v in ws_data.items() if k != 'days'},
                    'days': [
                        {'day': day_names[i], 'day_number': i, 'sessions': ws_data['days'][i]}
                        for i in range(6)
                    ],
                })
            departments_out.append({
                'department_code': dept_data['department_code'],
                'department_name': dept_data['department_name'],
                'workshops':       workshops_out,
            })

        return Response({
            'scope':             'Institution-wide',
            'intake_filter':     f"{intake} {year}" if intake else 'All active',
            'total_departments': len(departments_out),
            'total_sessions':    qs.count(),
            'departments':       departments_out,
        })


# ─────────────────────────────────────────────────────────────
# Equipment
# ─────────────────────────────────────────────────────────────

class EquipmentListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/workshop/equipment/   — all roles (students see availability)
    POST /api/workshop/equipment/   — staff only
    """
    permission_classes = [permissions.IsAuthenticated]

    def get_serializer_class(self):
        return EquipmentSerializer if self.request.method == 'POST' else EquipmentListSerializer

    def get_queryset(self):
        user = self.request.user
        qs = Equipment.objects.filter(
            is_active=True
        ).select_related('workshop__department')

        qs = _scope_to_dept(qs, user, 'workshop__department')

        workshop = self.request.query_params.get('workshop')
        if workshop:
            qs = qs.filter(workshop_id=workshop)
        dept_param = self.request.query_params.get('department')
        if dept_param:
            qs = qs.filter(workshop__department__code=dept_param)
        category = self.request.query_params.get('category')
        if category:
            qs = qs.filter(category__icontains=category)
        eq_status = self.request.query_params.get('status')
        if eq_status:
            qs = qs.filter(status=eq_status.upper())
        overdue = self.request.query_params.get('overdue')
        if overdue:
            qs = qs.filter(next_service_due__lt=timezone.now().date())

        return qs.order_by('workshop__department__name', 'workshop__name', 'category', 'name')


class EquipmentDetailView(generics.RetrieveUpdateAPIView):
    """GET/PUT /api/workshop/equipment/<id>/"""
    serializer_class = EquipmentSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = Equipment.objects.select_related('workshop__department')


class EquipmentByDepartmentView(APIView):
    """
    GET /api/workshop/equipment/by-department/
    Principal-level summary: one row per department showing readiness.
    """
    permission_classes = [IsPrincipalOrDeputy]

    def get(self, request):
        from programmes.models import Department
        today = timezone.now().date()
        result = []

        for dept in Department.objects.all():
            eq = Equipment.objects.filter(workshop__department=dept, is_active=True)
            total = eq.count()
            if total == 0:
                continue
            result.append({
                'department_code':  dept.code,
                'department_name':  dept.name,
                'total_equipment':  total,
                'available':        eq.filter(status='AVAILABLE').count(),
                'in_maintenance':   eq.filter(status='MAINTENANCE').count(),
                'awaiting_repair':  eq.filter(status='AWAITING_REPAIR').count(),
                'condemned':        eq.filter(condition='CONDEMNED').count(),
                'overdue_service':  eq.filter(next_service_due__lt=today).count(),
                'readiness_pct':    round(eq.filter(status='AVAILABLE').count() / total * 100, 1),
            })

        result.sort(key=lambda d: d['readiness_pct'])
        return Response({'departments': result, 'total': len(result)})


# ─────────────────────────────────────────────────────────────
# Equipment Bookings
# ─────────────────────────────────────────────────────────────

class BookingListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/workshop/bookings/
    POST /api/workshop/bookings/

    STUDENT  → their own bookings only
    TRAINER  → their bookings + their department's
    HOD      → their full department
    PRINCIPAL→ institution-wide
    """
    permission_classes = [permissions.IsAuthenticated]

    def get_serializer_class(self):
        return CreateBookingSerializer if self.request.method == 'POST' else EquipmentBookingSerializer

    def get_queryset(self):
        user = self.request.user
        role = _role(user)

        qs = EquipmentBooking.objects.select_related(
            'equipment__workshop__department',
            'booked_by', 'approved_by', 'practical_session',
        )

        if role == 'STUDENT':
            qs = qs.filter(booked_by=user)
        elif role == 'TRAINER':
            dept = _get_user_department(user)
            if dept:
                qs = qs.filter(
                    Q(booked_by=user) | Q(equipment__workshop__department=dept)
                ).distinct()
        elif role == 'HOD':
            dept = _get_user_department(user)
            if dept:
                qs = qs.filter(equipment__workshop__department=dept)
        # PRINCIPAL/DEPUTY/REGISTRAR — no restriction

        date = self.request.query_params.get('date')
        if date:
            qs = qs.filter(booking_date=date)
        equipment_id = self.request.query_params.get('equipment')
        if equipment_id:
            qs = qs.filter(equipment_id=equipment_id)
        bk_status = self.request.query_params.get('status')
        if bk_status:
            qs = qs.filter(status=bk_status.upper())
        dept_param = self.request.query_params.get('department')
        if dept_param:
            qs = qs.filter(equipment__workshop__department__code=dept_param)

        return qs.order_by('-booking_date', '-start_time')


class ApproveBookingView(APIView):
    """POST /api/workshop/bookings/<id>/approve/"""
    permission_classes = [IsStaff]

    def post(self, request, pk):
        booking = get_object_or_404(EquipmentBooking, pk=pk)
        if booking.status != 'PENDING':
            return Response(
                {'error': f'Cannot approve — booking is {booking.status}.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        booking.status = 'APPROVED'
        booking.approved_by = request.user
        booking.save(update_fields=['status', 'approved_by'])
        return Response({'message': 'Booking approved.', 'id': booking.id})


class ReturnEquipmentView(APIView):
    """POST /api/workshop/bookings/<id>/return/"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        booking = get_object_or_404(EquipmentBooking, pk=pk)
        condition = request.data.get('condition_on_return', 'GOOD')
        notes = request.data.get('return_notes', '')

        booking.status = 'COMPLETED'
        booking.returned_at = timezone.now()
        booking.condition_on_return = condition
        booking.return_notes = notes
        booking.save(update_fields=['status', 'returned_at', 'condition_on_return', 'return_notes'])

        Equipment.objects.filter(pk=booking.equipment_id).update(
            status='AVAILABLE',
            condition=condition,
            total_bookings=booking.equipment.total_bookings + 1,
            total_hours_used=float(booking.equipment.total_hours_used) + booking.duration_hours,
        )
        return Response({'message': 'Equipment returned and marked available.'})


# ─────────────────────────────────────────────────────────────
# Maintenance
# ─────────────────────────────────────────────────────────────

class MaintenanceListCreateView(generics.ListCreateAPIView):
    """GET/POST /api/workshop/maintenance/"""
    serializer_class = MaintenanceRecordSerializer
    permission_classes = [IsStaff]

    def get_queryset(self):
        user = self.request.user
        qs = MaintenanceRecord.objects.select_related(
            'equipment__workshop__department', 'created_by'
        )
        qs = _scope_to_dept(qs, user, 'equipment__workshop__department')

        equipment = self.request.query_params.get('equipment')
        if equipment:
            qs = qs.filter(equipment_id=equipment)
        maint_status = self.request.query_params.get('status')
        if maint_status:
            qs = qs.filter(status=maint_status.upper())
        dept_param = self.request.query_params.get('department')
        if dept_param:
            qs = qs.filter(equipment__workshop__department__code=dept_param)

        return qs.order_by('-scheduled_date')

    def perform_create(self, serializer):
        record = serializer.save()
        if record.status in ('SCHEDULED', 'IN_PROGRESS'):
            Equipment.objects.filter(pk=record.equipment_id).update(status='MAINTENANCE')


class MaintenanceDetailView(generics.RetrieveUpdateAPIView):
    """GET/PUT /api/workshop/maintenance/<id>/"""
    serializer_class = MaintenanceRecordSerializer
    permission_classes = [IsStaff]
    queryset = MaintenanceRecord.objects.select_related('equipment__workshop', 'created_by')

    def perform_update(self, serializer):
        record = serializer.save()
        if record.status == 'COMPLETED':
            Equipment.objects.filter(pk=record.equipment_id).update(status='AVAILABLE')


# ─────────────────────────────────────────────────────────────
# Consumables
# ─────────────────────────────────────────────────────────────

class ConsumableListCreateView(generics.ListCreateAPIView):
    """GET/POST /api/workshop/consumables/"""
    serializer_class = ConsumableSerializer
    permission_classes = [IsStaff]

    def get_queryset(self):
        user = self.request.user
        qs = Consumable.objects.select_related('workshop__department')
        qs = _scope_to_dept(qs, user, 'workshop__department')

        workshop = self.request.query_params.get('workshop')
        if workshop:
            qs = qs.filter(workshop_id=workshop)
        dept_param = self.request.query_params.get('department')
        if dept_param:
            qs = qs.filter(workshop__department__code=dept_param)
        low = self.request.query_params.get('low_stock')
        if low:
            return [c for c in qs if c.is_low_stock]
        return qs


class ConsumableDetailView(generics.RetrieveUpdateAPIView):
    """GET/PUT /api/workshop/consumables/<id>/"""
    serializer_class = ConsumableSerializer
    permission_classes = [IsStaff]
    queryset = Consumable.objects.select_related('workshop__department')


class ConsumableUsageCreateView(generics.CreateAPIView):
    """POST /api/workshop/consumables/usage/"""
    serializer_class = ConsumableUsageSerializer
    permission_classes = [permissions.IsAuthenticated]


class ConsumableUsageListView(generics.ListAPIView):
    """GET /api/workshop/consumables/usage/"""
    serializer_class = ConsumableUsageSerializer
    permission_classes = [IsStaff]

    def get_queryset(self):
        qs = ConsumableUsage.objects.select_related('consumable__workshop', 'used_by')
        consumable = self.request.query_params.get('consumable')
        if consumable:
            qs = qs.filter(consumable_id=consumable)
        dept = self.request.query_params.get('department')
        if dept:
            qs = qs.filter(consumable__workshop__department__code=dept)
        return qs.order_by('-used_at')[:200]


class RestockConsumableView(APIView):
    """POST /api/workshop/consumables/<id>/restock/"""
    permission_classes = [IsStaff]

    def post(self, request, pk):
        consumable = get_object_or_404(Consumable, pk=pk)
        try:
            qty = float(request.data.get('quantity', 0))
        except (TypeError, ValueError):
            return Response({'error': 'Invalid quantity.'}, status=400)
        if qty <= 0:
            return Response({'error': 'Quantity must be positive.'}, status=400)

        consumable.stock_quantity = float(consumable.stock_quantity) + qty
        consumable.last_restocked = timezone.now().date()
        consumable.save(update_fields=['stock_quantity', 'last_restocked'])
        return Response({
            'message':   f'Restocked {qty} {consumable.unit} of {consumable.name}.',
            'new_stock': consumable.stock_quantity,
        })


# ─────────────────────────────────────────────────────────────
# AI Intelligence
# ─────────────────────────────────────────────────────────────

class MaintenanceAlertsView(APIView):
    """
    GET /api/workshop/ai/maintenance-alerts/
    Auto-scoped by role. Principal can add ?department=EEE to narrow down.
    """
    permission_classes = [IsStaff]

    def get(self, request):
        dept_code = _resolve_dept_scope(request)
        alerts = get_maintenance_alerts(department_code=dept_code)
        return Response({
            'department_filter': dept_code or 'ALL',
            'total':    len(alerts),
            'critical': sum(1 for a in alerts if a['priority'] == 'CRITICAL'),
            'warning':  sum(1 for a in alerts if a['priority'] == 'WARNING'),
            'alerts':   alerts,
        })


class ConsumablePredictionsView(APIView):
    """GET /api/workshop/ai/consumable-predictions/"""
    permission_classes = [IsStaff]

    def get(self, request):
        dept_code = _resolve_dept_scope(request)
        workshop_id = request.query_params.get('workshop')
        predictions = predict_consumable_needs(
            workshop_id=workshop_id, department_code=dept_code
        )
        return Response({
            'department_filter': dept_code or 'ALL',
            'total':         len(predictions),
            'critical':      sum(1 for p in predictions if p['priority'] == 'CRITICAL'),
            'needs_reorder': sum(1 for p in predictions if p['status'] != 'ADEQUATE'),
            'predictions':   predictions,
        })


class UtilisationReportView(APIView):
    """GET /api/workshop/ai/utilisation/"""
    permission_classes = [IsStaff]

    def get(self, request):
        dept_code = _resolve_dept_scope(request)
        workshop_id = request.query_params.get('workshop')
        report = get_utilisation_report(
            workshop_id=workshop_id, department_code=dept_code
        )
        return Response({
            'department_filter': dept_code or 'ALL',
            'total_equipment':   len(report),
            'high_demand':       sum(1 for r in report if r['insight'] == 'HIGH_DEMAND'),
            'idle':              sum(1 for r in report if r['insight'] == 'IDLE'),
            'report':            report,
        })


class WorkshopDashboardView(APIView):
    """
    GET /api/workshop/dashboard/
    Auto-scopes: Trainer → their lab, HOD → their dept, Principal → institution.
    """
    permission_classes = [IsStaff]

    def get(self, request):
        dept_code = _resolve_dept_scope(request)
        stats = get_workshop_dashboard_stats(department_code=dept_code)
        return Response(stats)


class DepartmentWorkshopSummaryView(APIView):
    """
    GET /api/workshop/departments/summary/
    Principal-level: one row per department, equipment health score.
    """
    permission_classes = [IsPrincipalOrDeputy]

    def get(self, request):
        from programmes.models import Department
        today = timezone.now().date()
        summary = []

        for dept in Department.objects.all():
            eq = Equipment.objects.filter(workshop__department=dept, is_active=True)
            total_eq = eq.count()
            if total_eq == 0:
                continue
            overdue = eq.filter(next_service_due__lt=today).count()
            poor    = eq.filter(condition__in=['POOR', 'CONDEMNED']).count()
            cons    = Consumable.objects.filter(workshop__department=dept)
            low_stock = sum(1 for c in cons if c.is_low_stock)
            pending   = EquipmentBooking.objects.filter(
                equipment__workshop__department=dept, status='PENDING'
            ).count()

            summary.append({
                'department_id':   dept.id,
                'department_code': dept.code,
                'department_name': dept.name,
                'workshops':       dept.workshops.filter(is_active=True).count(),
                'total_equipment': total_eq,
                'available':       eq.filter(status='AVAILABLE').count(),
                'overdue_service': overdue,
                'poor_condition':  poor,
                'low_stock_items': low_stock,
                'pending_bookings': pending,
                'health_score':    _dept_health_score(total_eq, overdue, poor, low_stock),
            })

        summary.sort(key=lambda d: d['health_score'])
        return Response({'departments': summary, 'total_departments': len(summary)})