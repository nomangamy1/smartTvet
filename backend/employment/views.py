"""
employment/views.py — SmartTVET Module 8 v2
=============================================
Module-completion-based AI job recommendations via live web search.

Key logic:
  1. Student passes all units in Module 1
     → StudentModuleProgress.is_complete = True
     → GET /api/employment/my-recommendations/ triggers AI search
     → Claude uses web_search to find 3+ real Kenyan jobs matching Module 1 skills
     → Results stored in ModuleJobRecommendation (cached 7 days)

  2. Student completes Module 2
     → Additional search for Module 2 skill set (broader, better jobs)
     → Both Module 1 and Module 2 recommendations shown

  3. Student can save/apply for any job
     → JobApplication created with snapshot of job details

  4. Staff can add ProgrammeModules and link CDACCUnits to them
     → POST /api/employment/modules/
"""

from rest_framework.views import APIView
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser
from django.utils import timezone
import requests
import json

from .models import (
    ProgrammeModule, StudentModuleProgress,
    ModuleJobRecommendation, JobApplication, EmploymentOutcome,
    StudentSelfReportedResult, StudentModuleDeclaration,
)


def _role(user):
    return getattr(user.role, 'name', None)


def _get_student(user):
    from students.models import StudentProfile
    try:
        return StudentProfile.objects.get(user=user)
    except Exception:
        return None


class CanManageModules(permissions.BasePermission):
    ALLOWED = ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'HOD', 'TRAINER', 'REGISTRAR']
    def has_permission(self, request, view):
        return request.user.is_authenticated and _role(request.user) in self.ALLOWED


class DeclareModuleUnitsView(APIView):
    """POST /api/employment/modules/declare/ — Student declares units at module start"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        student = _get_student(request)
        if not student:
            return Response({'error': 'Student profile not found.'}, status=404)

        module_id = request.data.get('module_id')
        unit_ids = request.data.get('unit_ids', [])
        if not module_id or not unit_ids:
            return Response({'error': 'module_id and unit_ids required.'}, status=400)

        try:
            module = ProgrammeModule.objects.get(pk=module_id)
        except ProgrammeModule.DoesNotExist:
            return Response({'error': 'Module not found.'}, status=404)

        # Check if module matches student's intake
        if student.intake_year != module.intake_year or student.intake_month != module.intake_month:
            return Response({'error': 'This module is not for your intake class.'}, status=400)

        # Check if units are part of the module
        module_unit_ids = set(module.units.values_list('id', flat=True))
        if not set(unit_ids).issubset(module_unit_ids):
            return Response({'error': 'Some units are not part of this module.'}, status=400)

        # Check if declaration already exists
        declaration, created = StudentModuleDeclaration.objects.get_or_create(
            student=student, module=module
        )
        declaration.declared_units.set(unit_ids)
        declaration.save()

        return Response({
            'message': 'Units declared successfully.',
            'declared_units': len(unit_ids),
        })


class SubmitModuleResultsView(APIView):
    """POST /api/employment/modules/submit-results/ — Student submits CDACC transcript"""
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        student = _get_student(request)
        if not student:
            return Response({'error': 'Student profile not found.'}, status=404)

        module_id = request.data.get('module_id')
        transcript_file = request.FILES.get('transcript')
        if not module_id or not transcript_file:
            return Response({'error': 'module_id and transcript file required.'}, status=400)

        try:
            module = ProgrammeModule.objects.get(pk=module_id)
        except ProgrammeModule.DoesNotExist:
            return Response({'error': 'Module not found.'}, status=404)

        # Check if module matches student's intake
        if student.intake_year != module.intake_year or student.intake_month != module.intake_month:
            return Response({'error': 'This module is not for your intake class.'}, status=400)

        result, created = StudentSelfReportedResult.objects.update_or_create(
            student=student, module=module,
            defaults={
                'transcript_scan': transcript_file,
                'status': 'PENDING',
            }
        )

        return Response({
            'message': f'Transcript submitted for verification.',
            'result_id': result.id,
        })


class VerifyModuleResultsView(APIView):
    """POST /api/employment/modules/verify-results/ — HOD/Trainer verifies transcript"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if _role(request.user) not in ('HOD', 'TRAINER', 'DEPARTMENT_ADMIN', 'PRINCIPAL'):
            return Response({'error': 'Permission denied.'}, status=403)

        result_id = request.data.get('result_id')
        action = request.data.get('action')  # 'verify' or 'reject'
        notes = request.data.get('notes', '')

        try:
            result = StudentSelfReportedResult.objects.get(pk=result_id)
        except StudentSelfReportedResult.DoesNotExist:
            return Response({'error': 'Transcript not found.'}, status=404)

        if action == 'verify':
            result.status = 'VERIFIED'
            result.reviewed_by = request.user
            result.reviewed_at = timezone.now()
            result.review_notes = notes
            result.save()
            message = 'Transcript verified.'
        elif action == 'reject':
            result.status = 'REJECTED'
            result.reviewed_by = request.user
            result.reviewed_at = timezone.now()
            result.review_notes = notes
            result.save()
            message = 'Transcript rejected.'
        else:
            return Response({'error': 'Invalid action.'}, status=400)

        return Response({'message': message})


