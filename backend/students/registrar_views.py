from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from employment.enrolment import enrol_student_in_schedule
from programmes.models import ClassGroup
from .models import StudentProfile


class IsRegistrarOrPrincipal(permissions.BasePermission):
    allowed_roles = {'REGISTRAR', 'PRINCIPAL', 'DEPUTY_PRINCIPAL'}

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role_name in self.allowed_roles
        )


def serialize_application(profile):
    return {
        'id': profile.id,
        'full_name': profile.user.get_full_name(),
        'email': profile.user.email,
        'phone': profile.phone_number,
        'admission_number': profile.admission_number,
        'programme': profile.programme.name,
        'programme_code': profile.programme.code,
        'department': profile.programme.department.name,
        'intake_month': profile.intake_month,
        'intake_year': profile.intake_year,
        'status': profile.status,
        'rejection_reason': profile.rejection_reason,
        'created_at': profile.registered_at.isoformat(),
    }


class ApplicationListView(APIView):
    permission_classes = [IsRegistrarOrPrincipal]

    def get(self, request):
        status_filter = request.query_params.get('status', 'PENDING').upper()
        if status_filter not in {'PENDING', 'ACTIVE', 'REJECTED', 'ALL'}:
            return Response(
                {'error': 'Status must be PENDING, ACTIVE, REJECTED, or ALL.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        profiles = StudentProfile.objects.select_related(
            'user', 'programme', 'programme__department', 'class_group'
        ).order_by('-registered_at')
        if status_filter != 'ALL':
            profiles = profiles.filter(status=status_filter)

        students = [serialize_application(profile) for profile in profiles]
        return Response({'students': students, 'count': len(students)})


class ApplicationDetailView(APIView):
    permission_classes = [IsRegistrarOrPrincipal]

    def get(self, request, pk):
        profile = get_object_or_404(
            StudentProfile.objects.select_related(
                'user', 'programme', 'programme__department'
            ),
            pk=pk,
        )
        data = serialize_application(profile)
        classes = ClassGroup.objects.filter(
            is_active=True,
            intake__programme=profile.programme,
            intake__month=profile.intake_month,
            intake__year=profile.intake_year,
        )
        data['available_classes'] = [{'id': item.id, 'class_code': item.code} for item in classes]
        declaration = (
            profile.module_declarations
            .select_related('schedule__module')
            .order_by('-declared_at')
            .first()
        )
        class_code = profile.class_group.code if profile.class_group else (
            declaration.schedule.class_code if declaration else None
        )
        data['assigned_class'] = {'class_code': class_code} if class_code else None
        return Response(data)


class ApplicationActionView(APIView):
    permission_classes = [IsRegistrarOrPrincipal]

    @transaction.atomic
    def post(self, request, pk, action):
        profile = get_object_or_404(
            StudentProfile.objects.select_for_update(),
            pk=pk,
        )
        if profile.status != 'PENDING':
            return Response(
                {'error': 'Only pending applications can be reviewed.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if action == 'reject':
            reason = request.data.get('reason')
            if not isinstance(reason, str) or not reason.strip():
                return Response(
                    {'error': 'A reason is required when rejecting an application.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            profile.status = 'REJECTED'
            profile.rejection_reason = reason.strip()
            profile.save(update_fields=['status', 'rejection_reason'])
            return Response({
                'message': 'Application rejected.',
                'status': profile.status,
            })

        if action != 'approve':
            return Response(
                {'error': 'Action must be approve or reject.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if request.data.get('admission_number_confirmation') != profile.admission_number:
            return Response(
                {'error': 'Admission number confirmation does not match.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        raw_class_id = request.data.get('class_id')
        try:
            class_id = int(raw_class_id)
        except (TypeError, ValueError):
            return Response(
                {'error': 'Choose a valid class.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if class_id < 1:
            return Response(
                {'error': 'Choose a valid class.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        class_group = ClassGroup.objects.select_for_update().filter(
            pk=class_id,
            is_active=True,
            intake__programme_id=profile.programme_id,
            intake__month=profile.intake_month,
            intake__year=profile.intake_year,
        ).first()
        if class_group is None:
            return Response(
                {'error': 'Choose an active class matching the student programme and intake.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile.class_group = class_group
        profile.status = 'ACTIVE'
        profile.rejection_reason = ''
        profile.save(update_fields=['class_group', 'status', 'rejection_reason'])
        for schedule in class_group.module_schedules.prefetch_related('assigned_units'):
            enrol_student_in_schedule(profile, schedule)

        return Response({
            'message': f'{profile.user.get_full_name()} approved and assigned to {class_group.code}.',
            'status': profile.status,
            'class': {'id': class_group.id, 'class_code': class_group.code},
        })
