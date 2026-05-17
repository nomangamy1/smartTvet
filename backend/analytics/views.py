"""
analytics/views.py — SmartTVET Module 7
========================================
Pure read-only aggregation. No models — queries existing tables only.

Role scoping:
  PRINCIPAL / DEPUTY_PRINCIPAL → institution-wide (no filter)
  HOD                          → their department only (user.department FK)

Each view returns clean JSON consumed by the frontend.
The frontend calls Claude API directly to generate AI narrative per section.
"""

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import permissions
from django.utils import timezone
from django.db.models import Count, Sum, Avg, Q, F
from datetime import date, timedelta


# ── Permission ────────────────────────────────────────────────

class CanViewAnalytics(permissions.BasePermission):
    ALLOWED = ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'HOD']

    def has_permission(self, request, view):
        return (
            request.user.is_authenticated and
            getattr(request.user.role, 'name', None) in self.ALLOWED
        )


def _role(user):
    return getattr(user.role, 'name', None)


def _dept_filter(user):
    """
    Returns the department_id to filter by, or None for institution-wide.
    HOD has user.department set; Principal has none.
    """
    if _role(user) == 'HOD':
        return getattr(user, 'department_id', None)
    return None


# ── 1. Enrolment Trends ───────────────────────────────────────

class EnrolmentTrendsView(APIView):
    """
    GET /api/analytics/enrolment/

    Returns enrolment counts by intake_month + intake_year,
    broken down by programme (or department for HOD).
    """
    permission_classes = [CanViewAnalytics]

    def get(self, request):
        from students.models import StudentProfile
        from students.Profiling.models import Enrollment
        from programmes.models import Programme
        dept_id = _dept_filter(request.user)

        # Base queryset
        qs = StudentProfile.objects.all()
        if dept_id:
            qs = qs.filter(
                enrollments__programme__department_id=dept_id
            )

        # Total by status
        status_counts = dict(
            qs.values_list('status').annotate(c=Count('id'))
        )

        # By intake — last 6 intakes
        by_intake = list(
            qs.values('intake_month', 'intake_year')
            .annotate(count=Count('id'))
            .order_by('-intake_year', 'intake_month')[:8]
        )

        # By programme (top 10)
        enr_qs = Enrollment.objects.filter(status='ENROLLED')
        if dept_id:
            enr_qs = enr_qs.filter(programme__department_id=dept_id)

        by_programme = list(
            enr_qs.values('programme__code', 'programme__name')
            .annotate(count=Count('id'))
            .order_by('-count')[:10]
        )

        # Gender split
        gender_split = dict(
            qs.values_list('gender').annotate(c=Count('id'))
        )

        # Month labels
        month_labels = {'JAN':'Jan','MAR':'Mar','JUL':'Jul','SEP':'Sep'}
        for row in by_intake:
            row['label'] = f"{month_labels.get(row['intake_month'], row['intake_month'])} {row['intake_year']}"

        total = qs.count()
        active = qs.filter(status='ACTIVE').count()

        return Response({
            'total_students':  total,
            'active_students': active,
            'pending':         status_counts.get('PENDING', 0),
            'graduated':       status_counts.get('GRADUATED', 0),
            'status_breakdown':status_counts,
            'by_intake':       by_intake,
            'by_programme':    [
                {'code': p['programme__code'], 'name': p['programme__name'], 'count': p['count']}
                for p in by_programme
            ],
            'gender_split':    gender_split,
        })


# ── 2. Finance Summary ────────────────────────────────────────

