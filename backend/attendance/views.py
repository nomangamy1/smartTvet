from rest_framework import generics, status, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.db.models import Avg, Count, Q, F
from django.db import transaction
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from datetime import timedelta
import hashlib
import secrets
from rest_framework import serializers, throttling

from .access import enrolled_students, intervention_students, teaching_department, visible_sessions
from .models import Session, AttendanceRecord, CheckInWindow, StudentCheckIn, DropoutRiskProfile, InterventionLog, LessonIssue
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


class CanManageInterventions(permissions.BasePermission):
    def has_permission(self, request, view):
        if not request.user.is_authenticated:
            return False
        intervention_students(request.user)
        return True


# ── Sessions ──────────────────────────────────────────────────

class SessionListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsTrainerOrAbove]
    pagination_class = None

    def get_serializer_class(self):
        return SessionCreateSerializer if self.request.method == 'POST' else SessionSerializer

    def get_queryset(self):
        qs = visible_sessions(self.request.user)

        unit_id = self.request.query_params.get('unit')
        if unit_id:
            qs = qs.filter(unit_id=unit_id)

        date = self.request.query_params.get('date')
        if date:
            qs = qs.filter(date=date)

        return qs.order_by('-date', '-start_time')


class SessionDetailView(generics.RetrieveAPIView):
    serializer_class = SessionSerializer
    permission_classes = [IsTrainerOrAbove]
    def get_queryset(self):
        return visible_sessions(self.request.user)


class TrainerAccountabilitySummaryView(APIView):
    permission_classes = [IsTrainerOrAbove]

    def get(self, request):
        role = request.user.role_name
        sessions = Session.objects.filter(
            date__gte=timezone.localdate() - timedelta(days=30),
        ).select_related(
            'trainer',
            'unit',
            'schedule__class_group__intake__programme__department',
            'schedule__class_group',
        )

        if role == 'TRAINER':
            sessions = sessions.filter(trainer=request.user)
        elif role == 'HOD':
            if not request.user.department_id:
                return Response({'trainers': [], 'department': None})
            sessions = sessions.filter(
                schedule__class_group__intake__programme__department__staff_department_id=request.user.department_id,
            )
        elif role not in ('PRINCIPAL', 'DEPUTY_PRINCIPAL'):
            return Response({'error': 'This report is restricted to trainers, HODs and management.'}, status=403)

        grouped = {}
        for session in sessions:
            if not session.trainer_id:
                continue
            trainer = session.trainer
            item = grouped.setdefault(trainer.id, {
                'trainer_id': trainer.id,
                'trainer_name': trainer.get_full_name(),
                'department': (
                    session.schedule.class_group.intake.programme.department.name
                    if session.schedule else 'No department'
                ),
                'scheduled': 0,
                'delivered': 0,
                'missed': 0,
                'rescheduled': 0,
                'cancelled': 0,
                'student_issues': 0,
            })
            item['scheduled'] += 1
            status_key = session.delivery_status.lower()
            if status_key in ('delivered', 'missed', 'rescheduled', 'cancelled'):
                item[status_key] += 1
            item['student_issues'] += LessonIssue.objects.filter(session=session).count()

        trainers = list(grouped.values())
        for item in trainers:
            lessons = item['delivered'] + item['missed'] + item['rescheduled'] + item['cancelled']
            item['attendance_rate'] = round((item['delivered'] * 100.0 / lessons), 1) if lessons else 0.0
            item['reliability'] = (
                'GOOD' if item['attendance_rate'] >= 90
                else 'WATCH' if item['attendance_rate'] >= 75
                else 'CONCERN'
            )
        trainers.sort(key=lambda item: (item['attendance_rate'], item['trainer_name']))
        return Response({'period_days': 30, 'trainers': trainers})


