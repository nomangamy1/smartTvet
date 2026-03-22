from django.urls import path
from .views import (
    MyAttachmentView, MyAttachmentRecommendationsView,
    SubmitAttachmentReportView, MyReportsView,
    AttachmentListView, AssignAttachmentView,
    UpdatePlacementView, CompanyListView, SaturationReportView,
)

urlpatterns = [
    # Student
    path('my/',                  MyAttachmentView.as_view(),                name='my-attachment'),
    path('my-recommendations/',  MyAttachmentRecommendationsView.as_view(), name='my-attachment-recommendations'),
    path('reports/',             SubmitAttachmentReportView.as_view(),      name='submit-report'),
    path('my-reports/',          MyReportsView.as_view(),                   name='my-reports'),
    # Staff
    path('',                     AttachmentListView.as_view(),              name='attachment-list'),
    path('assign/',              AssignAttachmentView.as_view(),            name='assign-attachment'),
    path('<int:pk>/update/',     UpdatePlacementView.as_view(),             name='update-placement'),
    path('companies/',           CompanyListView.as_view(),                 name='companies'),
    path('saturation/',          SaturationReportView.as_view(),            name='saturation-report'),
]