class FinanceSummaryView(APIView):
    """
    GET /api/analytics/finance/

    Collection rate, outstanding balance, defaulters, payment method breakdown.
    HOD sees only students in their department.
    """
    permission_classes = [CanViewAnalytics]

    def get(self, request):
        from finance.models import StudentLedger, Payment

        dept_id = _dept_filter(request.user)

        ledgers = StudentLedger.objects.all()
        if dept_id:
            ledgers = ledgers.filter(
                student__enrollments__programme__department_id=dept_id
            ).distinct()

        agg = ledgers.aggregate(
            total_charged = Sum('total_charged'),
            total_paid    = Sum('total_paid'),
            total_waived  = Sum('total_waived'),
        )
        total_charged = float(agg['total_charged'] or 0)
        total_paid    = float(agg['total_paid']    or 0)
        total_waived  = float(agg['total_waived']  or 0)
        outstanding   = max(0, total_charged - total_paid - total_waived)

        collection_rate = round(total_paid / total_charged * 100, 1) if total_charged > 0 else 0

        status_breakdown = {}
        for s in ['CLEAR', 'OWING', 'DEFAULTER', 'SUSPENDED']:
            status_breakdown[s] = ledgers.filter(status=s).count()

        # Payment method breakdown (last 90 days)
        cutoff = date.today() - timedelta(days=90)
        payments = Payment.objects.filter(status='VERIFIED', payment_date__gte=cutoff)
        if dept_id:
            payments = payments.filter(
                ledger__student__enrollments__programme__department_id=dept_id
            )

        method_breakdown = list(
            payments.values('payment_method')
            .annotate(total=Sum('amount'), count=Count('id'))
            .order_by('-total')
        )

        # Trend: monthly collections last 6 months
        monthly = []
        for i in range(5, -1, -1):
            month_date = date.today().replace(day=1) - timedelta(days=i*30)
            m_payments = Payment.objects.filter(
                status='VERIFIED',
                payment_date__year=month_date.year,
                payment_date__month=month_date.month,
            )
            if dept_id:
                m_payments = m_payments.filter(
                    ledger__student__enrollments__programme__department_id=dept_id
                )
            total_m = m_payments.aggregate(t=Sum('amount'))['t'] or 0
            monthly.append({
                'month': month_date.strftime('%b %Y'),
                'collected': float(total_m),
            })

        return Response({
            'total_charged':    total_charged,
            'total_paid':       total_paid,
            'total_waived':     total_waived,
            'outstanding':      outstanding,
            'collection_rate':  collection_rate,
            'status_breakdown': status_breakdown,
            'defaulters':       status_breakdown.get('DEFAULTER', 0) + status_breakdown.get('SUSPENDED', 0),
            'method_breakdown': method_breakdown,
            'monthly_trend':    monthly,
        })


# ── 3. Attendance & Dropout Risk ──────────────────────────────

class AttendanceSummaryView(APIView):
    """
    GET /api/analytics/attendance/

    Overall attendance rate, dropout risk distribution, top at-risk students.
    """
    permission_classes = [CanViewAnalytics]

    def get(self, request):
        from attendance.models import AttendanceRecord, DropoutRiskProfile

        dept_id = _dept_filter(request.user)

        # Attendance rate — last 30 days
        cutoff = timezone.now() - timedelta(days=30)
        records = AttendanceRecord.objects.filter(session__date__gte=cutoff.date())
        if dept_id:
            records = records.filter(
                session__programme__department_id=dept_id
            )

        total_records  = records.count()
        present_records= records.filter(status='PRESENT').count()
        att_rate       = round(present_records / total_records * 100, 1) if total_records > 0 else None

        status_counts = dict(
            records.values_list('status').annotate(c=Count('id'))
        )

        # Dropout risk distribution
        risk_qs = DropoutRiskProfile.objects.all()
        if dept_id:
            risk_qs = risk_qs.filter(
                student__enrollments__programme__department_id=dept_id
            ).distinct()

        risk_dist = dict(
            risk_qs.values_list('risk_level').annotate(c=Count('id'))
        )

        # Top 10 highest risk students
        top_risk = list(
            risk_qs.filter(risk_level__in=['HIGH', 'CRITICAL'])
            .select_related('student__user')
            .order_by('-risk_score')[:10]
            .values(
                'student__admission_number',
                'student__user__first_name',
                'student__user__last_name',
                'risk_level',
                'risk_score',
            )
        )

        # Weekly attendance trend (last 6 weeks)
        weekly = []
        for i in range(5, -1, -1):
            week_start = (timezone.now() - timedelta(weeks=i)).date()
            week_end   = week_start + timedelta(days=6)
            w_records  = AttendanceRecord.objects.filter(
                session__date__range=[week_start, week_end]
            )
            if dept_id:
                w_records = w_records.filter(session__programme__department_id=dept_id)
            w_total   = w_records.count()
            w_present = w_records.filter(status='PRESENT').count()
            weekly.append({
                'week':  week_start.strftime('%d %b'),
                'rate':  round(w_present / w_total * 100, 1) if w_total > 0 else None,
                'total': w_total,
            })

        return Response({
            'attendance_rate_30d':  att_rate,
            'total_records_30d':    total_records,
            'status_breakdown':     status_counts,
            'risk_distribution':    risk_dist,
            'critical_count':       risk_dist.get('CRITICAL', 0),
            'high_risk_count':      risk_dist.get('HIGH', 0),
            'top_at_risk':          top_risk,
            'weekly_trend':         weekly,
        })


