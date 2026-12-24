#!/usr/bin/env bash
# Back from a release that keeps what's said in watch alongs in Chat's table (migration 0510, Talk's first part) to one from before it: use this
# in place of rollback.sh, or that release lists every watch along line in Chat, to anybody who's seen the episode. It puts those lines where the
# older code looks for them, switches to the newest release from before it, and does it once more for anything said between. Going up again needs nothing: deploy.sh undoes it.
#   bash scripts/server/talk-back.sh
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
. scripts/server/target.sh
gys_ssh 'sudo bash -s' <<'REMOTE'
set -euo pipefail
cur="$(readlink -f /opt/gys/current)"
[ -f "$cur/db/talk-back.js" ] || { echo "$(basename "$cur") has no db/talk-back.js: it's from before Talk's first part, so rollback.sh is enough"; exit 1; }
# The newest that's from before it, however many since know these lines.
prev=""
for r in $(ls -1dt /opt/gys/releases/*); do [ -f "$r/db/talk-back.js" ] || { prev="$r"; break; }; done
[ -n "$prev" ] || { echo "the server keeps no release from before Talk's first part any more, so there's nothing to go back to"; exit 1; }
back() {
  systemd-run --quiet --wait --pipe --collect -p User=gys -p EnvironmentFile=/etc/gys/app.env -p WorkingDirectory="$cur" /usr/bin/node db/talk-back.js </dev/null
}
back
ln -sfn "$prev" /opt/gys/current && systemctl restart gys-app
for i in $(seq 1 60); do c="$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3000/api/me || true)"; [ "$c" = 401 ] && break; sleep 1; done
back
echo "live: $(basename "$prev") (was $(basename "$cur")), answering $c"
REMOTE
