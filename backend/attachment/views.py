"""
attachment/views.py — SmartTVET Module 11
"""
from rest_framework.views import APIView
from rest_framework import permissions
from rest_framework.response import Response
from django.utils import timezone
from django.shortcuts import get_object_or_404
import json

from .models import AttachmentCompany, AttachmentPlacement, AttachmentReport, AIAttachmentRecommendation
from .ai_engine import get_attachment_recommendations


def _role(user):
    return getattr(user.role, 'name', None)

STAFF_ROLES = ('PRINCIPAL','DEPUTY_PRINCIPAL','HOD','REGISTRAR')


def _get_student(user):
    from students.models import StudentProfile
    try:
        return StudentProfile.objects.get(user=user)
    except Exception:
        return None


class MyAttachmentView(APIView):
    """GET /api/attachment/my/ — student sees own placement status"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        if not student:
            return Response({'error': 'Student profile not found.'}, status=404)

        placement = AttachmentPlacement.objects.filter(
            student=student
        ).select_related('company','programme').order_by('-created_at').first()

        if not placement:
            return Response({'status': 'SEARCHING', 'placement': None})

        return Response({
            'status':    placement.status,
            'placement': {
                'id':                placement.id,
                'company':           placement.company.name if placement.company else None,
                'company_county':    placement.company.county if placement.company else None,
                'sector':            placement.company.sector if placement.company else None,
                'supervisor_name':   placement.supervisor_name,
                'supervisor_phone':  placement.supervisor_phone,
                'start_date':        str(placement.start_date) if placement.start_date else None,
                'end_date':          str(placement.end_date) if placement.end_date else None,
                'expected_weeks':    placement.expected_weeks,
                'supervisor_score':  placement.supervisor_score,
                'was_hired_after':   placement.was_hired_after,
                'status':            placement.status,
                'report_count':      placement.reports.count(),
            }
        })


class MyAttachmentRecommendationsView(APIView):
    """GET /api/attachment/my-recommendations/ — AI-generated placement suggestions"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        if not student:
            return Response({'error': 'Student profile not found.'}, status=404)

        force = request.query_params.get('refresh') == '1'
        recommendations = get_attachment_recommendations(student, force_refresh=force)

        return Response({
            'recommendations': recommendations,
            'count':           len(recommendations),
            'note':            'These placements are suggested based on your programme, passed units, and current RVTTI student distribution across companies.',
        })


class SubmitAttachmentReportView(APIView):
    """POST /api/attachment/reports/ — student submits weekly report"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        student = _get_student(request.user)
        if not student:
            return Response({'error': 'Student profile not found.'}, status=404)

        placement = AttachmentPlacement.objects.filter(
            student=student, status='ONGOING'
        ).first()
        if not placement:
            return Response({'error': 'No active attachment found.'}, status=404)

        report = AttachmentReport.objects.create(
            placement        = placement,
            report_type      = request.data.get('report_type', 'WEEKLY'),
            week_number      = request.data.get('week_number'),
            activities       = request.data.get('activities', ''),
            skills_practiced = request.data.get('skills_practiced', ''),
            challenges       = request.data.get('challenges', ''),
        )
        return Response({'message': 'Report submitted.', 'id': report.id}, status=201)


class MyReportsView(APIView):
    """GET /api/attachment/my-reports/ — student views own reports"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        if not student:
            return Response([], status=200)
        reports = AttachmentReport.objects.filter(
            placement__student=student
        ).order_by('-submitted_at')
        return Response([
            {
                'id':                r.id,
                'report_type':       r.report_type,
                'week_number':       r.week_number,
                'activities':        r.activities,
                'skills_practiced':  r.skills_practiced,
                'challenges':        r.challenges,
                'supervisor_comment':r.supervisor_comment,
                'submitted_at':      r.submitted_at.isoformat(),
            }
            for r in reports
        ])


# ── Staff views ───────────────────────────────────────────────

class AttachmentListView(APIView):
    """GET /api/attachment/ — all placements (staff)"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if _role(request.user) not in STAFF_ROLES:
            return Response({'error': 'Permission denied.'}, status=403)

        status_f = request.query_params.get('status')
        qs = AttachmentPlacement.objects.select_related(
            'student__user', 'company', 'programme'
        ).order_by('-created_at')
        if status_f:
            qs = qs.filter(status=status_f)

        return Response([
            {
                'id':               p.id,
                'student_name':     p.student.user.get_full_name(),
                'admission_number': p.student.admission_number,
                'company':          p.company.name if p.company else None,
                'county':           p.company.county if p.company else None,
                'programme':        p.programme.code if p.programme else None,
                'status':           p.status,
                'start_date':       str(p.start_date) if p.start_date else None,
                'end_date':         str(p.end_date) if p.end_date else None,
                'supervisor_score': p.supervisor_score,
                'was_hired_after':  p.was_hired_after,
            }
            for p in qs
        ])


class AssignAttachmentView(APIView):
    """POST /api/attachment/assign/ — staff assigns student to company"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if _role(request.user) not in STAFF_ROLES:
            return Response({'error': 'Permission denied.'}, status=403)

        from students.models import StudentProfile
        student_id = request.data.get('student_id')
        company_id = request.data.get('company_id')

        try:
            student = StudentProfile.objects.get(pk=student_id)
            company = AttachmentCompany.objects.get(pk=company_id)
        except Exception as e:
            return Response({'error': str(e)}, status=400)

        if company.is_saturated():
            return Response({'error': f'{company.name} is already at full capacity ({company.max_students_per_intake} students).'}, status=400)

        enrollment = student.enrollments.select_related('programme').first()
        placement  = AttachmentPlacement.objects.create(
            student          = student,
            company          = company,
            programme        = enrollment.programme if enrollment else None,
            status           = 'CONFIRMED',
            start_date       = request.data.get('start_date'),
            end_date         = request.data.get('end_date'),
            expected_weeks   = request.data.get('expected_weeks', 12),
            supervisor_name  = request.data.get('supervisor_name', ''),
            supervisor_phone = request.data.get('supervisor_phone', ''),
            supervisor_email = request.data.get('supervisor_email', ''),
            assigned_by      = request.user,
            notes            = request.data.get('notes', ''),
        )
        company.total_students_hosted += 1
        company.save(update_fields=['total_students_hosted'])

        return Response({'message': f'{student.user.get_full_name()} assigned to {company.name}.', 'placement_id': placement.id}, status=201)


