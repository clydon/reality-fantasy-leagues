#!/usr/bin/env bash
# Dev-only: which release each of the server's scripts would put live, and when it refuses (scripts/server/deploy.sh, rollback.sh, talk-back.sh), in a
# container with a made-up /opt/gys: five releases that are only a name and whether they have db/talk-back.js. Nothing is reached: systemctl, curl,
# systemd-run and sudo are stand-ins that say what they were asked. Exit 1 on a failure.
#   bash scripts/dev-test/check-back-scripts.sh          (Docker; the node:24-bookworm image build.sh uses)
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
work="$(mktemp -d)"; trap 'rm -rf "$work"' EXIT
# Each script's own words for the server: what it sends over ssh.
for s in deploy rollback talk-back; do awk "/<<'REMOTE'/{on=1;next} /^REMOTE\$/{on=0} on" "scripts/server/$s.sh" | tr -d '\r' > "$work/$s"; done
cat > "$work/run" <<'IN'
set -u
R=/opt/gys/releases; bin=/stub; mkdir -p "$bin"; export PATH="$bin:$PATH"
for c in systemctl curl systemd-run sudo chown journalctl; do printf '#!/bin/sh\necho "%s $*" >> /asked\n%s\n' "$c" "$([ $c = curl ] && echo 'printf 401')" > "$bin/$c"; chmod +x "$bin/$c"; done
failed=0
# world <live> <name:knows>...  the releases, oldest first; `knows`: 1 has db/talk-back.js
world() { rm -rf /opt/gys /asked; mkdir -p "$R"; : > /asked; live="$1"; shift; t=1; for x in "$@"; do n="${x%:*}"; mkdir -p "$R/$n/db"; [ "${x#*:}" = 1 ] && : > "$R/$n/db/talk-back.js"; touch -d "2026-12-0$t" "$R/$n"; t=$((t+1)); done; ln -sfn "$R/$live" /opt/gys/current; }
is() { want="$1"; what="$2"; got="$(basename "$(readlink -f /opt/gys/current)")"; if [ "$got" = "$want" ]; then echo "PASS  $what"; else echo "FAIL  $what  (live: $got; $(tr '\n' ' ' < /out | cut -c1-300))"; failed=1; fi; }
says() { if grep -q "$1" /out; then echo "PASS  $2"; else echo "FAIL  $2  ($(tr '\n' ' ' < /out | cut -c1-300))"; failed=1; fi; }
run() { bash /w/"$@" > /out 2>&1; code=$?; }
pack() { rm -rf /p; mkdir -p /p/db; [ "$2" = 1 ] && : > /p/db/talk-back.js; tar -czf "/tmp/$1.tgz" -C /p .; }

world t1 old5:0 old6:0 t1:1
run rollback; is t1 "rollback.sh, from Talk's first to one before it: refused"; says talk-back.sh "and it says which script instead"
run talk-back; is old6 "talk-back.sh: the newest from before it"
[ "$(grep -c 'node db/talk-back.js' /asked)" = 2 ] && echo "PASS  its lines put away before the switch and after" || { echo "FAIL  its lines put away before the switch and after"; failed=1; }
run rollback; is old6 "then rollback.sh, whose newest other is the one gone back from: refused, that's up"; says deploy.sh "and it says how to go up"

world t2 old6:0 t1:1 t2:1
run rollback; is t1 "rollback.sh between two that both know the lines: as ever"
world t3 old6:0 t1:1 t2:1 t3:1
run talk-back; is old6 "talk-back.sh, three releases on: past the two that know them"
world t2 t1:1 t2:1
run talk-back; is t2 "with none left from before it: refused, and nothing's put away"
! grep -q talk-back.js /asked && echo "PASS  nothing's put away" || { echo "FAIL  nothing's put away"; failed=1; }
world old6 old5:0 old6:0
run talk-back; is old6 "from a release that's before it: refused"
run rollback; is old5 "where rollback.sh is as ever"

world t1 old6:0 t1:1
pack fix6 0; run deploy fix6; is t1 "deploy.sh, a package from before it over one that knows the lines: refused"
[ ! -e "$R/fix6" ] && ! grep -q migrate /asked && echo "PASS  nothing's unpacked or migrated" || { echo "FAIL  nothing's unpacked or migrated"; failed=1; }
pack t2 1; run deploy t2; is t2 "one that knows them: as ever"
world old6 old5:0 old6:0
pack t1 1; run deploy t1; is t1 "up from one before it: as ever"
world old6 old5:0 old6:0
pack fix6 0; run deploy fix6; is fix6 "and between two from before it"
exit $failed
IN
w="$work"; command -v cygpath >/dev/null && w="$(cygpath -w "$work")"
MSYS_NO_PATHCONV=1 docker run --rm -v "$w:/w:ro" node:24-bookworm bash /w/run && echo "The scripts know which way is back."
