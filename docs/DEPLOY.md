# Deploying

Production runs on Oracle Cloud's free tier, on one machine, since 2026-12-17 (docs/HOSTING.md, "Production on Oracle"). **A push to
master deploys nothing.** A deploy is one command, run from a checkout of what should go live:

```
bash scripts/server/release.sh
```

It needs Docker running, the server's SSH key (`~/.ssh/oracle-gys-app`) and the build settings (`~/.gys/build.env`). It prints about
five lines and takes about 4 minutes; the full output is in `~/.gys/releases/<commit>.log`.

## Before a release

- **Ask the user,** every time: a release changes the live site. Any day will do, once it's checked (the user, 2026-12-22: no day is off now).
- **Checks:** `npx tsc --noEmit`, `npx eslint` on the changed source files, `npm test` with a lane's database. The release builds the
  commit checked out, committed changes only.
- **The wall,** when the release touches a game, its card or the engine: `node scripts/dev-test/check-wall.js` against a lane's dev server (what it needs
  up is in its header; 2 to 4 minutes). It plays every kind of game on a season and opens each one's card, and fails if one that should play is
  blank, has lost its picture or has no line. **Don't release on a failure.** `release.sh` doesn't run it: it needs a local world, not the server.
- **A migration that changes data:** rehearse it first on a Neon branch of production (`scripts/rehearse-migrations.js`, the
  clipboard window in `.session-loop/`). A migration that only adds is run by the release itself. One named
  `*.after.sql` waits till the new release answers (deploy.sh): for rows the release before would show wrongly.
- **Checks on a package, with no dev server:** `try-release.sh up <tgz> <your port>`, then `node scripts/dev-test/serve-routes.js --port=<yours> --pages=http://127.0.0.1:<that port>`
  and `BASE=http://localhost:<yours>`: the routes from the checkout with their stand-ins (GIFs, Reddit, a sport), the pages from the package. A few hundred MB.

## A release tried here

What no development server shows: how the built app behaves in production, reached at one address while it listens at another. Every release
that touches a link the app sends out, a redirect, sign-in or a cookie is tried this way before it goes up (docs/HOSTING.md, 2026-12-22 9:14 PM):

```
bash scripts/server/try-release.sh up ~/.gys/releases/gys-<commit>-x64.tgz 3142      # Docker, on this folder's local database
BASE=http://127.0.0.1:3142 node scripts/dev-test/check-episode-ask.js                # ChatGPT's link home, and where it lands
bash scripts/server/try-release.sh down 3142
```

A check that signs in several times wants `keep: true` (scripts/dev-test/browser.js), or `SIGN_IN_RETRY=1` before it, which waits: production lets three sign-ins through every
ten seconds.

## What the release does

1. **Builds** the commit in a Linux container (`build.sh`): Next's standalone server (`NEXT_OUTPUT=standalone`), `public/` (but the checks'
   pictures, `public/mock`), and `db/` for the migrations. Nothing on the server changes if this fails.
   A minute and a half to three: the types are checked first, on their own (`scripts/server/types.sh`, TypeScript 7), and npm's packages and the build's
   own cache are kept from the last one in Docker's volumes `gys-npm-x64` and `gys-next-x64` (`BUILD_CACHE=no` starts from nothing).
2. **Migrates** (`deploy.sh`): copies the release to `/opt/gys/releases/` and runs `db/migrate.js` with the server's settings.
3. **Makes its cards before it's live** (`src/lib/server/ahead.ts`): the new release started beside the live one, on port 3001 where nobody is sent,
   for two minutes at most. It asks itself for what the people here lately ask for first, and ends. It can't change anything: Postgres
   holds its connections read-only but for two tables of its own (`ahead_game_cards`, `ahead_season_marks`), which the release takes in and
   drops as it starts, and it hasn't the keys that send pushes, email or the bot's work. It has the lowest priority, 380 MB, and is the
   first to go if the machine runs short. Too little room (under 250 MB free), a failure or the two minutes up: the release goes on without
   what's left, and the `ahead:` line says so. `AHEAD=off bash scripts/server/release.sh` leaves it out.
   **So a migration before the switch only adds:** the release that's live runs on it for those two minutes.
