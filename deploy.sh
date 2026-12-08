#!/usr/bin/env bash
# One-command deploy for the Healway server.
# Usage (on the server):  sudo bash /var/www/healway/deploy.sh   [branch]
# Pulls the latest code from GitHub, installs deps, rebuilds the frontend,
# restarts the API and checks that it answers. Secrets (.env files) are never touched.
set -euo pipefail

APP_DIR="${APP_DIR:-/var/www/healway}"
BRANCH="${1:-main}"
PM2_NAME="${PM2_NAME:-healway-api}"
API_PORT="${API_PORT:-5000}"

log() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31mDEPLOY FAILED: %s\033[0m\n' "$*" >&2; exit 1; }

cd "$APP_DIR" || die "$APP_DIR not found"

log "Checking .env files exist"
[ -f backend/.env ]  || die "backend/.env missing (create it from backend/env.example)"
[ -f frontend/.env ] || die "frontend/.env missing (needs VITE_API_BASE_URL etc.)"

log "Fetching origin/$BRANCH"
git fetch origin "$BRANCH"
# The server never has hand-made code changes, so match GitHub exactly (ignored .env files stay).
# Also handles force-pushed history, which a plain `git pull` would refuse.
git checkout -q "$BRANCH" 2>/dev/null || git checkout -q -B "$BRANCH" "origin/$BRANCH"
git reset --hard "origin/$BRANCH"
echo "Now at: $(git log --oneline -1)"

# Safety guard: an earlier malicious commit hooked `node init` into npm scripts.
if grep -qE '"[^"]+":\s*"[^"]*node init' backend/package.json frontend/package.json; then
  die "package.json runs 'node init' - refusing to deploy (known malicious hook)"
fi

log "Backend: installing dependencies"
(cd backend && { [ -f package-lock.json ] && npm ci --omit=dev || npm install --omit=dev; })

log "Frontend: installing dependencies and building"
(cd frontend && { [ -f package-lock.json ] && npm ci || npm install; } && npm run build)

log "Restarting API ($PM2_NAME)"
if pm2 describe "$PM2_NAME" >/dev/null 2>&1; then
  pm2 restart "$PM2_NAME" --update-env
else
  (cd backend && pm2 start server.js --name "$PM2_NAME")
fi
pm2 save >/dev/null

log "Reloading nginx"
nginx -t && systemctl reload nginx

log "Health check"
for _ in $(seq 1 20); do
  code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$API_PORT/" || true)
  [ "$code" = "200" ] && break
  sleep 2
done
[ "${code:-}" = "200" ] || { pm2 logs "$PM2_NAME" --lines 30 --nostream || true; die "API did not return 200 (got ${code:-none})"; }

printf '\n\033[1;32mDeploy OK: %s\033[0m\n' "$(git log --oneline -1)"
pm2 list | grep "$PM2_NAME" || true
