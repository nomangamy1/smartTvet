import csv
from decimal import Decimal
from io import StringIO
import re

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from programmes.models import ProgrammeIntake
from students.models import StudentProfile
from .models import FeeSnapshot, FeeSnapshotBalance


MAX_FILE_BYTES = 1024 * 1024
MAX_ROWS = 5000
BALANCE = re.compile(r'^-?\d{1,10}(?:\.\d{1,2})?$')


def require_registrar(user):
    if user.role_name != 'REGISTRAR':
        raise PermissionDenied('Only the Registrar can upload fee snapshots.')


class SnapshotOptionsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        require_registrar(request.user)
        intakes = ProgrammeIntake.objects.select_related('programme__department')
        return Response([{
            'id': intake.pk, 'department': intake.programme.department.name,
            'programme': intake.programme.name, 'programme_code': intake.programme.code,
            'month': intake.month, 'year': intake.year,
        } for intake in intakes])


class SnapshotUploadView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        require_registrar(request.user)
        try:
            intake_id = int(request.data.get('intake', ''))
        except (TypeError, ValueError):
            raise ValidationError({'intake': 'Select a valid intake.'})
        intake = get_object_or_404(
            ProgrammeIntake.objects.select_for_update().select_related('programme'), pk=intake_id,
        )
        as_of = serializers.DateField().run_validation(request.data.get('as_of'))
        if as_of > timezone.localdate():
            raise ValidationError({'as_of': 'The snapshot date cannot be in the future.'})
        upload = request.FILES.get('file')
        if not upload or not upload.name.lower().endswith('.csv') or upload.size > MAX_FILE_BYTES:
            raise ValidationError({'file': 'Upload a CSV file no larger than 1 MB.'})
        try:
            content = upload.read().decode('utf-8-sig')
        except UnicodeDecodeError as exc:
            raise ValidationError({'file': 'The CSV must be UTF-8 encoded.'}) from exc
        try:
            reader = csv.reader(StringIO(content, newline=''), strict=True)
            header = next(reader, None)
            if header != ['admission_number', 'balance']:
                raise ValidationError({'file': 'CSV headers must be exactly admission_number,balance.'})
            balances = []
            seen = set()
            students_by_admission = {}
            for student in StudentProfile.objects.filter(
                status='ACTIVE', user__is_active=True, programme=intake.programme,
                intake_month=intake.month, intake_year=intake.year,
            ):
                students_by_admission.setdefault(student.admission_number.casefold(), []).append(student)
            for line, row in enumerate(reader, 2):
                if len(balances) >= MAX_ROWS:
                    raise ValidationError({'file': f'The CSV cannot exceed {MAX_ROWS} rows.'})
                if len(row) != 2 or not row[0].strip():
                    raise ValidationError({'file': f'Row {line} must contain an admission number and balance.'})
                admission = row[0].strip()
                key = admission.casefold()
                if key in seen:
                    raise ValidationError({'file': f'Row {line} duplicates an admission number.'})
                seen.add(key)
                amount_text = row[1].strip()
                if not BALANCE.fullmatch(amount_text):
                    raise ValidationError({'file': f'Row {line} must have a balance with at most 10 digits and 2 decimal places.'})
                amount = Decimal(amount_text)
                students = students_by_admission.get(key, [])
                if len(students) != 1:
                    raise ValidationError({'file': f'Row {line}: admission number does not uniquely match an active student in this intake.'})
                balances.append((students[0], amount))
        except csv.Error as exc:
            raise ValidationError({'file': 'The CSV is malformed.'}) from exc
        if not balances:
            raise ValidationError({'file': 'The CSV must contain at least one student.'})
        latest = FeeSnapshot.objects.filter(intake=intake).order_by('-pk').first()
        if latest and as_of < latest.as_of:
            raise ValidationError({'as_of': 'The snapshot date cannot be earlier than the current snapshot.'})
        snapshot = FeeSnapshot.objects.create(intake=intake, as_of=as_of, uploaded_by=request.user)
        FeeSnapshotBalance.objects.bulk_create([
            FeeSnapshotBalance(snapshot=snapshot, student=student, balance=amount)
            for student, amount in balances
        ])
        return Response({'id': snapshot.pk, 'as_of': str(as_of), 'count': len(balances)}, status=status.HTTP_201_CREATED)


class MyLedgerView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role_name != 'STUDENT':
            raise PermissionDenied('Only students can view their own fee balance.')
        profile = get_object_or_404(StudentProfile, user=request.user, status='ACTIVE')
        intake = ProgrammeIntake.objects.filter(
            programme=profile.programme, month=profile.intake_month, year=profile.intake_year,
        ).first()
        snapshot = FeeSnapshot.objects.filter(intake=intake).order_by('-pk').first() if intake else None
        balance = FeeSnapshotBalance.objects.filter(snapshot=snapshot, student=profile).first() if snapshot else None
        return Response({
            'balance': str(balance.balance) if balance else None,
            'as_of': snapshot.as_of.isoformat() if snapshot else None,
            'uploaded_at': snapshot.uploaded_at.isoformat() if snapshot else None,
            'source': 'registrar_snapshot',
        })


class FinanceStatsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({'detail': 'Finance reports are not yet available.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
