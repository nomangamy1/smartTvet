# employment/urls.py
from django.urls import path
from .views import (
    MyRecommendationsView, RefreshModuleRecommendationsView,
    RecomputeProgressView, MyModuleProgressView,
    ProgrammeModuleListCreateView, ProgrammeModuleDetailView,
    MyApplicationsView, SaveJobView, UpdateApplicationView,
    AllApplicationsView, EmploymentOutcomeListCreateView,
    DeclareModuleUnitsView, SubmitModuleResultsView, VerifyModuleResultsView,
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

    # ── New Module Workflow ───────────────────────────────
    path('modules/declare/',                        DeclareModuleUnitsView.as_view(),             name='declare-units'),
    path('modules/submit-results/',                 SubmitModuleResultsView.as_view(),            name='submit-results'),
    path('modules/verify-results/',                 VerifyModuleResultsView.as_view(),            name='verify-results'),

    # ── Staff ─────────────────────────────────────────────────
    path('modules/',                                ProgrammeModuleListCreateView.as_view(),      name='modules'),
    path('modules/<int:pk>/',                       ProgrammeModuleDetailView.as_view(),          name='module-detail'),
    path('applications/',                           AllApplicationsView.as_view(),                name='all-applications'),
    path('outcomes/',                               EmploymentOutcomeListCreateView.as_view(),    name='outcomes'),
]