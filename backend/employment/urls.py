# employment/urls.py
from django.urls import path
from .views import (
    MyRecommendationsView, RefreshModuleRecommendationsView,
    RecomputeProgressView, MyModuleProgressView,
    ProgrammeModuleListCreateView, ProgrammeModuleDetailView,
    MyApplicationsView, SaveJobView, UpdateApplicationView,
    AllApplicationsView, EmploymentOutcomeListCreateView,
)

urlpatterns = [
    # ── Student ──────────────────────────────────────────────
    # Main endpoint — returns all completed modules + live job recommendations
    path('my-recommendations/',                     MyRecommendationsView.as_view(),              name='my-recommendations'),
    path('recommendations/refresh/<int:module_id>/',RefreshModuleRecommendationsView.as_view(),   name='reco-refresh'),
    path('my-progress/',                            MyModuleProgressView.as_view(),               name='my-progress'),
    path('my-applications/',                        MyApplicationsView.as_view(),                 name='my-applications'),
    path('save-job/',                               SaveJobView.as_view(),                        name='save-job'),
    path('applications/<int:pk>/update/',           UpdateApplicationView.as_view(),              name='app-update'),

    # ── Recompute (called from assessment after result entry) ─
    path('recompute/',                              RecomputeProgressView.as_view(),              name='recompute'),

    # ── Staff ─────────────────────────────────────────────────
    path('modules/',                                ProgrammeModuleListCreateView.as_view(),      name='modules'),
    path('modules/<int:pk>/',                       ProgrammeModuleDetailView.as_view(),          name='module-detail'),
    path('applications/',                           AllApplicationsView.as_view(),                name='all-applications'),
    path('outcomes/',                               EmploymentOutcomeListCreateView.as_view(),    name='outcomes'),
]