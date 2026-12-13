from django.db.models import F

from .models import TeachingAssignment


def trainer_assignments(user):
    if user.role_name != 'TRAINER' or not user.is_active or not user.department_id:
        return TeachingAssignment.objects.none()
    return TeachingAssignment.objects.filter(
        trainer=user,
        trainer__department__is_active=True,
        schedule__class_group__is_active=True,
        schedule__class_group__intake__programme__department__staff_department_id=user.department_id,
        schedule__class_group__intake__programme_id=F('unit__programme_id'),
        schedule__module__programme_id=F('unit__programme_id'),
        schedule__assigned_units=F('unit_id'),
        unit__is_active=True,
    )
