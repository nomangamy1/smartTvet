# SmartTVET Student Onboarding Workflow

## Overview

SmartTVET supports **two types of student onboarding**:

1. **Self-Registration** — Students apply directly (Module 1)
2. **HOD/Registrar Quick-Add** — Existing students added by staff (for institutions migrating existing students)

---

## Workflow 1: Self-Registration (Fully Registered Students)

### Student Flow: Apply → Admin Review → Activate → Full Access

```
┌──────────────┐
│   Student    │
│  /register   │
└──────┬───────┘
       │ (fills form + uploads docs)
       ▼
┌──────────────────────────────┐
│  Application PENDING status  │
│  - Cannot access dashboard   │
│  - Cannot view modules       │
└──────┬───────────────────────┘
       │
       ▼ (Registrar reviews)
┌──────────────────────────────┐
│  Registrar Dashboard         │
│  /dashboard/registrar        │
│  → Applications tab          │
│  → Review + Approve/Reject   │
└──────┬───────────────────────┘
       │
       ▼
┌──────────────────────────────┐
│  Student ACTIVE              │
│  - Full dashboard access ✅  │
│  - Can see all modules       │
│  - Can view Resources page   │
│  - Can access Knowledge Hub  │
│  - Can see Attachment info   │
│  - Can track Competencies   │
│  - Can view Alumni profiles  │
└──────────────────────────────┘
```
**Fully registered students have access to:**
- ✅ `/dashboard/student/resources` — Learning materials
- ✅ `/dashboard/student/knowledge` — Knowledge hub contributions
- ✅ `/dashboard/student/competencies` — Competency tracking
- ✅ `/dashboard/student/attachment` — Internship opportunities
- ✅ `/dashboard/student/alumni` — Alumni profiles & stories
- ✅ `/dashboard/student/jobs` — Job recommendations
- ✅ `/dashboard/student/assessment` — Results & certificates
- ✅ All other student modules

---

## Workflow 2: HOD Quick-Add (Existing Students from School)

### For Schools Migrating Existing Students into SmartTVET

**Scenario:** A student from Electrical Engineering Department comes to the HOD and asks to be added to SmartTVET.

### Step 1: HOD Creates Intake Group

**Location:** HOD Dashboard → Academic Management

```
Path: /dashboard/hod/academic
Tab: "👥 Intake Groups"
```

**HOD Action:**
1. Click `+ New Intake Group`
2. Fill form:
   - **Programme** → Select (e.g., "EEE-L5")
   - **Intake Month** → Select (e.g., "SEP")
   - **Intake Year** → Enter (e.g., 2024)
   - **Capacity** → Number of students
   - **Status** → UPCOMING or ACTIVE
3. Click `✓ Create Intake Group`

**Result:** Intake group created (e.g., "EEE-L5 SEP 2024")

---

### Step 2: Registrar Quick-Adds Student to Intake

**Location:** Registrar Dashboard

```
Path: /dashboard/registrar
Tabs: 
  - Overview (default)
  - ➕ Quick Add Student
  - ✅ Bulk Activate
```

**Registrar Action (or HOD if they have permission):**

1. Go to **Quick Add Student** tab
2. Fill form:
   ```
   First Name:        James
   Last Name:         Kipchoge
   Email:             james.kipchoge@student.rvtti.ac.ke
   Phone Number:      0712345678
   Programme:         EEE-L5
   Intake Month:      SEP
   Intake Year:       2024
   Gender:            Male
   Date of Birth:     1995-06-15
   National ID:       12345678
   County:            Uasin Gishu
   ```
3. Click `✓ Add Student`

**Backend Action:**
```python
POST /api/students/quick-add/

{
  "first_name": "James",
  "last_name": "Kipchoge",
  "email": "james.kipchoge@student.rvtti.ac.ke",
  "programme_id": 1,
  "intake_month": "SEP",
  "intake_year": 2024,
  "phone_number": "0712345678",
  "gender": "M",
  ...
}

# Response (201 Created):
{
  "message": "James Kipchoge added successfully as an active student.",
  "student_id": 123,
  "admission_number": "TVET/2024/0001",
  "email": "james.kipchoge@student.rvtti.ac.ke",
  "programme": "Electrical Engineering Level 5",
  "status": "ACTIVE",
  "default_password": "SmartTVET@2024"
}
```

**Result:** Student created with status `ACTIVE` (no approval needed)

---

### Step 3: Student Logs In Immediately

**Student receives:**
- Email with login credentials
- Admission number (auto-generated or custom)
- Default password: `SmartTVET@2024` (must change on first login)

**First login:**
1. Navigate to `/login`
2. Enter email + password
3. System prompts: **"You must change your password"**
4. Student redirects to `/change-password`
5. Sets new password
6. Redirected to dashboard