class LessonIssueView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        role = request.user.role_name
        if role == 'STUDENT':
            from students.models import StudentProfile
            student = StudentProfile.objects.filter(user=request.user).first()
            if not student:
                return Response([], status=200)
            issues = LessonIssue.objects.filter(student=student)
        elif role == 'HOD':
            if not request.user.department_id:
                return Response([], status=200)
            issues = LessonIssue.objects.filter(
                session__schedule__class_group__intake__programme__department__staff_department_id=request.user.department_id,
            )
        elif role == 'PRINCIPAL' or role == 'DEPUTY_PRINCIPAL':
            issues = LessonIssue.objects.all()
        elif role == 'TRAINER':
            issues = LessonIssue.objects.filter(session__trainer=request.user)
        else:
            return Response({'error': 'This report is not available to your role.'}, status=403)
        issues = issues.select_related(
            'session__unit',
            'session__schedule__class_group',
            'session__trainer',
            'student__user',
            'reviewed_by',
        ).order_by('-created_at')
        return Response([{
            'id': issue.pk,
            'session_id': issue.session_id,
            'unit_code': issue.session.unit.unit_code,
            'unit_name': issue.session.unit.unit_name,
            'class_code': issue.session.schedule.class_group.code if issue.session.schedule else None,
            'trainer_name': issue.session.trainer.get_full_name() if issue.session.trainer else None,
            'student_name': issue.student.user.get_full_name(),
            'admission_number': issue.student.admission_number,
            'category': issue.category,
            'category_display': issue.get_category_display(),
            'description': issue.description,
            'status': issue.status,
            'resolution': issue.resolution,
            'created_at': issue.created_at,
        } for issue in issues[:500]])

    @transaction.atomic
    def post(self, request):
        if request.user.role_name != 'STUDENT':
            return Response({'error': 'Only students can submit lesson issues.'}, status=403)
        from students.models import StudentProfile
        student = StudentProfile.objects.filter(user=request.user, status='ACTIVE').first()
        if not student:
            return Response({'error': 'Only active students can submit lesson issues.'}, status=403)
        session_id = request.data.get('session')
        category = str(request.data.get('category', '')).upper()
        description = str(request.data.get('description', '')).strip()
        valid_categories = {key for key, _ in LessonIssue.CATEGORIES}
        if category not in valid_categories:
            return Response({'error': 'Choose a valid issue category.'}, status=400)
        if len(description) < 10:
            return Response({'error': 'Describe the issue in at least 10 characters.'}, status=400)
        session = Session.objects.filter(
            pk=session_id,
            schedule__class_group=student.class_group,
            schedule__student_declarations__student=student,
            schedule__student_declarations__declared_units=F('unit_id'),
        ).distinct().first()
        if not session:
            return Response({'error': 'This lesson is not part of your enrolled class and unit.'}, status=404)
        issue, created = LessonIssue.objects.get_or_create(
            session=session,
            student=student,
            category=category,
            defaults={'description': description},
        )
        if not created:
            issue.description = description
            issue.status = 'OPEN'
            issue.resolution = ''
            issue.reviewed_by = None
            issue.reviewed_at = None
            issue.save(update_fields=[
                'description', 'status', 'resolution', 'reviewed_by', 'reviewed_at',
            ])

        from accounts.models import notify, User
        if session.trainer:
            notify(
                recipient=session.trainer,
                title='Student reported a lesson issue',
                body=f'{student.user.get_full_name()} reported: {dict(LessonIssue.CATEGORIES).get(category)}',
                notif_type='GENERAL',
                link='/dashboard/trainer/attendance',
            )
        department_id = session.schedule.class_group.intake.programme.department.staff_department_id
        if department_id:
            managers = User.objects.filter(
                role__name='HOD',
                department_id=department_id,
                is_active=True,
            )
            for manager in managers:
                notify(
                    recipient=manager,
                    title='Student reported a lesson issue',
                    body=f'{dict(LessonIssue.CATEGORIES).get(category)} · {session.schedule.class_group.code} · {session.unit.unit_code}',
                    notif_type='GENERAL',
                    link='/dashboard/hod/attendance',
                )
        return Response({
            'id': issue.pk,
            'status': issue.status,
            'category': issue.category,
        }, status=201 if created else 200)


