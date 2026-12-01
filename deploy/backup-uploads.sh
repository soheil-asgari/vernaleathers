#!/usr/bin/env bash
# Weekly archive of the uploads directory; keeps the last 4 archives.
# Called from cron (Sunday 03:00). Files land next to the uploads dir.
set -euo pipefail

SHARED=/var/www/verna/shared
LOG=/var/log/verna-backup.log
cd "$SHARED"

tar czf "uploads-$(date +%Y%m%d).tar.gz" uploads
# keep the newest 4, delete the rest
ls -1t uploads-*.tar.gz | tail -n +5 | xargs -r rm -f

echo "$(date -Is) backup ok: $(ls -1t uploads-*.tar.gz | head -1) $(du -h "$(ls -1t uploads-*.tar.gz | head -1)" | cut -f1)" >> "$LOG"