# ── 4. CDACC Assessment Summary ───────────────────────────────

class AssessmentSummaryView(APIView):
    """
    GET /api/analytics/assessment/

    Pass rates, completion rates, flagged units, certificates issued.
    """
    permission_classes = [CanViewAnalytics]

    def get(self, request):
        from assessment.models import (
            StudentResult, ProgrammeCompletion, Certificate, CDACCUnit
        )

        dept_id = _dept_filter(request.user)

        # Completions
        comp_qs = ProgrammeCompletion.objects.all()
        if dept_id:
            comp_qs = comp_qs.filter(programme__department_id=dept_id)

        total_comp   = comp_qs.count()
        complete     = comp_qs.filter(status='COMPLETE').count()
        in_progress  = comp_qs.filter(status='IN_PROGRESS').count()
        has_failed   = comp_qs.filter(status='FAILED').count()
        cert_count   = Certificate.objects.filter(status='ISSUED')
        if dept_id:
            cert_count = cert_count.filter(programme__department_id=dept_id)
        cert_count = cert_count.count()

        completion_rate = round(complete / total_comp * 100, 1) if total_comp > 0 else 0

        # Overall pass rate across all results
        results_qs = StudentResult.objects.all()
        if dept_id:
            results_qs = results_qs.filter(unit__programme__department_id=dept_id)
        total_res = results_qs.count()
        passed    = results_qs.filter(is_passing=True).count()
        overall_pass_rate = round(passed / total_res * 100, 1) if total_res > 0 else None

        # Flagged units — pass rate below 50%
        units_qs = CDACCUnit.objects.filter(is_core=True, is_active=True)
        if dept_id:
            units_qs = units_qs.filter(programme__department_id=dept_id)

        flagged_units = []
        for unit in units_qs[:50]:  # Cap for performance
            unit_res = results_qs.filter(unit=unit)
            u_total  = unit_res.count()
            u_passed = unit_res.filter(is_passing=True).count()
            if u_total >= 5:  # Only flag if enough data
                u_rate = round(u_passed / u_total * 100, 1)
                if u_rate < 50:
                    flagged_units.append({
                        'unit_code':     unit.unit_code,
                        'unit_name':     unit.unit_name,
                        'programme_code':unit.programme.code,
                        'pass_rate':     u_rate,
                        'total':         u_total,
                        'passed':        u_passed,
                    })
        flagged_units.sort(key=lambda x: x['pass_rate'])

        # By programme
        by_programme = []
        if dept_id:
            from programmes.models import Programme
            progs = Programme.objects.filter(department_id=dept_id)
        else:
            progs = ProgrammeCompletion.objects.values(
                'programme__code', 'programme__name', 'programme_id'
            ).distinct()
            progs = [{'id': p['programme_id'], 'code': p['programme__code'], 'name': p['programme__name']} for p in progs]

        for prog in progs[:8]:
            prog_id   = prog.id if hasattr(prog, 'id') else prog.get('id')
            prog_comp = comp_qs.filter(programme_id=prog_id)
            p_total   = prog_comp.count()
            p_done    = prog_comp.filter(status='COMPLETE').count()
            prog_code = prog.code if hasattr(prog, 'code') else prog.get('code', '')
            prog_name = prog.name if hasattr(prog, 'name') else prog.get('name', '')
            by_programme.append({
                'programme_code': prog_code,
                'programme_name': prog_name,
                'total':          p_total,
                'complete':       p_done,
                'rate':           round(p_done / p_total * 100, 1) if p_total > 0 else 0,
            })

        return Response({
            'total_tracked':     total_comp,
            'complete':          complete,
            'in_progress':       in_progress,
            'has_failed_units':  has_failed,
            'certs_issued':      cert_count,
            'completion_rate':   completion_rate,
            'overall_pass_rate': overall_pass_rate,
            'flagged_units':     flagged_units[:8],
            'by_programme':      by_programme,
        })


