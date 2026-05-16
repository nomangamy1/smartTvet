# SmartTVET

**SmartTVET** is a comprehensive Competency-Based Education and Training (CBET) management system designed for Technical and Vocational Education and Training (TVET) institutions in Kenya. It leverages AI-powered analytics to provide personalized student coaching, dropout risk prediction, and intelligent job matching.

## 🎯 Mission

To revolutionize TVET education through technology by providing institutions with AI-driven tools for student success, competency tracking, and seamless administrative management.
SmartTVET acts as a digital companion, bridging the gap between institutional administration and student success through data-driven insights.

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
   docker-compose exec backend python manage.py seed_departments
   docker-compose exec backend python manage.py seed_programmes
   docker-compose exec backend python manage.py setup_rvtti
   ```

5. **Access the application:**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:8000
   - Admin Panel: http://localhost:8000/admin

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