class LessonIssueReviewView(APIView):
    permission_classes = [IsTrainerOrAbove]

    def post(self, request, issue_id):
        role = request.user.role_name
        if role not in ('HOD', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'TRAINER'):
            return Response({'error': 'You cannot review lesson issues.'}, status=403)
        issue = get_object_or_404(
            LessonIssue.objects.select_for_update().select_related('session'),
            pk=issue_id,
        )
        if role == 'TRAINER' and issue.session.trainer_id != request.user.id:
            return Response({'error': 'Only the assigned trainer can review this issue.'}, status=403)
        if role == 'HOD' and issue.session.schedule.class_group.intake.programme.department.staff_department_id != request.user.department_id:
            return Response({'error': 'This issue belongs to another department.'}, status=403)
        status_value = str(request.data.get('status', '')).upper()
        if status_value not in ('INVESTIGATING', 'RESOLVED', 'DISMISSED'):
            return Response({'error': 'Choose a valid issue status.'}, status=400)
        issue.status = status_value
        issue.resolution = str(request.data.get('resolution', '')).strip()
        issue.reviewed_by = request.user
        issue.reviewed_at = timezone.now()
        issue.save(update_fields=['status', 'resolution', 'reviewed_by', 'reviewed_at'])
        return Response({'id': issue.pk, 'status': issue.status, 'resolution': issue.resolution})


class SessionStatusView(APIView):
    permission_classes = [IsTrainerOrAbove]

    @transaction.atomic
    def post(self, request, session_id):
        session = get_object_or_404(
            visible_sessions(request.user).select_for_update(),
            pk=session_id,
        )
        if request.user.role_name == 'TRAINER' and session.trainer_id != request.user.id:
            return Response({'error': 'Only the assigned trainer can update this lesson.'}, status=403)

        action = str(request.data.get('action', '')).upper()
        reason = str(request.data.get('reason', '')).strip()
        if action not in ('DELIVERED', 'MISSED', 'RESCHEDULE'):
            return Response({'error': 'Action must be DELIVERED, MISSED or RESCHEDULE.'}, status=400)
        if action in ('MISSED', 'RESCHEDULE') and len(reason) < 10:
            return Response({'error': 'Provide a reason of at least 10 characters.'}, status=400)

        if action == 'RESCHEDULE':
            required = ('date', 'start_time', 'end_time')
            if any(not request.data.get(field) for field in required):
                return Response({'error': 'Rescheduled date, start time and end time are required.'}, status=400)
            replacement = Session.objects.create(
                unit=session.unit,
                trainer=session.trainer,
                schedule=session.schedule,
                session_type=session.session_type,
                date=request.data['date'],
                start_time=request.data['start_time'],
                end_time=request.data['end_time'],
                venue=str(request.data.get('venue') or session.venue),
                topic=str(request.data.get('topic') or session.topic),
                notes=str(request.data.get('notes') or ''),
                delivery_status='RESCHEDULED',
                rescheduled_from=session,
                replacement_reason=reason,
                status_updated_by=request.user,
                status_updated_at=timezone.now(),
            )
            session.delivery_status = 'MISSED'
            session.is_cancelled = True
            session.replacement_reason = reason
            session.status_updated_by = request.user
            session.status_updated_at = timezone.now()
            session.save(update_fields=[
                'delivery_status', 'is_cancelled', 'replacement_reason',
                'status_updated_by', 'status_updated_at',
            ])

            from accounts.models import notify
            replacement_date = (
                replacement.date.isoformat()
                if hasattr(replacement.date, 'isoformat')
                else str(replacement.date)
            )
            replacement_start = (
                replacement.start_time.strftime('%H:%M')
                if hasattr(replacement.start_time, 'strftime')
                else str(replacement.start_time)[:5]
            )
            for student in enrolled_students(session):
                notify(
                    recipient=student.user,
                    title='Lesson rescheduled',
                    body=(
                        f'{session.unit.unit_name} has moved to {replacement_date} '
                        f'at {replacement_start}. Reason: {reason}'
                    ),
                    notif_type='GENERAL',
                    link='/dashboard/student/attendance',
                )
            from accounts.models import User
            department_id = session.schedule.class_group.intake.programme.department.staff_department_id
            managers = User.objects.filter(
                role__name__in=('HOD', 'PRINCIPAL', 'DEPUTY_PRINCIPAL'),
                is_active=True,
            ).filter(
                Q(department_id=department_id) |
                Q(role__name__in=('PRINCIPAL', 'DEPUTY_PRINCIPAL'))
            ).distinct()
            for manager in managers:
                notify(
                    recipient=manager,
                    title='Trainer lesson rescheduled',
                    body=f'{session.trainer.get_full_name()} rescheduled {session.unit.unit_name} for {session.schedule.class_group.code}. Reason: {reason}',
                    notif_type='GENERAL',
                    link='/dashboard/hod/attendance' if manager.role_name == 'HOD' else '/dashboard/principal',
                )
            replacement.refresh_from_db()
            return Response({
                'original': SessionSerializer(session).data,
                'replacement': SessionSerializer(replacement).data,
            }, status=201)

        session.delivery_status = action
        session.status_updated_by = request.user
        session.status_updated_at = timezone.now()
        if action == 'MISSED':
            session.replacement_reason = reason
        session.save(update_fields=[
            'delivery_status', 'status_updated_by', 'status_updated_at', 'replacement_reason',
        ])
        if action == 'MISSED':
            from accounts.models import User, notify
            department_id = session.schedule.class_group.intake.programme.department.staff_department_id
            managers = User.objects.filter(
                role__name__in=('HOD', 'PRINCIPAL', 'DEPUTY_PRINCIPAL'),
                is_active=True,
            ).filter(
                Q(department_id=department_id) |
                Q(role__name__in=('PRINCIPAL', 'DEPUTY_PRINCIPAL'))
            ).distinct()
            for manager in managers:
                notify(
                    recipient=manager,
                    title='Trainer missed lesson',
                    body=f'{session.trainer.get_full_name()} missed {session.unit.unit_name} for {session.schedule.class_group.code}. Reason: {reason}',
                    notif_type='GENERAL',
                    link='/dashboard/hod/attendance' if manager.role_name == 'HOD' else '/dashboard/principal',
                )
        return Response(SessionSerializer(session).data)


