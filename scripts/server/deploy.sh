#!/usr/bin/env bash
# Puts a release (build.sh's .tgz) live on an Oracle server: unpacks it beside the others, runs the database migrations with the
# server's own settings (as Vercel's build did before), points /opt/gys/current at it, restarts the app and checks it answers.
# If the check fails it goes back to the release before. Keeps the last three.
#
# A page left open across a release asks for parts of the app by the names they had (src/new/later.tsx): the release before's own pages' files
# (.next/static, each named by what's in it) go into this one's folder where the name isn't there yet, before it starts, since Next lists that
# folder once, as it starts. One release back, no more: static-own.txt says which of a release's files are its own.
#
#   bash scripts/server/deploy.sh <release.tgz> <ssh target, e.g. ubuntu@141.148.59.22> [ssh key]
set -euo pipefail
release="${1:?a release .tgz}"; target="${2:?ubuntu@<ip>}"; key="${3:-$HOME/.ssh/oracle-gys-app}"
name="$(basename "$release" .tgz)"
scp -q -i "$key" "$release" "$target:/tmp/$name.tgz"
ssh -i "$key" "$target" "sudo bash -s" "$name" "${AHEAD:-on}" <<'REMOTE'
set -euo pipefail
name="$1"; ahead="$2"; dir="/opt/gys/releases/$name"
before="$(readlink -f /opt/gys/current 2>/dev/null || true)"
rm -rf "$dir" && mkdir -p "$dir" && tar -xzf "/tmp/$name.tgz" -C "$dir" && rm -f "/tmp/$name.tgz"
(cd "$dir/.next/static" && find . -type f | sort) > "$dir/static-own.txt"
if [ -n "$before" ] && [ "$before" != "$dir" ] && [ -d "$before/.next/static" ]; then
  own="$before/static-own.txt"
  # (A release from before this was written has only its own.)
  [ -f "$own" ] || { own="$(mktemp)"; (cd "$before/.next/static" && find . -type f) > "$own"; }
  (cd "$before/.next/static" && tar -cf - -T "$own") | tar -xf - -C "$dir/.next/static" --skip-old-files
fi
chown -R gys:gys "$dir"
# A package from before Talk's first part would list what was said in watch alongs in Chat, to anybody who's seen the episode: talk-back.sh is the
# way to one, and only to one the server still has.
if [ -f "$before/db/talk-back.js" ] && [ ! -f "$dir/db/talk-back.js" ]; then
  rm -rf "$dir"
  echo "$name is from before Talk's first part and $(basename "$before") isn't: nothing's changed. Build it again from a branch that has db/talk-back.js, or go back with scripts/server/talk-back.sh" >&2
  exit 1
fi
# Migrations first, with the app's own settings, as the app's user; those that wait for the switch (*.after.sql) once it's live, below.
migrate() {
  systemd-run --quiet --wait --pipe --collect -p User=gys -p EnvironmentFile=/etc/gys/app.env -p WorkingDirectory="$dir" \
    /usr/bin/node db/migrate.js "$@" </dev/null
}
migrate --before
# Its cards made before it's live (src/lib/server/ahead.ts, BACKLOG 890), so nobody's first look after the release waits for them: the new release started
# beside the live one, on a port of its own nobody is sent to, for two minutes at most. It reads the database and can't write to it but for two
# tables of its own; it hasn't the keys that send anything; and it has what the live one leaves of the machine, the first to go if there isn't enough.
# It didn't work, or there's no room: the release goes on as it did before this, and says so. AHEAD=off leaves it out.
room="$(awk '/^MemAvailable/ {print int($2/1024)}' /proc/meminfo)"
if [ "$ahead" = off ]; then echo "ahead: left out"
elif [ "$room" -lt 250 ]; then echo "ahead: no room for it ($room MB free): the first looks make their own cards"
else
  t0="$(date +%s)"
  if systemd-run --quiet --wait --pipe --collect --unit=gys-ahead -p User=gys -p EnvironmentFile=/etc/gys/app.env -p WorkingDirectory="$dir" \
    -p Nice=19 -p CPUWeight=5 -p IOWeight=5 -p MemoryHigh=380M -p OOMScoreAdjust=1000 -p RuntimeMaxSec=120 -p TimeoutStopSec=5 \
    /usr/bin/env -u VAPID_PRIVATE_KEY -u RESEND_API_KEY -u LLM_BROWSER_API_KEY -u LLM_BROWSER_API_URL -u CRON_SECRET -u PREVIEW_SECRET -u PREVIEW_SERVICE_URL \
    NODE_ENV=production PORT=3001 HOSTNAME=127.0.0.1 CARDS_AHEAD=on WHAT_IFS=off /usr/bin/node server.js </dev/null 2>&1 | grep -E "^\[cards\] ahead"; then
    echo "ahead: its cards made before it's live, in $(( $(date +%s) - t0 )) s"
  else echo "ahead: not all of it ($(( $(date +%s) - t0 )) s): what's left is made by the first looks"; fi
fi
ln -sfn "$dir" /opt/gys/current
systemctl restart gys-app
# Up when /api/me answers (401 signed out): up to a minute on the small machine.
ok=""
for i in $(seq 1 60); do
  code="$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3000/api/me || true)"
  if [ "$code" = 401 ] || [ "$code" = 200 ]; then ok=1; break; fi
  sleep 1
done
if [ -z "$ok" ]; then
  echo "the new release didn't answer; back to $(basename "${before:-none}")" >&2
  journalctl -u gys-app -n 30 --no-pager >&2 || true
  if [ -n "$before" ]; then ln -sfn "$before" /opt/gys/current && systemctl restart gys-app; fi
  exit 1
fi
migrate || echo "[migrate] FAILED after the switch: $name is live without its *.after.sql; in $dir, run db/migrate.js again" >&2
ls -1dt /opt/gys/releases/* | tail -n +4 | xargs -r rm -rf
echo "live: $name (answered after ${i}s)"
REMOTE
