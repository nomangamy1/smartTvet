# Module 5 — Finance & Fee Management

## Files Delivered

### Backend
- `backend/finance/models.py`        — All data models
- `backend/finance/serializers.py`   — Role-scoped serializers
- `backend/finance/views.py`         — All views with strict permission enforcement
- `backend/finance/urls.py`          — All endpoints
- `backend/finance/admin.py`         — Audit-friendly admin (LedgerEntry read-only)
- `backend/finance/apps.py`          — App config
- `backend/finance/management/commands/seed_fee_structures.py`

### Frontend
- `frontend/src/pages/FinancePage.jsx`  — Role-aware: Student / Finance Officer / Registrar / Principal

---

## Setup Steps

### 1. Add to settings.py
```python
INSTALLED_APPS = [
    ...
    'finance',
]
```

### 2. Add to core/urls.py
```python
path('api/finance/', include('finance.urls')),
```

### 3. Migrate
```bash
python manage.py makemigrations finance
python manage.py migrate
```

### 4. Seed fee structures
```bash
python manage.py seed_programmes   # if not done
python manage.py seed_fee_structures
```

### 5. Add route in App.jsx
```jsx
import FinancePage from './pages/FinancePage';

<Route path="/dashboard/student/finance"
  element={<ProtectedRoute allowedRoles={['STUDENT']}><FinancePage /></ProtectedRoute>} />
<Route path="/dashboard/finance/finance"
  element={<ProtectedRoute allowedRoles={['FINANCE_OFFICER']}><FinancePage /></ProtectedRoute>} />
<Route path="/dashboard/registrar/finance"
  element={<ProtectedRoute allowedRoles={['REGISTRAR']}><FinancePage /></ProtectedRoute>} />
<Route path="/dashboard/principal/finance"
  element={<ProtectedRoute allowedRoles={['PRINCIPAL','DEPUTY_PRINCIPAL']}><FinancePage /></ProtectedRoute>} />
```

---

## M-Pesa Paybill Setup (When Ready for Level 2)

1. Register on Safaricom Daraja portal: https://developer.safaricom.co.ke
2. Go to your Paybill → Register URL → set Confirmation URL to:
   `https://your-domain.com/api/finance/mpesa/c2b-callback/`
3. That's it — payments will auto-match to students by admission number.
4. Unmatched payments (student typed wrong account number) appear in
   Finance Officer → M-Pesa Logs tab for manual reconciliation.

---

## Key Endpoints

| Method | URL | Who |
|--------|-----|-----|
| GET | `/api/finance/my-ledger/` | Student — own balance |
| GET | `/api/finance/ledgers/` | Finance / Registrar / Principal |
| POST | `/api/finance/ledgers/<id>/activate/` | Finance Officer |
| POST | `/api/finance/ledgers/<id>/invoice/` | Finance Officer |
| POST | `/api/finance/payments/record/` | Finance Officer |
| GET | `/api/finance/receipts/` | Student (own) / Staff (all) |
| GET/POST | `/api/finance/waivers/` | Finance Officer |
| POST | `/api/finance/waivers/<id>/authorise/` | Principal only |
| GET/POST | `/api/finance/helb/` | Finance Officer |
| POST | `/api/finance/helb/<id>/disburse/` | Finance Officer |
| POST | `/api/finance/mpesa/c2b-callback/` | Safaricom (public) |
| GET | `/api/finance/mpesa/logs/` | Finance Officer |
| POST | `/api/finance/mpesa/logs/<id>/reconcile/` | Finance Officer |
| GET | `/api/finance/reports/collection/` | Finance / Principal |
| GET | `/api/finance/reports/defaulters/` | Finance / Principal |
| GET | `/api/finance/audit/<ledger_id>/` | Principal only |

---

## Security Summary

- LedgerEntry is APPEND-ONLY — no update/delete ever
- Students see ONLY their own ledger (no other student's data)
- Students see ZERO internal details (no who-recorded-it, no IPs)
- Waivers require Principal authorisation before applying
- M-Pesa logs are immutable — raw Safaricom payload preserved
- Every financial action records the user who performed it + IP
- Finance Officer cannot authorise their own waivers
- Daraja C2B endpoint returns 200 always (Safaricom requirement) but saves raw log first