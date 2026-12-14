"""
assessment/views.py — SmartTVET Module 6

Key flows:
  1. Registrar enters results → StudentResult saved → completion recomputed
  2. If all core units passed → ProgrammeCompletion.status = COMPLETE
  3. Registrar/Principal clicks "Issue Certificate" → Certificate created
  4. Students see own results + certificate only
"""

from rest_framework import generics, status, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.db import transaction

from .models import (
    CDACCUnit, CDACCExamSeries, StudentResult,
    ResultAuditLog, ProgrammeCompletion, Certificate,
    is_passing_grade, GRADE_ORDER,
)
from .serializers import (
    CDACCUnitSerializer, CDACCExamSeriesSerializer,
    StudentResultSerializer, BulkResultSerializer,
    ResultAuditLogSerializer, ProgrammeCompletionSerializer,
    CertificateSerializer,
)


# ── Permissions ───────────────────────────────────────────────

class CanManageResults(permissions.BasePermission):
    ALLOWED = ['REGISTRAR', 'PRINCIPAL', 'DEPUTY_PRINCIPAL']
    def has_permission(self, request, view):
        return request.user.is_authenticated and getattr(request.user.role, 'name', None) in self.ALLOWED


class CanViewResults(permissions.BasePermission):
    ALLOWED = ['REGISTRAR', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'HOD', 'TRAINER']
    def has_permission(self, request, view):
        return request.user.is_authenticated and getattr(request.user.role, 'name', None) in self.ALLOWED


def _role(user):
    return getattr(user.role, 'name', None)

def _ip(request):
    xff = request.META.get('HTTP_X_FORWARDED_FOR')
    return xff.split(',')[0].strip() if xff else request.META.get('REMOTE_ADDR')


# ── Core completion engine ────────────────────────────────────

def _recompute_completion(student, programme, latest_series=None):
    """
    Called after any result is saved or updated.
    Looks at ALL results for this student across ALL series,
    takes the BEST grade per unit, then checks if all core units are passed.

    Returns the updated ProgrammeCompletion object.
    """
    core_units = CDACCUnit.objects.filter(programme=programme, is_core=True, is_active=True)
    total_core = core_units.count()

    if total_core == 0:
        return None

    # Best grade per unit across all series
    all_results = StudentResult.objects.filter(
        student=student,
        unit__programme=programme,
        unit__is_core=True,
    ).select_related('unit', 'series')

    best_per_unit = {}
    for r in all_results:
        uid = r.unit_id
        if uid not in best_per_unit or GRADE_ORDER.get(r.grade, 0) > GRADE_ORDER.get(best_per_unit[uid].grade, 0):
            best_per_unit[uid] = r

    passed  = sum(1 for r in best_per_unit.values() if r.is_passing)
    failed  = sum(1 for r in best_per_unit.values() if not r.is_passing)
    pending = total_core - len(best_per_unit)

    if passed == total_core:
        comp_status = 'COMPLETE'
    elif failed > 0:
        comp_status = 'FAILED'
    else:
        comp_status = 'IN_PROGRESS'

    completion, _ = ProgrammeCompletion.objects.get_or_create(
        student=student, programme=programme
    )
    completion.total_core_units = total_core
    completion.units_passed     = passed
    completion.units_failed     = failed
    completion.units_pending    = pending
    completion.status           = comp_status
    if comp_status == 'COMPLETE' and not completion.completion_date:
        completion.completion_date     = timezone.now().date()
        completion.completed_in_series = latest_series
    completion.save()
    return completion


# ── CDACC Units ───────────────────────────────────────────────

class CDACCUnitListCreateView(generics.ListCreateAPIView):
    """GET/POST /api/assessment/units/"""
    serializer_class   = CDACCUnitSerializer
    permission_classes = [CanViewResults]

    def get_queryset(self):
        qs = CDACCUnit.objects.select_related('programme')
        if _role(self.request.user) == 'TRAINER':
            from employment.teaching_access import trainer_assignments
            qs = qs.filter(pk__in=trainer_assignments(self.request.user).values('unit_id'))
        prog = self.request.query_params.get('programme')
        if prog:
            qs = qs.filter(programme_id=prog)
        active = self.request.query_params.get('active')
        if active:
            qs = qs.filter(is_active=True)
        return qs

    def perform_create(self, serializer):
        if _role(self.request.user) not in CanManageResults.ALLOWED:
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Only Registrar or Principal can create CDACC units.")
        serializer.save()


