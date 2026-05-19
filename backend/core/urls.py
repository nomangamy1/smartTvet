from django.urls import path
from accounts.serializers import EmailTokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path("api/auth/login/", TokenObtainPairView.as_view(serializer_class=EmailTokenObtainPairSerializer), name="token_obtain_pair"),
    path("api/auth/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("api/students/", include("students.urls")),
    path('', lambda r: __import__('django.shortcuts').shortcuts.redirect('admin/', permanent=False)),
    path('admin/', admin.site.urls),

    # ── Auth ─────────────────────────────────────────────────
    path('api/auth/',        include('accounts.urls')),

    # ── Module 1 — Student Registration + AI Placement ───────
    path('api/students/',    include('students.urls')),
    path('api/programmes/',  include('programmes.urls')),

    # ── Module 2 — CBET Competency Tracker ───────────────────
    path('api/competency/',  include('competency.urls')),

    # ── Module 3 — Smart Attendance & Dropout Risk ────────────
    path('api/attendance/',  include('attendance.urls')),

    # ── Module 4 — Workshop & Equipment Intelligence ──────────
    path('api/workshop/',    include('workshop.urls')),

    # ── Module 5 — Finance & Fee Management ──────────────────
    path('api/finance/',     include('finance.urls')),

    # ── Module 6 — CDACC Assessment & Certificates ───────────
    path('api/assessment/',  include('assessment.urls')),

    # ── Module 7 — AI Analytics Dashboard ────────────────────
    path('api/analytics/',   include('analytics.urls')),

    # ── Module 8 — AI Job Matching ────────────────────────────
    path('api/employment/',  include('employment.urls')),

    # ── Module 9 — Alumni Tracking ───────────────────────────
    path('api/attachment/',  include('attachment.urls')),
    path('api/knowledge/', include('knowledge.urls')),
    path('api/resources/', include('resources.urls')),
    path('api/alumni/',      include('alumni.urls')),

    # ── AI Advisor Proxy ──────────────────────────────────────
    path('api/ai/',          include('ai_engine.urls')),

] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)