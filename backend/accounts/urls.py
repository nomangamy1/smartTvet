from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView, TokenObtainPairView
from .serializers import SmartTVETTokenSerializer, SmartTVETTokenRefreshSerializer
from . import views
from .invitation_views import SetPasswordFromLinkView
from .principal_transfer_views import AcceptPrincipalTransferView, PrincipalTransferView
from .campus_events import CampusEventListView, CampusEventDetailView, CampusEventDepartmentsView, CancelCampusEventView
from .staff_views import StaffListCreateView, StaffDetailView, ResetPasswordView, SystemInfoView, HODTrainerListView, HODTrainerDetailView, HODTrainerResetView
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
from .notification_views import (
    NotificationListView,
    NotificationMarkAllReadView,
    NotificationReadView,
)
from .views import PrivilegedLoginView, VerifyPrivilegedLoginOTPView

urlpatterns = [
    # Auth
    path('login/',          PrivilegedLoginView.as_view(), name='token_obtain_pair'),
    path('token/refresh/',  TokenRefreshView.as_view(serializer_class=SmartTVETTokenRefreshSerializer), name='token_refresh'),
    path('login/verify-otp/', VerifyPrivilegedLoginOTPView.as_view(), name='verify_privileged_login_otp'),
    path('logout/',         views.LogoutView.as_view(), name='logout'),
    path('me/',             views.UserMeView.as_view(), name='user-me'),
    path('change-password/', views.ChangePasswordView.as_view(), name='change-password'),
    path('set-password/', SetPasswordFromLinkView.as_view(), name='set-password-from-link'),
    path('principal-transfer/', PrincipalTransferView.as_view(), name='principal-transfer'),
    path('principal-transfer/accept/', AcceptPrincipalTransferView.as_view(), name='accept-principal-transfer'),
    path('register/',       views.RegisterView.as_view(), name='register'),

    # Dashboard & audit
    path('dashboard/summary/', views.DashboardSummaryView.as_view(), name='dashboard'),
    path('audit-logs/',        views.AuditLogView.as_view(), name='audit-logs'),
    path('notifications/', NotificationListView.as_view(), name='notifications'),
    path('notifications/mark-all-read/', NotificationMarkAllReadView.as_view(), name='notifications-mark-all-read'),
    path('notifications/<int:pk>/read/', NotificationReadView.as_view(), name='notification-read'),

    # Staff management (Principal only)
    path('staff/',                           StaffListCreateView.as_view(), name='staff-list-create'),
    path('staff/<int:pk>/',                  StaffDetailView.as_view(), name='staff-detail'),
    path('staff/<int:pk>/reset-password/',   ResetPasswordView.as_view(), name='staff-reset-password'),
    path('hod/trainers/', HODTrainerListView.as_view(), name='hod-trainers'),
    path('hod/trainers/<int:pk>/', HODTrainerDetailView.as_view(), name='hod-trainer-detail'),
    path('hod/trainers/<int:pk>/reset-password/', HODTrainerResetView.as_view(), name='hod-trainer-reset'),
    path('system-info/',                     SystemInfoView.as_view(), name='system-info'),
    path('campus-events/', CampusEventListView.as_view(), name='campus-events'),
    path('campus-events/departments/', CampusEventDepartmentsView.as_view(), name='campus-event-departments'),
    path('campus-events/<int:pk>/', CampusEventDetailView.as_view(), name='campus-event-detail'),
    path('campus-events/<int:pk>/cancel/', CancelCampusEventView.as_view(), name='cancel-campus-event'),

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
