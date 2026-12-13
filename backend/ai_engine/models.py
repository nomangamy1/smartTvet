from django.db import models
from django.conf import settings
 


class AIEvent(models.Model):
	EVENT_TYPES = [
		('CTA_CLICK', 'Landing CTA Click'),
		('AI_ACCEPT', 'AI Recommendation Accepted'),
		('AI_QUERY', 'AI Advisor Query'),
	]
	event_type = models.CharField(max_length=50, choices=EVENT_TYPES)
	user = models.ForeignKey(getattr(settings, 'AUTH_USER_MODEL', 'auth.User'), null=True, blank=True, on_delete=models.SET_NULL)
	payload = models.JSONField(default=dict, blank=True)
	created_at = models.DateTimeField(auto_now_add=True)

	class Meta:
		db_table = 'ai_events'
		ordering = ['-created_at']

	def __str__(self):
		return f"{self.event_type} @ {self.created_at}"


class SavedConversation(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='saved_ai_conversations')
    context = models.CharField(max_length=32)
    messages = models.JSONField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at', '-id']


class DailyAdvisorUsage(models.Model):
    date = models.DateField(unique=True)
    history_views = models.PositiveIntegerField(default=0)
