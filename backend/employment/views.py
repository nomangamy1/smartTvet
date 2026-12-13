from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import status

class StudentTimetableSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(
            {'detail': 'This legacy timetable is unavailable. Use the published weekly timetable.'},
            status=status.HTTP_410_GONE,
        )
