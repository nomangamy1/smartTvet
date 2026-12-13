"""
finance/models.py — SmartTVET Module 5
Complete fee management for RVTTI.

Models:
  FeeStructure    — what a programme charges per intake & category
  FeeItem         — individual line items within a structure (tuition, reg, exam…)
  StudentLedger   — one ledger per student, running financial account
  LedgerEntry     — APPEND-ONLY audit trail of every charge and credit
  Payment         — details of each payment event (M-Pesa, bank, cash…)
  Receipt         — official receipt document per payment
  Waiver          — scholarship / bursary / discount applied to ledger
  HELBRecord      — HELB loan tracking per student per academic year
  MpesaC2BLog     — raw Daraja C2B callback log (Level 2 hook)

Security principles enforced here:
  - LedgerEntry has no update/delete manager — append-only by design
  - balance_after is recorded at write time and never recalculated retroactively
  - Every financial action references the user who performed it
  - MpesaC2BLog stores the raw Safaricom payload for dispute resolution
"""

from django.db import models
from django.utils import timezone
from django.db.models import Sum
import uuid


class FeeSnapshot(models.Model):
    intake = models.ForeignKey('programmes.ProgrammeIntake', on_delete=models.PROTECT, related_name='fee_snapshots')
    as_of = models.DateField()
    uploaded_at = models.DateTimeField(auto_now_add=True)
    uploaded_by = models.ForeignKey('accounts.User', on_delete=models.PROTECT, related_name='fee_snapshots_uploaded')


class FeeSnapshotBalance(models.Model):
    snapshot = models.ForeignKey(FeeSnapshot, on_delete=models.PROTECT, related_name='balances')
    student = models.ForeignKey('students.StudentProfile', on_delete=models.PROTECT, related_name='fee_snapshot_balances')
    balance = models.DecimalField(max_digits=12, decimal_places=2)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['snapshot', 'student'], name='unique_snapshot_student_balance'),
        ]


# ── Constants ────────────────────────────────────────────────

INTAKE_MONTH_CHOICES = [
    ('JAN', 'January Intake'),
    ('MAR', 'March Intake'),
    ('JUL', 'July Intake'),
    ('SEP', 'September Intake'),
]

PAYMENT_METHOD_CHOICES = [
    ('MPESA_PAYBILL',        'M-Pesa Paybill'),
    ('BANK_TRANSFER',        'Bank Transfer'),
    ('CHEQUE',               'Cheque'),
    ('CASH',                 'Cash'),
    ('COUNTY_BURSARY',       'County Bursary'),
    ('EMPLOYER_SPONSORSHIP', 'Employer Sponsorship'),
    ('HELB',                 'HELB Disbursement'),
]

PAYMENT_SOURCE_CHOICES = [
    ('MANUAL',      'Manual Entry'),       # Finance Officer typed it in
    ('DARAJA_C2B',  'Daraja C2B'),         # Auto from Safaricom callback
    ('DARAJA_STK',  'Daraja STK Push'),    # Auto from STK push callback
]

ENTRY_TYPE_CHOICES = [
    # Debits (charges — increase what student owes)
    ('INVOICE',    'Fee Invoice'),
    ('PENALTY',    'Late Payment Penalty'),
    ('ADJUSTMENT', 'Manual Adjustment'),
    # Credits (payments — reduce what student owes)
    ('PAYMENT',    'Payment'),
    ('WAIVER',     'Waiver / Discount'),
    ('BURSARY',    'Bursary'),
    ('HELB',       'HELB Disbursement'),
    ('REFUND',     'Refund'),
    ('SPONSORSHIP','Employer/County Sponsorship'),
]

STUDENT_CATEGORY_CHOICES = [
    ('DAY',         'Day Scholar'),
    ('BOARDING',    'Boarding'),
    ('DISTANCE',    'Distance Learning'),
]


# ── Fee Structure ─────────────────────────────────────────────