4. **Switches:** points `/opt/gys/current` at it, restarts `gys-app` and waits for `/api/me` to answer. If it doesn't, the server goes back to the release
   before by itself. The server keeps three releases. Caddy holds requests during the few seconds of the restart.
   Before the switch it copies the last release's own page files (`.next/static`) in beside the new one's, so a page left open across a
   release still finds the parts of the app it hasn't fetched yet (`src/new/later.tsx`). One release back, no more: about 9 MB a release on
   the disk, 28 for the three.
5. **Checks** the public site: `/welcome` (200) and `/api/me` (401 signed out).

## Caddy's own file

`scripts/server/Caddyfile` isn't in a release: it's put live by itself, only when it changes. `bash scripts/server/caddy.sh` shows what would change
and whether Caddy takes it; `--go` puts it there, and puts the old one back if the site doesn't answer.

**What a search may list** (`/`, `/play`, About, and never an address with somebody's code in it): `node scripts/dev-test/check-search.js` asks the live site as Googlebot does,
after a release and after the Caddyfile. `/play` is only found once both are up; whichever goes first, a room's letters stay out (their page says so itself).

**gameyourshow.com/play** is a folder in the release (`/opt/gys/current/play`, made by `scripts/play/build.js`), handed out by Caddy without the app.
A rollback takes it back too. A release with no such folder has no such page: the app answers its own 404. [RELEASE-PLAY.md](RELEASE-PLAY.md) says
how to turn it off alone.

## One season's rules, changed once

A stage a show has and its rulebook didn't say (The Challenge 42's Final) goes in with a script, not a migration: which episode it starts with is in the
season's own results, and whoever runs it may be part-way through that season, so it's worked out on the server and never printed.

```
bash scripts/server/season-rules.sh the-challenge-42-final              # a try on the live data: all of it done and checked, then taken back
bash scripts/server/season-rules.sh the-challenge-42-final --go         # the same, kept
bash scripts/server/season-rules.sh the-challenge-42-final --back --go  # as it was before, to the letter
```

It takes a second, restarts nothing, and can run any time after the release is live. In one transaction it checks that the rules are the ones it was written
for, that nothing but where a part stops is different in them, and that every game that plays by them reads the same before and after, for each seat at every
episode; if any of that fails it says so and changes nothing. No result is read again or written. `SEASON_RULES_HERE=1` runs it on a local copy.

## When something's wrong