# ── Module progress engine ────────────────────────────────────

def _recompute_module_progress(student):
    """
    Called after any CDACC result is entered for this student.
    For each ProgrammeModule in their programme:
      - Count total units in module
      - Count how many the student has passed
      - If all passed → mark complete, queue job search
    Returns list of newly completed modules.
    """
    try:
        enrollment = student.enrollments.filter(
            status='ENROLLED'
        ).select_related('programme').first()
        if not enrollment:
            return []
        programme = enrollment.programme
    except Exception:
        return []

    modules = ProgrammeModule.objects.filter(
        programme=programme, is_active=True
    ).prefetch_related('units')

    newly_completed = []

    for module in modules:
        module_units = list(module.units.all())
        total = len(module_units)
        if total == 0:
            continue

        # Count passed units for this student in this module
        passed = 0
        for unit in module_units:
            # Check verified self-reported results
            verified_result = StudentSelfReportedResult.objects.filter(
                student=student, module=module, unit=unit, status='VERIFIED', grade__in=['D', 'C', 'P']
            ).exists()
            if verified_result:
                passed += 1

        progress, created = StudentModuleProgress.objects.get_or_create(
            student=student, module=module
        )
        was_complete = progress.is_complete

        progress.total_units  = total
        progress.units_passed = passed
        progress.is_complete  = (passed == total)

        if progress.is_complete and not was_complete:
            progress.completed_at = timezone.now()
            newly_completed.append(module)

        progress.save()

    return newly_completed


# ── AI web search job finder ──────────────────────────────────

