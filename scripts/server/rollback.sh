#!/usr/bin/env bash
# Back to the release before the one live (docs/DEPLOY.md). The server keeps the last three. A rollback doesn't undo a migration:
# a release whose migration changed the database needs its own way back.   bash scripts/server/rollback.sh
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
. scripts/server/target.sh
gys_ssh 'sudo bash -s' <<'REMOTE'
cur="$(readlink -f /opt/gys/current)"
prev="$(ls -1dt /opt/gys/releases/* | grep -vx "$cur" | head -1)"
[ -n "$prev" ] || { echo "no earlier release on the server"; exit 1; }
if [ -f "$cur/db/talk-back.js" ] && [ ! -f "$prev/db/talk-back.js" ]; then echo "$(basename "$prev") would list what was said in watch alongs in Chat: bash scripts/server/talk-back.sh instead"; exit 1; fi
# The newest of the others may be the one talk-back.sh came from: that's up, not back, and 0510 has to run again first.
if [ -f "$prev/db/talk-back.js" ] && [ ! -f "$cur/db/talk-back.js" ]; then echo "$(basename "$prev") is the one that was gone back from: put it up with deploy.sh, which runs its migrations, not by switching"; exit 1; fi
ln -sfn "$prev" /opt/gys/current && systemctl restart gys-app
for i in $(seq 1 60); do c="$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3000/api/me || true)"; [ "$c" = 401 ] && break; sleep 1; done
echo "live: $(basename "$prev") (was $(basename "$cur")), answering $c"
REMOTE
