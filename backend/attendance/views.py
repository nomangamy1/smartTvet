from rest_framework import generics, status, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from django.shortcuts import get_object_or_404

from .models import Session, AttendanceRecord, DropoutRiskProfile, InterventionLog
from .serializers import (
    SessionSerializer, SessionCreateSerializer,
    AttendanceRecordSerializer, BulkAttendanceSerializer,
    DropoutRiskSerializer, InterventionLogSerializer,
)
from ai_engine.predictors.dropout_risk import (
    update_dropout_risk, get_institution_risk_summary
)


class IsTrainerOrAbove(permissions.BasePermission):
    ALLOWED = ['PRINCIPAL', 'TRAINER', 'HOD', 'REGISTRAR', 'DEPUTY_PRINCIPAL']

    def has_permission(self, request, view):
        return (
            request.user.is_authenticated and
            request.user.role and
            request.user.role.name in self.ALLOWED
        )


# ── Sessions ──────────────────────────────────────────────────

class SessionListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsTrainerOrAbove]

    def get_serializer_class(self):
        return SessionCreateSerializer if self.request.method == 'POST' else SessionSerializer

    def get_queryset(self):
        user = self.request.user
        qs = Session.objects.select_related('unit', 'trainer')
        if user.role and user.role.name == 'TRAINER':
            qs = qs.filter(trainer=user)

        unit_id = self.request.query_params.get('unit')
        if unit_id:
            qs = qs.filter(unit_id=unit_id)

        date = self.request.query_params.get('date')
        if date:
            qs = qs.filter(date=date)

        return qs.order_by('-date', '-start_time')


class SessionDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = SessionSerializer
    permission_classes = [IsTrainerOrAbove]
    queryset = Session.objects.select_related('unit', 'trainer')


class SessionRosterView(APIView):
    """
    GET /api/attendance/sessions/<id>/roster/
    Returns list of enrolled students for this session's programme,
    with their current attendance status for this session.
    """
    permission_classes = [IsTrainerOrAbove]

    def get(self, request, session_id):
        session = get_object_or_404(Session, pk=session_id)
        programme = session.unit.programme

        from students.models import StudentProfile, Enrollment
        students = StudentProfile.objects.filter(
            enrollments__programme=programme,
            enrollments__status='ENROLLED'
        ).select_related('user')

        roster = []
        for student in students:
            try:
                record = AttendanceRecord.objects.get(
                    session=session, student=student
                )
                att_status = record.status
                marked = True
            except AttendanceRecord.DoesNotExist:
                att_status = None
                marked = False

            # Get overall attendance rate
            total = AttendanceRecord.objects.filter(student=student).count()
            present = AttendanceRecord.objects.filter(
                student=student, status__in=['PRESENT', 'LATE']
            ).count()
            rate = round((present / total * 100), 1) if total > 0 else None

            roster.append({
                'student_id':       student.id,
                'admission_number': student.admission_number,
                'full_name':        student.user.full_name,
                'phone':            student.phone_number,
                'current_status':   att_status,
                'already_marked':   marked,
                'attendance_rate':  rate,
                'risk_level': (
                    student.dropout_risk.risk_level
                    if hasattr(student, 'dropout_risk') else None
                ),
            })

        return Response({
            'session': SessionSerializer(session).data,
            'roster': roster,
            'total_students': len(roster),
        })


# ── Bulk Attendance ───────────────────────────────────────────