def _fetch_jobs_for_module(student, module):
    """
    Calls Claude API with web_search tool to find real current Kenyan jobs
    matching the skills of a completed module.

    Returns list of job dicts (min 3).
    """
    # Build skill description from units in the module
    unit_names = list(module.units.values_list('unit_name', flat=True))
    skills_text = module.skills_summary if module.skills_summary else ', '.join(unit_names[:6])
    programme_name = module.programme.name

    search_query = f"{skills_text} jobs Kenya {timezone.now().year}"

    prompt = f"""You are a job placement assistant for RVTTI, a Kenyan TVET college in Eldoret.

A student has just completed Module {module.module_number} ({module.module_name}) of their {programme_name} programme.

The units they passed in this module are:
{chr(10).join(f'- {u}' for u in unit_names)}

Their skills from these units: {skills_text}

Search the web for REAL, CURRENT job opportunities in Kenya that match these specific skills.
Search for terms like "{skills_text} jobs Kenya" and "{skills_text} vacancies Kenya 2025".

Find at least 3 jobs. Include a mix of:
- Entry-level full-time positions
- Internship/attachment opportunities  
- Government/parastatal jobs if available

Return ONLY a valid JSON array. No markdown. No explanation. No code fences. Just the raw JSON array.

Each job must have exactly these fields:
[
  {{
    "title": "exact job title",
    "organisation": "organisation name",
    "location": "city/region, Kenya",
    "job_type": "Full-Time OR Internship OR Contract OR Part-Time",
    "sector": "Government OR Private OR Parastatal OR NGO",
    "description": "2-3 sentence description of what the job involves",
    "why_match": "specific reason why this matches the student's units e.g. 'Your DC Circuits and Wiring units directly prepare you for this role'",
    "how_to_apply": "exact application method - email, website, or walk-in",
    "salary": "salary range in KES or 'Competitive' or 'Stipend provided'",
    "source_url": "URL where this job was found or company careers page"
  }}
]"""

    try:
        response = requests.post(
            'https://api.anthropic.com/v1/messages',
            headers={'Content-Type': 'application/json'},
            json={
                'model': 'claude-sonnet-4-20250514',
                'max_tokens': 2000,
                'tools': [
                    {
                        'type': 'web_search_20250305',
                        'name': 'web_search',
                    }
                ],
                'messages': [{'role': 'user', 'content': prompt}],
            },
            timeout=30,
        )
        data = response.json()

        # Extract text from response (may contain tool_use + text blocks)
        text = ''
        for block in data.get('content', []):
            if block.get('type') == 'text':
                text = block.get('text', '')
                break

        # Clean and parse JSON
        text = text.strip()
        # Remove any markdown code fences if present
        if text.startswith('```'):
            text = text.split('```')[1]
            if text.startswith('json'):
                text = text[4:]
        text = text.strip()

        jobs = json.loads(text)
        if isinstance(jobs, list) and len(jobs) >= 1:
            return jobs, search_query

    except Exception as e:
        pass

    # Fallback — return empty so frontend shows "try again" state
    return [], search_query


# ── Student recommendations ───────────────────────────────────

class MyRecommendationsView(APIView):
    """
    GET /api/employment/my-recommendations/

    Returns job recommendations for every module the student has completed.
    If a module is complete but has no cached recommendations (or cache is stale),
    triggers AI web search and stores results.

    Response:
    {
      "modules_completed": 2,
      "modules_total": 6,
      "recommendations": [
        {
          "module_number": 1,
          "module_name": "Electrical Safety & Basic Circuits",
          "completed_at": "2025-01-15",
          "jobs": [ {...}, {...}, {...} ],
          "generated_at": "2025-03-10"
        },
        ...
      ]
    }
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        try:
            from students.models import StudentProfile
            student = StudentProfile.objects.get(user=request.user)
        except Exception:
            return Response({'error': 'Student profile not found.'}, status=404)

        # Get all module progress for this student
        progress_qs = StudentModuleProgress.objects.filter(
            student=student
        ).select_related('module__programme').order_by('module__module_number')

        if not progress_qs.exists():
            # Recompute from scratch
            _recompute_module_progress(student)
            progress_qs = StudentModuleProgress.objects.filter(
                student=student
            ).select_related('module__programme').order_by('module__module_number')

        total_modules    = progress_qs.count()
        completed_modules= progress_qs.filter(is_complete=True).count()

        recommendations = []
        for prog in progress_qs:
            if not prog.is_complete:
                # Not complete — show progress but no jobs yet
                recommendations.append({
                    'module_number':  prog.module.module_number,
                    'module_name':    prog.module.module_name,
                    'description':    prog.module.description,
                    'is_complete':    False,
                    'units_passed':   prog.units_passed,
                    'total_units':    prog.total_units,
                    'progress_pct':   prog.progress_pct,
                    'units_remaining':prog.units_remaining,
                    'completed_at':   None,
                    'jobs':           [],
                    'generated_at':   None,
                })
                continue

            # Module complete — get or generate recommendations
            reco = ModuleJobRecommendation.objects.filter(
                student=student, module=prog.module
            ).first()

            force_refresh = request.query_params.get('refresh') == '1'

            if not reco or reco.is_stale or force_refresh:
                # Fetch fresh recommendations from AI web search
                jobs, search_query = _fetch_jobs_for_module(student, prog.module)
                if jobs:
                    if reco:
                        reco.jobs_data     = jobs
                        reco.search_query  = search_query
                        reco.save()
                    else:
                        reco = ModuleJobRecommendation.objects.create(
                            student      = student,
                            module       = prog.module,
                            jobs_data    = jobs,
                            search_query = search_query,
                        )

            recommendations.append({
                'module_number':  prog.module.module_number,
                'module_name':    prog.module.module_name,
                'description':    prog.module.description,
                'is_complete':    True,
                'units_passed':   prog.units_passed,
                'total_units':    prog.total_units,
                'progress_pct':   100,
                'units_remaining':0,
                'completed_at':   prog.completed_at.isoformat() if prog.completed_at else None,
                'jobs':           reco.jobs_data if reco else [],
                'generated_at':   reco.refreshed_at.isoformat() if reco else None,
                'search_query':   reco.search_query if reco else '',
            })

        return Response({
            'modules_completed': completed_modules,
            'modules_total':     total_modules,
            'recommendations':   recommendations,
        })


class RefreshModuleRecommendationsView(APIView):
    """
    POST /api/employment/recommendations/refresh/<module_id>/
    Force-refresh AI job search for a specific completed module.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, module_id):
        try:
            from students.models import StudentProfile
            student = StudentProfile.objects.get(user=request.user)
        except Exception:
            return Response({'error': 'Student profile not found.'}, status=404)

        progress = StudentModuleProgress.objects.filter(
            student=student, module_id=module_id, is_complete=True
        ).first()

        if not progress:
            return Response({'error': 'Module not completed yet or not found.'}, status=400)

        jobs, search_query = _fetch_jobs_for_module(student, progress.module)

        if not jobs:
            return Response({'error': 'Could not fetch jobs. Try again later.'}, status=503)

        reco, _ = ModuleJobRecommendation.objects.update_or_create(
            student=student, module=progress.module,
            defaults={'jobs_data': jobs, 'search_query': search_query},
        )

        return Response({
            'message':       f'Refreshed {len(jobs)} job recommendations for Module {progress.module.module_number}.',
            'jobs':          jobs,
            'generated_at':  reco.refreshed_at.isoformat(),
        })


