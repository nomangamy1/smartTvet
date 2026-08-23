from django.urls import path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from .serializers import EmailTokenObtainPairSerializer
from . import views
from .department_views import (
    DepartmentListCreateView, DepartmentDetailView,
    AssignHODView, AssignTrainerView, RemoveTrainerView,
    AddProgrammeView, MyDepartmentView, UnassignedUsersView,
)
from .staff_views import (
    StaffListCreateView, StaffDetailView, ResetPasswordView, SystemInfoView,
)
from .management_views import (
    PrincipalSummaryView, CreateDepartmentView, CreateHODView,
)

urlpatterns = [
    # Auth
    path('login/',         TokenObtainPairView.as_view(serializer_class=EmailTokenObtainPairSerializer), name='token_obtain_pair'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('me/',            views.UserMeView.as_view(), name='user-me'),
    path('logout/',        views.LogoutView.as_view(), name='logout'),
    path('dashboard/',     views.DashboardSummaryView.as_view(), name='dashboard'),

    # Staff management (Principal only)
    path('staff/',                        StaffListCreateView.as_view(), name='staff-list'),
    path('staff/<int:pk>/',               StaffDetailView.as_view(), name='staff-detail'),
    path('staff/<int:pk>/reset-password/', ResetPasswordView.as_view(), name='staff-reset-password'),
    path('system-info/',                  SystemInfoView.as_view(), name='system-info'),

    # Department management (Principal only for mutations)
    path('departments/',                              DepartmentListCreateView.as_view(), name='dept-list'),
    path('departments/my/',                           MyDepartmentView.as_view(), name='dept-my'),
    path('departments/unassigned/',                   UnassignedUsersView.as_view(), name='dept-unassigned'),
    path('departments/<int:pk>/',                     DepartmentDetailView.as_view(), name='dept-detail'),
    path('departments/<int:pk>/assign-hod/',          AssignHODView.as_view(), name='dept-assign-hod'),
    path('departments/<int:pk>/assign-trainer/',      AssignTrainerView.as_view(), name='dept-assign-trainer'),
    path('departments/<int:pk>/remove-trainer/',      RemoveTrainerView.as_view(), name='dept-remove-trainer'),
    path('departments/<int:pk>/add-programme/',       AddProgrammeView.as_view(), name='dept-add-programme'),

    # Principal summary
    path('summary/', PrincipalSummaryView.as_view(), name='principal-summary'),
]
