from datetime import timedelta
from io import StringIO

from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import Role, User
from ai_engine.models import DailyAdvisorUsage, SavedConversation


class AIInteractionPrivacyTests(TestCase):
    def setUp(self):
        student = Role.objects.create(name='STUDENT')
        self.user = User.objects.create_user(email='student@example.test', role=student)
        self.other = User.objects.create_user(email='other@example.test', role=student)
        self.principal = User.objects.create_user(email='principal@example.test', role=Role.objects.create(name='PRINCIPAL'))
        self.client = APIClient()
        self.client.force_authenticate(self.user)
        self.payload = {
            'context': 'attendance',
            'messages': [{'role': 'user', 'text': 'My question'}, {'role': 'assistant', 'text': 'An answer'}],
            'confirm_save': True,
        }

    def test_explicit_save_owner_access_and_deletion(self):
        for value in (False, None):
            payload = {**self.payload}
            if value is None:
                del payload['confirm_save']
            else:
                payload['confirm_save'] = value
            self.assertEqual(self.client.post('/api/ai/conversations/', payload, format='json').status_code, 400)
        self.assertFalse(SavedConversation.objects.exists())
        response = self.client.post('/api/ai/conversations/', self.payload, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        chat_id = response.data['id']
        own = self.client.get('/api/ai/conversations/')
        self.assertEqual(own.data['count'], 1)
        self.assertIn('no-store', own['Cache-Control'])
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get('/api/ai/conversations/').data['count'], 0)
        self.assertEqual(self.client.delete(f'/api/ai/conversations/{chat_id}/').status_code, 404)
        self.client.force_authenticate(self.principal)
        self.assertEqual(self.client.get('/api/ai/conversations/').data['count'], 0)
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.delete(f'/api/ai/conversations/{chat_id}/').status_code, 204)
        self.assertFalse(SavedConversation.objects.exists())

    def test_payload_validation_and_disabled_assistant(self):
        bad = {**self.payload, 'messages': [{'role': 'system', 'text': 'hello'}]}
        self.assertEqual(self.client.post('/api/ai/conversations/', bad, format='json').status_code, 400)
        bad['messages'] = [{'role': 'user', 'text': 'x' * 4001}]
        self.assertEqual(self.client.post('/api/ai/conversations/', bad, format='json').status_code, 400)
        self.assertEqual(self.client.post('/api/ai/advisor/', {'prompt': 'test'}, format='json').status_code, 503)
        self.assertEqual(self.client.post('/api/ai/telemetry/', {}, format='json').status_code, 404)

    def test_usage_is_aggregate_and_does_not_accept_payloads(self):
        self.assertEqual(self.client.post('/api/ai/usage/', {'question': 'private'}, format='json').status_code, 400)
        self.assertEqual(self.client.post('/api/ai/usage/').status_code, 204)
        self.assertEqual(self.client.post('/api/ai/usage/').status_code, 204)
        self.assertEqual(DailyAdvisorUsage.objects.get().history_views, 2)
        self.assertEqual(self.client.get('/api/ai/usage/').status_code, 403)
        self.client.force_authenticate(self.principal)
        self.assertEqual(self.client.get('/api/ai/usage/').data['history_views'], 2)

    def test_expired_data_hidden_and_purged(self):
        old = SavedConversation.objects.create(user=self.user, context='results', messages=self.payload['messages'])
        SavedConversation.objects.filter(pk=old.pk).update(created_at=timezone.now() - timedelta(days=91))
        current = SavedConversation.objects.create(user=self.user, context='results', messages=self.payload['messages'])
        DailyAdvisorUsage.objects.create(date=timezone.localdate() - timedelta(days=90), history_views=3)
        DailyAdvisorUsage.objects.create(date=timezone.localdate(), history_views=1)
        self.assertEqual(self.client.get('/api/ai/conversations/').data['count'], 1)
        call_command('purge_ai_interactions', stdout=StringIO())
        self.assertFalse(SavedConversation.objects.filter(pk=old.pk).exists())
        self.assertTrue(SavedConversation.objects.filter(pk=current.pk).exists())
        self.assertEqual(DailyAdvisorUsage.objects.count(), 1)

    def test_delete_all_is_limited_to_owner(self):
        SavedConversation.objects.create(user=self.user, context='results', messages=self.payload['messages'])
        other = SavedConversation.objects.create(user=self.other, context='results', messages=self.payload['messages'])
        self.assertEqual(self.client.delete('/api/ai/conversations/').status_code, 204)
        self.assertTrue(SavedConversation.objects.filter(pk=other.pk).exists())