# ── Module progress endpoint (also called from assessment views) ──

class RecomputeProgressView(APIView):
    """
    POST /api/employment/recompute/
    Called by assessment module whenever a new result is entered.
    Recomputes all module progress for the student.
    Returns any newly completed modules.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        try:
            from students.models import StudentProfile
            # Staff can pass student_id; students compute their own
            if _role(request.user) in ('REGISTRAR', 'PRINCIPAL', 'HOD'):
                student_id = request.data.get('student_id')
                student = StudentProfile.objects.get(pk=student_id)
            else:
                student = StudentProfile.objects.get(user=request.user)
        except Exception:
            return Response({'error': 'Student not found.'}, status=404)

        newly_completed = _recompute_module_progress(student)

        return Response({
            'newly_completed': [
                {
                    'module_number': m.module_number,
                    'module_name':   m.module_name,
                }
                for m in newly_completed
            ],
            'message': f'{len(newly_completed)} module(s) newly completed.' if newly_completed else 'Progress updated.',
        })


# ── Programme module management (staff) ──────────────────────

class ProgrammeModuleListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/employment/modules/          — list all modules
    POST /api/employment/modules/          — create a module (staff)
    """
    permission_classes = [CanManageModules]

    def get_queryset(self):
        from .models import ProgrammeModule
        qs = ProgrammeModule.objects.prefetch_related('units').select_related('programme')
        prog = self.request.query_params.get('programme')
        if prog:
            qs = qs.filter(programme_id=prog)
        return qs.order_by('programme', 'module_number')

    def get_serializer_class(self):
        from .serializers import ProgrammeModuleSerializer
        return ProgrammeModuleSerializer


class ProgrammeModuleDetailView(generics.RetrieveUpdateDestroyAPIView):
    """GET/PUT/DELETE /api/employment/modules/<id>/"""
    permission_classes = [CanManageModules]

    def get_queryset(self):
        return ProgrammeModule.objects.prefetch_related('units').select_related('programme')

    def get_serializer_class(self):
        from .serializers import ProgrammeModuleSerializer
        return ProgrammeModuleSerializer


