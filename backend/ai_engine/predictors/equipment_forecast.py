"""
SmartTVET AI Equipment Intelligence Engine
==========================================
Designed specifically for Kenyan TVET Institutions — starting with RVTTI.

Context:
  - RVTTI has 15+ departments, each with multiple workshops/labs
  - 4 intakes per year: January, March, July, September
  - Equipment funded by GoK, ADB, World Bank, and own funds
  - Maintenance governed by GoK asset management regulations
  - Kenyan procurement requires LPOs for external vendors
  - TVETA inspection requires equipment serviceability records

Three AI Engines:
  1. get_maintenance_alerts()       — Surfaces overdue/at-risk equipment
  2. predict_consumable_needs()     — Stock velocity + reorder predictions
  3. get_utilisation_report()       — Equipment usage efficiency
  4. get_workshop_dashboard_summary() — Combined overview for dashboard
"""

from django.utils import timezone
from datetime import timedelta


# ── 1. Maintenance Alerts ─────────────────────────────────────

def get_maintenance_alerts(department_id=None, workshop_id=None):
    """
    Scans equipment across RVTTI and returns prioritised maintenance alerts.

    Scope:
      - Principal: all departments
      - HOD: pass their department_id
      - Trainer: pass their workshop_id

    Priority levels:
      CRITICAL — Overdue service / Condemned / Safety-critical fault
      WARNING  — Due within 30 days / Poor condition / Never serviced
      INFO     — Due in 31–60 days / Ageing equipment
    """
    from workshop.models import Equipment

    today = timezone.now().date()
    alerts = []

    qs = Equipment.objects.filter(is_active=True).exclude(
        status='DECOMMISSIONED'
    ).select_related('workshop__department')

    if workshop_id:
        qs = qs.filter(workshop_id=workshop_id)
    elif department_id:
        qs = qs.filter(workshop__department_id=department_id)

    for eq in qs:
        dept_name = eq.workshop.department.name if eq.workshop and eq.workshop.department else '—'
        workshop_name = eq.workshop.name if eq.workshop else '—'

        # ── Overdue service ───────────────────────────────────
        if eq.next_service_due and eq.next_service_due < today:
            days_overdue = (today - eq.next_service_due).days
            severity = 'CRITICAL' if days_overdue > 60 else 'WARNING'
            alerts.append(_build_alert(
                eq=eq, dept=dept_name, workshop=workshop_name,
                alert_type='OVERDUE_SERVICE',
                priority=severity,
                message=(
                    f"Service overdue by {days_overdue} day(s). "
                    f"Last serviced: {eq.last_serviced or 'Never recorded'}."
                ),
                recommendation=(
                    f"Raise LPO for external technician or schedule RVTTI internal service. "
                    f"Remove from student use until serviced. "
                    f"{'TVETA inspection risk — address immediately.' if days_overdue > 90 else ''}"
                ),
                due_date=eq.next_service_due,
            ))

        # ── Service due soon (within 30 days) ─────────────────
        elif eq.next_service_due:
            days_left = (eq.next_service_due - today).days
            if days_left <= 30:
                alerts.append(_build_alert(
                    eq=eq, dept=dept_name, workshop=workshop_name,
                    alert_type='SERVICE_DUE_SOON',
                    priority='WARNING',
                    message=f"Scheduled service due in {days_left} day(s).",
                    recommendation=(
                        f"Book internal technician or raise external LPO. "
                        f"Ensure equipment is available for {_next_intake_label(today)} intake."
                    ),
                    due_date=eq.next_service_due,
                ))
            elif days_left <= 60:
                alerts.append(_build_alert(
                    eq=eq, dept=dept_name, workshop=workshop_name,
                    alert_type='SERVICE_DUE_60_DAYS',
                    priority='INFO',
                    message=f"Service due in {days_left} days.",
                    recommendation="Plan maintenance before next student intake.",
                    due_date=eq.next_service_due,
                ))

        # ── Never serviced + older than 1 year ────────────────
        if not eq.last_serviced and eq.purchase_date:
            age_days = (today - eq.purchase_date).days
            if age_days > 365:
                alerts.append(_build_alert(
                    eq=eq, dept=dept_name, workshop=workshop_name,
                    alert_type='NO_SERVICE_RECORD',
                    priority='WARNING',
                    message=(
                        f"No service record found. Equipment is "
                        f"{age_days // 365} year(s) old."
                    ),
                    recommendation=(
                        "Conduct baseline inspection and create service schedule. "
                        "Required for TVETA compliance and GoK asset management audit."
                    ),
                    due_date=None,
                ))

        # ── Poor / condemned condition ────────────────────────
        if eq.condition == 'CONDEMNED':
            alerts.append(_build_alert(
                eq=eq, dept=dept_name, workshop=workshop_name,
                alert_type='CONDEMNED_EQUIPMENT',
                priority='CRITICAL',
                message="Equipment is condemned. Must not be used by students.",
                recommendation=(
                    "Decommission immediately. Update RVTTI asset register. "
                    "Write-off GoK asset following MoE disposal procedure. "
                    f"Funding source: {eq.get_funding_source_display()}."
                ),
                due_date=None,
            ))
        elif eq.condition == 'POOR':
            alerts.append(_build_alert(
                eq=eq, dept=dept_name, workshop=workshop_name,
                alert_type='POOR_CONDITION',
                priority='WARNING',
                message=f"Equipment condition: POOR. Repair needed.",
                recommendation=(
                    "Schedule urgent repair. Do not assign to students until repaired. "
                    f"If repair cost exceeds 60% of replacement value, recommend replacement."
                ),
                due_date=None,
            ))

        # ── Missing equipment ─────────────────────────────────
        if eq.status == 'MISSING':
            alerts.append(_build_alert(
                eq=eq, dept=dept_name, workshop=workshop_name,
                alert_type='EQUIPMENT_MISSING',
                priority='CRITICAL',
                message="Equipment is marked as missing/lost.",
                recommendation=(
                    "Report to RVTTI Security and file police abstract. "
                    "Notify Bursar for insurance claim. Update asset register. "
                    f"Purchase value: KES {eq.purchase_cost:,.0f}." if eq.purchase_cost else
                    "Report to RVTTI Security and file insurance claim."
                ),
                due_date=None,
            ))

        # ── Ageing equipment — warn before failure ────────────
        if eq.age_years and eq.age_years >= 8:
            alerts.append(_build_alert(
                eq=eq, dept=dept_name, workshop=workshop_name,
                alert_type='AGEING_EQUIPMENT',
                priority='INFO',
                message=f"Equipment is {eq.age_years} years old. Nearing end of useful life.",
                recommendation=(
                    f"Include in RVTTI capital budget request for replacement. "
                    f"Funding source was {eq.get_funding_source_display()}. "
                    f"Explore ADB/World Bank equipment grant for {dept_name} department."
                ),
                due_date=None,
            ))

    # Sort: CRITICAL → WARNING → INFO
    order = {'CRITICAL': 0, 'WARNING': 1, 'INFO': 2}
    alerts.sort(key=lambda a: (order.get(a['priority'], 3), a['department']))
    return alerts


