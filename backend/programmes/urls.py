from django.urls import path
from .views import ProgrammeListView, ProgrammeDetailView, DepartmentListView

urlpatterns = [
    path('', ProgrammeListView.as_view(), name='programme-list'),
    path('<int:pk>/', ProgrammeDetailView.as_view(), name='programme-detail'),
    path('departments/', DepartmentListView.as_view(), name='department-list'),
]