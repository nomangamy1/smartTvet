#!/bin/sh
# entrypoint.sh — SmartTVET backend startup
# Runs inside the Docker container every time it starts.
# Place this file at: backend/entrypoint.sh

set -e  # Exit immediately if any command fails

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║        SmartTVET Backend Starting        ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# ── Wait for MySQL to be fully ready ─────────────────────────
# The healthcheck in docker-compose handles this, but we add
# an extra wait here as a safety net for slower machines.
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
except Exception as e:
    raise SystemExit(1)
"; do
  echo "   MySQL not ready yet — retrying in 2s..."
  sleep 2
done

# ── Make migrations (safe to run every startup) ───────────────
# Django skips if nothing changed — no harm running repeatedly.
echo ""
echo "📋 Running makemigrations..."
python manage.py makemigrations accounts    --no-input
python manage.py makemigrations programmes  --no-input
python manage.py makemigrations students    --no-input
python manage.py makemigrations competency  --no-input
python manage.py makemigrations attendance  --no-input
python manage.py makemigrations workshop    --no-input
python manage.py makemigrations finance     --no-input

# ── Apply all migrations ──────────────────────────────────────
echo ""
echo "🗄️  Applying migrations..."
python manage.py migrate --no-input

# ── Collect static files ──────────────────────────────────────
echo ""
echo "📦 Collecting static files..."
python manage.py collectstatic --no-input --clear 2>/dev/null || true

# ── Create roles ─────────────────────────────────────────────
echo ""
echo "👥 Creating roles..."
python manage.py create_roles

# ── Seed data (idempotent — safe to run every startup) ────────
echo ""
echo "🌱 Seeding data..."
python manage.py seed_programmes       && echo "   ✅ Programmes seeded"
python manage.py seed_competency       && echo "   ✅ Competency units seeded"
python manage.py seed_workshop         && echo "   ✅ Workshops & equipment seeded"
python manage.py seed_fee_structures   && echo "   ✅ Fee structures seeded"
python manage.py makemigrations  employment  --no-input && python manage.py migrate employment --no-input
python manage.py makemigrations alumni --no-input
# ── Start server ──────────────────────────────────────────────
echo ""
echo "🚀 Starting Django development server..."
echo "   API available at: http://localhost:8000"
echo "   Admin panel at:   http://localhost:8000/admin/"
echo ""
exec python manage.py runserver 0.0.0.0:8000