class CDACCUnitDetailView(generics.RetrieveUpdateAPIView):
    """GET/PUT /api/assessment/units/<id>/"""
    serializer_class   = CDACCUnitSerializer
    permission_classes = [CanViewResults]
    queryset           = CDACCUnit.objects.select_related('programme')


# ── Exam Series ───────────────────────────────────────────────

class ExamSeriesListCreateView(generics.ListCreateAPIView):
    """GET/POST /api/assessment/series/"""
    serializer_class   = CDACCExamSeriesSerializer
    permission_classes = [CanViewResults]

    def get_queryset(self):
        qs = CDACCExamSeries.objects.all()
        if _role(self.request.user) == 'TRAINER':
            from employment.teaching_access import trainer_assignments
            unit_ids = trainer_assignments(self.request.user).values('unit_id')
            qs = qs.filter(student_results__unit_id__in=unit_ids).distinct()
        return qs


class ExamSeriesDetailView(generics.RetrieveUpdateAPIView):
    """GET/PUT /api/assessment/series/<id>/"""
    serializer_class   = CDACCExamSeriesSerializer
    permission_classes = [CanViewResults]
    queryset           = CDACCExamSeries.objects.all()


# ── Results Entry ─────────────────────────────────────────────

class ResultListView(generics.ListAPIView):
    """
    GET /api/assessment/results/
    All results — Registrar / HOD / Principal.
    Filter by series, student, unit, programme.
    """
    serializer_class   = StudentResultSerializer
    permission_classes = [CanViewResults]

    def get_queryset(self):
        qs = StudentResult.objects.select_related(
            'student__user', 'unit__programme', 'series', 'entered_by', 'updated_by'
        )
        if _role(self.request.user) == 'HOD':
            from programmes.hod_views import hod_department
            qs = qs.filter(student__programme__department__staff_department=hod_department(self.request.user))
        elif _role(self.request.user) == 'TRAINER':
            from employment.teaching_access import trainer_assignments
            qs = qs.filter(unit_id__in=trainer_assignments(self.request.user).values('unit_id'))
        series = self.request.query_params.get('series')
        if series:
            qs = qs.filter(series_id=series)
        student = self.request.query_params.get('student')
        if student:
            qs = qs.filter(student_id=student)
        programme = self.request.query_params.get('programme')
        if programme:
            qs = qs.filter(unit__programme_id=programme)
        grade = self.request.query_params.get('grade')
        if grade:
            qs = qs.filter(grade=grade.upper())
        return qs.order_by('-series__year', 'student__admission_number')


