from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import WorkshopViewSet, EquipmentViewSet, PracticalSessionViewSet

router = DefaultRouter()
router.register(r'workshops', WorkshopViewSet)
router.register(r'equipment', EquipmentViewSet)
router.register(r'sessions', PracticalSessionViewSet)

urlpatterns = [
    path('', include(router.urls)),
]
