from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import WorkshopViewSet, EquipmentViewSet, PracticalSessionViewSet
from .management_views import AssetDetailView, AssetListView, FaultListView, LessonListView, LinkLessonView, ResolveFaultView, SpaceDetailView, SpaceListView

router = DefaultRouter()
router.register(r'workshops', WorkshopViewSet)
router.register(r'equipment', EquipmentViewSet)
router.register(r'sessions', PracticalSessionViewSet)

urlpatterns = [
    path('spaces/', SpaceListView.as_view()),
    path('spaces/<int:pk>/', SpaceDetailView.as_view()),
    path('assets/', AssetListView.as_view()),
    path('assets/<int:pk>/', AssetDetailView.as_view()),
    path('faults/', FaultListView.as_view()),
    path('faults/<int:pk>/resolve/', ResolveFaultView.as_view()),
    path('timetable-lessons/', LessonListView.as_view()),
    path('timetable-lessons/<int:pk>/link/', LinkLessonView.as_view()),
    path('', include(router.urls)),
]
