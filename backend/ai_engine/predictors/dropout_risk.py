"""
SmartTVET AI Dropout Risk Predictor
Uses a weighted scoring model (logistic-regression-style).
Inputs multiple student signals and outputs a risk % + level.

In Phase 2 (full AI module), this will be replaced with a trained
Logistic Regression model on historical dropout data.

Risk Factors & Weights:
  - Attendance rate              (40% of score)
  - Consecutive absences         (20% of score)
  - Competency average           (20% of score)
  - Active skill gap flags       (10% of score)
  - Fee defaulting status        (10% of score)

Risk Levels:
  0–30%   → LOW
  31–55%  → MEDIUM
  56–75%  → HIGH
  76–100% → CRITICAL
"""

from datetime import timedelta

from django.utils import timezone


def compute_dropout_risk(student_profile) -> dict:
    """
    Compute dropout risk for a single student.
    Returns a dict with all risk data.
    """
    from attendance.models import AttendanceRecord

    risk_score = 0.0
    risk_factors = []
    recommendations = []

    # ── Factor 1: Attendance Rate (40 points) ────────────────
    cutoff = timezone.localdate() - timedelta(days=30)
    records = AttendanceRecord.objects.filter(
        student=student_profile,
        session__schedule__isnull=False,
        session__is_cancelled=False,
        session__date__gte=cutoff,
    )
    total_sessions = records.count()

    if total_sessions > 0:
        present_count = records.filter(status__in=['PRESENT', 'LATE']).count()
        attendance_rate = (present_count / total_sessions) * 100
    else:
        attendance_rate = None

    if attendance_rate is not None and attendance_rate < 50:
        risk_score += 40
        risk_factors.append(f"Critically low attendance: {attendance_rate:.1f}%")
        recommendations.append("Immediate contact with student and guardian required.")
    elif attendance_rate is not None and attendance_rate < 65:
        risk_score += 28
        risk_factors.append(f"Low attendance rate: {attendance_rate:.1f}% (threshold: 75%)")
        recommendations.append("Issue formal attendance warning letter.")
    elif attendance_rate is not None and attendance_rate < 75:
        risk_score += 15
        risk_factors.append(f"Attendance below required 75%: {attendance_rate:.1f}%")
        recommendations.append("Assign attendance mentor and monitor weekly.")
    elif attendance_rate is not None and attendance_rate < 85:
        risk_score += 5
        risk_factors.append(f"Attendance slightly below ideal: {attendance_rate:.1f}%")

    # ── Factor 2: Consecutive Absences (20 points) ───────────
    recent_records = list(
        AttendanceRecord.objects.filter(
            student=student_profile,
            session__schedule__isnull=False,
            session__is_cancelled=False,
            session__date__gte=cutoff,
        )
        .order_by('-session__date')
        .values_list('status', flat=True)[:10]
    )

    consecutive = 0
    for status in recent_records:
        if status == 'ABSENT':
            consecutive += 1
        else:
            break

    if consecutive >= 7:
        risk_score += 20
        risk_factors.append(f"Missing for {consecutive} consecutive sessions")
        recommendations.append("Conduct home visit or emergency contact.")
    elif consecutive >= 5:
        risk_score += 14
        risk_factors.append(f"{consecutive} consecutive absences — possible dropout")
        recommendations.append("Contact parent/guardian immediately.")
    elif consecutive >= 3:
        risk_score += 8
        risk_factors.append(f"{consecutive} consecutive absences")
        recommendations.append("Call student for welfare check.")

    # ── Factor 3: Competency Performance (20 points) ─────────
    from competency.models import Assessment
    assessments = Assessment.objects.filter(
        student=student_profile,
        status__in=['SUBMITTED', 'APPROVED'],
        total_score__isnull=False
    )

    avg_score = None
    if assessments.exists():
        scores = [float(a.total_score) for a in assessments]
        avg_score = sum(scores) / len(scores)

        if avg_score < 40:
            risk_score += 20
            risk_factors.append(f"Very low competency average: {avg_score:.1f}%")
            recommendations.append("Schedule remedial classes across all units.")
        elif avg_score < 55:
            risk_score += 12
            risk_factors.append(f"Below-average competency score: {avg_score:.1f}%")
            recommendations.append("Assign peer mentor for weak units.")
        elif avg_score < 65:
            risk_score += 6
            risk_factors.append(f"Competency average needs improvement: {avg_score:.1f}%")

    # ── Factor 4: Active Skill Gap Flags (10 points) ─────────
    from competency.models import SkillGapFlag
    gap_count = SkillGapFlag.objects.filter(
        student=student_profile, is_resolved=False
    ).count()
    high_gaps = SkillGapFlag.objects.filter(
        student=student_profile, is_resolved=False, severity='HIGH'
    ).count()

    has_skill_gaps = gap_count > 0
    if high_gaps >= 2:
        risk_score += 10
        risk_factors.append(f"{high_gaps} HIGH severity skill gaps unresolved")
        recommendations.append("Immediate skill gap intervention required.")
    elif gap_count >= 3:
        risk_score += 6
        risk_factors.append(f"{gap_count} unresolved skill gap flags")
        recommendations.append("Review skill gap flags with trainer.")
    elif gap_count > 0:
        risk_score += 3

    # ── Factor 5: Fee Defaulting (10 points) ─────────────────
    # Placeholder — will integrate with Finance module
    fee_defaulting = False
    try:
        from finance.models import FeeAccount
        account = FeeAccount.objects.get(student=student_profile)
        if account.is_defaulting:
            fee_defaulting = True
            risk_score += 10
            risk_factors.append("Student has outstanding fee balance")
            recommendations.append("Refer to Finance Officer for bursary options.")
    except Exception:
        pass  # Finance module not yet integrated

    # ── Final Risk Level ──────────────────────────────────────
    risk_score = min(100, round(risk_score, 2))

    if risk_score >= 76:
        level = 'CRITICAL'
    elif risk_score >= 56:
        level = 'HIGH'
    elif risk_score >= 31:
        level = 'MEDIUM'
    else:
        level = 'LOW'

    return {
        'risk_percentage':      risk_score,
        'risk_level':           level,
        'attendance_rate':      round(attendance_rate, 2) if attendance_rate is not None else None,
        'consecutive_absences': consecutive,
        'avg_competency_score': round(avg_score, 2) if avg_score else None,
        'has_skill_gaps':       has_skill_gaps,
        'fee_defaulting':       fee_defaulting,
        'risk_factors':         risk_factors,
        'recommendations':      recommendations,
    }


