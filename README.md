# SmartTVET

**SmartTVET** is a comprehensive Competency-Based Education and Training (CBET) management system designed for Technical and Vocational Education and Training (TVET) institutions in Kenya. It leverages AI-powered analytics to provide personalized student coaching, dropout risk prediction, and intelligent job matching.

## 🎯 Mission

To revolutionize TVET education through technology by providing institutions with AI-driven tools for student success, competency tracking, and seamless administrative management.

## 🏗️ Architecture

SmartTVET follows a modern microservices architecture with clear separation of concerns:

- **Backend**: Django REST Framework with MySQL database
- **Frontend**: React.js with modern UI components
- **AI Engine**: Anthropic Claude API integration for personalized coaching
- **Infrastructure**: Docker containerization with docker-compose orchestration

## 🚀 Quick Start

### Prerequisites

- Docker and Docker Compose
- Git

### Installation

1. **Clone the repository:**
   ```bash
   git clone <repository-url>
   cd smarttvet
   ```

2. **Environment Setup:**
   ```bash
   # Copy environment files
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env

   # Edit .env files with your configuration
   # Backend: Add database credentials, JWT secrets, Anthropic API key
   # Frontend: Add backend API URL
   ```

3. **Start the application:**
   ```bash
   docker-compose up --build
   ```

4. **Initialize the database:**
   ```bash
   # In a new terminal
   docker-compose exec backend python manage.py migrate
   docker-compose exec backend python manage.py bootstrap_principal
   ```

5. **Access the application:**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:8000
   - Admin Panel: http://localhost:8000/admin

### Student applications and classes

Configure `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`,
`DEFAULT_FROM_EMAIL`, and `FRONTEND_PUBLIC_URL` in the Compose environment
before inviting staff. Use a securely stored email credential; do not commit it.
Outside development the frontend URL must use HTTPS. The Principal creates staff
accounts other than trainers, and the assigned HOD invites trainers to their
own department. An expiring, single-use password setup link is emailed to each
staff member. If delivery fails, the account and department assignment are
rolled back. The legacy shared-password `setup_rvtti` command is disabled.
Changing a password invalidates previously issued access tokens. Enabling this
protection also requires existing users to sign in again after deployment.

The first Principal is created once by a trusted administrator using
`docker compose exec backend python manage.py bootstrap_principal`; the command
prompts for the Principal's name, email and password without echoing the
password. For a later change, the current Principal can use **Staff → Principal
handover**, or an administrator can use `docker compose exec backend python
manage.py principal_handover start` (or `principal_handover cancel`). The
incoming person may be new or existing staff. The outgoing Principal remains in
place until the incoming person accepts the 24-hour invitation; then the former
account is deactivated or moved to the selected staff role. Pending handovers
can be cancelled and a new invitation sent. A Deputy Principal retains broad
management permissions. Administrator permissions must be on a separate
account, not either Principal account. A former Principal who becomes an HOD
or trainer must use a separate staff account with a different email. A pending
handover assigning the former Principal as trainer must be cancelled and restarted.
If an existing HOD
becomes Principal, their former department needs a new HOD.

The configured email backend supports standard SMTP credentials and STARTTLS.
Some providers, including Microsoft 365 configurations requiring OAuth, may
need additional email integration rather than configuration alone. Test
delivery once the institution selects its provider.

### Isolated local email sandbox

For testing only, start the separate sandbox (it has its own empty database,
uploads and captured inbox; the existing application and database are untouched):

```bash
docker compose -p smarttvet-sandbox -f docker-compose.sandbox.yml up -d
docker compose -p smarttvet-sandbox -f docker-compose.sandbox.yml exec backend python manage.py migrate
docker compose -p smarttvet-sandbox -f docker-compose.sandbox.yml exec backend python manage.py bootstrap_principal
```

