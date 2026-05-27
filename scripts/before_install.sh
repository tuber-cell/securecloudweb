#!/bin/bash
set -e

echo "=== [BeforeInstall] Setting up EC2 instance ==="

# Install Node.js 18 if not present
if ! command -v node &> /dev/null; then
  echo "Installing Node.js 18..."
  curl -fsSL https://rpm.nodesource.com/setup_18.x | bash -
  yum install -y nodejs
fi

# Install PM2 globally (process manager — keeps app alive after SSH disconnects)
if ! command -v pm2 &> /dev/null; then
  echo "Installing PM2..."
  npm install -g pm2
fi

# Install Fail2ban (SSH brute-force protection) — Step 3 security hardening
if ! command -v fail2ban-client &> /dev/null; then
  echo "Installing Fail2ban..."
  amazon-linux-extras install -y epel 2>/dev/null || true
  yum install -y fail2ban
  systemctl enable fail2ban
  systemctl start fail2ban
  echo "✅ Fail2ban installed and started"
fi

echo "=== BeforeInstall complete ==="