# ── 5. Workshop Utilisation ───────────────────────────────────

class WorkshopSummaryView(APIView):
    """
    GET /api/analytics/workshop/

    Equipment health, session utilisation, maintenance alerts.
    """
    permission_classes = [CanViewAnalytics]

    def get(self, request):
        from workshop.models import (
            Workshop, Equipment, PracticalSession,
            MaintenanceRecord, Consumable
        )

        dept_id = _dept_filter(request.user)

        # Equipment status
        equip_qs = Equipment.objects.all()
        if dept_id:
            equip_qs = equip_qs.filter(workshop__department_id=dept_id)

        equip_status = dict(
            equip_qs.values_list('status').annotate(c=Count('id'))
        )
        total_equip     = equip_qs.count()
        operational     = equip_status.get('OPERATIONAL', 0)
        under_repair    = equip_status.get('UNDER_REPAIR', 0) + equip_status.get('MAINTENANCE', 0)
        decommissioned  = equip_status.get('DECOMMISSIONED', 0)

        health_rate = round(operational / total_equip * 100, 1) if total_equip > 0 else None

        # Sessions — this month
        today      = date.today()
        month_start= today.replace(day=1)
        sessions_qs= PracticalSession.objects.filter(date__gte=month_start)
        if dept_id:
            sessions_qs = sessions_qs.filter(workshop__department_id=dept_id)

        total_sessions    = sessions_qs.count()
        completed_sessions= sessions_qs.filter(status='COMPLETED').count()
        cancelled_sessions= sessions_qs.filter(status='CANCELLED').count()

        # Workshop utilisation
        workshops_qs = Workshop.objects.all()
        if dept_id:
            workshops_qs = workshops_qs.filter(department_id=dept_id)

        workshop_util = []
        for w in workshops_qs[:10]:
            w_sessions = sessions_qs.filter(workshop=w)
            w_count    = w_sessions.count()
            workshop_util.append({
                'name':     w.name,
                'sessions': w_count,
                'capacity': w.capacity,
            })
        workshop_util.sort(key=lambda x: -x['sessions'])

        # Overdue maintenance
        overdue_maint = list(
            equip_qs.filter(
                next_maintenance_date__lt=today
            ).exclude(
                status='DECOMMISSIONED'
            ).values(
                'asset_number', 'name', 'next_maintenance_date',
                'workshop__name'
            )[:10]
        )

        # Low consumables
        low_consumables = list(
            Consumable.objects.filter(
                workshop__department_id=dept_id
            ).filter(
                current_quantity__lte=F('minimum_quantity')
            ).values(
                'name', 'current_quantity', 'minimum_quantity', 'unit', 'workshop__name'
            )[:8]
        ) if dept_id else list(
            Consumable.objects.filter(
                current_quantity__lte=F('minimum_quantity')
            ).values(
                'name', 'current_quantity', 'minimum_quantity', 'unit', 'workshop__name'
            )[:8]
        )

        return Response({
            'total_equipment':    total_equip,
            'operational':        operational,
            'under_repair':       under_repair,
            'decommissioned':     decommissioned,
            'equipment_health':   health_rate,
            'equipment_status':   equip_status,
            'sessions_this_month':total_sessions,
            'completed_sessions': completed_sessions,
            'cancelled_sessions': cancelled_sessions,
            'workshop_utilisation':workshop_util,
            'overdue_maintenance':overdue_maint,
            'low_consumables':    low_consumables,
            'alerts_count':       len(overdue_maint) + len(low_consumables),
        })


