#!/usr/bin/env bash
# Puts scripts/server/Caddyfile live on the server: only when it's changed, by hand, since a release doesn't touch it (docs/DEPLOY.md). Shows what
# changes, has Caddy check it, reloads (no request is dropped), and puts the old one back if the site doesn't answer.
#
#   bash scripts/server/caddy.sh          what would change, and whether Caddy takes it; nothing's put live
#   bash scripts/server/caddy.sh --go     puts it live
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
. scripts/server/target.sh
scp -q -i "$GYS_KEY" scripts/server/Caddyfile "$GYS_SERVER:/tmp/Caddyfile.new"
gys_ssh 'sudo bash -s --' "${1:-}" <<'REMOTE'
set -euo pipefail
new=/tmp/Caddyfile.new; live=/etc/caddy/Caddyfile
sed -i 's/\r$//' "$new"
diff -u "$live" "$new" || true
caddy validate --config "$new" --adapter caddyfile >/tmp/caddy.check 2>&1 || { tail -5 /tmp/caddy.check; echo "Caddy won't take it: nothing changed"; exit 1; }
[ "${1:-}" = --go ] || { echo "Caddy takes it. Nothing's live yet: --go puts it there"; exit 0; }
cp "$live" "$live.before"
install -m 644 "$new" "$live"
systemctl reload caddy
sleep 2
code="$(curl -s -o /dev/null -w '%{http_code}' --resolve www.gameyourshow.com:443:127.0.0.1 https://www.gameyourshow.com/welcome || true)"
if [ "$code" != 200 ]; then
  install -m 644 "$live.before" "$live" && systemctl reload caddy
  echo "/welcome answered $code: the old one's back"; exit 1
fi
echo "live: /welcome $code"
REMOTE
