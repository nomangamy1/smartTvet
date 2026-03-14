"""
alumni/views.py — SmartTVET Module 9
======================================
Alumni self-service portal + institution reporting views.

Alumni endpoints (role: ALUMNI or STUDENT with completed programme):
  GET/PUT  /api/alumni/my-profile/          — view + update own profile
  POST     /api/alumni/my-profile/employment/ — add employment update
  POST     /api/alumni/my-profile/education/  — add education update
  POST/GET /api/alumni/my-story/            — submit / view own story

Staff endpoints (PRINCIPAL / DEPUTY / REGISTRAR):
  GET      /api/alumni/                     — all alumni list
  GET      /api/alumni/<id>/                — specific alumni
  GET      /api/alumni/reports/tveta/       — TVETA employment rate report
  GET      /api/alumni/reports/programmes/  — per-programme outcome stats
  GET      /api/alumni/reports/ai-summary/  — Claude AI success story summary
  PUT      /api/alumni/stories/<id>/review/ — approve / reject story
"""

from rest_framework.views import APIView
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.db.models import Count, Q
import requests
import json

from .models import AlumniProfile, EmploymentUpdate, EducationUpdate, AlumniStory
from .serializers import (
    AlumniProfileSerializer, AlumniProfileUpdateSerializer,
    EmploymentUpdateSerializer, EducationUpdateSerializer,
    AlumniStorySerializer,
)


def _role(user):
    return getattr(user.role, 'name', None)


class CanViewAlumni(permissions.BasePermission):
    ALLOWED = ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR', 'HOD']
    def has_permission(self, request, view):
        return request.user.is_authenticated and _role(request.user) in self.ALLOWED


def _get_alumni_for_user(user):
    """Get the AlumniProfile for the logged-in user, or None."""
    try:
        from students.models import StudentProfile
        student = StudentProfile.objects.get(user=user)
        return AlumniProfile.objects.get(student=student)
    except Exception:
        return None


# ── Alumni self-service ───────────────────────────────────────

class MyAlumniProfileView(APIView):
    """
    GET  /api/alumni/my-profile/ — alumni views own profile
    PUT  /api/alumni/my-profile/ — alumni updates own profile
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        alumni = _get_alumni_for_user(request.user)
        if not alumni:
            return Response({'error': 'Alumni profile not found. Complete your programme to activate.'}, status=404)
        return Response(AlumniProfileSerializer(alumni).data)

    def put(self, request):
        alumni = _get_alumni_for_user(request.user)
        if not alumni:
            return Response({'error': 'Alumni profile not found.'}, status=404)

        serializer = AlumniProfileUpdateSerializer(alumni, data=request.data, partial=True)
        if serializer.is_valid():
            updated = serializer.save(last_updated_by_alumni=timezone.now())
            # Also create a historical employment update snapshot
            if any(k in request.data for k in ['employment_status','employer_name','job_title','salary_range']):
                EmploymentUpdate.objects.create(
                    alumni            = updated,
                    employment_status = updated.employment_status,
                    employer_name     = updated.employer_name,
                    job_title         = updated.job_title,
                    sector            = updated.sector,
                    salary_range      = updated.salary_range,
                    work_location     = updated.work_location,
                    start_date        = updated.employment_start,
                )
            return Response(AlumniProfileSerializer(updated).data)
        return Response(serializer.errors, status=400)


class MyEmploymentHistoryView(APIView):
    """GET /api/alumni/my-profile/history/ — full employment history"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        alumni = _get_alumni_for_user(request.user)
        if not alumni:
            return Response([], status=200)
        history = EmploymentUpdate.objects.filter(alumni=alumni).order_by('-recorded_at')
        return Response(EmploymentUpdateSerializer(history, many=True).data)


