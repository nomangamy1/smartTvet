from rest_framework import serializers
from django.db import transaction
from .models import CompetencyUnit, RubricCriteria, Assessment, RubricScore, Evidence, SkillGapFlag


class RubricCriteriaSerializer(serializers.ModelSerializer):
    category_display = serializers.CharField(source='get_category_display', read_only=True)

    class Meta:
        model = RubricCriteria
        fields = ['id', 'name', 'description', 'category', 'category_display',
                  'max_score', 'weight', 'order']


class CompetencyUnitSerializer(serializers.ModelSerializer):
    unit_name = serializers.CharField(source='unit.name', read_only=True)
    unit_code = serializers.CharField(source='unit.code', read_only=True)
    programme_name = serializers.CharField(source='unit.programme.name', read_only=True)
    criteria = RubricCriteriaSerializer(many=True, read_only=True)
    criteria_count = serializers.SerializerMethodField()

    class Meta:
        model = CompetencyUnit
        fields = ['id', 'unit_name', 'unit_code', 'programme_name',
                  'description', 'passing_score', 'criteria', 'criteria_count']

    def get_criteria_count(self, obj):
        return obj.criteria.count()


# ── Rubric Score ──────────────────────────────────────────────

class RubricScoreInputSerializer(serializers.Serializer):
    """Used when submitting scores for each criterion."""
    criteria_id = serializers.IntegerField()
    score = serializers.DecimalField(max_digits=5, decimal_places=2)
    assessor_comment = serializers.CharField(required=False, allow_blank=True)


class RubricScoreSerializer(serializers.ModelSerializer):
    criteria_name = serializers.CharField(source='criteria.name', read_only=True)
    criteria_category = serializers.CharField(source='criteria.get_category_display', read_only=True)
    max_score = serializers.IntegerField(source='criteria.max_score', read_only=True)
    percentage = serializers.SerializerMethodField()

    class Meta:
        model = RubricScore
        fields = ['id', 'criteria', 'criteria_name', 'criteria_category',
                  'max_score', 'score', 'percentage', 'assessor_comment']

    def get_percentage(self, obj):
        if obj.criteria.max_score:
            return round((float(obj.score) / obj.criteria.max_score) * 100, 1)
        return 0


# ── Evidence ──────────────────────────────────────────────────

class EvidenceSerializer(serializers.ModelSerializer):
    evidence_type_display = serializers.CharField(source='get_evidence_type_display', read_only=True)
    uploaded_by_name = serializers.CharField(source='uploaded_by.full_name', read_only=True)

    class Meta:
        model = Evidence
        fields = ['id', 'evidence_type', 'evidence_type_display', 'title',
                  'file', 'description', 'uploaded_by_name', 'uploaded_at']
        read_only_fields = ['uploaded_at', 'uploaded_by_name']


# ── Assessment ────────────────────────────────────────────────

class AssessmentSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.user.full_name', read_only=True)
    admission_number = serializers.CharField(source='student.admission_number', read_only=True)
    unit_name = serializers.CharField(source='competency_unit.unit.name', read_only=True)
    unit_code = serializers.CharField(source='competency_unit.unit.code', read_only=True)
    trainer_name = serializers.CharField(source='trainer.full_name', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    rubric_scores = RubricScoreSerializer(many=True, read_only=True)
    evidence = EvidenceSerializer(many=True, read_only=True)
    passing_score = serializers.IntegerField(source='competency_unit.passing_score', read_only=True)

    class Meta:
        model = Assessment
        fields = [
            'id', 'student_name', 'admission_number',
            'unit_name', 'unit_code', 'trainer_name',
            'attempt_number', 'assessment_date', 'venue',
            'status', 'status_display',
            'total_score', 'is_competent', 'passing_score',
            'trainer_remarks', 'rubric_scores', 'evidence',
            'created_at', 'updated_at',
        ]


class AssessmentListSerializer(serializers.ModelSerializer):
    """Lightweight for tables."""
    student_name = serializers.CharField(source='student.user.full_name', read_only=True)
    admission_number = serializers.CharField(source='student.admission_number', read_only=True)
    unit_code = serializers.CharField(source='competency_unit.unit.code', read_only=True)
    unit_name = serializers.CharField(source='competency_unit.unit.name', read_only=True)

    class Meta:
        model = Assessment
        fields = [
            'id', 'student_name', 'admission_number',
            'unit_code', 'unit_name', 'attempt_number',
            'assessment_date', 'status', 'total_score', 'is_competent',
        ]


# ── Submit Assessment (Create + Scores in one call) ───────────

class SubmitAssessmentSerializer(serializers.Serializer):
    """
    Trainer submits a full assessment with rubric scores in one API call.
    """
    student_id = serializers.IntegerField()
    competency_unit_id = serializers.IntegerField()
    attempt_number = serializers.IntegerField(default=1)
    assessment_date = serializers.DateField()
    venue = serializers.CharField(required=False, allow_blank=True)
    trainer_remarks = serializers.CharField(required=False, allow_blank=True)
    scores = RubricScoreInputSerializer(many=True)

    def validate_competency_unit_id(self, value):
        try:
            return CompetencyUnit.objects.get(pk=value)
        except CompetencyUnit.DoesNotExist:
            raise serializers.ValidationError("Competency unit not found.")

    def validate_student_id(self, value):
        from students.models import StudentProfile
        try:
            return StudentProfile.objects.get(pk=value)
        except StudentProfile.DoesNotExist:
            raise serializers.ValidationError("Student not found.")

    @transaction.atomic
    def create(self, validated_data):
        scores_data = validated_data.pop('scores')
        competency_unit = validated_data.pop('competency_unit_id')
        student = validated_data.pop('student_id')
        trainer = self.context['request'].user

        assessment = Assessment.objects.create(
            student=student,
            competency_unit=competency_unit,
            trainer=trainer,
            attempt_number=validated_data.get('attempt_number', 1),
            assessment_date=validated_data['assessment_date'],
            venue=validated_data.get('venue', ''),
            trainer_remarks=validated_data.get('trainer_remarks', ''),
            status='SUBMITTED',
        )

        for score_data in scores_data:
            try:
                criteria = RubricCriteria.objects.get(
                    pk=score_data['criteria_id'],
                    competency_unit=competency_unit
                )
                RubricScore.objects.create(
                    assessment=assessment,
                    criteria=criteria,
                    score=score_data['score'],
                    assessor_comment=score_data.get('assessor_comment', ''),
                )
            except RubricCriteria.DoesNotExist:
                pass

        # Compute final score
        assessment.compute_and_save_score()

        # Run AI skill gap detection
        from ai_engine.predictors.skill_gap import detect_skill_gaps
        detect_skill_gaps(student)

        return assessment


# ── Skill Gap ─────────────────────────────────────────────────

class SkillGapFlagSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.user.full_name', read_only=True)
    admission_number = serializers.CharField(source='student.admission_number', read_only=True)
    unit_name = serializers.CharField(source='competency_unit.unit.name', read_only=True, default='')
    severity_display = serializers.CharField(source='get_severity_display', read_only=True)

    class Meta:
        model = SkillGapFlag
        fields = [
            'id', 'student_name', 'admission_number', 'unit_name',
            'category', 'severity', 'severity_display',
            'description', 'recommendation', 'is_resolved', 'created_at',
        ]