def _build_alert(eq, dept, workshop, alert_type, priority, message, recommendation, due_date):
    return {
        'equipment_id':   eq.id,
        'asset_number':   eq.asset_number,
        'equipment_name': eq.name,
        'category':       eq.category,
        'department':     dept,
        'workshop':       workshop,
        'funding_source': eq.get_funding_source_display(),
        'alert_type':     alert_type,
        'priority':       priority,
        'message':        message,
        'recommendation': recommendation,
        'due_date':       due_date.isoformat() if due_date else None,
    }


def _next_intake_label(today):
    """Returns the label of the next RVTTI intake from today's date."""
    month = today.month
    year = today.year
    if month < 3:
        return f"January {year} intake"
    elif month < 7:
        return f"July {year} intake"
    elif month < 9:
        return f"September {year} intake"
    else:
        return f"January {year + 1} intake"


# ── 2. Consumable Predictions ─────────────────────────────────

def predict_consumable_needs(department_id=None, workshop_id=None):
    """
    Analyses consumable usage velocity over the last 30 days.
    Predicts days until stockout and reorder point.

    Kenyan context:
      - Procurement through Kenyan suppliers — lead time ~3–7 days
      - Some items (chemicals, medical) may need KEBS-approved suppliers
      - Budget cycles affect when orders can be raised
    """
    from workshop.models import Consumable, ConsumableUsage
    from django.db.models import Sum

    today = timezone.now().date()
    lookback = 30
    cutoff = timezone.now() - timedelta(days=lookback)

    qs = Consumable.objects.select_related('workshop__department')
    if workshop_id:
        qs = qs.filter(workshop_id=workshop_id)
    elif department_id:
        qs = qs.filter(workshop__department_id=department_id)

    predictions = []

    for item in qs:
        used_recently = ConsumableUsage.objects.filter(
            consumable=item, used_at__gte=cutoff
        ).aggregate(total=Sum('quantity_used'))['total'] or 0

        daily_rate = float(used_recently) / lookback if used_recently else 0
        stock = float(item.stock_quantity)
        reorder = float(item.reorder_level)

        if daily_rate > 0:
            days_until_reorder = max(0, (stock - reorder) / daily_rate)
            days_until_stockout = stock / daily_rate
        else:
            days_until_reorder = 9999
            days_until_stockout = 9999

        # Status classification
        if stock <= 0:
            pred_status = 'OUT_OF_STOCK'
            priority = 'CRITICAL'
        elif stock <= reorder:
            pred_status = 'BELOW_REORDER'
            priority = 'CRITICAL'
        elif days_until_reorder <= 7:
            pred_status = 'REORDER_THIS_WEEK'
            priority = 'WARNING'
        elif days_until_reorder <= 14:
            pred_status = 'REORDER_SOON'
            priority = 'WARNING'
        elif days_until_reorder <= 30:
            pred_status = 'MONITOR'
            priority = 'INFO'
        else:
            pred_status = 'ADEQUATE'
            priority = 'OK'

        # Estimate quantity to order (30-day buffer above reorder)
        suggested_order = max(0, (daily_rate * 30) + reorder - stock) if daily_rate > 0 else reorder * 2

        predictions.append({
            'consumable_id':      item.id,
            'name':               item.name,
            'category':           item.get_category_display(),
            'department':         item.workshop.department.name if item.workshop and item.workshop.department else '—',
            'workshop':           item.workshop.name if item.workshop else '—',
            'unit':               item.unit,
            'current_stock':      round(stock, 2),
            'reorder_level':      round(reorder, 2),
            'daily_usage_rate':   round(daily_rate, 3),
            'days_until_stockout': round(days_until_stockout) if days_until_stockout < 9999 else None,
            'days_until_reorder':  round(days_until_reorder) if days_until_reorder < 9999 else None,
            'suggested_order_qty': round(suggested_order, 1),
            'estimated_cost_kes':  round(suggested_order * float(item.unit_cost_kes), 2) if item.unit_cost_kes and suggested_order > 0 else None,
            'supplier':           item.supplier_name or 'Not specified',
            'status':             pred_status,
            'priority':           priority,
            'recommendation':     _consumable_recommendation(pred_status, item, daily_rate, suggested_order),
            'stock_value_kes':    item.stock_value_kes,
        })

    order = {'CRITICAL': 0, 'WARNING': 1, 'INFO': 2, 'MONITOR': 3, 'OK': 4}
    predictions.sort(key=lambda p: (order.get(p['priority'], 5), p['name']))
    return predictions