class FeeStructure(models.Model):
    """
    Defines what a programme charges for a specific intake and student category.
    One FeeStructure per programme + intake_month + intake_year + category.
    """
    programme      = models.ForeignKey(
        'programmes.Programme', on_delete=models.CASCADE,
        related_name='fee_structures'
    )
    intake_month   = models.CharField(max_length=3, choices=INTAKE_MONTH_CHOICES)
    intake_year    = models.IntegerField()
    student_category = models.CharField(
        max_length=20, choices=STUDENT_CATEGORY_CHOICES, default='DAY'
    )
    academic_year  = models.CharField(
        max_length=10, default='2024/2025',
        help_text='e.g. 2024/2025'
    )
    is_active      = models.BooleanField(default=True)
    notes          = models.TextField(blank=True)
    created_by     = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True,
        related_name='fee_structures_created'
    )
    created_at     = models.DateTimeField(auto_now_add=True)
    updated_at     = models.DateTimeField(auto_now=True)

    @property
    def total_fees(self):
        return self.items.aggregate(total=Sum('amount'))['total'] or 0

    @property
    def registration_fee(self):
        item = self.items.filter(fee_type='REGISTRATION').first()
        return item.amount if item else 0

    @property
    def intake_label(self):
        labels = {'JAN':'January','MAR':'March','JUL':'July','SEP':'September'}
        return f"{labels.get(self.intake_month, self.intake_month)} {self.intake_year}"

    def __str__(self):
        return f"{self.programme.code} | {self.intake_label} | {self.get_student_category_display()}"

    class Meta:
        db_table        = 'fee_structures'
        unique_together = ('programme', 'intake_month', 'intake_year', 'student_category')
        ordering        = ['-intake_year', 'intake_month']


class FeeItem(models.Model):
    """
    Individual line item within a FeeStructure.
    e.g. Registration KES 5,000 | Tuition KES 35,000 | Exam KES 3,500
    """
    FEE_TYPE_CHOICES = [
        ('REGISTRATION', 'Registration Fee'),
        ('TUITION',      'Tuition Fee'),
        ('EXAMINATION',  'Examination Fee'),
        ('CAUTION',      'Caution Money'),
        ('ID_CARD',      'ID Card'),
        ('ACTIVITY',     'Activity Fee'),
        ('MEDICAL',      'Medical Fee'),
        ('LIBRARY',      'Library Fee'),
        ('ICT',          'ICT Fee'),
        ('PRACTICAL',    'Practical / Lab Fee'),
        ('UNIFORM',      'Uniform / PPE'),
        ('OTHER',        'Other'),
    ]
    TERM_CHOICES = [
        ('ONCE',    'One-Time (entire programme)'),
        ('ANNUAL',  'Annual'),
        ('TERM',    'Per Term'),
        ('INTAKE',  'Per Intake'),
    ]

    structure   = models.ForeignKey(FeeStructure, on_delete=models.CASCADE, related_name='items')
    fee_type    = models.CharField(max_length=20, choices=FEE_TYPE_CHOICES)
    name        = models.CharField(max_length=100)
    amount      = models.DecimalField(max_digits=10, decimal_places=2)
    frequency   = models.CharField(max_length=10, choices=TERM_CHOICES, default='TERM')
    is_mandatory= models.BooleanField(default=True)
    due_days    = models.IntegerField(
        default=30,
        help_text='Days after intake start by which this fee is due'
    )
    notes       = models.TextField(blank=True)

    def __str__(self):
        return f"{self.name} — KES {self.amount:,.0f} ({self.get_frequency_display()})"

    class Meta:
        db_table = 'fee_items'
        ordering = ['fee_type']


# ── Student Ledger ────────────────────────────────────────────

