from django.urls import path

from .interaction_views import AdvisorUsageView, ConversationDetailView, ConversationListView, DisabledAdvisorView

urlpatterns = [
    path('advisor/', DisabledAdvisorView.as_view(), name='ai-advisor'),
    path('conversations/', ConversationListView.as_view(), name='ai-conversations'),
    path('conversations/<int:pk>/', ConversationDetailView.as_view(), name='ai-conversation-detail'),
    path('usage/', AdvisorUsageView.as_view(), name='ai-usage'),
]
