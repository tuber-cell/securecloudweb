#!/bin/bash
set -e

APP_DIR="/home/ec2-user/secure-cloud-app"
echo "=== [AfterInstall] Configuring app in $APP_DIR ==="

cd "$APP_DIR"

# Install production dependencies
echo "Installing npm dependencies..."
npm ci --omit=dev

# Create .env from AWS Systems Manager Parameter Store (secure secret fetching)
# In production, use: aws ssm get-parameter --name "/securecloud/SESSION_SECRET" --with-decryption
# For now, write .env with production values
if [ ! -f .env ]; then
  echo "Creating .env file..."
  cat > .env << 'ENVEOF'
PORT=3000
NODE_ENV=production
SESSION_SECRET=REPLACE_WITH_SSM_PARAMETER_VALUE
ENVEOF
  echo "⚠️  .env created — replace SESSION_SECRET with your SSM value!"
fi

echo "=== AfterInstall complete ==="
