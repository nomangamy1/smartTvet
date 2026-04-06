# SmartTVET Deployment Guide

This guide covers deploying SmartTVET to production environments. SmartTVET is containerized using Docker, making deployment straightforward across different platforms.

## 📋 Prerequisites

- Linux server (Ubuntu 20.04+ recommended)
- Docker and Docker Compose installed
- Domain name with SSL certificate
- SMTP server for email notifications (optional)
- M-Pesa API credentials (optional)

## 🚀 Quick Production Deployment

### 1. Server Preparation

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Install Nginx (reverse proxy)
sudo apt install nginx -y

# Install Certbot (SSL certificates)
sudo apt install certbot python3-certbot-nginx -y
```

### 2. Application Setup

```bash
# Clone repository
git clone <repository-url> smarttvet
cd smarttvet

# Checkout production tag
git checkout v1.0.0

# Copy environment files
cp backend/.env.example backend/.env.production
cp frontend/.env.example frontend/.env.production
```

### 3. Environment Configuration

#### Backend Environment Variables (`backend/.env.production`)

```bash
# Django Settings
DEBUG=False
SECRET_KEY=your-super-secret-key-here
ALLOWED_HOSTS=yourdomain.com,www.yourdomain.com

# Database
DB_NAME=smarttvet_prod
DB_USER=smarttvet_user
DB_PASSWORD=secure-db-password
DB_HOST=db
DB_PORT=3306

# JWT
JWT_SECRET_KEY=your-jwt-secret-key
JWT_ACCESS_TOKEN_LIFETIME_MINUTES=60
JWT_REFRESH_TOKEN_LIFETIME_DAYS=7

# Anthropic AI
ANTHROPIC_API_KEY=your-anthropic-api-key

# Email (optional)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_HOST_USER=your-email@gmail.com
EMAIL_HOST_PASSWORD=your-app-password
EMAIL_USE_TLS=True

# M-Pesa (optional)
MPESA_CONSUMER_KEY=your-consumer-key
MPESA_CONSUMER_SECRET=your-consumer-secret
MPESA_SHORTCODE=your-shortcode
MPESA_PASSKEY=your-passkey

# Redis (for caching)
REDIS_URL=redis://redis:6379/0

# File Storage
MEDIA_URL=https://yourdomain.com/media/
STATIC_URL=https://yourdomain.com/static/
```

#### Frontend Environment Variables (`frontend/.env.production`)

```bash
REACT_APP_API_BASE_URL=https://api.yourdomain.com
REACT_APP_VERSION=1.0.0
```

### 4. Docker Production Configuration

Create `docker-compose.prod.yml`:

```yaml
version: '3.8'

services:
  db:
    image: mysql:8.0
    restart: unless-stopped
    environment:
      MYSQL_ROOT_PASSWORD: ${DB_ROOT_PASSWORD}
      MYSQL_DATABASE: ${DB_NAME}
      MYSQL_USER: ${DB_USER}
      MYSQL_PASSWORD: ${DB_PASSWORD}
    volumes:
      - mysql_data:/var/lib/mysql
      - ./db/init.sql:/docker-entrypoint-initdb.d/init.sql
    networks:
      - smarttvet

  redis:
    image: redis:7-alpine
    restart: unless-stopped
    networks:
      - smarttvet

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile.prod
    restart: unless-stopped
    environment:
      - DEBUG=False
    env_file:
      - backend/.env.production
    volumes:
      - media_data:/app/media
      - static_data:/app/staticfiles
    depends_on:
      - db
      - redis
    networks:
      - smarttvet

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile.prod
    restart: unless-stopped
    environment:
      - NODE_ENV=production
    env_file:
      - frontend/.env.production
    networks:
      - smarttvet

  nginx:
    image: nginx:alpine
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf
      - ./nginx/ssl:/etc/nginx/ssl
      - static_data:/var/www/static
      - media_data:/var/www/media
    depends_on:
      - backend
      - frontend
    networks:
      - smarttvet

volumes:
  mysql_data:
  media_data:
  static_data:

networks:
  smarttvet:
    driver: bridge
```

### 5. Nginx Configuration

Create `nginx/nginx.conf`:

```nginx
events {
    worker_connections 1024;
}

