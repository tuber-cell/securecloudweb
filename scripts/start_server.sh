#!/bin/bash
set -e

APP_DIR="/home/ec2-user/secure-cloud-app"
echo "=== [ApplicationStart] Starting app with PM2 ==="

cd "$APP_DIR"

# Stop existing instance if running
pm2 stop secure-cloud-app 2>/dev/null || true
pm2 delete secure-cloud-app 2>/dev/null || true

# Start with PM2 (auto-restart on crash, cluster mode for multi-core)
pm2 start server.js \
  --name "secure-cloud-app" \
  --instances 1 \
  --max-memory-restart 200M \
  --log /home/ec2-user/logs/app.log \
  --error /home/ec2-user/logs/error.log

# Save PM2 config (persists across reboots)
pm2 save
pm2 startup systemd -u ec2-user --hp /home/ec2-user 2>/dev/null || true

echo "✅ App started. Status:"
pm2 status