class UpdatePlacementView(APIView):
    """PUT /api/attachment/<id>/update/ — update placement status or outcome"""
    permission_classes = [permissions.IsAuthenticated]

    def put(self, request, pk):
        if _role(request.user) == 'TRAINER':
            return Response({'error': 'Trainer access to attachment management is unavailable until it can be scoped to assigned classes.'}, status=403)
        placement = get_object_or_404(AttachmentPlacement, pk=pk)
        student   = _get_student(request.user)

        # Student can update their own, staff can update any
        if student and placement.student != student and _role(request.user) not in STAFF_ROLES:
            return Response({'error': 'Permission denied.'}, status=403)

        fields = ['status','supervisor_name','supervisor_phone','supervisor_email',
                  'supervisor_score','supervisor_feedback','was_hired_after','hire_details','notes']
        for field in fields:
            if field in request.data:
                val = request.data[field]
                if field == 'was_hired_after' and isinstance(val, str):
                    val = val.lower() == 'true'
                setattr(placement, field, val)

        if 'start_date' in request.data:
            placement.start_date = request.data['start_date']
        if 'end_date' in request.data:
            placement.end_date = request.data['end_date']

        placement.save()

        # Update company hire count if hired
        if request.data.get('was_hired_after') and placement.company:
            placement.company.hire_after_attachment_count += 1
            placement.company.save(update_fields=['hire_after_attachment_count'])

        return Response({'message': 'Placement updated.'})


class CompanyListView(APIView):
    """GET/POST /api/attachment/companies/"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        qs = AttachmentCompany.objects.filter(is_active=True)
        sector = request.query_params.get('sector')
        county = request.query_params.get('county')
        if sector: qs = qs.filter(sector=sector)
        if county: qs = qs.filter(county__icontains=county)

        return Response([
            {
                'id':                     c.id,
                'name':                   c.name,
                'sector':                 c.sector,
                'county':                 c.county,
                'town':                   c.town,
                'contact_person':         c.contact_person,
                'contact_phone':          c.contact_phone,
                'contact_email':          c.contact_email,
                'website':                c.website,
                'max_students':           c.max_students_per_intake,
                'current_students':       c.current_student_count(),
                'is_saturated':           c.is_saturated(),
                'saturation_score':       round(c.saturation_score(), 2),
                'total_hosted':           c.total_students_hosted,
                'hire_after_count':       c.hire_after_attachment_count,
                'is_verified':            c.is_verified,
            }
            for c in qs.order_by('county','name')
        ])

    def post(self, request):
        if _role(request.user) not in STAFF_ROLES:
            return Response({'error': 'Permission denied.'}, status=403)
        from programmes.models import Programme
        company = AttachmentCompany.objects.create(
            name                   = request.data.get('name',''),
            sector                 = request.data.get('sector','OTHER'),
            county                 = request.data.get('county',''),
            town                   = request.data.get('town',''),
            physical_address       = request.data.get('physical_address',''),
            contact_person         = request.data.get('contact_person',''),
            contact_phone          = request.data.get('contact_phone',''),
            contact_email          = request.data.get('contact_email',''),
            website                = request.data.get('website',''),
            max_students_per_intake= int(request.data.get('max_students',2)),
            is_verified            = True,
            added_by_ai            = False,
        )
        prog_ids = request.data.get('programme_ids',[])
        if prog_ids:
            company.suitable_programmes.set(Programme.objects.filter(id__in=prog_ids))
        return Response({'message': f'{company.name} added.', 'id': company.id}, status=201)


class SaturationReportView(APIView):
    """GET /api/attachment/saturation/ — where are students concentrated?"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if _role(request.user) not in STAFF_ROLES:
            return Response({'error': 'Permission denied.'}, status=403)

        ongoing = AttachmentPlacement.objects.filter(
            status='ONGOING'
        ).select_related('company','programme','student__user')

        by_company = {}
        by_county  = {}

        for p in ongoing:
            if p.company:
                key = p.company.name
                if key not in by_company:
                    by_company[key] = {
                        'company':  key,
                        'county':   p.company.county,
                        'sector':   p.company.sector,
                        'capacity': p.company.max_students_per_intake,
                        'students': [],
                    }
                by_company[key]['students'].append({
                    'name':      p.student.user.get_full_name(),
                    'adm':       p.student.admission_number,
                    'programme': p.programme.code if p.programme else '',
                })

                county = p.company.county
                by_county[county] = by_county.get(county, 0) + 1

        return Response({
            'by_company':       list(by_company.values()),
            'by_county':        [{'county': k, 'count': v} for k, v in sorted(by_county.items(), key=lambda x: -x[1])],
            'total_on_attachment': ongoing.count(),
        })
