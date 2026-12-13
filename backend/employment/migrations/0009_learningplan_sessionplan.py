from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ('employment', '0008_traineralias'),
        ('assessment', '0002_initial'),
    ]

    operations = [
        migrations.CreateModel(
            name='LearningPlan',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('title', models.CharField(max_length=200)),
                ('file', models.FileField(max_length=255, upload_to='learning_plans/%Y/%m/')),
                ('file_name', models.CharField(max_length=255)),
                ('extracted_text', models.TextField(blank=True)),
                ('objectives', models.JSONField(blank=True, default=list)),
                ('reviewed', models.BooleanField(default=False)),
                ('uploaded_at', models.DateTimeField(auto_now_add=True)),
                ('schedule', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='learning_plans', to='employment.moduleschedule')),
                ('unit', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='learning_plans', to='assessment.cdaccunit')),
                ('uploaded_by', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='uploaded_learning_plans', to=settings.AUTH_USER_MODEL)),
            ],
        ),
        migrations.CreateModel(
            name='SessionPlan',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('planned_date', models.DateField()),
                ('starts_at', models.TimeField()),
                ('ends_at', models.TimeField()),
                ('title', models.CharField(max_length=200)),
                ('objectives', models.JSONField(blank=True, default=list)),
                ('content', models.TextField(blank=True)),
                ('status', models.CharField(choices=[('DRAFT', 'Draft'), ('PUBLISHED', 'Published'), ('CANCELLED', 'Cancelled')], default='DRAFT', max_length=20)),
                ('notify_sent', models.BooleanField(default=False)),
                ('notify_sent_at', models.DateTimeField(blank=True, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('created_by', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='created_session_plans', to=settings.AUTH_USER_MODEL)),
                ('learning_plan', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='session_plans', to='employment.learningplan')),
                ('lesson', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='session_plans', to='employment.timetablelesson')),
                ('schedule', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='session_plans', to='employment.moduleschedule')),
                ('unit', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='session_plans', to='assessment.cdaccunit')),
            ],
        ),
    ]
