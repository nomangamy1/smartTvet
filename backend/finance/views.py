"""
finance/views.py — SmartTVET Module 5

Strict role enforcement:
  STUDENT         → own balance + statement + receipts only
  REGISTRAR       → view all ledgers, all payments (read-only)
  FINANCE_OFFICER → record payments, manage waivers, HELB, activate students
  PRINCIPAL       → everything + waiver authorisation + reports
"""

from rest_framework import generics, status, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.db import transaction

from .models import (
    FeeStructure, FeeItem, StudentLedger, LedgerEntry,
    Payment, Receipt, Waiver, HELBRecord, HELBDisbursement, MpesaC2BLog,
)
from .serializers import (
    FeeStructureSerializer, FeeStructureCreateSerializer,
    StudentLedgerSerializer, StudentLedgerStaffSerializer,
    LedgerEntryFullSerializer,
    PaymentListSerializer, PaymentCreateSerializer, PaymentDetailSerializer,
    ReceiptSerializer,
    WaiverSerializer,
    HELBRecordSerializer, HELBDisbursementSerializer,
    MpesaC2BLogSerializer, MpesaC2BCallbackSerializer,
)


# ─────────────────────────────────────────────────────────────
# Permission classes
# ─────────────────────────────────────────────────────────────

class IsFinanceOrPrincipal(permissions.BasePermission):
    """Can record payments, manage waivers, activate students."""
    ALLOWED = ['FINANCE_OFFICER', 'PRINCIPAL', 'DEPUTY_PRINCIPAL']

    def has_permission(self, request, view):
        return (
            request.user.is_authenticated and
            request.user.role and
            request.user.role.name in self.ALLOWED
        )