Use fictitious test identities and a test-only password. Open the test app at
http://localhost:3001 and the captured inbox at http://localhost:8025 on this
computer. Invitations do not reach real inboxes; open their links from the
sandbox inbox. The ports are restricted to localhost, but the inbox has no
login and can be read by others with access to this machine. Never enter real
personal data or production credentials. Sandbox settings are not for launch.
To create fictitious timetable classes, units and staff in this sandbox:

```bash
docker compose -p smarttvet-sandbox -f docker-compose.sandbox.yml exec backend python manage.py seed_sandbox_timetable
```

New account passwords are printed once; existing passwords are not changed. The
command checks the database name and debug setting, so verify the compose
project and database before running it. These test assignments do not represent
the school's real timetable or staff.
To stop the sandbox without deleting its data, run:

```bash
docker compose -p smarttvet-sandbox -f docker-compose.sandbox.yml stop
```

### Registrar fee snapshots

The Registrar uploads a complete UTF-8 CSV for one department, programme and
intake via **Fee snapshots**. The first line must be exactly
`admission_number,balance`; each remaining line contains an active student's
admission number and a decimal balance in KES. Negative balances represent
credit. The file is limited to 1 MB and 5,000 rows. Every row must match a
unique active student in the selected programme and intake; duplicates and
invalid rows reject the entire upload.

The Registrar supplies the date of the balances. A successful upload replaces
the current snapshot for the whole intake, so omitted students see no balance
rather than an old one. Older snapshot records are retained. The date cannot be
in the future or earlier than the current snapshot. Students can see only their
own latest uploaded balance and its date. It is not a live ERP connection,
payment ledger, receipt, statement or clearance decision. The older finance
management screens and reports are not implemented by this workflow.

### Application workflow

1. The Principal creates a staff department and assigns its HOD.
2. The assigned HOD uses **Academic Management → Department Trainers** to invite,
   deactivate, reactivate, or send password links to their department's trainers.
   Existing trainers retain their departments; unassigned trainers need
   administrator review. Deactivation revokes old sessions and password links.
3. The HOD opens **Academic Management → Courses and Classes** to create courses,
   application intakes, and class codes for that department. Application opening
   and closing dates are inclusive and use the institution's local date. The HOD
   may assign one active departmental trainer as class teacher for coordination.
   A deactivated class teacher remains visible as inactive until replaced or cleared.
4. Students can apply to an open intake before any class or module exists.
   Pending students can sign in to check their application status.
5. The Registrar approves an application and assigns an active class from its
   programme and intake. A class must exist before approval, but a module does not.
6. The HOD adds course units and assigns each class a module, dates and its own
   units. Active students in that class are enrolled automatically, as are
   students approved later. A module number has the same name within an intake.
7. The HOD uses **Academic Management → Unit Trainers** to assign one or more
   active departmental trainers to each scheduled class and unit. This is separate
   from the class-teacher role. No assignments are inferred from existing records.
   Unassigned trainers cannot use assignment-scoped teaching tools.

The database starts without courses or classes; an HOD must configure them.
For an existing academic department, an administrator must link its
`staff_department` in Django admin before its HOD can manage its courses.
Existing module declarations are preserved. Legacy schedules without a linked
class are not automatically enrolled or matched by class code; they need
administrator review. Module schedules cannot be edited through the HOD interface,
and class codes cannot be changed after a module has been assigned.

### Department timetable

The assigned HOD can import a department-wide weekly timetable and review,
correct and explicitly publish it for a term. The importer accepts the
September 2026-style text grid with Monday–Friday and five time slots per day,
as well as text-based PDFs in the following **sample format**. Other grids,
scanned documents and photos are not supported. Each sample lesson must be on one
line; use 24-hour times, an active class code, a unit code from that class's
programme and the account email of an assigned active trainer or the assigned
HOD:

```text
SMARTTVET WEEKLY TIMETABLE
Day | Start | End | Class | Unit | Trainer | Venue
Monday | 09:00 | 10:30 | AGR27A | AGR101 | trainer@example.test | Farm
```

