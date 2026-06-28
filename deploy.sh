#!/bin/bash
# ============================================================
# ResQr — AWS EC2 Setup & Deploy Script
# Run this once on a fresh Ubuntu 22.04 EC2 instance:
#   chmod +x deploy.sh && ./deploy.sh
# ============================================================
set -e

echo "🚀 Starting ResQr EC2 deployment..."

# ── 1. Install Node.js 20 ─────────────────────────────────────
echo "📦 Installing Node.js 20..."
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs git

echo "✅ Node $(node -v) | npm $(npm -v)"

# ── 2. Install PM2 globally ───────────────────────────────────
echo "📦 Installing PM2..."
sudo npm install -g pm2

# ── 3. Create persistent data volume directory ────────────────
echo "📁 Creating /data directories..."
sudo mkdir -p /data/sessions /data/bills
sudo chown -R $USER:$USER /data

# ── 4. Install dependencies & build ──────────────────────────
echo "📦 Installing npm dependencies..."
npm ci

echo "🔨 Building Next.js app..."
npm run build

# ── 5. Start with PM2 ────────────────────────────────────────
echo "▶️  Starting app with PM2..."
pm2 delete resqr 2>/dev/null || true
pm2 start npm --name "resqr" -- run start
pm2 save

# Auto-start PM2 on system reboot
pm2 startup | tail -1 | sudo bash

echo ""
echo "============================================================"
echo "✅  ResQr is running!"
echo "    App:    http://$(curl -s ifconfig.me):3000"
echo "    Logs:   pm2 logs resqr"
echo "    Status: pm2 status"
echo "============================================================"
