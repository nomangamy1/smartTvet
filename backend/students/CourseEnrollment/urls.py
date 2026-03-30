from django.urls import path
from .views import StudentSelfRegisterView, StudentProfileView, StudentDetailView, StudentListView, AIPlacementView
from .registration_views import FullRegistrationView, DocumentUploadView, MyApplicationStatusView, ApplicationListView, ApplicationDetailView, ApproveApplicationView, RejectApplicationView
from .quick_add_views import QuickAddStudentView, BulkActivateView, StudentStatsView

urlpatterns = [
    path('register/',                       StudentSelfRegisterView.as_view(),  name='student-register'),
    path('ai-placement/',                   AIPlacementView.as_view(),          name='ai-placement'),
    path('me/',                             StudentProfileView.as_view(),        name='student-me'),
    path('',                                StudentListView.as_view(),           name='student-list'),
    path('<str:admission_number>/',         StudentDetailView.as_view(),         name='student-detail'),
    path('register/full/',                  FullRegistrationView.as_view(),      name='student-register-full'),
    path('documents/upload/',               DocumentUploadView.as_view(),        name='document-upload'),
    path('my-application/',                 MyApplicationStatusView.as_view(),   name='my-application'),
    path('applications/',                   ApplicationListView.as_view(),       name='applications'),
    path('applications/<int:pk>/',          ApplicationDetailView.as_view(),     name='application-detail'),
    path('applications/<int:pk>/approve/',  ApproveApplicationView.as_view(),    name='application-approve'),
    path('applications/<int:pk>/reject/',   RejectApplicationView.as_view(),     name='application-reject'),
    path('quick-add/',                      QuickAddStudentView.as_view(),       name='student-quick-add'),
    path('bulk-activate/',                  BulkActivateView.as_view(),          name='student-bulk-activate'),
    path('stats/',                          StudentStatsView.as_view(),          name='student-stats'),
]

# Registrar Approval Route
from .views import StudentApprovalView
urlpatterns += [
    path('approve/<str:admission_number>/', StudentApprovalView.as_view(), name='approve-student'),
]