# ── 6. Master Dashboard Summary ───────────────────────────────

class DashboardSummaryView(APIView):
    """
    GET /api/analytics/summary/

    Single endpoint that returns KPI headlines from all 5 sections.
    Used for the top-of-page scorecard row.
    Fast — uses cached totals where available.
    """
    permission_classes = [CanViewAnalytics]

    def get(self, request):
        from students.models import StudentProfile
        from finance.models import StudentLedger
        from attendance.models import DropoutRiskProfile, AttendanceRecord
        from assessment.models import ProgrammeCompletion, Certificate
        from workshop.models import Equipment

        dept_id = _dept_filter(request.user)

        def dept_students():
            qs = StudentProfile.objects.filter(status='ACTIVE')
            if dept_id:
                qs = qs.filter(enrollments__programme__department_id=dept_id).distinct()
            return qs

        # Students
        active_students = dept_students().count()

        # Finance — collection rate
        ledgers = StudentLedger.objects.all()
        if dept_id:
            ledgers = ledgers.filter(
                student__enrollments__programme__department_id=dept_id
            ).distinct()
        agg = ledgers.aggregate(charged=Sum('total_charged'), paid=Sum('total_paid'), waived=Sum('total_waived'))
        charged = float(agg['charged'] or 0)
        paid    = float(agg['paid']    or 0)
        waived  = float(agg['waived']  or 0)
        collection_rate = round(paid / charged * 100, 1) if charged > 0 else 0

        # Dropout risk — critical count
        risk_qs = DropoutRiskProfile.objects.filter(risk_level='CRITICAL')
        if dept_id:
            risk_qs = risk_qs.filter(student__enrollments__programme__department_id=dept_id)
        critical_risk = risk_qs.count()

        # Attendance — last 7 days
        cutoff = timezone.now().date() - timedelta(days=7)
        att_qs = AttendanceRecord.objects.filter(session__date__gte=cutoff)
        if dept_id:
            att_qs = att_qs.filter(session__programme__department_id=dept_id)
        att_total   = att_qs.count()
        att_present = att_qs.filter(status='PRESENT').count()
        att_rate    = round(att_present / att_total * 100, 1) if att_total > 0 else None

        # Assessment — completion rate
        comp_qs = ProgrammeCompletion.objects.all()
        if dept_id:
            comp_qs = comp_qs.filter(programme__department_id=dept_id)
        comp_total  = comp_qs.count()
        comp_done   = comp_qs.filter(status='COMPLETE').count()
        comp_rate   = round(comp_done / comp_total * 100, 1) if comp_total > 0 else 0

        # Equipment health
        equip_qs = Equipment.objects.all()
        if dept_id:
            equip_qs = equip_qs.filter(workshop__department_id=dept_id)
        equip_total = equip_qs.count()
        equip_ok    = equip_qs.filter(status='OPERATIONAL').count()
        equip_health= round(equip_ok / equip_total * 100, 1) if equip_total > 0 else None

        return Response({
            'active_students':   active_students,
            'collection_rate':   collection_rate,
            'outstanding_kes':   round(max(0, charged - paid - waived), 2),
            'critical_risk':     critical_risk,
            'attendance_rate_7d':att_rate,
            'completion_rate':   comp_rate,
            'equipment_health':  equip_health,
            'is_dept_scoped':    dept_id is not None,
            'generated_at':      timezone.now().isoformat(),
        })