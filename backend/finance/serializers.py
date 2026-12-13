"""
finance/serializers.py — SmartTVET Module 5

Role-scoped serializers:
  Students get balance + receipt info only — no internal notes, no who recorded what
  Finance Officers get full detail
  Principal gets aggregated reports
"""

from rest_framework import serializers
from .models import (
    FeeStructure, FeeItem, StudentLedger, LedgerEntry,
    Payment, Receipt, Waiver, HELBRecord, HELBDisbursement, MpesaC2BLog,
)


# ── Fee Structure ─────────────────────────────────────────────

class FeeItemSerializer(serializers.ModelSerializer):
    fee_type_display  = serializers.CharField(source='get_fee_type_display', read_only=True)
    frequency_display = serializers.CharField(source='get_frequency_display', read_only=True)

    class Meta:
        model  = FeeItem
        fields = [
            'id', 'fee_type', 'fee_type_display', 'name',
            'amount', 'frequency', 'frequency_display',
            'is_mandatory', 'due_days', 'notes',
        ]


class FeeStructureSerializer(serializers.ModelSerializer):
    items             = FeeItemSerializer(many=True, read_only=True)
    programme_name    = serializers.CharField(source='programme.name', read_only=True)
    programme_code    = serializers.CharField(source='programme.code', read_only=True)
    total_fees        = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    registration_fee  = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    intake_label      = serializers.CharField(read_only=True)
    created_by_name   = serializers.CharField(source='created_by.full_name', read_only=True)
    category_display  = serializers.CharField(source='get_student_category_display', read_only=True)

    class Meta:
        model  = FeeStructure
        fields = [
            'id', 'programme', 'programme_name', 'programme_code',
            'intake_month', 'intake_year', 'intake_label', 'academic_year',
            'student_category', 'category_display',
            'total_fees', 'registration_fee',
            'is_active', 'notes', 'items',
            'created_by', 'created_by_name', 'created_at',
        ]
        read_only_fields = ['created_by', 'created_at']


class FeeStructureCreateSerializer(serializers.ModelSerializer):
    items = FeeItemSerializer(many=True, required=False)

    class Meta:
        model  = FeeStructure
        fields = [
            'programme', 'intake_month', 'intake_year', 'academic_year',
            'student_category', 'is_active', 'notes', 'items',
        ]

    def create(self, validated_data):
        items_data = validated_data.pop('items', [])
        structure  = FeeStructure.objects.create(**validated_data)
        for item in items_data:
            FeeItem.objects.create(structure=structure, **item)
        return structure


# ── Ledger — Student-facing (limited view) ────────────────────

class LedgerEntrySummarySerializer(serializers.ModelSerializer):
    """Student-safe: no internal notes, no who-recorded-it."""
    entry_type_display = serializers.CharField(source='get_entry_type_display', read_only=True)

    class Meta:
        model  = LedgerEntry
        fields = [
            'id', 'entry_type', 'entry_type_display',
            'amount', 'description', 'reference',
            'balance_before', 'balance_after', 'created_at',
        ]


class LedgerEntryFullSerializer(serializers.ModelSerializer):
    """Full detail — Finance Officers and Principal only."""
    entry_type_display = serializers.CharField(source='get_entry_type_display', read_only=True)
    created_by_name    = serializers.CharField(source='created_by.full_name', read_only=True)

    class Meta:
        model  = LedgerEntry
        fields = [
            'id', 'entry_type', 'entry_type_display',
            'amount', 'description', 'reference',
            'balance_before', 'balance_after',
            'created_by', 'created_by_name',
            'ip_address', 'created_at',
            'payment', 'waiver', 'helb_record',
        ]


class StudentLedgerSerializer(serializers.ModelSerializer):
    """Student-facing ledger view."""
    balance           = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    balance_display   = serializers.CharField(read_only=True)
    is_clear          = serializers.BooleanField(read_only=True)
    status_display    = serializers.CharField(source='get_status_display', read_only=True)
    entries           = LedgerEntrySummarySerializer(many=True, read_only=True)
    programme_name    = serializers.SerializerMethodField()
    intake_label      = serializers.SerializerMethodField()

    def get_programme_name(self, obj):
        try:
            return obj.student.enrollments.filter(status='ENROLLED').first().programme.name
        except Exception:
            return None

    def get_intake_label(self, obj):
        labels = {'JAN':'January','MAR':'March','JUL':'July','SEP':'September'}
        m = obj.student.intake_month
        y = obj.student.intake_year
        return f"{labels.get(m, m)} {y}"

    class Meta:
        model  = StudentLedger
        fields = [
            'id', 'status', 'status_display',
            'student_category',
            'total_charged', 'total_paid', 'total_waived',
            'balance', 'balance_display', 'is_clear',
            'programme_name', 'intake_label',
            'entries',
        ]


