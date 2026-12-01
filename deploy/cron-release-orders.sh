#!/usr/bin/env bash
# Called by cron every 5 minutes. Reads CRON_SECRET from the shared .env and
# hits the release-orders endpoint. Appends one line per run to the cron log.
# Apply: crontab /var/www/verna/repo/deploy/crontab
set -euo pipefail

ENV_FILE=/var/www/verna/shared/.env
LOG=/var/log/verna-cron.log

# shellcheck disable=SC1090
set -a; source "$ENV_FILE"; set +a

code=$(curl -s -o /dev/null -m 60 -w '%{http_code}' \
  -H "Authorization: Bearer ${CRON_SECRET}" \
  https://vernaleathers.ir/api/cron/release-orders) || code=000

# Only log non-200 responses so the log stays quiet in normal operation.
if [ "$code" != "200" ]; then
  echo "$(date -Is) release-orders http=$code" >> "$LOG"
fi
