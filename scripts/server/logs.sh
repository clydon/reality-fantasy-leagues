#!/usr/bin/env bash
# The server's logs, short (docs/DEPLOY.md): the app's errors grouped, failed (5xx) requests, the slowest requests.
#   bash scripts/server/logs.sh [minutes, 60 by default]
# Everything in full: ssh in and use journalctl -u gys-app (the app) or journalctl -u caddy (one JSON line per request), 30 days.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
. scripts/server/target.sh
gys_ssh 'bash -s' "${1:-60}" <<'REMOTE'
min="$1"
echo "== app errors, last $min min (grouped)"
sudo journalctl -u gys-app --since "-$min min" -o cat | grep -iE 'error|unhandled|exception' \
  | sed -E 's/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/<id>/g; s/"[0-9a-f]{6,}"/"<hex>"/g' | cut -c1-160 | sort | uniq -c | sort -rn | head -10
echo "== failed requests (5xx)"
sudo journalctl -u caddy --since "-$min min" -o cat | jq -R -r 'fromjson? | select(.request.uri and (.status | type == "number") and .status >= 500) | "\(.status) \(.request.method) \(.request.uri | split("?")[0])"' | sort | uniq -c | sort -rn | head -10
echo "== slowest requests"
sudo journalctl -u caddy --since "-$min min" -o cat | jq -R -r 'fromjson? | select(.request.uri and .duration) | "\(.duration * 1000 | floor) ms  \(.status)  \(.request.uri | split("?")[0])"' | sort -rn | head -8
REMOTE