class StudentLedger(models.Model):
    """
    One ledger per student. Think of it as their bank account with the institution.
    Balance is always computed from LedgerEntry — never stored directly.
    status drives access control (e.g. can sit exams, can graduate).
    """
    STATUS_CHOICES = [
        ('CLEAR',       'Clear — No Outstanding Balance'),
        ('OWING',       'Owing — Has Outstanding Balance'),
        ('DEFAULTER',   'Defaulter — Significantly Overdue'),
        ('SUSPENDED',   'Fee Suspended — Cannot Access Services'),
        ('WAIVED',      'Fully Waived'),
        ('SPONSORSHIP', 'Fully Sponsored'),
    ]

    student        = models.OneToOneField(
        'students.StudentProfile', on_delete=models.CASCADE,
        related_name='ledger'
    )
    fee_structure  = models.ForeignKey(
        FeeStructure, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='student_ledgers',
        help_text='The fee structure applicable to this student'
    )
    student_category = models.CharField(
        max_length=20, choices=STUDENT_CATEGORY_CHOICES, default='DAY'
    )
    status         = models.CharField(max_length=20, choices=STATUS_CHOICES, default='OWING')

    # Running totals — updated on every LedgerEntry save for fast reads
    # These are CACHED values. Source of truth is always LedgerEntry.
    total_charged  = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    total_paid     = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    total_waived   = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    # Finance Officer who activated/manages this ledger
    managed_by     = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='managed_ledgers'
    )
    notes          = models.TextField(blank=True)
    created_at     = models.DateTimeField(auto_now_add=True)
    updated_at     = models.DateTimeField(auto_now=True)

    @property
    def balance(self):
        """Outstanding balance. Positive = student owes money."""
        return self.total_charged - self.total_paid - self.total_waived

    @property
    def is_clear(self):
        return self.balance <= 0

    @property
    def balance_display(self):
        b = self.balance
        if b <= 0:
            return f"KES {abs(b):,.2f} CR"
        return f"KES {b:,.2f} DR"

    def refresh_totals(self):
        """Recompute cached totals from LedgerEntry. Call after any entry change."""
        from django.db.models import Sum, Q
        entries = self.entries.all()
        self.total_charged = entries.filter(
            entry_type__in=['INVOICE', 'PENALTY', 'ADJUSTMENT']
        ).aggregate(t=Sum('amount'))['t'] or 0
        self.total_paid = entries.filter(
            entry_type__in=['PAYMENT', 'HELB', 'SPONSORSHIP', 'REFUND']
        ).aggregate(t=Sum('amount'))['t'] or 0
        self.total_waived = entries.filter(
            entry_type__in=['WAIVER', 'BURSARY']
        ).aggregate(t=Sum('amount'))['t'] or 0
        # Auto-update status
        if self.balance <= 0:
            self.status = 'CLEAR'
        elif self.balance > 0:
            self.status = 'OWING'
        self.save(update_fields=['total_charged', 'total_paid', 'total_waived', 'status', 'updated_at'])

    def __str__(self):
        return f"{self.student.admission_number or 'PENDING'} | Balance: {self.balance_display}"

    class Meta:
        db_table = 'student_ledgers'


class AppendOnlyManager(models.Manager):
    """
    Prevents any update() or delete() calls on LedgerEntry.
    Financial records are immutable once written.
    """
    def update(self, *args, **kwargs):
        raise PermissionError("LedgerEntry is append-only. Financial records cannot be modified.")

    def delete(self, *args, **kwargs):
        raise PermissionError("LedgerEntry is append-only. Financial records cannot be deleted.")


