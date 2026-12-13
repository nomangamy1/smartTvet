from .models import StudentModuleDeclaration


def enrol_student_in_schedule(student, schedule):
    declaration, created = StudentModuleDeclaration.objects.get_or_create(
        student=student, schedule=schedule,
    )
    if created:
        declaration.declared_units.set(schedule.assigned_units.all())
    return declaration