class StudentLedgerStaffSerializer(serializers.ModelSerializer):
    """Staff-facing ledger — full detail including internal notes."""
    balance           = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    balance_display   = serializers.CharField(read_only=True)
    is_clear          = serializers.BooleanField(read_only=True)
    status_display    = serializers.CharField(source='get_status_display', read_only=True)
    entries           = LedgerEntryFullSerializer(many=True, read_only=True)
    student_name      = serializers.CharField(source='student.user.full_name', read_only=True)
    admission_number  = serializers.CharField(source='student.admission_number', read_only=True)
    managed_by_name   = serializers.CharField(source='managed_by.full_name', read_only=True)
    programme_name    = serializers.SerializerMethodField()

    def get_programme_name(self, obj):
        try:
            return obj.student.enrollments.filter(status='ENROLLED').first().programme.name
        except Exception:
            return None

    class Meta:
        model  = StudentLedger
        fields = [
            'id', 'student', 'student_name', 'admission_number',
            'fee_structure', 'student_category',
            'status', 'status_display',
            'total_charged', 'total_paid', 'total_waived',
            'balance', 'balance_display', 'is_clear',
            'managed_by', 'managed_by_name',
            'programme_name', 'notes',
            'entries', 'created_at', 'updated_at',
        ]


# ── Payments ──────────────────────────────────────────────────

class PaymentListSerializer(serializers.ModelSerializer):
    """Compact — for listing payments."""
    method_display  = serializers.CharField(source='get_payment_method_display', read_only=True)
    status_display  = serializers.CharField(source='get_status_display', read_only=True)
    recorded_by_name= serializers.CharField(source='recorded_by.full_name', read_only=True)
    student_name    = serializers.CharField(source='ledger.student.user.full_name', read_only=True)
    admission_number= serializers.CharField(source='ledger.student.admission_number', read_only=True)
    receipt_number  = serializers.SerializerMethodField()

    def get_receipt_number(self, obj):
        try:
            return obj.receipt.receipt_number
        except Exception:
            return None

    class Meta:
        model  = Payment
        fields = [
            'id', 'ledger', 'student_name', 'admission_number',
            'payment_method', 'method_display',
            'amount', 'payment_date', 'status', 'status_display',
            'mpesa_code', 'bank_slip_number', 'cheque_number',
            'recorded_by_name', 'receipt_number', 'created_at',
        ]


class PaymentCreateSerializer(serializers.ModelSerializer):
    """For Finance Officers recording a new payment."""

    class Meta:
        model  = Payment
        fields = [
            'ledger', 'payment_method', 'amount', 'payment_date',
            # M-Pesa
            'mpesa_code', 'mpesa_phone', 'paybill_number', 'account_reference',
            # Bank
            'bank_name', 'bank_branch', 'cheque_number', 'bank_slip_number',
            # Bursary / Sponsorship
            'sponsor_name', 'sponsor_ref',
            'notes',
        ]

    def validate_mpesa_code(self, value):
        if value:
            # Prevent duplicate M-Pesa codes
            if Payment.objects.filter(mpesa_code=value).exists():
                raise serializers.ValidationError(
                    f"M-Pesa code {value} has already been recorded. Check for duplicates."
                )
        return value

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError("Payment amount must be greater than zero.")
        return value


class PaymentDetailSerializer(serializers.ModelSerializer):
    method_display   = serializers.CharField(source='get_payment_method_display', read_only=True)
    source_display   = serializers.CharField(source='get_payment_source_display', read_only=True)
    status_display   = serializers.CharField(source='get_status_display', read_only=True)
    recorded_by_name = serializers.CharField(source='recorded_by.full_name', read_only=True)
    verified_by_name = serializers.CharField(source='verified_by.full_name', read_only=True)
    student_name     = serializers.CharField(source='ledger.student.user.full_name', read_only=True)
    admission_number = serializers.CharField(source='ledger.student.admission_number', read_only=True)
    receipt          = serializers.SerializerMethodField()

    def get_receipt(self, obj):
        try:
            r = obj.receipt
            return {'receipt_number': r.receipt_number, 'issued_at': r.issued_at}
        except Exception:
            return None

    class Meta:
        model  = Payment
        fields = '__all__'


# ── Receipts ──────────────────────────────────────────────────