class MyEducationView(APIView):
    """
    GET  /api/alumni/my-profile/education/ — list education updates
    POST /api/alumni/my-profile/education/ — add new education
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        alumni = _get_alumni_for_user(request.user)
        if not alumni:
            return Response([], status=200)
        edu = EducationUpdate.objects.filter(alumni=alumni).order_by('-start_year')
        return Response(EducationUpdateSerializer(edu, many=True).data)

    def post(self, request):
        alumni = _get_alumni_for_user(request.user)
        if not alumni:
            return Response({'error': 'Alumni profile not found.'}, status=404)
        serializer = EducationUpdateSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(alumni=alumni)
            # Update the main profile fields
            alumni.pursuing_further_education       = True
            alumni.further_education_institution    = request.data.get('institution', alumni.further_education_institution)
            alumni.further_education_course         = request.data.get('course', alumni.further_education_course)
            alumni.further_education_level          = request.data.get('level', alumni.further_education_level)
            alumni.save()
            return Response(serializer.data, status=201)
        return Response(serializer.errors, status=400)


class MyStoryView(APIView):
    """
    GET  /api/alumni/my-story/ — view own story
    POST /api/alumni/my-story/ — submit story
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        alumni = _get_alumni_for_user(request.user)
        if not alumni:
            return Response({'error': 'Alumni profile not found.'}, status=404)
        try:
            story = AlumniStory.objects.get(alumni=alumni)
            return Response(AlumniStorySerializer(story).data)
        except AlumniStory.DoesNotExist:
            return Response({'submitted': False})

    def post(self, request):
        alumni = _get_alumni_for_user(request.user)
        if not alumni:
            return Response({'error': 'Alumni profile not found.'}, status=404)
        if AlumniStory.objects.filter(alumni=alumni).exists():
            return Response({'error': 'You have already submitted a story. Contact the Registrar to update it.'}, status=400)
        serializer = AlumniStorySerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(alumni=alumni)
            return Response({'message': 'Story submitted for review. Thank you!'}, status=201)
        return Response(serializer.errors, status=400)


# ── Staff — all alumni ────────────────────────────────────────

class AlumniListView(generics.ListAPIView):
    """GET /api/alumni/ — full alumni list (staff)"""
    serializer_class   = AlumniProfileSerializer
    permission_classes = [CanViewAlumni]

    def get_queryset(self):
        qs = AlumniProfile.objects.select_related(
            'student__user', 'programme_completed'
        ).filter(is_active=True)

        programme = self.request.query_params.get('programme')
        if programme:
            qs = qs.filter(programme_completed_id=programme)

        year = self.request.query_params.get('year')
        if year:
            qs = qs.filter(graduation_year=year)

        emp_status = self.request.query_params.get('employment_status')
        if emp_status:
            qs = qs.filter(employment_status=emp_status)

        return qs.order_by('-graduation_year', 'student__user__last_name')


class AlumniDetailView(generics.RetrieveAPIView):
    """GET /api/alumni/<id>/ — specific alumni profile (staff)"""
    serializer_class   = AlumniProfileSerializer
    permission_classes = [CanViewAlumni]
    queryset           = AlumniProfile.objects.select_related('student__user', 'programme_completed')


# ── Story management ──────────────────────────────────────────

class AlumniStoriesView(generics.ListAPIView):
    """GET /api/alumni/stories/ — all stories (staff)"""
    serializer_class   = AlumniStorySerializer
    permission_classes = [CanViewAlumni]

    def get_queryset(self):
        qs = AlumniStory.objects.select_related('alumni__student__user', 'alumni__programme_completed')
        status_f = self.request.query_params.get('status')
        if status_f:
            qs = qs.filter(status=status_f)
        return qs.order_by('-submitted_at')


class ReviewStoryView(APIView):
    """
    PUT /api/alumni/stories/<id>/review/
    Principal approves or rejects a story.
    Body: { "action": "approve" | "reject" | "publish" }
    """
    permission_classes = [CanViewAlumni]

    def put(self, request, pk):
        story  = get_object_or_404(AlumniStory, pk=pk)
        action = request.data.get('action')
        if action == 'approve':
            story.status = 'APPROVED'
        elif action == 'publish':
            story.status = 'PUBLISHED'
        elif action == 'reject':
            story.status = 'REJECTED'
        else:
            return Response({'error': 'action must be approve, publish, or reject.'}, status=400)
        story.reviewed_by = request.user
        story.reviewed_at = timezone.now()
        story.save()
        return Response({'message': f'Story {action}d successfully.'})