| | |
|---|---|
| `bash scripts/server/status.sh` | The app, the release live, memory, disk, the last hour's requests and errors, which ESPN address answers the server, the certificate |
| `bash scripts/server/logs.sh [minutes]` | The app's errors grouped, failed (5xx) requests, the slowest requests (60 minutes by default) |
| `bash scripts/server/watch-night.sh [minutes]` | A watch along's night: how often each of its reads goes, how slow and how big, from how many people, Reddit's reads, errors, memory. It writes nothing there |
| `bash scripts/server/rollback.sh` | Back to the release before. It doesn't undo a migration |
| `bash scripts/server/talk-back.sh` | The same, from Talk's first part to a release before it ([RELEASE-TALK-1.md](RELEASE-TALK-1.md)): rollback.sh says when it's this one |
| `RESUME=off` (copy `off`, then `set-setting.ps1 RESUME`) | The app opened from its icon always opens Home, never the page or the watch along you were on (BACKLOG 955; `src/lib/resume-page.ts`) |
| `KEPT_APP=off` (copy `off`, then `set-setting.ps1 KEPT_APP`) | Every phone lets go of the app it keeps for when there's no signal, at its next page, and shows the offline page as it did before ([RELEASE-OFFLINE.md](RELEASE-OFFLINE.md); `public/sw.js`) |
| `FINALS_NOW=off` (copy `off`, then `set-setting.ps1 FINALS_NOW`) | A final is kept and told by the hourly job alone again, not two minutes after somebody's phone sees it (BACKLOG 963; `src/lib/server/sports/finals-now.ts`) |
| `journalctl -u gys-app \| grep "\[finals\]"` | Each game that was seen over: `kept` (and told), `left` (to the hourly job), `somebody else's` (the job had it already) |
| `CARDS_VERSIONS=off` (copy `off`, then `set-setting.ps1 CARDS_VERSIONS`) | Migration 0480's triggers off and no card served, with no release (docs/HOSTING.md, "Cards' way back") |
| `WHAT_IFS=quiet` or `off` (copy the word, then `set-setting.ps1 WHAT_IFS`) | Games' replays: `quiet`, what somebody asks for is made once nobody's been here for five minutes, so nobody's page is slowed; `off`, none is made. What's kept still shows, else a way to start a game. `WHAT_IFS_AHEAD=on` makes them before anybody asks, while nobody's here (off by itself) |
| `ARRIVALS=off` (copy `off`, then `set-setting.ps1 ARRIVALS`) | No alert when somebody's here, no list of the pages they open, and no count of where people stop ([RELEASE-ARRIVALS.md](RELEASE-ARRIVALS.md)) |
| `journalctl -u gys-app \| grep play-wall` | Why the wall's replays stopped partway (Find › The wall). They're made again with a tap, and a release starts with none |
| `journalctl -u gys-app \| grep "the first Home"` | After a release: how many cards whoever came first still waited for ("14 s on: 0 of 35 cards to make"). `journalctl -u gys-ahead` is what the new release did before it was live |
| `journalctl -u gys-app \| grep "cards\] warmed"` | After a release: the cards it made stale made again before anyone looked, and how long it took (`CARDS_WARM=off` turns it off) |
| `journalctl -u gys-app \| grep "in the quiet"` | Between releases: the cards that something moved while nobody was on, made again before anybody looked ([PLAN-speed.md](PLAN-speed.md), step 11). `CARDS_QUIET=off` (copy `off`, then `set-setting.ps1 CARDS_QUIET`) turns it off |

Everything in full: `ssh -i ~/.ssh/oracle-gys-app ubuntu@<server>`, then `journalctl -u gys-app` (the app) or `journalctl -u caddy`
(every request, one JSON line). Kept 30 days, at most 1 GB.

## Settings

- **The site's settings** are on the server only: `/etc/gys/app.env` (root:gys, 640), never in the repo and never printed. To change
  one: copy the value, then `powershell -ExecutionPolicy Bypass -File scripts\server\set-setting.ps1 SETTING_NAME`. It goes straight
  to the server, the clipboard is cleared, and the app restarts to read it. Setting several: `-NoRestart` on all but the last.
- **The build's settings** are `~/.gys/build.env`: the `NEXT_PUBLIC_*` values only, built into the pages (today the push key's public
  half). Change one, then release.
- **Moving a value between machines** (the bot's key, a new cron secret) goes through a pipe into `scripts/server/set_env.py` on the
  other machine, never through a screen: docs/HOSTING.md has the night it was done.

## The machine

- **Now:** `gys-app-micro` (x86, 1 GB), its address in `scripts/server/target.sh`, the one place every script reads it from.
- **A new machine:** `scp -r scripts/server ubuntu@<ip>:/tmp/gys-server && ssh ubuntu@<ip> 'sudo bash /tmp/gys-server/setup.sh'`
  (swap, the firewall, Node 24, Caddy, the app's user, logs, security updates). Oracle's network: the `gys-web` security group
  (80 and 443).
- **Moving to another machine** (the wait for Oracle's free Arm one was called off on 2026-12-22; an arm64 one would go like this): set it up as above; copy `/etc/gys/app.env` from the
  small machine to it through a pipe; put its address and `arm64` in `target.sh`; release (an arm64 build here runs emulated and is
  slow: build on the Arm machine itself if that's quicker); install the Caddyfile; point the two DNS records at it; stop the small
  machine once the new one has served a day.
- **DNS:** Cloudflare, `gameyourshow.com` and `www` as A records, **DNS only** (the proxy would cut requests at 100 s; some routes take
  300; and the callers' addresses would all be its own: HOSTING.md, "HTTPS and DNS"). HTTPS is Caddy's (`scripts/server/Caddyfile`), renewed by itself.

## The old way

Vercel built and migrated on every push to master, with Neon branch rehearsals before migrations: docs/archive/DEPLOY-VERCEL.md.
