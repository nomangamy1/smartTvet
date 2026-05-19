from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework_simplejwt.tokens import RefreshToken

# Standard views maintained for your logic
class UserMeView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        user = request.user
        return Response({
            'email': user.email,
            'role': user.role,
            'department': user.department.name if hasattr(user, 'department') and user.department else None
        })

class LogoutView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request):
        return Response({'message': 'Logged out successfully'}, status=status.HTTP_200_OK)

class DashboardSummaryView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request): 
        return Response({'message': 'Welcome to SmartTVET System Panel'})