# ── TVETA Report ──────────────────────────────────────────────

class TVETAReportView(APIView):
    """
    GET /api/alumni/reports/tveta/

    Institution-wide employment rate report.
    Formatted for TVETA accreditation submissions.
    """
    permission_classes = [CanViewAlumni]

    def get(self, request):
        year = request.query_params.get('year')
        qs   = AlumniProfile.objects.filter(is_active=True)
        if year:
            qs = qs.filter(graduation_year=year)

        total           = qs.count()
        profile_filled  = qs.filter(profile_complete=True).count()
        employed        = qs.filter(employment_status__in=['EMPLOYED','PART_TIME','SELF_EMPLOYED','INTERNSHIP']).count()
        self_employed   = qs.filter(employment_status='SELF_EMPLOYED').count()
        further_study   = qs.filter(employment_status='FURTHER_STUDY').count()
        unemployed      = qs.filter(employment_status='UNEMPLOYED').count()
        not_updated     = qs.filter(employment_status='').count()

        employment_rate = round(employed / profile_filled * 100, 1) if profile_filled > 0 else None

        # By graduation year breakdown
        by_year = list(
            qs.values('graduation_year')
            .annotate(count=Count('id'))
            .order_by('-graduation_year')
        )

        # Salary distribution
        salary_dist = {}
        for s, label in AlumniProfile._meta.get_field('salary_range').choices:
            c = qs.filter(salary_range=s).count()
            if c > 0:
                salary_dist[label] = c

        # Location distribution
        location_dist = list(
            qs.exclude(work_location='')
            .values('work_location')
            .annotate(count=Count('id'))
            .order_by('-count')[:15]
        )

        # Sector breakdown
        sector_dist = {}
        for s, label in AlumniProfile._meta.get_field('sector').choices:
            c = qs.filter(sector=s).count()
            if c > 0:
                sector_dist[label] = c

        return Response({
            'report_title':         f'RVTTI Alumni Employment Report{" — " + year if year else ""}',
            'generated_at':         timezone.now().isoformat(),
            'total_alumni':         total,
            'profiles_updated':     profile_filled,
            'response_rate':        round(profile_filled / total * 100, 1) if total > 0 else 0,
            'employment_rate':      employment_rate,
            'employed':             employed,
            'self_employed':        self_employed,
            'further_study':        further_study,
            'unemployed':           unemployed,
            'not_yet_updated':      not_updated,
            'by_graduation_year':   by_year,
            'salary_distribution':  salary_dist,
            'location_distribution':location_dist,
            'sector_distribution':  sector_dist,
        })


class ProgrammeOutcomesView(APIView):
    """
    GET /api/alumni/reports/programmes/
    Per-programme employment and outcome stats.
    """
    permission_classes = [CanViewAlumni]

    def get(self, request):
        from programmes.models import Programme
        programmes = Programme.objects.all()
        results    = []

        for prog in programmes:
            qs      = AlumniProfile.objects.filter(programme_completed=prog, is_active=True)
            total   = qs.count()
            if total == 0:
                continue

            filled   = qs.filter(profile_complete=True).count()
            employed = qs.filter(employment_status__in=['EMPLOYED','PART_TIME','SELF_EMPLOYED','INTERNSHIP']).count()
            further  = qs.filter(pursuing_further_education=True).count()

            results.append({
                'programme_code':   prog.code,
                'programme_name':   prog.name,
                'total_alumni':     total,
                'profiles_updated': filled,
                'employed':         employed,
                'employment_rate':  round(employed / filled * 100, 1) if filled > 0 else None,
                'further_study':    further,
                'top_employers':    list(
                    qs.exclude(employer_name='')
                    .values('employer_name')
                    .annotate(count=Count('id'))
                    .order_by('-count')
                    .values_list('employer_name', flat=True)[:3]
                ),
            })

        results.sort(key=lambda x: -(x['total_alumni']))
        return Response({'programmes': results})


# ── AI Summary ────────────────────────────────────────────────

