from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView, TokenObtainPairView
from .serializers import EmailTokenObtainPairSerializer
from . import views
from .staff_views import StaffListCreateView, StaffDetailView, ResetPasswordView, SystemInfoView
from .department_views import (
    DepartmentListCreateView,
    DepartmentDetailView,
    AssignHODView,
    AssignTrainerView,
    RemoveTrainerView,
    AddProgrammeView,
    MyDepartmentView,
    UnassignedUsersView,
)

urlpatterns = [
    # Auth
    path('login/',          TokenObtainPairView.as_view(serializer_class=EmailTokenObtainPairSerializer), name='token_obtain_pair'),
    path('token/refresh/',  TokenRefreshView.as_view(), name='token_refresh'),
    path('logout/',         views.LogoutView.as_view(), name='logout'),
    path('me/',             views.UserMeView.as_view(), name='user-me'),
    path('change-password/', views.ChangePasswordView.as_view(), name='change-password'),
    path('register/',       views.RegisterView.as_view(), name='register'),

    # Dashboard & audit
    path('dashboard/summary/', views.DashboardSummaryView.as_view(), name='dashboard'),
    path('audit-logs/',        views.AuditLogView.as_view(), name='audit-logs'),

    # Staff management (Principal only)
    path('staff/',                           StaffListCreateView.as_view(), name='staff-list-create'),
    path('staff/<int:pk>/',                  StaffDetailView.as_view(), name='staff-detail'),
    path('staff/<int:pk>/reset-password/',   ResetPasswordView.as_view(), name='staff-reset-password'),
    path('system-info/',                     SystemInfoView.as_view(), name='system-info'),

    # Departments
    path('departments/',                               DepartmentListCreateView.as_view(), name='department-list-create'),
    path('departments/my/',                            MyDepartmentView.as_view(), name='department-mine'),
    path('departments/unassigned/',                    UnassignedUsersView.as_view(), name='department-unassigned'),
    path('departments/<int:pk>/',                      DepartmentDetailView.as_view(), name='department-detail'),
    path('departments/<int:pk>/assign-hod/',           AssignHODView.as_view(), name='department-assign-hod'),
    path('departments/<int:pk>/assign-trainer/',       AssignTrainerView.as_view(), name='department-assign-trainer'),
    path('departments/<int:pk>/remove-trainer/',       RemoveTrainerView.as_view(), name='department-remove-trainer'),
    path('departments/<int:pk>/add-programme/',        AddProgrammeView.as_view(), name='department-add-programme'),
]