class SessionRosterView(APIView):
    """
    GET /api/attendance/sessions/<id>/roster/
    Returns list of enrolled students for this session's programme,
    with their current attendance status for this session.
    """
    permission_classes = [IsTrainerOrAbove]

    def get(self, request, session_id):
        session = get_object_or_404(visible_sessions(request.user), pk=session_id)
        if not session.schedule_id:
            return Response({'error': 'This legacy session has no class schedule. It cannot be used as a class register.'}, status=400)
        students = enrolled_students(session)
        existing = {record.student_id: record for record in session.attendance_records.prefetch_related('changes__actor')}
        checkins = {checkin.student_id: checkin for checkin in session.checkins.all()}
        window = CheckInWindow.objects.filter(session=session).first()

        roster = []
        for student in students:
            record = existing.get(student.id)

            roster.append({
                'student_id':       student.id,
                'admission_number': student.admission_number,
                'full_name':        student.user.get_full_name(),
                'current_status':   record.status if record else None,
                'already_marked':   record is not None,
                'checked_in_at':    checkins[student.id].checked_in_at if student.id in checkins else None,
                'changes': [
                    {'previous_status': change.previous_status, 'new_status': change.new_status,
                     'actor': change.actor.get_full_name() if change.actor else 'Unknown',
                     'changed_at': change.changed_at}
                    for change in record.changes.all()
                ] if record else [],
            })

        return Response({
            'session': SessionSerializer(session).data,
            'roster': roster,
            'total_students': len(roster),
            'checkin_revision': window.revision if window else None,
            'checkin_open': bool(window and not window.closed_at and window.expires_at > timezone.now()),
        })