class EnterResultView(APIView):
    """
    POST /api/assessment/results/enter/

    Registrar enters a single result.
    If the result already exists for this student+unit+series, it's updated
    and an audit log entry is written.

    Body: { "student": 1, "unit": 2, "series": 3, "grade": "P", "score": 68.5, "notes": "" }
    """
    permission_classes = [CanManageResults]

    def post(self, request):
        student_id = request.data.get('student')
        unit_id    = request.data.get('unit')
        series_id  = request.data.get('series')
        grade      = request.data.get('grade', '').upper()
        score      = request.data.get('score')
        notes      = request.data.get('notes', '')
        reason     = request.data.get('reason', '')  # Required if updating an existing result

        if not all([student_id, unit_id, series_id, grade]):
            return Response({'error': 'student, unit, series and grade are all required.'}, status=400)

        from students.models import StudentProfile
        student = get_object_or_404(StudentProfile, pk=student_id)
        unit    = get_object_or_404(CDACCUnit, pk=unit_id)
        series  = get_object_or_404(CDACCExamSeries, pk=series_id)

        with transaction.atomic():
            existing = StudentResult.objects.filter(
                student=student, unit=unit, series=series
            ).first()

            if existing:
                # Update — write audit log
                previous_grade = existing.grade
                ResultAuditLog.objects.create(
                    result         = existing,
                    action         = 'UPDATE',
                    previous_grade = previous_grade,
                    new_grade      = grade,
                    changed_by     = request.user,
                    reason         = reason,
                    ip_address     = _ip(request),
                )
                existing.grade      = grade
                existing.score      = score
                existing.notes      = notes
                existing.updated_by = request.user
                existing.save()
                result  = existing
                action  = 'updated'
            else:
                # New result
                result = StudentResult.objects.create(
                    student    = student,
                    unit       = unit,
                    series     = series,
                    grade      = grade,
                    score      = score,
                    notes      = notes,
                    entered_by = request.user,
                )
                ResultAuditLog.objects.create(
                    result     = result,
                    action     = 'CREATE',
                    new_grade  = grade,
                    changed_by = request.user,
                    ip_address = _ip(request),
                )
                action = 'created'

            # Recompute completion for this student
            completion = _recompute_completion(student, unit.programme, series)

            # Recompute module progress for job recommendations
            from employment.views import _recompute_module_progress
            newly_completed_modules = _recompute_module_progress(student)

        return Response({
            'message':    f'Result {action} successfully.',
            'result_id':  result.id,
            'grade':      grade,
            'is_passing': result.is_passing,
            'completion': {
                'status':     completion.status if completion else None,
                'percentage': completion.completion_percentage if completion else None,
                'passed':     completion.units_passed if completion else None,
                'total':      completion.total_core_units if completion else None,
            },
        }, status=status.HTTP_201_CREATED if action == 'created' else status.HTTP_200_OK)


class BulkEnterResultsView(APIView):
    """
    POST /api/assessment/results/bulk/

    Enter an entire exam series result sheet at once.
    Body: {
      "series": 1,
      "results": [
        {"student": 1, "unit": 2, "grade": "P"},
        {"student": 1, "unit": 3, "grade": "D"},
        {"student": 2, "unit": 2, "grade": "F"},
        ...
      ]
    }

    Returns a summary: how many created, updated, failed.
    """
    permission_classes = [CanManageResults]

    def post(self, request):
        serializer = BulkResultSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=400)

        series  = serializer.validated_data['series']
        rows    = serializer.validated_data['results']
        created = 0
        updated = 0
        errors  = []

        # Collect all affected students for batch completion recompute
        affected_students = set()

        with transaction.atomic():
            for i, row in enumerate(rows):
                try:
                    from students.models import StudentProfile
                    student = StudentProfile.objects.get(pk=row['student'])
                    unit    = CDACCUnit.objects.get(pk=row['unit'])
                    grade   = row['grade'].upper()
                    score   = row.get('score')

                    existing = StudentResult.objects.filter(
                        student=student, unit=unit, series=series
                    ).first()

                    if existing:
                        if existing.grade != grade:
                            ResultAuditLog.objects.create(
                                result=existing, action='UPDATE',
                                previous_grade=existing.grade, new_grade=grade,
                                changed_by=request.user, ip_address=_ip(request),
                                reason='Bulk entry update',
                            )
                        existing.grade = grade
                        existing.score = score
                        existing.updated_by = request.user
                        existing.save()
                        updated += 1
                    else:
                        result = StudentResult.objects.create(
                            student=student, unit=unit, series=series,
                            grade=grade, score=score, entered_by=request.user,
                        )
                        ResultAuditLog.objects.create(
                            result=result, action='CREATE',
                            new_grade=grade, changed_by=request.user,
                            ip_address=_ip(request),
                        )
                        created += 1

                    affected_students.add((student.id, unit.programme_id))

                except Exception as e:
                    errors.append(f"Row {i+1}: {str(e)}")

            # Recompute completion for all affected students
            completions_updated = 0
            newly_completed     = []
            from students.models import StudentProfile
            from programmes.models import Programme
            for student_id, programme_id in affected_students:
                try:
                    student    = StudentProfile.objects.get(pk=student_id)
                    programme  = Programme.objects.get(pk=programme_id)
                    completion = _recompute_completion(student, programme, series)
                    completions_updated += 1
                    if completion and completion.status == 'COMPLETE':
                        newly_completed.append(student.admission_number)
                except Exception:
                    pass

        return Response({
            'message':            f'Bulk entry complete.',
            'created':            created,
            'updated':            updated,
            'errors':             errors,
            'completions_updated':completions_updated,
            'newly_completed':    newly_completed,
        })


