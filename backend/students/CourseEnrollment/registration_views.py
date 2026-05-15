from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from students.models import StudentProfile
from .serializers import StudentProfileSerializer

class FullRegistrationView(APIView):
    """
    Handles the 'SmartTVET Helper' registration flow.
    Links new students to the institutional system via admission numbers.
    """
    def post(self, request):
        serializer = StudentProfileSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
