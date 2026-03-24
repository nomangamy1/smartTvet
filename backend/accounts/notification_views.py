"""
Notification views + password change enforcement.
"""
from rest_framework.views import APIView
from rest_framework import permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from .models import Notification, User


class NotificationListView(APIView):
    """GET /api/auth/notifications/"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        notifs = Notification.objects.filter(
            recipient=request.user
        ).order_by('-created_at')[:50]
        unread = notifs.filter(is_read=False).count()
        return Response({
            'unread_count': unread,
            'notifications': [
                {
                    'id':         n.id,
                    'type':       n.notif_type,
                    'title':      n.title,
                    'body':       n.body,
                    'link':       n.link,
                    'is_read':    n.is_read,
                    'created_at': n.created_at.isoformat(),
                }
                for n in notifs
            ]
        })


class NotificationMarkReadView(APIView):
    """POST /api/auth/notifications/<id>/read/"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        notif = get_object_or_404(Notification, pk=pk, recipient=request.user)
        notif.is_read = True
        notif.save(update_fields=['is_read'])
        return Response({'message': 'Marked as read.'})


class NotificationMarkAllReadView(APIView):
    """POST /api/auth/notifications/mark-all-read/"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        Notification.objects.filter(
            recipient=request.user, is_read=False
        ).update(is_read=True)
        return Response({'message': 'All notifications marked as read.'})


class ChangePasswordView(APIView):
    """
    POST /api/auth/change-password/
    Works for both voluntary change and forced first-login change.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        user = request.user
        current  = request.data.get('current_password', '')
        new_pass = request.data.get('new_password', '')
        confirm  = request.data.get('confirm_password', '')

        # If forced change, skip current password check
        if not user.must_change_password:
            if not user.check_password(current):
                return Response({'error': 'Current password is incorrect.'}, status=400)

        if not new_pass or len(new_pass) < 8:
            return Response({'error': 'New password must be at least 8 characters.'}, status=400)

        if new_pass != confirm:
            return Response({'error': 'Passwords do not match.'}, status=400)

        if new_pass == 'RVTTIsmartTvet@2024' or new_pass == 'SmartTVET@2024':
            return Response({'error': 'You cannot reuse the default password. Please choose a new one.'}, status=400)

        user.set_password(new_pass)
        user.must_change_password = False
        user.save()

        # Notify
        from .models import notify
        notify(
            recipient  = user,
            title      = 'Password changed successfully',
            body       = 'Your SmartTVET password was changed. If this was not you, contact the Registrar immediately.',
            notif_type = 'PASSWORD',
        )

        return Response({'message': 'Password changed successfully. Please log in again.'})


class RequestPasswordResetView(APIView):
    """
    POST /api/auth/request-password-reset/
    Student submits their email — creates a reset request visible to Registrar.
    No email server needed — Registrar sees it in their dashboard and resets manually.
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        from .models import notify, User
        email = request.data.get('email', '').lower().strip()
        if not email:
            return Response({'error': 'Email required.'}, status=400)

        try:
            user = User.objects.get(email=email, is_active=True)
        except User.DoesNotExist:
            # Don't reveal if email exists
            return Response({'message': 'If that email is registered, the Registrar has been notified to reset your password. Please visit the Registrar\'s office or wait for them to contact you.'})

        # Notify all Registrars
        registrars = User.objects.filter(role__name='REGISTRAR', is_active=True)
        for reg in registrars:
            notify(
                recipient  = reg,
                title      = f'Password reset request: {user.get_full_name()}',
                body       = f'{user.get_full_name()} ({user.email}) has requested a password reset. Go to Staff Management to reset their password.',
                notif_type = 'PASSWORD',
                link       = '/dashboard/principal/staff',
            )

        return Response({
            'message': 'Your request has been sent to the Registrar. Please visit the Registrar\'s office or wait to be contacted. Your current password still works until it is reset.'
        })
