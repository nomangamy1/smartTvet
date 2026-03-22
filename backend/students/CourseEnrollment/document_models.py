from django.db import models

DOCUMENT_TYPES = [
    ('KCSE_CERT',          'KCSE Certificate / Transcript'),
    ('KCPE_CERT',          'KCPE Certificate'),
    ('BIRTH_CERT',         'Birth Certificate'),
    ('NATIONAL_ID',        'National ID / Waiting Card'),
    ('GUARDIAN_ID',        'Guardian / Parent ID'),
    ('APPLICATION_LETTER', 'Application Letter'),
    ('PASSPORT_PHOTO',     'Passport Photo'),
]

REQUIRED_DOCS = ['KCSE_CERT', 'BIRTH_CERT', 'NATIONAL_ID', 'APPLICATION_LETTER', 'PASSPORT_PHOTO']


def document_upload_path(instance, filename):
    from django.utils import timezone
    year = timezone.now().year
    student_id = instance.student.admission_number or f"pending_{instance.student.id}"
    ext = filename.split('.')[-1].lower()
    return f"student_docs/{year}/{student_id}/{instance.document_type}.{ext}"


class StudentDocument(models.Model):
    STATUS_CHOICES = [
        ('PENDING',  'Pending Review'),
        ('APPROVED', 'Approved'),
        ('REJECTED', 'Rejected — Resubmit Required'),
    ]
    student          = models.ForeignKey('students.StudentProfile', on_delete=models.CASCADE, related_name='documents')
    document_type    = models.CharField(max_length=30, choices=DOCUMENT_TYPES)
    file             = models.FileField(upload_to=document_upload_path)
    file_name        = models.CharField(max_length=255, blank=True)
    file_size        = models.IntegerField(default=0)
    status           = models.CharField(max_length=20, choices=STATUS_CHOICES, default='PENDING')
    rejection_reason = models.TextField(blank=True)
    uploaded_at      = models.DateTimeField(auto_now_add=True)
    reviewed_at      = models.DateTimeField(null=True, blank=True)
    reviewed_by      = models.ForeignKey('accounts.User', on_delete=models.SET_NULL, null=True, blank=True, related_name='reviewed_documents')

    @property
    def file_url(self):
        return self.file.url if self.file else None

    @property
    def is_image(self):
        return self.file_name.lower().split('.')[-1] in ('jpg','jpeg','png','gif','webp') if self.file_name else False

    def __str__(self):
        return f"{self.student.admission_number} — {self.get_document_type_display()}"

    class Meta:
        db_table        = 'student_documents'
        unique_together = ('student', 'document_type')
        ordering        = ['document_type']