class AIStorySummaryView(APIView):
    """
    GET /api/alumni/reports/ai-summary/

    Calls Claude to generate a marketing-ready summary of alumni outcomes.
    Uses approved stories + employment stats.
    Returns HTML-ready text the Principal can paste into reports or website.
    """
    permission_classes = [CanViewAlumni]

    def get(self, request):
        # Gather data
        total_alumni = AlumniProfile.objects.filter(is_active=True).count()
        employed     = AlumniProfile.objects.filter(
            employment_status__in=['EMPLOYED','PART_TIME','SELF_EMPLOYED','INTERNSHIP'],
            is_active=True
        ).count()
        filled       = AlumniProfile.objects.filter(profile_complete=True, is_active=True).count()
        emp_rate     = round(employed / filled * 100, 1) if filled > 0 else None

        # Top employers
        top_employers = list(
            AlumniProfile.objects.exclude(employer_name='')
            .values('employer_name')
            .annotate(count=Count('id'))
            .order_by('-count')
            .values_list('employer_name', flat=True)[:8]
        )

        # Approved / published stories
        stories = AlumniStory.objects.filter(
            status__in=['APPROVED','PUBLISHED']
        ).select_related('alumni__student__user', 'alumni__programme_completed')[:6]

        stories_data = [
            {
                'name':      s.alumni.student.user.get_full_name() if s.allows_name else 'An RVTTI Graduate',
                'programme': s.alumni.programme_completed.name if s.alumni.programme_completed else '',
                'year':      s.alumni.graduation_year,
                'headline':  s.headline,
                'story':     s.story_text[:300],
            }
            for s in stories
        ]

        # By programme
        from programmes.models import Programme
        by_programme = []
        for prog in Programme.objects.all():
            pqs   = AlumniProfile.objects.filter(programme_completed=prog, is_active=True)
            ptotal= pqs.count()
            if ptotal == 0:
                continue
            pemp  = pqs.filter(employment_status__in=['EMPLOYED','PART_TIME','SELF_EMPLOYED']).count()
            by_programme.append(f"{prog.code}: {ptotal} graduates, {pemp} employed")

        prompt = f"""You are a communications writer for RVTTI (Rift Valley Technical Training Institute), a CDACC-accredited TVET college in Eldoret, Kenya.

Write a compelling, honest 3-paragraph alumni success summary for institutional use. This will appear in:
- TVETA accreditation reports
- RVTTI marketing materials  
- The college website

Alumni statistics:
- Total graduates tracked: {total_alumni}
- Employment rate (among those who updated profiles): {emp_rate}%
- Top employers: {', '.join(top_employers) if top_employers else 'Various Kenyan organisations'}
- By programme: {'; '.join(by_programme) if by_programme else 'Multiple programmes'}

Alumni stories (anonymised as needed):
{chr(10).join([f'- {s["name"]} ({s["programme"]}, {s["year"]}): {s["headline"]} — {s["story"]}' for s in stories_data]) if stories_data else 'No stories submitted yet — use general statistics.'}

Write 3 paragraphs:
1. Overall employment outcomes and what they say about RVTTI's quality
2. Highlight 2-3 specific success stories or sectors where graduates excel
3. Forward-looking statement about RVTTI's commitment to graduate employability

Tone: Professional, warm, factual. Suitable for a Kenyan government/education audience.
Do not exaggerate. Use the actual statistics provided.
Write in plain paragraphs — no bullet points, no markdown headers."""

        try:
            response = requests.post(
                'https://api.anthropic.com/v1/messages',
                headers={'Content-Type': 'application/json'},
                json={
                    'model':      'claude-sonnet-4-20250514',
                    'max_tokens': 1000,
                    'messages':   [{'role': 'user', 'content': prompt}],
                },
                timeout=30,
            )
            data    = response.json()
            summary = data.get('content', [{}])[0].get('text', '')
        except Exception:
            summary = None

        return Response({
            'summary':       summary,
            'stats_used': {
                'total_alumni':    total_alumni,
                'employment_rate': emp_rate,
                'top_employers':   top_employers,
                'stories_used':    len(stories_data),
            },
            'generated_at':  timezone.now().isoformat(),
        })