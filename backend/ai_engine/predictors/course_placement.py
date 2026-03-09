"""
SmartTVET AI Course Placement Engine
=====================================
Uses a rule-based scoring system now (no sklearn dependency for Phase 1).
In Phase 2 (AI Engine module) this will be replaced with a trained
Random Forest classifier using historical enrollment + outcome data.

Inputs:
  - kcse_mean_grade  : e.g. "B+", "C", "A-"
  - kcse_points      : 0–84 (KNEC points scale)
  - areas_of_interest: comma-separated string
  - gender           : M / F / O (for equity-aware placement)

Output:
  {
    "programme_id": int,
    "programme_name": str,
    "confidence": float,   # 0–100
    "reason": str,
    "all_scores": [...]    # ranked list for transparency
  }
"""

from programmes.models import Programme

# KCSE grade → numeric points map
GRADE_POINTS = {
    'A':  84, 'A-': 80,
    'B+': 74, 'B':  68, 'B-': 62,
    'C+': 56, 'C':  50, 'C-': 44,
    'D+': 38, 'D':  32, 'D-': 26,
    'E':  12,
}

# Minimum grade points per TVET level
LEVEL_MIN_POINTS = {
    'L6': 62,   # Higher Diploma
    'L5': 50,   # Diploma
    'L4': 44,   # Certificate III
    'L3': 38,
    'L2': 32,
    'L1': 26,
}


def grade_to_points(grade: str) -> int:
    """Convert KCSE mean grade string to numeric points."""
    return GRADE_POINTS.get(grade.strip().upper(), 32)


def score_programme(programme, student_points: int, interests: list) -> dict:
    """
    Score a single programme for a student.
    Returns a dict with score breakdown.
    """
    score = 0.0
    reasons = []

    # 1. Academic eligibility (40 points max)
    min_pts = LEVEL_MIN_POINTS.get(programme.level, 32)
    if student_points >= min_pts + 10:
        score += 40
        reasons.append(f"Strong academic fit ({programme.get_level_display()})")
    elif student_points >= min_pts:
        score += 25
        reasons.append(f"Meets minimum grade requirement")
    elif student_points >= min_pts - 6:
        score += 10
        reasons.append(f"Slightly below ideal but eligible")
    else:
        # Student is well below — low chance
        score += 0

    # 2. Interest matching (40 points max)
    programme_tags = programme.tags_list
    if programme_tags and interests:
        matched = set(interests) & set(programme_tags)
        if matched:
            match_ratio = len(matched) / len(programme_tags)
            interest_score = round(match_ratio * 40, 1)
            score += interest_score
            reasons.append(f"Interest match: {', '.join(matched)}")

    # 3. Capacity bonus — prefer programmes with space (20 points max)
    current_enrollment = programme.enrollments.filter(status='ENROLLED').count()
    remaining = programme.capacity - current_enrollment
    if remaining > 10:
        score += 20
    elif remaining > 0:
        score += 10
    else:
        score -= 20  # Full — penalise heavily
        reasons.append("Programme near full capacity")

    # Clamp to 0–100
    score = max(0, min(100, score))

    return {
        'programme_id': programme.id,
        'programme_name': programme.name,
        'programme_code': programme.code,
        'level': programme.get_level_display(),
        'department': programme.department.name,
        'score': round(score, 1),
        'reasons': reasons,
    }


def run_placement(kcse_mean_grade: str = '', kcse_points=None, areas_of_interest: str = '') -> dict:
    """
    Main entry point for the AI placement engine.

    Args:
        kcse_mean_grade: e.g. "B+"
        kcse_points: numeric override (optional)
        areas_of_interest: comma-separated string

    Returns:
        Placement result dict
    """

    # Resolve student points
    if kcse_points:
        student_points = int(kcse_points)
    elif kcse_mean_grade:
        student_points = grade_to_points(kcse_mean_grade)
    else:
        student_points = 32  # Default to D+ if unknown

    # Parse interests
    interests = [i.strip().lower() for i in areas_of_interest.split(',') if i.strip()]

    # Score all active programmes
    programmes = Programme.objects.filter(is_active=True).select_related('department').prefetch_related('enrollments')
    scored = []
    for p in programmes:
        result = score_programme(p, student_points, interests)
        scored.append(result)

    if not scored:
        return {
            'programme_id': None,
            'programme_name': None,
            'confidence': 0,
            'reason': 'No active programmes found.',
            'all_scores': [],
        }

    # Sort by score descending
    scored.sort(key=lambda x: x['score'], reverse=True)
    best = scored[0]

    # Build human-readable reason
    reason_parts = best['reasons'] if best['reasons'] else ['General programme recommendation']
    if kcse_mean_grade:
        reason_parts.insert(0, f"KCSE Grade: {kcse_mean_grade} ({student_points} pts)")
    if interests:
        reason_parts.insert(1, f"Interests: {', '.join(interests)}")

    confidence = best['score']

    return {
        'programme_id': best['programme_id'],
        'programme_name': best['programme_name'],
        'programme_code': best['programme_code'],
        'level': best['level'],
        'department': best['department'],
        'confidence': confidence,
        'reason': ' | '.join(reason_parts),
        'all_scores': scored[:5],   # Top 5 for transparency
    }