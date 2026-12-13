from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ('resources', '0008_unitassessment_is_practical_performancecriterion_and_more'),
        ('students', '0003_studentprofile_class_group'),
        ('competency', '0003_assessment_governance'),
    ]

    operations = [
        migrations.AddField(model_name='unitassessment', name='moderation_status', field=models.CharField(choices=[('DRAFT', 'Draft'), ('SUBMITTED', 'Submitted'), ('APPROVED', 'Approved'), ('REVISION_REQUIRED', 'Revision required')], default='DRAFT', max_length=20)),
        migrations.AddField(model_name='unitassessment', name='moderation_note', field=models.TextField(blank=True)),
        migrations.AddField(model_name='unitassessment', name='moderated_at', field=models.DateTimeField(blank=True, null=True)),
        migrations.AddField(model_name='unitassessment', name='moderated_by', field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='moderated_unit_assessments', to=settings.AUTH_USER_MODEL)),
        migrations.AddField(model_name='unitassessmentmark', name='approval_status', field=models.CharField(choices=[('RECORDED', 'Recorded'), ('PENDING_APPROVAL', 'Pending approval'), ('APPROVED', 'Approved'), ('REJECTED', 'Rejected')], default='RECORDED', max_length=20)),
        migrations.AddField(model_name='unitassessmentmark', name='approved_at', field=models.DateTimeField(blank=True, null=True)),
        migrations.AddField(model_name='unitassessmentmark', name='approved_by', field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='approved_unit_marks', to=settings.AUTH_USER_MODEL)),
        migrations.CreateModel(
            name='PracticalObservation',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('checklist', models.JSONField(blank=True, default=dict)),
                ('assessor_comments', models.TextField(blank=True)),
                ('assessor_signature', models.CharField(blank=True, max_length=150)),
                ('assessor_signed_at', models.DateTimeField(blank=True, null=True)),
                ('student_signature', models.CharField(blank=True, max_length=150)),
                ('student_signed_at', models.DateTimeField(blank=True, null=True)),
                ('hod_signature', models.CharField(blank=True, max_length=150)),
                ('hod_signed_at', models.DateTimeField(blank=True, null=True)),
                ('result', models.CharField(choices=[('NOT_ASSESSED', 'Not assessed'), ('COMPETENT', 'Competent'), ('NOT_YET_COMPETENT', 'Not yet competent')], default='NOT_ASSESSED', max_length=20)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('assessment', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='practical_observations', to='resources.unitassessment')),
                ('student', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='practical_observations', to='students.studentprofile')),
            ],
        ),
        migrations.AddConstraint(
            model_name='practicalobservation',
            constraint=models.UniqueConstraint(fields=('assessment', 'student'), name='unique_practical_observation'),
        ),
    ]
