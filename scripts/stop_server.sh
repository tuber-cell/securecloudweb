#!/bin/bash

echo "=== [ApplicationStop] Stopping app ==="
pm2 stop secure-cloud-app 2>/dev/null || true
echo "✅ App stopped"
