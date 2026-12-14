# SmartTVET Production Deployment

## Render presentation deployment

For the public testing/presentation environment, use `render.yaml` to create:

- PostgreSQL
- The Django backend
- The React/Nginx frontend

In the Render dashboard:

1. Sign in and connect the GitHub repository.
2. Choose **New > Blueprint** and select `render.yaml`.
3. Set the demo password after review.
4. After the first deployment, open the public Render URL.
5. Add `smarttvet.io` as a custom domain later when DNS is ready.

The Blueprint enables `DEMO_MODE=True` and seeds presentation-only accounts through
`python manage.py seed_presentation`. It does not seed real institutional departments,
programmes, students or staff.

GitHub Actions can trigger a Render deploy after `RENDER_DEPLOY_HOOK_URL` is added
to the repository secrets.

This deployment profile uses PostgreSQL, Django/Gunicorn, Nginx and Docker Compose.

## 1. Prepare secrets

Copy `.env.production.example` to `.env.production` and replace every placeholder:

- `POSTGRES_PASSWORD`
- `SECRET_KEY`
- `ALLOWED_HOSTS`
- `CORS_ALLOWED_ORIGINS`
- `CSRF_TRUSTED_ORIGINS`
- SMTP values
- `FRONTEND_PUBLIC_URL`
- `REACT_APP_API_URL`

Use HTTPS origins outside development. Never commit `.env.production`.

## 2. Build and start

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
docker compose -f docker-compose.prod.yml exec backend python manage.py migrate
docker compose -f docker-compose.prod.yml exec backend python manage.py collectstatic --noinput
docker compose -f docker-compose.prod.yml exec backend python manage.py bootstrap_principal
```

The Principal command is interactive and the first Principal is created only once.

## 3. HTTPS

Terminate TLS with a reverse proxy or load balancer in front of the frontend Nginx service.
Set `ALLOWED_HOSTS`, CORS and CSRF origins to the public HTTPS domain. Set
`SECURE_SSL_REDIRECT=True` after TLS is verified.

Do not expose PostgreSQL publicly.

## 4. Verify

```bash
curl https://yourdomain.com/healthz
curl https://yourdomain.com/api/health/
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs --tail=100 backend
```

Both health checks must return successfully before opening the application.

## 5. Backups

Back up the PostgreSQL volume and `/app/media` volume regularly. Test restoration
before launch. Retain database and uploaded-file backups under the institution's
documented retention policy.

## 6. Operations

- Monitor the `ai-retention` worker.
- Monitor SMTP delivery and invitation failures.
- Schedule Django/OS security updates.
- Store secrets in a deployment secret manager or restricted environment file.
- Keep a database migration backup and application image for rollback.
