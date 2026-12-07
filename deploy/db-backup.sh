#!/usr/bin/env bash
#
# pg_dump backup of the production database.
# Reads DATABASE_URL from /var/www/verna/shared/.env — never echoes it.
# Archives land in /var/www/verna/shared/backups; keeps the last 7.
# Also usable standalone (cron) and from deploy.sh before `prisma migrate deploy`.
set -euo pipefail

SHARED=/var/www/verna/shared
BACKUPS=$SHARED/backups
LOG=$BACKUPS/backup.log
KEEP=7

[ -f "$SHARED/.env" ] || { echo "db-backup FAILED: $SHARED/.env not found" >&2; exit 1; }
command -v pg_dump >/dev/null || { echo "db-backup FAILED: pg_dump not installed (apt install postgresql-client)" >&2; exit 1; }

# Load env without printing values.
set -a; source "$SHARED/.env"; set +a
[ -n "${DATABASE_URL:-}" ] || { echo "db-backup FAILED: DATABASE_URL is empty" >&2; exit 1; }

mkdir -p "$BACKUPS"
# When the nightly root cron creates the backups dir, hand it to the deploy
# user so the script stays runnable from both contexts.
if [ "$(id -u)" -eq 0 ]; then
  chown -R deploy:deploy "$BACKUPS"
fi
STAMP=$(date +%Y%m%d-%H%M%S)
OUT=$BACKUPS/db-$STAMP.sql.gz

# pg_dump errors go to stderr; DATABASE_URL is never expanded into the output.
pg_dump --no-owner --no-privileges --clean --if-exists -d "$DATABASE_URL" | gzip > "$OUT.tmp.gz"
mv "$OUT.tmp.gz" "$OUT"

# keep the newest $KEEP archives
ls -1t "$BACKUPS"/db-*.sql.gz | tail -n +$((KEEP + 1)) | xargs -r rm -f

echo "$(date -Is) db backup ok: $(basename "$OUT") $(du -h "$OUT" | cut -f1)" >> "$LOG"