class ResultDetailView(generics.RetrieveUpdateAPIView):
    """GET/PUT /api/assessment/results/<id>/"""
    serializer_class   = StudentResultSerializer
    permission_classes = [CanManageResults]
    queryset           = StudentResult.objects.select_related('student__user', 'unit', 'series')

    def perform_update(self, serializer):
        instance       = self.get_object()
        previous_grade = instance.grade
        new_grade      = serializer.validated_data.get('grade', instance.grade)
        updated        = serializer.save(updated_by=self.request.user)
        if previous_grade != new_grade:
            ResultAuditLog.objects.create(
                result         = updated,
                action         = 'UPDATE',
                previous_grade = previous_grade,
                new_grade      = new_grade,
                changed_by     = self.request.user,
                ip_address     = _ip(self.request),
                reason         = self.request.data.get('reason', ''),
            )
        _recompute_completion(updated.student, updated.unit.programme, updated.series)


class ResultAuditView(generics.ListAPIView):
    """GET /api/assessment/results/<id>/audit/ — full change history for one result."""
    serializer_class   = ResultAuditLogSerializer
    permission_classes = [CanManageResults]

    def get_queryset(self):
        return ResultAuditLog.objects.filter(
            result_id=self.kwargs['pk']
        ).select_related('changed_by').order_by('-changed_at')


# ── Student Result Views ──────────────────────────────────────

