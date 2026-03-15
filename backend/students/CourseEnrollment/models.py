# Bridge — re-exports models from Profiling so views.py can do "from .models import"
from students.Profiling.models import (
    StudentProfile,
    NextOfKin,
    DisabilityRecord,
    Enrollment,
    INTAKE_MONTHS,
)

__all__ = ['StudentProfile', 'NextOfKin', 'DisabilityRecord', 'Enrollment', 'INTAKE_MONTHS']
