from django.contrib import admin
from .models import (
    FeeStructure, FeeItem, StudentLedger, LedgerEntry,
    Payment, Receipt, Waiver, HELBRecord, HELBDisbursement, MpesaC2BLog,
)


class FeeItemInline(admin.TabularInline):
    model  = FeeItem
    extra  = 1
    fields = ['fee_type', 'name', 'amount', 'frequency', 'is_mandatory', 'due_days']


@admin.register(FeeStructure)
class FeeStructureAdmin(admin.ModelAdmin):
    list_display  = ['programme', 'intake_month', 'intake_year', 'student_category', 'total_fees', 'is_active']
    list_filter   = ['intake_month', 'intake_year', 'student_category', 'is_active']
    search_fields = ['programme__name', 'programme__code']
    inlines       = [FeeItemInline]
    readonly_fields = ['created_by', 'created_at', 'updated_at']

    def save_model(self, request, obj, form, change):
        if not change:
            obj.created_by = request.user
        super().save_model(request, obj, form, change)


@admin.register(StudentLedger)
class StudentLedgerAdmin(admin.ModelAdmin):
    list_display  = ['student', 'status', 'total_charged', 'total_paid', 'total_waived', 'balance_display']
    list_filter   = ['status', 'student_category']
    search_fields = ['student__admission_number', 'student__user__first_name', 'student__user__last_name']
    readonly_fields = ['total_charged', 'total_paid', 'total_waived', 'created_at', 'updated_at']


@admin.register(LedgerEntry)
class LedgerEntryAdmin(admin.ModelAdmin):
    """Read-only. Financial records must never be edited or deleted."""
    list_display  = ['ledger', 'entry_type', 'amount', 'balance_before', 'balance_after', 'created_by', 'created_at']
    list_filter   = ['entry_type', 'created_at']
    search_fields = ['ledger__student__admission_number', 'reference', 'description']
    readonly_fields = ['__all__']

    def has_add_permission(self, request):
        return False  # Never add manually — always through views

    def has_change_permission(self, request, obj=None):
        return False  # Immutable

    def has_delete_permission(self, request, obj=None):
        return False  # Never delete financial records


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display  = ['ledger', 'payment_method', 'amount', 'payment_date', 'status', 'mpesa_code', 'recorded_by']
    list_filter   = ['payment_method', 'payment_source', 'status', 'payment_date']
    search_fields = ['ledger__student__admission_number', 'mpesa_code', 'cheque_number', 'bank_slip_number']
    readonly_fields = ['recorded_by', 'created_at', 'updated_at']


@admin.register(Receipt)
class ReceiptAdmin(admin.ModelAdmin):
    list_display  = ['receipt_number', 'payment', 'issued_by', 'issued_at', 'is_void']
    list_filter   = ['is_void', 'issued_at']
    search_fields = ['receipt_number', 'payment__ledger__student__admission_number']
    readonly_fields = ['receipt_number', 'issued_at', 'issued_by']

    def has_delete_permission(self, request, obj=None):
        return False  # Receipts cannot be deleted — void them instead


@admin.register(Waiver)
class WaiverAdmin(admin.ModelAdmin):
    list_display  = ['ledger', 'waiver_type', 'amount', 'status', 'requested_by', 'authorised_by', 'created_at']
    list_filter   = ['waiver_type', 'status', 'academic_year']
    search_fields = ['ledger__student__admission_number', 'description']
    readonly_fields = ['requested_by', 'authorised_by', 'authorised_at', 'created_at']


@admin.register(HELBRecord)
class HELBRecordAdmin(admin.ModelAdmin):
    list_display  = ['student', 'academic_year', 'loan_type', 'status', 'approved_amount', 'total_disbursed', 'pending_disbursement']
    list_filter   = ['status', 'loan_type', 'academic_year']
    search_fields = ['student__admission_number', 'helb_ref_number', 'student__user__first_name']


@admin.register(MpesaC2BLog)
class MpesaC2BLogAdmin(admin.ModelAdmin):
    list_display  = ['trans_id', 'trans_amount', 'bill_ref_number', 'msisdn', 'status', 'received_at']
    list_filter   = ['status', 'received_at']
    search_fields = ['trans_id', 'bill_ref_number', 'msisdn']
    readonly_fields = [f.name for f in MpesaC2BLog._meta.get_fields() if hasattr(f, 'name')]

    def has_add_permission(self, request):
        return False  # Raw Safaricom logs — never add manually

    def has_change_permission(self, request, obj=None):
        return False  # Immutable logs

    def has_delete_permission(self, request, obj=None):
        return False  # Never delete M-Pesa logs — needed for dispute resolution