class BulkMarkAttendanceView(APIView):
    """
    POST /api/attendance/mark/
    Mark attendance for all students in a session at once.
    Triggers AI dropout risk recalculation per student.
    """
    permission_classes = [IsTrainerOrAbove]

    def post(self, request):
        serializer = BulkAttendanceSerializer(
            data=request.data,
            context={'request': request}
        )
        if serializer.is_valid():
            result = serializer.save()
            return Response({
                'message': 'Attendance marked successfully.',
                **result,
            }, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ── Student Attendance Summary ────────────────────────────────

class StudentAttendanceSummaryView(APIView):
    """
    GET /api/attendance/summary/me/           ← student's own
    GET /api/attendance/summary/<student_id>/ ← staff views
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, student_id=None):
        from students.models import StudentProfile

        if student_id:
            profile = get_object_or_404(StudentProfile, pk=student_id)
        else:
            profile = get_object_or_404(StudentProfile, user=request.user)

        records = AttendanceRecord.objects.filter(
            student=profile
        ).select_related('session__unit').order_by('-session__date')

        total = records.count()
        present = records.filter(status='PRESENT').count()
        late = records.filter(status='LATE').count()
        absent = records.filter(status='ABSENT').count()
        excused = records.filter(status='EXCUSED').count()

        rate = round(((present + late) / total * 100), 1) if total > 0 else 100

        # Per-unit breakdown
        from assessment.models import CDACCUnit as Unit
        unit_breakdown = {}
        for rec in records:
            code = rec.session.unit.code
            name = rec.session.unit.name
            if code not in unit_breakdown:
                unit_breakdown[code] = {'name': name, 'total': 0, 'present': 0, 'absent': 0, 'late': 0}
            unit_breakdown[code]['total'] += 1
            if rec.status in ('PRESENT', 'LATE'):
                unit_breakdown[code]['present'] += 1
            elif rec.status == 'ABSENT':
                unit_breakdown[code]['absent'] += 1
            elif rec.status == 'LATE':
                unit_breakdown[code]['late'] += 1

        for code, data in unit_breakdown.items():
            t = data['total']
            data['rate'] = round((data['present'] / t * 100), 1) if t > 0 else 100

        # Recent records
        recent = [
            {
                'date':    r.session.date.isoformat(),
                'unit':    r.session.unit.code,
                'topic':   r.session.topic,
                'status':  r.status,
            }
            for r in records[:15]
        ]

        return Response({
            'student':        profile.user.full_name,
            'admission_no':   profile.admission_number,
            'total_sessions': total,
            'present':        present,
            'late':           late,
            'absent':         absent,
            'excused':        excused,
            'attendance_rate': rate,
            'threshold_met':  rate >= 75,
            'unit_breakdown': unit_breakdown,
            'recent_records': recent,
        })


# ── Dropout Risk ──────────────────────────────────────────────

class DropoutRiskListView(generics.ListAPIView):
    """
    GET /api/attendance/dropout-risk/
    All at-risk students — for principal/trainer dashboards.
    """
    serializer_class = DropoutRiskSerializer
    permission_classes = [IsTrainerOrAbove]

    def get_queryset(self):
        qs = DropoutRiskProfile.objects.select_related(
            'student__user', 'mentor'
        ).exclude(risk_level='LOW')

        level = self.request.query_params.get('level')
        if level:
            qs = qs.filter(risk_level=level.upper())

        return qs.order_by('-risk_percentage')


class DropoutRiskSummaryView(APIView):
    """GET /api/attendance/dropout-risk/summary/"""
    permission_classes = [IsTrainerOrAbove]

    def get(self, request):
        return Response(get_institution_risk_summary())


class RecalculateRiskView(APIView):
    """POST /api/attendance/dropout-risk/<student_id>/recalculate/"""
    permission_classes = [IsTrainerOrAbove]

    def post(self, request, student_id):
        from students.models import StudentProfile
        student = get_object_or_404(StudentProfile, pk=student_id)
        profile = update_dropout_risk(student)
        return Response(DropoutRiskSerializer(profile).data)


# ── Interventions ─────────────────────────────────────────────

class InterventionLogView(generics.ListCreateAPIView):
    serializer_class = InterventionLogSerializer
    permission_classes = [IsTrainerOrAbove]

    def get_queryset(self):
        student_id = self.request.query_params.get('student')
        qs = InterventionLog.objects.select_related('student__user', 'performed_by')
        if student_id:
            qs = qs.filter(student_id=student_id)
        return qs.order_by('-performed_at')