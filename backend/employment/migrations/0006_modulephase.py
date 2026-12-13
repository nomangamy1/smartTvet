from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [('employment', '0005_teachingassignment_and_more')]

    operations = [
        migrations.CreateModel(
            name='ModulePhase',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('phase', models.CharField(choices=[('1', 'Phase 1'), ('2', 'Phase 2'), ('3', 'Phase 3')], max_length=1)),
                ('name', models.CharField(max_length=200)),
                ('starts_on', models.DateField()),
                ('ends_on', models.DateField()),
                ('module', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='phases', to='employment.programmemodule')),
            ],
            options={'db_table': 'programme_module_phases'},
        ),
        migrations.AddConstraint(
            model_name='modulephase',
            constraint=models.UniqueConstraint(fields=('module', 'phase'), name='unique_module_phase'),
        ),
    ]
