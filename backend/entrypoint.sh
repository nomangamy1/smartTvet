#!/bin/sh
set -e

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║        SmartTVET Backend Starting        ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# Wait for PostgreSQL
echo "⏳ Waiting for PostgreSQL..."
until python -c "
import os, psycopg2
try:
    psycopg2.connect(
        host=os.environ.get('DB_HOST','db'),
        user=os.environ.get('DB_USER','smarttvet_admin'),
        password=os.environ.get('DB_PASSWORD','securepassword123'),
        dbname=os.environ.get('DB_NAME','smarttvet_db'),
    )
    print('PostgreSQL is ready.')
except Exception:
    raise SystemExit(1)
"; do
  echo "   PostgreSQL not ready — retrying in 2s..."
  sleep 2
done

# Run migrations
echo ""
echo "📋 Running migrations..."
python manage.py makemigrations --no-input 2>/dev/null || true
python manage.py migrate --no-input && echo "   ✅ All migrations applied"

# Collect static files
python manage.py collectstatic --no-input --clear 2>/dev/null || true

# Seed data
echo ""
echo "🌱 Seeding data..."
python manage.py create_roles      2>/dev/null && echo "   ✅ Roles" || echo "   ⚠️  Roles"
python manage.py seed_programmes   2>/dev/null && echo "   ✅ Programmes" || echo "   ⚠️  Programmes"
python manage.py seed_departments  2>/dev/null && echo "   ✅ Departments" || echo "   ⚠️  Departments"
python manage.py seed_competency   2>/dev/null && echo "   ✅ Competency" || echo "   ⚠️  Competency"
python manage.py seed_workshop     2>/dev/null && echo "   ✅ Workshops" || echo "   ⚠️  Workshops"
python manage.py seed_fee_structures 2>/dev/null && echo "   ✅ Fee structures" || echo "   ⚠️  Fee structures"

echo ""
echo "🏫 First-time setup..."
python manage.py setup_rvtti 2>/dev/null && echo "   ✅ Staff accounts ready" || echo "   ⚠️  Setup"

echo ""
echo "🎭 Demo data..."
python manage.py seed_demo 2>/dev/null && echo "   ✅ Demo data" || echo "   ⚠️  No demo seeder"

echo ""
echo "🚀 Starting Django server..."
exec python manage.py runserver 0.0.0.0:8000
