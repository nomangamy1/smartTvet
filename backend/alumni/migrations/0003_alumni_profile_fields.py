from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ('alumni', '0002_initial'),
        ('programmes', '0005_programme_active_class_threshold'),
    ]

    operations = [
        migrations.AddField(model_name='alumniprofile', name='programme_completed', field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='alumni_profiles', to='programmes.programme')),
        migrations.AddField(model_name='alumniprofile', name='certificate_number', field=models.CharField(blank=True, max_length=100)),
        migrations.AddField(model_name='alumniprofile', name='graduation_year', field=models.PositiveSmallIntegerField(blank=True, null=True)),
        migrations.AddField(model_name='alumniprofile', name='intake_month', field=models.CharField(blank=True, max_length=3)),
        migrations.AddField(model_name='alumniprofile', name='current_role', field=models.CharField(blank=True, max_length=255)),
        migrations.AddField(model_name='alumniprofile', name='current_company', field=models.CharField(blank=True, max_length=255)),
        migrations.AddField(model_name='alumniprofile', name='industry_sector', field=models.CharField(blank=True, max_length=255)),
    ]
