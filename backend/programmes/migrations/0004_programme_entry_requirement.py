from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('programmes', '0003_classgroup_class_teacher'),
    ]

    operations = [
        migrations.AddField(
            model_name='programme',
            name='entry_requirement',
            field=models.CharField(blank=True, default='', max_length=255),
        ),
    ]
