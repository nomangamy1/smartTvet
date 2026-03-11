from django.urls import path
from .views import (
    # Workshops
    WorkshopListCreateView, WorkshopDetailView, WorkshopScheduleView,
    # Equipment
    EquipmentListCreateView, EquipmentDetailView, EquipmentByDepartmentView,
    # Timetable — staff management
    PracticalSessionListCreateView, PracticalSessionDetailView,
    # Timetable — role-scoped views
    StudentTimetableView,
    TrainerScheduleView,
    HODDepartmentTimetableView,
    InstitutionTimetableView,
    # Bookings
    BookingListCreateView, ApproveBookingView, ReturnEquipmentView,
    # Maintenance
    MaintenanceListCreateView, MaintenanceDetailView,
    # Consumables
    ConsumableListCreateView, ConsumableDetailView,
    ConsumableUsageCreateView, ConsumableUsageListView, RestockConsumableView,
    # AI
    MaintenanceAlertsView, ConsumablePredictionsView,
    UtilisationReportView, WorkshopDashboardView, DepartmentWorkshopSummaryView,
)

urlpatterns = [
    # ── Workshops ──────────────────────────────────────────────
    path('',                               WorkshopListCreateView.as_view(),    name='workshop-list'),
    path('<int:pk>/',                      WorkshopDetailView.as_view(),        name='workshop-detail'),
    path('<int:pk>/schedule/',             WorkshopScheduleView.as_view(),      name='workshop-schedule'),

    # ── Equipment ──────────────────────────────────────────────
    path('equipment/',                     EquipmentListCreateView.as_view(),   name='equipment-list'),
    path('equipment/by-department/',       EquipmentByDepartmentView.as_view(), name='equipment-by-dept'),
    path('equipment/<int:pk>/',            EquipmentDetailView.as_view(),       name='equipment-detail'),

    # ── Timetable — staff management ───────────────────────────
    path('timetable/',                     PracticalSessionListCreateView.as_view(), name='timetable-list'),
    path('timetable/<int:pk>/',            PracticalSessionDetailView.as_view(),     name='timetable-detail'),

    # ── Timetable — role-scoped views ──────────────────────────
    # Student: sees only their cohort's sessions
    path('my-timetable/',                  StudentTimetableView.as_view(),          name='student-timetable'),
    # Trainer: sees only the sessions they are assigned to teach
    path('my-schedule/',                   TrainerScheduleView.as_view(),           name='trainer-schedule'),
    # HOD: sees full department timetable across all labs and cohorts
    path('department-timetable/',          HODDepartmentTimetableView.as_view(),    name='hod-timetable'),
    # Principal/Deputy: sees full institution timetable
    path('institution-timetable/',         InstitutionTimetableView.as_view(),      name='institution-timetable'),

    # ── Equipment Bookings ─────────────────────────────────────
    path('bookings/',                      BookingListCreateView.as_view(),     name='booking-list'),
    path('bookings/<int:pk>/approve/',     ApproveBookingView.as_view(),        name='booking-approve'),
    path('bookings/<int:pk>/return/',      ReturnEquipmentView.as_view(),       name='equipment-return'),

    # ── Maintenance ────────────────────────────────────────────
    path('maintenance/',                   MaintenanceListCreateView.as_view(), name='maintenance-list'),
    path('maintenance/<int:pk>/',          MaintenanceDetailView.as_view(),     name='maintenance-detail'),

    # ── Consumables ────────────────────────────────────────────
    path('consumables/',                   ConsumableListCreateView.as_view(),  name='consumable-list'),
    path('consumables/<int:pk>/',          ConsumableDetailView.as_view(),      name='consumable-detail'),
    path('consumables/usage/',             ConsumableUsageCreateView.as_view(), name='consumable-usage-create'),
    path('consumables/usage/history/',     ConsumableUsageListView.as_view(),   name='consumable-usage-list'),
    path('consumables/<int:pk>/restock/',  RestockConsumableView.as_view(),     name='consumable-restock'),

    # ── AI Intelligence ────────────────────────────────────────
    path('ai/maintenance-alerts/',         MaintenanceAlertsView.as_view(),     name='ai-maintenance-alerts'),
    path('ai/consumable-predictions/',     ConsumablePredictionsView.as_view(), name='ai-consumable-predictions'),
    path('ai/utilisation/',                UtilisationReportView.as_view(),     name='ai-utilisation'),
    path('dashboard/',                     WorkshopDashboardView.as_view(),     name='workshop-dashboard'),
    path('departments/summary/',           DepartmentWorkshopSummaryView.as_view(), name='dept-summary'),
]