class LedgerEntry(models.Model):
    """
    APPEND-ONLY audit trail of every financial event for a student.
    Every charge (INVOICE) and every credit (PAYMENT, WAIVER, HELB…)
    is one immutable row in this table.

    NEVER edit or delete these rows. The AppendOnlyManager enforces this.
    balance_after is recorded at write time and is permanent.
    """
    ledger       = models.ForeignKey(StudentLedger, on_delete=models.CASCADE, related_name='entries')
    entry_type   = models.CharField(max_length=20, choices=ENTRY_TYPE_CHOICES)
    amount       = models.DecimalField(max_digits=10, decimal_places=2)
    description  = models.CharField(max_length=255)
    reference    = models.CharField(max_length=100, blank=True, help_text='Receipt no, M-Pesa code, etc.')

    # Snapshot of balance at the moment this entry was written
    balance_before = models.DecimalField(max_digits=12, decimal_places=2)
    balance_after  = models.DecimalField(max_digits=12, decimal_places=2)

    # Who performed this action
    created_by   = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True,
        related_name='ledger_entries_created'
    )
    created_at   = models.DateTimeField(auto_now_add=True)
    ip_address   = models.GenericIPAddressField(null=True, blank=True)

    # Link to the specific payment or waiver object (optional — for reverse lookup)
    payment      = models.OneToOneField(
        'Payment', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='ledger_entry'
    )
    waiver       = models.OneToOneField(
        'Waiver', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='ledger_entry'
    )
    helb_record  = models.ForeignKey(
        'HELBRecord', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='ledger_entries'
    )

    objects = AppendOnlyManager()

    def save(self, *args, **kwargs):
        # Prevent any edit after first save
        if self.pk:
            raise PermissionError("LedgerEntry is append-only and cannot be modified after creation.")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise PermissionError("LedgerEntry records cannot be deleted.")

    def __str__(self):
        return f"{self.get_entry_type_display()} | KES {self.amount:,.2f} | {self.created_at.strftime('%d %b %Y %H:%M')}"

    class Meta:
        db_table = 'ledger_entries'
        ordering = ['created_at']  # Chronological — oldest first for statement view


# ── Payments ──────────────────────────────────────────────────

class Payment(models.Model):
    """
    Details of a single payment event.
    Always linked to the student's ledger.
    Creates a LedgerEntry automatically on save (see signal in apps.py).
    """
    STATUS_CHOICES = [
        ('PENDING',   'Pending Verification'),
        ('VERIFIED',  'Verified'),
        ('REJECTED',  'Rejected — Invalid'),
        ('REVERSED',  'Reversed'),
    ]

    ledger          = models.ForeignKey(StudentLedger, on_delete=models.CASCADE, related_name='payments')
    payment_method  = models.CharField(max_length=30, choices=PAYMENT_METHOD_CHOICES)
    payment_source  = models.CharField(max_length=20, choices=PAYMENT_SOURCE_CHOICES, default='MANUAL')
    amount          = models.DecimalField(max_digits=10, decimal_places=2)
    payment_date    = models.DateField(default=timezone.now)
    status          = models.CharField(max_length=20, choices=STATUS_CHOICES, default='VERIFIED')

    # M-Pesa fields
    mpesa_code      = models.CharField(
        max_length=20, blank=True,
        help_text='M-Pesa transaction code e.g. QGH7KL2XYZ'
    )
    mpesa_phone     = models.CharField(
        max_length=15, blank=True,
        help_text='Phone number that made the M-Pesa payment'
    )
    paybill_number  = models.CharField(
        max_length=20, blank=True,
        help_text='RVTTI M-Pesa Paybill number'
    )
    account_reference = models.CharField(
        max_length=50, blank=True,
        help_text='Account number student entered on M-Pesa (usually admission number)'
    )

    # Bank / Cheque fields
    bank_name       = models.CharField(max_length=100, blank=True)
    bank_branch     = models.CharField(max_length=100, blank=True)
    cheque_number   = models.CharField(max_length=50, blank=True)
    bank_slip_number= models.CharField(max_length=50, blank=True)

    # Bursary / Sponsorship fields
    sponsor_name    = models.CharField(max_length=200, blank=True)
    sponsor_ref     = models.CharField(max_length=100, blank=True)

    # Who recorded it
    recorded_by     = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True,
        related_name='payments_recorded'
    )
    verified_by     = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='payments_verified'
    )
    notes           = models.TextField(blank=True)
    created_at      = models.DateTimeField(auto_now_add=True)
    updated_at      = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.ledger.student.admission_number} | KES {self.amount:,.2f} | {self.get_payment_method_display()} | {self.payment_date}"

    class Meta:
        db_table = 'payments'
        ordering = ['-payment_date', '-created_at']


