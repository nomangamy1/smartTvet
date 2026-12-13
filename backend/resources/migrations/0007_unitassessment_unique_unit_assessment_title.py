from django.db import migrations, models
from django.db.models.functions import Lower


class Migration(migrations.Migration):
    dependencies = [
        ('resources', '0006_unitassessment_unitassessmentmark_and_more'),
    ]

    operations = [
        migrations.AddConstraint(
            model_name='unitassessment',
            constraint=models.UniqueConstraint(
                'schedule', 'unit', Lower('title'), name='unique_unit_assessment_title',
            ),
        ),
    ]
