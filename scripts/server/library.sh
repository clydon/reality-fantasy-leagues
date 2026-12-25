#!/usr/bin/env bash
# Puts seasons into the live site's show library (docs/PLAN-show-library.md, docs/IMPORT-A-SHOW.md). Copies the files up and posts them there, on
# the server, to the app's own POST /api/library/import: the key is in the server's settings alone, made there the first time, and never on this
# machine or a screen. Without --go it only says what each file would do. It asks before it writes: with --go it's the live site.
#
#   bash scripts/server/library.sh the-great-british-bake-off-17 [more names]         a try: what it adds, what differs, or why not
#   bash scripts/server/library.sh --go the-great-british-bake-off-17 [more names]    the same, kept
#   bash scripts/server/library.sh --back <import id>                                  one import taken back, while nobody's used it
#   bash scripts/server/library.sh --finale [--go] survivor-20 [more names]            what a finished season's last votes were worth, on one that's
#                                                                                      there and nobody plays (scripts/finale-credits.js makes it)
#
# A name is a folder in ~/.gys/library (scripts/library.js makes and checks them). What goes in is kept on the server too (/opt/gys/library),
# so there are always two copies. One file at a time, each in a transaction of its own: a file refused stops nothing before it.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
. scripts/server/target.sh
from="${LIBRARY_DIR:-$HOME/.gys/library}"
go=""; back=""; what="season"; names=()
while [ $# -gt 0 ]; do
  case "$1" in
    --go) go=1 ;;
    --finale) what="finale" ;;
    --back) back="${2:?an import id}"; shift ;;
    *) [[ "$1" =~ ^[a-z0-9-]+$ ]] || { echo "not a name: $1" >&2; exit 1; }; names+=("$1") ;;
  esac
  shift
done
[[ -z "$back" || "$back" =~ ^[0-9a-f-]{36}$ ]] || { echo "not an import id" >&2; exit 1; }
[ -n "$back" ] || [ ${#names[@]} -gt 0 ] || { sed -n '2,15p' "$0" | cut -c3-; exit 1; }
for n in "${names[@]}"; do [ -f "$from/$n/$what.json" ] || { echo "no $what.json for $n in $from" >&2; exit 1; }; done

up="/tmp/gys-library-$$"
gys_ssh "mkdir -m 700 $up"
trap 'gys_ssh "sudo rm -rf $up" || true' EXIT
scp -q -i "$GYS_KEY" scripts/server/library-post.js "$GYS_SERVER:$up/post.js"
for n in "${names[@]}"; do scp -q -i "$GYS_KEY" "$from/$n/$what.json" "$GYS_SERVER:$up/$n$([ $what = finale ] && echo .finale || true).json"; done

gys_ssh "sudo bash -s" "$up" "${go:-0}" "${back:-none}" <<'REMOTE'
set -euo pipefail
up="$1"; go="$2"; back="$3"
# The key: made here, once, straight into the app's settings.
if ! grep -q '^LIBRARY_KEY=.' /etc/gys/app.env; then
  printf 'LIBRARY_KEY=%s\n' "$(openssl rand -hex 32)" >> /etc/gys/app.env
  systemctl restart gys-app
  for i in $(seq 1 60); do [ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3000/api/me || true)" = 401 ] && break; sleep 1; done
  echo "The library's key is made (on the server alone)"
fi
install -d -o gys -g gys -m 700 /opt/gys/library
chown -R gys:gys "$up"
systemd-run --quiet --wait --pipe --collect -p User=gys -p EnvironmentFile=/etc/gys/app.env /usr/bin/node "$up/post.js" "$up" "$go" "$back"
REMOTE
