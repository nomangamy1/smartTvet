from django.db.models import Exists, F, OuterRef, Q
from rest_framework.exceptions import PermissionDenied, ValidationError

from assessment.models import CDACCUnit
from attendance.access import teaching_department
from programmes.models import ClassGroup
from students.models import StudentProfile

STAFF = ('PRINCIPAL', 'DEPUTY_PRINCIPAL', 'HOD', 'TRAINER', 'REGISTRAR')


def staff_units(user):
    if user.role_name not in STAFF:
        raise PermissionDenied('Only teaching staff can manage resources.')
    units = CDACCUnit.objects.all()
    if user.role_name == 'TRAINER':
        from employment.teaching_access import trainer_assignments
        units = units.filter(pk__in=trainer_assignments(user).values('unit_id'))
    elif user.role_name == 'HOD':
        units = units.filter(programme__department__staff_department=teaching_department(user))
    return units


def student_units(user):
    if user.role_name != 'STUDENT':
        return CDACCUnit.objects.none()
    return CDACCUnit.objects.filter(
        programme_id=F('student_declarations__student__programme_id'),
        student_declarations__student__user=user,
        student_declarations__student__status='ACTIVE',
        student_declarations__student__class_group__isnull=False,
        student_declarations__schedule__class_group_id=F('student_declarations__student__class_group_id'),
    ).distinct()


def student_profile(user):
    return StudentProfile.objects.filter(user=user, status='ACTIVE', class_group__isnull=False).first()


def visible_resources(user, queryset):
    if user.role_name == 'TRAINER':
        return trainer_visible_items(user, queryset, 'learningresource_id')
    if user.role_name in STAFF:
        return queryset.filter(unit__in=staff_units(user))
    profile = student_profile(user) if user.role_name == 'STUDENT' else None
    if profile is None:
        return queryset.none()
    return queryset.filter(
        is_published=True, classes=profile.class_group, unit__in=student_units(user),
    ).distinct()


def visible_contributions(user, queryset, include_own=True):
    if user.role_name == 'TRAINER':
        return trainer_visible_items(user, queryset, 'studentcontribution_id')
    if user.role_name in STAFF:
        return queryset.filter(unit__in=staff_units(user))
    profile = student_profile(user) if user.role_name == 'STUDENT' else None
    if profile is None:
        return queryset.none()
    allowed = Q(status='APPROVED', classes=profile.class_group, unit__in=student_units(user))
    if include_own:
        allowed |= Q(author=user, classes=profile.class_group, unit__in=student_units(user))
    return queryset.filter(allowed).distinct()


def trainer_visible_items(user, queryset, item_field):
    from employment.teaching_access import trainer_assignments

    through = queryset.model.classes.through
    assignments = trainer_assignments(user).filter(
        schedule__class_group_id=OuterRef('classgroup_id'),
        unit_id=OuterRef(OuterRef('unit_id')),
    )
    unassigned = through.objects.filter(**{item_field: OuterRef('pk')}).filter(~Exists(assignments))
    return queryset.filter(classes__isnull=False).filter(~Exists(unassigned)).distinct()


def classes_for_unit(user, unit):
    if not staff_units(user).filter(pk=unit.pk).exists():
        raise PermissionDenied('Unit is outside your department.')
    classes = ClassGroup.objects.filter(
        is_active=True, intake__programme=unit.programme,
        module_schedules__assigned_units=unit,
    ).distinct().order_by('code')
    if user.role_name == 'TRAINER':
        from employment.teaching_access import trainer_assignments
        classes = classes.filter(pk__in=trainer_assignments(user).filter(unit=unit).values('schedule__class_group_id'))
    return classes


def validate_classes(user, unit, class_ids):
    if not isinstance(class_ids, list) or not class_ids:
        raise ValidationError({'class_ids': 'Select at least one class.'})
    try:
        ids = {int(value) for value in class_ids}
    except (TypeError, ValueError):
        raise ValidationError({'class_ids': 'Invalid class selection.'})
    classes = list(classes_for_unit(user, unit).filter(pk__in=ids))
    if len(classes) != len(ids):
        raise ValidationError({'class_ids': 'Each class must belong to your department and have this unit scheduled.'})
    return classes
