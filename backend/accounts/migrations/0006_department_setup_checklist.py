from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('accounts', '0005_campusevent')]

    operations = [
        migrations.AddField(
            model_name='department',
            name='setup_checklist',
            field=models.JSONField(blank=True, default=dict),
        ),
    ]
