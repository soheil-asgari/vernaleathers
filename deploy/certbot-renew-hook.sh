#!/usr/bin/env bash
# /etc/letsencrypt/renewal-hooks/deploy/verna-reload.sh
# certbot (webroot) calls this after every successful renewal.
# Apply: install -m 755 /var/www/verna/repo/deploy/certbot-renew-hook.sh /etc/letsencrypt/renewal-hooks/deploy/verna-reload.sh
set -euo pipefail
nginx -t
systemctl reload nginx
