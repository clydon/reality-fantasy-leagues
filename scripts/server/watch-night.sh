#!/usr/bin/env bash
# A watch along's night, read from production's logs (docs/DEPLOY.md; docs/PLAN-watch-along-talk.md): how often each of its reads goes, how slow
# and how big, how many people that is, Reddit's reads, what the app said about them, errors, memory. It reads and writes nothing there. Routes
# only: ids are taken out, and no name, address or word anyone wrote is printed.
#   bash scripts/server/watch-night.sh [minutes, 15 by default]
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
. scripts/server/target.sh
gys_ssh 'bash -s' "${1:-15}" <<'REMOTE'
min="$1"
pid=$(systemctl show -p MainPID --value gys-app)
strip() { sed -E 's/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/:id/g'; }
echo "$(TZ=America/New_York date '+%-I:%M %p ET'), last $min min · $(basename "$(readlink -f /opt/gys/current)") up since $(systemctl show -p ActiveEnterTimestamp --value gys-app | cut -d' ' -f3) UTC · app $(ps -o rss= -p "$pid" | awk '{print int($1/1024)}') MB, $(free -m | awk '/Mem:/ {print $7}') MB free, swap $(free -m | awk '/Swap:/ {print $3}') MB, load $(cut -d' ' -f1-3 /proc/loadavg)"
want='/api/(reddit|night|gifs)|/api/sports/(live|league/chat|midgame|places|calls|watching|matchup)|/api/seasons/[^/]*/(watch|chat|bingo)'
# method, route, status, ms, bytes, who (counted, never printed), whether the room's poll says a game is open
reqs=$(sudo journalctl -u caddy --since "-$min min" -o cat | jq -R -r 'fromjson? | select(.request.uri and (.status | type == "number")) | [.request.method, (.request.uri | split("?")[0]), .status, (.duration * 1000 | floor), (.size // 0), (.request.client_ip // .request.remote_ip // "?"), (if (.request.uri | test("[?&]on=")) then "on" else "" end)] | @tsv')
all() { [ -z "$reqs" ] || printf '%s\n' "$reqs"; }
echo "== the watch along's requests: a minute · middle ms · slow (1 in 20) ms · KB each · from how many"
all | awk -F'\t' -v want="$want" '$2 ~ want' | strip \
  | sed -E 's#(/night/:id|/watch)/[0-9]+#\1/:n#; s#(/api/sports/live/[a-z]+/).*/(football|basketball|hockey|baseball)/([a-z.0-9-]+)/([a-z]+)[^\t]*#\1\2/\3/\4#' \
  | sort -t$'\t' -k1,1 -k2,2 -k4,4n | awk -F'\t' -v min="$min" '
    function out() { if (n) printf "%7.2f  %5d  %6d  %6.1f  %3d  %s%s\n", n / min, d[int((n + 1) / 2)], d[int(n * 0.95 + 0.999)], kb / n / 1024, who, key, bad ? "  (" bad " refused or failed)" : "" }
    { k = $1 " " $2; if (k != key) { out(); key = k; n = 0; kb = 0; who = 0; bad = 0; delete d; delete seen }
      d[++n] = $4; kb += $5; if ($3 >= 400) bad++; if (!($6 in seen)) { seen[$6] = 1; who++ } }
    END { out() }' | sort -rn | head -24
echo "== with a game's watch along open (the room's poll says so): $(all | awk -F'\t' '$7 == "on" && !($6 in s) { s[$6] = 1; n++ } END { print n + 0 }') people"
echo "== all requests: $(all | wc -l), failed (5xx) $(all | awk -F'\t' '$3 >= 500' | wc -l)"
all | awk -F'\t' '$3 >= 500 || $3 == 429 { print $3, $1, $2 }' | strip | sort | uniq -c | sort -rn | head -8
echo "== the app on Reddit, ESPN and time ([timing]: only what was slow)"
sudo journalctl -u gys-app --since "-$min min" -o cat | grep -iE '\[(reddit|espn|timing|live)' | strip | sed -E 's/=[0-9]+/=#/g; s/[0-9]{4,}/#/g' | cut -c1-120 | sort | uniq -c | sort -rn | head -10
sudo journalctl -u gys-app --since "-$min min" -o cat | grep -F '[timing]' | strip | awk '{ t = $0; sub(/.*total=/, "", t); print t + 0 "\t" $0 }' | sort -rn | cut -f2 | cut -c1-230 | head -3
echo "== errors"
sudo journalctl -u gys-app --since "-$min min" -o cat | grep -iE 'error|unhandled|exception' | strip | cut -c1-170 | sort | uniq -c | sort -rn | head -8
REMOTE