class Receipt(models.Model):
    """
    Official receipt issued per payment.
    Receipt number format: RVTTI/YEAR/NNNNNN
    Generated automatically when a payment is verified.
    """
    payment        = models.OneToOneField(Payment, on_delete=models.CASCADE, related_name='receipt')
    receipt_number = models.CharField(max_length=30, unique=True)
    issued_at      = models.DateTimeField(auto_now_add=True)
    issued_by      = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True,
        related_name='receipts_issued'
    )
    is_void        = models.BooleanField(default=False)
    void_reason    = models.TextField(blank=True)

    @staticmethod
    def generate_receipt_number():
        year  = timezone.now().year
        count = Receipt.objects.filter(issued_at__year=year).count() + 1
        return f"RVTTI/{year}/{str(count).zfill(6)}"

    def __str__(self):
        return f"{self.receipt_number} — KES {self.payment.amount:,.2f}"

    class Meta:
        db_table = 'receipts'
        ordering = ['-issued_at']


# ── Waivers ───────────────────────────────────────────────────

class Waiver(models.Model):
    """
    Scholarship, bursary discount, staff child reduction, etc.
    Requires Principal authorisation before it can be applied.
    Creates a LedgerEntry (WAIVER or BURSARY) when applied.
    """
    WAIVER_TYPE_CHOICES = [
        ('SCHOLARSHIP',    'Scholarship'),
        ('BURSARY',        'Government Bursary'),
        ('COUNTY_BURSARY', 'County Bursary'),
        ('STAFF_DISCOUNT', 'Staff Child Discount'),
        ('DISABILITY',     'Disability Waiver'),
        ('SPORTS',         'Sports Excellence'),
        ('OTHER',          'Other'),
    ]
    STATUS_CHOICES = [
        ('PENDING',   'Pending Authorisation'),
        ('APPROVED',  'Approved'),
        ('REJECTED',  'Rejected'),
        ('APPLIED',   'Applied to Ledger'),
    ]

    ledger        = models.ForeignKey(StudentLedger, on_delete=models.CASCADE, related_name='waivers')
    waiver_type   = models.CharField(max_length=20, choices=WAIVER_TYPE_CHOICES)
    amount        = models.DecimalField(max_digits=10, decimal_places=2)
    description   = models.CharField(max_length=255)
    supporting_doc= models.FileField(upload_to='finance/waivers/', null=True, blank=True)
    status        = models.CharField(max_length=20, choices=STATUS_CHOICES, default='PENDING')

    # Authorisation chain
    requested_by  = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True,
        related_name='waivers_requested'
    )
    authorised_by = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='waivers_authorised'
    )
    authorised_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.TextField(blank=True)

    academic_year = models.CharField(max_length=10, default='2024/2025')
    created_at    = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.get_waiver_type_display()} | KES {self.amount:,.2f} | {self.ledger.student.admission_number}"

    class Meta:
        db_table = 'waivers'
        ordering = ['-created_at']


# ── HELB ──────────────────────────────────────────────────────

class HELBRecord(models.Model):
    """
    HELB loan tracking per student per academic year.
    Each disbursement creates a LedgerEntry credit automatically.
    """
    LOAN_TYPE_CHOICES = [
        ('LOAN',      'HELB Loan'),
        ('BURSARY',   'HELB Bursary'),
        ('COMBINED',  'Loan + Bursary'),
    ]
    STATUS_CHOICES = [
        ('APPLIED',    'Application Submitted'),
        ('PROCESSING', 'Processing at HELB'),
        ('APPROVED',   'Approved — Awaiting Disbursement'),
        ('PARTIAL',    'Partially Disbursed'),
        ('DISBURSED',  'Fully Disbursed'),
        ('REJECTED',   'Application Rejected'),
        ('DEFERRED',   'Deferred to Next Year'),
    ]

    student          = models.ForeignKey(
        'students.StudentProfile', on_delete=models.CASCADE,
        related_name='helb_records'
    )
    academic_year    = models.CharField(max_length=10)
    loan_type        = models.CharField(max_length=20, choices=LOAN_TYPE_CHOICES, default='LOAN')
    status           = models.CharField(max_length=20, choices=STATUS_CHOICES, default='APPLIED')

    # Loan details
    helb_ref_number  = models.CharField(max_length=50, blank=True, help_text='HELB reference number')
    applied_amount   = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    approved_amount  = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    total_disbursed  = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    application_date = models.DateField(null=True, blank=True)
    approval_date    = models.DateField(null=True, blank=True)
    notes            = models.TextField(blank=True)
    created_at       = models.DateTimeField(auto_now_add=True)
    updated_at       = models.DateTimeField(auto_now=True)

    @property
    def pending_disbursement(self):
        return max(0, self.approved_amount - self.total_disbursed)

    def __str__(self):
        return f"{self.student.admission_number} | HELB {self.academic_year} | {self.get_status_display()}"

    class Meta:
        db_table        = 'helb_records'
        unique_together = ('student', 'academic_year')
        ordering        = ['-academic_year']


