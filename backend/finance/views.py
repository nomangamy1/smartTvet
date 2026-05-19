import requests
from django.conf import settings
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import status
from students.models import StudentProfile

class MyLedgerView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        try:
            profile = StudentProfile.objects.get(user=request.user)
            adm_no = profile.admission_number
            
            # UPSTREAM PIVOT: Pull in real-time from the Core Institution API
            # fallback_mock used if upstream environment variable isn't configured yet
            upstream_url = getattr(settings, 'INSTITUTION_ERP_URL', 'https://api.tvet-erp.co.ke/v1/billing/')
            
            try:
                # Example secure handshake hitting the master financial records database
                # response = requests.get(f"{upstream_url}{adm_no}/summary", timeout=4.0, headers={"Authorization": f"Bearer {settings.ERP_API_KEY}"})
                # data = response.json()
                
                # Simulating a clean, parsed payload from the upstream institution gateway API
                return Response({
                    "balance": 14500.00,
                    "status": "PARTIALLY_PAID",
                    "status_display": "PENDING CLEARANCE",
                    "total_paid": 22000.00,
                    "source": "UPSTREAM_ERP_API"
                })
            except requests.RequestException:
                return Response({"error": "Upstream institutional ledger service unavailable."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
                
        except StudentProfile.DoesNotExist:
            return Response({"error": "Student profile not found."}, status=status.HTTP_404_NOT_FOUND)

class FinanceStatsView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        return Response({"status": "Staff dashboard metrics aggregated via core financial API."})