class MyResultsView(APIView):
    """
    GET /api/assessment/my-results/

    Student views their own CDACC results.
    Returns: full result history grouped by unit, completion status, certificate.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        try:
            from students.models import StudentProfile
            student = StudentProfile.objects.get(user=request.user)
        except Exception:
            return Response({'error': 'Student profile not found.'}, status=404)

        # Get enrolled programme
        enrollment = student.enrollments.filter(status='ENROLLED').select_related('programme').first()
        if not enrollment:
            return Response({'error': 'No active programme enrolment found.'}, status=404)

        programme = enrollment.programme

        # All results for this student
        all_results = StudentResult.objects.filter(
            student=student, unit__programme=programme
        ).select_related('unit', 'series').order_by('unit__sequence_number', '-series__year')

        # Group by unit — show all attempts, highlight best
        units     = CDACCUnit.objects.filter(programme=programme, is_active=True).order_by('sequence_number')
        by_unit   = []
        for unit in units:
            unit_results = [r for r in all_results if r.unit_id == unit.id]
            best = None
            if unit_results:
                best = max(unit_results, key=lambda r: GRADE_ORDER.get(r.grade, 0))
            by_unit.append({
                'unit_id':       unit.id,
                'unit_code':     unit.unit_code,
                'unit_name':     unit.unit_name,
                'unit_level':    unit.unit_level,
                'is_core':       unit.is_core,
                'credits':       unit.credits,
                'best_grade':    best.grade if best else None,
                'best_grade_display': best.get_grade_display() if best else 'Not Yet Examined',
                'is_passing':    best.is_passing if best else False,
                'attempts':      [
                    {
                        'series': r.series.name,
                        'grade':  r.grade,
                        'grade_display': r.get_grade_display(),
                        'score':  float(r.score) if r.score else None,
                    }
                    for r in unit_results
                ],
            })

        # Completion
        try:
            completion = ProgrammeCompletion.objects.get(student=student, programme=programme)
            completion_data = ProgrammeCompletionSerializer(completion).data
        except ProgrammeCompletion.DoesNotExist:
            completion_data = None

        # Certificate
        try:
            cert = Certificate.objects.get(student=student)
            cert_data = CertificateSerializer(cert).data
        except Certificate.DoesNotExist:
            cert_data = None

        return Response({
            'student_name':    student.user.get_full_name(),
            'admission_number':student.admission_number,
            'programme_name':  programme.name,
            'programme_code':  programme.code,
            'completion':      completion_data,
            'results_by_unit': by_unit,
            'certificate':     cert_data,
        })


class StudentResultsStaffView(APIView):
    """
    GET /api/assessment/students/<student_id>/results/
    Staff view of a specific student's full result history.
    """
    permission_classes = [CanViewResults]

    def get(self, request, student_id):
        from students.models import StudentProfile
        students = StudentProfile.objects.select_related('programme')
        if _role(request.user) == 'HOD':
            from programmes.hod_views import hod_department
            students = students.filter(programme__department__staff_department=hod_department(request.user))
        student = get_object_or_404(students, pk=student_id)
        programme = student.programme
        all_results = StudentResult.objects.filter(
            student=student, unit__programme=programme
        ).select_related('unit', 'series').order_by('unit__sequence_number', '-series__year')

        units  = CDACCUnit.objects.filter(programme=programme, is_active=True).order_by('sequence_number')
        by_unit = []
        for unit in units:
            unit_results = [r for r in all_results if r.unit_id == unit.id]
            best = None
            if unit_results:
                best = max(unit_results, key=lambda r: GRADE_ORDER.get(r.grade, 0))
            by_unit.append({
                'unit_id':    unit.id,
                'unit_code':  unit.unit_code,
                'unit_name':  unit.unit_name,
                'is_core':    unit.is_core,
                'best_grade': best.grade if best else None,
                'best_grade_display': best.get_grade_display() if best else 'Not Yet Examined',
                'is_passing': best.is_passing if best else False,
                'attempts':   [
                    {'series': r.series.name, 'grade': r.grade, 'score': float(r.score) if r.score else None}
                    for r in unit_results
                ],
            })

        try:
            completion = ProgrammeCompletion.objects.get(student=student, programme=programme)
            completion_data = ProgrammeCompletionSerializer(completion).data
        except ProgrammeCompletion.DoesNotExist:
            completion_data = None

        return Response({
            'student_name':    student.user.get_full_name(),
            'admission_number':student.admission_number,
            'programme_name':  programme.name,
            'completion':      completion_data,
            'results_by_unit': by_unit,
        })


# ── Programme Completion ──────────────────────────────────────

class CompletionListView(generics.ListAPIView):
    """GET /api/assessment/completions/ — all completion records."""
    serializer_class   = ProgrammeCompletionSerializer
    permission_classes = [CanViewResults]

    def get_queryset(self):
        qs = ProgrammeCompletion.objects.select_related('student__user', 'programme', 'completed_in_series')
        if _role(self.request.user) == 'HOD':
            from programmes.hod_views import hod_department
            qs = qs.filter(programme__department__staff_department=hod_department(self.request.user))
        elif _role(self.request.user) == 'TRAINER':
            from employment.teaching_access import trainer_assignments
            programme_ids = trainer_assignments(self.request.user).values('unit__programme_id')
            qs = qs.filter(programme_id__in=programme_ids)
        status_f = self.request.query_params.get('status')
        if status_f:
            qs = qs.filter(status=status_f.upper())
        programme = self.request.query_params.get('programme')
        if programme:
            qs = qs.filter(programme_id=programme)
        return qs.order_by('-computed_at')


class MyCompletionView(APIView):
    """GET /api/assessment/my-completion/ — student's own completion status."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        try:
            from students.models import StudentProfile
            student    = StudentProfile.objects.get(user=request.user)
            enrollment = student.enrollments.filter(status='ENROLLED').first()
            completion = ProgrammeCompletion.objects.get(student=student, programme=enrollment.programme)
            return Response(ProgrammeCompletionSerializer(completion).data)
        except Exception:
            return Response({'status': 'IN_PROGRESS', 'completion_percentage': 0, 'message': 'No results entered yet.'})


# ── Certificates ──────────────────────────────────────────────

