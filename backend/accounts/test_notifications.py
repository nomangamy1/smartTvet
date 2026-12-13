from rest_framework.test import APIClient
from django.test import TestCase

from .models import Notification, Role, User


class NotificationWorkflowTests(TestCase):
    def setUp(self):
        role = Role.objects.create(name='STUDENT')
        self.user = User.objects.create_user(
            email='notification-student@example.test',
            password='Long-Valid-Password-11!',
            role=role,
        )
        self.other = User.objects.create_user(
            email='other-student@example.test',
            password='Long-Valid-Password-12!',
            role=role,
        )
        self.notification = Notification.objects.create(
            recipient=self.user,
            title='Welcome',
            body='Your account is ready.',
        )
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def test_user_can_list_read_and_mark_notifications(self):
        listing = self.client.get('/api/auth/notifications/')
        self.assertEqual(listing.status_code, 200)
        self.assertEqual(listing.data['unread_count'], 1)
        self.assertEqual(listing.data['notifications'][0]['title'], 'Welcome')

        read = self.client.post(f'/api/auth/notifications/{self.notification.pk}/read/')
        self.assertEqual(read.status_code, 200)
        self.assertTrue(read.data['is_read'])

        listing = self.client.get('/api/auth/notifications/')
        self.assertEqual(listing.data['unread_count'], 0)

    def test_user_cannot_read_another_users_notification(self):
        self.client.force_authenticate(self.other)
        response = self.client.post(f'/api/auth/notifications/{self.notification.pk}/read/')
        self.assertEqual(response.status_code, 404)