def update_dropout_risk(student_profile):
    """
    Compute and persist dropout risk to the DB.
    Called after every attendance mark or assessment submission.
    """
    from attendance.models import DropoutRiskProfile

    result = compute_dropout_risk(student_profile)

    profile, _ = DropoutRiskProfile.objects.update_or_create(
        student=student_profile,
        defaults={
            'risk_percentage':      result['risk_percentage'],
            'risk_level':           result['risk_level'],
            'attendance_rate':      result['attendance_rate'],
            'consecutive_absences': result['consecutive_absences'],
            'avg_competency_score': result['avg_competency_score'],
            'has_skill_gaps':       result['has_skill_gaps'],
            'fee_defaulting':       result['fee_defaulting'],
            'risk_factors':         result['risk_factors'],
            'recommendations':      result['recommendations'],
        }
    )

    # Auto-assign mentor if HIGH/CRITICAL and not already assigned
    if result['risk_level'] in ['HIGH', 'CRITICAL'] and not profile.mentor_assigned:
        profile.mentor_assigned = True
        profile.save(update_fields=['mentor_assigned'])

    return profile


def get_institution_risk_summary():
    """
    Returns aggregated dropout risk stats for the principal dashboard.
    """
    from attendance.models import DropoutRiskProfile
    from django.db.models import Count, Avg

    total = DropoutRiskProfile.objects.count()
    if total == 0:
        return {'total': 0, 'critical': 0, 'high': 0, 'medium': 0, 'low': 0, 'avg_risk': 0}

    counts = DropoutRiskProfile.objects.values('risk_level').annotate(count=Count('id'))
    level_map = {c['risk_level']: c['count'] for c in counts}
    avg_risk = DropoutRiskProfile.objects.aggregate(avg=Avg('risk_percentage'))['avg'] or 0

    return {
        'total':    total,
        'critical': level_map.get('CRITICAL', 0),
        'high':     level_map.get('HIGH', 0),
        'medium':   level_map.get('MEDIUM', 0),
        'low':      level_map.get('LOW', 0),
        'avg_risk': round(float(avg_risk), 1),
    }