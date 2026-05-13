from .Profiling.models import StudentProfile, NextOfKin, DisabilityRecord, Enrollment

# This ensures that if any other app does "from students.models import ...", 
# it finds the correct classes.
__all__ = ['StudentProfile', 'NextOfKin', 'DisabilityRecord', 'Enrollment']