http {
    include       /etc/nginx/mime.types;
    default_type  application/octet-stream;

    # Logging
    log_format main '$remote_addr - $remote_user [$time_local] "$request" '
                    '$status $body_bytes_sent "$http_referer" '
                    '"$http_user_agent" "$http_x_forwarded_for"';

    access_log /var/log/nginx/access.log main;
    error_log /var/log/nginx/error.log;

    # Performance
    sendfile        on;
    tcp_nopush      on;
    tcp_nodelay     on;
    keepalive_timeout 65;
    types_hash_max_size 2048;
    client_max_body_size 100M;

    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types
        text/plain
        text/css
        text/xml
        text/javascript
        application/javascript
        application/xml+rss
        application/json;

    upstream backend {
        server backend:8000;
    }

    upstream frontend {
        server frontend:3000;
    }

    server {
        listen 80;
        server_name yourdomain.com www.yourdomain.com;

        # Redirect HTTP to HTTPS
        return 301 https://$server_name$request_uri;
    }

    server {
        listen 443 ssl http2;
        server_name yourdomain.com www.yourdomain.com;

        # SSL configuration
        ssl_certificate /etc/nginx/ssl/fullchain.pem;
        ssl_certificate_key /etc/nginx/ssl/privkey.pem;
        ssl_protocols TLSv1.2 TLSv1.3;
        ssl_ciphers ECDHE-RSA-AES128-GCM-SHA256:ECDHE-RSA-AES256-GCM-SHA384;
        ssl_prefer_server_ciphers off;

        # Security headers
        add_header X-Frame-Options "SAMEORIGIN" always;
        add_header X-XSS-Protection "1; mode=block" always;
        add_header X-Content-Type-Options "nosniff" always;
        add_header Referrer-Policy "no-referrer-when-downgrade" always;
        add_header Content-Security-Policy "default-src 'self' http: https: data: blob: 'unsafe-inline'" always;

        # Frontend
        location / {
            proxy_pass http://frontend;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        # Backend API
        location /api/ {
            proxy_pass http://backend;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        # Static files
        location /static/ {
            alias /var/www/static/;
            expires 1y;
            add_header Cache-Control "public, immutable";
        }

        # Media files
        location /media/ {
            alias /var/www/media/;
            expires 30d;
            add_header Cache-Control "public";
        }

        # Admin panel
        location /admin/ {
            proxy_pass http://backend;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }
    }
}
```

### 6. SSL Certificate Setup

```bash
# Obtain SSL certificate
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com

# Copy certificates to nginx directory
sudo mkdir -p nginx/ssl
sudo cp /etc/letsencrypt/live/yourdomain.com/fullchain.pem nginx/ssl/
sudo cp /etc/letsencrypt/live/yourdomain.com/privkey.pem nginx/ssl/

# Set proper permissions
sudo chown -R $USER:$USER nginx/ssl
```

### 7. Database Initialization

Create `db/init.sql`:

```sql
-- Create database and user
CREATE DATABASE IF NOT EXISTS smarttvet_prod CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'smarttvet_user'@'%' IDENTIFIED BY 'secure-db-password';
GRANT ALL PRIVILEGES ON smarttvet_prod.* TO 'smarttvet_user'@'%';
FLUSH PRIVILEGES;
```

### 8. Deployment Execution

```bash
# Build and start services
docker-compose -f docker-compose.prod.yml up -d --build

# Run database migrations
docker-compose -f docker-compose.prod.yml exec backend python manage.py migrate

# Collect static files
docker-compose -f docker-compose.prod.yml exec backend python manage.py collectstatic --noinput

# Seed initial data
docker-compose -f docker-compose.prod.yml exec backend python manage.py seed_departments
docker-compose -f docker-compose.prod.yml exec backend python manage.py seed_programmes
docker-compose -f docker-compose.prod.yml exec backend python manage.py setup_rvtti

# Create superuser
docker-compose -f docker-compose.prod.yml exec backend python manage.py createsuperuser
```

## 🔧 Maintenance Tasks

### Database Backup

```bash
# Create backup script
cat > backup.sh << 'EOF'
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
docker-compose -f docker-compose.prod.yml exec db mysqldump -u root -p$DB_ROOT_PASSWORD smarttvet_prod > backup_$DATE.sql
gzip backup_$DATE.sql
echo "Backup created: backup_$DATE.sql.gz"
EOF

chmod +x backup.sh

# Schedule daily backups (add to crontab)
# 0 2 * * * /path/to/smarttvet/backup.sh
```

### Database Restore

```bash
# Stop services
docker-compose -f docker-compose.prod.yml down

# Restore from backup
gunzip backup_20231201_020000.sql.gz
docker-compose -f docker-compose.prod.yml exec -T db mysql -u root -p$DB_ROOT_PASSWORD smarttvet_prod < backup_20231201_020000.sql

# Restart services
docker-compose -f docker-compose.prod.yml up -d
```

### Log Management

```bash
# View logs
docker-compose -f docker-compose.prod.yml logs -f backend
docker-compose -f docker-compose.prod.yml logs -f frontend
docker-compose -f docker-compose.prod.yml logs -f nginx

# Nginx logs
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log
```

### Updates and Rollbacks

```bash
# Update to new version
git pull origin main
git checkout v1.1.0

# Rebuild and restart
docker-compose -f docker-compose.prod.yml up -d --build

# Rollback if needed
git checkout v1.0.0
docker-compose -f docker-compose.prod.yml up -d --build
```

## 📊 Monitoring

### Health Checks

Add health check endpoints to your monitoring system:

- Frontend: `https://yourdomain.com/health`
- Backend: `https://yourdomain.com/api/health/`
- Database: Monitor MySQL connections and performance

### Performance Monitoring

```bash
# Install monitoring tools
sudo apt install htop iotop sysstat -y

# Monitor resource usage
htop
iotop
iostat -x 1
```

### Log Aggregation

Consider implementing centralized logging:

- ELK Stack (Elasticsearch, Logstash, Kibana)
- Grafana + Loki
- CloudWatch (AWS)
- Sentry for error tracking

## 🔒 Security Considerations

### Server Hardening

```bash
# Disable root login
sudo sed -i 's/#PermitRootLogin yes/PermitRootLogin no/' /etc/ssh/sshd_config
sudo systemctl restart sshd

# Configure firewall
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable

# Install fail2ban
sudo apt install fail2ban -y
```

### SSL/TLS Best Practices

- Use strong ciphers and protocols
- Enable HSTS headers
- Regularly renew certificates
- Monitor certificate expiration

### Database Security

- Use strong passwords
- Restrict database access to application only
- Enable MySQL binary logging for audit trails
- Regular security updates

## 🚀 Scaling Considerations

### Horizontal Scaling

For high-traffic deployments:

1. **Load Balancer**: Use HAProxy or AWS ALB
2. **Multiple Backend Instances**: Scale backend service
3. **Database Read Replicas**: For read-heavy workloads
4. **CDN**: CloudFront or Cloudflare for static assets

### Vertical Scaling

- Increase server resources (CPU, RAM)
- Optimize database queries
- Implement caching (Redis)
- Use connection pooling

### Auto-scaling

```yaml
# Example docker-compose scaling
services:
  backend:
    deploy:
      replicas: 3
      resources:
        limits:
          cpus: '1.0'
          memory: 1G
        reservations:
          cpus: '0.5'
          memory: 512M
```

## 🆘 Troubleshooting

### Common Issues

1. **Container fails to start**
   - Check logs: `docker-compose logs`
   - Verify environment variables
   - Check disk space

2. **Database connection errors**
   - Verify DB credentials
   - Check network connectivity
   - Ensure DB service is running

3. **SSL certificate issues**
   - Verify certificate paths
   - Check certificate validity
   - Restart nginx after certificate renewal

4. **Performance issues**
   - Monitor resource usage
   - Check database query performance
   - Optimize static file serving

### Support

For deployment issues:
- Check application logs
- Review nginx error logs
- Verify network connectivity
- Contact support@smarttvet.rw

---

*Last updated: April 6, 2026*</content>
<parameter name="filePath">/home/grace/Desktop/projects/smartTvet/DEPLOYMENT.md