The PDF is processed on the SmartTVET server and is not retained by the
application; temporary upload files may be used, and no AI provider is used.
The grid preview displays the page, original class label and extracted cell text.
The HOD must compare the complete preview with the original PDF, including blank
and merged cells and repeated class labels; extraction is not guaranteed to be
complete. Unit abbreviations, trainer names, shared classes, co-teaching and
venues are not matched automatically. Select a trainer by name and account email;
the account and its existing class/unit assignment, not the name, determine
eligibility. Correct each row, remove non-lessons and add any missing lessons.
For shared classes or co-trainers, duplicate the row
and enter each class or trainer separately; co-trainer rows require identical
class, unit, time and venue and an existing assignment for each trainer.
Publishing rejects duplicate trainers and conflicting same-class overlaps.
Before publishing, check the lessons and explicitly confirm each intentional
trainer or room overlap across different classes in the department. Room
matching ignores case and repeated whitespace, but cannot recognize aliases
for the same venue. The check does not include other departments and may flag
intentional shared classes; changing any row or term dates requires checking
and confirming again.
The HOD must review the entire timetable before publishing. A new publication
with exactly the same start and end dates replaces the entire department
timetable for that term; other overlapping term dates are rejected. A weekly
lesson appears only on dates inside the term. Students see their assigned
class, trainers see their own lessons, and the assigned HOD sees their
department. Previously published lessons are retained, but a trainer no longer
sees a lesson after their assignment is removed; students may still see old
lessons until the HOD republishes the timetable. This version has no date-specific
exceptions, automated OCR or cross-department trainer/venue clash detection.

Install the updated backend dependencies and run migrations before use. The
legacy timetable endpoint is intentionally unavailable because it returned
unscoped or example data.

### Department labs and workshops

The assigned HOD creates and manages department-owned spaces, links published
timetable lessons to them and removes links when needed. A linked lesson is a
weekly reservation for its timetable's term dates. The HOD must explicitly
confirm each overlapping reservation; identical co-teacher rows are treated as
one lesson. Linking does not change the original venue text. Replacing a
timetable does not copy links to its new lessons; the HOD must link them again.
Existing shared or department-less spaces are not included.

The HOD and trainers with a valid class/unit assignment and a published linked
lesson may manage equipment and report faults in that space. Access ends when
the assignment or link is removed, or the timetable is unpublished. The
Principal and Deputy Principal can view spaces and records institution-wide.
Only the HOD can resolve a fault; equipment status must be changed separately.
Linked lessons are reservations, not separate equipment bookings, and this
version does not provide consumables, AI health predictions, or maintenance
scheduling. Old unscoped workshop APIs are disabled.

### Campus events and nearby alerts

The Principal, Deputy Principal and Registrar can publish events for all active
students or selected departments. An assigned HOD may publish only for their own
department. Publishers can edit or cancel events they manage; HODs cannot change
campus-wide or institution-managed events. Students see current and upcoming
events for their programme's linked staff department, plus campus-wide events,
without enabling location.

Students may opt in to nearby alerts for the current app visit. The browser
checks location locally, and student coordinates are neither sent to SmartTVET
nor stored. Events need venue coordinates and a radius for nearby checks.
An alert can appear from publication until the event ends, once per event per
visit, only while the app is visible. The app refreshes events approximately
once per minute; changes and cancellations may take that long to appear. Alerts
are in-app, not background or push notifications, and stop on logout, page
reload or when disabled. Browsers require location permission and generally
HTTPS (localhost may be exempt). A conservative accuracy check can miss nearby
events, especially indoors; location is not proof of attendance.

### Analytics

