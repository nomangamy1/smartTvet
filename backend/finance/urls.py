from django.urls import path
from . import views

urlpatterns = [
    # Fee Structures
    path('fee-structures/', views.FeeStructureListCreateView.as_view(), name='fee-structure-list'),
    path('fee-structures/<int:pk>/', views.FeeStructureDetailView.as_view(), name='fee-structure-detail'),
    
    # Ledgers
    path('my-ledger/', views.MyLedgerView.as_view(), name='my-ledger'),
    path('ledgers/', views.LedgerListView.as_view(), name='ledger-list'),
    path('ledgers/<int:pk>/', views.LedgerDetailView.as_view(), name='ledger-detail'),
    path('ledgers/<int:pk>/activate/', views.ActivateStudentView.as_view(), name='student-activate'),
    path('ledgers/<int:pk>/invoice/', views.InvoiceStudentView.as_view(), name='student-invoice'),
    
    # Payments & Receipts
    path('payments/', views.PaymentListView.as_view(), name='payment-list'),
    path('payments/record/', views.RecordPaymentView.as_view(), name='payment-record'),
    path('payments/<int:pk>/', views.PaymentDetailView.as_view(), name='payment-detail'),
    path('receipts/', views.ReceiptListView.as_view(), name='receipt-list'),
    path('receipts/<int:pk>/', views.ReceiptDetailView.as_view(), name='receipt-detail'),
    
    # Waivers
    path('waivers/', views.WaiverListCreateView.as_view(), name='waiver-list'),
    path('waivers/<int:pk>/authorise/', views.AuthoriseWaiverView.as_view(), name='waiver-authorise'),
    
    # HELB
    path('helb/', views.HELBRecordListCreateView.as_view(), name='helb-list'),
    path('helb/<int:pk>/', views.HELBRecordDetailView.as_view(), name='helb-detail'),
    path('helb/<int:pk>/disburse/', views.RecordHELBDisbursementView.as_view(), name='helb-disburse'),
    
    # M-Pesa
    path('mpesa/c2b-callback/', views.MpesaC2BCallbackView.as_view(), name='mpesa-c2b-callback'),
    path('mpesa/logs/', views.MpesaC2BLogListView.as_view(), name='mpesa-logs'),
    path('mpesa/logs/<int:pk>/reconcile/', views.ReconcileMpesaLogView.as_view(), name='mpesa-reconcile'),
]
