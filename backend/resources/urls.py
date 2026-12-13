from django.urls import path
from .views import (
    ResourceListCreateView, ResourceDetailView,
    ResourcesByUnitView, ResourceCommentsView,
    MarkAnswerView, MyUnitResourcesView, TeachingOptionsView, ResourceFileView,
)

urlpatterns = [
    path('',                                ResourceListCreateView.as_view(), name='resource-list'),
    path('my-units/',                       MyUnitResourcesView.as_view(),    name='my-unit-resources'),
    path('teaching-options/',               TeachingOptionsView.as_view(),   name='resource-teaching-options'),
    path('unit/<int:unit_id>/',             ResourcesByUnitView.as_view(),    name='resources-by-unit'),
    path('<int:pk>/',                       ResourceDetailView.as_view(),     name='resource-detail'),
    path('<int:pk>/file/',                  ResourceFileView.as_view(),       name='resource-file'),
    path('<int:pk>/comments/',              ResourceCommentsView.as_view(),   name='resource-comments'),
    path('comments/<int:pk>/mark-answer/', MarkAnswerView.as_view(),         name='mark-answer'),
]