The Principal and Deputy see institution-wide figures; an assigned HOD sees
their department; a trainer sees only their own sessions and assessments in
their current department. Attendance covers the last 30 calendar days,
including today: present and late entries divided by all recorded entries
(including excused). Cancelled and class-unlinked sessions are excluded;
provisional check-ins are not recorded attendance. No records means no rate.
For departmental and trainer attendance, both the session's class and the
student's current programme must belong to that department.
Competency figures count scored, approved assessment attempts (including
retakes), not students or official CDACC results; HOD scope follows the
student's current programme. The Principal and HOD additionally see active
student accounts with active profiles and active class records. Finance,
dropout predictions and legacy analytics drilldowns remain unavailable until
their data and access rules are verified. Saving attendance no longer computes
new dropout-risk profiles; existing profiles are retained for review.

### AI interaction privacy

The chatbot is disabled pending privacy and provider approval. It does not send
conversations to a provider. The storage API requires explicit confirmation
for each saved conversation, associates it with the signed-in account and
allows only that account to list or delete it. The interface can view and delete
saved conversations; a save button will be connected when a functioning
assistant is approved. Saved conversations are not used for training.

Opening saved-conversation history increments a daily aggregate count with no
account ID or conversation content in that aggregate. The Principal and Deputy
can view the total; it measures requests, not unique users or adoption. The
application retains saved conversations and aggregate counts for 90 days.
The `ai-retention` Compose service removes expired data hourly; an outage can
delay physical deletion, although expired conversations are hidden immediately.
Monitor this worker and, outside Compose, schedule
`python manage.py purge_ai_interactions` at least hourly. Backups and logs need
separate retention and deletion policies. This cleanup does not delete older
legacy `AIEvent` records; those require a separate review.

No consent to train a model is collected by these controls. Before enabling
AI or training data collection, the institution must review its privacy notice,
lawful basis, provider arrangements, security and retention obligations.
Sensitive intervention notes must not be used for training.

### Department attendance

Trainers and teaching HODs create attendance sessions for a department class
module and one of its assigned units. Trainers must also be assigned to that
class, module and unit. Removing an assignment removes trainer access to its
sessions, including previous sessions; HOD oversight remains departmental.
The register contains active students
enrolled in that unit, and every student must be marked before saving. Trainers
can edit their own sessions; the assigned HOD can review and edit recorded
registers for the department through **Department Attendance**. Summary counts
are recorded student-session entries, not unique students.

Student attendance summaries are visible to the student, the Principal, Deputy
Principal and Registrar; an assigned HOD sees records from their department,
and a trainer sees only their own linked sessions for departmental students.
The intervention API permits only the Principal and Registrar institution-wide
and the assigned HOD for their own department; trainers and students cannot
read or create intervention notes. These notes are not approved for AI training.

For a class session, the trainer can open a QR/code check-in window for 1–60
minutes. Students sign in and scan the QR code or enter its code on their
attendance page. A check-in is provisional; the trainer closes the window,
refreshes the register, reviews each student and saves the completed register
before attendance is counted. Students who did not check in remain unmarked
until reviewed. Register changes made in this workflow are recorded with the
actor and time. Opening another code invalidates the previous code.

The QR link uses the frontend address in the trainer's browser. For students
to scan it, both the frontend and API must be reachable from their devices;
`localhost` on a trainer's computer will not work on a student's phone. Use
HTTPS outside a trusted local test environment. A shared code is not proof of
physical presence, so trainers must verify the class. Students without a phone
or connection can be marked by the trainer.

Run database migrations before using this feature. Existing attendance sessions
without a linked class schedule are preserved but cannot be marked or included
in department reports until reviewed. Dropout-risk views remain unavailable
until their calculations and access rules are reviewed.

### Principal alumni overview

The Principal and Deputy Principal can view a read-only, paginated list of
programme completions recorded as complete. These entries are not independent
verification of graduation, and completion/result processing requires further
review. Employment statistics and alumni profile management are not available
in this overview; an empty registry does not prove there are no graduates.

