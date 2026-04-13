from django.urls import path
from .views import FinanceStatsView

urlpatterns = [
    path('stats/', FinanceStatsView.as_view(), name='finance-stats'),
    path('reports/collection/', FinanceStatsView.as_view(), name='collection-report'),
]
