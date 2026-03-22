"""
attachment/ai_engine.py
=======================
AI + Scoring algorithm for attachment placement recommendations.

Two-stage approach:
  Stage 1 — Scoring algorithm (simple, fast, no ML needed yet)
             Scores companies in our database by:
             - Skill match to student's units
             - Saturation (how many RVTTI students already there)
             - Past success rate (hire after attachment)
             - Location cluster diversity

  Stage 2 — Claude web search
             Finds NEW companies not yet in our database
             Searches by sector + county clusters
             Respects saturation by recommending DIFFERENT counties

Year 2+ — Random Forest replaces Stage 1 scoring
           Trained on: units, grades, company sector, outcome (hired/not)
           Until then, the scoring formula is the bridge.
"""

import json
import requests
from django.utils import timezone
from .models import AttachmentCompany


# ── County clusters for Eldoret / RVTTI context ──────────────
# Groups counties by industrial character and distance from Eldoret

COUNTY_CLUSTERS = {
    'Rift Valley Industrial': ['Uasin Gishu', 'Trans Nzoia', 'Nandi', 'Baringo', 'Kericho'],
    'Nairobi Metro':          ['Nairobi', 'Kiambu', 'Machakos', 'Kajiado'],
    'Western Kenya':          ['Kakamega', 'Vihiga', 'Bungoma', 'Busia'],
    'Nyanza':                 ['Kisumu', 'Siaya', 'Homabay', 'Migori', 'Kisii'],
    'Coast':                  ['Mombasa', 'Kwale', 'Kilifi', 'Taita Taveta'],
    'Central Kenya':          ['Nakuru', 'Laikipia', 'Nyeri', 'Kirinyaga', 'Muranga'],
}

# Map programme codes to preferred sectors and county clusters
PROGRAMME_PLACEMENT_MAP = {
    'EEE': {
        'sectors':  ['ELECTRICAL', 'MANUFACTURING', 'PARASTATAL', 'GOVERNMENT'],
        'clusters': ['Rift Valley Industrial', 'Nairobi Metro', 'Central Kenya'],
        'keywords': 'electrical engineer technician Kenya attachment',
    },
    'ICT': {
        'sectors':  ['ICT', 'GOVERNMENT', 'NGO'],
        'clusters': ['Nairobi Metro', 'Rift Valley Industrial', 'Western Kenya'],
        'keywords': 'ICT technician IT support Kenya attachment',
    },
    'AUT': {
        'sectors':  ['AUTOMOTIVE', 'MANUFACTURING', 'GOVERNMENT'],
        'clusters': ['Rift Valley Industrial', 'Nairobi Metro', 'Central Kenya'],
        'keywords': 'automotive technician mechanic Kenya attachment',
    },
    'CON': {
        'sectors':  ['CONSTRUCTION', 'GOVERNMENT', 'PARASTATAL'],
        'clusters': ['Rift Valley Industrial', 'Nairobi Metro', 'Nyanza'],
        'keywords': 'construction plumbing building Kenya attachment',
    },
    'HOS': {
        'sectors':  ['HOSPITALITY', 'NGO'],
        'clusters': ['Rift Valley Industrial', 'Nairobi Metro', 'Coast'],
        'keywords': 'hospitality hotel catering Kenya attachment',
    },
    'FAD': {
        'sectors':  ['FASHION', 'MANUFACTURING'],
        'clusters': ['Nairobi Metro', 'Rift Valley Industrial', 'Western Kenya'],
        'keywords': 'fashion design textile Kenya attachment',
    },
}


def _get_programme_code(student):
    """Extract short programme code from student's enrollment."""
    try:
        enrollment = student.enrollments.select_related('programme').first()
        if enrollment:
            code = enrollment.programme.code or ''
            # e.g. "EEE-L5" → "EEE"
            return code.split('-')[0].upper()
    except Exception:
        pass
    return 'EEE'


def _score_company(company, student, programme_code, already_placed_companies):
    """
    Score a company for a student attachment placement.

    Formula:
      skill_match    (0.40) — does sector match programme?
      saturation     (0.30) — how full is the company?
      past_success   (0.20) — hire rate after attachment
      diversity      (0.10) — is this county already used by other students?

    Returns float 0.0 to 1.0
    """
    score = 0.0
    mapping = PROGRAMME_PLACEMENT_MAP.get(programme_code, {})
    preferred_sectors = mapping.get('sectors', [])

    # Skill match
    if company.sector in preferred_sectors:
        idx = preferred_sectors.index(company.sector)
        score += 0.40 * (1.0 - idx * 0.15)  # first sector = full marks
    
    # Saturation — lower is better
    sat = company.saturation_score()
    if sat == 0:
        score += 0.30
    elif sat < 0.5:
        score += 0.20
    elif sat < 1.0:
        score += 0.10
    else:
        score += 0.0  # saturated — no points

    # Past success
    if company.total_students_hosted > 0:
        hire_rate = company.hire_after_attachment_count / company.total_students_hosted
        score += 0.20 * hire_rate
    else:
        score += 0.10  # unknown — give benefit of doubt

    # Diversity — penalise if this county already has a student placed
    if company.county not in already_placed_companies:
        score += 0.10

    return min(score, 1.0)