# ── Student progress overview ─────────────────────────────────

class MyModuleProgressView(APIView):
    """
    GET /api/employment/my-progress/
    Returns module-by-module progress for the student.
    Lightweight — no AI calls, just progress counts.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        try:
            from students.models import StudentProfile
            student = StudentProfile.objects.get(user=request.user)
        except Exception:
            return Response({'error': 'Student not found.'}, status=404)

        progress = StudentModuleProgress.objects.filter(
            student=student
        ).select_related('module').order_by('module__module_number')

        return Response([
            {
                'module_number':  p.module.module_number,
                'module_name':    p.module.module_name,
                'units_passed':   p.units_passed,
                'total_units':    p.total_units,
                'progress_pct':   p.progress_pct,
                'is_complete':    p.is_complete,
                'completed_at':   p.completed_at.isoformat() if p.completed_at else None,
            }
            for p in progress
        ])


# ── Job applications (save / track) ──────────────────────────

class MyApplicationsView(APIView):
    """GET /api/employment/my-applications/"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        try:
            from students.models import StudentProfile
            student = StudentProfile.objects.get(user=request.user)
            apps = JobApplication.objects.filter(student=student).order_by('-applied_at')
            from .serializers import JobApplicationSerializer
            return Response(JobApplicationSerializer(apps, many=True).data)
        except Exception:
            return Response([], status=200)


class SaveJobView(APIView):
    """
    POST /api/employment/save-job/
    Student saves or marks-as-applied a recommended job.
    Body: { "job_title", "organisation", "location", "job_type",
            "source_url", "how_to_apply", "module_id", "status" }
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        try:
            from students.models import StudentProfile
            student = StudentProfile.objects.get(user=request.user)
        except Exception:
            return Response({'error': 'Student not found.'}, status=404)

        app = JobApplication.objects.create(
            student      = student,
            module_id    = request.data.get('module_id'),
            job_title    = request.data.get('job_title', ''),
            organisation = request.data.get('organisation', ''),
            location     = request.data.get('location', ''),
            job_type     = request.data.get('job_type', ''),
            source_url   = request.data.get('source_url', ''),
            how_to_apply = request.data.get('how_to_apply', ''),
            status       = request.data.get('status', 'SAVED'),
        )
        return Response({
            'message': f'Job {"saved" if app.status == "SAVED" else "marked as applied"}.',
            'id':      app.id,
        }, status=201)


class UpdateApplicationView(APIView):
    """POST /api/employment/applications/<id>/update/ — update status"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        try:
            from students.models import StudentProfile
            student = StudentProfile.objects.get(user=request.user)
            app = JobApplication.objects.get(pk=pk, student=student)
            app.status = request.data.get('status', app.status)
            app.notes  = request.data.get('notes', app.notes)
            app.save()
            return Response({'message': 'Updated.'})
        except Exception:
            return Response({'error': 'Not found.'}, status=404)


# ── Staff — all applications + outcomes ──────────────────────

class AllApplicationsView(generics.ListAPIView):
    """GET /api/employment/applications/ — all student applications (staff)"""
    permission_classes = [CanManageModules]

    def get_queryset(self):
        return JobApplication.objects.select_related(
            'student__user', 'module'
        ).order_by('-applied_at')

    def get_serializer_class(self):
        from .serializers import JobApplicationSerializer
        return JobApplicationSerializer


class EmploymentOutcomeListCreateView(generics.ListCreateAPIView):
    """GET/POST /api/employment/outcomes/"""
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = EmploymentOutcome.objects.select_related('student__user', 'recorded_by')
        if _role(self.request.user) == 'STUDENT':
            try:
                from students.models import StudentProfile
                student = StudentProfile.objects.get(user=self.request.user)
                return qs.filter(student=student)
            except Exception:
                return EmploymentOutcome.objects.none()
        return qs.order_by('-start_date')

    def get_serializer_class(self):
        from .serializers import EmploymentOutcomeSerializer
        return EmploymentOutcomeSerializer

    def perform_create(self, serializer):
        serializer.save(recorded_by=self.request.user)