### Class-specific teaching materials

Trainers and assigned HODs can upload resources to one or more active classes
in their department with the unit scheduled. Trainers must be assigned to every
target class and unit; they cannot access unassigned or mixed-scope materials.
The HOD can review and reassign legacy items without classes. Active students see published
resources for their class and declared units. Students submit Knowledge Hub
contributions to their own class; department staff review them before peers
can see them. Existing unassigned items remain hidden from students until
staff assign their classes. Unassigned contributions appear in the moderation
queue and can only be assigned to their author's current class and enrolled unit.

Run database migrations before using this feature. Files are downloaded through
authenticated API endpoints. The development server blocks direct URLs under
`/media/resources/`, `/media/knowledge/` and `/media/evidence/`; a production proxy or storage
service must also block public access to these paths and their underlying files.
External links are not controlled by SmartTVET and may be shared outside a class.

### Learning tasks and feedback

Students, assigned trainers and departmental HODs can open **Learning** and
select a class, module and unit. Students see their declared units in their
current active class; trainers see their current teaching assignments. The
workspace shows available class-specific materials. Trainers and HODs publish
tasks with instructions, an optional due date and an optional link to an earlier
task in the same class and unit. Links show how work builds on earlier tasks;
they do not prevent students from completing tasks in any order.

Students may submit a written response, one file of up to 25 MiB, or both.
Late work is accepted and marked late. Students may submit revisions at any
time, including before feedback; previous attempts and their feedback remain
available. Assigned trainers and the departmental HOD can add feedback to any
visible attempt. Removing a teaching assignment removes the trainer's access,
including access to previous work. Students see only their own submissions.
The task status describes the latest attempt: not submitted, submitted awaiting
feedback, or feedback received. It does not measure competency mastery.

Run database migrations before using this feature. Tasks cannot yet be edited,
unpublished or deleted; there are no grades or notifications.
Uploaded submissions are downloaded through authenticated endpoints. The
development server blocks direct `/media/learning_submissions/` URLs; production
proxies and storage must also block public access to that path and its
underlying files. Review backups, retention, file scanning and production
access controls before use with real student data.

### CAT and internal-exam portfolio

In **Learning**, select the class and unit to find the portfolio. An active
student can create a CAT, internal-exam or other evidence entry with a title,
optional assessment date and description, and one to ten JPEG, PNG or PDF
files. Each file is limited to 10 MiB and the total to 50 MiB. A recorded
competency assessment is not required. Students see only their own entries;
currently assigned trainers and the departmental HOD can download files and
mark an entry reviewed with an optional comment. Reviews are retained with the
reviewer and timestamp. A review records that staff marked the entry reviewed;
neither an upload nor a review proves an exam was completed or constitutes an
official CDACC result.

The selected class, module and unit identify the portfolio entry, even when the
same unit occurs in more than one module. Students choose their own CAT or
field-work evidence; there is no predefined checklist. The assigned trainer or
HOD can mark a class-unit complete or reopen it. This is a class-level marker,
not an individual result or proof that all CATs were uploaded; it does not
restrict uploads. Unit-specific dates, automatic completion and a final
portfolio-submission deadline are not implemented.

Uploads require the active student's current class and unit declaration.
**Portfolio history across modules** remains available to the active student
and their current departmental HOD after class transfer or deactivation of the
old class or unit. A trainer can see historical evidence only while they retain
a valid assignment to its original class and unit. Historical access does not
depend on the student's current unit declaration. Access after graduation or
departure and retention periods require an institutional policy.
In **Learning → Find a student portfolio**, an HOD or assigned trainer can
search with an exact admission number, original class code and unit code
(case-insensitive). Matching entries show their original module and can be
reviewed or downloaded using the existing permissions. A search with no
accessible evidence returns no matches, whether no evidence exists or access
is unavailable. Staff may show the results to officials; this does not provide
officials with accounts or establish official CDACC verification.
Entries and reviews cannot currently be edited or deleted through the interface;
there is no export, Registrar or CDACC access. Back up both the database and
uploaded files. The development server blocks direct `/media/portfolio/` URLs;
production proxies and storage must block public access to those paths and
underlying files. File checks are not malware scanning; PDFs are only checked
for their header. Establish scanning, backup, access and retention procedures
before storing real student records.