class CheckInWindowView(APIView):
    permission_classes = [IsTrainerOrAbove]

    @transaction.atomic
    def post(self, request, session_id):
        if request.user.role_name not in ('TRAINER', 'HOD'):
            return Response({'error': 'Only trainers and HODs can open check-in.'}, status=403)
        session = get_object_or_404(visible_sessions(request.user).select_for_update(of=('self',)), pk=session_id)
        if not session.schedule_id or session.is_cancelled:
            return Response({'error': 'A non-cancelled class session is required.'}, status=400)
        duration = serializers.IntegerField(min_value=1, max_value=60).run_validation(request.data.get('minutes'))
        code = secrets.token_hex(8).upper()
        now = timezone.now()
        window = CheckInWindow.objects.filter(session=session).first()
        if window is None:
            window = CheckInWindow(session=session, revision=0)
        window.code_hash = hashlib.sha256(code.encode()).hexdigest()
        window.opened_by = request.user
        window.opened_at = now
        window.expires_at = now + timedelta(minutes=duration)
        window.closed_at = None
        window.revision += 1
        window.save()
        response = Response({'code': code, 'expires_at': window.expires_at, 'revision': window.revision})
        response['Cache-Control'] = 'no-store'
        return response

    @transaction.atomic
    def delete(self, request, session_id):
        if request.user.role_name not in ('TRAINER', 'HOD'):
            return Response({'error': 'Only trainers and HODs can close check-in.'}, status=403)
        session = get_object_or_404(visible_sessions(request.user).select_for_update(of=('self',)), pk=session_id)
        window = get_object_or_404(CheckInWindow, session=session)
        if not window.closed_at:
            window.closed_at = timezone.now()
            window.revision += 1
            window.save(update_fields=['closed_at', 'revision'])
        return Response({'message': 'Check-in closed. Reload the register before reviewing.'})


class CheckInThrottle(throttling.UserRateThrottle):
    rate = '15/minute'
    scope = 'attendance_checkin'


class StudentCheckInView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [CheckInThrottle]

    @transaction.atomic
    def post(self, request):
        if request.user.role_name != 'STUDENT':
            return Response({'error': 'Only students may check in.'}, status=403)
        code = request.data.get('code', '')
        if not isinstance(code, str):
            return Response({'error': 'Enter the check-in code.'}, status=400)
        code = code.strip().upper()
        if len(code) != 16 or any(character not in '0123456789ABCDEF' for character in code):
            return Response({'error': 'Invalid or expired check-in code.'}, status=400)
        digest = hashlib.sha256(code.encode()).hexdigest()
        session_id = CheckInWindow.objects.filter(code_hash=digest).values_list('session_id', flat=True).first()
        if session_id is None:
            return Response({'error': 'Invalid or expired check-in code.'}, status=400)
        session = Session.objects.select_for_update().get(pk=session_id)
        window = CheckInWindow.objects.get(session=session)
        if window.code_hash != digest or window.closed_at or window.expires_at <= timezone.now() or session.is_cancelled or not session.schedule_id:
            return Response({'error': 'Invalid or expired check-in code.'}, status=400)
        student = enrolled_students(session).filter(user=request.user).first()
        if not student:
            return Response({'error': 'You are not enrolled in this class and unit.'}, status=403)
        checkin, created = StudentCheckIn.objects.get_or_create(session=session, student=student)
        if created:
            window.revision += 1
            window.save(update_fields=['revision'])
        return Response({
            'message': 'Check-in received. Your trainer must review the register before it counts.',
            'checked_in_at': checkin.checked_in_at,
            'already_checked_in': not created,
            'unit': session.unit.unit_name,
            'class_code': session.schedule.class_group.code,
        })


