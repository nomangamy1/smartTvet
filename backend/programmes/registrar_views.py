from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from students.models import StudentProfile
from .models import ProgrammeIntake


class RegistrarIntakeScheduleView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if request.user.role_name not in (
            'REGISTRAR', 'PRINCIPAL', 'DEPUTY_PRINCIPAL'
        ):
            return Response({'error': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)

        intakes = ProgrammeIntake.objects.select_related(
            'programme',
            'programme__department',
            'programme__department__staff_department',
        ).prefetch_related('classes').order_by(
            'programme__department__name', 'programme__name', '-year', '-month'
        )

        result = []
        for intake in intakes:
            classes = [
                {
                    'id': item.id,
                    'code': item.code,
                    'is_active': item.is_active,
                    'student_count': StudentProfile.objects.filter(
                        status='ACTIVE', class_group=item
                    ).count(),
                }
                for item in intake.classes.all()
            ]
            pending_count = StudentProfile.objects.filter(
                status='PENDING',
                programme=intake.programme,
                intake_month=intake.month,
                intake_year=intake.year,
            ).count()
            active_count = sum(item['student_count'] for item in classes)
            result.append({
                'id': intake.id,
                'department': (
                    intake.programme.department.staff_department.name
                    if intake.programme.department.staff_department
                    else intake.programme.department.name
                ),
                'programme': intake.programme.name,
                'programme_code': intake.programme.code,
                'level': intake.programme.level,
                'month': intake.month,
                'year': intake.year,
                'opens_on': intake.opens_on.isoformat(),
                'closes_on': intake.closes_on.isoformat(),
                'is_open': intake.is_open,
                'pending_count': pending_count,
                'active_count': active_count,
                'classes': classes,
            })

        return Response({'intakes': result})
