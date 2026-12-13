from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ('employment', '0007_alter_modulephase_id'),
        ('accounts', '0006_department_setup_checklist'),
    ]

    operations = [
        migrations.CreateModel(
            name='TrainerAlias',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('name', models.CharField(max_length=200)),
                ('shortform', models.CharField(max_length=50)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('department', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='timetable_trainer_aliases', to='accounts.department')),
                ('trainer', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='timetable_aliases', to=settings.AUTH_USER_MODEL)),
            ],
            options={
                'ordering': ['shortform', 'name'],
            },
        ),
        migrations.AddConstraint(
            model_name='traineralias',
            constraint=models.UniqueConstraint(
                fields=('department', 'shortform'),
                name='unique_department_trainer_shortform',
            ),
        ),
    ]