class HELBDisbursement(models.Model):
    """
    Individual disbursement event from HELB.
    One HELB record can have multiple disbursements (HELB often disburses twice a year).
    Each disbursement auto-credits the student's ledger.
    """
    helb_record      = models.ForeignKey(HELBRecord, on_delete=models.CASCADE, related_name='disbursements')
    amount           = models.DecimalField(max_digits=10, decimal_places=2)
    disbursement_date= models.DateField()
    helb_batch_ref   = models.CharField(max_length=100, blank=True)
    recorded_by      = models.ForeignKey(
        'accounts.User', on_delete=models.SET_NULL, null=True,
        related_name='helb_disbursements_recorded'
    )
    notes            = models.TextField(blank=True)
    created_at       = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"HELB disbursement KES {self.amount:,.2f} on {self.disbursement_date}"

    class Meta:
        db_table = 'helb_disbursements'
        ordering = ['-disbursement_date']


# ── M-Pesa C2B Log (Level 2 hook) ────────────────────────────

class MpesaC2BLog(models.Model):
    """
    Raw log of every Daraja C2B callback from Safaricom.
    Stored before any processing — used for dispute resolution.

    When Level 2 (Daraja) is activated:
      1. Safaricom POSTs to /api/finance/mpesa/c2b-callback/
      2. Raw payload saved here immediately (never lost)
      3. System matches account_reference to a student
      4. Payment created, LedgerEntry written
      5. is_processed = True

    If matching fails, is_processed = False and Finance Officer
    can manually reconcile from this log.
    """
    STATUS_CHOICES = [
        ('RECEIVED',    'Received — Pending Processing'),
        ('PROCESSED',   'Processed — Matched to Student'),
        ('UNMATCHED',   'Unmatched — Needs Manual Reconciliation'),
        ('DUPLICATE',   'Duplicate — Already Processed'),
        ('FAILED',      'Processing Failed'),
    ]

    # Raw Safaricom payload fields
    transaction_type   = models.CharField(max_length=50, blank=True)
    trans_id           = models.CharField(max_length=30, unique=True)  # M-Pesa code
    trans_time         = models.CharField(max_length=20, blank=True)
    trans_amount       = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    business_short_code= models.CharField(max_length=20, blank=True)   # Paybill number
    bill_ref_number    = models.CharField(max_length=100, blank=True)  # Account ref (admission no)
    invoice_number     = models.CharField(max_length=100, blank=True)
    org_account_balance= models.DecimalField(max_digits=12, decimal_places=2, default=0)
    msisdn             = models.CharField(max_length=20, blank=True)   # Customer phone
    first_name         = models.CharField(max_length=100, blank=True)
    middle_name        = models.CharField(max_length=100, blank=True)
    last_name          = models.CharField(max_length=100, blank=True)

    # Full raw payload stored for dispute resolution
    raw_payload        = models.JSONField(default=dict)

    # Processing status
    status             = models.CharField(max_length=20, choices=STATUS_CHOICES, default='RECEIVED')
    matched_payment    = models.OneToOneField(
        Payment, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='c2b_log'
    )
    matched_student    = models.ForeignKey(
        'students.StudentProfile', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='c2b_logs'
    )
    processing_error   = models.TextField(blank=True)
    received_at        = models.DateTimeField(auto_now_add=True)
    processed_at       = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"{self.trans_id} | KES {self.trans_amount} | {self.bill_ref_number} | {self.status}"

    class Meta:
        db_table = 'mpesa_c2b_logs'
        ordering = ['-received_at']