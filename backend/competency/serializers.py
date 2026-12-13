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
    unit_name = serializers.CharField(source='unit.unit_name', read_only=True)
    unit_code = serializers.CharField(source='unit.unit_code', read_only=True)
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
    uploaded_by_name = serializers.CharField(source='uploaded_by.get_full_name', read_only=True, default=None)

    class Meta:
        model = Evidence
        fields = ['id', 'evidence_type', 'evidence_type_display', 'title',
                  'file', 'description', 'uploaded_by_name', 'uploaded_at']
        read_only_fields = ['uploaded_at', 'uploaded_by_name']

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data['file'] = f'/api/competency/evidence/{instance.pk}/file/' if instance.file else None
        return data


# ── Assessment ────────────────────────────────────────────────

class AssessmentSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.user.get_full_name', read_only=True)
    admission_number = serializers.CharField(source='student.admission_number', read_only=True)
    unit_name = serializers.CharField(source='competency_unit.unit.unit_name', read_only=True)
    unit_code = serializers.CharField(source='competency_unit.unit.unit_code', read_only=True)
    trainer_name = serializers.CharField(source='trainer.get_full_name', read_only=True, default=None)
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
            'retake_status', 'retake_reason', 'moderation_note',
            'reviewed_at',
            'created_at', 'updated_at',
        ]


class AssessmentListSerializer(serializers.ModelSerializer):
    """Lightweight for tables."""
    student_name = serializers.CharField(source='student.user.get_full_name', read_only=True)
    admission_number = serializers.CharField(source='student.admission_number', read_only=True)
    unit_code = serializers.CharField(source='competency_unit.unit.unit_code', read_only=True)
    unit_name = serializers.CharField(source='competency_unit.unit.unit_name', read_only=True)

    class Meta:
        model = Assessment
        fields = [
            'id', 'student_name', 'admission_number',
            'unit_code', 'unit_name', 'attempt_number',
            'assessment_date', 'status', 'total_score', 'is_competent',
            'retake_status',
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

    def validate(self, attrs):
        from attendance.access import teaching_department

        user = self.context['request'].user
        if user.role_name not in ('TRAINER', 'HOD'):
            raise serializers.ValidationError('Only trainers and teaching HODs can submit assessments.')
        department = teaching_department(user)
        student = attrs['student_id']
        unit = attrs['competency_unit_id']
        if student.status != 'ACTIVE' or student.programme.department.staff_department_id != department.pk:
            raise serializers.ValidationError({'student_id': 'Choose an active student from your department.'})
        if unit.unit.programme_id != student.programme_id or not student.class_group_id or not student.module_declarations.filter(
            schedule__class_group=student.class_group, declared_units=unit.unit,
        ).exists():
            raise serializers.ValidationError({'competency_unit_id': 'The student must be enrolled in this unit for their class.'})
        if user.role_name == 'TRAINER':
            from employment.teaching_access import trainer_assignments
            if not trainer_assignments(user).filter(
                schedule__class_group=student.class_group, unit=unit.unit,
                schedule__student_declarations__student=student,
                schedule__student_declarations__declared_units=unit.unit,
            ).exists():
                raise serializers.ValidationError({'competency_unit_id': 'You are not assigned to this student’s class and unit.'})
        if attrs['attempt_number'] not in (1, 2, 3):
            raise serializers.ValidationError({'attempt_number': 'Choose attempt 1, 2, or 3.'})
        if Assessment.objects.filter(student=student, competency_unit=unit, attempt_number=attrs['attempt_number']).exists():
            raise serializers.ValidationError({'attempt_number': 'This assessment attempt already exists.'})
        criteria = {item.pk: item for item in unit.criteria.all()}
        scores = attrs['scores']
        score_ids = [item['criteria_id'] for item in scores]
        if not criteria or len(score_ids) != len(set(score_ids)) or set(score_ids) != set(criteria):
            raise serializers.ValidationError({'scores': 'Score each criterion exactly once; a configured rubric is required.'})
        for score in scores:
            criterion = criteria[score['criteria_id']]
            if criterion.max_score <= 0 or score['score'] < 0 or score['score'] > criterion.max_score:
                raise serializers.ValidationError({'scores': 'Scores must be within each criterion’s valid range.'})
        return attrs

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
            criteria = RubricCriteria.objects.get(pk=score_data['criteria_id'], competency_unit=competency_unit)
            RubricScore.objects.create(
                assessment=assessment,
                criteria=criteria,
                score=score_data['score'],
                assessor_comment=score_data.get('assessor_comment', ''),
            )

        # Compute final score
        assessment.compute_and_save_score()

        # Run AI skill gap detection
        from ai_engine.predictors.skill_gap import detect_skill_gaps
        detect_skill_gaps(student)

        return assessment


# ── Skill Gap ─────────────────────────────────────────────────

class SkillGapFlagSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.user.get_full_name', read_only=True)
    admission_number = serializers.CharField(source='student.admission_number', read_only=True)
    unit_name = serializers.CharField(source='competency_unit.unit.unit_name', read_only=True, default='')
    severity_display = serializers.CharField(source='get_severity_display', read_only=True)

    class Meta:
        model = SkillGapFlag
        fields = [
            'id', 'student_name', 'admission_number', 'unit_name',
            'category', 'severity', 'severity_display',
            'description', 'recommendation', 'is_resolved', 'created_at',
        ]


class HODStudentSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source='user.get_full_name', read_only=True)
    programme_name = serializers.CharField(source='programme.name', read_only=True)
    programme_code = serializers.CharField(source='programme.code', read_only=True)
    class_code = serializers.CharField(source='class_group.code', read_only=True, default=None)

    class Meta:
        from students.models import StudentProfile
        model = StudentProfile
        fields = ['id', 'name', 'admission_number', 'programme_name', 'programme_code', 'class_code']