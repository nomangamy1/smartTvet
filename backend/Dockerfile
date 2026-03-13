FROM python:3.11-slim

WORKDIR /app

# Install system dependencies for mysqlclient
RUN apt-get update && apt-get install -y \
    default-libmysqlclient-dev \
    gcc \
    pkg-config \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies first (better Docker layer caching)
# If requirements.txt hasn't changed, Docker uses the cached layer
# and skips re-installing — makes rebuilds much faster.
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy the rest of the app
COPY . .

# Make the entrypoint executable
RUN chmod +x entrypoint.sh

EXPOSE 8000

# Use entrypoint.sh instead of a bare CMD
# entrypoint.sh handles: wait for DB → migrate → seed → runserver
ENTRYPOINT ["sh", "entrypoint.sh"]