from urllib.parse import urlencode, urlsplit

from django.conf import settings
from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.core.exceptions import ImproperlyConfigured
from django.core.mail import send_mail
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode


class StaffPasswordTokenGenerator(PasswordResetTokenGenerator):
    def _make_hash_value(self, user, timestamp):
        value = super()._make_hash_value(user, timestamp)
        return f'{value}{user.token_version}' if user.token_version else value


password_token_generator = StaffPasswordTokenGenerator()


def frontend_url():
    base_url = settings.FRONTEND_PUBLIC_URL.rstrip('/')
    parsed = urlsplit(base_url)
    if not parsed.hostname or parsed.scheme not in ('http', 'https') or parsed.query or parsed.fragment:
        raise ImproperlyConfigured('FRONTEND_PUBLIC_URL must be an absolute web URL.')
    if not settings.DEBUG and parsed.scheme != 'https':
        raise ImproperlyConfigured('FRONTEND_PUBLIC_URL must use HTTPS outside development.')
    if not settings.DEFAULT_FROM_EMAIL:
        raise ImproperlyConfigured('DEFAULT_FROM_EMAIL must be configured.')
    if settings.EMAIL_BACKEND == 'django.core.mail.backends.smtp.EmailBackend' and not settings.EMAIL_HOST:
        raise ImproperlyConfigured('EMAIL_HOST must be configured.')
    return base_url


def send_password_link(user):
    base_url = frontend_url()
    params = urlencode({
        'uid': urlsafe_base64_encode(force_bytes(user.pk)),
        'token': password_token_generator.make_token(user),
    })
    link = f'{base_url}/set-password?{params}'
    sent = send_mail(
        'Set your SmartTVET password',
        f'Use this link to set your password: {link}\n\nThe link expires in 24 hours and can be used once.',
        settings.DEFAULT_FROM_EMAIL,
        [user.email],
        fail_silently=False,
    )
    if sent != 1:
        raise OSError('Invitation email was not accepted by the email backend.')
