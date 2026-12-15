# LipiSetu — Hostinger VPS CI/CD Deployment Guide

This project uses GitHub Actions ([`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml)) to automatically test, build, and deploy the Vite production bundle (`dist/`) to your Hostinger VPS over SSH.

## 1. GitHub Repository Secrets

Go to your GitHub repository **Settings → Secrets and variables → Actions → New repository secret** and add these 5 secrets:

| Secret Name | Example Value | Notes |
| --- | --- | --- |
| `HOST` | `123.45.67.89` (or `lipisetu.com`) | Your Hostinger VPS IP address or domain |
| `USERNAME` | `root` (or `deploy`) | SSH user with write access to `APP_PATH` |
| `PORT` | `22` | SSH port (defaults to `22` if omitted) |
| `APP_PATH` | `/var/www/lipisetu` | Absolute path where `dist/` files will be deployed |
| `VPS_SSH_KEY` | `-----BEGIN OPENSSH PRIVATE KEY----- ...` | Full **private** SSH key whose public key is in `~/.ssh/authorized_keys` on the VPS |

## 2. One-Time Hostinger VPS Setup

SSH into your Hostinger VPS and run:

### A. Create the web directory & install Nginx + rsync (Ubuntu/Debian)

```bash
sudo apt update && sudo apt install -y nginx rsync
sudo mkdir -p /var/www/lipisetu
sudo chown -R $USER:$USER /var/www/lipisetu
```

*(If `USERNAME` is `root`, `chown` is not needed.)*

### B. Add the Deploy SSH Key

Generate a dedicated deploy key pair on your local machine (without a passphrase for CI):

```bash
ssh-keygen -t ed25519 -C "github-actions-lipisetu" -f ~/.ssh/lipisetu_hostinger -N ""
```

1. Copy `~/.ssh/lipisetu_hostinger.pub` into `~/.ssh/authorized_keys` on your Hostinger VPS (for `USERNAME`).
2. Copy the entire contents of `~/.ssh/lipisetu_hostinger` (the private key) into the `VPS_SSH_KEY` GitHub secret.

### C. Configure Nginx

Copy [`deploy/nginx-lipisetu.conf`](./nginx-lipisetu.conf) to `/etc/nginx/sites-available/lipisetu`:

```bash
sudo nano /etc/nginx/sites-available/lipisetu
# Paste contents of deploy/nginx-lipisetu.conf and update server_name
sudo ln -s /etc/nginx/sites-available/lipisetu /etc/nginx/sites-enabled/lipisetu
sudo nginx -t && sudo systemctl reload nginx
```

To enable HTTPS with Let's Encrypt:

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com -d www.your-domain.com
```

## 3. How CI/CD Runs

- **Pull Requests (`main` / `master`)**: Runs `npm ci`, `npm test`, and `npm run build` to verify nothing is broken. Does **not** deploy.
- **Push to `main` / `master` (or manual "Run workflow" trigger)**: Runs tests and build, then syncs `dist/` to `APP_PATH` on your Hostinger VPS via SSH (`rsync`, with an automatic `tar`-over-SSH fallback if `rsync` is missing).
