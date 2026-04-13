from django.db.models import F, Sum, DecimalField
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import status
from django.db.models import Sum
from .models import Payment, StudentLedger

class FinanceStatsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        role = getattr(user.role, 'name', None)

        # Registrar and Principal see the global summary
        if role in ['REGISTRAR', 'PRINCIPAL']:
            total_collected = Payment.objects.aggregate(Sum('amount'))['amount__sum'] or 0
            pending_total = StudentLedger.objects.aggregate(balance=Sum(F('total_charged') - F('total_paid'), default=0, output_field=DecimalField()))['balance'] or 0
            
            return Response({
                "total_collected": total_collected,
                "pending_balance": pending_total,
                "recent_transactions_count": Payment.objects.count(), "monthly_data": [], "by_category": {}, "by_method": {}
            }, status=status.HTTP_200_OK)

        # Students only see their specific ledger
        elif role == 'STUDENT':
            # Assuming StudentLedger has a 'student' or 'user' foreign key
            ledger = StudentLedger.objects.filter(student__user=user).first()
            return Response({
                "your_balance": ledger.balance if ledger else 0,
                "status": "Cleared" if not ledger or ledger.balance <= 0 else "Arrears"
            }, status=status.HTTP_200_OK)

        return Response({"detail": "Role-specific stats not configured"}, status=status.HTTP_200_OK)