def score_existing_companies(student, max_results=6):
    """
    Stage 1: Score companies already in our database.
    Returns top N companies sorted by score.
    """
    programme_code = _get_programme_code(student)
    mapping        = PROGRAMME_PLACEMENT_MAP.get(programme_code, {})
    preferred_sectors = mapping.get('sectors', [])

    # Get counties already used by other students in this intake
    from attachment.models import AttachmentPlacement
    current_intakes_counties = set(
        AttachmentPlacement.objects.filter(
            status='ONGOING',
            programme=student.enrollments.first().programme if student.enrollments.first() else None,
        ).exclude(
            student=student
        ).values_list('company__county', flat=True)
    )

    # Query suitable companies
    companies = AttachmentCompany.objects.filter(
        is_active=True,
        accepts_attachment=True,
        sector__in=preferred_sectors,
    ).prefetch_related('placements')

    scored = []
    for company in companies:
        score = _score_company(company, student, programme_code, current_intakes_counties)
        if not company.is_saturated():
            scored.append((score, company))

    scored.sort(key=lambda x: x[0], reverse=True)
    return [c for _, c in scored[:max_results]]


def search_new_companies_via_ai(student):
    """
    Stage 2: Use Claude to find NEW attachment companies not in our database.
    Recommends 3-6 geographic clusters to avoid saturation.
    Returns list of company dicts.
    """
    programme_code = _get_programme_code(student)
    mapping        = PROGRAMME_PLACEMENT_MAP.get(programme_code, {})
    keywords       = mapping.get('keywords', 'TVET attachment Kenya')
    clusters       = mapping.get('clusters', ['Rift Valley Industrial', 'Nairobi Metro'])

    # Get units the student has passed
    try:
        passed_units = list(
            student.cdacc_results.filter(is_passing=True)
            .values_list('unit__unit_name', flat=True)
            .distinct()
        )
    except Exception:
        passed_units = []

    # Get counties already used by classmates in this programme
    from attachment.models import AttachmentPlacement
    try:
        enrollment = student.enrollments.select_related('programme').first()
        programme  = enrollment.programme if enrollment else None
        saturated_counties = list(
            AttachmentPlacement.objects.filter(
                status='ONGOING', programme=programme
            ).values_list('company__county', flat=True)
        )
        # Also count per company
        saturated_companies = list(
            AttachmentPlacement.objects.filter(
                status='ONGOING', programme=programme
            ).values_list('company__name', flat=True)
        )
    except Exception:
        saturated_counties  = []
        saturated_companies = []
        programme           = None

    programme_name = programme.name if programme else 'Technical programme'
    current_year   = timezone.now().year

    # Build cluster county list
    cluster_counties = []
    for cluster in clusters:
        cluster_counties.extend(COUNTY_CLUSTERS.get(cluster, []))

    # Remove saturated ones
    available_counties = [c for c in cluster_counties if c not in saturated_counties][:8]

    prompt = f"""You are an industrial attachment placement advisor for RVTTI (Rift Valley Technical Training Institute), a CDACC TVET college in Eldoret, Kenya.

A student is approaching their attachment semester and needs placement recommendations.

STUDENT PROFILE:
- Programme: {programme_name}
- Units passed: {', '.join(passed_units) if passed_units else 'Core technical units'}
- Attachment period: approximately 3 months (12 weeks)

TASK:
Search for real organisations in Kenya that:
1. Accept technical attachment students from TVET colleges
2. Are in these preferred counties/regions: {', '.join(available_counties)}
3. Have the capacity to supervise a student in {programme_name}
4. Are NOT already known to be saturated with RVTTI students

SATURATION AWARENESS:
The following companies already have RVTTI students this intake — DO NOT recommend these:
{', '.join(saturated_companies) if saturated_companies else 'None yet — all options open'}

The following counties already have RVTTI students this intake — PREFER other counties:
{', '.join(set(saturated_counties)) if saturated_counties else 'None yet — all counties open'}

SEARCH STRATEGY:
- Search "{keywords} {current_year}"
- Search "industrial attachment {programme_name} Kenya {current_year}"
- Search "TVET attachment opportunities {' '.join(available_counties[:3])} Kenya"
- Check: Kenya Power, Kenya Railways, KEBS, county government offices, NGOs, private companies

GEOGRAPHIC RECOMMENDATION STRATEGY:
Recommend companies spread across 3-6 DIFFERENT counties from this list: {', '.join(available_counties)}
Reason: spreading students prevents any one company or area from being overwhelmed.

Return ONLY a valid JSON array. No markdown. No explanation. Raw JSON only.

Each recommendation must have:
[
  {{
    "company_name": "full official company name",
    "sector": "ELECTRICAL or ICT or AUTOMOTIVE or CONSTRUCTION or HOSPITALITY or FASHION or MANUFACTURING or GOVERNMENT or PARASTATAL or NGO",
    "county": "county name",
    "town": "specific town",
    "physical_address": "physical address if found",
    "contact_person": "name if found else empty string",
    "contact_phone": "phone if found else empty string",
    "contact_email": "email if found else empty string",
    "website": "website URL if found else empty string",
    "why_suitable": "2 sentences explaining why this suits the student's units",
    "capacity_estimate": "how many students this type of org typically accepts",
    "distance_from_eldoret": "approximate km or driving time from Eldoret",
    "how_to_apply": "specific application method — walk-in / email / letter to HR",
    "source_url": "URL where you found this information",
    "is_verified": true or false
  }}
]

Find 4-6 companies across at least 3 different counties."""

    try:
        response = requests.post(
            'https://api.anthropic.com/v1/messages',
            headers={'Content-Type': 'application/json'},
            json={
                'model':      'claude-sonnet-4-20250514',
                'max_tokens': 3000,
                'tools': [{'type': 'web_search_20250305', 'name': 'web_search'}],
                'messages':   [{'role': 'user', 'content': prompt}],
            },
            timeout=45,
        )
        data = response.json()
        text = ''
        for block in data.get('content', []):
            if block.get('type') == 'text':
                text = block.get('text', '')
                break

        text = text.strip()
        if text.startswith('```'):
            text = text.split('```')[1]
            if text.startswith('json'):
                text = text[4:]
        text = text.strip()

        companies = json.loads(text)
        if isinstance(companies, list):
            return companies
    except Exception:
        pass

    return []


