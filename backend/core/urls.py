from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path('admin/', admin.site.urls),

    # Module 0 — Auth
    path('api/auth/', include('accounts.urls')),

    # Module 1 — Students & Programmes
    path('api/students/', include('students.urls')),
    path('api/programmes/', include('programmes.urls')),

    path('api/competency/',  include('competency.urls')),
    path('api/attendance/',  include('attendance.urls')),
    path('api/workshop/', include('workshop.urls')),
    # path('api/finance/',     include('finance.urls')),
    # path('api/assessment/',  include('assessment.urls')),
    # path('api/jobs/',        include('employment.urls')),
    # path('api/alumni/',      include('alumni.urls')),
    # path('api/ai/',          include('ai_engine.urls')),

] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)