from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('programmes', '0004_programme_entry_requirement')]

    operations = [
        migrations.AddField(
            model_name='programme',
            name='is_active',
            field=models.BooleanField(default=True),
        ),
        migrations.AddField(
            model_name='classgroup',
            name='attendance_threshold_percent',
            field=models.PositiveSmallIntegerField(default=75),
        ),
    ]