class CanViewFinance(permissions.BasePermission):
    """Can VIEW financial data — Finance, Principal, Registrar."""
    ALLOWED = ['FINANCE_OFFICER', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR']

    def has_permission(self, request, view):
        return (
            request.user.is_authenticated and
            request.user.role and
            request.user.role.name in self.ALLOWED
        )


class IsPrincipal(permissions.BasePermission):
    """Principal-only — waiver authorisation, full reports, exports."""
    ALLOWED = ['PRINCIPAL', 'DEPUTY_PRINCIPAL']

    def has_permission(self, request, view):
        return (
            request.user.is_authenticated and
            request.user.role and
            request.user.role.name in self.ALLOWED
        )


# ─────────────────────────────────────────────────────────────
# Internal helpers
# ─────────────────────────────────────────────────────────────

def _role(user):
    return user.role.name if user.role else None


def _get_client_ip(request):
    x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded_for:
        return x_forwarded_for.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR')


def _write_ledger_entry(ledger, entry_type, amount, description,
                        reference='', created_by=None, ip=None,
                        payment=None, waiver=None, helb_record=None):
    """
    Core function for writing an immutable LedgerEntry.
    Captures balance_before and balance_after at write time.
    Updates ledger cached totals after writing.
    """
    balance_before = ledger.balance
    # Credits reduce balance, debits increase it
    credit_types = {'PAYMENT', 'WAIVER', 'BURSARY', 'HELB', 'REFUND', 'SPONSORSHIP'}
    if entry_type in credit_types:
        balance_after = balance_before - amount
    else:
        balance_after = balance_before + amount

    # Use Django's base manager to bypass AppendOnlyManager for creation
    entry = LedgerEntry.__class__.__base__.objects.using('default').create if False else None

    # Direct model creation (bypasses our custom manager's update/delete restrictions)
    entry = LedgerEntry(
        ledger=ledger,
        entry_type=entry_type,
        amount=amount,
        description=description,
        reference=reference,
        balance_before=balance_before,
        balance_after=balance_after,
        created_by=created_by,
        ip_address=ip,
        payment=payment,
        waiver=waiver,
        helb_record=helb_record,
    )
    # Call parent save directly to bypass our custom save restriction
    super(LedgerEntry, entry).save()

    # Refresh cached totals on the ledger
    ledger.refresh_totals()
    return entry


# ─────────────────────────────────────────────────────────────
# Fee Structures
# ─────────────────────────────────────────────────────────────

class FeeStructureListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/finance/fee-structures/    — all staff can view
    POST /api/finance/fee-structures/    — Finance Officer / Principal only
    """
    permission_classes = [CanViewFinance]

    def get_serializer_class(self):
        return FeeStructureCreateSerializer if self.request.method == 'POST' else FeeStructureSerializer

    def get_queryset(self):
        qs = FeeStructure.objects.select_related(
            'programme', 'created_by'
        ).prefetch_related('items')

        programme = self.request.query_params.get('programme')
        if programme:
            qs = qs.filter(programme_id=programme)
        intake = self.request.query_params.get('intake')
        if intake:
            qs = qs.filter(intake_month=intake.upper())
        year = self.request.query_params.get('year')
        if year:
            qs = qs.filter(intake_year=year)
        active = self.request.query_params.get('active')
        if active:
            qs = qs.filter(is_active=True)

        return qs

    def perform_create(self, serializer):
        if _role(self.request.user) not in ['FINANCE_OFFICER', 'PRINCIPAL', 'DEPUTY_PRINCIPAL']:
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Only Finance Officers can create fee structures.")
        serializer.save(created_by=self.request.user)


class FeeStructureDetailView(generics.RetrieveUpdateAPIView):
    """GET/PUT /api/finance/fee-structures/<id>/"""
    serializer_class   = FeeStructureSerializer
    permission_classes = [CanViewFinance]
    queryset           = FeeStructure.objects.select_related('programme').prefetch_related('items')


# ─────────────────────────────────────────────────────────────
# Student Ledger
# ─────────────────────────────────────────────────────────────

class MyLedgerView(APIView):
    """
    GET /api/finance/my-ledger/

    Student views their own balance and statement.
    Shows: balance, status, entries (no internal notes).
    Does NOT show: who recorded payments, IP addresses, internal notes.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        try:
            from students.models import StudentProfile
            profile = StudentProfile.objects.get(user=request.user)
            ledger  = StudentLedger.objects.prefetch_related('entries').get(student=profile)
        except Exception:
            return Response(
                {'error': 'No fee account found. Contact the Finance Office.'},
                status=status.HTTP_404_NOT_FOUND
            )
        serializer = StudentLedgerSerializer(ledger)
        return Response(serializer.data)


class LedgerListView(generics.ListAPIView):
    """
    GET /api/finance/ledgers/

    Finance Officer / Registrar / Principal — all student ledgers.
    Supports search, filtering by status, programme, intake.
    """
    serializer_class   = StudentLedgerStaffSerializer
    permission_classes = [CanViewFinance]

    def get_queryset(self):
        qs = StudentLedger.objects.select_related(
            'student__user', 'fee_structure__programme', 'managed_by'
        ).prefetch_related('entries')

        status_filter = self.request.query_params.get('status')
        if status_filter:
            qs = qs.filter(status=status_filter.upper())

        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(
                student__admission_number__icontains=search
            ) | qs.filter(
                student__user__first_name__icontains=search
            ) | qs.filter(
                student__user__last_name__icontains=search
            )

        intake = self.request.query_params.get('intake')
        if intake:
            qs = qs.filter(student__intake_month=intake.upper())

        year = self.request.query_params.get('year')
        if year:
            qs = qs.filter(student__intake_year=year)

        defaulters = self.request.query_params.get('defaulters')
        if defaulters:
            qs = qs.filter(status__in=['DEFAULTER', 'SUSPENDED'])

        return qs.order_by('-student__created_at')


class LedgerDetailView(generics.RetrieveAPIView):
    """GET /api/finance/ledgers/<id>/"""
    serializer_class   = StudentLedgerStaffSerializer
    permission_classes = [CanViewFinance]
    queryset           = StudentLedger.objects.select_related(
        'student__user', 'fee_structure__programme', 'managed_by'
    ).prefetch_related('entries')


class ActivateStudentView(APIView):
    """
    POST /api/finance/ledgers/<id>/activate/

    Finance Officer manually activates a student after confirming payment.
    Generates the admission number and sets StudentProfile.status = ACTIVE.

    Body: { "notes": "Registration fee confirmed, KES 5000 paid" }
    """
    permission_classes = [IsFinanceOrPrincipal]

    def post(self, request, pk):
        ledger  = get_object_or_404(StudentLedger, pk=pk)
        student = ledger.student

        if student.admission_number:
            return Response(
                {'error': f'Student already activated. Admission number: {student.admission_number}'},
                status=status.HTTP_400_BAD_REQUEST
            )

        with transaction.atomic():
            admission_number = student.generate_admission_number(student.intake_year)
            student.admission_number = admission_number
            student.status = 'ACTIVE'
            student.save(update_fields=['admission_number', 'status'])

            ledger.managed_by = request.user
            notes = request.data.get('notes', '')
            if notes:
                ledger.notes = notes
            ledger.save(update_fields=['managed_by', 'notes', 'updated_at'])

        return Response({
            'message':          f'Student activated successfully.',
            'admission_number': admission_number,
            'student_name':     student.user.full_name,
        })


class InvoiceStudentView(APIView):
    """
    POST /api/finance/ledgers/<id>/invoice/

    Creates a fee invoice (DEBIT) on the student's ledger.
    Used when posting tuition, exam fees, or other charges.

    Body:
    {
      "fee_type": "TUITION",
      "amount": 35000,
      "description": "Term 1 Tuition Fee",
      "reference": "INV-2025-001"
    }
    """
    permission_classes = [IsFinanceOrPrincipal]

    def post(self, request, pk):
        ledger = get_object_or_404(StudentLedger, pk=pk)
        amount = request.data.get('amount')
        description = request.data.get('description', 'Fee Invoice')
        reference   = request.data.get('reference', '')

        if not amount or float(amount) <= 0:
            return Response({'error': 'Amount must be positive.'}, status=400)

        with transaction.atomic():
            entry = _write_ledger_entry(
                ledger=ledger,
                entry_type='INVOICE',
                amount=float(amount),
                description=description,
                reference=reference,
                created_by=request.user,
                ip=_get_client_ip(request),
            )

        return Response({
            'message':       'Invoice posted to ledger.',
            'balance_after': float(entry.balance_after),
            'entry_id':      entry.id,
        })


# ─────────────────────────────────────────────────────────────
# Payments
# ─────────────────────────────────────────────────────────────

class PaymentListView(generics.ListAPIView):
    """GET /api/finance/payments/ — Finance Officer / Registrar / Principal."""
    serializer_class   = PaymentListSerializer
    permission_classes = [CanViewFinance]

    def get_queryset(self):
        qs = Payment.objects.select_related(
            'ledger__student__user', 'recorded_by'
        )

        ledger = self.request.query_params.get('ledger')
        if ledger:
            qs = qs.filter(ledger_id=ledger)

        method = self.request.query_params.get('method')
        if method:
            qs = qs.filter(payment_method=method.upper())

        date_from = self.request.query_params.get('from')
        if date_from:
            qs = qs.filter(payment_date__gte=date_from)

        date_to = self.request.query_params.get('to')
        if date_to:
            qs = qs.filter(payment_date__lte=date_to)

        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(
                mpesa_code__icontains=search
            ) | qs.filter(
                ledger__student__admission_number__icontains=search
            )

        return qs.order_by('-payment_date', '-created_at')


class RecordPaymentView(APIView):
    """
    POST /api/finance/payments/record/

    Finance Officer records a payment. This:
      1. Creates Payment record
      2. Writes LedgerEntry (PAYMENT) — immutable
      3. Refreshes ledger balance
      4. Issues Receipt automatically
      5. Returns receipt number + new balance

    Body depends on payment_method — see PaymentCreateSerializer.
    """
    permission_classes = [IsFinanceOrPrincipal]

    def post(self, request):
        serializer = PaymentCreateSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            # 1. Create Payment
            payment = serializer.save(
                recorded_by=request.user,
                payment_source='MANUAL',
                status='VERIFIED',
            )

            # 2. Determine entry type from payment method
            method_to_entry = {
                'MPESA_PAYBILL':        'PAYMENT',
                'BANK_TRANSFER':        'PAYMENT',
                'CHEQUE':               'PAYMENT',
                'CASH':                 'PAYMENT',
                'COUNTY_BURSARY':       'SPONSORSHIP',
                'EMPLOYER_SPONSORSHIP': 'SPONSORSHIP',
                'HELB':                 'HELB',
            }
            entry_type = method_to_entry.get(payment.payment_method, 'PAYMENT')
            reference  = payment.mpesa_code or payment.cheque_number or payment.bank_slip_number or payment.sponsor_ref or f'PAY-{payment.id}'

            # 3. Write immutable LedgerEntry
            entry = _write_ledger_entry(
                ledger=payment.ledger,
                entry_type=entry_type,
                amount=float(payment.amount),
                description=f"{payment.get_payment_method_display()} payment",
                reference=reference,
                created_by=request.user,
                ip=_get_client_ip(request),
                payment=payment,
            )

            # 4. Issue receipt
            receipt = Receipt.objects.create(
                payment=payment,
                receipt_number=Receipt.generate_receipt_number(),
                issued_by=request.user,
            )

        return Response({
            'message':        'Payment recorded successfully.',
            'receipt_number': receipt.receipt_number,
            'amount_paid':    float(payment.amount),
            'balance_after':  float(entry.balance_after),
            'payment_id':     payment.id,
            'entry_id':       entry.id,
        }, status=status.HTTP_201_CREATED)


class PaymentDetailView(generics.RetrieveAPIView):
    """GET /api/finance/payments/<id>/"""
    serializer_class   = PaymentDetailSerializer
    permission_classes = [CanViewFinance]
    queryset           = Payment.objects.select_related('ledger__student__user', 'recorded_by', 'verified_by')


# ─────────────────────────────────────────────────────────────
# Receipts
# ─────────────────────────────────────────────────────────────

class ReceiptListView(generics.ListAPIView):
    """GET /api/finance/receipts/ — all staff or student's own receipts."""
    serializer_class   = ReceiptSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        role = _role(self.request.user)
        qs   = Receipt.objects.select_related(
            'payment__ledger__student__user',
            'payment__ledger__student__enrollments__programme',
            'issued_by'
        )

        if role == 'STUDENT':
            try:
                from students.models import StudentProfile
                profile = StudentProfile.objects.get(user=self.request.user)
                qs = qs.filter(payment__ledger__student=profile)
            except Exception:
                return Receipt.objects.none()

        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(receipt_number__icontains=search)

        return qs.order_by('-issued_at')


class ReceiptDetailView(generics.RetrieveAPIView):
    """GET /api/finance/receipts/<id>/"""
    serializer_class   = ReceiptSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        role = _role(self.request.user)
        qs   = Receipt.objects.select_related('payment__ledger__student__user', 'issued_by')
        if role == 'STUDENT':
            try:
                from students.models import StudentProfile
                profile = StudentProfile.objects.get(user=self.request.user)
                qs = qs.filter(payment__ledger__student=profile)
            except Exception:
                return Receipt.objects.none()
        return qs


# ─────────────────────────────────────────────────────────────
# Waivers
# ─────────────────────────────────────────────────────────────

class WaiverListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/finance/waivers/    — Finance Officer / Principal
    POST /api/finance/waivers/    — Finance Officer requests, Principal authorises
    """
    serializer_class   = WaiverSerializer
    permission_classes = [IsFinanceOrPrincipal]

    def get_queryset(self):
        qs = Waiver.objects.select_related(
            'ledger__student__user', 'requested_by', 'authorised_by'
        )
        status_filter = self.request.query_params.get('status')
        if status_filter:
            qs = qs.filter(status=status_filter.upper())
        return qs.order_by('-created_at')

    def perform_create(self, serializer):
        serializer.save(requested_by=self.request.user, status='PENDING')


class AuthoriseWaiverView(APIView):
    """
    POST /api/finance/waivers/<id>/authorise/
    Principal only. Approves and applies the waiver to the student's ledger.
    """
    permission_classes = [IsPrincipal]

    def post(self, request, pk):
        waiver = get_object_or_404(Waiver, pk=pk)

        if waiver.status != 'PENDING':
            return Response(
                {'error': f'Waiver is already {waiver.status}.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        action = request.data.get('action', 'approve').lower()

        if action == 'reject':
            waiver.status          = 'REJECTED'
            waiver.rejection_reason= request.data.get('reason', '')
            waiver.authorised_by   = request.user
            waiver.authorised_at   = timezone.now()
            waiver.save()
            return Response({'message': 'Waiver rejected.'})

        # Approve and apply
        with transaction.atomic():
            waiver.status       = 'APPLIED'
            waiver.authorised_by= request.user
            waiver.authorised_at= timezone.now()
            waiver.save()

            entry_type = 'BURSARY' if 'BURSARY' in waiver.waiver_type else 'WAIVER'
            _write_ledger_entry(
                ledger=waiver.ledger,
                entry_type=entry_type,
                amount=float(waiver.amount),
                description=f"{waiver.get_waiver_type_display()}: {waiver.description}",
                reference=f"WAIVER-{waiver.id}",
                created_by=request.user,
                ip=_get_client_ip(request),
                waiver=waiver,
            )

        return Response({
            'message':       f'Waiver of KES {waiver.amount:,.2f} applied to ledger.',
            'new_balance':   float(waiver.ledger.balance),
        })


# ─────────────────────────────────────────────────────────────
# HELB
# ─────────────────────────────────────────────────────────────

class HELBRecordListCreateView(generics.ListCreateAPIView):
    """GET/POST /api/finance/helb/"""
    serializer_class   = HELBRecordSerializer
    permission_classes = [IsFinanceOrPrincipal]

    def get_queryset(self):
        qs = HELBRecord.objects.select_related(
            'student__user'
        ).prefetch_related('disbursements')

        year = self.request.query_params.get('year')
        if year:
            qs = qs.filter(academic_year=year)

        status_filter = self.request.query_params.get('status')
        if status_filter:
            qs = qs.filter(status=status_filter.upper())

        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(
                student__admission_number__icontains=search
            ) | qs.filter(
                student__user__first_name__icontains=search
            )

        return qs.order_by('-academic_year')


class HELBRecordDetailView(generics.RetrieveUpdateAPIView):
    """GET/PUT /api/finance/helb/<id>/"""
    serializer_class   = HELBRecordSerializer
    permission_classes = [IsFinanceOrPrincipal]
    queryset           = HELBRecord.objects.select_related('student__user').prefetch_related('disbursements')


class RecordHELBDisbursementView(APIView):
    """
    POST /api/finance/helb/<id>/disburse/

    Records a HELB disbursement and credits the student's ledger.

    Body: { "amount": 15000, "disbursement_date": "2025-03-15", "helb_batch_ref": "HELB-B001-2025" }
    """
    permission_classes = [IsFinanceOrPrincipal]

    def post(self, request, pk):
        helb = get_object_or_404(HELBRecord, pk=pk)

        if helb.status in ['REJECTED']:
            return Response(
                {'error': 'Cannot disburse — HELB application was rejected.'},
                status=400
            )

        amount = request.data.get('amount')
        if not amount or float(amount) <= 0:
            return Response({'error': 'Amount must be positive.'}, status=400)

        disbursement_date = request.data.get('disbursement_date', timezone.now().date().isoformat())
        batch_ref         = request.data.get('helb_batch_ref', '')

        with transaction.atomic():
            # Record disbursement
            disbursement = HELBDisbursement.objects.create(
                helb_record      = helb,
                amount           = float(amount),
                disbursement_date= disbursement_date,
                helb_batch_ref   = batch_ref,
                recorded_by      = request.user,
            )

            # Update HELB record totals
            helb.total_disbursed = float(helb.total_disbursed) + float(amount)
            if helb.total_disbursed >= helb.approved_amount:
                helb.status = 'DISBURSED'
            else:
                helb.status = 'PARTIAL'
            helb.save(update_fields=['total_disbursed', 'status', 'updated_at'])

            # Credit student ledger
            try:
                ledger = helb.student.ledger
                _write_ledger_entry(
                    ledger=ledger,
                    entry_type='HELB',
                    amount=float(amount),
                    description=f"HELB Disbursement — {helb.academic_year}",
                    reference=batch_ref or f"HELB-{disbursement.id}",
                    created_by=request.user,
                    ip=_get_client_ip(request),
                    helb_record=helb,
                )
            except StudentLedger.DoesNotExist:
                pass  # Ledger not yet created — just record the HELB without crediting

        return Response({
            'message':          f'HELB disbursement of KES {float(amount):,.2f} recorded.',
            'total_disbursed':  float(helb.total_disbursed),
            'pending':          float(helb.pending_disbursement),
            'helb_status':      helb.status,
        })


# ─────────────────────────────────────────────────────────────
# M-Pesa C2B Webhook (Level 2 — Daraja)
# ─────────────────────────────────────────────────────────────

class MpesaC2BCallbackView(APIView):
    """
    POST /api/finance/mpesa/c2b-callback/

    Level 2 Daraja C2B endpoint.
    Safaricom posts here automatically when a student pays via paybill.

    Flow:
      1. Validate the payload (basic structure check)
      2. Save raw log immediately — never lose a transaction
      3. Try to match bill_ref_number to a student's admission number
      4. If matched: create Payment + LedgerEntry + Receipt
      5. If not matched: log as UNMATCHED — Finance Officer reconciles manually
      6. Return 200 to Safaricom (always — so they don't retry)

    Security: In production, validate Safaricom's IP whitelist before processing.
    The raw payload is ALWAYS saved first, before any processing.
    """
    permission_classes = []  # Safaricom doesn't send auth tokens — IP whitelisting in production

    def post(self, request):
        # Step 1: Validate basic structure
        serializer = MpesaC2BCallbackSerializer(data=request.data)
        if not serializer.is_valid():
            # Even for invalid payloads, save what we received
            MpesaC2BLog.objects.create(
                trans_id=request.data.get('TransID', f'INVALID-{timezone.now().timestamp()}'),
                raw_payload=request.data,
                status='FAILED',
                processing_error=str(serializer.errors),
            )
            return Response({'ResultCode': 0, 'ResultDesc': 'Accepted'})

        data = serializer.validated_data

        # Step 2: Check for duplicate (M-Pesa can retry)
        if MpesaC2BLog.objects.filter(trans_id=data['TransID']).exists():
            return Response({'ResultCode': 0, 'ResultDesc': 'Accepted'})

        # Step 3: Save raw log immediately
        log = MpesaC2BLog.objects.create(
            transaction_type    = data.get('TransactionType', ''),
            trans_id            = data['TransID'],
            trans_time          = data.get('TransTime', ''),
            trans_amount        = data['TransAmount'],
            business_short_code = data.get('BusinessShortCode', ''),
            bill_ref_number     = data.get('BillRefNumber', ''),
            invoice_number      = data.get('InvoiceNumber', ''),
            org_account_balance = data.get('OrgAccountBalance', 0),
            msisdn              = data.get('MSISDN', ''),
            first_name          = data.get('FirstName', ''),
            middle_name         = data.get('MiddleName', ''),
            last_name           = data.get('LastName', ''),
            raw_payload         = request.data,
            status              = 'RECEIVED',
        )

        # Step 4: Try to match to a student
        admission_number = data.get('BillRefNumber', '').strip().upper()
        try:
            from students.models import StudentProfile
            student = StudentProfile.objects.get(admission_number=admission_number)
            ledger  = student.ledger

            with transaction.atomic():
                # Create payment
                payment = Payment.objects.create(
                    ledger          = ledger,
                    payment_method  = 'MPESA_PAYBILL',
                    payment_source  = 'DARAJA_C2B',
                    amount          = data['TransAmount'],
                    payment_date    = timezone.now().date(),
                    status          = 'VERIFIED',
                    mpesa_code      = data['TransID'],
                    mpesa_phone     = data.get('MSISDN', ''),
                    paybill_number  = data.get('BusinessShortCode', ''),
                    account_reference = admission_number,
                )

                # Write ledger entry
                entry = _write_ledger_entry(
                    ledger=ledger,
                    entry_type='PAYMENT',
                    amount=float(data['TransAmount']),
                    description='M-Pesa Paybill payment (auto)',
                    reference=data['TransID'],
                    created_by=None,  # System-generated
                )

                # Issue receipt
                receipt = Receipt.objects.create(
                    payment=payment,
                    receipt_number=Receipt.generate_receipt_number(),
                    issued_by=None,
                )

                # Update log
                log.status          = 'PROCESSED'
                log.matched_payment = payment
                log.matched_student = student
                log.processed_at    = timezone.now()
                log.save()

        except (Exception) as e:
            log.status           = 'UNMATCHED'
            log.processing_error = str(e)
            log.processed_at     = timezone.now()
            log.save()

        # Always return 200 to Safaricom
        return Response({'ResultCode': 0, 'ResultDesc': 'Accepted'})


class MpesaC2BLogListView(generics.ListAPIView):
    """
    GET /api/finance/mpesa/logs/
    Finance Officer views C2B transaction log for manual reconciliation.
    """
    serializer_class   = MpesaC2BLogSerializer
    permission_classes = [IsFinanceOrPrincipal]

    def get_queryset(self):
        qs = MpesaC2BLog.objects.all()
        status_filter = self.request.query_params.get('status')
        if status_filter:
            qs = qs.filter(status=status_filter.upper())
        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(
                trans_id__icontains=search
            ) | qs.filter(
                bill_ref_number__icontains=search
            )
        return qs.order_by('-received_at')[:500]


class ReconcileMpesaLogView(APIView):
    """
    POST /api/finance/mpesa/logs/<id>/reconcile/

    Finance Officer manually matches an UNMATCHED C2B log to a student.
    Body: { "ledger_id": 42, "notes": "Student typed wrong admission number" }
    """
    permission_classes = [IsFinanceOrPrincipal]

    def post(self, request, pk):
        log = get_object_or_404(MpesaC2BLog, pk=pk, status='UNMATCHED')
        ledger_id = request.data.get('ledger_id')

        if not ledger_id:
            return Response({'error': 'ledger_id is required.'}, status=400)

        ledger = get_object_or_404(StudentLedger, pk=ledger_id)

        with transaction.atomic():
            payment = Payment.objects.create(
                ledger          = ledger,
                payment_method  = 'MPESA_PAYBILL',
                payment_source  = 'DARAJA_C2B',
                amount          = log.trans_amount,
                payment_date    = timezone.now().date(),
                status          = 'VERIFIED',
                mpesa_code      = log.trans_id,
                mpesa_phone     = log.msisdn,
                account_reference = log.bill_ref_number,
                recorded_by     = request.user,
                notes           = request.data.get('notes', 'Manually reconciled'),
            )

            _write_ledger_entry(
                ledger=ledger,
                entry_type='PAYMENT',
                amount=float(log.trans_amount),
                description=f"M-Pesa Paybill — manually reconciled (was UNMATCHED)",
                reference=log.trans_id,
                created_by=request.user,
                ip=_get_client_ip(request),
                payment=payment,
            )

            receipt = Receipt.objects.create(
                payment=payment,
                receipt_number=Receipt.generate_receipt_number(),
                issued_by=request.user,
            )

            log.status          = 'PROCESSED'
            log.matched_payment = payment
            log.matched_student = ledger.student
            log.processed_at    = timezone.now()
            log.save()

        return Response({
            'message':        'Transaction reconciled and applied to ledger.',
            'receipt_number': receipt.receipt_number,
            'amount':         float(log.trans_amount),
            'new_balance':    float(ledger.balance),
        })


# ─────────────────────────────────────────────────────────────
# Reports & Analytics
# ─────────────────────────────────────────────────────────────

class CollectionSummaryView(APIView):
    """
    GET /api/finance/reports/collection/
    ?intake=JAN&year=2025

    Summary of fee collection for an intake period.
    Used by Finance Officer and Principal for monitoring.
    """
    permission_classes = [CanViewFinance]

    def get(self, request):
        from django.db.models import Sum, Count, Q

        intake = request.query_params.get('intake')
        year   = request.query_params.get('year')

        ledgers = StudentLedger.objects.all()
        if intake:
            ledgers = ledgers.filter(student__intake_month=intake.upper())
        if year:
            ledgers = ledgers.filter(student__intake_year=year)

        total_students = ledgers.count()
        total_charged  = ledgers.aggregate(t=Sum('total_charged'))['t'] or 0
        total_paid     = ledgers.aggregate(t=Sum('total_paid'))['t'] or 0
        total_waived   = ledgers.aggregate(t=Sum('total_waived'))['t'] or 0
        outstanding    = float(total_charged) - float(total_paid) - float(total_waived)

        status_breakdown = {}
        for s in ['CLEAR', 'OWING', 'DEFAULTER', 'SUSPENDED']:
            status_breakdown[s] = ledgers.filter(status=s).count()

        collection_rate = (
            round(float(total_paid) / float(total_charged) * 100, 1)
            if total_charged > 0 else 0
        )

        # Payment method breakdown
        payments = Payment.objects.filter(status='VERIFIED')
        if intake:
            payments = payments.filter(ledger__student__intake_month=intake.upper())
        if year:
            payments = payments.filter(ledger__student__intake_year=year)

        method_breakdown = {}
        for method, _ in Payment._meta.get_field('payment_method').choices:
            total = payments.filter(payment_method=method).aggregate(t=Sum('amount'))['t'] or 0
            if total > 0:
                method_breakdown[method] = float(total)

        return Response({
            'intake_filter':    f"{intake} {year}" if intake else 'All',
            'total_students':   total_students,
            'total_charged':    float(total_charged),
            'total_paid':       float(total_paid),
            'total_waived':     float(total_waived),
            'outstanding':      outstanding,
            'collection_rate':  collection_rate,
            'status_breakdown': status_breakdown,
            'method_breakdown': method_breakdown,
        })


class DefaultersListView(generics.ListAPIView):
    """
    GET /api/finance/reports/defaulters/
    Students with significant outstanding balances.
    """
    serializer_class   = StudentLedgerStaffSerializer
    permission_classes = [CanViewFinance]

    def get_queryset(self):
        threshold = float(self.request.query_params.get('threshold', 5000))
        qs = StudentLedger.objects.select_related(
            'student__user', 'fee_structure__programme'
        ).filter(
            status__in=['OWING', 'DEFAULTER', 'SUSPENDED']
        )

        intake = self.request.query_params.get('intake')
        if intake:
            qs = qs.filter(student__intake_month=intake.upper())
        year = self.request.query_params.get('year')
        if year:
            qs = qs.filter(student__intake_year=year)

        # Filter by balance threshold in Python (computed property)
        return [l for l in qs if float(l.balance) >= threshold]


class LedgerAuditView(APIView):
    """
    GET /api/finance/audit/<ledger_id>/

    Full immutable audit trail for one student's ledger.
    Principal only — for dispute resolution and board audits.
    """
    permission_classes = [IsPrincipal]

    def get(self, request, pk):
        ledger  = get_object_or_404(StudentLedger, pk=pk)
        entries = LedgerEntry.objects.filter(ledger=ledger).select_related('created_by', 'payment', 'waiver')
        serializer = LedgerEntryFullSerializer(entries, many=True)

        return Response({
            'student':        ledger.student.user.full_name,
            'admission_no':   ledger.student.admission_number,
            'total_entries':  entries.count(),
            'current_balance':float(ledger.balance),
            'audit_trail':    serializer.data,
        })