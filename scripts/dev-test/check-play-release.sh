#!/usr/bin/env bash
# Dev-only: the release scripts and Caddy's file with gameyourshow.com/play in them, on a stand-in machine (a container; the real server is never
# touched): a release without the page, then one with it, then rolled back. deploy.sh and rollback.sh run as they are, over an ssh, a sudo and a
# systemctl of the container's own. Needs Docker and the page built (node scripts/play/build.js).
#   bash scripts/dev-test/check-play-release.sh
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
[ -f .play/index.html ] || { echo "nothing built: node scripts/play/build.js"; exit 1; }
root="$PWD"; command -v cygpath >/dev/null && root="$(cygpath -w "$root")"
id="$(docker create caddy:2)"; mkdir -p .play-check && docker cp -q "$id:/usr/bin/caddy" .play-check/caddy; docker rm "$id" >/dev/null
trap 'rm -rf .play-check' EXIT
MSYS_NO_PATHCONV=1 docker run --rm -v "$root:/repo:ro" node:24-bookworm bash -ec '
cp /repo/.play-check/caddy /usr/bin/caddy && chmod +x /usr/bin/caddy
useradd --system gys; useradd --system caddy
install -d -o gys -g gys /opt/gys /opt/gys/releases; mkdir -p /etc/gys /etc/caddy /src /k; touch /etc/gys/app.env /k/key
# The app, as far as the scripts look at it, with a note of whatever reaches it.
app() { cat > "$1/server.js" <<JS
const log = require("fs").createWriteStream("/tmp/app.log", { flags: "a" });
require("http").createServer((q, r) => { log.write(q.url + "\n"); r.statusCode = q.url === "/api/me" ? 401 : q.url === "/welcome" ? 200 : 404; r.end("the app, $2"); }).listen(3000);
JS
mkdir -p "$1/db" "$1/.next/static"; echo "console.log(\"[migrate] up to date\")" > "$1/db/migrate.js"; echo "$2" > "$1/.next/static/$2.js"; }
mkdir -p /src/one /src/two; app /src/one one; app /src/two two; cp -r /repo/.play /src/two/play
tar -czf /tmp/gys-one-x64.tgz -C /src/one .; tar -czf /tmp/gys-two-x64.tgz -C /src/two .
# Its ssh, sudo and systemd.
cat > /usr/local/bin/ssh <<"S"
#!/usr/bin/env bash
while [ $# -gt 0 ]; do case "$1" in -i|-o) shift 2;; *) break;; esac; done
shift; exec bash -c "$*"
S
printf "#!/bin/bash\nwhile [[ \$1 == -* ]]; do [[ \$1 == -i ]] && shift; shift; done\nf=\"\$1\"; t=\"\${2#*:}\"; [ \"\$f\" = \"\$t\" ] || cp \"\$f\" \"\$t\"\n" > /usr/local/bin/scp
printf "#!/bin/bash\nexec \"\$@\"\n" > /usr/local/bin/sudo
printf "#!/bin/bash\necho \"[migrate] up to date\"\n" > /usr/local/bin/systemd-run
cat > /usr/local/bin/systemctl <<"S"
#!/bin/bash
[ "$1 $2" = "restart gys-app" ] || exit 0
[ -f /tmp/app.pid ] && kill "$(cat /tmp/app.pid)" 2>/dev/null; sleep .3
cd /opt/gys/current; setsid node server.js </dev/null >/dev/null 2>&1 & echo $! > /tmp/app.pid
S
chmod +x /usr/local/bin/*
# Caddy as another user, as it is there; its names on plain http here, since nobody can give this machine a certificate.
sed "s/\r$//; s/^www.gameyourshow.com {/http:\/\/www.gameyourshow.com {/; s/^gameyourshow.com {/http:\/\/gameyourshow.com {/" /repo/scripts/server/Caddyfile > /etc/caddy/Caddyfile
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile 2>&1 | tail -1
caddy start --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1
get() { curl -s -o /tmp/body -D /tmp/head -w "%{http_code}" --resolve www.gameyourshow.com:80:127.0.0.1 --resolve gameyourshow.com:80:127.0.0.1 "http://www.gameyourshow.com$1"; }
bad=0; is() { if [ "$2" = "$3" ]; then echo "  right  $1"; else echo "  WRONG  $1: $2, not $3"; bad=1; fi; }
head1() { grep -i "^$1:" /tmp/head | tail -1 | cut -d" " -f2- | tr -d "\r"; }
mkdir -p /work && cp -r /repo/scripts/server /work/ && sed -i "s/\r$//" /work/server/*.sh && mkdir -p /work/scripts && mv /work/server /work/scripts/server && cd /work && git init -q .
export GYS_SERVER=ubuntu@stand-in GYS_KEY=/k/key
cp /tmp/gys-one-x64.tgz /tmp/one.src.tgz; cp /tmp/gys-two-x64.tgz /tmp/two.src.tgz; mkdir -p /out; mv /tmp/gys-*-x64.tgz /out/
echo "a release without the page:"; bash scripts/server/deploy.sh /out/gys-one-x64.tgz ubuntu@stand-in /k/key | tail -1
is "/play is the app'"'"'s 404" "$(get /play) $(cat /tmp/body)" "404 the app, one"
is "/welcome is the app'"'"'s" "$(get /welcome)" 200
sleep 1; echo "one with it:"; bash scripts/server/deploy.sh /out/gys-two-x64.tgz ubuntu@stand-in /k/key | tail -1
: > /tmp/app.log
is "/play" "$(get /play)" 200; is "it is the page" "$(grep -c "id=\"play\"" /tmp/body)" 1; is "asked for each time" "$(head1 cache-control)" no-cache; is "never in a frame" "$(head1 x-frame-options)" DENY
is "/play/ is /play" "$(get /play/) $(head1 location)" "308 /play"
js="$(grep -o "/play/_/play-[A-Za-z0-9]*\.js" /repo/.play/index.html | head -1)"
is "its code" "$(get "$js") $(head1 cache-control)" "200 public, max-age=31536000, immutable"
is "an animal" "$(get /play/a/owl.svg) $(head1 content-type)" "200 image/svg+xml"
is "a file that is not there" "$(get /play/nothing.js)" 404
is "nothing of it reached the app" "$(wc -l < /tmp/app.log)" 0
# The rooms, shut: their page is in the release, and nothing hands it out as anything.
hid() { grep -qi "^x-robots-tag:.*noindex" /tmp/head && echo hidden || echo found; }
is "shut, /play is without them" "$(get /play) $(grep -c "data-rooms" /tmp/body)" "200 0"
is "and four letters are the app'"'"'s" "$(get /KQRM) $(cat /tmp/body)" "404 the app, two"
touch /opt/gys/rooms-on
is "open, /play has them" "$(get /play) $(grep -c "data-rooms" /tmp/body)" "200 1"; is "asked for each time" "$(head1 cache-control)" no-cache
is "and it can be found" "$(hid) $(grep -c "name=\"robots\"" /tmp/body) $(grep -c "rel=\"canonical\" href=\"https://www.gameyourshow.com/play\"" /tmp/body)" "found 0 1"
is "four letters are the same page" "$(get /KQRM) $(grep -c "data-rooms" /tmp/body)" "200 1"
is "and never can be, by its answer and in the page" "$(hid) $(grep -c "name=\"robots\" content=\"noindex" /tmp/body)" "hidden 1"
for x in rooms party index; do is "nor /play/$x.html" "$(get /play/$x.html) $(hid)" "200 hidden"; done
mv /opt/gys/current/play/party.html /tmp/; is "a release from before party.html" "$(get /play) $(grep -c "name=\"robots\" content=\"noindex" /tmp/body)" "200 1"; mv /tmp/party.html /opt/gys/current/play/
is "in small letters too" "$(get /kqrm) $(grep -c "data-rooms" /tmp/body)" "200 1"
is "its rule says what it may reach" "$(head1 content-security-policy | grep -c "script-src https://www.gameyourshow.com/play/_/; .*img-src https://www.gameyourshow.com/play/a/ .*connect-src https://site.api.espn.com https://site.web.api.espn.com https://room.gameyourshow.com wss://room.gameyourshow.com https://www.gameyourshow.com/api/party/;")" 1
is "and it keeps to itself" "$(head1 cross-origin-opener-policy) $(head1 x-frame-options)" "same-origin DENY"
is "its files still come" "$(get "$js")" 200
for x in /help /tour /play/KQRM /KQRMX /KQR /KQRM/x /KQEM; do is "$x isn'"'"'t a room" "$(get $x) $(grep -c "data-rooms" /tmp/body)" "404 0"; done
rm /opt/gys/rooms-on; is "shut again" "$(get /play) $(grep -c "data-rooms" /tmp/body)" "200 0"; is "with its letters" "$(get /KQRM)" 404
sleep .2; : > /tmp/app.log; get /play > /dev/null; is "nothing of it reached the app" "$(wc -l < /tmp/app.log)" 0
touch /opt/gys/rooms-on
is "/playing is the app'"'"'s" "$(get /playing) $(cat /tmp/body)" "404 the app, two"; is "/welcome is the app'"'"'s" "$(get /welcome)" 200; is "/api/me too" "$(get /api/me)" 401
curl -s -o /dev/null -D /tmp/head --resolve gameyourshow.com:80:127.0.0.1 http://gameyourshow.com/play; is "the bare name goes to www" "$(head1 location)" https://www.gameyourshow.com/play
gz="$(curl -s -H "Accept-Encoding: gzip" -o /dev/null -w "%{size_download}" --resolve www.gameyourshow.com:80:127.0.0.1 "http://www.gameyourshow.com$js")"; echo "         its code, sent: $((gz / 1024)) KB"
echo "rolled back:"; bash scripts/server/rollback.sh
is "left open with a release that has none, /play and the letters are the app'"'"'s" "$(get /KQRM) $(get /play)" "404 404"
is "/play is gone with it" "$(get /play) $(cat /tmp/body)" "404 the app, one"
is "/welcome is the app'"'"'s" "$(get /welcome)" 200
exit $bad
'
