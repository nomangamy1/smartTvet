from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import DepartmentViewSet, ProgrammeViewSet, IntakeGroupViewSet

router = DefaultRouter()
router.register(r'departments', DepartmentViewSet, basename='department')
router.register(r'programmes', ProgrammeViewSet, basename='programme')
router.register(r'intake-groups', IntakeGroupViewSet, basename='intake-group')

urlpatterns = [
    path('', include(router.urls)),
]
