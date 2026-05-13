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

from rest_framework.permissions import AllowAny

class FullRegistrationView(APIView):
    permission_classes = [AllowAny]
    @transaction.atomic
    def post(self, request):
        data = request.data
        # Frontend RegisterPage posts without user_id/gender/county/etc.
        # To keep registration working, create/attach StudentProfile using email.
        user_id = data.get('user_id')

        # Support both: (1) existing student flow with user_id, (2) register flow with email/password.
        email = data.get('email')
        password = data.get('password')
        phone_number = data.get('phone_number', '')

        try:
            if user_id is not None:
                user = User.objects.get(id=user_id)
            else:
                # Create user for frontend register payload
                if not email or not password:
                    raise ValueError('Missing required fields: email and password')
                user, _created = User.objects.get_or_create(
                    email=email,
                    defaults={
                        'first_name': data.get('first_name', '') or 'Student',
                        'last_name': data.get('last_name', '') or 'User',
                        'phone': phone_number,
                    },
                )
                # Ensure password is set (if user existed without password, or to sync on re-register)
                if not user.password:
                    user.set_password(password)
                # Update phone/name if provided
                user.phone = phone_number or user.phone
                if data.get('first_name'):
                    user.first_name = data.get('first_name')
                if data.get('last_name'):
                    user.last_name = data.get('last_name')
                user.save()

            # StudentProfile has required fields (date_of_birth, gender, phone_number, county, nationality, etc.)
            # For registration endpoint used by frontend RegisterPage, we only persist what we have.
            # If date_of_birth is missing, keep StudentProfile creation from failing.
            defaults = {
                'gender': data.get('gender', ''),
                'phone_number': data.get('phone_number', phone_number),
                'county': data.get('county', ''),
                'nationality': data.get('nationality', 'Kenyan'),
            }

            student = StudentProfile.objects.filter(user=user).first()
            if student is None:
                # Create with required fields only; if DOB is missing, return clear error.
                if not data.get('date_of_birth'):
                    raise ValueError('Missing required field: date_of_birth')
                defaults.update({
                    'date_of_birth': data.get('date_of_birth'),
                    'gender': data.get('gender') or 'M',
                    'county': data.get('county') or 'Nairobi',
                })
                student = StudentProfile.objects.create(user=user, **defaults)
            else:
                for k, v in defaults.items():
                    if v is not None and v != '':
                        setattr(student, k, v)
                student.save()


            # Handle File Uploads
            # NOTE: Backend accepts document_type keys from REQUIRED_DOCS in document_models.py.
            # If the client sends an unexpected key (e.g. passport fields that don't map to a StudentDocument.document_type),
            # this should not hard-fail the whole request.
            valid_doc_types = {d for d in REQUIRED_DOCS}
            for key, file_obj in request.FILES.items():
                if key not in valid_doc_types:
                    continue
                StudentDocument.objects.update_or_create(
                    student=student,
                    document_type=key,
                    defaults={
                        'file': file_obj,
                        'file_name': file_obj.name,
                        'file_size': file_obj.size,
                    }
                )


            status_info = _check_docs_complete(student)
            return Response({
                'message': 'Registration updated successfully',
                'docs_status': status_info
            }, status=status.HTTP_201_CREATED)

        except Exception as e:
            # Return detailed error to frontend for debugging
            return Response({'error': str(e), 'fields': list(request.data.keys())}, status=status.HTTP_400_BAD_REQUEST)
