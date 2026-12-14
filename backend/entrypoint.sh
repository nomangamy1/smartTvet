#!/bin/sh
set -e

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║        SmartTVET Backend Starting        ║"
echo "╚══════════════════════════════════════════╝"
echo ""

echo "Waiting for PostgreSQL..."
until python -c "import psycopg2, os; psycopg2.connect(host=os.environ['DB_HOST'], user=os.environ['DB_USER'], password=os.environ['DB_PASSWORD'], dbname=os.environ['DB_NAME'], port=os.environ.get('DB_PORT','5432'))" >/dev/null 2>&1; do
  echo "PostgreSQL not ready - retrying in 2s..."
  sleep 2
done

# Run migrations
echo ""
echo "📋 Running migrations..."
python manage.py migrate --no-input

# Collect static files
python manage.py collectstatic --no-input --clear

# Optional presentation demo seed. No real institutional data is created.
if [ "${DEMO_MODE:-False}" = "True" ]; then
    echo "Seeding presentation demo data..."
    python manage.py seed_presentation
fi

exec gunicorn core.wsgi:application --bind 0.0.0.0:8000 --workers "${GUNICORN_WORKERS:-3}" --timeout "${GUNICORN_TIMEOUT:-120}"
