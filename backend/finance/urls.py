from django.urls import path
from .views import FinanceStatsView, MyLedgerView

urlpatterns = [
    path('stats/', FinanceStatsView.as_view(), name='finance-stats'),
    path('reports/collection/', FinanceStatsView.as_view(), name='collection-report'),
    path('my-ledger/', MyLedgerView.as_view(), name='my-ledger'),
]