class IssueCertificateView(APIView):
    """
    POST /api/assessment/certificates/issue/

    Registrar / Principal issues a certificate for a completed student.
    Only works if ProgrammeCompletion.status == 'COMPLETE'.

    Body: { "student_id": 1, "student_id_number": "12345678" }
    (student_id_number = national ID — Registrar must enter this)
    """
    permission_classes = [CanManageResults]

    def post(self, request):
        student_id        = request.data.get('student_id')
        national_id       = request.data.get('student_id_number', '')

        if not student_id:
            return Response({'error': 'student_id is required.'}, status=400)

        from students.models import StudentProfile
        student    = get_object_or_404(StudentProfile, pk=student_id)
        enrollment = student.enrollments.filter(status='ENROLLED').select_related('programme').first()

        if not enrollment:
            return Response({'error': 'Student has no active programme enrolment.'}, status=400)

        programme = enrollment.programme

        try:
            completion = ProgrammeCompletion.objects.get(student=student, programme=programme)
        except ProgrammeCompletion.DoesNotExist:
            return Response({'error': 'No completion record found for this student.'}, status=400)

        if completion.status != 'COMPLETE':
            return Response({
                'error': f'Student has not completed all units. '
                         f'Status: {completion.status}. '
                         f'Passed: {completion.units_passed}/{completion.total_core_units}.'
            }, status=400)

        # Check if certificate already issued
        if Certificate.objects.filter(student=student).exists():
            cert = Certificate.objects.get(student=student)
            return Response({
                'error':              f'Certificate already issued.',
                'certificate_number': cert.certificate_number,
            }, status=400)

        with transaction.atomic():
            # Build results snapshot
            all_results = StudentResult.objects.filter(
                student=student, unit__programme=programme
            ).select_related('unit', 'series').order_by('unit__sequence_number')

            # Best grade per unit
            best_per_unit = {}
            for r in all_results:
                uid = r.unit_id
                if uid not in best_per_unit or GRADE_ORDER.get(r.grade, 0) > GRADE_ORDER.get(best_per_unit[uid].grade, 0):
                    best_per_unit[uid] = r

            snapshot = [
                {
                    'unit_code':  r.unit.unit_code,
                    'unit_name':  r.unit.unit_name,
                    'unit_level': r.unit.unit_level,
                    'grade':      r.grade,
                    'grade_display': r.get_grade_display(),
                    'series':     r.series.name,
                    'credits':    r.unit.credits,
                }
                for r in sorted(best_per_unit.values(), key=lambda x: x.unit.sequence_number)
            ]

            year = timezone.now().year
            cert = Certificate.objects.create(
                certificate_number = Certificate.generate_certificate_number(year, student.id),
                student            = student,
                completion         = completion,
                programme          = programme,
                student_name       = student.user.get_full_name(),
                student_id_number  = national_id or student.user.national_id or '',
                programme_name     = programme.name,
                cdacc_level        = programme.level if hasattr(programme, 'level') else 'CDACC Level',
                completion_date    = completion.completion_date or timezone.now().date(),
                issued_date        = timezone.now().date(),
                results_snapshot   = snapshot,
                status             = 'ISSUED',
                issued_by          = request.user,
            )

        return Response({
            'message':            'Certificate issued successfully.',
            'certificate_number': cert.certificate_number,
            'student_name':       cert.student_name,
            'programme':          cert.programme_name,
        }, status=status.HTTP_201_CREATED)


class CertificateListView(generics.ListAPIView):
    """GET /api/assessment/certificates/ — all issued certificates."""
    serializer_class   = CertificateSerializer
    permission_classes = [CanViewResults]
    queryset           = Certificate.objects.select_related('student__user', 'programme', 'issued_by')


