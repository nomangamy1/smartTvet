# SmartTVET Docker Cheatsheet
# Run all commands from: ~/Desktop/projects/smartTvet/

# ─────────────────────────────────────────────────────────────
# FIRST TIME SETUP (or after pulling fresh from git)
# ─────────────────────────────────────────────────────────────

# Copy the 4 fixed files into your project first:
#   docker-compose.yml          → smartTvet/
#   backend/Dockerfile          → smartTvet/backend/
#   backend/entrypoint.sh       → smartTvet/backend/
#   backend/core/settings.py    → smartTvet/backend/core/
#   backend/core/urls.py        → smartTvet/backend/core/

# Then build and start everything:
docker-compose up --build

# That's it. Docker will:
#   1. Pull MySQL 8.0 image
#   2. Build the Django container
#   3. Build the React container
#   4. Start MySQL and wait for it to be healthy
#   5. Run makemigrations for all 8 apps
#   6. Run migrate (creates all tables)
#   7. Run create_roles
#   8. Seed programmes, competency, workshop, fee structures
#   9. Start Django on port 8000
#   10. Start React on port 3000

# ─────────────────────────────────────────────────────────────
# DAILY USE
# ─────────────────────────────────────────────────────────────

# Start everything (no rebuild — fast):
docker-compose up

# Start in background (logs don't fill your terminal):
docker-compose up -d

# Stop everything:
docker-compose down

# View live logs:
docker-compose logs -f

# View only backend logs:
docker-compose logs -f backend

# ─────────────────────────────────────────────────────────────
# AFTER CHANGING PYTHON CODE (models, views, etc.)
# ─────────────────────────────────────────────────────────────

# If you only changed views/serializers/urls — no restart needed.
# Django's dev server auto-reloads when files change (volume mount).

# If you changed models.py in any app:
# entrypoint.sh runs makemigrations every startup, so just:
docker-compose restart backend

# If you added a new pip package to requirements.txt:
docker-compose up --build backend

# ─────────────────────────────────────────────────────────────
# AFTER CHANGING REACT CODE
# ─────────────────────────────────────────────────────────────

# No restart needed — React dev server auto-reloads (CHOKIDAR_USEPOLLING=true).
# Just save the file and the browser updates.

# If you added a new npm package to package.json:
docker-compose up --build frontend

# ─────────────────────────────────────────────────────────────
# DATABASE OPERATIONS
# ─────────────────────────────────────────────────────────────

# Open a Django shell inside the running container:
docker-compose exec backend python manage.py shell

# Run any management command:
docker-compose exec backend python manage.py <command>

# Create a superuser for Django admin:
docker-compose exec backend python manage.py createsuperuser

# Connect to MySQL directly (useful for debugging):
docker-compose exec db mysql -u smarttvet_user -psmartTVET_pass smarttvet

# ─────────────────────────────────────────────────────────────
# RESET EVERYTHING (nuclear option)
# ─────────────────────────────────────────────────────────────

# Stops containers AND deletes all data (database wiped):
docker-compose down -v

# Then start fresh:
docker-compose up --build

# ─────────────────────────────────────────────────────────────
# URLS WHEN RUNNING
# ─────────────────────────────────────────────────────────────
# Frontend:     http://localhost:3000
# Backend API:  http://localhost:8000/api/
# Django admin: http://localhost:8000/admin/
#
# Demo accounts (created by seed commands):
#   principal@smarttvet.ac.ke  / SmartTVET@2024
#   trainer@smarttvet.ac.ke    / SmartTVET@2024
#   student@smarttvet.ac.ke    / SmartTVET@2024