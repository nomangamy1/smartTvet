#!/bin/sh
set -e

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║        SmartTVET Backend Starting        ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# ── Wait for MySQL ─────────────────────────────────────────────
echo "⏳ Waiting for MySQL..."
until python -c "
import os, MySQLdb
try:
    MySQLdb.connect(
        host=os.environ.get('DB_HOST','db'),
        user=os.environ.get('DB_USER','smarttvet_user'),
        passwd=os.environ.get('DB_PASSWORD','smarttvet_pass'),
        db=os.environ.get('DB_NAME','smarttvet'),
    )
    print('MySQL is ready.')
except Exception:
    raise SystemExit(1)
"; do
  echo "   MySQL not ready yet — retrying in 2s..."
  sleep 2
done

# ── Delete old migrations (fresh start every build) ────────────
echo ""
echo "🗑️  Clearing old migrations..."
find /app -path "*/migrations/0*.py" -delete 2>/dev/null || true
find /app -path "*/migrations/__pycache__" -type d -exec rm -rf {} + 2>/dev/null || true
echo "   ✅ Old migrations cleared"

# ── Make migrations — order matters ────────────────────────────
echo ""
echo "📋 Running makemigrations..."
python manage.py makemigrations accounts    --no-input && echo "   ✅ accounts"
python manage.py makemigrations programmes  --no-input && echo "   ✅ programmes"
python manage.py makemigrations students    --no-input && echo "   ✅ students"
python manage.py makemigrations ai_engine   --no-input && echo "   ✅ ai_engine"
python manage.py makemigrations competency  --no-input && echo "   ✅ competency"
python manage.py makemigrations attendance  --no-input && echo "   ✅ attendance"
python manage.py makemigrations workshop    --no-input && echo "   ✅ workshop"
python manage.py makemigrations finance     --no-input && echo "   ✅ finance"
python manage.py makemigrations assessment  --no-input && echo "   ✅ assessment"
python manage.py makemigrations employment  --no-input && echo "   ✅ employment"
python manage.py makemigrations alumni      --no-input && echo "   ✅ alumni"
python manage.py makemigrations attachment  --no-input && echo "   ✅ attachment"
python manage.py makemigrations resources   --no-input && echo "   ✅ resources"
python manage.py makemigrations knowledge   --no-input && echo "   ✅ knowledge"

# ── Apply all migrations ───────────────────────────────────────
echo ""
echo "🗄️  Applying migrations..."
python manage.py migrate --no-input && echo "   ✅ All migrations applied"

# ── Static files ───────────────────────────────────────────────
echo ""
echo "📦 Collecting static files..."
python manage.py collectstatic --no-input --clear 2>/dev/null || true

# ── Roles + seed data ──────────────────────────────────────────
echo ""
echo "👥 Creating roles..."
python manage.py create_roles && echo "   ✅ Roles ready"

echo ""
echo "🌱 Seeding data..."
python manage.py seed_departments    && echo "    ✅ Departments"
python manage.py seed_programmes     && echo "   ✅ Programmes"
python manage.py seed_competency     && echo "   ✅ Competency units"
python manage.py seed_workshop       && echo "   ✅ Workshops"
python manage.py seed_fee_structures && echo "   ✅ Fee structures"

echo ""
echo "🏫 First-time RVTTI setup..."
python manage.py setup_rvtti && echo "   ✅ Staff accounts ready"

echo ""
echo "🎭 Seeding demo data..."
python manage.py seed_demo 2>/dev/null && echo "   ✅ Demo data seeded" || echo "   ⚠️  seed_demo not found — skipping"

# ── Start server ───────────────────────────────────────────────
echo ""
echo "🚀 Starting Django server..."
echo "   API:   http://localhost:8000"
echo "   Admin: http://localhost:8000/admin/"
echo ""
exec python manage.py runserver 0.0.0.0:8000