class ReceiptSerializer(serializers.ModelSerializer):
    payment_amount   = serializers.DecimalField(source='payment.amount', max_digits=10, decimal_places=2, read_only=True)
    payment_method   = serializers.CharField(source='payment.get_payment_method_display', read_only=True)
    payment_date     = serializers.DateField(source='payment.payment_date', read_only=True)
    mpesa_code       = serializers.CharField(source='payment.mpesa_code', read_only=True)
    student_name     = serializers.CharField(source='payment.ledger.student.user.full_name', read_only=True)
    admission_number = serializers.CharField(source='payment.ledger.student.admission_number', read_only=True)
    programme_name   = serializers.SerializerMethodField()
    balance_after    = serializers.SerializerMethodField()
    issued_by_name   = serializers.CharField(source='issued_by.full_name', read_only=True)

    def get_programme_name(self, obj):
        try:
            return obj.payment.ledger.student.enrollments.filter(
                status='ENROLLED'
            ).first().programme.name
        except Exception:
            return None

    def get_balance_after(self, obj):
        try:
            return obj.payment.ledger_entry.balance_after
        except Exception:
            return None

    class Meta:
        model  = Receipt
        fields = [
            'id', 'receipt_number', 'is_void', 'void_reason',
            'student_name', 'admission_number', 'programme_name',
            'payment_amount', 'payment_method', 'payment_date', 'mpesa_code',
            'balance_after', 'issued_by_name', 'issued_at',
        ]


# ── Waivers ───────────────────────────────────────────────────

class WaiverSerializer(serializers.ModelSerializer):
    waiver_type_display   = serializers.CharField(source='get_waiver_type_display', read_only=True)
    status_display        = serializers.CharField(source='get_status_display', read_only=True)
    requested_by_name     = serializers.CharField(source='requested_by.full_name', read_only=True)
    authorised_by_name    = serializers.CharField(source='authorised_by.full_name', read_only=True)
    student_name          = serializers.CharField(source='ledger.student.user.full_name', read_only=True)
    admission_number      = serializers.CharField(source='ledger.student.admission_number', read_only=True)

    class Meta:
        model  = Waiver
        fields = [
            'id', 'ledger', 'student_name', 'admission_number',
            'waiver_type', 'waiver_type_display',
            'amount', 'description', 'supporting_doc',
            'status', 'status_display',
            'requested_by', 'requested_by_name',
            'authorised_by', 'authorised_by_name', 'authorised_at',
            'rejection_reason', 'academic_year', 'created_at',
        ]
        read_only_fields = ['requested_by', 'authorised_by', 'authorised_at', 'created_at']


# ── HELB ──────────────────────────────────────────────────────

class HELBDisbursementSerializer(serializers.ModelSerializer):
    recorded_by_name = serializers.CharField(source='recorded_by.full_name', read_only=True)

    class Meta:
        model  = HELBDisbursement
        fields = [
            'id', 'amount', 'disbursement_date',
            'helb_batch_ref', 'recorded_by_name', 'notes', 'created_at',
        ]


class HELBRecordSerializer(serializers.ModelSerializer):
    disbursements        = HELBDisbursementSerializer(many=True, read_only=True)
    status_display       = serializers.CharField(source='get_status_display', read_only=True)
    loan_type_display    = serializers.CharField(source='get_loan_type_display', read_only=True)
    pending_disbursement = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    student_name         = serializers.CharField(source='student.user.full_name', read_only=True)
    admission_number     = serializers.CharField(source='student.admission_number', read_only=True)

    class Meta:
        model  = HELBRecord
        fields = [
            'id', 'student', 'student_name', 'admission_number',
            'academic_year', 'loan_type', 'loan_type_display',
            'status', 'status_display',
            'helb_ref_number',
            'applied_amount', 'approved_amount', 'total_disbursed',
            'pending_disbursement',
            'application_date', 'approval_date',
            'disbursements', 'notes',
        ]


# ── M-Pesa C2B Log ────────────────────────────────────────────

class MpesaC2BLogSerializer(serializers.ModelSerializer):
    """For Finance Officer's manual reconciliation view."""
    status_display     = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model  = MpesaC2BLog
        fields = [
            'id', 'trans_id', 'trans_amount', 'trans_time',
            'bill_ref_number', 'msisdn',
            'first_name', 'middle_name', 'last_name',
            'status', 'status_display',
            'matched_payment', 'matched_student',
            'processing_error', 'received_at', 'processed_at',
        ]
        read_only_fields = fields


class MpesaC2BCallbackSerializer(serializers.Serializer):
    """Validates the incoming Safaricom C2B payload."""
    TransactionType    = serializers.CharField(max_length=50, default='')
    TransID            = serializers.CharField(max_length=30)
    TransTime          = serializers.CharField(max_length=20, default='')
    TransAmount        = serializers.DecimalField(max_digits=10, decimal_places=2)
    BusinessShortCode  = serializers.CharField(max_length=20, default='')
    BillRefNumber      = serializers.CharField(max_length=100, default='')
    InvoiceNumber      = serializers.CharField(max_length=100, default='')
    OrgAccountBalance  = serializers.DecimalField(max_digits=12, decimal_places=2, default=0)
    MSISDN             = serializers.CharField(max_length=20, default='')
    FirstName          = serializers.CharField(max_length=100, default='')
    MiddleName         = serializers.CharField(max_length=100, default='')
    LastName           = serializers.CharField(max_length=100, default='')