### Continuous assessment records

An administrator configures the official performance criteria for each CDACC
unit in Django admin, including the criterion code and its reference in the
institution's source curriculum. Criteria are not pre-seeded from a generic
rubric. In **Learning**, assigned trainers and departmental HODs map each
class-unit assessment to one or more configured criteria, identify practical
assessments, and record marks for currently enrolled students. The unit view
shows how many assessments are mapped to each criterion; this is planned
coverage, not proof the criterion was assessed or achieved. Assessment titles
must be unique within that class-unit. Corrections require a reason and retain
earlier marks, authors and timestamps. Students see only their own marks and
link their own portfolio entries to an assessment and its criteria. Assigned
staff can record which linked criteria they checked when reviewing that
evidence. The review records a check and comment, not a pass/fail decision or
official CDACC verification. Files remain available through the existing
protected portfolio.

The marked-assessment count is an indication toward the guideline of at least
three continuous assessments per unit, not proof of distinct assessment
coverage, performance, competency or CDACC compliance. The system does not
enforce level-specific assessment weightings, and does not issue official
results. Criterion records must be entered from the institution's authorized
curriculum source; this release does not import or reproduce curriculum text.
Assessments cannot yet be edited or deleted; marks are corrected by adding a
new record. Assessment and mark views require current class-unit access; unlike
portfolio history, these records are not yet visible after a student transfers
away. There is no external verifier access or export. Run database migrations
before using this feature.

### Department student results

The assigned HOD can use **Student Results** to find active department
students and view their recorded competency assessments separately from
official CDACC results. A teaching HOD may submit an assessment only for a
student enrolled in that unit. An administrator must first configure the
competency unit and its rubric criteria in Django admin.
Trainers can submit and view their own assessments only while assigned to the
student's class and unit. Trainer access to whole-student competency summaries,
skill-gap reports, workshop tools, official assessment views and attachment
management, and the institution-wide Knowledge Hub leaderboard is temporarily
blocked pending class/unit scoping. Existing
assignments are not inferred from timetable lessons or other historical data.

The view shows existing official results; official result entry is not yet
ready because it references an unavailable module-progress function. Other
assessment and analytics endpoints still require an access-control review.

## 📁 Project Structure

```
smarttvet/
├── backend/                    # Django REST API
│   ├── accounts/              # User management & authentication
│   ├── students/              # Student profiles & registration
│   ├── assessment/            # CDACC assessments & certificates
│   ├── attendance/            # Smart attendance & dropout risk
│   ├── competency/            # CBET competency tracking
│   ├── finance/               # Fee management & M-Pesa integration
│   ├── employment/            # AI job matching & recommendations
│   ├── alumni/                # Alumni tracking & engagement
│   ├── workshop/              # Equipment & workshop intelligence
│   ├── analytics/             # AI analytics dashboard
│   ├── knowledge/             # Knowledge base & resources
│   ├── ai_engine/             # AI coaching & personalization
│   └── core/                  # Django settings & configuration
├── frontend/                  # React.js application
│   ├── src/
│   │   ├── components/        # Reusable UI components
│   │   ├── pages/            # Page components by role
│   │   ├── contexts/         # React contexts (Auth, etc.)
│   │   └── utils/            # API calls & utilities
│   └── public/                # Static assets
├── docker-compose.yml         # Container orchestration
├── DOCKER_COMMANDS.md         # Docker command reference
└── RELEASE_CHECKLIST.md       # Release tracking
```

## 🎓 Key Features

