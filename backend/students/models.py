from students.Profiling.models import StudentProfile, Enrollment, NextOfKin, DisabilityRecord
from students.CourseEnrollment.document_models import StudentDocument

# Alias for backwards compatibility
CourseEnrollment = Enrollment

__all__ = ['StudentProfile', 'Enrollment', 'CourseEnrollment', 'StudentDocument', 'NextOfKin', 'DisabilityRecord']
