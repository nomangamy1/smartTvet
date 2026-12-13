import logging
import smtplib

from django.core.exceptions import ImproperlyConfigured
from rest_framework import serializers
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import PrincipalTransfer
from .principal_transfer import FORMER_ROLES, accept_transfer, cancel_transfer, start_transfer

logger = logging.getLogger(__name__)


class TransferSerializer(serializers.Serializer):
    email = serializers.EmailField()
    first_name = serializers.CharField(max_length=150, required=False, allow_blank=True, default='')
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True, default='')
    previous_role = serializers.ChoiceField(choices=FORMER_ROLES, allow_null=True)
    previous_department_id = serializers.IntegerField(min_value=1, required=False, allow_null=True, default=None)


class AcceptTransferSerializer(serializers.Serializer):
    token = serializers.CharField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)


class PrincipalTransferView(APIView):
    permission_classes = [IsAuthenticated]

    def authorized(self, request):
        return request.user.role_name == 'PRINCIPAL'

    def get(self, request):
        if not self.authorized(request):
            return Response({'error': 'Only the current Principal can manage a handover.'}, status=403)
        transfer = PrincipalTransfer.objects.filter(status='PENDING').select_related('incoming').first()
        return Response({'pending': {
            'id': transfer.pk, 'incoming_name': transfer.incoming.get_full_name(),
            'email': transfer.incoming.email, 'created_at': transfer.created_at,
        } if transfer else None})

    def post(self, request):
        if not self.authorized(request):
            return Response({'error': 'Only the current Principal can manage a handover.'}, status=403)
        serializer = TransferSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            start_transfer(**serializer.validated_data, initiated_by=request.user)
        except (ImproperlyConfigured, OSError, smtplib.SMTPException):
            logger.exception('Could not send Principal handover invitation')
            return Response({'error': 'Could not send the invitation. Check email configuration and try again.'}, status=503)
        return Response({'message': 'Invitation sent. You remain Principal until it is accepted.'}, status=201)

    def delete(self, request):
        if not self.authorized(request):
            return Response({'error': 'Only the current Principal can manage a handover.'}, status=403)
        cancel_transfer(actor=request.user)
        return Response({'message': 'Handover cancelled.'})


class AcceptPrincipalTransferView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = AcceptTransferSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        accept_transfer(serializer.validated_data['token'], serializer.validated_data['password'])
        return Response({'message': 'Principal handover complete. You can now sign in.'})