### 📚 Student Management
- **AI-Powered Registration**: Intelligent student placement based on background and goals
- **Personalized Coaching**: AI-driven study plans and progress tracking
- **Dropout Risk Prediction**: Early warning system with intervention recommendations

### 📊 Competency-Based Education (CBET)
- **Competency Tracking**: Real-time monitoring of student skill development
- **CDACC Assessments**: Competency-based assessment and certification
- **Progress Analytics**: Visual dashboards for competency achievement

### 👥 Role-Based Access Control
- **Students**: Course access, progress tracking, job matching
- **Trainers**: Class management, assessment creation, attendance monitoring
- **HODs**: Department oversight, staff management, analytics review
- **Registrar**: Student registration, Quick-Add functionality, records management
- **Principal**: Institution-wide analytics, policy management, audit oversight
- **Finance Officers**: Fee collection, payment processing, financial reporting

### 💰 Finance & Payments
- **Multi-Payment Methods**: Cash, bank transfer, M-Pesa integration
- **Automated Fee Management**: Due date tracking, payment reminders
- **Financial Analytics**: Revenue tracking, outstanding balances, payment trends

### 🤖 AI Integration
- **Personalized Recommendations**: Study plans, resource suggestions, career guidance
- **Smart Job Matching**: AI-powered employment recommendations based on competencies
- **Predictive Analytics**: Dropout risk assessment, performance forecasting

### 📈 Analytics Dashboard
- **Real-time Metrics**: Enrollment, attendance, performance indicators
- **Custom Reports**: Department-wise, program-wise analytics
- **Trend Analysis**: Historical data visualization and forecasting

## 🛠️ Technology Stack

### Backend
- **Framework**: Django 4.x + Django REST Framework
- **Database**: MySQL 8.0
- **Authentication**: JWT (JSON Web Tokens)
- **AI Integration**: Anthropic Claude API
- **Task Queue**: Celery (for background jobs)
- **Caching**: Redis

### Frontend
- **Framework**: React 18.x
- **Routing**: React Router
- **State Management**: React Context API
- **Styling**: CSS-in-JS with styled-components
- **HTTP Client**: Axios
- **Charts**: Chart.js / Recharts

### Infrastructure
- **Containerization**: Docker & Docker Compose
- **Web Server**: Nginx (production)
- **Database**: MySQL
- **Reverse Proxy**: Traefik (optional)

## 🔧 Development

### Local Development (Non-Docker)

1. **Backend Setup:**
   ```bash
   cd backend
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   pip install -r requirements.txt
   python manage.py migrate
   python manage.py runserver
   ```

2. **Frontend Setup:**
   ```bash
   cd frontend
   npm install
   npm start
   ```

### Testing

```bash
# Backend tests
cd backend
python manage.py test

# Frontend tests
cd frontend
npm test
```

### Code Quality

- **Linting**: ESLint (frontend), Black (backend)
- **Type Checking**: TypeScript (planned for future)
- **Pre-commit Hooks**: Black, ESLint, tests

## 📡 API Documentation

API endpoints are documented using OpenAPI/Swagger. Access the interactive documentation at:
- Development: http://localhost:8000/swagger/
- Production: https://api.smarttvet.rw/swagger/

## 🚀 Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for production deployment instructions.

## 🤝 Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidelines and contribution process.

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 📞 Support

For support and questions:
- Email: support@smarttvet.rw
- Documentation: [docs.smarttvet.rw](https://docs.smarttvet.rw)
- Issues: [GitHub Issues](https://github.com/smarttvet/issues)

## 🙏 Acknowledgments

- Rwanda TVET Board (RTB) for requirements and guidance
- Anthropic for AI API access
- Open source community for the amazing tools and libraries

---

**SmartTVET** - Transforming TVET Education Through Technology ✨</content>
<parameter name="filePath">/home/grace/Desktop/projects/smartTvet/README.md