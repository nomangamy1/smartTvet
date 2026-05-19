from django.urls import path
from rest_framework_simplejwt.views import TokenObtainPairView
from .serializers import EmailTokenObtainPairSerializer
from . import views

urlpatterns = [
    path('login/', TokenObtainPairView.as_view(serializer_class=EmailTokenObtainPairSerializer), name='token_obtain_pair'),
    path('me/', views.UserMeView.as_view(), name='user-me'),
    path('logout/', views.LogoutView.as_view(), name='logout'),
    path('dashboard/', views.DashboardSummaryView.as_view(), name='dashboard'),
]
