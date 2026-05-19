from django.urls import path
from .views import StudentTimetableSummaryView

urlpatterns = [
    path('my-timetable/', StudentTimetableSummaryView.as_view(), name='student-timetable'),
]
