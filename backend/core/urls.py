from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path('admin/', admin.site.urls),

    # Auth (accounts)
    path('api/auth/',       include('accounts.urls')),

    # Module 1 — Student Registration
    path('api/students/',   include('students.urls')),
    path('api/programmes/', include('programmes.urls')),

    # Module 2 — Competency Tracker
    path('api/competency/', include('competency.urls')),

    # Module 3 — Attendance & Dropout Risk
    path('api/attendance/', include('attendance.urls')),

    # Module 4 — Workshop & Equipment
    path('api/workshop/',   include('workshop.urls')),

    # Module 5 — Finance & Fee Management
    path('api/finance/',    include('finance.urls')),
    path('api/employment/', include('employment.urls')),
    path('api/alumni/', include('alumni.urls')),

    path('api/analytics/',   include('analytics.urls')),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)