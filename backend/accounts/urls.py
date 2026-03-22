from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    LoginView, LogoutView, RegisterView,
    MeView, ChangePasswordView, AuditLogView,
)
from .department_views import (
    DepartmentListCreateView, DepartmentDetailView,
    AssignHODView, AssignTrainerView, RemoveTrainerView,
    AddProgrammeView, MyDepartmentView, UnassignedUsersView,
)
from .staff_views import (
    StaffListCreateView, StaffDetailView,
    ResetPasswordView, SystemInfoView,
)

urlpatterns = [
    # Auth
    path('login/',           LoginView.as_view(),         name='login'),
    path('logout/',          LogoutView.as_view(),         name='logout'),
    path('register/',        RegisterView.as_view(),       name='register'),
    path('token/refresh/',   TokenRefreshView.as_view(),   name='token_refresh'),
    path('me/',              MeView.as_view(),             name='me'),
    path('change-password/', ChangePasswordView.as_view(), name='change-password'),
    path('audit-logs/',      AuditLogView.as_view(),       name='audit-logs'),

    # Departments
    path('departments/',                         DepartmentListCreateView.as_view(), name='department-list'),
    path('departments/my/',                      MyDepartmentView.as_view(),         name='my-department'),
    path('departments/unassigned/',              UnassignedUsersView.as_view(),      name='unassigned-users'),
    path('departments/<int:pk>/',                DepartmentDetailView.as_view(),     name='department-detail'),
    path('departments/<int:pk>/assign-hod/',     AssignHODView.as_view(),            name='assign-hod'),
    path('departments/<int:pk>/assign-trainer/', AssignTrainerView.as_view(),        name='assign-trainer'),
    path('departments/<int:pk>/remove-trainer/', RemoveTrainerView.as_view(),        name='remove-trainer'),
    path('departments/<int:pk>/add-programme/',  AddProgrammeView.as_view(),         name='add-programme'),

    # Staff management
    path('staff/',                          StaffListCreateView.as_view(), name='staff-list'),
    path('staff/<int:pk>/',                 StaffDetailView.as_view(),     name='staff-detail'),
    path('staff/<int:pk>/reset-password/',  ResetPasswordView.as_view(),   name='reset-password'),
    path('system-info/',                    SystemInfoView.as_view(),      name='system-info'),
]
