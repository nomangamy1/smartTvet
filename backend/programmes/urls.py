from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import DepartmentViewSet, ProgrammeViewSet, IntakeGroupViewSet
from .hod_views import HODClassViewSet, HODIntakeViewSet, HODProgrammeViewSet, HODScheduleViewSet, HODUnitViewSet, HODTeachingAssignmentViewSet, MyTeachingAssignmentsView
from employment.timetable import (
    DepartmentTimetableSearchView,
    MyLessonContextView,
    TimetableOptionsView,
    TimetablePreviewView,
    TimetablePublishView,
    TimetableValidateView,
    MyWeeklyTimetableView,
    TrainerAliasDetailView,
    TrainerAliasView,
    LearningPlanView,
    SessionPlanView,
    PublishSessionPlanView,
)
from .registrar_views import RegistrarIntakeScheduleView

router = DefaultRouter()
router.register(r'departments', DepartmentViewSet, basename='department')
router.register(r'programmes', ProgrammeViewSet, basename='programme')
router.register(r'intake-groups', IntakeGroupViewSet, basename='intake-group')
router.register(r'hod/courses', HODProgrammeViewSet, basename='hod-course')
router.register(r'hod/intakes', HODIntakeViewSet, basename='hod-intake')
router.register(r'hod/classes', HODClassViewSet, basename='hod-class')
router.register(r'hod/units', HODUnitViewSet, basename='hod-unit')
router.register(r'hod/schedules', HODScheduleViewSet, basename='hod-schedule')
router.register(r'hod/teaching-assignments', HODTeachingAssignmentViewSet, basename='hod-teaching-assignment')

urlpatterns = [
    path('registrar/intake-schedule/', RegistrarIntakeScheduleView.as_view(), name='registrar-intake-schedule'),
    path('my-teaching-assignments/', MyTeachingAssignmentsView.as_view(), name='my-teaching-assignments'),
    path('timetable/options/', TimetableOptionsView.as_view(), name='timetable-options'),
    path('timetable/preview/', TimetablePreviewView.as_view(), name='timetable-preview'),
    path('timetable/validate/', TimetableValidateView.as_view(), name='timetable-validate'),
    path('timetable/publish/', TimetablePublishView.as_view(), name='timetable-publish'),
    path('timetable/my-week/', MyWeeklyTimetableView.as_view(), name='my-weekly-timetable'),
    path('timetable/search/', DepartmentTimetableSearchView.as_view(), name='department-timetable-search'),
    path('timetable/lesson-context/', MyLessonContextView.as_view(), name='trainer-lesson-context'),
    path('timetable/trainer-aliases/', TrainerAliasView.as_view(), name='trainer-alias-list-import'),
    path('timetable/trainer-aliases/<int:pk>/', TrainerAliasDetailView.as_view(), name='trainer-alias-detail'),
    path('learning-plans/', LearningPlanView.as_view(), name='learning-plan-list-create'),
    path('session-plans/', SessionPlanView.as_view(), name='session-plan-list-create'),
    path('session-plans/<int:pk>/publish/', PublishSessionPlanView.as_view(), name='session-plan-publish'),
    path('', include(router.urls)),
]
