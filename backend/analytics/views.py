from datetime import timedelta

from django.db.models import Count, F, Q
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from attendance.access import teaching_department, visible_sessions
from attendance.models import AttendanceRecord
from competency.views import visible_assessments
from programmes.hod_views import hod_department
from programmes.models import ClassGroup
from students.models import StudentProfile


def analytics_scope(user):
    if user.role_name in ('PRINCIPAL', 'DEPUTY_PRINCIPAL'):
        return 'institution', None
    if user.role_name == 'HOD':
        return 'department', hod_department(user)
    if user.role_name == 'TRAINER':
        return 'trainer', teaching_department(user)
    raise PermissionDenied('Analytics is available to the Principal, assigned HODs and trainers.')


class DashboardSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        scope, department = analytics_scope(request.user)
        today = timezone.localdate()
        start = today - timedelta(days=29)

        sessions = visible_sessions(request.user).filter(
            schedule__class_group__isnull=False,
            is_cancelled=False,
            date__range=(start, today),
        )
        if scope == 'trainer':
            sessions = sessions.filter(schedule__class_group__intake__programme__department__staff_department=department)
        records = AttendanceRecord.objects.filter(session__in=sessions)
        if scope == 'trainer':
            records = records.filter(
                student__class_group_id=F('session__schedule__class_group_id'),
                student__module_declarations__schedule_id=F('session__schedule_id'),
                student__module_declarations__declared_units=F('session__unit_id'),
            )
        if department:
            records = records.filter(student__programme__department__staff_department=department)
        counts = records.aggregate(
            total=Count('pk'),
            present=Count('pk', filter=Q(status='PRESENT')),
            late=Count('pk', filter=Q(status='LATE')),
            absent=Count('pk', filter=Q(status='ABSENT')),
            excused=Count('pk', filter=Q(status='EXCUSED')),
        )
        counts['rate'] = round((counts['present'] + counts['late']) * 100 / counts['total'], 1) if counts['total'] else None

        assessments = visible_assessments(request.user).filter(status='APPROVED', is_competent__isnull=False)
        if scope == 'trainer':
            assessments = assessments.filter(student__programme__department__staff_department=department)
        competency = assessments.aggregate(
            total=Count('pk'),
            competent=Count('pk', filter=Q(is_competent=True)),
            not_yet_competent=Count('pk', filter=Q(is_competent=False)),
        )
        data = {
            'scope': scope,
            'department': department.name if department else None,
            'attendance': {**counts, 'start_date': start.isoformat(), 'end_date': today.isoformat()},
            'competency': competency,
            'generated_at': timezone.now().isoformat(),
        }
        if scope != 'trainer':
            students = StudentProfile.objects.filter(status='ACTIVE', user__is_active=True, user__role__name='STUDENT')
            classes = ClassGroup.objects.filter(is_active=True)
            if department:
                students = students.filter(programme__department__staff_department=department)
                classes = classes.filter(intake__programme__department__staff_department=department)
            data['active_students'] = students.count()
            data['active_classes'] = classes.count()
        return Response(data)


class UnavailableAnalyticsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        analytics_scope(request.user)
        return Response(
            {'detail': 'This analytics report is unavailable until its data and access rules are verified.'},
            status=503,
        )
