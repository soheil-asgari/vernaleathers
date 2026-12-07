#!/usr/bin/env bash
#
# verna deploy script — run ON THE SERVER as root or deploy.
# Usage: sudo /var/www/verna/deploy.sh
#
# Flow: git pull --ff-only → npm ci → prisma generate →
#       db backup (pg_dump) → prisma migrate deploy → next build →
#       assemble standalone release → switch "current" symlink →
#       restart service → health check → automatic rollback on failure.
# Backup or migration failure aborts the deploy; the running release is untouched.
# NEVER use `prisma migrate dev`, `db push`, or any reset against production.
set -euo pipefail

BASE=/var/www/verna
REPO=$BASE/repo
RELEASES=$BASE/releases
SHARED=$BASE/shared
APP_USER=deploy
SERVICE=verna
KEEP_RELEASES=3
NODE=/opt/node/bin
export PATH="$NODE:$PATH"
# read-only deploy key lives outside the repo
export GIT_SSH_COMMAND="ssh -F $BASE/.ssh/config"
export NODE_OPTIONS="--max-old-space-size=1536"

fail() { echo "DEPLOY FAILED: $*" >&2; exit 1; }

# NEXT_PUBLIC_* are inlined at build time from the shared .env
set -a; source "$SHARED/.env"; set +a
export NEXT_PUBLIC_ENV="${NEXT_PUBLIC_ENV:-staging}"
export NEXT_PUBLIC_SITE_URL="${NEXT_PUBLIC_SITE_URL:-https://vernaleathers.ir}"
# Refuse to ship a release that would redirect users (login, payment callback)
# to localhost — a common .env editing mistake.
case "$APP_URL$NEXT_PUBLIC_SITE_URL" in
  *localhost*|*127.0.0.1*) fail "APP_URL / NEXT_PUBLIC_SITE_URL point at localhost — fix .env" ;;
esac

echo "==> 1/8 git pull --ff-only"
cd "$REPO"
[ -n "$(git status --porcelain)" ] && fail "repo tree is dirty — resolve manually, no auto-stash"
if ! git pull --ff-only; then
  fail "git pull failed (diverged history, auth, or network) — fix locally and push; nothing was changed"
fi

COMMIT=$(git rev-parse --short HEAD)
STAMP=$(date +%Y%m%d-%H%M%S)
NEW=$RELEASES/$STAMP-$COMMIT
mkdir -p "$NEW"

echo "==> 2/8 npm ci"
# Skip onnxruntime-node's CUDA download (404s on GitHub and fails npm ci);
# the CPU runtime is bundled and works without it. Also set in .npmrc.
export ONNXRUNTIME_NODE_INSTALL_CUDA=skip
# dev deps are required for the build (typescript, tailwind, prisma);
# --include=dev is valid syntax and guards against NODE_ENV=production
# leaking in from the sourced .env (the old --omit=dev=false was invalid
# and only produced an npm warning).
npm ci --include=dev

echo "==> 3/8 prisma generate"
npx prisma generate

echo "==> 4/8 database backup (pg_dump)"
# Aborts the deploy if the backup fails — we never migrate without a backup.
bash "$REPO/deploy/db-backup.sh" || fail "database backup failed — deploy aborted, current release untouched"

echo "==> 5/8 prisma migrate deploy"
# Env comes from $SHARED/.env (sourced above); values are never printed.
npx prisma migrate deploy || fail "prisma migrate deploy failed — deploy aborted, current release untouched"

echo "==> 5.5/8 seed blog posts (idempotent; ensures new content migrations ship with data)"
(cd "$REPO" && npx tsx prisma/seed-blog.ts) || echo "WARNING: blog seed failed — continuing (non-blocking)" >&2

echo "==> 6/8 next build"
npm run build  # "prisma generate && next build"

echo "==> 7/8 assemble release $NEW"
# NOTE: $NEW/server must NOT exist before this copy — `cp -r src dst`
# nests src inside dst when dst already exists, which would put server.js
# at $NEW/server/standalone/server.js and crash the service (MODULE_NOT_FOUND).
cp -r "$REPO/.next/standalone" "$NEW/server"
mkdir -p "$NEW/server/.next"
cp -r "$REPO/.next/static" "$NEW/server/.next/static"
cp -r "$REPO/public" "$NEW/server/public"
# uploads live outside releases; link the shared dir into the served public path
mkdir -p "$SHARED/uploads"
ln -sfn "$SHARED/uploads" "$NEW/server/public/uploads"

# @imgly/background-removal-node is resolved at RUNTIME from
# <standalone>/node_modules (bg-removal forks a child process that loads it
# from an absolute path under process.cwd()). Next's file tracing does not
# copy it into the standalone output (it is only required via a runtime env
# path), so copy it explicitly — together with the FULL closure of its
# runtime dependencies (lodash, ndarray, onnxruntime-node, tar, and their
# own transitive deps). Copying only the package itself fails at runtime
# with MODULE_NOT_FOUND for hoisted peer deps. This must run AFTER the
# standalone copy above. The closure is computed by following package.json
# "dependencies" with node's resolution rules, including nested
# node_modules inside each package.
node "$REPO/scripts/imgly-deps.cjs" "$REPO" > /tmp/verna-imgly-deps.txt
while IFS= read -r rel; do
  p="${rel#node_modules/}"
  mkdir -p "$NEW/server/node_modules/$(dirname "$p")"
  rm -rf "$NEW/server/node_modules/$p"
  cp -r "$REPO/node_modules/$p" "$NEW/server/node_modules/$p"
done < /tmp/verna-imgly-deps.txt
rm -f /tmp/verna-imgly-deps.txt

chown -R "$APP_USER:$APP_USER" "$NEW"

echo "==> 8/8 switch current symlink + restart"
PREV=$(readlink -f "$BASE/current" || true)
ln -sfn "$NEW" "$BASE/current"
sudo -n systemctl restart "$SERVICE" || true  # health check below decides rollback

echo "==> 8/8 health check (rollout)"
HEALTH_URL="http://127.0.0.1:3000/api/health"
OK=0
for i in $(seq 1 30); do
  sleep 2
  CODE=$(curl -s -o /tmp/verna-health.json -w '%{http_code}' "$HEALTH_URL" || true)
  if [ "$CODE" = "200" ] && grep -q '"status":"ok"' /tmp/verna-health.json; then
    OK=1; break
  fi
  echo "  attempt $i: HTTP $CODE"
done

if [ "$OK" = "1" ]; then
  echo "HEALTH OK: $(cat /tmp/verna-health.json)"
  # keep last N releases
  ls -1dt "$RELEASES"/* | tail -n +$((KEEP_RELEASES + 1)) | xargs -r rm -rf
  echo "DEPLOY SUCCESS: $NEW"
else
  if [ -n "$PREV" ] && [ -d "$PREV" ]; then
    echo "HEALTH FAILED — rolling back to $PREV"
    ln -sfn "$PREV" "$BASE/current"
    sudo -n systemctl restart "$SERVICE"
    sleep 5
    curl -s -o /dev/null -w 'rollback health: %{http_code}\n' "$HEALTH_URL"
  else
    echo "HEALTH FAILED and no previous release — leaving current as-is" >&2
  fi
  rm -rf "$NEW"
  exit 1
fi
