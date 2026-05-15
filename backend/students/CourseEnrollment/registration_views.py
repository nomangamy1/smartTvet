from django.shortcuts import get_object_or_404
from rest_framework import permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.db import transaction
from ..Profiling.models import StudentProfile
from django.contrib.auth import get_user_model

User = get_user_model()
from .document_models import StudentDocument, REQUIRED_DOCS

def _check_docs_complete(student):
    uploaded = set(student.documents.values_list('document_type', flat=True))
    missing = [d for d in REQUIRED_DOCS if d not in uploaded]
    return {'complete': len(missing) == 0, 'missing': missing}

class FullRegistrationView(APIView):
    permission_classes = [permissions.AllowAny]
    permission_classes = [permissions.AllowAny]
    @transaction.atomic
    def post(self, request):
        data = request.data
        user_id = data.get('user_id')
        
        try:
            user = User.objects.get(id=user_id)
            student, created = StudentProfile.objects.update_or_create(
                user=user,
                defaults={
                    'gender': data.get('gender', ''),
                    'phone_number': data.get('phone_number', ''),
                    'county': data.get('county', ''),
                    'nationality': data.get('nationality', 'Kenyan'),
                }
            )

            # Handle File Uploads (The Sieve Fix)
            for key, file_obj in request.FILES.items():
                StudentDocument.objects.create(
                    student=student,
                    document_type=key,
                    file=file_obj,
                    file_name=file_obj.name,
                    file_size=file_obj.size
                )

            status_info = _check_docs_complete(student)
            return Response({
                'message': 'Registration updated successfully',
                'docs_status': status_info
            }, status=status.HTTP_201_CREATED)

        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)