def _consumable_recommendation(status, item, daily_rate, suggested_qty):
    supplier = item.supplier_name or 'usual supplier'
    unit = item.unit
    name = item.name

    if status == 'OUT_OF_STOCK':
        return (
            f"URGENT: {name} is out of stock — practical lessons may be disrupted. "
            f"Contact {supplier} immediately. Raise emergency LPO for {suggested_qty:.0f} {unit}."
        )
    elif status == 'BELOW_REORDER':
        return (
            f"Below reorder level. Raise LPO for {suggested_qty:.0f} {unit} from {supplier}. "
            f"Allow 3–5 days for delivery."
        )
    elif status == 'REORDER_THIS_WEEK':
        return (
            f"Reorder this week to avoid stockout. "
            f"Suggested quantity: {suggested_qty:.0f} {unit} from {supplier}."
        )
    elif status == 'REORDER_SOON':
        return f"Plan reorder within 2 weeks. Suggested: {suggested_qty:.0f} {unit} from {supplier}."
    elif status == 'MONITOR':
        return f"Stock adequate for now. Review before next student intake."
    return "Stock level is sufficient."


# ── 3. Utilisation Report ─────────────────────────────────────

def get_utilisation_report(department_id=None, workshop_id=None, intake=None):
    """
    Equipment utilisation over the last 30 days.
    Optionally filtered by intake (e.g. 'JAN-2025', 'JULY-2025').

    RVTTI context:
      - High utilisation in Jan/July (peak intakes)
      - March/Sept are smaller intakes — expect lower utilisation
      - Shared equipment (e.g. ICT labs) will show highest demand
    """
    from workshop.models import Equipment, EquipmentBooking
    from django.db.models import Count, Q

    lookback_days = 30
    cutoff = timezone.now().date() - timedelta(days=lookback_days)
    working_hours_per_day = 9  # RVTTI working day: 8am–5pm
    available_hours = lookback_days * working_hours_per_day

    qs = Equipment.objects.filter(is_active=True).exclude(
        status='DECOMMISSIONED'
    ).select_related('workshop__department')

    if workshop_id:
        qs = qs.filter(workshop_id=workshop_id)
    elif department_id:
        qs = qs.filter(workshop__department_id=department_id)

    report = []
    for eq in qs:
        booking_filter = Q(
            equipment=eq,
            booking_date__gte=cutoff,
            status__in=['COMPLETED', 'ACTIVE', 'APPROVED']
        )
        if intake:
            booking_filter &= Q(intake__icontains=intake)

        bookings = EquipmentBooking.objects.filter(booking_filter)
        booking_count = bookings.count()
        total_hours = sum(b.duration_hours for b in bookings)
        utilisation_pct = min(100, round((total_hours / available_hours) * 100, 1))

        dept = eq.workshop.department.name if eq.workshop and eq.workshop.department else '—'
        workshop = eq.workshop.name if eq.workshop else '—'

        if utilisation_pct >= 85:
            insight = 'HIGH_DEMAND'
            recommendation = (
                f"{eq.name} is near capacity ({utilisation_pct}%). "
                f"Consider procuring an additional unit for {dept} department. "
                f"Include in next GoK/donor capital budget request."
            )
        elif utilisation_pct >= 60:
            insight = 'OPTIMAL'
            recommendation = f"Utilisation is healthy at {utilisation_pct}%. No action needed."
        elif utilisation_pct >= 30:
            insight = 'MODERATE'
            recommendation = (
                f"Moderate use at {utilisation_pct}%. "
                f"Ensure practical timetable allocates sufficient lab sessions."
            )
        elif utilisation_pct >= 10:
            insight = 'UNDERUSED'
            recommendation = (
                f"Low utilisation ({utilisation_pct}%). "
                f"Review if timetable includes enough practicals for {dept}. "
                f"Consider sharing with other departments."
            )
        elif booking_count == 0:
            insight = 'IDLE'
            recommendation = (
                f"No bookings in {lookback_days} days. "
                f"Verify equipment is operational. "
                f"If consistently idle, consider reallocation to higher-demand department. "
                f"Idle GoK-funded equipment may attract audit queries."
            )
        else:
            insight = 'LOW_USE'
            recommendation = (
                f"Very low utilisation. Consider if this equipment is properly "
                f"integrated into the {dept} practical timetable."
            )

        report.append({
            'equipment_id':    eq.id,
            'asset_number':    eq.asset_number,
            'name':            eq.name,
            'category':        eq.category,
            'department':      dept,
            'workshop':        workshop,
            'funding_source':  eq.get_funding_source_display(),
            'condition':       eq.condition,
            'status':          eq.status,
            'booking_count':   booking_count,
            'total_hours':     round(total_hours, 1),
            'utilisation_pct': utilisation_pct,
            'insight':         insight,
            'recommendation':  recommendation,
        })

    report.sort(key=lambda r: -r['utilisation_pct'])
    return report