class MyCertificateView(APIView):
    """GET /api/assessment/my-certificate/ — student's own certificate."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        try:
            from students.models import StudentProfile
            student = StudentProfile.objects.get(user=request.user)
            cert    = Certificate.objects.get(student=student, status='ISSUED')
            return Response(CertificateSerializer(cert).data)
        except Certificate.DoesNotExist:
            return Response({'message': 'No certificate issued yet.'}, status=404)
        except Exception:
            return Response({'error': 'Student profile not found.'}, status=404)


# ── Analytics (for Module 7 AI Dashboard + HOD/Principal) ────

class CohortPassRateView(APIView):
    """
    GET /api/assessment/analytics/pass-rates/?programme=1&series=2

    Pass rate per unit for a given programme and series.
    Used by HOD, Principal, and Module 7 AI Dashboard.
    """
    permission_classes = [CanViewResults]

    def get(self, request):
        programme_id = request.query_params.get('programme')
        series_id    = request.query_params.get('series')

        if not programme_id:
            return Response({'error': 'programme parameter required.'}, status=400)

        units   = CDACCUnit.objects.filter(programme_id=programme_id, is_active=True)
        results = StudentResult.objects.filter(unit__programme_id=programme_id)
        if _role(request.user) == 'TRAINER':
            from employment.teaching_access import trainer_assignments
            assignments = trainer_assignments(request.user).filter(unit__programme_id=programme_id)
            unit_ids = assignments.values('unit_id')
            units = units.filter(pk__in=unit_ids)
            results = results.filter(unit_id__in=unit_ids)
        if series_id:
            results = results.filter(series_id=series_id)

        data = []
        for unit in units:
            unit_results = [r for r in results if r.unit_id == unit.id]
            total        = len(unit_results)
            passed       = sum(1 for r in unit_results if r.is_passing)
            failed       = sum(1 for r in unit_results if not r.is_passing and r.grade not in ('ABS', 'W', 'X'))
            absent       = sum(1 for r in unit_results if r.grade == 'ABS')
            pass_rate    = round(passed / total * 100, 1) if total > 0 else None

            data.append({
                'unit_id':   unit.id,
                'unit_code': unit.unit_code,
                'unit_name': unit.unit_name,
                'is_core':   unit.is_core,
                'total':     total,
                'passed':    passed,
                'failed':    failed,
                'absent':    absent,
                'pass_rate': pass_rate,
                'flag':      pass_rate is not None and pass_rate < 50,  # AI flag: below 50% is a problem
            })

        # Sort by pass_rate ascending so worst units appear first
        data.sort(key=lambda x: (x['pass_rate'] or 100))

        return Response({
            'programme_id': int(programme_id),
            'series_id':    int(series_id) if series_id else None,
            'units':        data,
            'summary': {
                'total_units':     len(data),
                'flagged_units':   sum(1 for d in data if d['flag']),
                'avg_pass_rate':   round(
                    sum(d['pass_rate'] for d in data if d['pass_rate'] is not None) /
                    max(1, sum(1 for d in data if d['pass_rate'] is not None)), 1
                ),
            },
        })


class CompletionSummaryView(APIView):
    """
    GET /api/assessment/analytics/completion/?programme=1

    How many students have completed, are in progress, have failed units.
    """
    permission_classes = [CanViewResults]

    def get(self, request):
        qs = ProgrammeCompletion.objects.all()
        programme = request.query_params.get('programme')
        if programme:
            qs = qs.filter(programme_id=programme)
        if _role(request.user) == 'HOD':
            from programmes.hod_views import hod_department
            qs = qs.filter(programme__department__staff_department=hod_department(request.user))
        elif _role(request.user) == 'TRAINER':
            from employment.teaching_access import trainer_assignments
            programme_ids = trainer_assignments(request.user).values('unit__programme_id')
            qs = qs.filter(programme_id__in=programme_ids)

        total       = qs.count()
        complete    = qs.filter(status='COMPLETE').count()
        in_progress = qs.filter(status='IN_PROGRESS').count()
        failed      = qs.filter(status='FAILED').count()
        certs       = Certificate.objects.filter(status='ISSUED').count()

        # Near completion — passed 80%+ of units
        near = [c for c in qs.filter(status='IN_PROGRESS') if c.completion_percentage >= 80]

        return Response({
            'total':           total,
            'complete':        complete,
            'in_progress':     in_progress,
            'has_failed_units':failed,
            'certs_issued':    certs,
            'near_completion': len(near),
            'completion_rate': round(complete / total * 100, 1) if total > 0 else 0,
        })