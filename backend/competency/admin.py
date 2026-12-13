from django.contrib import admin
from .models import CompetencyUnit, RubricCriteria, Assessment, RubricScore, Evidence, SkillGapFlag


class RubricCriteriaInline(admin.TabularInline):
    model = RubricCriteria
    extra = 1
    fields = ['name', 'category', 'max_score', 'weight', 'order']


class RubricScoreInline(admin.TabularInline):
    model = RubricScore
    extra = 0
    fields = ['criteria', 'score', 'assessor_comment']
    readonly_fields = ['criteria']


class EvidenceInline(admin.TabularInline):
    model = Evidence
    extra = 0
    fields = ['evidence_type', 'title', 'file', 'uploaded_by']
    readonly_fields = ['uploaded_by']


@admin.register(CompetencyUnit)
class CompetencyUnitAdmin(admin.ModelAdmin):
    list_display = ['unit', 'passing_score', 'get_criteria_count']
    search_fields = ['unit__unit_name', 'unit__unit_code']
    inlines = [RubricCriteriaInline]

    def get_criteria_count(self, obj):
        return obj.criteria.count()
    get_criteria_count.short_description = 'Criteria'


@admin.register(Assessment)
class AssessmentAdmin(admin.ModelAdmin):
    list_display = [
        'student', 'competency_unit', 'trainer',
        'attempt_number', 'assessment_date',
        'total_score', 'is_competent', 'status'
    ]
    list_filter = ['status', 'is_competent', 'assessment_date']
    search_fields = ['student__admission_number', 'student__user__first_name']
    readonly_fields = ['total_score', 'is_competent', 'created_at', 'updated_at']
    inlines = [RubricScoreInline, EvidenceInline]


@admin.register(SkillGapFlag)
class SkillGapFlagAdmin(admin.ModelAdmin):
    list_display = ['student', 'category', 'severity', 'is_resolved', 'created_at']
    list_filter = ['severity', 'is_resolved', 'category']
    search_fields = ['student__admission_number']