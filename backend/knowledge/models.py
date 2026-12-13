from django.db import models

CONTRIBUTION_TYPES = [
    ('NOTE',        'Notes / Summary'),
    ('DIAGRAM',     'Diagram / Image'),
    ('LINK',        'External Link'),
    ('EXPLANATION', 'Written Explanation'),
    ('QUESTION',    'Practice Question'),
]

STATUS_CHOICES = [
    ('PENDING',  'Pending Moderation'),
    ('APPROVED', 'Approved'),
    ('REJECTED', 'Rejected'),
]

BADGE_LEVELS = [
    ('NEWCOMER',    'Newcomer',    0),
    ('CONTRIBUTOR', 'Contributor', 5),
    ('MENTOR',      'Mentor',      20),
    ('EXPERT',      'Expert',      50),
    ('CHAMPION',    'Champion',    100),
]

def contribution_upload_path(instance, filename):
    return f"knowledge/unit_{instance.unit_id}/{instance.author_id}/{filename}"


class ContributorProfile(models.Model):
    student             = models.OneToOneField('accounts.User', on_delete=models.CASCADE, related_name='contributor_profile')
    score               = models.IntegerField(default=0)
    total_contributions = models.IntegerField(default=0)
    total_upvotes       = models.IntegerField(default=0)
    badge               = models.CharField(max_length=20, default='NEWCOMER')
    share_email         = models.BooleanField(default=False)
    bio                 = models.TextField(blank=True)
    updated_at          = models.DateTimeField(auto_now=True)

    def update_badge(self):
        for badge, label, threshold in reversed(BADGE_LEVELS):
            if self.score >= threshold:
                self.badge = badge
                break

    class Meta:
        db_table = 'contributor_profiles'
        ordering = ['-score']


class StudentContribution(models.Model):
    unit              = models.ForeignKey('assessment.CDACCUnit', on_delete=models.CASCADE, related_name='student_contributions')
    classes           = models.ManyToManyField('programmes.ClassGroup', blank=True, related_name='knowledge_contributions')
    author            = models.ForeignKey('accounts.User', on_delete=models.CASCADE, related_name='contributions')
    contribution_type = models.CharField(max_length=20, choices=CONTRIBUTION_TYPES)
    title             = models.CharField(max_length=200)
    description       = models.TextField(blank=True)
    body              = models.TextField(blank=True)
    answer            = models.TextField(blank=True)
    file              = models.FileField(upload_to=contribution_upload_path, null=True, blank=True)
    file_name         = models.CharField(max_length=255, blank=True)
    file_size         = models.IntegerField(default=0)
    external_url      = models.URLField(blank=True)
    status            = models.CharField(max_length=20, choices=STATUS_CHOICES, default='PENDING')
    moderated_by      = models.ForeignKey('accounts.User', on_delete=models.SET_NULL, null=True, blank=True, related_name='moderated_contributions')
    moderation_note   = models.TextField(blank=True)
    moderated_at      = models.DateTimeField(null=True, blank=True)
    upvote_count      = models.IntegerField(default=0)
    view_count        = models.IntegerField(default=0)
    created_at        = models.DateTimeField(auto_now_add=True)
    updated_at        = models.DateTimeField(auto_now=True)

    @property
    def is_image(self):
        return self.file_name.lower().split('.')[-1] in ('jpg','jpeg','png','gif','webp') if self.file_name else False

    class Meta:
        db_table = 'student_contributions'
        ordering = ['-created_at']


class ContributionVote(models.Model):
    contribution = models.ForeignKey(StudentContribution, on_delete=models.CASCADE, related_name='votes')
    voter        = models.ForeignKey('accounts.User', on_delete=models.CASCADE, related_name='votes_cast')
    created_at   = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table        = 'contribution_votes'
        unique_together = ('contribution', 'voter')


class ContributionComment(models.Model):
    contribution = models.ForeignKey(StudentContribution, on_delete=models.CASCADE, related_name='comments')
    author       = models.ForeignKey('accounts.User', on_delete=models.CASCADE, related_name='knowledge_comments')
    text         = models.TextField()
    created_at   = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'contribution_comments'
        ordering = ['created_at']
