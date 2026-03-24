from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    LoginView, LogoutView, RegisterView,
    MeView, AuditLogView,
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
from .notification_views import (
    NotificationListView, NotificationMarkReadView,
    NotificationMarkAllReadView, ChangePasswordView,
    RequestPasswordResetView,
)

urlpatterns = [
    # Auth
    path('login/',                    LoginView.as_view(),              name='login'),
    path('logout/',                   LogoutView.as_view(),             name='logout'),
    path('register/',                 RegisterView.as_view(),           name='register'),
    path('token/refresh/',            TokenRefreshView.as_view(),       name='token_refresh'),
    path('me/',                       MeView.as_view(),                 name='me'),
    path('audit-logs/',               AuditLogView.as_view(),           name='audit-logs'),

    # Password
    path('change-password/',          ChangePasswordView.as_view(),     name='change-password'),
    path('request-password-reset/',   RequestPasswordResetView.as_view(), name='request-reset'),

    # Notifications
    path('notifications/',            NotificationListView.as_view(),       name='notifications'),
    path('notifications/mark-all-read/', NotificationMarkAllReadView.as_view(), name='mark-all-read'),
    path('notifications/<int:pk>/read/', NotificationMarkReadView.as_view(),    name='mark-read'),

    # Departments
    path('departments/',                         DepartmentListCreateView.as_view()),
    path('departments/my/',                      MyDepartmentView.as_view()),
    path('departments/unassigned/',              UnassignedUsersView.as_view()),
    path('departments/<int:pk>/',                DepartmentDetailView.as_view()),
    path('departments/<int:pk>/assign-hod/',     AssignHODView.as_view()),
    path('departments/<int:pk>/assign-trainer/', AssignTrainerView.as_view()),
    path('departments/<int:pk>/remove-trainer/', RemoveTrainerView.as_view()),
    path('departments/<int:pk>/add-programme/',  AddProgrammeView.as_view()),

    # Staff management
    path('staff/',                         StaffListCreateView.as_view()),
    path('staff/<int:pk>/',                StaffDetailView.as_view()),
    path('staff/<int:pk>/reset-password/', ResetPasswordView.as_view()),
    path('system-info/',                   SystemInfoView.as_view()),
]