# ── 4. Dashboard Summary ──────────────────────────────────────

def get_workshop_dashboard_summary(department_id=None):
    """
    One-call summary for the workshop dashboard landing page.
    Scoped to department if provided.
    """
    from workshop.models import Equipment, EquipmentBooking, Consumable, Workshop
    from django.utils import timezone

    today = timezone.now().date()

    eq_qs = Equipment.objects.filter(is_active=True)
    if department_id:
        eq_qs = eq_qs.filter(workshop__department_id=department_id)

    total_eq          = eq_qs.count()
    available_eq      = eq_qs.filter(status='AVAILABLE').count()
    in_use_eq         = eq_qs.filter(status='IN_USE').count()
    maintenance_eq    = eq_qs.filter(status='MAINTENANCE').count()
    overdue_service   = eq_qs.filter(next_service_due__lt=today).count()
    poor_condition    = eq_qs.filter(condition__in=['POOR', 'CONDEMNED']).count()

    con_qs = Consumable.objects.all()
    if department_id:
        con_qs = con_qs.filter(workshop__department_id=department_id)
    low_stock = sum(1 for c in con_qs if c.is_low_stock)
    out_of_stock = sum(1 for c in con_qs if c.is_out_of_stock)

    pending_bookings = EquipmentBooking.objects.filter(status='PENDING')
    if department_id:
        pending_bookings = pending_bookings.filter(
            equipment__workshop__department_id=department_id
        )
    pending_count = pending_bookings.count()

    # Top maintenance alerts (max 5)
    alerts = get_maintenance_alerts(department_id=department_id)
    top_alerts = [a for a in alerts if a['priority'] == 'CRITICAL'][:5]
    if len(top_alerts) < 5:
        top_alerts += [a for a in alerts if a['priority'] == 'WARNING'][:5 - len(top_alerts)]

    # Current intake info
    current_intake = _current_intake_label(today)
    next_intake = _next_intake_label(today)

    return {
        'equipment_stats': {
            'total':            total_eq,
            'available':        available_eq,
            'in_use':           in_use_eq,
            'in_maintenance':   maintenance_eq,
            'overdue_service':  overdue_service,
            'poor_or_condemned':poor_condition,
            'utilisation_pct':  round(((total_eq - available_eq) / max(total_eq, 1)) * 100, 1),
        },
        'consumable_stats': {
            'total':        con_qs.count() if hasattr(con_qs, 'count') else len(list(con_qs)),
            'low_stock':    low_stock,
            'out_of_stock': out_of_stock,
        },
        'booking_stats': {
            'pending_approvals': pending_count,
        },
        'maintenance_stats': {
            'total_alerts':    len(alerts),
            'critical_alerts': sum(1 for a in alerts if a['priority'] == 'CRITICAL'),
            'warning_alerts':  sum(1 for a in alerts if a['priority'] == 'WARNING'),
        },
        'intake_info': {
            'current': current_intake,
            'next':    next_intake,
        },
        'top_alerts': top_alerts,
    }


def _current_intake_label(today):
    month = today.month
    year = today.year
    if month < 3:
        return f"January {year}"
    elif month < 7:
        return f"March/April {year}"
    elif month < 9:
        return f"July {year}"
    else:
        return f"September {year}"