**Student now has FULL ACCESS:**
```
✅ /dashboard/student                  (Main dashboard)
✅ /dashboard/student/assessment       (Results)
✅ /dashboard/student/attendance       (Attendance)
✅ /dashboard/student/finance          (Fee account)
✅ /dashboard/student/workshop         (Timetable)
✅ /dashboard/student/competencies     (Skill tracking)
✅ /dashboard/student/jobs             (Job recommendations)
✅ /dashboard/student/knowledge        (Knowledge hub)
✅ /dashboard/student/resources        (Learning materials) ← YOU CONFIRMED THIS ✅
✅ /dashboard/student/attachment       (Internship placements)
✅ /dashboard/student/alumni           (Alumni network)
```

---

## Permission Matrix: Who Can Add Students?

| Role | Can Quick-Add | Can Bulk-Activate | Can Review Self-Registration |
|------|---------------|-------------------|------------------------------|
| REGISTRAR | ✅ Yes | ✅ Yes | ✅ Yes |
| PRINCIPAL | ✅ Yes | ✅ Yes | — |
| DEPUTY_PRINCIPAL | ✅ Yes | ✅ Yes | — |
| HOD | ✅ Yes | ✅ Yes | — |
| TRAINER | ❌ No | ❌ No | ❌ No |
| STUDENT | ❌ No | ❌ No | ❌ No |

---

## Backend Endpoints

### 1. Quick-Add Single Student
```
POST /api/students/quick-add/

Required:
  - first_name, last_name, email
  - programme_id, intake_month, intake_year
  
Optional:
  - password (default: "SmartTVET@2024")
  - phone_number, gender, county, national_id
  - date_of_birth, kcse_mean_grade
  - custom admission_number

Returns: 201 with student details + auto-generated admission number
```

**Permission:** REGISTRAR, PRINCIPAL, DEPUTY_PRINCIPAL, HOD

---

### 2. Bulk-Activate Pending Students
```
POST /api/students/bulk-activate/

{
  "student_ids": [1, 2, 3, ...]
}

Returns: 200 with list of activated students
```

**Permission:** REGISTRAR, PRINCIPAL, DEPUTY_PRINCIPAL, HOD

**Effect:**
- Students with status=PENDING → ACTIVE
- All their pending documents → APPROVED
- They can now login

---

### 3. Self-Registration (Student initiated)
```
POST /api/students/register/full/

Multipart form with:
  - Student details (name, email, phone)
  - Programme selection
  - Intake information
  - Document uploads (ID, KCSE certificate, etc.)

Returns: 201 (PENDING status)
```

**Followed by:** Registrar reviews in `/dashboard/registrar/applications`
   
---

## Student Status Lifecycle

```
PENDING
  ├─ Created via self-registration
  └─ Waiting for Registrar approval
  
ACTIVE
  ├─ Created via Quick-Add (immediate)
  └─ Approved from PENDING status
  └─ Full system access
  
GRADUATED
  └─ After completing all assessments
  
SUSPENDED
  └─ Manually marked by admin
  
DEFERRED
  └─ Temporarily inactive
```

---

## How to Migrate Existing Students (Batch Import)

**For schools with hundreds of existing students:**

1. **Prepare CSV file:**
   ```
   first_name,last_name,email,programme_id,intake_month,intake_year,phone_number,national_id
   James,Kipchoge,james@rvtti.ac.ke,1,SEP,2024,0712345678,12345678
   Grace,Wanjiru,grace@rvtti.ac.ke,1,SEP,2024,0799876543,98765432
   ...
   ```

2. **Registrar uses Bulk-Activate** (if students already created as PENDING)
   
   OR
   
3. **Quick-Add students one-by-one** via the UI

   OR
   
4. **API integration** — Backend system can call `/api/students/quick-add/` in loop

---

## Confirmation: Resources Page Access

✅ **YES — Fully Registered Students CAN Access Resources Page**

**Evidence:**
- [`StudentDashboard.jsx` line 58](frontend/src/pages/StudentDashboard.jsx#L58):
  ```jsx
  { icon: '📁', label: 'Resources', path: '/dashboard/student/resources' }
  ```
- [App.jsx line 169](frontend/src/App.jsx#L169):
  ```jsx
  <Route path="/dashboard/student/resources"
    element={<ProtectedRoute allowedRoles={['STUDENT', 'ALUMNI']}><ResourcesPage /></ProtectedRoute>}
  />
  ```

**Fully registered students (ACTIVE status) can:**
1. ✅ View learning resources uploaded by trainers
2. ✅ Download materials for their units
3. ✅ Comment on resources
4. ✅ Link to Knowledge Hub for contributions

---

## Summary

| Action | Actor | Route | Result |
|--------|-------|-------|--------|
| **Self-Register** | Student | /register | PENDING (awaits approval) |
| **Quick-Add** | HOD/Registrar | /dashboard/registrar | ACTIVE (immediate) |
| **Review Applications** | Registrar | /dashboard/registrar/applications | Approve → ACTIVE |
| **Bulk Activate** | Registrar | /dashboard/registrar | PENDING → ACTIVE |
| **Access Resources** | ACTIVE Student | /dashboard/student/resources | ✅ Full access |

---

**Version:** 1.0 | **Last Updated:** April 6, 2026
