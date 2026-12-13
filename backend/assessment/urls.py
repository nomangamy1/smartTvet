from django.urls import path
from .views import (
    CDACCUnitListCreateView, CDACCUnitDetailView,
    ExamSeriesListCreateView, ExamSeriesDetailView,
    ResultListView, EnterResultView, BulkEnterResultsView,
    ResultDetailView, ResultAuditView,
    MyResultsView, StudentResultsStaffView,
    CompletionListView, MyCompletionView,
    IssueCertificateView, CertificateListView, MyCertificateView,
    CohortPassRateView, CompletionSummaryView,
)

urlpatterns = [
    # ── CDACC Units ─────────────────────────────────────────────
    path('units/',                          CDACCUnitListCreateView.as_view(),   name='cdacc-units'),
    path('units/<int:pk>/',                 CDACCUnitDetailView.as_view(),       name='cdacc-unit-detail'),

    # ── Exam Series ─────────────────────────────────────────────
    path('series/',                         ExamSeriesListCreateView.as_view(),  name='exam-series'),
    path('series/<int:pk>/',                ExamSeriesDetailView.as_view(),      name='exam-series-detail'),

    # ── Results ─────────────────────────────────────────────────
    path('results/',                        ResultListView.as_view(),            name='results'),
    path('results/enter/',                  EnterResultView.as_view(),           name='result-enter'),
    path('results/bulk/',                   BulkEnterResultsView.as_view(),      name='result-bulk'),
    path('results/<int:pk>/',               ResultDetailView.as_view(),          name='result-detail'),
    path('results/<int:pk>/audit/',         ResultAuditView.as_view(),           name='result-audit'),

    # ── Student self-service ─────────────────────────────────────
    path('my-results/',                     MyResultsView.as_view(),             name='my-results'),
    path('my-completion/',                  MyCompletionView.as_view(),          name='my-completion'),
    path('my-certificate/',                 MyCertificateView.as_view(),         name='my-certificate'),

    # ── Staff — specific student ─────────────────────────────────
    path('students/<int:student_id>/results/', StudentResultsStaffView.as_view(), name='student-results'),

    # ── Completions ─────────────────────────────────────────────
    path('completions/',                    CompletionListView.as_view(),        name='completions'),

    # ── Certificates ────────────────────────────────────────────
    path('certificates/',                   CertificateListView.as_view(),       name='certificates'),
    path('certificates/issue/',             IssueCertificateView.as_view(),      name='cert-issue'),

    # ── Analytics (also consumed by Module 7) ───────────────────
    path('analytics/pass-rates/',           CohortPassRateView.as_view(),        name='analytics-pass-rates'),
    path('analytics/completion/',           CompletionSummaryView.as_view(),     name='analytics-completion'),
]