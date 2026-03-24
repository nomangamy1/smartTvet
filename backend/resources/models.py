from django.db import models

RESOURCE_TYPES = [
    ('PDF',   'PDF Document'),
    ('WORD',  'Word Document'),
    ('IMAGE', 'Image / Diagram'),
    ('LINK',  'External Link'),
]

def resource_upload_path(instance, filename):
    return f"resources/unit_{instance.unit_id}/{filename}"

class LearningResource(models.Model):
    unit          = models.ForeignKey('assessment.CDACCUnit', on_delete=models.CASCADE, related_name='resources')
    title         = models.CharField(max_length=200)
    description   = models.TextField(blank=True)
    resource_type = models.CharField(max_length=10, choices=RESOURCE_TYPES)
    file          = models.FileField(upload_to=resource_upload_path, null=True, blank=True)
    file_name     = models.CharField(max_length=255, blank=True)
    file_size     = models.IntegerField(default=0)
    external_url  = models.URLField(blank=True)
    uploaded_by   = models.ForeignKey('accounts.User', on_delete=models.SET_NULL, null=True, related_name='uploaded_resources')
    is_published  = models.BooleanField(default=True)
    view_count    = models.IntegerField(default=0)
    created_at    = models.DateTimeField(auto_now_add=True)
    updated_at    = models.DateTimeField(auto_now=True)

    @property
    def file_url(self):
        return self.file.url if self.file else None

    @property
    def is_image(self):
        return self.file_name.lower().split('.')[-1] in ('jpg','jpeg','png','gif','webp') if self.file_name else False

    @property
    def comment_count(self):
        return self.comments.count()

    def __str__(self):
        return f"{self.unit.unit_code} — {self.title}"

    class Meta:
        db_table = 'learning_resources'
        ordering = ['-created_at']


class ResourceComment(models.Model):
    resource   = models.ForeignKey(LearningResource, on_delete=models.CASCADE, related_name='comments')
    author     = models.ForeignKey('accounts.User', on_delete=models.CASCADE, related_name='resource_comments')
    text       = models.TextField()
    reply_to   = models.ForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True, related_name='replies')
    is_answer  = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'resource_comments'
        ordering = ['created_at']


class ResourceView(models.Model):
    resource  = models.ForeignKey(LearningResource, on_delete=models.CASCADE, related_name='views')
    user      = models.ForeignKey('accounts.User', on_delete=models.CASCADE)
    viewed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table        = 'resource_views'
        unique_together = ('resource', 'user')
