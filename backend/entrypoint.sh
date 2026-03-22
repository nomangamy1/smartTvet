#!/bin/sh
# entrypoint.sh — SmartTVET backend startup (all 9 modules)
set -e

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║        SmartTVET Backend Starting        ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# ── Wait for MySQL ────────────────────────────────────────────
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

# ── Make migrations ───────────────────────────────────────────
# Order matters — apps with FK dependencies go after the apps they depend on
echo ""
echo "📋 Running makemigrations..."
python manage.py makemigrations accounts    --no-input
python manage.py makemigrations programmes  --no-input
python manage.py makemigrations students    --no-input
python manage.py makemigrations ai_engine   --no-input
python manage.py makemigrations competency  --no-input
python manage.py makemigrations attendance  --no-input
python manage.py makemigrations workshop    --no-input
python manage.py makemigrations finance     --no-input
python manage.py makemigrations assessment  --no-input
# analytics has no models — skip
python manage.py makemigrations employment  --no-input
python manage.py makemigrations alumni     --no-input
python manage.py makemigrations resources   --no-input
python manage.py makemigrations knowledge   --no-input   --no-input    --no-input
python manage.py makemigrations attachment --no-input      --no-input

# ── Apply migrations ──────────────────────────────────────────
echo ""
echo "🗄️  Applying migrations..."
python manage.py migrate --no-input

# ── Collect static files ──────────────────────────────────────
echo ""
echo "📦 Collecting static files..."
python manage.py collectstatic --no-input --clear 2>/dev/null || true

# ── Create roles ──────────────────────────────────────────────
echo ""
echo "👥 Creating roles..."
python manage.py create_roles

# ── First-time RVTTI setup ───────────────────────────────────
echo ""
echo "🏫 Running RVTTI first-time setup..."
python manage.py setup_rvtti && echo "   ✅ RVTTI staff accounts ready"

# ── Seed data (all idempotent — safe to run every startup) ────
echo ""
echo "🌱 Seeding data..."
python manage.py seed_programmes       && echo "   ✅ Programmes seeded"
python manage.py seed_departments      && echo "   ✅ Departments seeded"      && echo "   ✅ Programmes seeded"
python manage.py seed_competency      && echo "   ✅ Competency units seeded"
python manage.py seed_workshop        && echo "   ✅ Workshops & equipment seeded"
python manage.py seed_fee_structures  && echo "   ✅ Fee structures seeded"
python manage.py seed_jobs            && echo "   ✅ Job listings seeded" || echo "   ⚠️  seed_jobs skipped (employment app may not have seed yet)"

# ── Start server ──────────────────────────────────────────────
echo ""
echo "🚀 Starting Django development server..."
echo "   API:   http://localhost:8000"
echo "   Admin: http://localhost:8000/admin/"
echo ""
exec python manage.py runserver 0.0.0.0:8000