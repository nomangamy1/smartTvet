from django.urls import path
from .views import (
    DepartmentListView,
    ProgrammeListView, ProgrammeDetailView,
    IntakeGroupView, UnitTrainerAssignmentView, ProgrammeRequestView,
)

urlpatterns = [
    path('',                        ProgrammeListView.as_view(),         name='programme-list'),
    path('<int:pk>/',               ProgrammeDetailView.as_view(),       name='programme-detail'),
    path('intakes/',                IntakeGroupView.as_view(),            name='intake-list'),
    path('unit-assignments/',       UnitTrainerAssignmentView.as_view(),  name='unit-assignments'),
    path('requests/',               ProgrammeRequestView.as_view(),       name='programme-requests'),
    path('requests/<int:pk>/', ProgrammeRequestView.as_view(), name='programme-request-detail'),
    path('departments/', DepartmentListView.as_view(), name='department-list'),
]
