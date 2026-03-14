# alumni/urls.py
from django.urls import path
from .views import (
    MyAlumniProfileView, MyEmploymentHistoryView,
    MyEducationView, MyStoryView,
    AlumniListView, AlumniDetailView,
    AlumniStoriesView, ReviewStoryView,
    TVETAReportView, ProgrammeOutcomesView, AIStorySummaryView,
)

urlpatterns = [
    # ── Alumni self-service ──────────────────────────────────
    path('my-profile/',                     MyAlumniProfileView.as_view(),       name='my-alumni-profile'),
    path('my-profile/history/',             MyEmploymentHistoryView.as_view(),   name='my-employment-history'),
    path('my-profile/education/',           MyEducationView.as_view(),           name='my-education'),
    path('my-story/',                       MyStoryView.as_view(),               name='my-story'),

    # ── Staff ────────────────────────────────────────────────
    path('',                                AlumniListView.as_view(),            name='alumni-list'),
    path('<int:pk>/',                       AlumniDetailView.as_view(),          name='alumni-detail'),
    path('stories/',                        AlumniStoriesView.as_view(),         name='alumni-stories'),
    path('stories/<int:pk>/review/',        ReviewStoryView.as_view(),           name='story-review'),

    # ── Reports ──────────────────────────────────────────────
    path('reports/tveta/',                  TVETAReportView.as_view(),           name='report-tveta'),
    path('reports/programmes/',             ProgrammeOutcomesView.as_view(),     name='report-programmes'),
    path('reports/ai-summary/',             AIStorySummaryView.as_view(),        name='report-ai-summary'),
]