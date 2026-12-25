#!/usr/bin/env bash
# The server's health on one screen (docs/DEPLOY.md): the app, the release live, memory, disk, the last hour's requests and errors,
# the certificate, GitHub's hourly job (reminders, waivers, sports results), and the Arm machine's retry on this PC.   bash scripts/server/status.sh
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
. scripts/server/target.sh
gys_ssh 'bash -s' <<'REMOTE'
pid=$(systemctl show -p MainPID --value gys-app)
echo "app: $(systemctl is-active gys-app) since $(systemctl show -p ActiveEnterTimestamp --value gys-app | cut -d' ' -f2-3), release $(basename "$(readlink -f /opt/gys/current)"), $(ps -o rss= -p "$pid" 2>/dev/null | awk '{print int($1/1024)" MB"}')"
echo "machine: $(free -m | awk '/Mem:/ {print $7" MB free"}'), swap $(free -m | awk '/Swap:/ {print $3" MB used"}'), disk $(df -h / | awk 'NR==2 {print $5" used"}'), load $(cut -d' ' -f1-3 /proc/loadavg)"
echo "requests, last hour: $(sudo journalctl -u caddy --since -1h -o cat | jq -R -r 'fromjson? | select(.request and (.status | type == "number")) | .status' | sort | uniq -c | sort -rn | awk '{printf "%s x%s  ", $2, $1}')"
espn=$(sudo journalctl -u gys-app --since "$(systemctl show -p ActiveEnterTimestamp --value gys-app | cut -d' ' -f2-3)" -o cat | grep -F '[espn] ' | tail -1 | sed 's/.*\[espn\] //')
echo "ESPN: ${espn:-site.api.espn.com, not refused since the app started}"
echo "app errors, last hour: $(sudo journalctl -u gys-app --since -1h -o cat | grep -ciE 'error|unhandled|exception')"
REMOTE
host="${GYS_SITE#https://}"
echo "certificate: until $(echo | openssl s_client -connect "$host:443" -servername "$host" 2>/dev/null | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)"
# A run that failed in no time is a file GitHub can't read, and then none of it runs by the hour till it can (December 24, 2026: three hours of it, unseen).
command -v gh >/dev/null && gh run list --workflow reminders-waivers.yml --limit 12 --json conclusion,createdAt --jq '
  ([.[] | select(.conclusion == "success")][0].createdAt) as $ok | (if $ok then ((now - ($ok | fromdateiso8601)) / 60 | floor) else null end) as $min
  | "hourly job: " + (if $min then "last went right \($min) min ago" else "none of its last 12 runs went right" end) + (if ($min // 999) > 130 then "  <-- LATE" else "" end) + (if .[0].conclusion == "failure" then "  <-- the last one FAILED: gh run list --workflow reminders-waivers.yml" else "" end)' 2>/dev/null
if [ -f "$HOME/.oci/a1-retry.done" ]; then echo "Arm machine: created ($HOME/.oci/a1-retry.done)";
elif [ -f "$HOME/.oci/a1-retry.log" ]; then echo "Arm machine: still asking ($(tail -1 "$HOME/.oci/a1-retry.log" | cut -c1-90))"; fi
