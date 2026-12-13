"""
SmartTVET AI Skill Gap Detector
Analyses a student's assessment history to detect
persistent weak areas by competency category.

Called automatically after every assessment submission.

Logic:
  - Look at all assessments for a student
  - Group rubric scores by category (KNOWLEDGE, SKILLS, SAFETY, etc.)
  - If average in any category < threshold → create SkillGapFlag
  - If student fails same unit 2+ times → HIGH severity flag
  - Clear resolved flags when student improves
"""

from django.db.models import Avg


def detect_skill_gaps(student_profile):
    """
    Main entry point. Analyses student and creates/updates SkillGapFlags.
    """
    from competency.models import Assessment, RubricScore, SkillGapFlag

    # Get all submitted/approved assessments for this student
    assessments = Assessment.objects.filter(
        student=student_profile,
        status__in=['SUBMITTED', 'APPROVED']
    ).prefetch_related('rubric_scores__criteria')

    if not assessments:
        return

    # ── 1. Category-level gap detection ──────────────────────
    category_scores = {}

    for assessment in assessments:
        for rs in assessment.rubric_scores.all():
            cat = rs.criteria.category
            pct = (float(rs.score) / rs.criteria.max_score) * 100
            if cat not in category_scores:
                category_scores[cat] = []
            category_scores[cat].append(pct)

    CATEGORY_THRESHOLD = 60  # Below 60% average = gap

    for category, scores in category_scores.items():
        avg = sum(scores) / len(scores)

        if avg < CATEGORY_THRESHOLD:
            severity = _get_severity(avg)
            desc = _build_description(category, avg, len(scores))
            rec = _build_recommendation(category, avg)

            # Update existing or create new
            flag, created = SkillGapFlag.objects.update_or_create(
                student=student_profile,
                category=category,
                is_resolved=False,
                defaults={
                    'severity': severity,
                    'description': desc,
                    'recommendation': rec,
                }
            )
        else:
            # Student improved — resolve existing flag
            SkillGapFlag.objects.filter(
                student=student_profile,
                category=category,
                is_resolved=False
            ).update(is_resolved=True)

    # ── 2. Repeated failure detection ────────────────────────
    from django.db.models import Count
    repeated_fails = (
        Assessment.objects
        .filter(student=student_profile, is_competent=False)
        .values('competency_unit')
        .annotate(fail_count=Count('id'))
        .filter(fail_count__gte=2)
    )

    for entry in repeated_fails:
        from competency.models import CompetencyUnit
        try:
            cu = CompetencyUnit.objects.get(pk=entry['competency_unit'])
        except CompetencyUnit.DoesNotExist:
            continue

        SkillGapFlag.objects.update_or_create(
            student=student_profile,
            competency_unit=cu,
            is_resolved=False,
            defaults={
                'severity': 'HIGH',
                'category': 'SKILLS',
                'description': (
                    f"Student has failed {cu.unit.unit_name} {entry['fail_count']} times. "
                    f"Immediate intervention required."
                ),
                'recommendation': (
                    f"Schedule 1-on-1 remedial sessions for {cu.unit.unit_name}. "
                    f"Consider peer mentoring and additional lab practice hours."
                ),
            }
        )


def _get_severity(avg_score):
    if avg_score < 40:
        return 'HIGH'
    elif avg_score < 50:
        return 'MEDIUM'
    return 'LOW'


def _build_description(category, avg, sample_count):
    category_labels = {
        'KNOWLEDGE':     'Knowledge & Understanding',
        'SKILLS':        'Practical Skills',
        'ATTITUDE':      'Attitude & Behaviour',
        'SAFETY':        'Safety & Compliance',
        'COMMUNICATION': 'Communication',
    }
    label = category_labels.get(category, category)
    return (
        f"Student is averaging {avg:.1f}% in {label} "
        f"across {sample_count} assessed criteria. "
        f"This is below the 60% intervention threshold."
    )


def _build_recommendation(category, avg):
    recs = {
        'KNOWLEDGE': (
            "Review theoretical content for flagged units. "
            "Assign supplementary reading and knowledge checks."
        ),
        'SKILLS': (
            "Schedule additional practical lab sessions. "
            "Assign a peer mentor with strong practical scores."
        ),
        'ATTITUDE': (
            "Arrange a counselling session with the trainer. "
            "Discuss engagement and motivation barriers."
        ),
        'SAFETY': (
            "URGENT: Re-run safety induction training. "
            "Student must not operate equipment until safety score improves."
        ),
        'COMMUNICATION': (
            "Enrol in communication skills workshop. "
            "Assign presentation and report-writing exercises."
        ),
    }
    return recs.get(category, "Schedule remedial support with the trainer.")


def get_student_competency_summary(student_profile):
    """
    Returns a full competency summary for a student.
    Used by dashboards and the graduation predictor.
    """
    from competency.models import Assessment
    from competency.models import CompetencyUnit

    units = CompetencyUnit.objects.filter(
        unit__student_declarations__student=student_profile,
        unit__student_declarations__schedule__class_group=student_profile.class_group,
        unit__programme=student_profile.programme,
    ).select_related('unit').distinct()
    if student_profile.class_group_id is None:
        units = units.none()
    summary = []

    for cu in units:
        unit = cu.unit
        assessments = Assessment.objects.filter(
            student=student_profile,
            competency_unit=cu,
        ).order_by('-attempt_number')

        best = assessments.filter(is_competent=True).first()
        latest = assessments.first()

        summary.append({
            'unit_code': unit.unit_code,
            'unit_name': unit.unit_name,
            'is_core': unit.is_core,
            'attempts': assessments.count(),
            'is_competent': best is not None,
            'best_score': float(best.total_score) if best else None,
            'latest_score': float(latest.total_score) if latest else None,
            'status': 'Competent' if best else ('In Progress' if assessments.exists() else 'Not Started'),
        })

    competent_count = sum(1 for s in summary if s['is_competent'])
    total = len(summary)

    return {
        'programme': student_profile.programme.name,
        'total_units': total,
        'competent_units': competent_count,
        'completion_percentage': round((competent_count / total) * 100, 1) if total else 0,
        'units': summary,
    }