class TeachingOptionsView(APIView):
    permission_classes = [IsTrainerOrAbove]

    def get(self, request):
        if request.user.role_name not in ('TRAINER', 'HOD'):
            return Response({'error': 'Only trainers and HODs can create teaching sessions.'}, status=403)
        from employment.models import ModuleSchedule
        department = teaching_department(request.user)
        schedules = ModuleSchedule.objects.filter(
            class_group__is_active=True,
            class_group__intake__programme__department__staff_department=department,
        ).select_related('class_group', 'module').prefetch_related('assigned_units').order_by('class_group__code', 'module__module_number')
        assigned_pairs = None
        if request.user.role_name == 'TRAINER':
            from employment.teaching_access import trainer_assignments
            assigned_pairs = set(trainer_assignments(request.user).values_list('schedule_id', 'unit_id'))
            schedules = schedules.filter(pk__in={pair[0] for pair in assigned_pairs})
        return Response([
            {
                'id': schedule.pk,
                'class_code': schedule.class_group.code,
                'module_name': schedule.module.module_name,
                'units': [{'id': unit.pk, 'code': unit.unit_code, 'name': unit.unit_name}
                          for unit in schedule.assigned_units.all()
                          if unit.is_active and (assigned_pairs is None or (schedule.pk, unit.pk) in assigned_pairs)],
            }
            for schedule in schedules
        ])


class HODAttendanceView(APIView):
    permission_classes = [IsTrainerOrAbove]

    def get(self, request):
        if request.user.role_name != 'HOD':
            return Response({'error': 'Only an HOD can view department attendance.'}, status=403)
        sessions = visible_sessions(request.user).annotate(
            marked=Count('attendance_records'),
            present=Count('attendance_records', filter=Q(attendance_records__status='PRESENT')),
            late=Count('attendance_records', filter=Q(attendance_records__status='LATE')),
            absent=Count('attendance_records', filter=Q(attendance_records__status='ABSENT')),
            excused=Count('attendance_records', filter=Q(attendance_records__status='EXCUSED')),
        ).filter(marked__gt=0).order_by('-date', '-start_time')
        return Response([
            {
                **SessionSerializer(session).data,
                'present': session.present, 'late': session.late,
                'absent': session.absent, 'excused': session.excused,
            }
            for session in sessions
        ])


# ── Bulk Attendance ───────────────────────────────────────────

