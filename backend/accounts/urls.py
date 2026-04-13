from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import LoginView, NotificationsView, AuditLogView, DashboardSummaryView, UserMeView, LogoutView, ChangePasswordView
from .notification_views import RequestPasswordResetView

urlpatterns = [
    path('login/', LoginView.as_view(), name='token_obtain_pair'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('logout/', LogoutView.as_view(), name='logout'),
    path('change-password/', ChangePasswordView.as_view(), name='change_password'),
    path('request-password-reset/', RequestPasswordResetView.as_view(), name='request_password_reset'),
    path('dashboard/summary/', DashboardSummaryView.as_view(), name='dashboard-summary'),
    path('me/', UserMeView.as_view(), name='user-me'),
    path('notifications/', NotificationsView.as_view(), name='notifications'),
    path('audit-logs/', AuditLogView.as_view(), name='audit-logs'),
]
from .management_views import PrincipalSummaryView, CreateDepartmentView, CreateHODView
urlpatterns += [
    path('management/summary/', PrincipalSummaryView.as_view(), name='principal-summary'),
]

# Principal Management Endpoints
urlpatterns += [
    path('management/departments/create/', CreateDepartmentView.as_view(), name='create-dept'),
    path('management/hods/create/', CreateHODView.as_view(), name='create-hod'),
]
