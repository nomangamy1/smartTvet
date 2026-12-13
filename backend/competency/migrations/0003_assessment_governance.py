from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [('competency', '0002_initial'), ('accounts', '0006_department_setup_checklist')]

    operations = [
        migrations.AddField(model_name='assessment', name='retake_status', field=models.CharField(choices=[('NONE', 'No retake'), ('REQUESTED', 'Retake requested'), ('APPROVED', 'Retake approved'), ('REJECTED', 'Retake rejected')], default='NONE', max_length=20)),
        migrations.AddField(model_name='assessment', name='retake_reason', field=models.TextField(blank=True)),
        migrations.AddField(model_name='assessment', name='moderation_note', field=models.TextField(blank=True)),
        migrations.AddField(model_name='assessment', name='reviewed_at', field=models.DateTimeField(blank=True, null=True)),
        migrations.AddField(model_name='assessment', name='reviewed_by', field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='reviewed_assessment_attempts', to='accounts.user')),
    ]
