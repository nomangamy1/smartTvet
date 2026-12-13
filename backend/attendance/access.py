from rest_framework.exceptions import PermissionDenied
from django.db.models import Exists, OuterRef

from .models import Session


def intervention_students(user):
    from students.models import StudentProfile

    if user.role_name in ('PRINCIPAL', 'REGISTRAR'):
        return StudentProfile.objects.all()
    if user.role_name == 'HOD':
        return StudentProfile.objects.filter(programme__department__staff_department=teaching_department(user))
    raise PermissionDenied('Intervention records are restricted to the Principal, Registrar and assigned HODs.')


def teaching_department(user):
    department = user.department
    if not department or not department.is_active:
        raise PermissionDenied('You must belong to an active department.')
    if user.role_name == 'HOD' and department.hod_id != user.pk:
        raise PermissionDenied('You must be the assigned HOD of your department.')
    return department


def visible_sessions(user):
    sessions = Session.objects.select_related(
        'unit', 'trainer', 'schedule__class_group__intake__programme'
    )
    if user.role_name == 'TRAINER':
        from employment.teaching_access import trainer_assignments
        assignments = trainer_assignments(user).filter(
            schedule_id=OuterRef('schedule_id'), unit_id=OuterRef('unit_id'),
        )
        return sessions.filter(trainer=user).filter(Exists(assignments))
    if user.role_name == 'HOD':
        department = teaching_department(user)
        return sessions.filter(
            schedule__class_group__intake__programme__department__staff_department=department
        )
    return sessions


def enrolled_students(session):
    from students.models import StudentProfile

    return StudentProfile.objects.filter(
        status='ACTIVE',
        class_group=session.schedule.class_group,
        programme=session.unit.programme,
        module_declarations__schedule=session.schedule,
        module_declarations__declared_units=session.unit,
    ).select_related('user').distinct().order_by('admission_number')
