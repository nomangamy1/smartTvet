from urllib.parse import urlencode

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core import signing
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from .invitations import frontend_url
from .models import AuditLog, Department, PrincipalTransfer, Role, User


TRANSFER_SALT = 'accounts.principal-transfer'
FORMER_ROLES = ('DEPUTY_PRINCIPAL', 'REGISTRAR', 'FINANCE_OFFICER')
INCOMING_ROLES = (*FORMER_ROLES, 'TRAINER', 'HOD', None)


@transaction.atomic
def start_transfer(*, email, first_name, last_name, previous_role, previous_department_id=None, initiated_by=None):
    principal_role = Role.objects.select_for_update().get(name='PRINCIPAL')
    principals = list(User.objects.select_for_update().filter(role=principal_role, is_active=True))
    if len(principals) != 1:
        raise serializers.ValidationError('Exactly one active Principal is required to start a handover.')
    outgoing = principals[0]
    if initiated_by is not None and initiated_by.pk != outgoing.pk:
        raise serializers.ValidationError('Only the current Principal can start a handover.')
    if outgoing.is_staff or outgoing.is_superuser or outgoing.groups.exists() or outgoing.user_permissions.exists():
        raise serializers.ValidationError('Administrator access must be separated from the Principal account before handover.')
    if PrincipalTransfer.objects.filter(status='PENDING').exists():
        raise serializers.ValidationError('Cancel the pending handover before starting another.')
    if previous_role and previous_role not in FORMER_ROLES:
        raise serializers.ValidationError({'previous_role': 'Choose a supported staff role or deactivate the account.'})
    role = Role.objects.filter(name=previous_role).first() if previous_role else None
    if previous_role and role is None:
        raise serializers.ValidationError({'previous_role': 'That role is not configured.'})
    department = None
    if previous_department_id:
        raise serializers.ValidationError({'previous_department_id': 'A department is not supported for handover.'})

    incoming = User.objects.select_for_update().filter(email__iexact=email).first()
    if incoming:
        if not incoming.is_active or incoming.is_staff or incoming.is_superuser or incoming.groups.exists() or incoming.user_permissions.exists() or incoming.role_name not in INCOMING_ROLES:
            raise serializers.ValidationError({'email': 'Choose an active staff account without administrator access.'})
        if incoming.pk == outgoing.pk:
            raise serializers.ValidationError({'email': 'The incoming Principal must be a different person.'})
    else:
        if not first_name or not last_name:
            raise serializers.ValidationError('First and last names are required for a new account.')
        incoming = User.objects.create_user(email=email.lower(), password=None, first_name=first_name, last_name=last_name)
    transfer = PrincipalTransfer.objects.create(
        outgoing=outgoing, incoming=incoming, initiated_by=initiated_by,
        previous_role=role, previous_department=department,
    )
    token = signing.dumps({'transfer': transfer.pk}, salt=TRANSFER_SALT)
    link = f"{frontend_url()}/set-password?{urlencode({'transfer': token})}"
    sent = send_mail(
        'Accept your SmartTVET Principal invitation',
        f'Use this link to accept the Principal role and set your password: {link}\n\nThe link expires in 24 hours and can be used once.',
        settings.DEFAULT_FROM_EMAIL, [incoming.email], fail_silently=False,
    )
    if sent != 1:
        raise OSError('Principal invitation was not accepted by the email backend.')
    AuditLog.objects.create(user=initiated_by, action='PRINCIPAL_HANDOVER_STARTED', detail=f'Handover {transfer.pk} started.')
    return transfer


@transaction.atomic
def cancel_transfer(*, actor=None):
    Role.objects.select_for_update().get(name='PRINCIPAL')
    transfer = PrincipalTransfer.objects.select_for_update().filter(status='PENDING').first()
    if transfer is None:
        raise serializers.ValidationError('There is no pending handover.')
    if actor is not None and not User.objects.filter(pk=actor.pk, role__name='PRINCIPAL', is_active=True).exists():
        raise serializers.ValidationError('Only the current Principal can cancel a handover.')
    transfer.status = 'CANCELLED'
    transfer.completed_at = timezone.now()
    transfer.save(update_fields=['status', 'completed_at'])
    AuditLog.objects.create(user=actor, action='PRINCIPAL_HANDOVER_CANCELLED', detail=f'Handover {transfer.pk} cancelled.')


@transaction.atomic
def accept_transfer(token, password):
    try:
        payload = signing.loads(token, salt=TRANSFER_SALT, max_age=settings.PASSWORD_RESET_TIMEOUT)
        transfer_id = payload['transfer']
    except (signing.BadSignature, KeyError, TypeError):
        raise serializers.ValidationError({'error': 'This link is invalid or has expired.'})
    principal_role = Role.objects.select_for_update().get(name='PRINCIPAL')
    transfer = PrincipalTransfer.objects.select_for_update().filter(pk=transfer_id, status='PENDING').first()
    if transfer is None:
        raise serializers.ValidationError({'error': 'This link is invalid or has expired.'})
    users = {u.pk: u for u in User.objects.select_for_update().filter(pk__in=[transfer.outgoing_id, transfer.incoming_id])}
    outgoing, incoming = users[transfer.outgoing_id], users[transfer.incoming_id]
    if (not outgoing.is_active or outgoing.role_id != principal_role.pk or outgoing.is_staff or outgoing.is_superuser
            or outgoing.groups.exists() or outgoing.user_permissions.exists()
            or not incoming.is_active or incoming.is_staff or incoming.is_superuser
            or incoming.groups.exists() or incoming.user_permissions.exists() or incoming.role_name not in INCOMING_ROLES):
        raise serializers.ValidationError({'error': 'The handover can no longer be completed. Contact the administrator.'})
    if User.objects.filter(role=principal_role, is_active=True).exclude(pk=outgoing.pk).exists():
        raise serializers.ValidationError({'error': 'The Principal account has changed. Contact the administrator.'})
    if transfer.previous_role_id and transfer.previous_role.name not in FORMER_ROLES:
        raise serializers.ValidationError({'error': 'This handover uses a previous role that is no longer supported. Cancel it and start again.'})
    if transfer.previous_department_id:
        raise serializers.ValidationError({'error': 'This handover uses a department that is no longer supported. Cancel it and start again.'})
    try:
        validate_password(password, incoming)
    except DjangoValidationError as exc:
        raise serializers.ValidationError({'error': exc.messages})
    headed = Department.objects.select_for_update().filter(hod=incoming).first()
    department = None
    if headed:
        headed.hod = None
        headed.save(update_fields=['hod'])
    from programmes.models import ClassGroup
    ClassGroup.objects.filter(class_teacher=incoming).update(class_teacher=None)
    outgoing.role = transfer.previous_role
    outgoing.department = department
    outgoing.is_active = bool(transfer.previous_role_id)
    outgoing.save(update_fields=['role', 'department', 'is_active'])
    incoming.role = principal_role
    incoming.department = None
    incoming.must_change_password = False
    incoming.set_password(password)
    incoming.save(update_fields=['role', 'department', 'must_change_password', 'password'])
    transfer.status = 'ACCEPTED'
    transfer.completed_at = timezone.now()
    transfer.save(update_fields=['status', 'completed_at'])
    AuditLog.objects.create(user=incoming, action='PRINCIPAL_HANDOVER_ACCEPTED', detail=f'Handover {transfer.pk} completed.')