class BulkMarkAttendanceView(APIView):
    """
    POST /api/attendance/mark/
    Mark attendance for all students in a session at once.
    Stores reviewed attendance records.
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

@method_decorator(never_cache, name='dispatch')
class StudentAttendanceSummaryView(APIView):
    """
    GET /api/attendance/summary/me/           ← student's own
    GET /api/attendance/summary/<student_id>/ ← staff views
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, student_id=None):
        from students.models import StudentProfile

        user = request.user
        if student_id is None:
            profile = get_object_or_404(StudentProfile, user=request.user)
            records = AttendanceRecord.objects.filter(student=profile)
        elif user.role_name == 'STUDENT':
            profile = get_object_or_404(StudentProfile, pk=student_id, user=user)
            records = AttendanceRecord.objects.filter(student=profile)
        elif user.role_name in ('PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR'):
            profile = get_object_or_404(StudentProfile, pk=student_id)
            records = AttendanceRecord.objects.filter(student=profile)
        elif user.role_name in ('HOD', 'TRAINER'):
            department = teaching_department(user)
            students = StudentProfile.objects.filter(programme__department__staff_department=department)
            sessions = visible_sessions(user).filter(
                schedule__class_group__intake__programme__department__staff_department=department,
            )
            if user.role_name == 'TRAINER':
                students = students.filter(attendance_records__session__in=sessions).distinct()
            profile = get_object_or_404(students, pk=student_id)
            records = AttendanceRecord.objects.filter(student=profile, session__in=sessions)
        else:
            return Response({'detail': 'Permission denied.'}, status=403)
        records = records.select_related('session__unit').order_by('-session__date')

        total = records.count()
        present = records.filter(status='PRESENT').count()
        late = records.filter(status='LATE').count()
        absent = records.filter(status='ABSENT').count()
        excused = records.filter(status='EXCUSED').count()

        rate = round(((present + late) / total * 100), 1) if total else None

        # Per-unit breakdown
        unit_breakdown = {}
        for rec in records:
            code = rec.session.unit.unit_code
            name = rec.session.unit.unit_name
            if code not in unit_breakdown:
                unit_breakdown[code] = {'name': name, 'total': 0, 'present': 0, 'absent': 0, 'late': 0}
            unit_breakdown[code]['total'] += 1
            if rec.status == 'PRESENT':
                unit_breakdown[code]['present'] += 1
            elif rec.status == 'ABSENT':
                unit_breakdown[code]['absent'] += 1
            elif rec.status == 'LATE':
                unit_breakdown[code]['late'] += 1

        for code, data in unit_breakdown.items():
            t = data['total']
            data['rate'] = round(((data['present'] + data['late']) / t * 100), 1)

        # Recent records
        recent = [
            {
                'date':    r.session.date.isoformat(),
                'unit':    r.session.unit.unit_code,
                'topic':   r.session.topic,
                'status':  r.status,
            }
            for r in records[:15]
        ]

        return Response({
            'student':        profile.user.get_full_name(),
            'admission_no':   profile.admission_number,
            'total_sessions': total,
            'present':        present,
            'late':           late,
            'absent':         absent,
            'excused':        excused,
            'attendance_rate': rate,
            'threshold_met':  rate >= 75 if rate is not None else None,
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
        user = self.request.user
        qs = DropoutRiskProfile.objects.select_related(
            'student__user', 'student__programme', 'mentor'
        ).exclude(risk_level='LOW')

        if user.role_name in ('PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR'):
            pass
        elif user.role_name == 'HOD':
            department = teaching_department(user)
            qs = qs.filter(
                student__status='ACTIVE',
                student__programme__department__staff_department=department,
            )
        elif user.role_name == 'TRAINER':
            sessions = visible_sessions(user)
            student_ids = AttendanceRecord.objects.filter(
                session__in=sessions,
            ).values('student_id')
            qs = qs.filter(student_id__in=student_ids)
        else:
            qs = qs.none()

        level = self.request.query_params.get('level')
        if level:
            qs = qs.filter(risk_level=level.upper())

        return qs.order_by('-risk_percentage')


class DropoutRiskSummaryView(APIView):
    """GET /api/attendance/dropout-risk/summary/"""
    permission_classes = [IsTrainerOrAbove]

    def get(self, request):
        summary = get_institution_risk_summary()
        user = request.user
        if user.role_name in ('PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR'):
            qs = DropoutRiskProfile.objects.all()
        elif user.role_name == 'HOD':
            department = teaching_department(user)
            qs = DropoutRiskProfile.objects.filter(
                student__status='ACTIVE',
                student__programme__department__staff_department=department,
            )
        elif user.role_name == 'TRAINER':
            sessions = visible_sessions(user)
            student_ids = AttendanceRecord.objects.filter(session__in=sessions).values('student_id')
            qs = DropoutRiskProfile.objects.filter(student_id__in=student_ids)
        else:
            qs = DropoutRiskProfile.objects.none()
        levels = {level: qs.filter(risk_level=level).count() for level in ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW')}
        avg = qs.aggregate(avg=Avg('risk_percentage'))['avg'] or 0
        return Response({
            'total': qs.count(),
            'critical': levels.get('CRITICAL', 0),
            'high': levels.get('HIGH', 0),
            'medium': levels.get('MEDIUM', 0),
            'low': levels.get('LOW', 0),
            'avg_risk': round(float(avg), 1),
        })


class UnavailableDropoutRiskView(APIView):
    permission_classes = [IsTrainerOrAbove]

    def get(self, request, student_id=None):
        return Response({'detail': 'Dropout risk is unavailable until its data and access rules are verified.'}, status=503)

    def post(self, request, student_id=None):
        return self.get(request, student_id)


class RecalculateRiskView(APIView):
    """POST /api/attendance/dropout-risk/<student_id>/recalculate/"""
    permission_classes = [IsTrainerOrAbove]

    def post(self, request, student_id):
        from students.models import StudentProfile
        qs = StudentProfile.objects.filter(pk=student_id)
        if request.user.role_name in ('PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR'):
            pass
        elif request.user.role_name == 'HOD':
            department = teaching_department(request.user)
            qs = qs.filter(status='ACTIVE', programme__department__staff_department=department)
        elif request.user.role_name == 'TRAINER':
            sessions = visible_sessions(request.user)
            qs = qs.filter(
                status='ACTIVE',
                attendance_records__session__in=sessions,
            ).distinct()
        else:
            qs = qs.none()
        student = get_object_or_404(qs, pk=student_id)
        profile = update_dropout_risk(student)
        return Response(DropoutRiskSerializer(profile).data)


class MyDropoutRiskView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if request.user.role_name != 'STUDENT':
            return Response({'detail': 'Permission denied.'}, status=403)
        from students.models import StudentProfile
        student = get_object_or_404(StudentProfile, user=request.user, status='ACTIVE')
        profile = update_dropout_risk(student)
        data = DropoutRiskSerializer(profile).data
        data['risk_score'] = profile.risk_percentage
        data['sessions_attended'] = AttendanceRecord.objects.filter(
            student=student,
            session__is_cancelled=False,
            status__in=('PRESENT', 'LATE'),
        ).count()
        data['total_sessions'] = AttendanceRecord.objects.filter(
            student=student,
            session__is_cancelled=False,
        ).count()
        data['absences_this_term'] = AttendanceRecord.objects.filter(
            student=student,
            session__is_cancelled=False,
            status='ABSENT',
        ).count()
        return Response(data)


class MyAttendanceSessionsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if request.user.role_name != 'STUDENT':
            return Response({'detail': 'Permission denied.'}, status=403)
        from students.models import StudentProfile
        student = get_object_or_404(StudentProfile, user=request.user, status='ACTIVE')
        records = AttendanceRecord.objects.filter(
            student=student,
            session__is_cancelled=False,
        ).select_related('session__unit').order_by('-session__date', '-session__start_time')
        by_week = {}
        recent = []
        seen_session_ids = set()
        for record in records:
            date = record.session.date
            seen_session_ids.add(record.session_id)
            recent.append({
                'session_id': record.session_id,
                'date': date.isoformat(),
                'unit_code': record.session.unit.unit_code,
                'topic': record.session.topic,
                'status': record.status,
            })
            week = date - timedelta(days=date.weekday())
            key = week.isoformat()
            bucket = by_week.setdefault(key, {'week': key, 'total': 0, 'present': 0, 'late': 0, 'absent': 0, 'excused': 0})
            bucket['total'] += 1
            bucket[record.status.lower()] += 1
        scheduled_sessions = Session.objects.filter(
            schedule__student_declarations__student=student,
        ).select_related('unit', 'schedule').order_by('-date', '-start_time')
        for session in scheduled_sessions:
            if session.pk in seen_session_ids:
                continue
            date = session.date
            recent.append({
                'session_id': session.pk,
                'date': date.isoformat(),
                'unit_code': session.unit.unit_code,
                'topic': session.topic,
                'status': session.delivery_status,
            })
        return Response({
            'weekly_breakdown': list(by_week.values()),
            'recent_sessions': recent[:15],
        })


# ── Interventions ─────────────────────────────────────────────

@method_decorator(never_cache, name='dispatch')
class InterventionLogView(generics.ListCreateAPIView):
    serializer_class = InterventionLogSerializer
    permission_classes = [CanManageInterventions]

    def get_queryset(self):
        student_id = self.request.query_params.get('student')
        qs = InterventionLog.objects.filter(
            student__in=intervention_students(self.request.user)
        ).select_related('student__user', 'performed_by')
        if student_id:
            qs = qs.filter(student_id=student_id)
        return qs.order_by('-performed_at')