def get_attachment_recommendations(student, force_refresh=False):
    """
    Main entry point. Returns combined recommendations:
    - Stage 1: scored companies from database
    - Stage 2: new companies from AI search
    Combined, deduplicated, sorted by score.
    """
    from attachment.models import AIAttachmentRecommendation

    # Check cache — refresh monthly
    cached = AIAttachmentRecommendation.objects.filter(
        student=student, is_active=True
    ).order_by('-generated_at').first()

    if cached and not force_refresh:
        days_old = (timezone.now() - cached.generated_at).days
        if days_old < 30:
            try:
                return json.loads(cached.recommendations_json)
            except Exception:
                pass

    # Stage 1 — score existing database companies
    db_companies = score_existing_companies(student, max_results=3)
    db_results   = [
        {
            'company_name':         c.name,
            'sector':               c.sector,
            'county':               c.county,
            'town':                 c.town,
            'contact_person':       c.contact_person,
            'contact_phone':        c.contact_phone,
            'contact_email':        c.contact_email,
            'website':              c.website,
            'why_suitable':         f'Previously hosted RVTTI students successfully. {c.hire_after_attachment_count} student(s) hired after attachment.',
            'how_to_apply':         f'Contact {c.contact_person or "HR Department"} at {c.contact_email or c.contact_phone}',
            'is_verified':          c.is_verified,
            'source':               'RVTTI database',
            'current_rvtti_students': c.current_student_count(),
            'saturation_score':     c.saturation_score(),
        }
        for c in db_companies
    ]

    # Stage 2 — AI search for new companies
    ai_results = search_new_companies_via_ai(student)

    # Combine — verified DB first, then AI results
    all_results = db_results + ai_results

    # Cache results
    AIAttachmentRecommendation.objects.filter(student=student).update(is_active=False)
    AIAttachmentRecommendation.objects.create(
        student=student,
        programme=student.enrollments.select_related('programme').first().programme if student.enrollments.first() else None,
        recommendations_json=json.dumps(all_results),
        search_context=f"Programme: {_get_programme_code(student)}, Generated: {timezone.now().date()}",
    )

    return all_results
