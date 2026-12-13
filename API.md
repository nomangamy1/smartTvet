# SmartTVET API Documentation

**Version:** 1.0.0
**Base URL:** `https://api.smarttvet.rw` (production) / `http://localhost:8000` (development)
**Authentication:** JWT Bearer Token

## 📋 Table of Contents

- [Authentication](#authentication)
- [Student Management](#student-management)
- [Competency Tracking](#competency-tracking)
- [Attendance & Dropout Risk](#attendance--dropout-risk)
- [Assessment & Certificates](#assessment--certificates)
- [Finance & Payments](#finance--payments)
- [Employment & Job Matching](#employment--job-matching)
- [Alumni Tracking](#alumni-tracking)
- [Analytics Dashboard](#analytics-dashboard)
- [Workshop & Equipment](#workshop--equipment)
- [Knowledge Base](#knowledge-base)
- [Error Codes](#error-codes)

## 🔐 Authentication

All API requests require authentication via JWT tokens except for login and registration endpoints.

### Headers

```
Authorization: Bearer <your-jwt-token>
Content-Type: application/json
```

### Login

**POST** `/api/auth/login/`

Request:
```json
{
  "username": "staff@example.com",
  "password": "password123"
}
```

Response:
```json
{
  "access": "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9...",
  "refresh": "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9...",
  "user": {
    "id": 1,
    "username": "staff@example.com",
    "role": "trainer",
    "first_name": "John",
    "last_name": "Doe"
  }
}
```

### Token Refresh

**POST** `/api/auth/token/refresh/`

Request:
```json
{
  "refresh": "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9..."
}
```

Response:
```json
{
  "access": "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9..."
}
```

### User Profile

**GET** `/api/auth/me/`

Response:
```json
{
  "id": 1,
  "username": "staff@example.com",
  "email": "staff@example.com",
  "first_name": "John",
  "last_name": "Doe",
  "role": "trainer",
  "department": "Electrical Engineering",
  "is_active": true
}
```

### Dashboard Summary

**GET** `/api/auth/dashboard/summary/`

Returns role-specific dashboard data including notifications, pending tasks, and quick stats.

## 👥 Student Management

### Self Registration

**POST** `/api/students/register/`

Initial student registration with basic information.

Request:
```json
{
  "first_name": "John",
  "last_name": "Doe",
  "email": "john.doe@example.com",
  "phone": "+250788123456",
  "programme_interest": "Electrical Installation"
}
```

### AI Placement

**POST** `/api/students/ai-placement/`

AI-powered programme recommendation based on student profile.

Request:
```json
{
  "education_level": "O-Level",
  "subjects": ["Mathematics", "Physics", "English"],
  "work_experience": "2 years construction",
  "career_goals": "Electrical technician"
}
```

Response:
```json
{
  "recommended_programme": "Electrical Installation Level 3",
  "confidence_score": 0.85,
  "reasoning": "Based on physics background and career goals...",
  "alternative_programmes": ["Solar Installation", "Building Construction"]
}
```

### Full Registration

**POST** `/api/students/register/full/`

Complete registration with all required documents.

Request:
```json
{
  "personal_info": {...},
  "academic_records": [...],
  "documents": [...]
}
```

### Quick Add Student (Registrar/HOD)

**POST** `/api/students/quick-add/`

Allows staff to directly add students without full application process.

Request:
```json
{
  "first_name": "Jane",
  "last_name": "Smith",
  "admission_number": "TVET2024001",
  "programme_id": 1,
  "department_id": 2
}
```

### Student List

**GET** `/api/students/`

Query parameters:
- `programme_id`: Filter by programme
- `department_id`: Filter by department
- `status`: active/inactive
- `search`: Search by name/admission number

### Student Detail

**GET** `/api/students/{admission_number}/`

Returns complete student profile including academic records, attendance, competencies, etc.

### Student Profile (Self)

**GET** `/api/students/me/`

Returns current student's own profile.

### Application Management

**GET** `/api/students/applications/`

**GET** `/api/students/applications/{id}/`

**POST** `/api/students/applications/{id}/approve/`

**POST** `/api/students/applications/{id}/reject/`

### Student Approval

**POST** `/api/students/approve/{admission_number}/`

Final approval to activate student account.

## 📊 Competency Tracking

### Competency Units

**GET** `/api/competency/units/`

**GET** `/api/competency/units/{id}/`

List and detail views of competency units by programme.

### Assessments

**GET** `/api/competency/assessments/`

**POST** `/api/competency/assessments/submit/`

Submit competency assessment.

Request:
```json
{
  "competency_unit_id": 1,
  "student_id": 123,
  "evidence": "Project completed successfully...",
  "attachments": [...]
}
```

**GET** `/api/competency/assessments/{id}/`

**POST** `/api/competency/assessments/{id}/approve/`

### Evidence Upload

**POST** `/api/competency/assessments/{assessment_id}/evidence/`

Upload supporting evidence files for assessments.

### Competency Summary

**GET** `/api/competency/summary/me/`

**GET** `/api/competency/summary/{student_id}/`

Returns competency achievement summary with progress tracking.

### Skill Gaps

**GET** `/api/competency/skill-gaps/`

**POST** `/api/competency/skill-gaps/{id}/resolve/`

Identify and resolve skill gaps through targeted training.

## 📅 Attendance & Dropout Risk

### Sessions

**GET** `/api/attendance/sessions/`

**POST** `/api/attendance/sessions/`

Create/manage training sessions.

**GET** `/api/attendance/sessions/{id}/`

**GET** `/api/attendance/sessions/{session_id}/roster/`

### Mark Attendance

**POST** `/api/attendance/mark/`

Bulk attendance marking.

Request:
```json
{
  "session_id": 1,
  "attendance_records": [
    {"student_id": 123, "status": "present"},
    {"student_id": 124, "status": "absent"}
  ]
}
```

### Attendance Summary

**GET** `/api/attendance/summary/me/`

**GET** `/api/attendance/summary/{student_id}/`

Returns attendance statistics and trends.

### Dropout Risk

**GET** `/api/attendance/dropout-risk/`

List students at risk of dropping out.

**GET** `/api/attendance/dropout-risk/summary/`

Risk summary statistics.

**POST** `/api/attendance/dropout-risk/{student_id}/recalculate/`

Recalculate risk score for specific student.

### Interventions

**GET** `/api/attendance/interventions/`

**POST** `/api/attendance/interventions/`

Log interventions for at-risk students.

## 📝 Assessment & Certificates

### CDACC Units

**GET** `/api/assessment/units/`

**POST** `/api/assessment/units/`

**GET** `/api/assessment/units/{id}/`

Manage CDACC (Competency-Based Assessment) units.

### Exam Series

**GET** `/api/assessment/series/`

**POST** `/api/assessment/series/`

**GET** `/api/assessment/series/{id}/`

Manage examination series and schedules.

### Results

**GET** `/api/assessment/results/`

**POST** `/api/assessment/results/enter/`

Enter individual results.

**POST** `/api/assessment/results/bulk/`

Bulk result entry.

**GET** `/api/assessment/results/{id}/`

**GET** `/api/assessment/results/{id}/audit/`

### Student Results

**GET** `/api/assessment/my-results/`

Student's own results.

**GET** `/api/assessment/students/{student_id}/results/`

Staff view of specific student's results.

### Certificates

**GET** `/api/assessment/certificates/`

**POST** `/api/assessment/certificates/issue/`

Issue certificates.

**GET** `/api/assessment/my-certificate/`

Student's certificates.

### Analytics

**GET** `/api/assessment/analytics/pass-rates/`

**GET** `/api/assessment/analytics/completion/`

Assessment analytics and completion rates.

## 💰 Finance & Payments

### Fee Structures

**GET** `/api/finance/fee-structures/`

**POST** `/api/finance/fee-structures/`

**GET** `/api/finance/fee-structures/{id}/`

Manage programme fee structures.

### Ledgers

**GET** `/api/finance/my-ledger/`

Student's financial ledger.

**GET** `/api/finance/ledgers/`

**GET** `/api/finance/ledgers/{id}/`

**POST** `/api/finance/ledgers/{id}/activate/`

**POST** `/api/finance/ledgers/{id}/invoice/`

### Payments

**GET** `/api/finance/payments/`

**POST** `/api/finance/payments/record/`

Record payments.

Request:
```json
{
  "student_id": 123,
  "amount": 50000,
  "payment_method": "cash",
  "reference": "PAY001"
}
```

**GET** `/api/finance/payments/{id}/`

### Receipts

**GET** `/api/finance/receipts/`

**GET** `/api/finance/receipts/{id}/`

### Waivers

**GET** `/api/finance/waivers/`

**POST** `/api/finance/waivers/`

**POST** `/api/finance/waivers/{id}/authorise/`

### HELB Integration

**GET** `/api/finance/helb/`

**POST** `/api/finance/helb/`

**GET** `/api/finance/helb/{id}/`

**POST** `/api/finance/helb/{id}/disburse/`

### M-Pesa Integration

**POST** `/api/finance/mpesa/c2b-callback/`

M-Pesa payment callback endpoint.

**GET** `/api/finance/mpesa/logs/`

**POST** `/api/finance/mpesa/logs/{id}/reconcile/`

## 💼 Employment & Job Matching

### Job Recommendations

**GET** `/api/employment/my-recommendations/`

AI-powered job recommendations for students.

**POST** `/api/employment/recommendations/refresh/{module_id}/`

Refresh recommendations for specific module.

### Module Progress

**GET** `/api/employment/my-progress/`

Student's completion progress across modules.

### Job Applications

**GET** `/api/employment/my-applications/`

**POST** `/api/employment/save-job/`

Save job for later application.

**POST** `/api/employment/applications/{id}/update/`

Update application status.

### Staff Endpoints

**GET** `/api/employment/modules/`

**POST** `/api/employment/modules/`

**GET** `/api/employment/modules/{id}/`

**GET** `/api/employment/applications/`

**POST** `/api/employment/outcomes/`

## 🎓 Alumni Tracking

### Alumni Profile

**GET** `/api/alumni/my-profile/`

**POST** `/api/alumni/my-profile/`

**GET** `/api/alumni/my-profile/history/`

**GET** `/api/alumni/my-profile/education/`

### Success Stories

**GET** `/api/alumni/my-story/`

**POST** `/api/alumni/my-story/`

Share alumni success stories.

### Staff Management

**GET** `/api/alumni/`

**GET** `/api/alumni/{id}/`

**GET** `/api/alumni/stories/`

**POST** `/api/alumni/stories/{id}/review/`

### Reports

**GET** `/api/alumni/reports/tveta/`

**GET** `/api/alumni/reports/programmes/`

**GET** `/api/alumni/reports/ai-summary/`

## 📈 Analytics Dashboard

### Summary

**GET** `/api/analytics/summary/`

Overall dashboard summary.

### Trends

**GET** `/api/analytics/enrolment/`

Enrolment trends and statistics.

**GET** `/api/analytics/finance/`

Financial analytics.

**GET** `/api/analytics/attendance/`

Attendance analytics.

**GET** `/api/analytics/assessment/`

Assessment analytics.

**GET** `/api/analytics/workshop/`

Workshop utilization analytics.

## 🔧 Workshop & Equipment

*Endpoints for workshop management and equipment tracking.*

## 📚 Knowledge Base

*Endpoints for knowledge base and resource management.*

## 🚨 Error Codes

### Authentication Errors

- `401 Unauthorized`: Invalid or missing JWT token
- `403 Forbidden`: Insufficient permissions for the requested resource

### Validation Errors

- `400 Bad Request`: Invalid request data
- `422 Unprocessable Entity`: Validation failed

### Resource Errors

- `404 Not Found`: Requested resource does not exist
- `409 Conflict`: Resource conflict (e.g., duplicate entry)

### Server Errors

- `500 Internal Server Error`: Unexpected server error
- `503 Service Unavailable`: Service temporarily unavailable

### Rate Limiting

- `429 Too Many Requests`: API rate limit exceeded

## 📊 Response Format

All API responses follow a consistent format:

### Success Response

```json
{
  "status": "success",
  "data": { ... },
  "message": "Operation completed successfully"
}
```

### Error Response

```json
{
  "status": "error",
  "code": "VALIDATION_ERROR",
  "message": "Invalid input data",
  "errors": {
    "field_name": ["Error message"]
  }
}
```

### Paginated Response

```json
{
  "status": "success",
  "data": {
    "count": 100,
    "next": "https://api.smarttvet.rw/api/students/?page=2",
    "previous": null,
    "results": [...]
  }
}
```

## 🔒 Security

- All endpoints use HTTPS in production
- JWT tokens expire after 60 minutes
- Sensitive operations require additional verification
- File uploads are scanned for malware
- Audit logs track all data modifications

## 📞 Support

For API integration support:
- Email: api@smarttvet.rw
- Documentation: https://docs.smarttvet.rw/api
- Status Page: https://status.smarttvet.rw

---

*Last updated: April 6, 2026*</content>
<parameter name="filePath">/home/grace/Desktop/projects/smartTvet/API.md