from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('attendance', '0004_studentcheckin_checkinwindow_attendancechange_and_more'),
    ]

    operations = [
        migrations.AlterField(
            model_name='dropoutriskprofile',
            name='attendance_rate',
            field=models.DecimalField(blank=True, decimal_places=2, max_digits=5, null=True),
        ),
    ]
