# Hosting: what runs where, its limits, what uses them, and what more would cost

**Keep this current.** Update it in the same commit as any change that adds or changes polling, a scheduled
job, stored data, or a service, and whenever usage is checked (date the numbers). It exists so that, when a
free plan stops being enough, choosing the cheapest fit is arithmetic, not research. Last updated
**2026-11-22** (a league's Chat: a room polled as the show's chat is, migration 0314, under "A league's page, Chat"; a league's
Standings: one new ESPN read, under "A league's page, Standings"; the hub's scores strip: its small
live read, your games and the week after a bye, under "The hub's scores strip"), and before that **2026-11-15** (live games asked by the app, not the phone: Live games), and before that **2026-10-28** (Cost by size; live
games' polling from phones, L2 on the `sports` branch; a live soccer match measured, L5 part 1).

## Production on Oracle (since 2026-12-17)

Vercel paused the team for its free CPU limit on 2026-12-17 (every page 402 `DEPLOYMENT_DISABLED`). The user chose $0 over Pro
("$0 matters more while the app has no payments or donations"), so production runs on Oracle Cloud's Always Free tier:

- **The machine:** `gys-app-micro`, VM.Standard.E2.1.Micro (x86, 1 GB, burstable), Ubuntu 24.04 Minimal, Ashburn AD-3, public IP
  141.148.59.22, in the bot's network (`vcn-20261023-1955`) with the security group `gys-web` (80 and 443 in; SSH as before). It was
  meant as a stopgap until Ashburn had room for a free Arm one (`gys-app`, VM.Standard.A1.Flex); after five days of asking (`~/.oci/a1_retry.py`
  on the user's PC, thousands of tries) the user called that off on 2026-12-22. It's the machine: the app is made faster on it (PLAN-speed.md).
  **Pay As You Go isn't the way round it (checked 2026-12-18, the user asked):** forum reports are mixed (upgraded accounts still
  read "out of capacity"), Oracle documents no way back from a paid account to the free tier, and Oracle halved the free A1
  allowance on 2026-06-15 without notice (InfoQ, 2026-07): a free account's machine over a new limit is stopped, a paid account's
  is billed. Staying free; the retry asks for 2 OCPU / 4 GB, inside today's limit. On 2026-12-18 it was at try 1,776, mostly
  "too many requests" (it asks about every 20 s), the rest "out of host capacity" in all three Ashburn zones.
- **Set up by** `scripts/server/setup.sh` (swap, the image's firewall, Node 24, Caddy, user `gys`, journald 30 days / 1 GB, automatic
  security updates). **Built by** `scripts/server/build.sh <x64|arm64> <out> [build settings]` (Docker, Next's standalone output,
  `NEXT_OUTPUT=standalone`). **Deployed by** `scripts/server/deploy.sh <release.tgz> ubuntu@141.148.59.22` (migrations first with
  the server's settings, then the switch, a health check on /api/me, back to the last release if it fails; keeps three).
  **A push to master deploys nothing now:** build and deploy from a machine with Docker until a GitHub Action does it.
- **Settings:** `/etc/gys/app.env` (root:gys, 640). Vercel wouldn't give back its 14 sensitive values; the user's window
  `.session-loop/server-settings.ps1` put them there (database from Neon; Resend, TMDB, KLIPY, Reddit copied; the sign-in, cron and
  preview secrets new). `VERCEL_ENV=production` stays set: the bot clock's updates check it. Push keys: a new VAPID pair made on the
  server 2026-12-17 (GitHub's three secrets updated too); anyone with notifications on turns them on again once.
- **HTTPS and DNS:** Caddy (`scripts/server/Caddyfile`), Let's Encrypt. Cloudflare: `gameyourshow.com` and `www` are A records to
  141.148.59.22, DNS only (the proxy cuts requests at 100 s; 20 routes may take 300). Before: CNAMEs to
  `c2d78bb6ee535927.vercel-dns-017.com` (bare) and `cname.vercel-dns.com` (www), the way back to Vercel. **Before the proxy's ever turned on,** Caddy has to take
  the caller's address from Cloudflare (`trusted_proxies`): a friend's four letters count wrong tries and new accounts by it (`src/lib/server/letters-gate.ts`, once
  `one-room-2` is live), and behind the proxy everybody would be one address, all of them waiting after anybody's five wrong ones.
- **What a link to a room shows in a text** (branch `lobby-codes`, 2026-12-27; [RELEASE-ROOMS.md](RELEASE-ROOMS.md)): Caddy asks the rooms' Worker which game it is as it hands a room's page to a chat, never for a tap; the
  picture is the Worker's. The Worker knows our server by its address (`SITE_IP`, `rooms/wrangler.jsonc`): **a new server or address, and it has to be told,** or links show /play's picture.
- **The party's page and our server** (branch `kept-nights`, not live): /play may ask us two things, `/api/party/nights` as a night ends or is kept, and `/api/party/games`, somebody signed in's own games on that match-up, at most once a minute each while they're in a live party. Since `party-logos`, a third for somebody signed in: `/api/party/pictures`, their couch's pictures for the teams on the screen, once a visit (two teams in a room, about 7 KB; every team on the first page, 3 KB each), made small by `sharp`, which Next ships, and kept in the server's memory (400 at most, 2 MB). With `along-three` (not live), a fourth: `/api/party/gifs`, somebody signed in looking for a GIF in a private room, one ask of KLIPY's a search (kept ten minutes on the phone), its pictures from KLIPY's own address (a new Caddyfile). A game with your couch now asks `/api/gifs` too, as a show does. Somebody with no account asks none of it till they tap Keep this night.
- **Logs:** `journalctl -u gys-app` (the app) and `journalctl -u caddy` (every request, one JSON line), kept 30 days.
- **The bot, 2026-12-17:** the new `CRON_SECRET` went from the app server to the bot's `/opt/llm-browser-api/.env`, and its
  `API_KEY` to the app server's `LLM_BROWSER_API_KEY`, machine to machine, never shown (backups `*.bak-2026-12-18`, root only).
  Checked: the bot's call to `/api/cron/bot-research` answers 200; the site's key gets 422 from the bot's `/ask` (accepted, nothing ran).
- **Restarts:** Caddy holds a request up to 15 s while the app restarts (`lb_try_duration`), and exit 143 (SIGTERM) counts as clean.
- **Cards' way back** (PLAN-settle-once step 3, migration 0480, once it's released; rollback.sh doesn't undo a migration): copy `off`,
  then `set-setting.ps1 CARDS_VERSIONS`. As the app starts it turns 0480's triggers off in the database itself (`cards_versions`), so
  every write costs what it did before 0480, the hourly job's on GitHub too, through Neon's pooler or not; the log says
  `[cards] versions turned off`, and no card is served whatever `CARDS_HOME` says. Back on: copy `on`, then the same command (unset
  is on too): the log says `turned on`, and every kept card and mark is let go and made again at its next look (each person's first Home after it reads every game once). By hand, as the tables' owner: `SELECT cards_versions(false);` (or
  `true`, then a restart). The plan's "3, as built for Home" has why it's the database's state and not a connection setting.
- **Cards after a release** (PLAN-settle-once step 3, "The first look after a release"; branch `cards`, not released yet): a release
  whose engine hash moves (most do) makes every running game's card stale, and every part but Home's of a finished one. As the app
  starts it makes the stale cards and marks of people seen in the last 14 days again, one at a time, pausing whenever a request is in
  flight (and for 2 s after), and says so once: `[cards] warmed after the start: N cards made (K kept), M people's marks, in S s (W s
  of it waiting for looks; ...)` (a card made and not kept, its settle failed or it reads a game being played, is made again by the next
  look). A request that asks for a card being made waits for that making (any request's or the warm-up's) rather
  than making it again. `CARDS_WARM=off` (a setting and a restart) turns the warm-up off; nothing else to set. The warm-up knows it's
  production because the database isn't on the server; if the database ever moves onto the server itself (localhost or a Unix socket),
  set `CARDS_WARM=on`.
- **Cards between releases** (2026-12-24, not released yet; [PLAN-speed.md](PLAN-speed.md), step 11): what the hourly job, an import, a write or the clock puts out is made again by the server once
  it's quiet, one card at a time, for people seen in the last 14 days: about 0.5 s of the core a card, with three minutes' work an hour between all its passes, about a twentieth of it over a night. `CARDS_QUIET=off` (a setting and a restart) turns it off;
  `CARDS_WARM=off` turns off both. The job's knock is a step of its workflow file, so it starts with the push to master.
- **Connections kept open** (`src/lib/server/pool.ts`, 2026-12-22, PLAN-speed step 1; not released yet): the server keeps an idle database
  connection 4 minutes instead of 10 seconds (up to 10 of them), with TCP keepalive after 30 quiet seconds. Neon suspends its compute after
  5 minutes with no active query, and an idle connection isn't one ("If there are no active queries for 5 minutes [...] your compute is
  automatically placed into an idle state", its docs, Compute lifecycle), so this shouldn't cost compute hours: compare a day's before and
  after. `[db] an idle connection closed` in the log is the pool replacing one, not a failure.
- **Three pools of connections** (2026-12-28, `src/lib/server/pool.ts`): ten for questions as before, eight for whoever keeps one through a transaction, four for Better Auth: 22 at the very most, and on an
  ordinary evening the few there always were (each is opened as it's wanted and closed after 4 idle minutes). With one pool, ten people making an account at the same moment hung the site for good. Nobody
  waits past 15 seconds for one now: "timeout exceeded when trying to connect" in the log is that. `scripts/dev-test/check-rush.js` tries it.
- **Nothing over 4 MB is taken** (2026-12-28, the Caddyfile's `request_body`): Caddy answers 413 and the app never reads it. Live once `scripts/server/caddy.sh --go` has been run.
- **Games played back for the wall** (2026-12-23, branch `games-page`, not released): the first time somebody opens Games or Start a game on a show, the server plays its season back as
  eleven kinds of game, one at a time in a process of its own at the lowest priority: 135 MB while one plays (1 to 13 seconds of the core each), 8 seconds' rest between, so about four minutes a season for a size of couch, and
  again after each episode when someone looks. **Measured on a machine the live one's size** (2026-12-23, `scripts/dev-test/cold-wall.js`: a built release in a
  container on 1/3.2 of a core, 555 MB free with the app up, 16 ms to the database, the wall opened cold while Home and a show were asked for without a pause):
  | | The Traitors 3, a couch of 3 | The Challenge 42, a couch of 3 | The Traitors 3, a couch of 6 |
  |---|---|---|---|
  | The first kind in, and all eleven | 56 s, 5 min 10 s | 101 s, 4 min 35 s | 49 s, 6 min 25 s |
  | The slowest kind | Knockouts, 18 s | Picks for points, 8 s | Betting pool, 40 s |
  | The app and a replay together, of | 535 of 865 MB | 521 of 861 MB | 621 of 887 MB |
  | Home, before and meanwhile (the middle one; the slowest tenth) | 1.4 s, 1.5 s; 1.6 s, 2.3 s | 2.9 s, 1.6 s; this PC was busy before it began | 1.7 s, 1.6 s; 2.3 s, 2.4 s |

  Nothing was stopped, no swap was used, nothing was killed for memory. The heap, the eight seconds' rest and the eleven kinds stay as they are; the longest a kind may take went
  from 90 seconds to 180, for a core that has used up its burst (1/8 of one). What it can't say: how the real machine's burst holds. Kept in `what_ifs`, 3 to 40 KB a run, about 80 KB a season for each size of couch: 10 seasons and three sizes are 2.4 MB in Neon. `WHAT_IFS=off` in the app's settings stops it;
  what's kept still shows. Watch the machine's memory the first evening it's live (`scripts/server/status.sh`).
- **Pages kept on the phone** (PLAN-speed step 2, not released yet): a show's pages are kept in the browser (IndexedDB `gys-kept`, about 0.4 MB
  a show, six shows), nothing on the server but migration 0493's `user_hidden_again` (and 0496's, a sports game watched behind live): a row each time something is hidden from a person
  again, a few a season. No new read: its count rides on the signed-in layout's and the home read's.
- **What a page asks of the server and Neon** (PLAN-speed steps 3 to 6, branch `speed`, not released yet): a show's page is one call of about
  a third of the work and half the queries it was (Tonight 251 to 123, for someone with ten games), and Home is read once a page, not twice. The
  live server's processor is what's left: about 0.5 s of its core for a page like that. ESPN is asked no more often for a live game; a read
  takes an answer up to 20 s old rather than wait for the next.
- **Slimmed, 2026-12-17:** 42 games that name nobody lost their stored roster (34.9 MB; PLAN-settle-once step 1), after a backup
  (`backups/prod-2026-12-17`). The small machine's cold Home reads had taken 17 to 35 s, parsing those rosters on 1/8 of a core.
- **Open:** the preview service (`preview.gameyourshow.com`) is still Vercel's, paused; deploys are by hand until a GitHub Action
  does them.

## Backups

`node scripts/backup-leagues.js backups/prod-<date>` reads production in one read-only transaction and writes a JSON file per table
(129 of the 171 there are) with a manifest; `restore-leagues.js` loads it into a local `restore_*` database and checks every table's
hash. By hand, before a release that changes data; kept on this machine only (`backups/`, never in git: people's chat, emails and
faces are in it). 31 MB on 2026-12-20; with the tables added since, about 35 MB (estimated from local copies).

- **Every table is on a list, with why** (`scripts/backup-common.js`): kept (`TABLES`), or not (`NOT_KEPT`): made again from what's kept, or
  left out on purpose (sign-ins, codes, phones' push keys, a watch along's clock, notices, logs). `tests/backup-tables.test.js` reads the
  migrations and fails for a table on neither list, saying what to do; a database ahead of the code gets the same warning as the
  backup ends. In doubt, a table is kept.
- **60 tables were missing until 2026-12-22**, some of them what a score is worked out from: a restored game dealt its secret roles
  again, lost its twists and the bot's calls, and every sports game came back with no results (their finals are read each time from
  `sports_events`, and no job asks ESPN again for a game over three days ago). The restore of an older backup (or one taken with an
  older checkout's scripts) lists what it's without.
- **Also in since then:** pictures (a face up to 100 KB, a league's art up to 400 KB; as hex they take twice that in the file), and
  everyone who has opened the app since 2026-10-31, not only people with a game (their days count for couch points).
- **Release 4's four new tables:** a result put right from the Episodes tab is kept whole (`result_fixes`, `result_fix_people`,
  `result_opinions`, 0492: who sent it, who settled it, and why). `season_name_asks` (0494) is made again: the bot asks again what a
  restored season's people go by, and only blanks are filled.
- **Left out of the bot's run log:** `bot_research_runs.result`, each run's parsed answer. On a local log of 1,008 runs (rfl_playtest; no
  restore has any) it was 2.0 MB of the table's 2.4, up to 7 KB a run. Without it a run is about 400 bytes, so 1,000 runs add 0.4 MB. A
  restore shows past runs without their answers; what they found is in the episode's research, which is kept.

Checks, both local: `node scripts/dev-test/check-backup-restore.js` (a made-up group with a row in every table, round-tripped; two minutes) and
`node scripts/dev-test/check-restored-games.js` (whole backups: every game reads the same after as before; eight minutes). With
`--without=<table>` the second says which games lean on a table: how to tell where a new one belongs.

## The stack

| Service | What it does for us | Plan | Cost now |
|---|---|---|---|
| **Oracle Cloud** (`gys-app-micro`, VM.Standard.E2.1.Micro: x86, 1 GB; 2026-12-17) | Production: the Next.js app behind Caddy (docs/DEPLOY.md) | Always Free | $0 |
| **Vercel** (team `reality-fantasy-leagues`, project `tvleagues`) | Production until 2026-12-17; paused for the free CPU limit since | Hobby, paused | $0 |
| **Vercel** project `gys-preview` (2026-11-20, on the `preview` branch) | The live preview service (docs/PLAN-preview-release.md): the same app deployed a second time with `PREVIEW_SERVICE=1`, at `preview.gameyourshow.com` (a CNAME on Cloudflare, added 2026-11-20 through Vercel's Domain Connect; `gys-preview.vercel.app` also reaches it, but its sign-in link answers on the custom address only). Builds from `master`, production only (its Ignore Command skips every other build). Shares the account's Hobby limits; its own monthly budget stops new previews at an hour of CPU (`PREVIEW_MONTH_CPU_MS`), measured at 8.4 s a preview (about 430 a month), at most 10 being made at once, and each person a weekly share of the month (3 to 20, counted in the app's database: `src/lib/preview-share.ts`) | Hobby | $0 |
| **Neon** `gys-preview-db` (2026-11-20, from Vercel's Marketplace, `iad1`) | The preview service's own database: previews' temporary copies, their made-up people and sessions, the registry and the month's ledger. Marked as a preview database (`scripts/preview-database.js`); never the app's. Running out of its free limits stops previews only | Free (`free_v3`: no card) | $0 |
| **Neon** (project `reality-fanatsy-leagues`, AWS us-east-2, Postgres 18) | Every table, auth included | **Launch since 2026-10-28** (the user upgraded it at 98.3% of the free 5 GB transfer, three days before the reset): usage-based, $0.106 a CU-hour, $0.35 a GB-month, 500 GB of transfer, no minimum | ~$5 a month at today's use |
| **Oracle Cloud** (`gys-bot`, VM.Standard.E2.1.Micro: x86, 1 GB) | The ChatGPT bot (`C:\Users\conor\llm-browser-api`) and the bot research clock | Always Free | $0 |
| **Cloudflare** tunnels | `bot.gameyourshow.com` (the VM), `bot-home.gameyourshow.com` (the PC fallback) | Free | $0 |
| The PC's bot (`127.0.0.1:8765`, local work only) | Since 2026-10-28 its ChatGPT is **signed in to the user's own account** (a Plus trial) and its Gemini to their Google account, and it can ask Claude through the user's Claude Code, and since 2026-10-30 **Codex** through the Codex CLI on the same ChatGPT account (`codex login`; it stays signed in where ChatGPT's web page signed itself out three times on 2026-10-29; locked to web search; the season tapes record on it, from a second copy of the bot at `127.0.0.1:8766` until the main one is restarted on the new code). **Never list it in production's `LLM_BROWSER_API_URL`** (nor tunnel it for production): production's research would run on the user's personal accounts. The VM's bot is signed in to an account of its own, and answers without one when it's signed out (since 2027-01-02, as this one will once it's restarted on the new version) | – | $0 (the trial renews as paid Plus unless cancelled) |
| **GitHub** (`clydon/reality-fantasy-leagues`, **public since 2026-10-24**) | The code; Actions runs the hourly job (`reminders-waivers.yml`, "Reminders and waivers": `db/reminders.js` then `db/waivers.js`, and since step 1.1 of the sports plan `db/sports-refresh.js`: live since 2026-11-20), and nothing else since the desk's step 8 (the nightly wiki sync and paid research's hourly step went) | Free; Actions minutes unlimited while public | $0 |
| healthchecks.io | Emails when the bot's daily self-test fails | Free | $0 |
| Resend | Sign-up and password emails, and the desk's Let in ("You're in", one per account let in: docs/PLAN-desk-parity.md step 2), and early access's answers (one to each admin per answer or change: src/lib/server/early-access.ts). **Since anybody can make an account (branch `who-came`, 2026-12-27)** each kind has its share of a day, counted in `letters_sent` (0540): "Confirm your email" 30, the admins' own 10 (a new account's email: an hour between them, four in a day each), and a new password's link what's left, 60. Three a day to any one address, twelve from one connection (`src/lib/server/sign-ups.ts`) | Free: 3,000 emails a month, 100 a day (third-party sources, 2026; Pro $20 for 50,000) | $0 |
| **TVmaze** API (`api.tvmaze.com`, new design step 10 part 1, on the branch) | TV listings for Add a show: the show search as you type, a show's seasons and episode air times when someone adds it, and its cast when someone makes a series or talk show a game (step 10 part 2a). Since step 11 part 2, also once a day by the listings job (the week's schedules for the guide's Also on, what changed, new seasons): about 17-20 calls a day, on the bot clock's calls, never on a timer of its own | Free, no key. Data is CC BY-SA (credited with a link back on Add a show and the guide's listing and evening sheets); at least 20 calls every 10 seconds per IP, else HTTP 429 (the job spaces its calls 0.7 s apart); posters hotlinked from its image CDN (allowed) | $0 |
| Google Cloud OAuth client (**not made yet**: the user's, step 9 part 2) | Continue with Google on the new design's way in. Off until `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set (no keys, no button) | Free (sign-in only: the email, profile and openid scopes, no verification review needed) | $0 |
| **KLIPY** API (`KLIPY_API_KEY` set in Vercel Production on 2026-10-31, the user's; test or production key not recorded; GIPHY until 2026-10-31, the user's pick of the free options) | GIFs in a watch along, the couch chat and React with a GIF (since 2026-11-01: one GIF per person per episode): what's featured and a search, asked by our server (`/api/gifs`, kept at the edge an hour per search); the pictures load from KLIPY's media hosts (static.klipy.com) straight into the browser. Off until `KLIPY_API_KEY` is set (no key, no GIF button). Tenor closed its API on 2026-06-30; GIPHY's free key stays at 100 calls an hour and its production key is paid | Free. A new key is a test key: 100 calls an hour (each distinct search, and featured, at most once an hour per edge region); its production key (no limit) is requested in KLIPY's Partner Panel, no fee published (its ads are optional; we show none). "Powered by KLIPY" shown under the picker; PG-13 at most (`contentfilter=low`). Chat GIFs: a jsonb column on `chat_messages` (0156, ~150 bytes a GIF); episode GIFs: `episode_gifs` (0162, ~300 bytes a row). If everyone's GIF searches after an episode hit the test key's 100 an hour, the picker says "Too many GIF searches this hour": then ask KLIPY for the production key | $0 |
| **TMDB** API (`api.themoviedb.org`, show art and cast photos, 2026-10-26, on the branch) | Show posters, header images (backdrops) and logos, season posters, and a season's cast photos by name (`src/lib/server/show-art.ts`). Images hotlinked from `image.tmdb.org`, stored as plain URLs. Off until `TMDB_READ_TOKEN` is set (the user's; in `.env.local`, and Vercel needs it too) | Free key, **non-commercial only**: charging users (or ads) needs TMDB's written agreement, price on request. Data kept at most 6 months (the daily job re-asks at 150 days); on a licence ending, everything on `image.tmdb.org` must go: `UPDATE ... WHERE url LIKE 'https://image.tmdb.org/%'`. Attribution: its logo and notice on Settings › Credits. About 40 requests a second allowed | $0 |
| **Wikipedia / Wikidata** API and **Jolpica** (`api.jolpi.ca`, F1) (2026-10-26, on the branch) | Athletes' photos for sport shows: Wikipedia's page image API returns only freely licensed (Commons) photos; Jolpica gives Formula 1's field with Wikipedia links | Free, no keys. Wikipedia rate-limits bursts (a probe got 429s after ~15 quick calls): batched, one call at a time, at most 30 searches a sweep. Commons photos need their photographer's credit | $0 |
| **Reddit** API (`oauth.reddit.com`, the live view's game and episode threads, live since 2026-11-29, bf544832) | A sports game's live view shows each team's subreddit's game-day thread a comment at a time, at its moment on your clock (docs/PLAN-live-view.md slices 3-4; `src/lib/server/reddit.ts`, `/api/reddit/game`). Read-only, an app-only token (the installed-client grant) from the user's own Reddit app: `REDDIT_CLIENT_ID` and `REDDIT_USER_AGENT` (it names the user's Reddit account) in `.env.local`, and both in Vercel's Production environment (added 2026-11-29; read from the next deploy). Asked by our server only for a game someone's watching: the thread found once (kept 10 minutes; two asks, three while there's none), its newest 100 comments about every 10 s while someone's live. Kept for later watches (migration 0461): each thread read, trimmed (time, score, text, link; no usernames), two days, cleared every day with the listings job, about 0.4 KB a comment in Neon (3 MB for r/detroitlions' 7,900 on a Sunday). Behind live (branch `reddit-threads`, 2026-12-22), only the comments around someone's moment and the next few minutes are read, 100 an ask, three asks a request at most: its ids first (one small ask, again a minute apart at least while the game's on), so ~85 asks for a whole 8,000-comment thread, fewer for anyone who stops, and nothing while nobody's watching. Off without the ID | Free tier: 1,000 requests a 10 minutes for the whole app (6 a minute a thread watched live, 1 to 3 a minute one watched behind once it's caught up: ~16 threads live at once); people behind wait while fewer than 200 are left, so live goes first. **Non-commercial only**: once the app charges, Reddit's written agreement is needed. **By six articles (not confirmed with Reddit), this access ends: from January 12, 2027 for apps that haven't registered, for all in March 2027 (BACKLOG 1107)** | $0 |
| **ESPN** (`site.api.espn.com`, `site.web.api.espn.com`, `sports.core.api.espn.com`; sports data, 2026-10-27, local only) | A sport season's games (each day's scoreboard), linked to its episodes; each team's roster with headshots, the Players tab's players (headshots hotlinked from `a.espncdn.com` through ESPN's resizer); a game's box score in the sport's own columns and a player's regular-season line, the Players tab's stats, and an athlete's last three seasons when their sheet opens (since 2026-11-15, `/api/seasons/[id]/athlete-history`: three season-line calls, each cached a day) (or a race's places, from its scoreboard); its search (which league a season's teams are in); a team's schedule (a matchup's games, since L1 part 3) and each team sport's league team list (finding a game by team, since L7), a league's calendar and a month's games (a league's slate, since L8; found by the league's name and added, since L8 part 2) and each linked game's final and sportsbook line (`sports_events`) (`src/lib/server/sports/`, docs/PLAN-sports-data.md). Asked by our server, every answer cached in Neon (`sports_cache`); and, live (since 2026-11-15, the user's call: polled by the app, not the phone), by our live route (`/api/sports/live/...`, `src/lib/server/sports/live-proxy.ts`) at most once per game every 15 s whoever is watching, the answer shared at Vercel's edge, nothing in Neon (Live games, below) | Free, no key, but **unofficial and undocumented**: no published terms or rate limit, and it can change without notice. Asked little (cached hard), credited in Settings › Credits and under the Players tab's roster, other sources planned for when it fails (docs/BACKLOG.md). It refuses a User-Agent with a URL in it (403), so ours is a bare `GameYourShow/1.0`; its CDN (Akamai) also refuses a headless browser's (403), not a normal browser's, which gets `Access-Control-Allow-Origin: *` | $0 |
| **Sleeper** (`api.sleeper.app/projections/nfl/<season>/<week>`; NFL projections, since 2026-12-13, BACKLOG 472) | Each NFL player's projected stat line for a week (Rotowire's numbers), scored by each game's own table as projected points (`src/lib/server/sports/projections.ts`): asked by our server when a league's page reads its projections, one call per week, cached six hours (`sports_cache`) | Free, no key, but **undocumented**, and its terms are non-commercial: fine while the app is free, to be replaced or licensed before anything paid (the user pushed it live 2026-12-13 knowing this) | $0 |
| **OpenAI** moderation API (`api.openai.com/v1/moderations`) | **Off: `OPENAI_KEY` is on neither the server nor the rooms' Worker (checked 2026-12-27).** With one in both, what somebody typed would be read for hate after our own filter (`rooms/src/meaning.ts`): a party's lines at Cloudflare, everything typed in the app here (`src/lib/server/typed.ts`). The day it's on, /privacy and /about have to say so | Free. With nothing paid: 250 asks a minute, 5,000 a day, 10,000 tokens a minute; past them our filter's word stands. Nothing's kept or trained on |
| Anthropic API | Nothing since the desk's step 8: paid Claude research (the hourly job's first step) and the nightly wiki read went with classic's admin (docs/PLAN-desk-parity.md, decision 9). The repository's Actions secrets `ANTHROPIC_API_KEY` and `GEMINI_API_KEY` are no longer read: **the user removes them** (GitHub › Settings › Secrets and variables › Actions), and Vercel's `ANTHROPIC_API_KEY`, if it has one, likewise. `db/episode-research.js`'s own CLI can still ask Claude, locally | – | $0 |
| Domain `gameyourshow.com` | Bought 2026-10-12 | not recorded | yearly |

## Alerts (open problems)

- **Vercel Hobby: over its 4 CPU hours** (2026-12-17: 4.36 h in the last 30 days, 108.9%; Vercel wrote that it pauses the site that
  evening). The limit counts the last 30 days, so a fix lowers it only as old days drop off (back under between about 12-23 and 01-02).
  Paused, every deployment answers 503 until the team upgrades or support lifts it: it doesn't resume by itself, and the free Pro
  trial (14 days, 16 CPU hours, one per account) is no longer offered. Cause, fixes and the hosts compared: Changelog, 2026-12-17.
- **Vercel Hobby: "Exceeded free resources"**, Functions Storage 14.52 GB of 10 GB (seen 2026-10-24). Cause not
  looked into; a likely suspect is every retained deployment keeping its function bundles (with, until 2026-12-23, the
  embedding model under `.models/`). Check Vercel › Usage and deployment retention.
- **The Neon password hasn't been rotated** since it was pasted into a chat on 2026-10-18 (a precaution, not a
  known leak; the user deferred it on 2026-10-24). Steps under "Rotating the database password".

## The repo is public

Public since 2026-10-24, so Actions minutes are free (a private account gets 2,000 a month; GitHub had stopped
the jobs on 2026-10-19 when they ran out). What that means:
- **Anything committed is readable by anyone, history included.** No secrets (they live in Vercel, Neon,
  GitHub secrets and `.env.local`), and **no real people's data**: no screenshots of real leagues or admin
  screens, no real usernames or emails in tests and docs (use the mock's demo names: alex, riley, jordan,
  sam). `.gitignore` covers `backups/` and the screenshot folders (`docs/ux-baseline/`, `docs/screenshots/`,
  `captures/`).
- **What a job prints is readable too**, by anyone signed in to GitHub, for 90 days. The hourly job said each
  reminder's words and who got it until 2026-12-24; on GitHub it now says how many and what went wrong, and
  everything only when run by hand (`db/job-log.js`, `tests/job-log.test.js`).
- Before going public the history was scanned and rewritten (git-filter-repo): the `docs/ux-baseline`
  screenshots (their admin screens showed real accounts' emails) removed from every commit, two real usernames
  and two partial emails replaced with demo ones, and commit emails moved to GitHub's private noreply address
  (this repo's `user.email` is set to it). The old history is kept, locally only, in
  `C:\Users\conor\rfl-history-before-scrub-2026-10-24.bundle`: it still holds that personal data, so it never
  goes anywhere public. GitHub can keep old commits reachable by their old hashes until it cleans up; nobody
  outside had them while the repo was private, and GitHub Support can purge them on request.
- **Going private again later** (a paid app): one switch (Settings › Danger zone, or `gh repo edit --visibility
  private`). Actions then counts minutes again: about 720 a month for the hourly job (a run takes under a minute,
  billed as one; 24 a day), inside the free 2,000 unless other private repos share them.
  Anything public in the meantime may have been copied.

## Limits and usage

**Neon back to Free? (2026-12-17, waiting on a measurement.)** Since Dec 1, on Launch, with Vercel and before the slimming:
55.41 CU-hours (Free allows 100), **41.47 GB sent** (Free allows 5 GB, then suspends the database until the month resets),
97 MB stored (Free: 1 GB), 3 branches (Free: 10), history already 6 hours. December's bill to the 17th: $5.92, almost all compute.
Read at 9:56 PM ET on the project's page. Since then, the 40 active games' stored state went from 15.7 MB to 1.9 MB (PLAN-settle-once
step 1). The one long-lived server also keeps a season's people in memory (`cast-props.ts`, checked by a 32-byte fingerprint), where
each of Vercel's cold starts read them again. The hourly GitHub job (`reminders-waivers.yml`) reads every active game's state each
hour while any season airs, and NFL weeks count (to Jan 10). That was 16 MB an hour before the slimming, about 6 GB of December's 41.
It's about 2 MB an hour after, about 1.5 GB a month: a third of Free's allowance by itself. **The rule:** read the counter again on Tuesday
Dec 22, after the NFL weekend (Saturday Dec 19 to Monday night). Go Free if it grew less than about 120 MB and 2.5 CU-hours a day (3.7 GB and 78 CU-hours a month).
Downgrading resets Free's month (Neon's plans page), so December's 41 GB doesn't count against it. Free sends no warning before a
limit. The hourly job fails when the database is suspended (`reminders.js` exits 1), and going back to Launch restores it at once:
no minimum, and invoices under $0.50 aren't collected.

**The visit's budget** (PLAN-settle-once step 0.3, 2026-12-18): `node scripts/dev-test/cpu-cost.js visit` walks a phone through
Home, a show, its Games tab, a game, an NFL slate and Home again, on a production build and a standard world (short-games-fixture.js's
couch, about 60 games, and nfl-slate-fixture.js's slate), with each step against its ceiling (scripts/dev-test/visit-budget.json).
A warm server, each pass on a fresh phone (the median of three), before and after step 2b (one call per screen):

| Step | Calls | Server CPU | To the phone | From the database |
| --- | --- | --- | --- | --- |
| Open Home | 21 → 15 | 2,063 → 1,969 ms | 26 → 26 KB | 698 → 613 KB |
| Open the show | 30 → 14 | 2,267 → 1,391 ms | 45 → 38 KB | 994 → 561 KB |
| Its Games tab | 5 → 4 | 235 → 141 ms | 7 → 7 KB | 65 → 38 KB |
| A game | 4 → 4 | 64 → 47 ms | 5 → 5 KB | 35 → 35 KB |
| The NFL slate | 18 → 18 | 360 → 266 ms | 13 → 15 KB | 110 → 109 KB |
| Back to Home | 12 → 12 | 125 → 62 ms | 4 → 4 KB | 3 → 3 KB |
| **The visit** | **90 → 67** | **5,114 → 3,876 ms** | **100 → 95 KB** | **1,905 → 1,359 KB** |

Local CPU (a desktop core); Oracle's micro runs it several times slower. Home is now mostly one read (`/api/me/home`, step 3's), and
most of the calls left are Next's prefetches of linked pages (2a's). The first table this section had (2026-12-18, earlier) was taken
with every page's timers held a month by the slate's clock, so it missed the prefetches and a batched read: this one replaces it.

Then step 3's Home (PLAN-settle-once, cards: `CARDS_HOME=on`, which the visit's server now runs with unless told otherwise), measured
the same day against today's code, the median of three passes:

| Step | Calls | Server CPU | To the phone | From the database |
| --- | --- | --- | --- | --- |
| Open Home | 15 → 15 | 1,858 → 875 ms | 24 → 26 KB | 612 → 266 KB |
| Open the show | 14 → 14 | 1,343 → 1,578 ms | 38 → 38 KB | 561 → 560 KB |
| Its Games tab | 4 → 4 | 250 → 312 ms | 7 → 7 KB | 38 → 38 KB |
| A game | 4 → 4 | 63 → 46 ms | 5 → 5 KB | 35 → 35 KB |
| The NFL slate | 18 → 18 | 249 → 328 ms | 13 → 15 KB | 109 → 109 KB |
| Back to Home | 12 → 12 | 78 → 109 ms | 5 → 5 KB | 3 → 3 KB |
| **The visit** | **67 → 67** | **3,841 → 3,248 ms** | **92 → 96 KB** | **1,358 → 1,011 KB** |

Home's own read (`/api/me/home`) is 62 ms of its step now, against about 1.1 s: its games' moves, progress and results due come from
kept cards, and Neon sends versions, not states. The other steps don't read cards: their moves are the passes' noise (a step's CPU
moves by a hundred milliseconds or more from pass to pass). With `CARDS_HOME=off` the same build costs what today's code does (3,938
ms and 1,359 KB for the visit, open Home 1,906 ms), so the old read stays one setting away for nothing. What's left of Home's step:
the screen's batch (156 ms, the hub's standings 126 of it, step 3's next screen) and Next's ten prefetches of linked pages (2a's). The
first look with no cards kept costs 500 to 730 ms (64 made). The ceilings in visit-budget.json are this run's, never raised by a
rewrite.

**The control** (BACKLOG 503; the main session, 2026-12-18): the visit on master's code (53452f7a) and on branch `cards`, the same hour
on this machine, which ran about half again slower than the day before for the same code:

| Step | master | `cards` |
| --- | --- | --- |
| Open Home | 3,015 ms, 613 KB from the database | 937 ms, 266 KB |
| Open the show | 2,172 ms | 2,140 ms |
| **The visit** | **6,094 ms, 1,359 KB** | **3,998 ms, 1,012 KB** |

So the show reading over its ceiling is the machine, not the branch (the same on both), and cards cut Home's CPU by 69% and what it
reads from the database by 57%, like for like. The ceilings stand as they are; BACKLOG 503 stays open for the check itself.

Then step 3's hub standings (`CARDS_HUB=on`, which the visit's server now runs with too; the cards lane, 2026-12-18, branch `cards`,
e1a28158), against `CARDS_HUB=off` on the same build in the same hour, Home's cards on in both, the median of three passes:

| Step | Calls | Server CPU | To the phone | From the database |
| --- | --- | --- | --- | --- |
| Open Home | 15 → 15 | 891 → 562 ms | 24 → 24 KB | 266 → 199 KB |
| Open the show | 14 → 14 | 1,718 → 1,656 ms | 38 → 38 KB | 561 → 561 KB |
| Its Games tab | 4 → 4 | 266 → 329 ms | 7 → 6 KB | 38 → 38 KB |
| A game | 4 → 4 | 62 → 93 ms | 5 → 2 KB | 35 → 35 KB |
| The NFL slate | 18 → 18 | 391 → 297 ms | 14 → 15 KB | 109 → 109 KB |
| Back to Home | 12 → 12 | 79 → 94 ms | 5 → 5 KB | 3 → 3 KB |
| **The visit** | **67 → 67** | **3,407 → 3,031 ms** | **93 → 90 KB** | **1,012 → 945 KB** |

The hub (`/api/couches/[id]/hub`, in Home's screen batch) no longer reads the couch's games in full, their seats, answers or calls:
Home's step is 37% less CPU and a quarter less from the database. The other steps don't read the hub: their moves are the passes'
noise. A third run (`--budget=write`, the hub on) lowered Home's ceilings to 763 ms and 249 KB and the visit's to 1,182 KB; it read
the show and its Games tab 1% over theirs (1,750 and 344 ms), which the hub doesn't touch (BACKLOG 503), and a rewrite never raises
one. A hub card's making costs more than Home's alone (each card now carries the standing twice and the moves): a full couch's 63
cards made at once took about 1.5 s here (beside another check), once a person and mark, the first look after results.

Then step 3's sports results (`CARDS_SPORTS=on`, which the visit's server now runs with too; the cards lane, 2026-12-18, branch
`cards`, afed71ef). The visit never asks for them: its people play no sports game of their own (the slate step reads a league's
pages), so `CARDS_SPORTS=off` and `on` asked the same 67 calls and read the same 945 KB from the database; the whole visit's CPU
moved from 3,532 to 2,249 ms between the two runs, the machine's swing (BACKLOG 503), and its ceilings stand (BACKLOG 509: a sports
game in the visit). Measured instead with `cpu-cost.js read` on a copy of production for its one person with sports games (19 NFL
games over 5 seasons), the same build in the same hour, two rounds of eight reads each, warm medians:

| `/api/sports/results` | Cards off | Cards on |
| --- | --- | --- |
| With games being played on one of the seasons (its two cards made on every read: none is kept while a game is on) | 547, 579 ms | 485, 500 ms |
| A quiet hour (those games moved a day on, on the copy) | 578, 609 ms | 16, 16 ms |

The first read, making the cards, costs about 1 s either way (a sports card's making stamps the game's finals, about 0.4 s a season's
games here). The answer is 12.4 KB either way.

Then step 3's Games tab and archive (`CARDS_GAMES=on`, which the visit's server now runs with too; the cards lane, 2026-12-18,
branch `cards`, ba0ef274, migration 0482), against `CARDS_GAMES=off` on the same build run straight after, every other screen's cards
on in both, the median of three passes (another lane's dev server idle beside it):

| Step | Calls | Server CPU | To the phone | From the database |
| --- | --- | --- | --- | --- |
| Open Home | 15 → 15 | 704 → 531 ms | 26 → 26 KB | 199 → 199 KB |
| Open the show | 14 → 14 | 2,078 → 1,359 ms | 36 → 38 KB | 560 → 413 KB |
| Its Games tab | 4 → 4 | 329 → 47 ms | 7 → 7 KB | 38 → 38 KB |
| A game | 4 → 4 | 140 → 78 ms | 5 → 5 KB | 35 → 35 KB |
| The NFL slate | 18 → 18 | 422 → 234 ms | 13 → 18 KB | 109 → 109 KB |
| Back to Home | 12 → 12 | 93 → 93 ms | 5 → 5 KB | 3 → 3 KB |
| **The visit** | **67 → 67** | **3,766 → 2,342 ms** | **92 → 99 KB** | **944 → 797 KB** |

Opening the show (its screen batch asks the Games tab's running games) reads the season's games from their cards: a third less CPU and
a quarter less from the database; the Games tab's own step is 86% less CPU. Home, a game's page and the slate don't read it (their moves
are the machine's, BACKLOG 503; the phone's bytes move with the slate's stand-in clock, as in the runs above). A third run
(`--budget=write`, on) lowered the show's ceilings to 1,564 ms and 517 KB, its Games tab's to 279 ms and the visit's to 2,952 ms and 997
KB; the slate's, which this doesn't touch, was put back. What it can't save yet: every show tab also asks `episodes`, which reads every
game in full (the reveal's step).

Then step 3's `episodes` and a game's page (`CARDS_EPISODES=on`, `CARDS_PAGE=on`, which the visit's server now runs with too; the cards
lane, 2026-12-18, branch `cards`, 8d7cf0aa, no migration), against both off on the same build run straight after, every other screen's
cards on in both, the median of three passes (two other lanes' dev servers idle beside it):

| Step | Calls | Server CPU | To the phone | From the database |
| --- | --- | --- | --- | --- |
| Open Home | 15 → 15 | 562 → 563 ms | 25 → 26 KB | 199 → 199 KB |
| Open the show | 14 → 14 | 1,485 → 1,077 ms | 38 → 36 KB | 412 → 354 KB |
| Its Games tab | 4 → 4 | 359 → 93 ms | 7 → 8 KB | 38 → 38 KB |
| A game | 4 → 4 | 63 → 79 ms | 5 → 5 KB | 35 → 35 KB |
| The NFL slate | 18 → 18 | 298 → 233 ms | 15 → 18 KB | 109 → 109 KB |
| Back to Home | 12 → 12 | 109 → 93 ms | 5 → 4 KB | 3 → 3 KB |
| **The visit** | **67 → 67** | **2,876 → 2,138 ms** | **95 → 97 KB** | **796 → 738 KB** |

Opening the show and its Games tab each ask the show's screen call, which asks `episodes` beside the Games tab: with it from cards, the
show's step is 27% less CPU and 14% less from the database, its Games tab 74% less CPU (with `episodes` read today's way that step was
over its ceiling, 359 against 279). A game's page in the visit is a running game's, read from the Games tab's running read (`only` is a
finished game's page); Home, the slate and Back to Home don't read either (the machine, BACKLOG 503). A third run (`--budget=write`, on)
lowered the show's ceilings to 1,563 ms and 443 KB and the visit's to 2,872 ms and 923 KB; Home's and the slate's, which this doesn't
touch, were put back. **BACKLOG 512** (a card's making makes every screen's part that's on): the first visit (`--cold`) with every
screen's cards on opened Home in 609 ms and 199 KB (563 ms warm); with every screen's cards off, 3,094 ms and 613 KB, and the cold visit
2,578 ms against 6,329. On this world the extra parts don't show on a miss.

Then **the CPU pass after the release** (the cards lane, 2026-12-18, branch `cards`, 047dad5a, no migration; PLAN-settle-once has the
detail), measured with `cpu-cost.js read` on a copy of production as the person with 24 seats (two on a season with a game being
played), production's settings, the code before against after, the first read after emptying the kept cards and marks, then warm:

| Read | Before: first, warm | After: first, warm |
| --- | --- | --- |
| Home | 3,360 to 4,891 ms, 1,155 to 1,547 ms | 1,250 to 1,812 ms, 110 to 250 ms |
| The hub | 2,391 to 3,375 ms, 1,125 to 1,640 ms | 500 to 1,156 ms, 94 to 219 ms |
| Sports results (shadow: both ways) | 2,250 to 3,829 ms, 1,515 to 2,625 ms | 468 to 1,140 ms, 281 to 641 ms |

Snapshot **2026-10-24**. Neon's numbers are since its period start (Sep 30); Vercel's are its current cycle.

| Limit | Free allowance | Used | Notes |
|---|---|---|---|
| Neon query results sent ("network transfer") | 5 GB a month per project | **4.73 GB** | Running out suspends the database until the month resets. Was the chat polls (see Changelog) |
| Neon compute | 100 CU-hours a month per project | 35.38 CU-h | Running out suspends the database. Free computes sleep after 5 minutes idle and can't be kept awake (since 2026-10-28 the project is on Launch, usage-based: these free caps no longer apply, and scale to zero can be turned off; see the Changelog's 2026-12-13) |
| Neon storage | 1 GB per project (the billing page; one FAQ says 0.5) | 38.77 MB | Plus 254 kB of history |
| Neon history (point-in-time restore) | 6 hours | | So the JSON backups (`scripts/backup-leagues.js`) and named branches are the real safety nets |
| Neon branches | 10 per project | 4 (2026-10-28) | `production`; `pre-new-design-2026-10-24` (made before migration 0066 shipped), `pre-merge-2026-10-26` and `pre-s2-2026-10-28` (made in the console before S1 and S2 deployed; a snapshot of production, no credentials handled): none auto-delete |
| Vercel function invocations | 1M | 92K | |
| Vercel Fluid Active CPU | 4 h | 1 h 24 m | |
| Vercel CDN requests | 1M | 168K | |
| Vercel Functions Storage | 10 GB | **14.52 GB** | See Alerts |
| Vercel cron | once a day on Hobby | unused | Why the bot clock lives on the VM |
| Vercel Preview builds | | off | Ignored Build Step = "Only build production" since 2026-10-24: Preview shared production's database and every build runs migrations |
| GitHub Actions | unlimited while public (2,000 min a month if private) | ~720 min a month | See The repo is public |
| Oracle VM | 1 GB RAM, 1/8 OCPU burstable | | One question at a time: ~48 s with web search, ~114 s for a full research prompt |

**Vercel, 2026-12-17** (its last 30 days): Active CPU **4.36 of 4 h** (the app 3.75, the preview service 0.60), invocations 53,660 of 1M,
CDN requests 129K of 1M, memory 30.5 of 360 GB-h, data out 1.5 of 100 GB, Functions Storage 8.73 of 10 GB. At Pro's prices in `cle1`
($0.128 a CPU-hour, $0.0106 a GB-hour, $0.60 a million calls) that month is $0.91, inside Pro's $20 of credit.

## What uses each limit (for estimating)

**Neon compute** is about 0.25 CU × the hours in which any query ran in the previous 5 minutes (more when it
scales up under load). So what matters is how often something wakes it, not how much it does:

| Waker | Awake time | CU-hours a month |
|---|---|---|
| Hourly GitHub job (when it runs) | ~6 min an hour | ~18 |
| Stale cards made again in the quiet (2026-12-24, BACKLOG 742; branch `quiet-cards`, not released yet; `src/lib/server/cards-quiet.ts`) | mostly none of its own: its pass comes half a minute after a look, a write or the hourly job's knock, when the database is awake already, and lasts seconds. By itself it wakes it only as a card's own moment comes (a kickoff, an episode's start), never twice in ten minutes. **The knock is open** (`POST /api/moved`, no key: it says nothing and changes nothing), so it's heeded once in twenty minutes, the first of them counting and the rest not pushing it back: somebody knocking all night keeps the database up about 18 minutes of each hour, 0.8 cents an hour, and stops nothing | ~2 on a sports weekend, ~0 otherwise |
| Bot research clock, after 2026-10-24 | each episode night's runs, plus a check-in every 6 h | ~3 per show airing |
| Researched trivia runs (2026-10-26; in the default schedule) | one call a day before each episode (two ChatGPT asks, ~2 min), up to 3 tries | a few minutes per episode, ~0.1 per show airing |
| Tie-break runs (new design, step 6c; off until switched on in desk › Settings) | one call a day after a dispute, up to 3 tries | a few minutes per disputed episode |
| Results someone asked for (2026-10-27, migration 0152: Fill in what happened on a show made a game that nobody plays) | two clock calls per asked episode (who went home, ~25-50 s; then the full research, ~2.5-4 min), back to back with the clock's minute tick between, 2 tries for the full one; each run writes its progress every few seconds (0153); the asker's card polls every 4 s while an answer is coming | a season's catch-up of 7 episodes is ~25-35 min awake once; then nothing. On the VM, Chrome stays open 10 min after a question (~300 MB of its 1 GB) |
| Getting it ready (2026-11-01, migration 0160: every show someone adds) | up to three bot asks per show added, in a row after Add's answer (a brand-new show's how it works ~1-2 min and its cast ~1 min, else just the cast; then one recap ask for every aired episode, ~1-3 min), then that season's results one episode at a time on the clock as above (only for a show nobody plays). A run cut off by the 300 s limit, or with the bot away, is carried on by the open page or the clock (`next` counts it; tried again after 30 s, 3 min after a failure, 2 min while the bot's away; 3 tries a step) | a few minutes awake per show added, plus its results' catch-up; nothing once it's done |
| The catch-up (2026-11-16, migration 0441, branch `cast-props`: the four shows on the app, once) | about 10 bot asks a season (its rulebook check, its cast, one full research per aired episode), one a clock call after research and Getting it ready, each episode tried in a rolled-back transaction first (a few seconds) | a few hours once, spread over the clock; nothing after |
| What a season's people go by (2026-12-22, migration 0494: every season of a show someone follows or plays) | one clock call, twice in a season's life, when nothing else was due: two bot questions of 40 to 75 s, once its cast is in (none if the cast came with its own answer) and once more after its second episode's results. A bot that's away is tried 4 times over about 31 hours, then left. The day it's released, once: 5 seasons, 10 questions, a call every 5 minutes for about 25 | ~0 (a few minutes a season) |
| Results nobody asked for (2026-12-22, no migration: every aired episode of a show somebody watches or plays; `src/lib/server/watched-results.ts`) | one full research question an episode (about 2.5 min), on the clock behind everything above, one a call and back to back when several are due. When: twelve hours after an episode ends, on a season nobody plays; two days after, on one somebody plays, only with no results from anyone; once more the next morning (9 AM where it airs) for one where it found nothing but that nobody left. One it can't find is asked again after 6 hours, a day and three days, then left to the desk's Inbox. At most 40 in 24 hours, only for people seen in the app in the last 14 days, only our own bot. The day it's released, once: about seven (under half an hour) | ~0.15 a season being watched that nobody plays (an episode a week, ~3 min and the 5 idle after) |
| The listings job (new design, step 11 part 2) | none of its own: it runs after a bot clock call that ran no bot job, which had woken the database already; ~10-30 s of queries once a day | ~0 (a backstop Vercel cron, if ever needed, ~0.6) |
| Finished games' card columns let go (PLAN-settle-once step 3, BACKLOG 511; branch `cards`, not released) | none of its own: once a day on the app server, right after a look's making kept cards (and once after each start), one UPDATE setting `game_cards.view` to null on final cards made over 30 days ago (12 to 35 KB each) | ~0 |
| Bot research clock, before (a call every 2 min) | around the clock | ~180 (over the allowance) |
| People with the app open (classic, or a new-design show space: its Chat badge polls) | while they're on it, plus 5 minutes | the rest: ~20 in Oct 1-24 (35.4 total, less ~11 for the hourly job until it stopped and ~3 for the clock's first night) |
| Admin bot-research runs panel | polls every 60 s while open | admin only |

**Neon transfer** is bytes queries send back. Polls dominate it. Per screen open on a league (estimates, not
measured; measure from Neon's usage a week after a change):

| Poll | Every | Read from Neon |
|---|---|---|
| Whether phones keep the app for when there's no signal (`/api/kept-app`, live since 5.56; [RELEASE-OFFLINE.md](RELEASE-OFFLINE.md)) | once a page load a few seconds after it, and by a page with no signal until it's reached (2 s, then slower, to 30 s) | nothing: the build's name, 60 bytes. What it's for is sent once a release a phone: about 0.4 MB, and only the files that changed |
| League state (`/state`) | 15 s | ~2 KB (a hash check; the full 20-40 KB state only when it changed; ~5-14 KB more per league with the rulebooks flag on, see Changelog) |
| Unread chat (`/chat/unread`) | 15 s | under 1 KB (a count) |
| Your moves (`/api/me/actions`) | 30 s | ~1-2 KB (hashes; full states only when changed) |
| Open chat (`/chat?v=`) | 5 s | under 1 KB when nothing changed |
| **Per open screen** | | **~1 MB an hour** (it was ~70 MB an hour before 2026-10-24) |
| New design, a show space: the Chat tab's badge (`/api/seasons/[id]/chat/unread`) | 30 s | under 1 KB (a count) |
| New design, the open Chat tab (`/api/seasons/[id]/chat?v=`) | 5 s, in place of the badge | under 1 KB when nothing changed (32 characters) |
| **The talk's guard, 2026-12-23** (`src/lib/server/said.ts`; `scripts/dev-test/said-cost.js`) | as before | what may be read is worked out before the version, so each of these is one more trip in a row (16 ms on the live server): Chat's poll 7 queries in 5 trips (was 4), its badge 7 in 5 (was 5 in 4), a league's Chat 3 in 3 (was 2), its badge 3 in 3 (was 2). The watch along's poll is one query fewer (20 in 9), Home the same trips (7). Nothing polls more often, nothing new is stored |
| **How a night was played, 2026-12-28** (branch `nights-kept`, switched off: `rooms/src/night.ts`, migration 0551) | at Cloudflare, once as each football room closes; a phone with the switch off sends one message a room | one request and one row written a night, public or friends'; 7 KB for a hundred people, 1 KB for seven, 500 of them at most (3.5 MB). Here: `user_settings.fills_seats`, a boolean, backed up with it; one small query beside the couch line's |
| **A night's polls, 2026-12-27** (live since 5.54: `server/night-polls.ts`, migration 0545) | with the watch along's calls, never on their own; one POST an answer. At an episode's end, that read three times in its first minute | one more query a read (its answers, by an index), and three small ones kept a minute in the server's memory; 0.3 KB for the questions and about 60 bytes a face to choose from, 80 an answer. An answer moves the couch's room (0479), so each phone on it reads again, as for a line. ~150 bytes a person a question stored |
| **Asking your couch a question, 2027-01-01** (not released: `server/sports/midgame.ts`, migration 0580) | with a football watch along's questions, which it already reads every 25 s (5 s with one up); 5 s too while Ask's sheet is open, and once more as each ad break comes (about 18 a game a phone) | one more query a read (what's been asked, by an index), after the two it had; 0.1 to 0.5 KB where somebody's waiting. One POST to ask, one to take it back, one from the first phone to a break. About 150 bytes stored an ask, ten a person a game at most, backed up |
| **What was said on an episode, 2026-12-23** (Talk's slice 3, not released: `server/episode-talk.ts`) | one read as an episode's page opens, beside its own, and one of the page beside it | 8 queries in 2 trips; a few hundred characters on an ordinary night, 600 lines at the most. One you haven't seen: 7 in 3 trips, 13 characters or a couple of names. It goes in the screen's one call (screen-parts.ts), with the page's own. Tonight asks it in place of the whole Chat (9 queries in 7 trips) it read for three lines. No poll, nothing new stored |
| **The one Chat, 2026-12-24** (Talk's slice 4, not released: `server/one-chat.ts`, `/api/couches/[id]/chat?v=`) | 5 s while it's open, in place of a show's Chat poll; never both | nothing new: 57 characters, 9 queries in 4 trips (the page before it 7 in 5). Opened: 18 queries in 6 trips, 2.4 KB on an ordinary week (it was 9 in 7, 1.9 KB). More queries side by side, one trip fewer in a row. Home asks whether there's a dot beside its other reads, no trip deeper. One date a member stored (0513) |
| **Per open new-design screen** | | **~0.1 MB an hour** on a show space, ~0.5 MB on its Chat tab; nothing on the hub |
| New design, One tap asking (`/api/seasons/[id]/backstage/ask?run=`) | 2.5 s, only while the bot answers (~1-2 min) | under 1 KB (the run's row) |
| New design, Backstage › Results while a One tap runs (`/backstage/ways`) | 4 s, only while one runs | ~1 KB |
| New design, an episode page while the bot adds a show change (`/api/seasons/[id]/show-changes/[n]`) | 4 s, only while it's added (~1-3 min) | under 1 KB |
| New design, Make it a game while our bot asks (`/api/seasons/[id]/make?poll=1`) | 3 s, only while the bot asks (~2-4 min, once per show set up) | under 200 bytes (a version: one small row); the page reads the whole review (~10-20 KB) only when it moves |
| New design, a watch along while its clock runs (`/api/seasons/[id]/watch/[n]?at=&since=&beat=1`) | 5 s, only while its clock runs and the tab is in front (not paused, not in an ad break, not before you start) | under 1 KB when nobody said anything new (a few small queries: your mark, the couch, the reactions since the runtime it has, through 30 s behind your clock, and since step 13 part 2 who else is on it now, a few rows by the heartbeats' index; its heartbeat is written only every 15 s or so, a small UPDATE); ~200 bytes a new comment, more for a GIF's link, ~150 bytes a person on it; with `rv` (community scoring, once a screen asks: none does yet), one row of a few dozen bytes more (the results' version), and the results only when it moves (see Community scoring below) |
| New design, a paused watch along's beat (`POST /api/seasons/[id]/watch/[n]/session` `{ beat }`, step 13 part 2) | 20 s, only while it's paused or in an ad break and in front, and for ten minutes at most after it stopped | a small UPDATE (the heartbeat) and who's on it now: under 1 KB |
| New design, a together watch along's look (`GET /api/seasons/[id]/watch/[n]/together?plan=&v=&beat=1`; while its clock runs, the reactions read above with `together=&sv=` instead, step 13 part 3) | 3 s while you're in one and it's in front (the running read's 5 s becomes 3 s together); 30 s once it's sat stopped and unchanged ten minutes; nothing after an hour (until a tap or coming back to the tab) | a few bytes (its version) while nothing has moved: one small row by its key, and the heartbeat written every 15 s or so; ~1-2 KB when it has (who's in it, its clock, its last change, who else is on the episode) |
| New design, the open draft room (`/api/seasons/[id]/draft?v=`) | 4 s while a turn-based draft is live; 15 s while a draft waits to start or people lock in a blind draft; not once it's done | ~1-2 KB (a hash check per game, a few small reads: your seat, queue and mark); the answer is 16 characters when nothing changed, else the draft (~10-20 KB) |

**The way in (new design, step 9 part 2)** polls nothing. First run's catalog (`/api/catalog`, open signed out: every
curated season with how far it's aired, a few KB) is the same for everyone, so Vercel's edge keeps it for five minutes
(`s-maxage=300`): crawlers and first-time visitors don't reach Neon more than once every five minutes for it. The
landing (`/welcome`) reads nothing from Neon (its faces and numbers are a static file); its show tiles come from that
cached catalog.

**Playing solo (new design, step 9 part 3)** polls nothing and runs nothing on a schedule. A season's **public pool**
("Survivor 51 · Everyone") is one league whose state holds every player: about **2 KB per player per season** (a seat, a
pick and a Who goes home? call each episode; measured: 195 KB for 100 players at a season's end, 573 KB for 300). Every
pick or call changes its hash, so the next read of it by anyone (their hub, the show space, the pool's page) fetches the
whole state again. At 100 players opening something that reads it ~5 times a week, that's roughly 500 reads × ~100 KB
(the season's middle) = **~200 MB of Neon transfer a month**; at 300 it would be ~1.8 GB, a third of the allowance, which
is why a pool holds at most **100** (`POOL_CAP` in `solo.ts`; "The pool is full"). Past that the picks would move into a
table of their own (one row per person and episode) and the board become a SQL read of the top ten and you. What a pool's
reads *send to the browser* stays small however big it gets: the top ten, you and your neighbours, and who's picked as a
count. A **practice couch** is an ordinary small league (you and three computer players, ~20-40 KB like any) per person
per season; the computer players take their turns inside the writes and reads that already happen (a pick, results
arriving, someone opening the game), so they wake nothing.

**Watching (new design, step 10 part 1)** polls nothing and runs nothing on a schedule. **Add a show's search** asks
`/api/listings/search?q=` once typing pauses (300 ms): one Vercel invocation per query, nothing from Neon, the answer kept
at the edge for an hour per query (a minute when TVmaze didn't answer), and one TVmaze call when it isn't cached. Its other
suggestions come from the catalog (`/api/catalog`, already cached at the edge for 5 minutes; since step 11 part 1 read only
once Add a show opens, where before every signed-in page asked for it), which now lists **every**
show's seasons, not only the curated ones: about 250 bytes a season from Neon per uncached read, so it grows with each
show people add (fine at hundreds of seasons; past ~1,000, at most 12 uncached reads an hour, it would approach 1-2 GB of
transfer a month, and the search should move to the server). **Adding a show** nobody has added before is two TVmaze calls
(the show with its seasons, then one season's episodes) and a few small writes: a `shows` row (with its listing, ~1 KB), a
`show_seasons` row and a `season_episodes` row per episode (~100 bytes each), at most 10 new shows per person a day
(`NEW_SHOWS_A_DAY` in add-show.ts). Adding it again a day later reads that season's episodes again (and since step 11 part 2 the
daily listings job does whenever TVmaze says the show changed). Where are you's **season picker** (2026-11-05) lists the show's
seasons from the answer it already has; each other season someone picks is one more read (`/api/listings/[id]?season=N`, the
same two TVmaze calls, kept at the edge an hour per season), and adding that season makes its rows beside the latest's. A show's poster is TVmaze's medium image, hotlinked (~25 KB; its only other size is the upload itself, often
over 1 MB, so it's never used). The hub's home read now also carries the couch's shows you don't follow (their headers and
schedules: a few hundred bytes each), and the show space's read one more small query (whether you play the season).

**Starting, archiving and deleting games (new design, step 10 part 2b)** polls nothing and runs nothing on a schedule.
**Start a game** reads what fits once when the sheet opens (`/api/seasons/[id]/start`: the season's rulebook, the couch's
games and who watches it, a few KB) and makes an ordinary league (~20-40 KB of state like any, plus its rulebook as
`settings.rulebook`, ~5-14 KB) with one line in Recent changes; **Tell the couch** is one web push per person on the couch
(free: our own VAPID keys, no service). Its line on the hub's feed comes from that Recent changes row, read with the hub
(one more small query). **Archive** is a field in the game's own state (`settings.archivedAt`): from then on the season
sync, moves due, waivers and reminders skip it, so an archived game costs less than a playing one. **Delete** keeps the
game for 30 days (`leagues.deleted_at`, migration 0123; its people's seats in the Recent changes line that restores it,
~0.5 KB a person), then it's removed for good the next time anyone deletes a game (no job): at most a few dozen KB per
deleted game for a month.

**The rulebooks library and New show (new design, step 10 part 3)** poll nothing and run nothing on a schedule; they're the
desk's (site admins), read when a page opens. The library reads every library and season rulebook's blocks once per open
(~20-60 KB each: a few hundred KB with dozens of shows, for one admin now and then). Saving a starting point copies one
rulebook (~20-60 KB). "Looks right to us" is one tiny row per couch per made rulebook (`rulebook_checks`, migration 0124),
and a show the desk looked at two columns on its row. A set-up show's next season copies last season's rulebook once (~20-60
KB) when anything first reads it. New show makes a show as Add a show does (the same TVmaze calls) and asks our bot as Make
it a game does (Bot capacity); starting from a template asks the bot at most the cast question.

**The TV guide (new design, step 11 part 1)** polls nothing and runs nothing on a schedule. Its week comes with the hub's home
read (`/api/me/home`, read when the hub opens): each show's episodes from a day back to eight days on, cut from the schedules
that read already fetched for Up next, so nothing more from Neon but one tiny query for what you've hidden; it sends ~60 bytes
an episode more to the browser (a weekly show 1-2, a nightly one ~10, a streaming drop its episode count: a few hundred bytes to
a couple of KB per open). The browser lays the week out and moves the clock on each minute without asking the server. **Hide
from guide** is one small row per hidden show per person (`guide_hidden`, migration 0125, ~100 bytes), written when someone
hides one.

**Getting it ready (2026-11-01, `src/lib/server/season-fill.ts`, migration 0160; docs/PLAN-getting-it-ready.md)** runs the asks
below by itself when someone adds a show: a brand-new show's Make it a game (applied when our check passes), a new season's cast
for a show that's a game, and Fill in what happened for every aired episode (switch on Add). Our bot only, never the paid keys;
asking ChatGPT yourself (the /b/ brief, then paste) does every step free. While one's going, the show's page and Home's poster poll
`GET /api/seasons/[id]/fill` every 4 s (a few KB: the steps, the cast's names and photo URLs, a state per aired episode), only
while the page is visible; nothing polls once it's done. Storage: one small `season_fills` row per season added.

**The Start-a-game GPT (G1, live 2026-11-07; a team's page, G3 part 2, on `engine`)**: `POST /api/seasons/[id]/game-words` and
`POST /api/sports/game-words` each wait for one bot ask (search off, ahead of the bot's queue: ~20-30 s, `maxDuration` 300), 10 a
person a day; a pick of games from our check's question asks nothing. A team's page reads the team's season from ESPN (its schedule,
cached half a day, and its league's team list, a week), and making its games a season (a matchup, shared by everyone who picks the
same games, under the day's cap on new games) reads each game's day and the teams' rosters once (cached). Storage: one
`game_word_asks` row an ask (the prompt's answer and our check's result: a few KB), and a matchup's season, episodes and people.

**Fill in what happened (2026-10-27, `src/lib/server/episode-recaps.ts`, migration 0143)** is one bot ask per season when someone
taps it (only aired episodes with no recap, so a season is asked about again only for new ones), run after the response like Make
it a game's (`maxDuration` 300, the bot's ~1-3 min). While it asks, the Episodes tab polls `/api/seasons/[id]/recaps` every 4 s
(a small JSON); nothing polls otherwise. Each recap is up to 1 KB on its episode's row (`season_episodes.summary`), plus one tiny
row per season (`episode_fills`). **Fill in who's playing** (migration 0144, `src/lib/server/rosters.ts`) is the same shape: one
bot ask per sport season, ever (only while it has no cast; ~30 s for the World Series), polling every 4 s only while it asks, and
~100 bytes a person on `season_cast` (a series' two teams and officials: ~90 rows). Its photos are Wikipedia searches right after
(one per person, ~0.3 s apart, ~1 min for a series; free, no key), stored as Wikimedia thumbnail URLs. **Stats** never ask our bot
(since step 4 of docs/PLAN-sports-data.md they come from ESPN's box scores: Sports data, below); `cast_stats` (0145, the bot's
snapshots) is no longer read or written. **Keeping up** (migration 0141) adds an UPDATE on your own reads only for shows set to move
along by themselves, and a few-ms query on each bot clock call.

**Sports data (docs/PLAN-sports-data.md steps 1-2, migration 0148)** polls nothing and wakes nothing of its own. ESPN is asked by our
server only: after the answer when someone adds a sport (linking its season's episodes to ESPN's games), and by the daily listings job
for sport seasons with games still to link (at most 20 seasons a run; a season is looked at again the next day while games are missing,
a week on when ESPN has none of them). Every answer goes through `sports_cache` in Neon, read into our shapes (ESPN's raw game summary
is ~1 MB and is never stored): searches and the league index a week, a past day's games a month, a finished game's box score for good,
a roster or a season line a day, anything live 3 minutes; when ESPN doesn't answer, the last answer is served. Measured on the real 2026
World Series (2026-10-27): its four games linked in 7 ESPN calls (3 searches, 4 days' games), 1.4 s, 7 cache rows; linking them again
took none. Storage: a day's games ~1 KB, a box score ~10 KB, a row per sport season (`sports_links`) and per linked episode
(`season_events`, ~300 bytes); the job prunes cache rows a week past their time. Backed up since 2026-12-22, all but the cache. **Its players (step 3,
migration 0149)** come from the linked games: one roster call per team (cached a day), else the team's played games' box scores
(cached for good once final), so the World Series' 52 players took 2 calls; ~250 bytes a person on `season_cast` (with its headshot's address and ESPN's id).
Their headshots are hotlinked from ESPN's CDN through its own resizer (`a.espncdn.com/combiner`, ~36 KB each, lazily loaded; no
bytes through Vercel or Neon), and Wikipedia is searched only for whoever has none (none for the World Series). The Players tab's
read gains one small query (its links and fill), and when a fill is due runs it after the answer (nothing polls but the page,
every 4 s, while it's going: seconds). **Their stats (step 4, migration 0150)** come from the same games: each linked game's box
score once it's likely over (3 hours after it starts; cached for good once final, so one call a game, ever; again at most every 10
minutes while one isn't final), a race's places from its day's games (already cached), and each player's regular-season line for
coming in, **one call a player, once** (at most 60 a run, 4 at a time; the World Series' 52 took 52 calls, ~1-4 s). Measured on the
real World Series' Games 1-3 (2026-10-27): 55 ESPN calls in 1.2-3.6 s, none on a second run. Storage on `game_lines`: ~320 bytes a
player a game (~10 KB a game) and ~420 bytes a player for coming in (its main category only; ~22 KB for the series); a season line's
cache row is ~1.1 KB, kept a day. Each Players tab read pulls the lines up to your mark plus everyone's coming in (~25 KB for the
series at Game 1, ~85 KB at Game 7) and one small aggregate; a fill runs after the answer only when something's due (a game's over,
someone has no coming in yet), held on `stat_fills`, and the page polls every 4 s only while it runs. Nothing new polls or wakes Neon.
**Matchups, finals and lines (docs/PLAN-start-a-game-gpt.md track L, L1 part 3, migration 0300; on the `sports` branch, not
merged)** poll nothing and wake nothing of their own. A matchup (one game, a series, a team's next few) is made from the team's
ESPN schedule (one call, cached 12 hours, 3 minutes while one of its games is on; ~60 KB of cache row for the 76ers' 80 games), as a
season of its league's show (`shows.sports_league`, one show per league) keyed by its games (`sports_matchups`, ~200 bytes), so the
same games asked twice cost nothing. Each linked game's facts are kept once per game (`sports_events`, ~430 bytes: its sides, its
final, the line): the line from the day's scoreboard while the game is still to play (a call per day, already cached an hour), or for
a game seen only after, its summary (a call per game, cached for good). The daily listings job reads each linked game's day's
scoreboard from three days back to a week ahead until it's final (at most 40 days of scoreboards a run, past days first, each
cached; a suspended game's for 30 days, and a game its day's scoreboard hasn't got, moved, looked up on its team's schedule, cached 12
hours, at most 10 a run: L3 part 3b), a game first seen after it started taking its summary's line (the box score the stats read anyway, cached for good), and
sets each matchup season's status. Measured on the real 76ers home opener (2026-10-28): 5 ESPN calls in 0.5 s (the schedule, its summary for
the line, two rosters, the next game's scoreboard), none a second time. Backed up since 2026-12-22 (a final isn't asked for again).
**The daily job's sports upkeep since 2026-11-19 (docs/PLAN-sports-ready.md steps 1.1, 1.2 and 1.4; live since 2026-11-20)**
runs every hour too (step 1.1: `db/sports-refresh.js`, a step of the hourly GitHub job, so a final is in the standings within the
hour; no new secret, and no new Neon wake-up, since the job already connects every hour). A run with nothing due reads cached
answers (measured on the NFL fixture: an hour after a week's last final, ESPN asked nothing); during a game, its day's scoreboard
is asked again at most every 3 minutes of runs (one an hour here). The same work as below, by the hour; the daily job stays.
**Live points during games (step 1.1 part 3; live since 2026-11-20)** poll nothing and run nothing on a
schedule. When someone shown everything (sports live, not hiding scores, not at their own pace) reads a show's games
(`/api/seasons/[id]/games`) while one of its games is being played, the server takes that game's lines so far from the live route's
own poller (`src/lib/server/sports/live-lines.ts` through `live-proxy.ts`): the same one ESPN ask a game every 10 s an instance the
phones' live route already makes, whoever reads; nothing new in Neon (the season's rows are kept in memory by their fingerprint,
read again only when a final is kept or the cast changes) and nothing stored. A read waits at most 2.5 s for a new answer. **On a
phone it depends on the screens (part 4, not built):** the whole games read is ~1.35 MB (~136 KB gzipped) on the NFL fixture, nearly
all of it the season's ~2,500 people, so polled every 15 s for a game it would be ~100 MB a phone; a game's table and matchups alone
are ~0.5 KB gzipped (~0.3 MB a phone a game). Part 4 polls a small live read, never the whole read (measured by
`scripts/dev-test/check-sports-live-points.js`).
**ESPN refusing the server (2026-12-21, lane 6 part 58).** ESPN began answering our server 403 at site.api.espn.com (its edge, every page)
while home connections still got answers. `src/lib/server/sports/espn-fetch.ts` asks the same page at site.web.api, and an address
that refused isn't asked again for an hour (one try, then quiet). Refused at both, the live answers say `refused` and nothing is asked
of ESPN; a phone on a game's page or its watch along then asks ESPN itself (`src/lib/sports/direct.ts`): the game's summary, once
every 15 s a phone while it's on, backing off when refused, the app tried first again every 10 minutes. Nothing it reads comes to us.
Any other day phones ask only the app. The app logs one `[espn]` line when what answers changes; `scripts/server/status.sh` shows it.

**The hub's scores strip (docs/PLAN-sports-couch.md A1, 2026-11-22, live 2026-11-22, 56127b49)** asks ESPN nothing new:
- **The week, as before**: the hub's Scoreboard read `/api/sports/week` from yesterday; the strip reads the same, and **the week
  after** too (`?from=` six days on) only when one of your teams has no game left in the first (a bye week's next game), once a hub
  load (React Query, 2 minutes). The same route and day scoreboards the guide's Sports reads (cached a day's scoreboard an hour
  before, 3 minutes live), the edge keeping each week 5 minutes, so it's at most a league's day scoreboards an hour more, for
  everyone. Each game now carries its sides' records, its network and the line in words, read from the same scoreboard answer.
- **Your games** (`GET /api/sports/mine`, signed in): the games you play (your games' seasons' linked events, two days back to
  eight on) with your pick on each; three small indexed Neon reads (memberships, linked events, answers) once a hub load, ~0.5 KB.
  Nothing polled.
- **A small live read** (`GET /api/sports/now?league=&event=`): where a live game stands (the score, the period and clock,
  football's possession and down and distance: `src/lib/sports/situation.ts`), ~200 bytes, asked every 15 s per live game on the
  strip while the hub is visible, only for someone shown it live (never hiding scores, never watching it as if live), stopping at
  the final. It reads the game's summary through the live route's own poller (`liveAnswer` in `live-proxy.ts`): the same one ESPN
  ask a game every 10 s an instance that a game's live screen makes, whoever reads; the edge keeps each answer 15 s (`s-maxage=15`),
  so a couch watching one game costs one invocation per 15 s per edge region, not one per phone. Nothing in Neon. A phone with two
  live games on the strip gets ~0.1 MB an NFL game (the whole summary would be ~100 MB).
- The On TV row no longer reads the couch's teams' games (its sports cards moved to the strip).
- **A day's scoreboard is kept to its next start (2026-12-22, branch `hub`)**, where it was an hour whatever started in it: at most one more
  ask of ESPN a start time a league (every 3 minutes for a start that's late), for everyone. Channels (docs/PLAN-hub.md slice 4) asks the same
  reads as the strip and the league cards, the schedule nine days on instead of seven, the scores someone's asked for once a minute while
  one's on (kept a minute at the edge), and no longer `/api/sports/results`.

**A league's page, This week (docs/PLAN-sports-couch.md B1, 2026-11-22, live 2026-11-22, 56127b49)** asks ESPN nothing
new: it reads the team schedules a team's sheet already reads.
- **The couch's table** (`GET /api/sports/league/teams?league=&teams=`, open signed out, at most 16 teams): each team's record,
  last five and meetings with the others, ~0.3 KB a team. One schedule read a team (two or three when its season's other stage is
  asked), each **cached in `sports_cache`** as a team's schedule is (3 minutes while it plays, an hour on its game day, else 12
  hours). Asked once a visit to a league's This week (React Query keeps it 5 minutes); the edge keeps each team set's answer ten
  minutes for everyone (`s-maxage=600`). A couch's set is the same for its members, so it's about one invocation per couch per
  league per ten minutes while someone looks. Nothing polled.
- **The week** is the guide's week read from the league's own first day (league-now now answers its `from` and `to`); no new call.

**A league's page, Scores (docs/PLAN-sports-couch.md B1 session 2, 2026-11-22, live 2026-11-22, 56127b49)** asks ESPN
nothing new and asks it less than before:
- **One league's week** (`GET /api/sports/week?from=&also=<league>&only=1&to=`): the week read of that league alone, not every pro
  league's (7 day scoreboards at most, 14 for a calendar week with a gap, each **cached in `sports_cache`** as the guide's are:
  three minutes while a game's on, an hour before, 30 days once over). A league's This week moved to it too. Any week of the
  season can be asked (the switcher), so a past week costs at most 7 cached day reads the first time anyone looks. The edge keeps
  a week with a game on a minute (`s-maxage=60`), else five.
- **The switcher** is league-now's answer, a little longer (`weeks` for football, `days` for a daily sport: ~3 KB at most); no new
  call.
- **A live row** asks the small live read (`/api/sports/now`, A1's) every 15 s only while it's on screen and shown live, so a
  Sunday afternoon's list polls the five or six rows you can see, not every game on.

**A league's page, Standings (docs/PLAN-sports-couch.md B1 session 4, 2026-11-22, live 2026-11-22, 56127b49)** asks ESPN
**one new kind of call**, its standings (`site.api.espn.com/apis/v2/sports/<league>/standings?level=3`, verified 2026-11-22: free,
no key, the same unofficial host as the rest):
- **The table** (`GET /api/sports/league/standings?league=`, open signed out, the same for everyone): each group and each team's
  line, read into our shape (`readStandings`, espn.ts: a few numbers a team), ~9 KB a pro league (the NFL's 32 teams; ESPN's raw
  answer is 160 KB, 9 KB gzipped), ~4 KB a soccer table, ~40 KB a college sport (ESPN's raw is 2.6 MB for college football, 6 MB for
  men's college basketball). **Cached in `sports_cache`** 15 minutes (a final moves it), an hour for a league of more than 100
  teams; the edge keeps each league's answer five minutes for everyone (`s-maxage=300`). So ESPN is asked at most four times an hour
  a league, and only while someone looks; one cache row a league (~9 KB). The teams' colours come from the league's team list,
  already cached a week. Asked once a visit to a league's Standings (React Query keeps it five minutes). Nothing polled.

**A league's Players tab and a pick's numbers (docs/PLAN-player-stats.md Phase 1, 2026-11-30; live since 4afc4d44, its stretches since the next push)**
ask ESPN **two new kinds of call**, its by-athlete statistics and an athlete's game log (`site.web.api.espn.com/apis/common/v3/sports/
<league>/statistics/byathlete?category=&seasontype=2&limit=1000` and `.../athletes/<id>/gamelog`, verified 2026-11-30: free, no key,
the same unofficial host):
- **The league's leaders** (`GET /api/sports/league/players?league=`, open signed out, the same for everyone with the same `hide`):
  every player's regular season in the sport's own stat keys (`readLeaders`, espn.ts; each sport's field map in
  src/lib/sports/leaders.ts). Only sports mapped: the NFL (three asks: offense, defense, special teams, ~25 MB raw, ~1 MB gzipped on
  the wire), the NBA (one, ~6 MB raw) and the MLB (two, ~21 MB raw); read into ~490 KB (the NFL's ~1,700 players; ~170 KB the NBA,
  ~450 KB the MLB). **Cached in `sports_cache`** 3 hours, one row a league, and the answer before it kept a week as
  `leaders-before` (so someone hiding a game that began since still gets the numbers from before it): two rows a league, ~1 MB the
  NFL. The phone's answer is ~52 KB brotli; the edge keeps it ten minutes, React Query ten minutes. So ESPN is asked at most eight
  times a day a league, and only while someone looks. Nothing polled.
  **Hockey too since 2026-12-21** (lane 6 part 59: `HOCKEY_LEADERS`): one ask, ~6 MB raw, 916 players, read at most every 3 hours and only
  when someone opens a hockey draft, a picker or its Players tab.
- **A player's games** (`GET /api/sports/league/player?league=&athlete=`): one game log (~70-100 KB raw, a few KB read), **cached in
  `sports_cache`** 3 hours, one row a player opened; asked when their page opens. Our own kept finals (`sports_events.lines`) replace
  the log's line for a game we keep.
- **A stretch** (`&span=w1|w4` for a calendar of weeks, `d7|d15|d30` for one of days; the user's ask, 2026-11-30): ESPN's leaders are
  the season's only, so a stretch is counted from **our own kept finals**: its regular-season finals (the month scoreboards, already
  cached) are stored in `sports_events` (`storeEvents`) whether or not a season links them, and those without a box score kept yet
  are read **after the answer** (`after()`, the route's `maxDuration` 300; finals.ts `saveFinals({ only, max: 120 })`, 120 a run,
  one at a time across the app by a `filling:<provider>:<league>` row in `sports_cache` held three minutes). The phone asks again
  every 4 s while `filling` (at most 45 times: three minutes); a stretch still filling isn't edge-cached. **Any span** (2026-11-30
  evening: `w<a>-<b>` weeks, `d<YYYYMMDD>-<YYYYMMDD>` days, the phone's two-thumb range) costs the same per game: a span of most of
  a season reads the season's finals once (the NFL's ~190 to date, two runs; the NBA's ~250, three), then never again. Each game is read once for everyone and
  kept for good (corrections re-read on finals.ts's own clock). **Neon:** every final of a league someone opens a stretch of,
  ~430 bytes a row plus its lines (3-7 KB a game): the NFL's 272 ~1.5 MB a season, the NBA's 1,230 ~4 MB, the MLB's 2,430 ~10 MB, the
  NHL's 1,312 ~7 MB; ~25 MB a season with every mapped league opened, against the 1 GB plan (39 MB used, 2026-11-30). **ESPN:** one
  summary call a game, once: Last 4 weeks of the NFL is ~64 calls the first time anyone opens it, Last 30 days of the NBA ~210
  (four runs of 60, the phone asking again meanwhile). Nothing polled.

**Rivalries (docs/PLAN-sports-couch.md C1)** ask nothing any more: the card and its read (`/api/sports/rivalry`) went on 2026-12-23, unseen
since the league page's redesign.

**A fan's call and I'm watching (docs/PLAN-sports-couch.md C2, 2026-11-22, merged and live 2026-11-23)** ask ESPN nothing new. `GET
/api/sports/calls?couch=&league=&teams=` (the couch's call and rivalry games this season and their winner picks: two small queries; the
finals from each asked team's season schedule, the provider's cached read the couch's table already makes, sixteen teams at most), once
when This week or a team's page opens and after a pick; never edge-kept. A pick (`POST`) is one answer, and a fan's first call on a game
starts its game on the team's season (Play the next game's path). No push. `GET /api/sports/watching?couch=&league=` (one indexed query,
the last day's rows) when This week, a team's page or a game's sheet opens, and **every two minutes while one stays open** (so a mark
made on another phone shows during a game); `POST` one row. **Migration 0451** (`sports_watching`: a row a person, couch and game; a
few a person a week, nothing sweeps them: the read takes the last day's).

**Solo: your calls and the season call (docs/PLAN-sports-couch.md C4, 2026-11-23, merged and live 2026-11-23)** asks ESPN nothing new. `GET
/api/sports/own?league=&teams=` (your own calls and season-call games in the league, a few indexed queries, and each asked team's season
schedule: the provider's cached read C2's calls already make, eight teams at most) when a team's page, This week or a solo Games tab opens;
never edge-kept, never polled. `POST` makes your call (the first starts your calls: one league, as any game) or the season call (one
league a fan a team a season). The home's moves read adds nothing (your calls' move words come from its name). A sport's game started on
no couch is your own (a draft with computer players included): an ordinary league, `leagues.solo = 'own'`. **Migration 0453** (widens
`leagues.solo`'s check; no new table).

**A victory lap (docs/PLAN-sports-couch.md C3, 2026-11-23, merged and live 2026-11-23)** asks ESPN nothing new. `GET /api/sports/laps?couch=&league=&teams=`
(your open laps: each of your couch teams' last final from its season schedule, the provider's cached read C2's calls already make, eight
teams at most; and the couch's laps, one indexed query) when This week opens and when a final game's sheet opens; never edge-kept, never
polled. `POST` posts one room message (no push) and one row, or one row for Not this time; `DELETE` removes the message. The hub's read
adds one indexed query (the couch's laps of the last two weeks, twelve at most). GIFs are KLIPY's, through `/api/gifs` as every GIF is
(the picker's searches are edge-kept an hour). **Migration 0452** (`sports_laps`: a row a fan a win at most, a few a person a week).

**A game's sheet (docs/PLAN-sports-couch.md B4, 2026-11-22, merged and live 2026-11-23)** asks ESPN nothing new. One small read of ours:
`GET /api/sports/game/seasons?league=&event=` (the seasons a real game is in, from `season_events`; a few rows; the same for everyone,
edge-kept a minute), asked once when a game's sheet opens. Everything else is reads the screens already make (the team's schedule,
the couch's games and teams, the one-day week read, the sport's rail, the room's counts).

**A team's page (docs/PLAN-sports-couch.md B2, 2026-11-22, merged and live 2026-11-23)** asks ESPN **nothing new**: the team's schedule read (the
old team sheet's, cached as it was), the league's standings read above for the team's place (only once results may show; one
cached answer a league), league-now's weeks for football's bye (cached), and the league's one-day week read for the game on now's
clock and line (Scores' read, edge-kept a minute while a game is on). A live game on the page polls the small live read only while
it's on screen, as on Scores. No new route, no migration.

**A league's page, Chat (docs/PLAN-sports-couch.md B1 session 5, 2026-11-22, live 2026-11-22, 56127b49)** asks ESPN
nothing; it's Neon only, as the show's Chat is:
- **The room** (`/api/sports/league/chat?league=&couch=`, signed in, couch members): rows in `chat_messages` (migration 0314: a
  room's are keyed by couch and league, a thread's carry the game's id, start and name, ~100 bytes more than a show chat's message)
  and `league_chat_reads` (one small row a person a couch a league). **Polled every 5 s while the tab is open**, as the show's Chat:
  each poll sends the version it has and an unchanged room answers 32 characters (an md5 worked out in the database over one
  indexed range, `idx_chat_messages_league_room`). The tab's badge reads every 30 s while any of the league's tabs is open.
  So per person with the tab open: one tiny indexed read every 5 s, the same as a show's Chat (Neon's compute while someone
  chats, not a new always-on cost).
- **Pushes:** one per message to the couch's members who follow the league (league_follows), through the push sender already in
  use; nothing scheduled. No new external call.

**League art (docs/PLAN-sports-couch.md A2b, 2026-11-23, live 4e26b302)** asks ESPN nothing:
- **The art's state** (`GET /api/me/league-art?couch=`, private, no-store): your choices, your pictures' versions and the
  couch's picks, ~100-400 bytes, three small queries. Once a hub load (React Query keeps it five minutes) and on a league's page.
- **A person's own picture** (`GET /api/people/[userId]/league-art?league=&v=`): 100-250 KB once per picture and version, kept by
  the browser for good (`private, max-age=31536000, immutable`); never through a shared cache. Stored in Postgres
  (`league_art_pictures`, at most 400 KB each, one a person a league): a couch where everyone uploads one for each of three
  leagues is a few MB.
- **The app's own photos** are static files (`public/art/generated/league/*.webp`, 7-67 KB), served by the CDN.

**The league card in Your shows (docs/PLAN-sports-couch.md A2, 2026-11-22, live 2026-11-22, 56127b49)** asks ESPN nothing
new either:
- **A league's now** (`GET /api/sports/league/now?league=`, open signed out): its week ("Week 12"), or the off-season and when
  it's back, ~250 bytes, from the league's calendar that a slate already reads (the bare scoreboard and the core's season types,
  4-5 calls a league, **cached a day** in `sports_cache`, ~10 KB a league). The hub asks it once a hub load for each league you
  follow a team in or play in (React Query keeps it 30 minutes); the edge keeps each league's answer ten minutes for everyone
  (`s-maxage=600`), so it's at most one invocation per league per ten minutes per edge region, and ESPN at most once a league a
  day. Nothing polled.
- **Your games** (`/api/sports/mine`, above) also returns the sports seasons your games and your couches' games are on, each with
  its league: one more small indexed Neon read (memberships and couch games joined to their seasons' shows), ~0.1 KB a season.
- **The week** it reads is the strip's own (the same query, so no second call unless you play in a league none of your teams is
  in and none of its games is near); a league whose teams have nothing left in it
  reads the week after, the strip's later read.
wakes nothing new: it runs inside the same daily listings job. It refills each sports season with a game near now once a day (at
most 10 seasons a run: a roster call per linked team, cached a day and shared by a league's seasons, so about 32 calls a day for
the NFL however many seasons follow it), so signings, trades and each player's injury arrive (the same roster calls; `season_cast.injury`,
migration 0310); and it reads each kept final again for a correction, about
a day after it was kept and once before the next game of a season linking it (a summary call per game, twice: an NFL week about
30 calls), a final with nothing readable every six hours until it reads. Neon: three columns on `sports_events` (migration 0309),
an update a re-read, and the cast fill's writes as before.
**Finding a game by team (track L, L7, migration 0303; merged and live 2026-11-07; no screen calls it yet)** polls nothing
and wakes nothing of its own: three routes, asked only when someone searches, opens a team or adds. **Search** (`/api/sports/search`,
open signed out, edge-cached an hour per query) matches the words against each team sport's league team list, read from ESPN's
`/teams` (one call a league a week: 9 leagues, the NFL's, MLB's, the NBA's, the WNBA's, the NHL's and college football's, baseball's
and both basketballs'; plus any league a matchup's been made in), kept trimmed in `sports_cache` (~5 KB a pro league, college
football's 762 teams ~130 KB, men's college basketball's 362 ~64 KB; ~340 KB all told) and held in a warm server's memory 10 minutes,
so a search reads them from Neon at most once in 10 minutes per instance; ESPN's own search only when no list has the words (a week
per query, as before); and the first three teams' and a matchup's next game from their schedules (each cached 12 hours: up to
4 rows read, ~13 KB an NFL team's to ~100 KB an MLB team's 162 games). **A team's schedule** (`/api/sports/schedule`, edge-cached
10 minutes) is its schedule now and its other stage (regular season or postseason) besides: 1-3 calls, cached 12 hours, and one
query for the seasons already made for its games. **A game's matchup** (`/api/sports/matchup`, since 2026-12-06, the week's picks'
Matchup and a game's sheet; open signed out, edge-cached 10 minutes per game) is the two teams' schedules (as above, cached 12
hours), their two rosters with injuries (cached a day: the roster calls a season's cast already makes) and one query for the game's
line (`sports_events.odds`); read only when someone opens a game's matchup, so ESPN sees no new kind of call. Before an NFL or college
football game it reads the game's summary too (2026-12-21: who each "Most passing yards?" is between, `src/lib/sports/ask-people.ts`), the
live proxy's kept copy where it's under five minutes old, so an ask of ESPN a game per five minutes at most, whoever looks (an answer that
starts a question asks for the newest, as before); with nobody projected and a season's leader ruled out, the league's leaders (cached
three hours). An edge would keep that answer a minute. **Who plays in it** (2026-12-22: each team's Players sheet, who starts, the bench,
who's out; `src/lib/sports/players-sheet.ts`) comes with the same read, from two new kinds of ask, football's only, each kept in
`sports_cache` and shared by every viewer: a team's **depth chart** (site.api's, else site.web.api's, `/teams/{id}/depthcharts`: ~220 KB
raw, ~5 KB kept 6 hours, whichever of its games is opened) and a team's **own list for the game** (the core's
`/events/{id}/competitions/{id}/competitors/{team}/roster`: ~28 KB raw, ~11 KB kept), asked only from an hour before kickoff: every 2
minutes at most until it says who started (a 404 until ESPN has it), then once a day, and once more when the game's final. So a game
costs ESPN two depth charts per six hours, and from an hour before it two lists per two minutes, however many look, and only while someone
does. Basketball's and baseball's starters are in the game's summary, which every team sport's matchup now reads as football's did (the
live proxy's kept copy under five minutes old: the game's page asks for it anyway, so a new ask only from the week's picks). None of it
holds the answer up: half a second past the rest and it goes without, and that phone asks again 4 seconds later, twice at most, when it's
kept. The answer is ~10% bigger (an NFL game's 6.6 KB gzipped). **Adding** (`/api/sports/add`, signed in, ten new ones a person a day, finding
one already made free) makes a matchup as before (a game, a series, their meetings: up to 30 games), or a team's whole regular season
(up to 200: an MLB team's 162, ~162 rows each in `season_episodes`, `season_events` and `sports_events`, ~120 KB, and its cast from
every opponent's roster, ~30 roster calls cached a day, ~780 people ~200 KB on `season_cast`); a game already played is never asked
for its line then (no summary per game), so a whole season costs ESPN the schedule, the week's scoreboards and the rosters.
**A league's slate (track L, L8, migration 0304; merged and live 2026-11-07; no screen calls it yet)** polls
nothing and wakes nothing of its own. A slate is a season of a whole league's games, several an episode (a day's, a week's, a
soccer round's), shared by everyone who asks for it (`sports_slates`, ~200 bytes plus its episodes' windows, ~30 bytes each: a
day-by-day MLB season's 186 ~6 KB). Made from **ESPN's calendar** (two new kinds of call: the league's bare scoreboard, its season
and its days or weeks, and the core's season types, its stages' bounds, one call each, 4-5 a league; cached a day, ~10 KB of cache
row for the NBA's 174 days), its episodes made at once (`season_episodes`: 18 for the NFL, ~25 weeks or ~165 days for the NBA, 38
rounds for the Premier League). Its games are linked as they near, from the same day's scoreboards the daily listings job reads
for every linked game (three days back to eight ahead: up to 12 calls a league a day, cached an hour, shared with every other season
of the league), so a whole league's season costs its games' rows only as they come: an MLB season's ~2,430 games end up as ~2,430
rows each in `season_events` (~250 bytes) and `sports_events` (~430 bytes), ~1.7 MB over the season; the NFL's 272 ~190 KB. A soccer
league's rounds need every fixture at once: **a month's scoreboard** (a third new kind of call, `dates=YYYYMM`, ~0.45 MB of ESPN's
answer for the Premier League, kept trimmed ~40 KB of cache row, 30 days once the month's over), ten a season, once. Its people are
the linked teams' rosters (a roster call a team, cached a day: ~30 for a pro league, ~450-1,700 people on `season_cast`, ~120-450
KB). The Players tab's lines are now a game each (`game_lines.event_id`: a week's or a doubleheader's games apart), no more rows than
before per game. **Found and added (L8 part 2)** through routes, asked only when someone searches, opens a league or adds: the search
(`/api/sports/search`, as above) also names the leagues its words fit, from the team lists it already reads (no call), else from ESPN's
own search's answer it already asks when no list has the words (its leagues, each team sport's named from its league's team list: a
`/teams` call a league found, a week in the cache, up to 5 a search). **A league's slates** (`/api/sports/league`, new, open signed
out, edge-cached 10 minutes) reads the league's calendar (cached a day, as making one does) and one query for the slates already made;
a soccer league's rounds are counted from its fixtures (the month scoreboards a round slate reads anyway: ten a season, cached as
above), only while its round slate isn't made; a tour's league asks nothing. **Adding** one (`/api/sports/add` with `{ league, slate }`,
signed in) makes or finds it as above and follows it, under the same ten new ones a person a day as matchups (one count for both:
`sports_slates.made_by` beside `sports_matchups.made_by`).
**A team game's counts at its final (track L, L3 part 1, migration 0301; merged and live 2026-11-07)** poll nothing and
wake nothing of their own. Once a linked team game is final, its summary is read once more into everyone's counts in the sport's
keys (`sports_events.lines` and `people`, 3-7 KB a game: the NBA's 3 KB, the NFL's 5 KB, the NHL's 5 KB), kept with the game for
good and never asked again (one ESPN call a game, the same summary the box score reads; cached a day in `sports_cache` too, ~the
same size). Asked by the daily listings job for the games it sees final (at most 60 a run) and by a season's stats fill when it reads
a game as final. A game scored by stats and the questions a sport's game settles read them from Neon (one query a league read,
only for a game that asks one). Since L3 part 2 (the engine's hook, no migration) a game scored by stats has them stamped on every
read of its league (the league poll's every 15 s included: `sports/score.ts` stampStats), so each server instance keeps the last
stamp per league and asks Neon only for a 32-byte fingerprint of the season's kept finals and cast on a read (one small query, two
the first time an instance sees the season), reading the finals themselves (3-7 KB a game kept) only when one more is kept or the
cast changes. Since L3 part 2c a game of questions a sport's game settles (pick'em, pick a few) is stamped the same way, with
only which episodes' games are final (the same fingerprint query on a read; its grading reads the games as before). Since L3 part
2e squares are stamped the same way (each final game's score and periods, from the same cached read; each locked episode's digits an
HMAC on the server, no query), the league keeping its deal and each episode's digits (~100 bytes each) at the next write (a read
when they're due writes once, as a due draw does). A bracket question's answers and its questions' view read the draw as listed:
the kept card once it's final, else the provider's card (one cached ESPN call, an hour until it's final: the same board the finals
read), one query for the episode's event and cast a read. Nothing new is stored but the squares in the league; a show's league asks
nothing.
**A field's and a card's final (track L, L3 part 3, migration 0302; merged and live 2026-11-07)**, kept the same way: once a
linked golf tournament, race weekend, tennis event or fight card is final, the server asks the calls the phone's poller makes for
it, once (`src/lib/server/sports/espn.ts` eventFinal, through `live-event.ts`'s feeds): golf's board and leaderboard (2 calls); a
race weekend's board and its core's lists and statistics (~135 calls an F1 weekend, ~47 a NASCAR Cup race, ~36 IndyCar's; ~5 s,
each round's calls together); a tennis event's board (1 call); a card's board and FightCenter, its rounds, each bout's plays and
each fighter's statistics (~36 calls a 12-bout UFC card). Kept with the event for good (`sports_events.lines`, `people` and `shape`:
golf ~29 KB, an F1 weekend ~5.5 KB, a NASCAR race ~9 KB, a UFC card ~11 KB, a WTA 500 ~40 KB, a Grand Slam's draws ~240 KB: the
US Open's 625 matches with qualifying and doubles, each kept as its sides, sets and winner only, and since L4 part 2 a main-draw
match's round, ~5.5 KB more a Grand Slam, for a bracket; a team game's `shape` is its periods' ends since L4 part 2, for squares:
~100 bytes a basketball or football game, ~160 an MLB game's nine innings; and a soccer match level after a penalty shootout its
shootout score, a few bytes, L4 part 1a), and cached a day in `sports_cache`
(the same size). To know when it's final, the daily listings job now also reads the first day's scoreboard of each linked field's or
card's event the app reads, for 16 days from its start (a Grand Slam's fortnight; one call per league and day, cached as before).
At most 10 fields or cards a run; one whose later call ESPN fails is asked whole again the next run. Nothing polls, nothing new
wakes Neon.
**Live games, asked by the app (since 2026-11-15; the user: "make sure it's polled by the app, not the client, that way we can
control polling as to not get rate limited").** A phone's poller (`src/lib/sports/live.ts`, `live-event.ts`) asks our route,
`/api/sports/live/{site|core|web}/<ESPN's path>` (`src/lib/server/sports/live-proxy.ts`), never ESPN. The route passes only a
live game's addresses (a summary, a board, golf's leaderboard, a race's competitors, a card's fight center), cuts a summary to
what the readers read, and is the only thing that asks ESPN live: Vercel's edge keeps each answer 5 s (`s-maxage=5`,
`stale-while-revalidate`; 5 minutes once a game is over or not begun), and behind it each server instance asks ESPN at most once
per address every 4 s, one ask at a time; when ESPN fails, the last answer is served marked stale. **Since 2026-11-29 (the user:
"We can be much more frequent", while there are few of us; it was 15 s):** a phone watching live, or less than 2 minutes behind,
asks every 5 s; one further behind every 30 s (every play up to their moment is on the phone already); none in the background.
The rhythms are constants: `src/lib/sports/live.ts` EVERY_MS and BEHIND_EVERY_MS, and the edge's in `live-proxy.ts`.
**Cost:** ESPN sees about 720 calls an hour a game per edge region, whatever the number watching; Vercel ~720 function
invocations an hour a game a region (of Hobby's 1M a month); every phone's ask a CDN request (720 an hour a phone live, 120
behind: ten phones live for an NFL game's 3h15m are ~23,400 of Hobby's 1M); and every answer's bytes are Vercel's Fast Data
Transfer, where before the proxy they went from ESPN to the phone: measured on Patriots vs Lions in its second quarter
(2026-11-15), a summary cut to 198 KB from ESPN's 277 KB, **19 KB gzipped against ESPN's 30 KB**, so an estimated **~45 MB of
Vercel's transfer a phone an NFL game watched live** (~20 MB at the old 15 s; its drives, every play, are two thirds of it; the
recording below measures the whole game). The phone's data doesn't matter (the user); Vercel's transfer does: slow it down here
(or send only what's new) when there are many of us. Nothing in Neon. Recorded through the route for designing
the live screen: `node scripts/dev-test/record-espn-live.js --base=http://localhost:3000/api/sports/live/site ...`, into the
ignored `.ui-atlas/fixtures/espn-live/`.
**Before (L2, merged 2026-11-07, no screen used it):** the phone asked ESPN's summary itself (`src/lib/sports/live.ts`): once when the page opens, then from
the game's start every 15 s (±10%) while it's on and the screen is visible, never while hidden, backing off to 5 minutes while ESPN
fails, and not after the final; a later watch of a finished game asks once. Live points are worked out on the phone, so nothing
reaches our server or Neon while a game is live (no invocations, no wakers, no writes); the final box score is saved once, as
before (`game_lines`). **ESPN's side:** 240 calls an hour for each phone watching (its CDN caches the summary 1-7 s, so a couch's
phones mostly share an answer). **A phone's data:** every answer is the whole summary (ESPN sends no ETag, so no 304s), 45-80 KB
over the wire for a finished game (measured 2026-10-28: NBA 49, NHL 45, NFL 53, MLB 80 KB; 0.5-1 MB unzipped), growing from a few
KB at the start, so an estimated **15-30 MB a game** watched live with the screen on (`scripts/dev-test/record-espn-live.js`
measures a real game). **Measured live** (L5 part 1, 2026-10-28, two cup ties through extra time and their shootouts): a soccer
answer is 21-29 KB over the wire (260-350 KB unzipped), so 5-7 MB an hour at 15 s, ~17 MB for a match that goes to extra time.
**And** (L5 part 2b, 2026-10-30, the night of 2026-10-28 recorded every 30 s): an NBA answer 31 KB on average over the wire (7 MB an
hour at 15 s, ~17 MB a game), an NHL answer 28 KB (6 MB an hour), **an MLB answer 55 KB** (39-71: every pitch; 13 MB an hour, **~40 MB
for a three-hour game**, past the estimate). ESPN answers browsers (`Access-Control-Allow-Origin: *`) but its CDN refuses a headless browser's user
agent, so a person's own browser is the real check (`scripts/dev-test/check-espn-browser.js`'s header). **If ESPN ever stops
answering phones**, the fallback (not built; its shape in the plan's L2 As built) is one Vercel route forwarding the summary with
`s-maxage=15`, so Vercel's CDN shares one ESPN call per game every 15 s per region: ~240 function invocations an hour a game a
region; every phone's ask a CDN request (240 an hour a phone: 10 phones for 3 hours is 7,200 of Hobby's 1M a month); and its
bytes Vercel's Fast Data Transfer (trimmed to what the readers read, ~5x smaller: a few MB a phone a game; check Hobby's
allowance on vercel.com/pricing). Still nothing in Neon.
**Measured live, the weekend of 2026-10-30** (every answer every 30 s; compared 2026-11-05): college football 30-31 KB an answer
over the wire (7 MB an hour at 15 s), the NFL 38 KB (9 MB), the WNBA 35 KB (8 MB). **Fields and draws** (L2 part 2: the phone's
poller for an event, `src/lib/sports/live-event.ts`, as untimed as ESPN's answers; no screen uses it yet, U1): **golf** asks the
event's board and leaderboard every minute while a round's on (33 KB over the wire together, 576 KB unzipped: 2 MB an hour; 120
calls an hour a phone), until the next tee time between rounds; **tennis** the event's board every 30 s while a match is on (12
KB, ~150 KB unzipped: 1.5 MB an hour; 120 calls an hour), until the next listed start between, every 10 minutes at most;
**racing** (L2 part 2b) the weekend's board every 30 s while a session's on (2-4 KB over the wire, ~12 KB unzipped: up to 0.5 MB
an hour; 120 calls), and from ESPN's core API (`sports.core.api.espn.com`, CORS `*`) a race's or a sprint's list once from its
start, for the grid (1.2 KB F1's, 2.2 KB NASCAR's), and qualifying's, a sprint's and a race's statistics once it's over (F1: 22
drivers' statistics, 0.7 KB each, and statuses, 0.2 KB: 44 calls, ~20 KB; NASCAR: the winner's, 0.9 KB, every 10 minutes until
ESPN fills them in after the race, then everyone's, ~36 calls and 33 KB): about 140 core calls an F1 weekend, ~60 KB; **a fight
card** (L2 part 2b) its board and FightCenter (`site.web.api.espn.com`, CORS `*`) every 30 s while a bout's on or between bouts
(23 KB over the wire together, ~250 KB unzipped: 2.7 MB an hour, 16 MB over a 6-hour card; 240 calls an hour), and from the core
the card's rounds once (3.3 KB), the plays of the bout on each ask (1-1.3 KB: ~150 KB an hour) and each fighter's statistics
once the bout's settled (1.4 KB each, ~35 KB a 12-bout card). Nothing on Vercel or Neon either, the same fallback if ESPN stops
answering phones (it would forward the core's and the web API's calls too).

**All of TV and the daily listings job (new design, step 11 part 2)** poll nothing and wake nothing of their own. **The job**
(`src/lib/server/tv-listings.ts`) runs at most once an Eastern day, after the answer of a bot clock call
(`/api/cron/bot-research`) that ran no bot job (`after()`, so it never holds up a run or the VM): the VM calls at least every
six hours and each call has woken Neon already, so the job adds ~10-30 s of queries to a compute that's awake anyway (it
stays up 5 minutes after the last query either way). Its TVmaze calls: 16 for the week (`/schedule?country=US` and
`/schedule/web` for eight days), one `/updates/shows` (`since=day`, or `week` when its last upkeep was over 23 hours ago,
keeping only shows changed since: runs are once an Eastern day on six-hourly calls, so up to ~30 hours apart), then one per listing show TVmaze says changed and one per
season it reads again or makes (capped at 40 shows a run), and one per show here linked by name: ~20 a day today, spaced
0.7 s apart. A failed day keeps its old rows and the job tries again an hour on (at the clock's next call); its last run is
`app_settings 'listings'`. **`tv_listings`** (migration 0126) holds the evening (5 PM to 3 AM where it airs) and streaming
drops, in English on a US or worldwide service, never the news: measured on a real day (2026-10-27), 55 rows from TVmaze's
203 entries (12 drops), ~320 bytes each, so ~500 rows and ~150-200 KB with its indexes for the nine days it keeps (yesterday
on); each day's rows are replaced when it's read again, so it doesn't grow. It's TV data fetched daily: **not in the
backups**. **The read** (`/api/listings/week`, the guide's Also on) is the same for everyone with nobody's data in it, so
Vercel's edge keeps it an hour (`s-maxage=3600`, served stale while it refreshes): at most one function call and one Neon
read an hour per edge region, whoever opens the hub (~130 KB from Neon each: the nine days; at worst ~100 MB of transfer a
month if someone opens the hub every hour, 2% of the allowance). Each phone reads it once a visit (cached an hour in the
browser; ~25-30 KB gzipped) and leaves out its own shows, the couch's and what it hides. The same job keeps listing seasons
current (a changed show's episodes and status, a new season when announced: a few small writes, a season's rulebook copied
once for a show that's a game) and links shows by name (one `shows` row each). **If the VM stops calling**, the listings go
stale (Also on empties a week later; seasons stop moving on). The backstop is a Vercel cron (Hobby allows one a day) on `GET
/api/cron/listings?run=1`, which runs the job only when today's run hasn't happened: add `vercel.json` with `{"crons":
[{"path": "/api/cron/listings?run=1", "schedule": "0 10 * * *"}]}` (Vercel sends `CRON_SECRET` itself when it's set). It wakes
Neon once a day when nothing else has: ~5 minutes at 0.25 CU, about **0.6 CU-hours a month**. Not set up: the VM calls.

**Planned nights (new design, step 11 part 3)** poll nothing and run nothing on a schedule. A plan is one small row
(`watch_plans`, migration 0127, ~150 bytes) and one per person asked (`watch_plan_people`, ~80 bytes): a couch of four planning
a night a week is a few KB a year. Called-off and past nights stay (the feed reads the last 60 days, Undo needs a called-off
one; nothing removes them, and at this size nothing needs to). Planning one sends **one web push to each person invited**
(free: our own VAPID keys, push-core's `invite` setting), after the answer (`after()`). The hub's home read carries your
couches' nights still to come (one small query; their shows' headers and schedules are mostly read already, else one more
small read for the seasons it hasn't), the hub's feed one more small query, and the plan sheet reads what can be planned
when it opens (`/api/seasons/[id]/plans`: the season's header and schedule, the couch, who watches it, its plans: a few KB).
An answer, a plan or calling one off answers with your couches' plans, put into the cached home, so the home isn't read
again. Backed up with the couch's games (`backup-leagues.js`).

**React with a GIF (2026-11-01, in place of Rate it)** polls nothing and runs nothing on a schedule. A GIF is one row (`episode_gifs`,
migration 0162, ~300 bytes: the GIF's id, KLIPY link, size and title), one per person per episode, changed in place: a couch of four
reacting to every episode of five weekly shows is about a thousand rows a year (~0.3 MB). Posting one sends nothing to anyone (no
push). The reads: the Episodes read's one small query (each episode's count and first three links through your mark); the GIF sheet
and the reveal's slide read their episode when they open (two small queries); the picker's searches are KLIPY's (above, the stack),
edge-cached an hour, and the pictures load from KLIPY's hosts, not through us. Backed up with the couch's games (`backup-leagues.js`).
The paragraph below is Rate it as it was: shelved the same day, its rows kept and no longer read but by Couch points.

**Rate it and the couch verdict (new design, step 12 part 1; shelved 2026-11-01)** poll nothing and run nothing on a schedule. A rating is one small
row (`episode_ratings`, migration 0128, ~100 bytes, ~250 with a take): a couch of four rating every episode of five weekly shows
is about a thousand rows a year (~0.2 MB). Rating sends nothing to anyone (no push). The reads: the Episodes read gains one small
grouped query (each episode's average and count through your mark: a few bytes an episode); the rate sheet reads its episode
when it opens (two small queries); Couch verdicts reads when its page opens (two small grouped queries over your shows); and the
hub's read gains one query for your taste twin, Agree with the couch and the rating accolades, sent from Neon compactly (one row
per person and season with its episodes and stars as one short string, "1:4,2:5": a couch of four with ten shows of twenty
episodes rated is ~5 KB per hub open, where plain rows would be ~50 KB) plus one small query for your marks. Backed up with the
couch's games (`backup-leagues.js`).

**Call it, Weekly Calls and the couch's polls (new design, step 12 part 2)** poll nothing and run nothing on a schedule. A call is
one small row (`episode_calls`, migration 0129, ~120 bytes), two per person per episode: a couch of four calling every episode of
five weekly shows is about 2,000 rows a year (~0.25 MB); what someone says happened on a talk show's call (`episode_call_says`)
~100 bytes; a poll ~400 bytes (`couch_polls`, its options as JSON: ~1.5 KB for a cast poll of 18) and a vote ~100 bytes
(`couch_poll_votes`). Nothing sends a push. The reads: the call sheet reads its episode when it opens (the season's rulebook,
its cast, the accepted results through it and the couch's calls: a few small queries, a few KB), and Tonight's Call it row reads
the next episode's the same way (kept 30 s); a show's Games tab and Tonight read the couch's polls on it (one small query and its
votes); Commercial break's This week only reads when its page opens (for each show you follow with an episode this week, its
rulebook and your calls; the couch's polls). A game that counts calls (a public pool's Who goes home?, Weekly Calls) adds two
small queries to the games read (its players' calls on the season, the season's accepted results), and the hub's read the same
for each Weekly Calls game; the home read adds one small read per Weekly Calls game you play (the next show's questions and
your calls). Grades are never stored: each read works them out from the season's results (or, a talk show's, what the couch
said). Backed up with the couch's games (`backup-leagues.js`).

**Bingo, trivia and Weekly Bingo (new design, step 12 part 3)** poll nothing and run nothing on a schedule. A bingo card is kept
only from its first tick (`bingo_cards`, migration 0130: nine squares as JSON, ~600 bytes), each tick a tiny row (`bingo_marks`,
~40 bytes): a couch of four playing every episode of five weekly shows, ticking five squares each, is about 1,000 cards and
5,000 ticks a year (~0.8 MB). A trivia play is ~300 bytes (`trivia_plays`, one per person, show and week). Nothing sends a push
(Tell the couch is a chat message the person posts). The reads: a bingo row or sheet reads its episode when it opens (the
season's rulebook, your card and ticks, a count of who's playing; once you've seen it the couch's cards and the season's results
or says for that episode: a few small queries, a few KB), kept 30 s, and each tick answers with the card; a tick on a talk show
also re-reads its calls (a tick is a say). Trivia reads when its row or sheet opens: the season's stats facts for at most two of
the show's seasons (season-stats.ts, whose accepted results are kept per server by a fingerprint), and the couch's scores.
**The bingo bank (docs/PLAN-bingo-bank.md, migration 0146)** replaces the rulebook's moments as a card's squares: about 30 short
squares per episode, and a season bank of the same, in `bingo_squares` (~150 bytes a square: ~5 KB an episode, ~70 KB a season of
13; backed up since 2026-12-22, as researched trivia is: a computer player's card is dealt from it). Written by pasting an AI chat's answer on the
admin episode page for now (free, no model call of ours); step 2 adds a bot run per episode (one more ChatGPT ask on the free VM,
like trivia's). A card read now also reads the episode's bank (one small indexed query) and, until you tick, deals from it each
read; a reroll is one upsert. A bank square is settled by the couch's says (the says query bingo already ran for talk shows).
`/api/me/trivia` (Commercial break, and the solo hub's On your own, kept 60 s) works out the round for up to six of your shows
until it has three: at most about a dozen of those stats reads per open, the heaviest new read (a cache per person and week
would make it one; Noticed). Commercial break's This week only adds each show's rulebook and card (two small queries a show).
Weekly Bingo adds two small queries to the games and hub reads (its players' cards and ticks on the season, the results or says
they need). Lines are never stored: each read works them out. All three tables are backed up with the couch's games.

**Watch along (new design, step 13 part 1)** polls only while someone is watching along with its clock running. A reaction is one
small row (`watch_reactions`, migration 0131: ~150 bytes for a quick reaction, ~250-400 for a comment, ~400 for a GIF, which keeps
GIPHY's link, never the picture): a couch of four watching every episode of five weekly shows together and saying something every
minute or so is about 15,000 rows a year (~5 MB; a busy couch could be a few times that). The watch along reads the couch's
reactions between two moments: when it opens or its clock jumps (Set the time, ±10 s), what was said in the 90 s before your clock
plus the pins (each comment's moment, a few bytes each) and the couch's count; then **every 5 s while the clock runs**, only what's
new since the runtime it has read (an unchanged answer is a few hundred bytes). Paused, in an ad break, before you start or with the
tab behind another, it asks nothing. Each poll is a few small queries (the session, your mark, the couch, the reactions by an index
on season, episode, couch and runtime); the season's air times are kept in the server's memory for 30 s rather than read each time.
An hour's episode watched start to finish is ~720 polls (Vercel invocations) and well under 1 MB from Neon, and it keeps Neon awake
while it's open, as an open chat does. Tonight's Watch along card reads once when the show opens (`/api/seasons/[id]/watch`: the
episode to watch along and the couch's count, two small queries). Saying something is one insert (at most 12 in ten seconds,
1,500 an episode, per person). **GIFs** are KLIPY's (GIPHY's until 2026-10-31; the couch chat has them too): the picker asks
`/api/gifs` (what's featured when it opens, then a search as you type, 350 ms after you stop), which our server asks KLIPY once per
search an hour (edge-cached, `s-maxage=3600`), and the pictures load from KLIPY's hosts in the browser (not through us: no Vercel
bandwidth). No push, nothing on a schedule. Backed up with the
couch's games (`backup-leagues.js`).

**Who's on now (new design, step 13 part 2)** adds no poll of its own. Each open watch along's clock is kept in `watch_sessions` (migration
0132; ~250 bytes) with whoever's in it in `watch_session_people` (~120 bytes): one row each per person, episode and couch watched along,
reused when it's opened again, so a couch of four watching every episode of five weekly shows is ~1,000 of each a year (~400 KB). It's
written when the clock starts, pauses, goes to an ad break, moves or closes (a handful of small writes a watch along, a moment after the
last tap), and its heartbeat rides on the running watch along's 5 s read (written only every 15 s or so: most polls just look); paused or
in an ad break, it beats every 20 s for ten minutes at most, then stops, so a phone left paused with its screen kept on can keep Neon
awake ten minutes longer than part 1's nothing, never more. Someone's gone 45 s after their last heartbeat, worked out when read: nothing
sweeps the table and nothing runs on a schedule. Who else is on it now comes back with each of those reads (a few rows, by an index on
the heartbeat), with Tonight's card (when the show opens) and from `/api/couches/[id]/now`, the hub's On now: read when the hub opens
(and when you come back to it after 30 s), never polled, under 1 KB (the last minute's heartbeats on the couch, and each show's header).
Not backed up: a session is a clock and a heartbeat, true for a minute.

**Community scoring (casual backend 3.7, slice 1: PLAN-community-scoring.md)** adds no poll of its own, and nothing yet: watch
along's read carries the couch's draft results only when its poll asks (`rv`, the version it has), and no screen asks until
slice 3. When one does, each 5 s read adds one query returning a row of a few dozen bytes (the results' version: the taps that
have reached you on your clock, the latest change, your marks, research's results for the episode), and the results only when
that version moves: four small queries more (the couch's results with their taps, your marks, research's results, and the events
research answers, kept 30 s a season and only their ids, never the ~30 KB rulebook), ~150 bytes a covered result and ~350 an
open one; once research's results for the episode are in, those nobody scored come too (one a moment, ~150-300 bytes each,
from the rulebook blocks kept 30 s a season and one small query of your marks on them), and the version also counts the segment
ends your clock has passed (still one row). Scoring something is one transaction (a lock per couch and episode, a few small reads,
an insert and an upsert; the season's rulebook blocks kept 30 s a season; a group's win reads the season's groups at the
episode, one small query of its cast and research's changes), at most 12 in ten seconds and 400 an episode, a person. A result is ~270 bytes
with its index (`live_results`, migration 0457), ~200 a person who added it (`live_result_taps`) and ~130 a person who opened or
hid it (`live_result_marks`), and ~130 a research result someone opened or hid (`live_research_marks`, migration 0458, which
also adds five small columns to a result): a couch of four scoring 30 results an episode of five weekly shows is about 2 MB a year. No push,
nothing on a schedule. The live view's game cards (slice 3b) come with the results when they change: your games on the couch
(one small query), each league's state kept 30 s on the server (20-45 KB each, so a couch of three is ~100 KB at most every 30 s,
not every read), worked out on the server (no extra poll), ~150 bytes a player in the answer. Backed up with the couch's games (`backup-leagues.js`): a draft is replaced by research's, but whose
drafts research agreed with is what a scorer's trust would be earned from later. **Score it by stage** (docs/PLAN-watch-along-split.md
W4, 2026-12-04) adds one read when you open a stage's sheet, never on a poll (`GET .../watch/[n]/results?entry=&at=`): the couch's
results with their taps, your marks on them and on research's, research's results and the events it answers (the same small
queries as the results' read, the rulebook and answered events from their 30 s caches), under 1 KB back. No new table or column:
a vote's answer is its slot's text, nobody a result naming no one. **Covered until you say** (W5) adds one read when you tap a covered result (`GET .../results/[id]?at=`): the same small
queries, plus one grouped query of this couch's results in that part on the show's earlier episodes (the usual time), under 300 bytes back.
**Marks for everyone behind** (W6, 2026-12-04; no migration) reads other couches' marks once research's results for the episode are
in, never before: the poll's version gains one subquery (every couch's results on the episode with their taps, grouped by result:
still one row back), and the results' read, the stage read and the tap's read each add one query of the same rows (a few hundred
bytes a result, by `live_results_episode`); only a time leaves the server. The tap's usual time now groups every couch's marks in
that part on the show's earlier episodes (one query, a row an episode and couch). At today's few couches this is nothing; at
hundreds of couches an episode, a kept time a research result (a small table, or a cache per season and episode) would replace
reading every couch's rows on each version move (BACKLOG).

**Watching together (new design, step 13 part 3)** adds one poll, only while someone is in a together watch along with it open and in
front. A planned night's watch along is one session for everyone in it (`watch_sessions` with `plan_id`, migration 0133: four small
columns more on a row that already existed, one session a night); each person in it is a `watch_session_people` row as before. Anyone in it
moving the clock (the "3, 2, 1", a pause, a move, an ad break) is one small UPDATE, 300 ms after their last tap; joining and leaving one
each; a bingo tick by someone in it moves its version on (one more small UPDATE). **The poll:** every 3 s each phone in it asks whether the
session moved: while its clock runs, the reactions read part 1 already makes carries the question (`together=&sv=`), so that read comes every
3 s rather than 5 s; stopped (paused, an ad break, before the "3, 2, 1", the start), a look that answers a few bytes (`{ version }`) until
it has moved, then the session (~1-2 KB). It's the heartbeat too (written every 15 s or so, as part 2's). Stopped and unchanged for ten
minutes it asks every 30 s, and after an hour not at all until someone taps something or comes back to the tab, so a together watch along
left paused with the screen on keeps Neon awake an hour at most, never more. A couch of four watching an hour's episode together is ~1,200
looks each (Vercel invocations) and a megabyte or two from Neon all told (a few hundred bytes a look). A start screen opened before the night is due (15 minutes before a
shared start, the live airing's airtime) doesn't poll. Hearing the people in it at once (rather than 30 s late) is a condition in the
reactions read, not another read. By the numbers' two new accolades (most reactions, most watch alongs) are two small grouped queries
more in the hub's read. Not backed up: as part 2's sessions (a session goes with its night when a restore replaces the night).

**Streaming shows and the rail (new design, step 14 part 1)** add no read, no poll, nothing on a schedule and no table. The rail
under the guide is worked out in the browser from what the hub reads already: the home read (your shows, the couch's, who on the couch
streams each openly, the couch's planned nights) and the hub's On now (`/api/couches/[id]/now`, read when the hub opens, which The couch
is watching already asked for; the solo hub has no couch and doesn't ask). Every season header now carries its drop time
(`show_seasons.drop_at`) and its listing's service (`shows.listing->>'network'`): two short fields more per season in the home, space and
couch reads, a few dozen bytes each. A streaming season is never "on the air" (`schedule.ts upNext`), which only takes things away.

**The fold by progress, first to finish and daily streaming off Also on (new design, step 14 part 2)** poll nothing and run nothing on
a schedule. Migration 0134 adds two columns: `chat_messages.author_seen` (how far a message's author had seen, kept only on a season
watched at its own pace, NULL elsewhere: 4 bytes) and `show_follows.finished_at` (when someone first reached a season's last episode: 8
bytes a follow). Both go in the backups with their tables (`backup-common.js` reads each table's columns as they are): a restored chat
folds the same and the accolade keeps its times. **Posting a message** (`couch-chat.ts placeOf`, then `said-write.ts`) reads a little before it
writes: the season's release and status (one small query, where a weekly season stops), and on a season watched at your own pace your
mark and any watch along you've had open in the last three hours (two or three small queries; a finished weekly season also its
schedule). Messages are typed by people, so it's a handful of reads a day. The open Chat tab's 5 s poll is unchanged when nothing has
moved (32 characters); when something has, its read carries one more small number per message, kept on the server. The hub's read
gains one small query (First to finish: the couch's finishes on streaming seasons you've finished). Daily streaming shows leave Also on
in the browser: the week's read and `tv_listings` are unchanged.

**Your settings and your profile (new design, step 15 part 1)** poll nothing and run nothing on a schedule. Settings and the profile
sheet read your profile when they open (`/api/me/profile`: one small query and one for "since", a few hundred bytes), and an Ask an AI
sheet reads it once to know your AI (kept five minutes). The reminder ask (2026-10-26, `show/remind.tsx`) reads it the same way, only
while this phone isn't getting notifications: after a save in Your moves until it has asked once on that phone, and on Tonight while its row
could show; nothing else (what it has asked is kept on the phone). Migration 0135: `user_settings.colour` and `user_settings.ai` (a few bytes each,
backed up with `user_settings`), and **`user_pictures`**: one picture per person who chooses one, made 256 by 256 in the browser (~10-30
KB as a JPEG, refused over 100 KB), so a couch of four with pictures is ~100 KB of Neon storage. Backed up since 2026-12-22. A picture
leaves Neon only through `GET /api/people/[id]/picture?v=<version>`, which the browser
keeps for good (`private, max-age=31536000, immutable`; a new picture is a new version): one read of ~10-30 KB per person, version and
browser, and only for someone on a couch with them. The home read gains each couch member's chosen colour and picture version (two small
columns from two LEFT JOINs on tables keyed by person) and one small query for your own. Saving a new name is rare and does a little:
Better Auth's update, one league write per league you play (`withLeagueLock`, renaming your seat) and one UPDATE of your messages'
signature. Rename, Hand it on and a new code are one or two small writes each.

**Notifications by moment (new design, step 15 part 2)** poll nothing and run nothing on a schedule. Every push, from either design and
from the hourly jobs, goes through one sender (`push-core.js sendPush`). **Web pushes are free**: our own VAPID keys, carried by the
browser's push service (Google's for Chrome and Android, Apple's for an installed iPhone app); each is one HTTPS request per device from
the function already handling the write that caused it, after its response (`after()`). What a push costs Neon: one small query for its
readers (their design, time zone, switches, and what they've turned off for this show), then per reader the words' own reads (the spoiler
guard's mark, one or two small queries; for results, which of two keys they have) and one INSERT into the bell, then one query for the
devices. **What pushes now:** everything classic sent, but results once per person however many linked games they play (three games'
results were three pushes, now one), worded per reader; and new: Final scores are in (the full results, the morning after: so at most two
results notices an episode per show), the couch chat on a show the couch only watches and to people on the couch who follow without
playing (on the new design), a poll, a bingo line, a flag settled, a game started and a watch along planned (both rode on classic's invite
push before), someone joining your couch, and a watch along called off. **The call-off waits:** after Call it off, the function stays up
8 s (the toast's Undo is 5 s) before deciding whether to tell anyone: wall time, no CPU, a few a season. **Stored:** `notifications` (the
bell; ~300-500 bytes a row, worded per person, each push's reader gets one whatever their switches say; chat isn't kept): for a couch of
four on two shows, roughly 15-25 notices a person a week, so ~100 rows (~40 KB) a person at the 30-day cap, which is kept by the insert
itself taking that person's older rows; **not backed up** (notices, not the game). `waiver_runs_seen`: one ~60-byte row per person per
waiver run watched; not backed up (a seen mark). `notification_prefs.chat` and `.shows`, `user_settings.tz` and `.notes_read_at`,
`fact_disputes.told_at`: a few bytes each, backed up with their tables. **Reads:** the home read gains one indexed count (the bell's dot)
and writes the phone's time zone only when it changed (as does classic's `/api/me`); the bell reads its list when it opens (up to 50
rows, ~10-20 KB, each row's guard mark from one query for all your seasons) and marks it read with one small write; a show's
Notifications reads one small row when its sheet opens; Settings' moments come with the profile read (one more small query). Tonight's
Waivers ran plate's seen mark comes with the waivers read (one small query), and watching a run is one tiny insert. After it writes, the
season sync reads the bingo cards on the episodes it touched (a few rows) and claims the flags it settled (one UPDATE).

**What your couch sees (new design, step 15 part 3)** polls nothing, runs nothing on a schedule and sends no push. **Stored:** four
booleans on `user_settings` (`share_where`, `share_now`, `share_ratings`, `share_reactions`, migration 0137, on by default): a few bytes
a person, backed up with `user_settings` (a privacy choice has to survive a restore). Trivia's Seen it all is one small `show_follows`
write. **Reads:** the guard checks a person's switch with a lookup by primary key inside the queries that already read their rows
(ratings, reactions, who's on now, the hub's feed and accolades, the chat's marks and reveal lines): index lookups, no more rows or
bytes sent, so the watch along's 5 s poll and the open Chat tab's 5 s poll send what they did. The home read gains one small query
(the couch's people's switches) and each member's mark per show they share (a few bytes a show); the space read the same for its
people. Settings' profile read gains two small queries (your switches; your lines from your follows, latest rating and reactions
count). Trivia's read gains one small query (the show's finished seasons you haven't marked).

**Studio, Earlier messages and Lock it down (new design, step 15 part 4)** add no poll, nothing on a schedule and no push. **Stored:**
`user_settings.theme` (migration 0138: 'night', 'studio' or 'phone', a few bytes a person; backed up with `user_settings`, like the
account's other choices) and each device's copy of it in a `gys_theme` cookie (no database read to draw a page: the boot script reads
the cookie). The home read and GET /api/me read the column with the row they already read and set the cookie only when a device's
differs; saving it is one small UPDATE. Lock it down is a league setting (`settings.lockedDown` in the league's state: no migration),
one league write per game when it's switched. **Earlier messages:** the open Chat tab's read now sends the newest 300 plus one row (to
say there are more); a tap on Earlier messages reads 100 more (~20-30 KB, folded as the rest; never polled); and once someone has read
back, their open chat's 5 s poll asks for everything from the earliest message they've loaded (at most 1,000) instead of the newest
300, with one more tiny EXISTS query. Its `{ unchanged }` answer while nothing moved is the same 32 characters, so the poll's cost only
changes on the reads where the chat changed (a few hundred rows more, ~50-100 KB, only for someone reading far back with it open).

**Vercel invocations** are one per poll: about 10 a minute per open screen (600 an hour); 18 a minute on the
chat page (its 5-second poll replaces the badge's). The new design: 2 a minute on a show space, 12 on its Chat tab,
none on the hub, 14 in a watch along while its clock runs (its own 12, and the 2 of the show space's Chat badge under it), 5 while
it's paused (a beat every 20 s, for ten minutes at most, and the badge's 2); 22 in a together watch along while it's open (its look
every 3 s, carrying the reactions while the clock runs, and the badge's 2), 4 once it's sat stopped ten minutes, 2 after an hour.

**Rough scale, so the first wall is visible:** 100 couches of 4, each person with a screen open 3 hours a week,
is about 5,200 screen-hours a month: ~5 GB of Neon transfer (the free limit) and ~3M Vercel invocations (three
times Hobby's). Polling is the first thing growth hits; see Levers.

**Bot capacity:** each episode needs a quick check (usually 2-4 tries of ~48 s) and two full runs (~2 min each),
so about 5-8 minutes of bot time per show per episode, one at a time. Ten shows ending at the same hour would
push the last one's results about an hour back; a second bot (the PC fallback, or a second free VM) halves that.
A show watched and not played adds one full question an episode, the morning after (2026-12-22, What uses each limit); a week with ten
such shows is about 25 minutes of it, behind everything a person or a schedule asked for.
One tap (new design, step 6c) adds one question per tap: who went home (~48 s) or the full results (~2 min). Results
are shared per season, so an episode needs at most one of each from any couch (a second tap joins the one running),
unless a dispute asks again: the tie-break run (step 6c part 2, off until switched on) is one more full question for an
episode disputed a day, and a show change the couches confirm one rulebook question (~1-3 min). Make it a game (step 10
part 2a) asks once per show anyone sets up: how it works (the rulebook question, ~1-3 min), then who's in it (~1 min; not
asked for a series or a talk show whose cast the TV listing has); at most 5 attempts per person a day, and a second tap
joins the one running.

**Vercel function time (One tap):** the bot is asked after the tap's request has answered (`after()`), so a function
stays alive while it waits, up to the route's 300 s (typically 40-120 s). That's mostly waiting: little Active CPU, but
provisioned memory for the whole wait (about 1 GB × 2 minutes per full-results tap). Make it a game's ask works the same
way, both its questions in one request when they fit in 300 s (else the open page asks for the second in a request of its
own): about 1 GB × 2-4 minutes per show set up.

**Researched trivia (2026-10-26, on the branch)** is one more bot run per episode (`trivia`, a day before the next one airs): its
call to `/api/cron/bot-research` wakes Neon on its own (a different time from the episode night's runs), for the two asks
(~100 s, inside the route's 300 s) and a few small writes. Storage: six short questions an episode (`trivia_questions`, ~3 KB),
flags as people tap Wrong?. Nothing polls: the round is read when the trivia sheet, row or Commercial break opens, as before.

**Show art and cast photos (2026-10-26, on the branch)** polls nothing and adds no wake. The finder (`src/lib/server/show-art.ts`)
runs after the answer (`after()`) when a show is added from the listings or a season made, when Make it a game confirms a
cast, when the desk adds a season or taps Find art and photos, and as part of the daily listings job (which already runs on
the bot clock's calls): at most 6 shows' art, 4 new seasons' posters and 4 seasons' cast photos a day. A show is about 4 TMDB
calls (find, images, season images, season credits), plus 2-3 TVmaze calls when TMDB lacks someone; a sport season is 1
Jolpica call (F1) or up to 30 Wikipedia searches, then 1-2 batched page reads. Storage: a few URLs a show and season
(migration 0139: `shows.tmdb_id/backdrop_url/logo_url/art_by_hand/art_off/art_checked_at`, `show_seasons.art_url/
art_by_hand/tmdb_season/photos_checked_at`), nothing backed up separately (it can all be found again). Every picture is
hotlinked from TMDB's, TVmaze's or Wikimedia's CDN: no Vercel image optimisation, no bytes from Neon. Headers load TMDB's
`w1280` backdrop (~150-250 KB), cards the `w500` poster (~50-80 KB), cast avatars `w185` (~10-15 KB).

**The wall's replays (2026-12-22, on branch `play`, not live; Find › The wall, site admins only)** run when an admin taps "Play every kind", never by
themselves. Neon: one read of a season, as Start a game makes. No AI and no outside service. The server: a process of its own at the lowest
priority, one at a time, 35 to 60 seconds on the PC and so about 2 to 3 minutes there (x 3.2, not measured there), using about 270 MB of the
machine's 1 GB while it runs. About 6.5 MB of files for a season in the release's own folder (`.what-ifs`), gone with that release.

## Levers, cheapest first

1. **Poll less** (free): one combined poll instead of three; stop polling when the window isn't focused (today
   only a hidden tab stops); slow down when nothing has changed for a while; push for the rare events.
2. **Free capacity elsewhere**: the bot clock already runs on the VM; the hourly job could too. Oracle's Always
   Free also offers Arm A1 machines (up to 2 OCPU / 12 GB since 2026-06-15; 4 / 24 before) when the region has capacity: a bigger or second bot.
3. **Neon Launch** (prices from the Neon billing page, 2026-10-24): usage-based, $0.106 per CU-hour and $0.35 per
   GB-month, 500 GB of transfer per project, longer point-in-time restore, and compute can stay awake. At
   today's ~50 CU-hours that's about $5 a month; kept always awake at 0.25 CU, about $19.
4. **Vercel Pro**: $20 per member per month plus usage, and required for any commercial use (Cost by size, below; check
   its inclusions on vercel.com/pricing before deciding).
5. **The bot tiers** (One tap $1 a season, Autopilot $5) are meant to pay for the research they trigger.

## Cost by size (estimate, 2026-10-28)

What the app would cost a month at each size, from the measurements above and the prices of 2026-10-28. "People" means
people who use it in a month. Prices: **Neon Launch** $0.106 a CU-hour and $0.35 a GB-month, no monthly minimum, 500 GB of
transfer, autoscaling (Neon's page via third-party summaries, matching the billing page of 2026-10-24); **Vercel Pro** $20 a
member a month plus usage (third-party summaries disagree on what's included and the overage rates: check vercel.com/pricing
before moving); **Resend** free to 3,000 emails a month. Estimates, not measurements: re-check against real usage at each step.

**The assumptions.** A person with the app open at a show space is 2 Vercel calls a minute, its Chat tab 12, a watch along 14,
a together watch along 22 (Vercel invocations, above). A mix of engaged people (two together watch alongs a week, some
browsing and chat: ~14,000 calls a month) and light ones (scores and picks: ~2,000) averages **~6,000 calls a person a
month**. Neon's compute is 0.25 CU for every hour anything woke it in the previous 5 minutes, more at busy times, so it
follows **how many hours a day someone is on**, not how many people: a handful of people is a few hours a day; a few hundred
spread over evenings and time zones keeps it awake almost all day. Research costs follow the **shows** played, not the
people (an episode is researched once for everyone), so the free bot keeps up far longer than the rest.

| Size | Vercel | Neon | Bot | Email | Domain | A month |
|---|---|---|---|---|---|---|
| Today (one couch) | Hobby, $0 (92K of 1M calls) | Free, $0 (~45 of 100 CU-hours) | free VM | free | ~$1 | **~$1** |
| Small, 10–50 | Hobby, $0 (~60K–300K calls) | Free to ~25 people; by ~50 it's awake 10+ hours a day and nears the 100 CU-hour cap, so Launch at ~$8–13 | free VM | free | ~$1 | **$1–14** |
| Medium, 100–300 | **Pro, $20** (~0.6–1.8M calls: Hobby's 1M runs out around 150–200 people) | Launch, ~$15–40 (awake most of the day, 0.25–0.5 CU) | free VM; a second free VM for spare capacity | free | ~$1 | **$35–60** |
| Large, 500–2,000 | Pro, ~$20–50 (3–12M calls; a little usage on top) | Launch, ~$40–120 (always awake, ~0.5–1.5 CU on average, more on episode nights) | free VMs; ~$0–10 if an API fallback is added | free, or Resend Pro $20 when sign-ups pass 100 a day | ~$1 | **$60–200** |
| Extra large, 2,000+ (say 5,000) | Pro, ~$50–150 (30M+ calls) | ~$150–300 (2–4 CU on average), or a fixed-price Postgres | ~$10–50 (more bots, or an API for the GPT's asks: a game-creation ask is a fraction of a cent on a small model) | Resend Pro $20 | ~$1 | **$250–500+**, unless polling gives way to push first |

**Costs that come with a decision, not with size:**
- **Charging anything** (the bot tiers, ads): Vercel's Hobby is for non-commercial use only, so **Pro ($20) from day one**,
  whatever the size; and TMDB's free key is non-commercial (a licence, or TheTVDB, free under $50k revenue, plus TVmaze).
- **Going private again:** GitHub Actions counts minutes (~720 a month: inside the free 2,000).

**What keeps it low, cheapest first:** the Levers above. Polling is what grows with people: it's both Vercel's calls and Neon's
awake hours. One combined poll, polling only while the window is in front, slowing down when nothing moves, and push for rare
events would roughly halve both, for free. Past ~2,000 people, a realtime push service in place of polling (and caching what
everyone reads) is the bigger saving.

## Rotating the database password

The production connection string lives in two places: the server's settings (`/etc/gys/app.env`, `AUTH_DATABASE_URL`) and the GitHub
Actions secret of the same name (the hourly job). Vercel still has an old copy and is paused: delete it there once this is done. Claude
never handles it: the user does the reset, and it goes from the clipboard straight to the server.
1. Neon › project › Roles › `neondb_owner` › ⋯ › Reset password. The site fails from here until step 2 is done (a minute or two), so do
   them back to back at a quiet time.
2. Copy the new connection string, in the same form as before: direct (connection pooling off) unless the old host had `-pooler`.
   `db/migrate.js` holds a session advisory lock, which a pooled (transaction-mode) connection can't keep. Then, in this repo:
   `powershell -ExecutionPolicy Bypass -File scripts\server\set-setting.ps1 AUTH_DATABASE_URL`. It sends what's on the clipboard to the
   server without showing it, clears the clipboard and restarts the app.
3. Copy it once more: GitHub › Settings › Secrets and variables › Actions › `AUTH_DATABASE_URL` › Update.
4. `bash scripts/server/status.sh`, and open the site. This PC's own copies (a backup's window, an `.env` of a tool) ask for the new one
   the next time they're used.

## How to check usage

- **Neon**: console › project › Overview (compute, storage, history, transfer since the period started);
  Monitoring › Query performance (top queries, but only since the compute last woke). A banner warns near a limit.
- **The server**: `bash scripts/server/status.sh` (health, requests, errors, the certificate) and `bash scripts/server/logs.sh [minutes]`
  (docs/DEPLOY.md). Oracle's console › Compute › Instances for the machine itself.
- **Vercel** (production until 2026-12-17, now paused): dashboard › Usage; Settings › Build and Deployment for the Ignored Build Step. From the terminal: `npx vercel billing usage
  --breakdown daily --json` (or `--group-by project`, `--since`/`--until`), and `npx vercel logs function-invocations --all --since 29m
  --json` for each call's `functionCpuTimeMs` (Hobby keeps 30 minutes; the dashboard's Observability shows 12 hours by route).
- **A read's CPU, locally**: `scripts/dev-test/cpu-cost.js` (its CPU on a production build, a profile, and two builds' answers compared).
- **GitHub**: `gh run list --workflow=reminders-waivers.yml --limit 5` (green hourly; `gh workflow list --all` shows if one
  was disabled); Settings › Billing and plans for minutes once private.
- **The bot clock**: on the VM, `journalctl -u llm-browser-tick -n 20` (one line per call; nothing between).
- **The listings job** (new design, step 11 part 2): `GET /api/cron/listings` with `Authorization: Bearer <CRON_SECRET>` says its
  last run (ok, days read, rows, seasons read again and made, shows linked) and how many listings each day has; `POST` runs it
  now. Vercel's function logs have one `[listings]` line per run.

## Changelog

- **January 2, 2027, 12:45 AM ET, on the standing word (`1437a7be3`, branch `watch-build-2` with a small one for the bot; migrations 0591 and 0592, which each add a table; the rooms' Worker unchanged, a55f4a37): release 5.81, the rest of the watch along.** Nobody was on. 7,007 tests: 7,001 right, 5 left out as always, and one that asked for a new table to be in the check of a deleted account (it is now, and that check was walked: every row of somebody who goes, goes). A tap at the foot scored once and was taken back whole, on a copy of real couches; three leagues' final tables read as before.
  - **Scoring is at the foot of a show's watch along** (1146): the cast's faces, yours first, never moving. Tap one for the six likeliest things, and see what it did to your games, with Undo; "+ Score it" still types one. The yellow button is gone.
  - **Your night and your games:** one line says how many of your games you're winning and who to root for, and opens them all. It takes the place of the chips and the tabs.
  - **The crowd's talk:** one button at the foot turns it on and off, and you can put your face on one of its comments.
  - **A couch's football:** it says how long till the start, a kickoff after a score, every play in our own words, and a friend's question at the top of your games (every sport).
  - **A show's public lobby** is on the same page, with five emoji that are one tap each; everybody else sees them at their own moment.
  - **Our bot, when it's signed out but still answering:** the admins are told once, in words of their own, as they were when it stopped (1256).
  - **Way back:** `rollback.sh`. Scores, places, answers and talk stay; faces put on comments and a lobby's emoji stop showing, and are kept.
- **January 2, 2027, 12:17 AM ET, at the user's word: the bot on the rented server is on its new version** (1256). Signed out, it carries on without an account instead of stopping, and tries again by itself; it says so in its answers and on its own health page. Two of its settings are ours there: the browser's name stays what that machine's really is, and a sign-in is only put aside after about a day of nothing working. The version before is beside it, and putting it back is a copy and a restart.

- **January 1, 2027, 10:12 PM ET, on the standing word (`f277c49d7`, branches `watch-build` (its first part) with `too-late`, `slot-ads`, `awards-small` and `quick-build`; migrations 0590 and 0593, which only add columns; the rooms' Worker unchanged, a55f4a37): release 5.80, the watch along's first part, where you are.** 322 of 322 tests next to what changed, types and lint clean; where you are walked whole on its own package on a copy of the real data, and the release's package looked at at 412 x 760 and 360 x 640.
  - **The watch along of a show and of a couch's game** (1146, 1229, 1230): one page to start, "Any ads in it?" and "How long is it?"; pausing, putting it where your television is, going back, falling asleep and coming back are one sheet with a slider and a mark where you left off. Somebody in the middle of an episode as the site changes keeps their place, its length and their answers.
  - **The talk comes when it should:** the line over it says how late it is and why, with "Too soon?" and, where a copy has none of the airing's ads, "Too late?", two minutes and then one a tap, kept for the next episode (1247).
  - **Reddit's comments on a copy without ads** (1247, 1248): an episode listed by its length without them is taken for the night it was on for; a show on CBS starts at its own length, 43 minutes to the hour; and near the end what's left says how many ads are behind you. Measured on two of Survivor's nights timed by hand against their threads, and 277 other endings: the crowd's first word of who's out comes about a minute after it's read, and never before. It was 5 to 13 minutes behind, and never came at all.
  - **An award night:** what settled a tie is said; while awards are still to come, people are ahead and nobody's won.
  - **Building a release** takes a minute and a half to three, where it was four to eight: TypeScript 7 checks the types first (`scripts/server/types.sh`), and npm's packages and the build's own cache are kept between builds in Docker's volumes `gys-npm-x64` and `gys-next-x64` (`BUILD_CACHE=no` starts from nothing).
  - **Way back:** `rollback.sh`. The release before never reads the new columns; somebody in the middle of an episode says where they are again.

- **January 1, 2027, 9:26 PM ET, on the standing word (`31350c10f`, branches `awards-ballot` and `back-once`; no migration; the rooms' Worker unchanged, a55f4a37): release 5.79, Out of a hat for an award night, and Back out of a reveal.** Types clean; every test of Out of a hat's branch (6,945) before the merge, and the 358 next to what the merge touched after it. On a copy of the couch's own data, the ten Traitors games revealed from Episode 7 to 12 and Survivor 51 from 7 to its end, each night saved; the ballot with six people and Out of a hat with twelve, nothing wrong; every sheet's Back the same as 5.78's.
  - **Out of a hat** (1225): everybody's dealt films from the nominees, and gets a point for every award theirs win. Dealt by a tap, or by itself when the show starts; the same number each, and nothing to know beforehand. In Start a game on an award show, beside Pick the winners.
  - **On every award night:** where everyone is says "Hasn't seen it", "Watching now" or "Seen it", with no episode number. Somebody who deletes their account keeps their place on the ballot, as they did on the show's table. Long names are whole on a ballot with no pictures and on short phones; "That's wrong" goes straight to Who won?; a tie at the end says which award settled it.
  - **Back out of a reveal at your own pace:** after Watch the next episode, Back landed a card early, and the last Back went past the show's page and out of it. Every sheet's Back stands on the same file (`src/new/ui/sheet-history.ts`), so it was walked with the live version beside it.
  - **Way back:** `rollback.sh`; a game played out of a hat then opens as a ballot nobody's picked on, with everybody's films kept (docs/PLAN-award-shows.md, "Out of a hat's release").

- **January 1, 2027, 8:39 PM ET, on the standing word (`973b795fb`, branches `reveal-build-3`, `plays-build`, `questions-build`, `cap-build`, `sip-build`, `questions-sports-build`; migrations 0580, one new table, and 0585, two added columns; the rooms' Worker unchanged, a55f4a37): release 5.78, the new reveal, fairer games, Salary cap, Take a sip as one list, asking in a couch's football watch along, and basketball and hockey in rooms.** Every test at da7f68295: 6,906, of which 6,900 pass and 5 are skipped; `goes-by` failed beside another file on its database and passes alone. On what came after: types, 372 near tests, and the couch's own seasons walked on the package.
  - **The reveal** (1154, 1156, 1178, 1179, 1214, 1217, 1245): after an episode a list of your games, then a card for each one where something happened, you on the left and everybody's beside yours. Somebody who hasn't watched stands in the row with where they've got to and no picks. A reveal loaded again in its first seconds stays open (it closed to Tonight, live until now). Its last page has Back to the show in yellow and the next episode under it, unless a move is due.
  - **Fairer games, new ones only** (1219, 1221, 1222): a bet on "who" pays less once one person keeps doing it; head to head never starts more than half of who's left; each kind of show leads with the three that suit it, and every other kind is still below.
  - **Ask in a couch's football watch along** (1212): what a friend asks comes up at the next break nobody's been asked anything, for everybody at their own place in the game. Nothing from later than where somebody is reaches their phone.
  - **Salary cap** (1113, 1213, 1216): one tile in Start a game, "3 people for $100"; what you paid is what they cost while they're yours, and comes back whole when they go. It takes the place of "Buy and sell" and "On a budget", which aren't offered any more; games already going keep them.
  - **Take a sip** (1130): one plain list for the couch and the night, six things and a rare one, changed by a tap or written by hand. A game that was on turns into the list as somebody opens it.
  - **Basketball and hockey, in rooms and alone** (1212): about 13 questions a game, at the timeouts and the intermissions, with Ask in rooms; their games have lobbies as the NFL's do. Football's is as it was.
  - **Put right:** a football game's ways in wrote over which couch the phone shows (live since December 26). A season's winner is never said to be lost; a way out listed as "Other" says "Out"; somebody with nobody left reads "Nobody left", not "No lineup"; a game nobody scored in says "Nobody scored", with no winner and no page of its own among others.
  - **Way back:** `rollback.sh`; the new table and columns can stay.

- **January 1, 2027, 3:37 PM ET, on the standing word (`d6ee0e666`, branches `awards-ballot`, `reveal-build-2`, `questions-sports-build`; migrations 0575 and 0576, one added column and the words of award shows already there; the rooms' Worker unchanged, a55f4a37): release 5.77, the award shows' ballot, chips as the bet, and small things in every sport's questions.** Types and the whole test set (6,717: 6,711 passed, 5 skipped, one found a missing i on the betting's faces, put in), then types and the 254 tests nearest the late changes, then the package on copies of the live data: the three leagues, a reveal, Start a game, the ballot walked through a night of six, and the betting's own check.
  - **Pick the winners** (1223, 1225, 1231, 1233): an award show's game, a friend's link to it with just a name, somebody in the room with no phone, each winner covered until tapped, the whole night side by side. Nothing that reaches a phone says who was likely before that award's been uncovered there. It shuts as the show starts, by the start time the show has.
  - **An award show never says Episode, finale, premiere, season or cast.**
  - **Betting pools** (1135, 1181): chips are the bet and nothing places them; the free 100 each episode is part of one number ("free chips", never "bonus bets"). Bets made the old way settle as they were made.
  - **Every sport's questions** (1212): a watch along opened again with a question up brings it back; a player with no picture is his number on his team's color.
  - **Way back:** 5.76 scores every ballot as if long shots paid more, and refuses "I've seen it" on an award show with a game on it. So before `rollback.sh`, hide them (docs/PLAN-award-shows.md, "the ballot's way back"): `UPDATE leagues SET deleted_at = '2099-01-01' WHERE settings->'game'->'ask' @> '[{"awards": true}]' AND deleted_at IS NULL;` and undo it on the way forward. The rest needs nothing.

- **January 1, 2027, 1:03 PM ET, on the standing word (`04ffbbace`, branches `questions-sports-build`, `questions-build`, `plays-build`, `cap-build`, `reveal-build`; migration 0570, which only adds; the rooms' Worker first, a55f4a37, was 5f7a281c): release 5.76, hockey's questions, questions anybody can ask in a football room, a guess for whoever forgets, and the reveal's end.** 6,664 tests: 6,658 right, 5 skipped, one timed out on the busy PC and right alone
  - **Hockey's questions** (1212): the NHL, in a couch's watch along, about 13 a game, at television's breaks and the two intermissions. They come with the game's read, so nothing asks our server or ESPN more often. In every sport, how far behind you are is in the clock's button.
  - **Football rooms: anybody can ask** (1212, piece 2): `rooms/` changed (protocol's page 3). A page from before it plays on with no Ask; a public room's old page misses about two questions a game till it's opened again.
  - **Somebody forgets an episode** (1219): in new Three guesses, Confidence picks, Last one standing, One and done and All together, a guess goes in for them once the episode's questions close, on the write that closes them or the first read after. Migration 0570 (`game_answers.guessed`).
  - **New games** (1219): a Betting pool's ticket pays eight times at most, All together gets up to nine hearts on a very long season, and nobody has a place before anything's counted.
  - **The reveal's end** (1210): Watch Episode N is the yellow one, a pick that's due comes before it, and a page loaded again comes back on the card it was on.
  - **Salary cap's page** is in and nobody's offered it yet.
  - **Way back:** rollback.sh alone; the rooms can stay as they are. Games made since still open (110 kinds read by 5.75's code). A guess that's gone in by then reads as that person's own answer until we go forward again.

- **January 1, 2027, 7:00 AM ET, on the standing word (`637016824`, branches `questions-sports-build`, `awards-build`, `plays-build`, `cap-build`; migrations 0563 to 0569, which only add; the same Worker, 5f7a281c): release 5.75, award shows can be added, basketball asks its questions, and bets on a show pay by how likely they are.** All 6,578 tests right (one of them on its own, as it shares its database), types clean, and the pages looked at in the package on a copy of the site.
  - **Award shows** (1223; [PLAN-award-shows.md](PLAN-award-shows.md)): a kind of their own. Added like a show, with their awards, nominees, pictures and chances; the winners are asked for the morning after. Their ballot isn't in yet. Migrations 0563 to 0569: new tables and columns only. What's read from outside: the page of nominees, TMDB's lists and credits for the films and people on it, once as a show is added. `AWARD_NIGHTS=off` stops the page reader.
  - **Basketball's questions** (1212): the NBA, in a couch's watch along, about 13 a game. They come with the game's read, so nothing asks our server or ESPN more often. Football is as it was.
  - **Games on a show, new ones only** (1219, 1221, 1222): a bet pays by how likely it is, hearts make All together about even, Outlast fills up at a merge or halfway, ties are broken by what was played. Bets and questions are worded as guesses.
  - **Salary cap's rules** (1113, 1213, 1216) are in and nobody's offered it: its page comes next.
  - **Way back:** rollback.sh, then the one statement in PLAN-award-shows.md ("Release 5.75's way back"), only if an award show's nominees were being looked up at that moment. The tables can stay.

- **January 1, 2027, 4:23 AM ET, on the standing word (`bda43bcf0`, branches `questions-build`, `h2h-build`, `plays-build`, `sports-ball`; migration 0561, one column; the rooms' Worker `5f7a281c`, which went out first): release 5.74, football asks at every ad break, and head to head is two people.** Types clean; 6,373 of 6,378 tests. Of the other five, one timed out on a busy PC and passes alone, three checks still had the old words and are right now, and one waits for basketball's page. Looked at in its own package, on a copy of the site: home, the three leagues, Start a game on Survivor and on Below Deck, a made-up head to head from its page to its reveal, and a recorded game played alone.
  - **Football's questions** (1126, 796, 1125): one at every ad break, about 18 a game where there were 12, and half of them known within ten minutes. How many is yours: every ad break, the big ones, none. Chips are 5, 10 and 20 and add up, to 40 (80 in the 4th quarter). In a watch along that's live an answer is yours to change till its minute is up. Nobody's named in a public room. Migration 0561: `midgame_call_answers.was`, empty unless somebody changed theirs. No new reads, nothing asks more often, and nothing new is asked of ESPN.
  - **The rooms' Worker** takes the new amounts, and basketball, hockey and baseball when their pages come. The page before this one plays on it exactly as it did.
  - **Head to head** (1163, 1164, 1176, 1193, 1201): the two of you side by side on the game's page, the Games tab, Tonight, the watch along and the reveal. Who somebody starts never leaves the server before you're both watching. A tie in a new league goes to whoever has more points this season.
  - **Start a game** (1219, 1221, 1222): new games only. What a show never has isn't offered (Below Deck: 39 kinds to 17), and the variations that played badly are gone.
  - **Basketball's whose ball after a timeout** (1224), and a travel's a turnover.
  - **Way back:** rollback.sh. The Worker and the column can stay. 5.73 misreads a quick question that was asked on 5.74, in that night's watch along and nowhere else; docs/design-round/football-questions-spec.md, section 9, says what to take out.

- **January 1, 2027, 1:41 AM ET, on the standing word (`1eb534687`, branches `captain`, `watch-safe`, `late-in`; migration 0562, which only adds columns; the same Worker): release 5.73, a captain only if you want one, and nothing told early between friends.** Types clean; 6,297 of 6,303 tests pass, five skipped and one that two tests sharing a database got in the way of (passed by itself).
  - **A captain is something you switch on** (1186, 1215): from Extras, "Captain counts twice", in any team two people can share. No new game has one by itself, and nothing is ever due for it: it's the first of your picks who's playing until you move it. Not in lobbies. No game already going moves.
  - **Secret Traitors isn't offered anywhere** (1165). The one being played finishes as it is.
  - **What a friend says waits till your own copy has passed it** (1208, part 1): what's said, scored, called, polled or sipped at a minute of one person's clock is kept with how long their copy is, and comes out on yours once it has surely gone by. Two people on the same kind of copy go by the minute, as before, and so does everything from before today. Migration 0562: `copy_ms` and `aired_ms`, both empty until said, on `chat_messages`, `live_result_taps`, `show_calls`, `show_call_said`, `night_poll_answers`, `sip_taps` and `watch_sessions`. Two small numbers a row; no new reads, and nothing asks more often.
  - **A game doesn't say it went to overtime before you've got there** (1208, part 2), in Watch from, Where are you?, Jump to live and Welcome back, for football, basketball, hockey and baseball.
  - **A public room can be joined to the last second** (1227): the last three minutes and overtime counted as over.
  - **Way back:** rollback.sh. It doesn't take the columns away, and 5.72 never reads them.

- **December 31 10:56 PM ET, on the standing word (`6d3cc0820`, branches `small-6`, `field-build`, `pace-cuts`, `talk-there`; no database change, the same Worker): release 5.72, the comments are there as you come in, and the football field.** Types clean; 6,255 of 6,261 tests pass, five skipped and one that two tests sharing a database got in the way of (passed by itself).
  - **Reddit's comments are there as you join part way, rejoin or jump** (1199). The phone asked four questions in a row before it drew anything; now it asks two at once, shows lines on their way while they come, and keeps what it last showed for 12 hours (cleared by signing out). A game behind live gets the whole game's comments, not the last three minutes. "No Reddit thread found" and "Reddit isn't answering" are said apart.
    On Reddit's side: a thread's first read costs what it did; the newest are asked for beside the whole thread, not after it. Nothing asks more often than before.
  - **What people said before it starts** (1200): at 0:00, or waiting, the list opens on the last of it, then a line where it began. From the live thread, and where that has fewer than 20, the subreddit's own pre-episode or pregame thread, up to two more reads. Only comments written before the start; never a thread about spoilers, leaks, predictions, betting or polls.
  - **The football field** (1122 to 1124, 1184): the down is by the clock in the team's color, every play paints its word on the grass, each logo stands on the color its team has tonight, and the Saints no longer come out in the other side's color.
  - **On a season that's already out** (1196): teams of players play, from the first episode; and somebody's knocked out once everyone still in has watched that episode. New games only (`settings.cutsWait`); 87 leagues on a copy, 1,931 views, none moved.
  - **Way back:** rollback.sh; nothing is kept in a new shape (a game started after this that knocks people out keeps `cutsWait`, which 5.71 passes over).

- **December 31 9:21 PM ET, on the standing word (`221a56975`, branches `small-stats`, `small-tonight`, `small-talk`, `small-reveal`, `small-watch`, `h2h-build`, `small-5`; no database change, the same Worker): release 5.71, the talk as one list, the reveal's Back, betting all in, who hears, tonight on Home.** 6,201 tests pass
  - **Notifications work again on phones from before December 17** (1084). The server's keys changed with the move, so every phone that had signed up before was refused at every send while its switch said on. Opened now, it signs itself up again and the old address goes. **Watch:** the `push` lines in the app's log; refusals should end as people open it.
  - **Who hears about something made on a show is one rule** (1145, `src/lib/server/who-hears.ts`): people who follow the show or play on it, never somebody behind the episode it's about. What you make says who's told, by name.
  - **The talk in a watch along is one list** (1175, 1142): everything in order of time, it scrolls by itself, and "Back to now" when you've read back.
  - **The phone's Back in the reveal** goes to the list of your games, then a card at a time (1160). Somebody of yours who went home is said to have, in every one of your games (1153).
  - **Betting:** all in ends the sheet, and there are amounts between 100 and everything (1181).
  - **Head to head on a season that's already out** never gave anybody an opponent (1187): at your own pace everybody counts as catching up, and the schedule passed over them. Now everybody's in from the first episode; a later friend comes in from the first one nobody has seen, so no game anybody's seen moves. 87 leagues on a copy, old engine against new: two moved, both deleted ones that had this bug.
  - **Tonight on Home** shows only what a great many people watch (1127, `src/lib/game/tv-picks.ts`): a rating count, the week's most watched, and the award shows; a thin night isn't filled.
  - **A sport's game you start alone is live** (941), like any other sport's game; and where two are level on episodes won, the Games tab says who's ahead on points.
  - **Way back:** rollback.sh; nothing is kept in a new shape. A phone that signed up again stays signed up.

- **December 31 8:02 PM ET, on the standing word (`53b5a96fe`, branch `small-watch`; no database change, the same Worker): release 5.70, the watch along's clock, its start and its end.** 6,153 tests: 6,148 pass, 5 skipped, none fail. Its pages opened in the package on a copy of live first. Somebody was in a watch along when it went out: the restart took 3 seconds, which Caddy holds requests through, and nothing the phone and server say to each other changed.
  - **Starting part way asks where you are first** (1128): nothing starts, and nothing locks, till "Start at 23:10". A start by mistake can be taken back for as long as nothing about the episode has reached that phone; the server allows that only for somebody one behind it (`undoLockFor`, the lock-in route).
  - **The length somebody types is the clock's** (1158, 1119): its bar, its end, and what comes by it. Everything timed to the show's last minutes has reached them by then (`placeAt`).
  - **The end leaves you where you are** (1149): "Episode N ended", "Not over yet?" and See the results; the talk, the questions and Score it stay.
  - **Back as well as on** (1174): a minute or ten seconds either way, and what's after that time is hidden again till you get there.
  - **The way back in is the yellow** (1147): "Rejoin Episode N" with your time, straight in. "I've seen it" still asks, and is never yellow.
  - One time box with its own colons everywhere (1120); no standings before the reveal (1152, 1159); no "Feeling better or worse?" (1151); "Rate Episode N", with the numbers right under it (1150).
  - **Way back:** rollback.sh; nothing is kept in a new shape.

- **December 31 7:30 PM ET, on the user's word ("apply the survivor change as the default scoring (include our added scoring moments)"; `ce7b082aa`, branch `survivor-default`, migration 0560; the same Worker): release 5.69, Season 51's numbers are every Survivor season's.** 6,147 tests: 6,142 pass, 5 skipped, none failed.
  - **One number a moment, chosen by hand, however a game's drafted** (the format in `src/lib/game/formats/survivor.js` and the blocks beside it), and on every list the show has, for the moments that season had. A season's twist of its own is still priced by the app; Australian Survivor and every other show are as they were.
  - **0560** writes the numbers as data and asks for the show's 51 lists to be gone over once by the app itself, with no notice to anybody. On a copy of what's live: 51 lists in 19 s, none failed, nothing in anybody's notifications. On the live site, by hand straight after: 61 s, 7 s, then nothing left; no trouble in the log.
  - **Checked against what was live, game by game** (`golden-copy.js --before-db --totals`, then `--views`): nobody's points or place moves, and all 31 sports games read the same on every screen. In the couch's two Survivor 51 games that don't go by points, a person's page says a found idol is 6, as the third does, where it said 5.
  - **The engine's own tests** count with worths of their own now (`tests/fixtures/steady-points.js`), so a show's numbers can be changed without touching them.
  - **Way back:** rollback.sh for the app. The lists by Neon's history, to before 7:30 PM ET.

- **December 31 7:11 PM ET, on the standing word (`287e6e196`, branch `small-stats`; no database change, the same Worker): release 5.68, the first batch of the notes from the low-token days: stats, people and results.** 6,146 tests: 6,140 pass, 5 skipped, and one that failed on this PC only, its stand-in server given a port nothing can reach (it passes by itself; those six files take their ports from `scripts/dev-test/listen.js` now).
  - **Results that can't be true wait for a person** (1173, `src/lib/game/results-sanity.js`): two people winning a contest one person wins, somebody first and second in it, more jury votes than jurors. What's only unusual (a night far bigger than that person's others) counts, and sits under Worth a look on the desk. Over the 1,743 nights on a copy of what's live: none impossible, 24 worth a look.
  - **Asking about an episode again saves nothing wrong with one tap** (1172): nothing's ticked for you where the new answer disagrees with what's there, both sides are shown, Tell players starts off.
  - **Stats say everything they have** (1169, 1170, 1171), straight bars (1114), the Rejoin bar's teams in the tiles' colours (1121), and "Paused" whole (1182).
  - **Way back:** rollback.sh; nothing is kept in a new shape.

- **December 31 6:43 PM ET, on the user's word ("apply it to the live leagues regardless of point change (no user alerts)"; `240444a6f`, branch `fair-moments`, migration 0559; the Worker as it went up at 5:38 PM): release 5.67, a show's points twice as big, an advantage paid for what it did, and Survivor's finish chosen by hand.** 6,134 tests: 6,129 pass, 5 skipped, none failed; the game's page and its Scoring page looked at in the package at 412, on a copy.
  - **What changed in what scores:** everything a show pays is twice what it was (`src/lib/game/formats/scale.js`; a sport's never), with what's paid beside the moments too: questions, side bets, head starts. A play that saved somebody is 10, one that only cancelled votes 4, one that cancelled nothing 0, told from the votes. Survivor alone: 3 for the final, 3 more for winning, a point a jury vote, nothing for none.
  - **0559** adds one small column to seven tables and asks for every show's list and game to be put in the new points once, by the app itself, with no notice to anybody. On a copy of what's live: 130 lists in 16 s, none failed, nothing in anybody's notifications. On the live site the app's own job was started by hand from the server as soon as the release was up: 62, 61 and 31 seconds, then nothing left (0.9 s). No failure in the log, and nobody notified.
  - **Checked against what was live, game by game** (`scripts/dev-test/golden-copy.js --before-db --totals`, new): of the couch's 14 show games one goes by its own numbers (165, 116 and 90.5 to 124, 92 and 70), three are exactly twice, five the same, five have no points; nobody's place at the end moves. All 31 sports games read the same on every screen.
  - **Way back:** rollback.sh for the app, which reads the new numbers as they are. The numbers themselves only by Neon's history, to before 6:43 PM ET.

- **December 31 5:38 PM ET, on the user's word of December 28 (the Worker only, `9df63148`; no release, no migration): how a football night was played is kept as its room closes, with nothing of who played it.** `KEEP_NIGHTS` is "yes" in `rooms/wrangler.jsonc`.
  - **Before it went up:** nobody in a room for two hours; a whole made-up night on this PC's own rooms with it on, seven people, and none of 99 things they were called or typed was in what was kept (`scripts/dev-test/night-kept.js`); /privacy has said since 5.58 that a room deletes names, avatars and messages.
  - **What it asks of the free day:** one request and one row a night; the desk keeps 500 nights. **To turn it off:** "no", and `npx wrangler deploy` in `rooms/`. The Worker before it is `0dba5e73`.

- **December 30 3:39 PM ET, on the user's yes (`9d83e42af`, branch `fair-moments`, migration 0558; the Worker unchanged): release 5.66, prices from the two studies, and a secret-role show's two sides worth about the same.** Over the study's 20 seasons, per episode, played equally well: 2.20 and 2.23 (before today 1.90 and 2.61). New: a vote for somebody with the role who stayed. What a role's points were for is said by name unless a show keeps its viewers guessing (`viewersGuess`). 0558 asks for every season to be priced again at the bot's next call, the three real Survivor leagues' season held out. The first full run had three failures: the pricing ask had lost "one thing that happens scores once" when it was shortened (put back), and two tests still wanted names hidden (now checked both ways). Second run: 6,127 of 6,132, five skipped, none failed.
- **December 30 2:37 PM ET, on the same yes (`91f23599f`, branch `fair-moments`, no migration; the Worker unchanged): release 5.65, the week's own contest priced right.** Found by trying Survivor 51 on ChatGPT minutes after 5.64: where one moment stands for a team's win and a person's, winning immunity came to 0 on a new list, and the daily win on some twenty Challenge seasons to 1. 6,124 of 6,129 tests, five skipped, none failed. Also read now: an answer sent twice in a row. Out before 5.64's recount ran: no game was ever counted on the wrong prices.
- **December 30 2:19 PM ET, on the user's yes (`12f5aa81b`, branch `fair-moments`, migration 0557; the Worker unchanged): release 5.64, what moments are worth.** 6,121 of 6,126 tests, five skipped, none failed.
  - **0557** lists every priced season in `prices_to_follow`; the app prices them again and counts their games again at the bot clock's next call (at least every six hours), with no notice to anybody. All 143 took under 16 seconds on a copy. Done when only the held row is left; trouble is `[follow] prices of` in the app's log. One is held, waiting for the user: `UPDATE prices_to_follow SET held = false;`.
- **December 30 12:36 PM ET, on the user's yes (`fbe5e8396`, branch `traitors-moments`, no migration; the Worker unchanged): release 5.63, one thing that kept everybody safe no longer counts as one each.** 6,109 of 6,114 tests, five skipped, none failed. The new question was right on ChatGPT three times out of three (Episode 9 of The Traitors Australia 3).
- **December 30 9:52 AM ET, on the user's yes (`c79e52b4a`, branch `release-562-traitors`, migration 0556; the Worker unchanged): release 5.62, The Traitors Australia 3's results put right, and votes that can't be true no longer taken in.** 6,105 of 6,114 tests, five skipped, four failed: three put right (a table not on the backup's list, two kept shapes with new optional fields), the fourth passes alone; those files again, 37 of 37. Not run: the couch's real games on a copy, since no other season's results are touched.
  - **0556** changes one season's accepted results, found by its listing, and is safe to run twice. It leaves the season in `seasons_to_follow`; its games are counted again at the bot clock's next call (at least every six hours), with no notice to anybody. To see it's done: that table is empty, and each game's History has a line.
- **December 28 7:02 PM ET, on the user's word ("Wrap up and push when you can"; `2933178fe`, branch `release-564`, migration 0555; the Worker unchanged): release 5.61, a quick way into the lobbies for whoever's signed in, and the front page tidied.** 6,094 of 6,100 tests, five skipped; the one that failed is the known one that only fails when all run at once. Not run on it: the couch's real games on a copy, since nothing that scores changed.
  - **0555 changes one word in one row:** the Traitors made in Australia is "The Traitors Australia". It goes by the country in its listing, and is safe to run twice.
  - **The cards made before it's live** wait as long as they need again: 70 s, none failed. The front page answered in 2.5 s as it came up and in 0.1 s ten minutes later.
- **December 28 5:31 PM ET, on the user's word ("We can just full release it. I'm okay with early bugs"; `5baf2aa12`, branch `release-563`, migrations 0546 to 0550 and 0552 to 0554, which only add; the Worker unchanged): release 5.60, the front page opens onto lobbies anybody can walk into with no account** ([PLAN-lobbies.md](PLAN-lobbies.md), [RELEASE-LOBBIES.md](RELEASE-LOBBIES.md)). 6,085 of 6,090 tests, five skipped. The couch's 45 real games on a copy, 2,644 reads, every one the same but for the order people are listed in (`golden-copy.js --any-order`): a cast is by name everywhere now. Walked once on the live site as a stranger, joined to scored, and that guest deleted.
  - **Yesterday's front page back, in a second:** `. scripts/server/target.sh; gys_ssh 'sudo mv /opt/gys/current/play/lobbies.html /opt/gys/current/play/lobbies.off'`. **The lobbies alone, shut:** `sudo touch /opt/gys/lobbies-off`, and `rm` it.
  - **What it asks of this machine:** the front page is 304 KB before it's packed, first byte in 0.1 to 1.6 s. A lobby is a row, and one a person: a thousand full ones are 5.8 MB. Reddit is asked for at most 40 episodes an hour for how many comments a night had. A guest is an account, cleared after 30 days without a visit.
  - **As it went up,** "its cards made before it's live" stopped on the new 15-second wait for a connection, so the first to open each big page waited for it to be made. To put right: that wait is too short for the one before it's live.
  - **Where people stop,** counted with no names from the first visit: the desk, Find, People.

- **Award shows (branch `awards-build`, migrations 0563 to 0567, not released yet).** A ceremony's awards, nominees and who won: about 25 awards and 130 nominees, well under 1 MB each (an estimate). While one's on, from its hour to an hour past its end, the server asks Wikipedia for its page once a minute and reads it whole only when it's changed; with none on, one small query every six hours at the most. Our bot is asked who's nominated as a show's added, and who won the morning after about only what isn't settled, once a day for three days at the most. It's also asked, once the nominees are in, how likely each is (three tries at most) and for a few short words on each (two asks for a ceremony of 200 things, five at most), and what time the show starts three days before and that day. Facts about a nominee come from TMDB, Apple's search and YouTube's oEmbed, a few at a time, kept six months at most. `AWARD_NIGHTS=off` (a setting and a restart) stops the night's reader. No service, no key that isn't there already, no change to Caddy's file.
- **Where people stop (branch `where-they-stop`, migration 0554, not released yet).** `step_visits`: a row the first time a visit gets to a step (front page, a lobby, joined, picked, an account made), under 150 bytes, ten or so a visit, thirty days; then `step_days`, a few rows a day for good. A thousand visits a day would be about 45 MB at its most (an estimate). A visit says each step once, to `/api/steps`, answered at once; what's come goes down in one statement every five seconds, and a signed-in one is one read of the session. The daily listings job clears it: one statement. No service, no setting, no change to Caddy's file. `ARRIVALS=off` stops it with the rest.
- **December 28 1:59 PM ET (`82306584d`, branch `release-562`, no migration, the Worker unchanged; the Caddyfile at 2:02 PM): release 5.59, ten people making an account at the same moment can't hang the site.** Found by somebody set to break the lobbies before they open: every connection to the database was held by a sign-up waiting for another, for good, till a restart. It had never happened to anybody. 6,034 of 6,040 tests, five skipped; one fails only when everything runs at once and passes by itself. The couch's 45 real games on a copy, 2,644 reads, every one the same. Way back: rollback.sh to 5.58, and `/etc/caddy/Caddyfile.before`.
  - **Three pools now** (`src/lib/server/pool.ts`): ten for a question, eight kept through a transaction, four for signing in; 22 connections at most, from 10. Nobody waits past 15 seconds for one. On a real local server: 30 accounts at once in 1.3 s, somebody else's Home 0.7 s at the slowest.
  - **Nothing over 4 MB** is taken (Caddy; a 5 MB one got its 413). The library's seasons go to the app itself, on the machine.
  - **With it:** the word filter reads a write whatever it calls itself; a Reddit comment changed more than ten minutes after it was posted isn't shown; sign-ups are counted as they're asked for; nobody can say they've seen an episode that hasn't been on.

- **December 28 1:03 PM ET, on the user's word ("Yes but not to the privacy page", then "drop whatever we need from the privacy page to match our apps goals"; `0331f5b17`, branch `release-561`, migration 0551, which only adds; the Worker first, `0dba5e73`): release 5.58, a football room's night can be kept with nothing of who, switched off.** 6,030 of 6,035 tests, five skipped. Way back: rollback.sh to 5.57 (the column can stay), and the Worker's last version.
  - **To turn on, from December 29, 1 PM ET** (a page left open from before can't say "leave me out"): `KEEP_NIGHTS` to "yes" in `rooms/wrangler.jsonc`, and the Worker again (RELEASE-ROOMS.md). It costs the free day one request and one row a night; the desk keeps 500 nights, 7 KB for a hundred people.
  - **In Settings:** "Let my picks fill seats in public games. Never your name.", on. Nothing reads it yet but the rooms.
  - **/privacy** says a room deletes names, avatars and messages (it said answers too), that information is used to improve the service, and that we email about an account and when asked.

- **December 28 11:52 AM ET, on the user's word ("I agree with your recs for the sports cards. Do it."; `995b4e7b4`, branch `release-560`, no migration; the rooms' Worker first, `3cec88ad`): release 5.57, a team is its letters everywhere, with the sport's mark on the split.** 6,016 of 6,021 tests, five skipped. The live pages answer in 90 ms to a second, no error on them. Way back: rollback.sh to 5.56, and the Worker's last version for the old link pictures (either works with either).
  - **What it asks of this machine:** nothing. A team's second colour comes with what ESPN already sends; a week of the NFL is 48 KB more to draw on the phone, nothing more to fetch. The party's code is 243 KB, from 230.
  - **Still to do:** the phones drawn on the front page and the party's are pictures of the app from before it (`scripts/front/screens.js`), and go with the new front page.

- **December 28 10:07 AM ET, on the user's word ("Oh and I'd want offline capabilities", and yes to starting with it; `79072687c`, branch `release-559`, no migration, the Worker unchanged): release 5.56, the app opens with no signal** ([RELEASE-OFFLINE.md](RELEASE-OFFLINE.md)). 6,006 of 6,013 tests, five skipped; two failed because the test database had used up its day's emails, and pass with that cleared (the test clears it now). On the live site: the pages take what they took (60 to 170 ms to the first of them, with the service worker and without), and with the network off a phone nobody's signed in on says so, then opens the page by itself.
  - **The switch:** copy `off`, then `set-setting.ps1 KEPT_APP`: every phone drops what it keeps at its next page. **If this release ever has to go back, throw the switch first and roll back a day later.**
  - **Not tried on a real phone yet.** 8.8 MB a phone, about 0.35 MB of it extra to fetch, never on data saver.
  - **With it:** a pass thrown back is drawn as it was on the football field (an 82-yard touchdown had said 2), and Reddit's comments are kept two days, cleared every day.

- **December 28 12:03 AM ET, on the user's word ("Is the site down?"; `b088aa8ab`, branch `not-offline`, no migration, the Worker unchanged): release 5.55, "You're offline" only where the phone is.** The site was up: four openings in a row on the user's Android from 11:50 PM got the 307 from `/` and then never asked for `/home`, and `public/sw.js` showed the offline page for that one failed ask. In eleven days of Caddy's log it was 6 of 121 openings on a phone (two on December 19, 9:07 PM).
  - **HTTP/3 off, 11:55 PM (Caddyfile, `caddy.sh --go`):** Caddy offered it (`Alt-Svc: h3`) over UDP 443, which neither this machine's firewall nor Oracle's lets in; it never carried one request. The likeliest cause, not proved. `Alt-Svc: clear` goes with every answer so phones drop the offer they kept (thirty days): leave it there till February 2027.
  - **The service worker** asks for a page twice more (0.4 s, 1.5 s) before it says anything, says "Still connecting…" where the phone has a connection, and opens the page by itself once it can; a form is never sent again by it. `scripts/dev-test/check-offline.js`, on a server that hangs up on purpose, all right. One of 728 tests failed on a port Windows had kept, and passes by itself.
  - If it's seen again: the time, and Caddy's log for `/` answered 307 with no `/home` after it from the same phone.

- **December 27 10:18 PM ET, on the user's word ("I agree with your recs", of a show's nights; `6255658b2`, branch `release-557`, migration 0545, which only adds; the Worker unchanged): release 5.54, polls on a live show, and more of our bot for new people.** 5,998 of 6,004 tests, five skipped; one line was too long for a phone and is shorter. The couch's 45 real games on a copy, 2,644 reads, every one the same. Way back: rollback.sh to 5.53 (the two tables can stay).
  - **What it asks of this machine:** nothing new every few seconds: a night's polls and answers come with the read its calls already make, and three small reads in the first minute of the end page.
  - **Our bot, for accounts made since the doors opened:** 12 questions a day each and 48 between them while it's on ChatGPT's website; 6 and 12 on its backup's month.

- **December 27 8:46 PM ET, under the standing word (`9a310fbe2`, branch `release-556`, migration 0544): release 5.53, Delete my account, and what's cleared by itself.** 5,987 of 5,992 tests, five skipped; the couch's 45 real games on a copy, 2,644 reads, every one the same before and after. The Worker 8:44 PM, `b933507d` (a lobby's reports go on their fourteenth day). Way back: rollback.sh to 5.52, which reads all of it as it did; nobody deleted comes back. The daily listings job also deletes sign-ins and password links that have run out (`visits.ts` `pruneSignIns`), and finishes a deletion that was cut off (`gone.ts` `finishGone`): three small statements a day. A deletion is a few writes for each game somebody's in, once. The room Worker's lobby reports go on their fourteenth day by an alarm of its front desk's (`rooms/src/lobbies.ts`): a row or two written for each report, and it's the Worker's own release.

- **December 27 7:52 PM ET, on the user's word ("As an admin I feel like I should know some demographics as well, their location, locale, etc."; `7c3982535`, branch `release-555`): release 5.52, roughly where people are, for the site's admins, and no address kept with a sign-in.** 816 of 817 tests naming what changed pass, one skipped; 5,967 of 5,972 of the whole set on the branch, five skipped. The Worker first, 7:48 PM, `818eb4ba`. Migration 0542 (`user_about`, `visit_about`: a row an account, and one a visit for thirty days, under 200 bytes each) and 0543, which runs after the switch and forgets the address on the net kept with each sign-in.
  - **Asked of Cloudflare, not of anybody new:** `GET /where` on the rooms' Worker, once a visit from each phone, one of the free day's 100,000 requests and nothing written. Our server has one more small write a visit.
  - **Way back:** rollback.sh to 5.51 (the two tables can stay; /privacy then says more than is kept). The addresses are gone for good.
  - **What's kept is said on /privacy.** Anything more kept in `src/lib/server/whereabouts.ts` goes there first. **An address on the net is still in Caddy's log on the server** (journald, thirty days), and the page says that too.
  - **The order:** the Worker, then the app. The Worker first is asked by nobody. The app first has everything but the place, and the browser's answer is a 403 or a 404 it takes for "don't know".

- **December 27 7:47 PM ET, on the user's word ("'Service providers' section of the privacy. Is that needed, I rather not reveal my secrets lol"; `be3db324c`, branch `release-553`, no migration, the Worker unchanged): release 5.51, the privacy policy says what kinds of companies help run the site and never which.** 697 of 698 tests naming what changed since 5.49 pass, one skipped. About no longer says OpenAI reads what's typed: that check is off till its key is on the server.
- **December 27 7:36 PM ET, on the user's word ("Looks good", of the privacy policy and then Google; `e6d114fdc`, branch `release-553`, no migration, the Worker unchanged): release 5.50, a privacy policy, Continue with Google, and a new person's first evening.** 767 of 769 tests naming what changed pass, one skipped; the other was the test's own fault (a random deal could be the very square it asked for next) and is put right.
  - **Google:** the app in Google Cloud (project Game Your Show) published 7:37 PM: outside users, email, profile and openid, no logo, so nothing for Google to verify. Both keys were already in `/etc/gys/app.env` and are switched on (a copy as it was: `app.env.bak-2026-12-27-google`, root only). Looked at on the live site: the button on Sign in and on "Who are you?", and Google's own page, "to continue to gameyourshow.com". Nobody's signed in with it yet. Off again: a `#` before both lines and a restart.
  - **A new person's first evening** (branch `first-hour`): Games with no couch, what's found says its year and network with what's on first, a show picked while getting started gets ready by itself (it had only from Add a show), the last tenth of our bot's allowance kept for people who are waiting while it's on its backup, and an email and a notification to the admins when it's been signed out of ChatGPT.

- **December 27 6:21 PM ET, on the user's word (let anyone in: "Yes, but admin needs emails and notifications when they create ... I want that for on the party game too"; `be53cb613`, branch `release-552`, migrations 0540 `letters_sent` and 0541 `new_accounts`, which only add): release 5.49, anybody can make an account, the admins hear of each, and of people in the party game.** 483 tests naming what changed pass (one had to be told how a letter's asked for now), 5,934 of 5,963 of the whole set on the branch. The room Worker first, 6:18 PM, `1816ce45`. "Who gets in" had never been set on the live site, so the new default opened it. Way back: rollback.sh to 5.48 (the two tables can stay); or the admin's Settings, Who gets in, for the door alone.
  - **What a stranger's account can set off** (`src/lib/server/sign-ups.ts`, `newcomers.ts`): ten accounts an hour and 25 a day from one connection; past 100 in a day from anywhere, new ones wait for an admin; our bot 12 times a day for one new account and 48 for all of them while it's answering from ChatGPT's website, which has no month we've met, and 6 and 12 while it's on its backup, whose month runs out (about 1% of it a day at the most; `bot_door` says which, and till it's said it's the smaller), the clock's own look-ups for a show only they are on among those. One new show is three or four questions before its episodes. Who's new: an account made since `OPENED`, on no couch with anybody from before.
  - **The Worker tells our server** (`POST /api/rooms/came`, with the key they share: DESK_KEY there, LOBBIES_KEY here) as somebody new comes into a room: at most a request and a row for each of them of the free day's 100,000 and 100,000, each person once in twelve hours. No answer's waited for.
  - **The order:** the Worker, then the app. The Worker first asks a page that isn't there yet, takes the 404 and says nothing; the app first is told of nobody. Each works with the other's older one.

- **December 27 5:46 PM ET, on the user's word ("Link previews: good to go live as shown? Yes"; `9880295d3`, branch `release-551`, no migration): release 5.48, a link to a room says which game it is, the landing pages' phones play the new card, and four loose ends.** 1,825 of 1,829 tests naming what changed pass, 4 skipped.
  - **In this order:** the room Worker 5:27 PM (`8c2b645a`, 1.9 MB bigger: a game's picture and which game some letters are, told only to this server), the app 5:45 PM, the Caddyfile 5:46 PM (`caddy.sh --go`). Tried on the live site with a room opened for that night's game: a chat gets its title and picture, a tap gets the page as before, letters nobody has get /play's.
  - **What it asks of this machine:** nothing for a tap; for a chat reading a link, one small ask of the Worker, a second and a half at most.
  - **Home's and the league's live rows** ask again at once when somebody comes back after a while; a league's Games tab cards make their own 15-second read.
  - **The pictures in /play's phones and the front page's changed** (`~/.gys/front-page`): a release from before `phones-2` won't build on this PC any more.
  - **The way back:** rollback.sh, one step to 5.47; the Worker and the Caddyfile can stay.
- **December 27, about 4:55 PM ET, under the same word (`8a0d0d2d2`, branch `release-550`, no migration, no Worker): release 5.47, a couch's own calls by the rooms' rules.** 303 of 304 tests naming what changed pass, 1 skipped; the whole set once before the last change, 5,921 of 5,927 (one failed and is put right, 5 skipped).
  - **Old nights can't move:** a couch's call from before 6:30 PM ET on December 27 goes for ever by the rule it was made under (`COUCH_FAIR_FROM`, src/lib/sports/call-fair.ts). Tried on 277 real games with made-up answers: nothing moved in any; without the start, 65 would have.
  - **The letter that confirms an email is good for three days,** not an hour. Google sign-in is whole and still hidden without its keys.
  - **The way back:** rollback.sh, one step to 5.46.
- **December 27 4:02 PM ET, under the same word (`c7d5b24ec`, branch `release-549`, no migration, no Worker): release 5.46, a friend's call on an episode is asked on the table, and a lobby's letters on a narrow phone.** On a phone under about 410 wide, where the letters go in ran under Send. 36 tests naming what changed pass. Way back: rollback.sh, one step to 5.45.
- **December 27 3:16 PM ET, under the same word (`19fbe7a55`, branch `release-548`, no migration): release 5.45, making an account asks for a username, and a password can be seen.** 213 of 214 tests naming what changed pass, 1 skipped.
  - **Google sign-in is in it and stays hidden** till its two keys are on the server (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`; the user's window `.session-loop/google-keys.ps1`).
  - **The way back:** rollback.sh, one step to 5.44.
- **December 27 2:58 PM ET, under the same word ("there's no need to gate the features"; `63776ab5d`, branch `release-547`, no migration): release 5.44, a couch's calls on the table, a minute to answer in a room, letters for public lobbies, Rejoin, and a link that says what it's to.** 644 of 645 tests naming what changed pass, 1 skipped; the join of the five pieces looked at in a browser, 150 right, 0 wrong.
  - **The room Worker went first:** 2:56 PM, version `f7c9351d`. A page from before keeps its twenty-five seconds and loses no answer; while the two share a room, their tables can differ by an answer given after a snap. A lobby already open then has no letters; the next one made has.
  - **A public lobby holds 100 from the page and up to 200 by its letters** (`LOBBY.letters`, rooms/src/protocol.ts: 1 is a hundred for everybody). Tried at 200 on the local Worker the same afternoon: every answer kept, a line of talk on 19 phones in 20 within 0.4 s, 50 KB a minute to each phone, an old phone no busier than at 100. A seat by letters goes through the same front desk and the same daily share as any other.
  - **Nothing new is asked of our server.**
  - **The way back:** rollback.sh, one step to 5.43; the Worker can stay.
- **December 27 2:06 PM ET, on the user's words ("Once the timing discrepancy issue is figured out, push that right away"; `97a686372`, branch `release-546`, no migration): release 5.43, an email never keeps anybody out, the clock when you come back, and the lobby at an easier pace.** 613 of 614 tests naming what changed pass, 1 skipped.
  - **The room Worker went first:** 2:04 PM, version `8b69cacf` (trivia's times, Next, a face changed in the lobby). The Worker before it, `b1f7ff5b`, 1:12 PM.
  - **An account made with an email is signed in at once** (`requireEmailVerification: false`): giving one, which is optional, had shut the door till its letter came. An invite sent to an address still needs the address confirmed (`invites.ts`). A letter Resend refuses is in the log now ("[email] ... wasn't sent"), without whose it was.
  - **ESPN's asked a little more as somebody comes back to a live game:** both its pages at once, then again after 1, 2 and 3 s if they don't come. From the phone, never from here.
  - **The way back:** rollback.sh, one step to 5.42; the Worker can stay.
- **December 27 1:36 PM ET, under the same word as 5.41 (`1f4975315`, branch `release-545`, no migration): release 5.42, a room's question is a table** ([PLAN-guests.md](PLAN-guests.md)): chips put down on an answer with your face on them, everybody's landing as they pick. 312 tests pass. Worker `b1f7ff5b` first; a page from before leaves out what it doesn't know.
- **December 27 12:42 PM ET, on the user's words ("pushed live as soon as we can"; "We don't have any real users yet so there's no need to gate the features"; `1e43d0eaf`, branch `release-544`, no migration): release 5.41, /play is a landing page** ([RELEASE-FRONT-PAGE.md](RELEASE-FRONT-PAGE.md), "The door of /play"). 1,670 tests that name its files, all passed. Up in 3 seconds. **5.40 was seven minutes before** (12:35, `629f125c1`): the Games page's top in two halves, Your games and Play live.
  - **One new address,** `/api/party/shows`: what's coming up, the same for everybody, kept five minutes (2.4 s the first time on the live machine). The page's code is 216 KB compressed (209 before); the phones' recordings come after it's usable.
  - **The way back:** rollback.sh, one step to 5.40.
- **December 27 12:28 PM ET, on the user's word ("I agree with your recs ... pushed live as soon as we can"; `1498fc662`, branch `release-542`, no migration): release 5.39, the watch along's five kinds polished into one thing, a way out of every lobby, live by itself at the start, one message box, and Who outlasts whom with everybody in it** ([PLAN-guests.md](PLAN-guests.md)). 5,833 of 5,838 tests pass, 5 skipped; the rooms' set clean; nobody was on. Up in 3 seconds. No Worker change.
  - **The Caddyfile changed** (`caddy.sh --go`, 12:29 PM): /play may show KLIPY's pictures (`static.klipy.com`), for a GIF in a private room.
  - **Our server's asked a little more:** a GIF looked for in a private room, by somebody signed in (`/api/party/gifs`), goes to KLIPY from here like the app's own.
  - **The way back:** rollback.sh to 5.38; the Caddyfile can stay.
- **December 27 1:41 AM ET, under the same word (`6eaa9cd23`, branch `release-539`, migration 0539): release 5.38, no guess on a show can go by something that's still to come** ([PLAN-story-games.md](PLAN-story-games.md), "What the other guesses go by"; BACKLOG 1094 to 1096). 5,820 of 5,825 tests pass, 5 skipped; 45 real games, 2,644 reads, every one the same. Nobody was on. Up in 2 seconds.
  - Somebody who only comes in partway through a season isn't named to anybody who hasn't got there; the show's calls ask only about what's come up already, and each episode's is written down (`season_calls`); season bingo squares, late trivia and made-for games are written from our own record with every name changed and no searching.
  - **One read over every season once a day** (`came-in.ts`, a few seconds), as the bot's clock first comes round.
  - **The way back:** rollback.sh to 5.37; the database is fine with it.
- **December 27 12:36 AM ET, on the user's word ("Do what you can overnight", asked whether it could all go live; `3d0fdc53b`, branch `release-538b`, migrations 0536, 0537 and 0538): release 5.37, "What happens next?" on every show, a private room on Watch along, fun things to count, and an episode whose hour nobody gives** ([PLAN-story-games.md](PLAN-story-games.md), "On every show"; [PLAN-guests.md](PLAN-guests.md)).
  5,804 of 5,809 tests pass, 5 skipped; 45 real games on a copy, 2,644 reads, every one the same. Nobody was on. Up in 4 seconds. **The rooms' Worker went first,** 12:34 AM, every room empty (`3968223e`; the one before it, `affb0c93`, is 5.36's).
  - **Our bot is asked less and more:** nobody writes an episode's five questions any more; how one came out is still asked where our results don't say (at least one of a competition's five, all of a story's). Two small asks of its own, once a season each: what's fun to count on a scripted show (`fun-counts.ts`), and what time an episode comes out where its listing gives none (`air-hour-ask.ts`). `STORY_BOT=off` stops the first; both are last in the clock's turn.
  - **Reddit in private rooms:** a room tells the Worker's hall it wants a game's, by its object's id and never its letters; our server is told only which games. Ten private rooms of six on a Sunday are about 1,200 requests more of Cloudflare's 100,000. `LOBBY_REDDIT=off` stops it with the rest.
  - **0538 moved what was there:** an episode to come with a day and no hour is out at 9 PM Eastern that day (it was 7 AM); nothing that's been moved. Harry Potter's Episode 3 becomes January 3, 8 PM once the bot's asked.
  - **The way back:** rollback.sh to 5.36; the database is fine with it, and the Worker can stay (each works with the other's older one: `rooms-across.js`).
- **December 26 7:32 PM ET, under the standing word (`5fe4da51a`, no migration): release 5.36, comments keep coming for somebody who only watches.** Seen live twenty minutes after 5.35: a phone that had let three questions go by wasn't counted as in the room, so with nobody else there our server stopped reading Reddit for it.
  A room says how many are near as well as how many are playing (`near`), and our server goes by that. **The rooms' Worker went first,** 7:30 PM, both rooms empty (`affb0c93`; the one before it, `5f29edaa`, is 5.35's).
- **December 26 7:08 PM ET, on the user's own words for it (`f042317c2`, branch `party-foot`, no migration): release 5.35, an emoji picker and Reddit's menu at the foot of a party** ([PLAN-guests.md](PLAN-guests.md)). 190 tests that name its files, all passed. The Worker first, 7:06 PM, with nobody in a room.
  - **Reddit:** Best ones (5 upvotes or more within 90 seconds of the play, else the best with 3), Every play, All (their own stream, one every four seconds at most). The numbers are from that evening's two threads, measured; they're beside `LIKED` in `lobby-reddit.ts`.
  - **Asked for more:** while a game's on and no room has anybody, the rooms are asked every 20 seconds (about 2,300 asks a day on a full Sunday, of Cloudflare's 100,000). Reddit isn't asked any more often.
  - **The way back:** rollback.sh to 5.34; the Worker can stay (either side works with the other's old one).
- **December 26 6:41 PM ET, on the user's yes (6:33 PM) for the counting, and under the standing word for the rest (`fcfe0b51d`, branches `games-empty` and `story-stats`, migration 0535): release 5.34, a show nobody plays yet opens on its best game, and what a story's known for is counted by whoever watches** ([PLAN-play.md](PLAN-play.md), "A show nobody plays yet"; [PLAN-story-games.md](PLAN-story-games.md)).
  437 tests that name its files, 436 passed, 1 skipped; the whole set had run on each branch. Up in 3 seconds.
  - **The migration** adds `story_counts` (a person's own tally: who, what, which episode, how many) and changes nothing. It's backed up.
  - **Nothing new is asked** of any AI: opening a Games tab writes nothing.
  - **The way back:** rollback.sh to 5.33.
- **December 26 5:43 PM ET, under the standing word (`b6bf0ee56`, branch `party-logos`, no migration): release 5.33, your couch's own pictures for the teams in a party** ([PLAN-guests.md](PLAN-guests.md)). 260 tests that name its files, 259 passed, 1 skipped. Up in 2 seconds.
  - **One more thing the party's page asks of the app:** `/api/party/pictures`, for whoever's signed in and nobody else (401 without a session: tried on the live site), the pictures of couches they're on now, made small, never kept. The Caddyfile's rule is the same folder, so it didn't change.
  - **The way back:** rollback.sh to 5.32.
- **December 26 5:28 PM ET, under the standing word (`394877889`, `story-stats` at a39c1515f, no migration): release 5.32, a scripted show keeps only what every recap says of its people** ([PLAN-story-games.md](PLAN-story-games.md), "What a story keeps of its people"). 57 files.
  All 45 real games on a copy, 2,644 reads: every one the same. 1,258 tests that name its files, 1,257 passed, 1 skipped; the whole set had run on the branch. Up in 4 seconds.
  - **What went, and how:** nothing's deleted and no job runs. The small moments of a story ("Used magic", "Began a friendship") stop being shown, asked for and scored the moment the new code answers; what our AI once said of them is kept, unseen. A game already scoring by one goes on as it was.
  - **The way back:** rollback.sh to 5.31 (they'd show again).
- **December 26 5:10 PM ET, under the standing word (`f77f1bb7d`, branch `card-width`, no migration): release 5.31, small things the user saw on their phone.** A question's card runs edge to edge in a party and in the watch along (it stopped at 350 px, and what was under it showed);
  who to watch along with has the two teams' own marks, and whoever's in drawn over the colours, which had covered them; the front page's "on now" strip has no gap in it, and asks ESPN's second address where the first turns a phone away. 155 tests that name its files, all passed. Up in 2 seconds.
  - **The way back:** rollback.sh to 5.30.
- **December 26 4:51 PM ET, on the user's yes ("put those three phones on the front page", 4:06 PM) (`ad1829d88`, branch `front-phones`, no migration): release 5.30, the app itself on the front page** ([RELEASE-FRONT-PAGE.md](RELEASE-FRONT-PAGE.md), "The app's screens in the phones"). 27 files.
  Up in 3 seconds, nobody on for twenty minutes. Its own tests (90 passed, 1 skipped), every stop looked at at two sizes on the branch, and the live page opened as a stranger after: right.
  - **Weight:** 81 KB compressed, as before; about 25 KB of screens come after the first one's up, from the site's own address (the page's rule on what it may fetch says so now).
  - **The pictures are on the PC that builds** (`~/.gys/front-page`), not in the repo: build this page's releases there.
  - **The way back:** rollback.sh to 5.29.
- **December 26 4:10 PM ET, on the user's yes ("Sports schedule can go live", 4:00 PM) (`77c4658a7`, branch `schedule-two`, no migration): release 5.29, a league's Schedule two across** ([schedule-two-shape.md](design-round/schedule-two-shape.md)). 20 files.
  Up in 3 seconds, five quiet minutes before, twenty before a kickoff. Types, and the 57 tests that name its files (56 passed, 1 skipped); the whole set had run on the branch.
  - **Asked of the server:** your team's section reads that one matchup as its own page does (a read each for a team you follow, when the page opens). Nothing new is polled.
  - **The first package didn't build:** 5.28 had taken out a piece this uses. The check now stops at a type error (it had said so and gone on).
  - **The way back:** rollback.sh to 5.28.
- **December 26 3:46 PM ET, under the standing word (`88a4ba996`, branches `games-one` and `found`, migration 0534): release 5.28, one show picker on the Games page, and both pages open to Google** ([PLAN-play.md](PLAN-play.md); [DEPLOY.md](DEPLOY.md)).
  Up in 3 seconds, nobody on for twenty minutes. Looks and words, so types and the tests that name its files: 138, all passed.
  - **A season played back outlives a release:** `what_ifs.shape` says which shape a run is kept in, and one in the shape this release draws is shown whichever release made it. They're still made again after a release, while nobody's here; the card no longer waits for that.
  - **The Caddyfile changed** (`bash scripts/server/caddy.sh --go`, 3:47 PM): `/play` is `party.html`, which may be found; a room's four letters are `rooms.html`, which says it mustn't be, in the page and in a header. In the app, `/join/<code>`, `/signin` and `/start/<n>` say so too: `/join` didn't before.
    `node scripts/dev-test/check-search.js` asks the live site as Googlebot does: all as it should be. Run it after any release that touches these pages, and after caddy.sh.
  - **Google Search Console** (the domain's been verified since October): the sitemap handed in again and both pages asked for, 4:00 PM. The front page was listed already; `/play` was unknown to it.
  - **The way back:** rollback.sh to 5.27 (with the new Caddyfile it hands out `rooms.html` for `/play`, as before, and isn't found).
- **December 26 3:02 PM ET, under the standing word (`45e22d7bd`, branch `tv-guide`, migration 0533): release 5.27, Home's TV guide shows what's worth watching** ([home-below.md](design-round/home-below.md)). 24 files. 5,705 tests, 5,700 passed and 5 skipped.
  Up in 2 seconds, six quiet minutes before. No game's rules or scores are touched, so the real games weren't compared again.
  - **The daily listings job** asks TMDB more (the entry for 0533, below): run by hand at 3:02 PM it took 32 seconds, knew 84 of the week's shows and found 12 trending. It runs by itself the next day as ever.
  - **The way back:** rollback.sh to 5.26, which reads none of the new table.
- **December 26 2:12 PM ET, under the standing word (`a8c2d4699`, branch `story-games`, migration 0530): release 5.26, "Will we see it?", the first game for a scripted show** ([PLAN-story-games.md](PLAN-story-games.md)). 110 files, about 4,400 lines in and 260 out. 5,695 tests, 5,689 passed and 5 skipped; one failed only when all run at once, and passed alone ten times of ten.
  45 real games on a copy, 2,644 reads, every one the same as before the release.
  - **Five questions an episode**, yes or no, answered before it. The answers come from ChatGPT in one go, or one at a time, or from the couch. A game of one night waits for them before anybody's won, and nobody goes home from a story.
  - **The migration** adds four tables (`story_questions`, `story_sets`, `story_says`, `story_asks`) and `shows.from_book`, and changes nothing that's there. The backup keeps all but `story_sets`, which is only what the bot's doing just now.
  - **What it asks of others:** the live bot, at most 15 of these a day over the whole site, out of the same month's allowance as its research (December 26, 9:40 AM, below). An episode's shared questions and answers are asked for once, for everybody on it. Past 15 it's a list that fits any story, somebody's own ChatGPT, or the couch.
    `STORY_BOT=off` in the server's settings switches the bot's part off. TMDB is asked for a show's keywords, to know whether it's from a book.
  - To go back: `rollback.sh` to 5.25. The new tables stay, and nothing before it reads them.
- **December 26 12:37 PM ET, under the standing word (`5773f10cf`, branch `sip`, migration 0531): release 5.25, Take a sip, a game for any show or a live game on television** ([PLAN-show-calls.md](PLAN-show-calls.md), "Take a sip"). 46 files, about 3,400 lines in and 40 out.
  - **Everybody's dealt something that always happens**; whoever sees it taps it, and somebody drinks. No points, nobody wins, and it's on the night, in no Games tab.
  - **The migration** adds two tables, `sip_games` and `sip_taps`, and changes nothing that's there. The backup leaves both out on purpose: they're over by the morning.
  - **What it costs:** an open watch along makes no request of its own for it: the table comes with a show's calls, or with a game's talk. Nothing's looked up and no AI's asked.
  - To go back: `rollback.sh` to 5.24.2. The two tables stay.
- **December 26 11:58 AM ET, under the standing word (`4e8a95311`, branch `tiles-5242`, migration 0532): release 5.24.2, a scripted show's episode on Tonight is its name and a picture from it** (the user, of "Harry, Met creature": "That def did not happen"). 13 files of the app, about 130 lines in and 20 out; the rest of it is the drawings of a story's games, and notes.
  - **The migration** adds `season_episodes.still_url` and `show_seasons.stills_checked_at`. It went out before 0530 and 0531, which add tables of their own, so the order doesn't matter.
  - **What it asks of others:** TMDB, for a season's episode pictures; where it has none, the TV listing's own small one. Only addresses are kept.
  - **With it:** a short name keeps its little word ("Met a creature"), a title's nobody's first name, and an hour that's a week off or more is on the line under the title.
  - To go back: `rollback.sh` to 5.24.1. The columns stay.
- **December 26 9:37 AM ET, under the standing word (`90d6c9d0c`, branch `costume-safe`, no migration): release 5.24.1, a character's picture never says how the show ends** ([PLAN-getting-it-ready.md](PLAN-getting-it-ready.md), "In costume"). A drama's own wiki pages have its people as
  they are in its finale, so somebody adding its first season would have seen who's there at the end. Only Harry Potter was scripted on the site, and its 13 pictures are the season's own: on a copy, not one changed. 5,655 of 5,656 tests pass (the last is `goes-by`, which trips over other tests' seasons
  when all run at once, and passes alone). Up in 2 seconds, nobody on before. Way back: 5.24.
- **ChatGPT's month, looked at December 26, 9:40 AM ET.** The live bot has been shut out of ChatGPT's site since December 15 and asks Codex every time: 24 to 65 asks a day, 2 to 13% of the free plan's one allowance a month. It stood at 85% (5 of it a trial of mine), and starts again December 31, 8:02 PM ET.
- **Signed out of ChatGPT, and the last of the backup's month (December 27, branch `first-hour`).** The owner signed the bot in again at 7:08 PM ET, so ChatGPT's site answers, which has no monthly cap we've met; Codex is its backup, and that month is the one that runs out. `src/lib/server/bot-door.ts`
  looks after each ask and each clock call (the bot's own /health; one small row, app_settings `bot_door`, written only when it changes): two asks in a row that found it signed out, or ten minutes, and every site admin has an email and a notification, once each time it drops and again each three days. While it's on its backup, from 88% used
  (`bot-month.ts`) the clock asks only what somebody's waiting for: what's tapped, a show just added, results and write-ups from the last three days, ties, a game's own cards and calls. Everything else waits for the month to start again. With none left the clock asks nothing till then, and a show being got ready waits rather than giving up. Desk, Settings, Our bot says all of it.
  At its usual 3 to 4% a day it just lasts. When it's gone, research waits, and "Ask ChatGPT" by hand still works. A trial goes through the site on this PC, never through Codex (`scripts/dev-test/ask-chatgpt.js`).
- **December 26 8:51 AM ET, under the standing word (`565c256d4`, branch `ten-parties`, no migration): release 5.24, a new show never stops for one word, and a scripted show looks like itself** ([PLAN-getting-it-ready.md](PLAN-getting-it-ready.md), the last section). 5,654 tests pass; 45 real games on a copy, 2,644 reads, every one the same as 5.23. Up in 3 seconds, nobody on for ten minutes before.
  - **Harry Potter finished setting itself up on the live site** as the clock was next called (8:52 to 8:59): its characters in costume, what scores, and both episodes that are out, 8 and 16 moments. It had waited since the day before for somebody to look at one missing word.
  - **What it asks of others:** a scripted show's own wiki at Fandom, about ten small reads as it's added and once a week while it's on. Nothing's kept but addresses; the pictures load from Fandom, 13 KB each.
  - **Ten parties a day from one place, not three** (the user: "yes, raise it to ten"): the rooms' Worker d6324ca9, 8:01 AM, before the release; the page's words for it have no number now.
  - To go back: `rollback.sh` to 5.23. What was set up stays set up.
- **December 26 7:43 AM ET, at the user's word ("release it now"; `a7f05d2cb`, branch `release-523`, no migration): release 5.23, a game's settings as a page you can see, Start a game's wall of covers, the new Games page, words read for slurs and hate everywhere, somebody's card in a party, and public rooms, switched on.** 5,646 tests pass (one of them only by itself: Windows had kept its port); 45 real games on a copy of the December 25 backup, 2,644 reads, every one the same as 5.22; walked on the finished package at 412 and 320, as the installed app. Nobody was on. **In this order:** the rooms' Worker first (`wrangler deploy`, version b4ce8c1d; it adds one object, and `wrangler rollback` can't go back past it), the desk's key for the rooms (`DESK_KEY` there, `LOBBIES_KEY` in `/etc/gys/app.env`), then the release.
  - **A game's settings are drawn** ([design-round/game-board-shape.md](design-round/game-board-shape.md)): one block a tap at a time, an Undo on everything, and what can still go into a game that's on counts from the next episode. Nothing anybody's played for can move.
  - **Start a game is a wall of covers**, each saying who'd be winning on your couch, and one page a kind with everything about it on it.
  - **The Games page** ([PLAN-play.md](PLAN-play.md)): your games as cards with everybody's faces on one line and what each needs from you, Surprise me (thirty-three kinds, none twice till you've had them all), then every kind there is.
  - **Slurs and hate don't go, wherever anybody types** ([PLAN-guests.md](PLAN-guests.md), "Talk, and trouble"): the filter in front of every write (`src/lib/server/typed.ts`), an account's name with it. OpenAI's check, which reads what a line means, waits for a key; until then the filter's word stands.
  - **In a party, a tap on somebody is their night**, with Mute, Report or the vote. Four computers to start, not six.
  - **Back from Compare** is where you were: it's a page over the card now. The root, a sheet that never finished closing and lay unseen over the next page, is mended everywhere (`useLeft`, `src/new/ui/sheet.tsx`).
  - **Public rooms, on since 7:46 AM ET** (the user: "I want the party games on", "And public rooms"): anybody walks into any NFL game of the next 14 hours, up to 100 in a room, at `/play`, on Home and on the league's page. Two phones met in the 8 PM game's and talked a minute later. The switch is the desk's: Find, Public lobbies.
    It asks Cloudflare once in ten seconds while anybody's looking and nothing else of this server, but Reddit's comments for up to eight games with somebody in them (`LOBBY_REDDIT=off`).
  - To go back: `rollback.sh` to 5.22 for the site. The Worker stays: with its switch off it's the friends' rooms as they were, and four computers.
- **December 26 1:26 AM ET, under the standing word (`535c35828`, branch `release-522`, migrations 0521, 0522 and 0529): release 5.22, a face you make, somebody new when yours goes home, a party's night kept, a friend's four letters, Where everyone is, Add to my shows, and late picks kept through a lost signal.** 5,388 tests pass; 45 real games on a copy of the December 25 backup, 2,644 reads, no score or place moved (7 differ in new fields, the rules' words, and two past benches put right); walked on the finished package at 412, 440, 390 and 320, signed in and out. Nobody was on. **In this order:** the rooms' Worker first (`wrangler deploy`, version f097c77b), `WHAT_IFS_AHEAD=on` in `/etc/gys/app.env` (the Games page's sample games are made ahead of a visit; the file as it was is `app.env.before-522`), the release, then Caddy's file by hand (`caddy.sh --go`: /play may reach `/api/party/`). The first cards were made in 60 seconds before the restart, which took 4.
- **December 25 4:14 PM ET, under the standing word (`17295a3dd`, branch `release-521`, migrations 0513 and 0517): release 5.21, one Chat for the couch, who's won, an invite that's only the game, results told in minutes, and a week's picks in a third of the time.** 5,207 tests pass; 43 real games on a copy, 2,539 reads, every one the same before and after; walked on the finished package at 412 and 440 and as three people, no errors. Up 4 seconds after the restart, on fifteen quiet minutes; every page asked for from outside answered.
  - **One Chat for the couch** (the user, December 25: "One chat: yes go live"; [RELEASE-TALK-4.md](RELEASE-TALK-4.md), 0513): every show's talk on one page at `/chat`, a button for it on Home with a dot, and a show's Chat tab is the same page on that show. An episode is a card; one you haven't seen is a row that says whose words wait.
    What was said before keeps its place. To go back: `rollback.sh`; what was said to the couch on no show isn't all shown by 5.20, and isn't lost.
  - **Who's won** (the user's pick, December 24: the Scoreboard; [design-round/whos-won.md](design-round/whos-won.md)): one page, a row for every finished game and a column for each of us, and a tap for you and a friend, yourself, a game. It takes the place of the Trophy shelf, Head to head, Your record and Finished games. 890 of 890 places and wins the same as each game's own page on a copy.
  - **Send somebody a game and it's just that game** ([PLAN-ways-in.md](PLAN-ways-in.md), slice 1b, 0517): "Invite to the couch too?" is its own switch, and it's off. To go back: to 5.20, never past it (older code puts guests on the couch).
  - **A final told about two minutes after the game ends** (BACKLOG 963): the first phone to see it over, seen over twice two minutes apart, settles it once; whoever holds scores hears no sooner than before, and never what happened. `FINALS_NOW=off` leaves it to the hourly job. `journalctl -u gys-app | grep "\[finals\]"` has a line a game.
  - **A week's picks open, and save, in about a third of the time:** a sheet went from 12 trips in a row to 4, a pick from 18 to 6 and the write; 36 games of questions the same by both releases on three copies. The matchup page's half-minute read is a little cheaper.
  - **Add to my shows, redrawn** (the user, December 25: "feels dated ... so grandma knows", then "yes, build all three as drawn. Release as soon as it's completed"): the show's own picture is its head, a number an episode to tap the last one you've seen, one switch, and the yellow says what's next. The first evening and an invite ask the same way. What happened in the ones that are out is looked up without asking.
  - **Every episode to come says its date** under its box on a show's Tonight, and the next one's counts the days when it's a week off or more (the user, on Harry Potter: "This doesn't tell me the future air dates"). A listing that gives a day and no hour, as most streaming services' do, came as noon UTC and was said as 7 AM: nothing says an hour nobody gave now (`src/lib/game/day-only.ts`; Home's words, pushes and the watch along still to follow).
  - **A show whose look-up stopped keeps its "Watch Episode 2"**; the chip that said "Stopped partway" is gone where there's nothing to try again.
  - **The Games page's played-out games run again.** From December 24's releases every new one stopped at once (`[what-ifs] ... stopped`): the engine borrowed four words from a page's code, which a release doesn't ship to it. `tests/engine-files.test.js` reads every file it loads.
  - **The first-time tour is gone** (the user: "way old and outdated"), its pages, pictures and marks; two columns nobody reads stay till a clean-up (BACKLOG 987).
  - **The older Home is gone,** and Settings' switch back to it (docs/PLAN-hub.md, "Taking the switch away"). 47,000 lines went on December 24, and this is the last of it.
  - **Small:** a planned watch along keeps its row on a show's Tonight while an episode's on air; in a party a score's in the talk when the ball lands, not while it's in the air, and no live view shows a new score for a frame before; the heart in Start a game says where saved games are; "I've seen it" on Home ends straight with room round its words; an episode put right by hand on a season that's been over a week isn't said on Tonight.
  - To go back: `rollback.sh` to 5.20; 0517 may stay. An app left open from before keeps its old pages till it's closed and opened again.
- **2026-12-25 2:51 AM ET, under the standing word (0b998db28, branch `release-520`, migration 0508): release 5.20, somebody who comes back, a game you can be in by itself, a tap made with no signal, the app opened again where you were, what a real game on Christmas Eve showed, and the party.** 5,194 tests pass, none skipped, and three more since; types clean; the couch's own 43 games read by both releases on a copy, 2,539 reads, every one the same (`golden-copy.js`), and 52 made from two taped Survivors; the party's checks on the built page and the rooms; every page walked on a copy as the couch's three people. It answered 3 s after the switch; its cards were made beside the live release in 51 s, and 0508 went in before it.
  - **Somebody who comes back** ([PLAN-returns.md](PLAN-returns.md); the user's yes to its five answers, December 24, 5:38 PM): voted out and back in the game counts from the night they return, for the lineup, the draft, the pool and the picks, each said in plain words on the show's pages. Six old Survivors, four Australian ones and a Challenge can be put up now.
  - **A twist is told from its episode** (`season.rules.later`, docs/SHOW-GAPS.md row 26): a rule the show springs partway through is told only to whoever has seen that episode, everywhere rules, points or a stage are read, and nothing says there's something to come.
  - **Just this game** ([PLAN-ways-in.md](PLAN-ways-in.md), slice 1a): an invite to a game puts nobody on the couch. "Just this game" on somebody's sheet takes them off it and leaves them their picks; the desk says who's in a game and not on its couch. A name can be as short as Mo; the username under it still has three letters. On a slow first load, somebody with only a sport no longer gets the older Home.
  - **A tap made with no signal** ([PLAN-lost-signal.md](PLAN-lost-signal.md), 0508): it goes when the signal's back, counts if it was made in time and comes within five minutes, and says which. Nothing's said twice, and "No signal" is said where it used to go on saying Live.
  - **A show's Games tab, the rest of it:** tonight's block with who's watching, Our season (points added up, who won each episode) and How Episode 5 went, for everybody at once.
  - **Watched on a real game** (Texans at Eagles, December 24: seven phones in on real invites, a party of five, a hundred in one room, and four strangers on the live /play), about forty things, nearly all mended that night:
    - *The app's own calls:* there's always one at half-time (one game in three had none), 12.2 a game over 2025's 272; never the same thing twice while the first is still open (one game in four did: "Bigsby to 80" at 10:14 and 10:35 PM); a call slides out for somebody who has written something (one word in the talk used to stop them for the night on Android); asked in one place at a time; the count is who's in; a play ESPN takes back takes the bar back too; a friend's call settles in the talk on your own clock; answering one tells nobody "New league members".
    - *The live view rests:* the ring round the Live dot was drawn every frame and kept a phone busy 32 to 41% of the time for three hours; now 5%. One reason a phone closes an app.
    - *The field* says "End of the 1st", "Timeout" and "Halftime", a label turns to the side it fits on, and whose ball it is steps out from under Replay.
    - *Make a game* opens in under a second (6.9 s that evening: it read the whole league's averages for a man or two who's hardly played).
    - *Told how it went* within the hour: the hourly job told nobody of the finals it had just kept, so they waited for the next one, up to two hours (tried on that night's copy: told once, by the run that finds it). BACKLOG 963 is the rest: within minutes. And a week's picks left open move by themselves when a game on them ends.
    - *Whose is whose:* somebody who joins takes nobody's animal; a word can be taken back in a game's watch along; somebody waiting for kickoff goes on as it begins; a week's sheet and the league's page keep every record but the ones that could tell.
  - **The app opened again on what you were watching** (BACKLOG 955; the user, December 24: "PWA have a stubborn habit of managing itself and closing on its own"): closed by the phone during a game or an episode, its icon goes straight back to it, for as long as it's on: the same moment, the same place in the talk, half a message still typed, drawn from the phone's own copy before anything's asked for. Back, the x and a push that opens Home still go Home; nobody's taken back to what they closed; nothing past their own clock is ever drawn. `RESUME=off` in the server's settings turns it off. The service worker goes to v9.
  - **A game that's over** never asks whoever runs it to open a waiver window (the user's own page, 10:48 PM; the page itself is being redesigned: BACKLOG 958).
  - **A sport's first screen after a release** no longer waits for the season to be added up: its sheets are read in the quiet (4 to 6 s that day).
  - **The party** ([RELEASE-ROOMS.md](RELEASE-ROOMS.md)): friends in one room at /play by four letters, on Cloudflare (room.gameyourshow.com, put up the evening before with the user signed in, and again at 3:15 AM), up to 100 in a room. Caddy's file went live at 3:16 AM and the switch (`/opt/gys/rooms-on`) on right after; without it /play is as it was and four letters are a 404. Mended from the night: everybody has one table, whatever one phone makes of a question (a hundred people ended with two winners); talk that a crowd can read; the host's tools (who's typing the most, stop, remove, ask the room); trivia at half-time (the user, 11:25 PM: "like the in game calls. But no points"; [design-round/halftime-trivia.md](design-round/halftime-trivia.md)): ten questions on the game's own card, and the crown for the second half; a passed-on question's words are the app's own, never whoever sent it's. Tried on the live site at 3:18 AM with two phones: started, joined by the letters' own address, talked, a question answered, no page errors. The user tries it on two of their own before the 1 PM game.
  - **GitHub's hourly job** says how many and what went wrong, never who or a game's name: the repo's job logs are public.
  - To go back: `rollback.sh` to 5.19; 0508 may stay. An answer sent late since is only an answer to it.
- **2026-12-24 11:36 PM ET, on the user's yes (December 24, 5:38 PM; ed11a47ab, branch `release-519`, migration 0520): release 5.19, a show's pages right on every kind of show, everybody's faces on its Games tab, and one row a show.** It answered 4 s after the switch; its cards were made beside the live release in 50 s, and 0520 went in before it. 4,988 tests pass, none skipped; types clean; golden the same on 74 games and 9,712 reads; five browser checks of the show pages on the package; every page of the couch's own shows walked on a copy as its three people at 412 by 760, no errors.
  - **A show's pages on every kind of show** ([design-round/every-show.md](design-round/every-show.md); the approved redraw of a show's Tonight, Episodes, Cast and reveal with it): a race's night is everybody's place, a dance's the judges' scores; teams, then pairs, then each on their own, each stage by its name; two people who play as one are one picture; nobody "wins" Below Deck; "At risk" where a vote only puts people up. Nothing in the code asks which show it is. 0520: what's watched is an episode everywhere, a leg only where it's raced.
  - **A show's Games tab** ([design-round/show-games-tab-spec.md] on branch `show-games`): How we're doing, a line a person and their place in each game (Won, once it's over), a tap for you and a friend; What's on, each game with everybody's castaways under it; on your own against bots, a line a game with how far ahead or behind. What's due stands over it, once.
  - **One row a show in Add a show** (`scripts/dev-test/check-one-row.js`): "Survivor, pick any season"; the season's chosen after the tap, "Survivor 12" goes straight to it, and somebody who has this season is asked which other.
  - **The card for what isn't in yet** names the episodes that aren't ("Episodes 11 and 12"), not every one ever asked for.
  - **The library's importer** takes Australian Survivor's first season, a show TMDB counts differently, a team's win as the whole team's, and who came back counted council by council.
  - **The desk** keeps when a stage of the season began from an admin who hasn't got there ("started", and Show it). `scripts/server/season-rules.sh <name>` changes one season's rules on the server, tried first and undone to the letter (DEPLOY.md); The Challenge 42's Final was the first, that night: 64 reads of the one game that plays by them, the same before and after.
  - **GitHub's hourly job** hadn't run from 3:08 to 6:19 PM on December 24: 5.15 had put a colon in a plain `run:` line and GitHub couldn't read the file. Its sports step had never had the push keys either, so a week's picks still to make reached the bell and no phone. Both mended the same evening; tests/workflows.test.js holds them, and status.sh says when the job last went right.
  - To go back: `rollback.sh` to 5.18; 0520 may stay.
- **2026-12-24 5:29 PM ET, released under the standing word (cdf44a4da, branch `sheets-quick`, no migration): release 5.18, a sport's pages quicker before the night's game.** It answered 3 s after the switch; its cards were made beside the live release in 48 s. 4,852 tests pass, none skipped; types clean; 645 whole page reads the same as 5.17's for the couch's three people (scores held, showing, one game shown; picks open, a game on, a week over); walked on the copy, no errors.
  - **A week's box scores are added up once** (`src/lib/server/sports/score.ts`, `keptWeek`), for a week whose games are all over, and kept till one of its rows changes; a week with a game on is added up as before. Every read that grades a sport's game (a matchup's page every half minute, a sheet of picks, results, a card) had added up its whole season's: 126 of a read's 145 ms of work, and three times that on the server's one core.
  - **A sport's results** ask for every season's games at once: 118 questions to the database down to 34 (`results.ts`, `eventsFor`).
  - **The same answers:** every sports game on the couch's copy (48, on 19 seasons), at every mark, first read and again, and with a game on: 1,866 comparisons with 5.17's, none differ (`scripts/dev-test/season-games-same.js`); the evening's calls, 48 of 48.
  - **At the server's size, 5.17 then 5.18:** a matchup's page opened 3.6 s then 1.3, asked again 2.6 then 0.9; a pick 2.9 then 0.6, and Home after it 4.6 then 1.3; two cards made in the quiet 3.2 then 1.3; memory at its most 290 MB then 258.
  - To go back: `rollback.sh` to 5.17.
- **2026-12-24 4:37 PM ET, released under the standing word (a5cc1c590, branch `release-517`, no migration): release 5.17, the homepage put right on a phone 412 by 760, and Christmas's games on Home.** It answered 2 s after the switch; its cards were made beside the live release in 18 s. 4,852 tests pass, none skipped; types clean; the homepage swiped top to foot on the package and looked at on the live site at 412 by 760; walked on a copy of the couch's own data as its three people and as a stranger, no errors.
  - **The homepage at 412 by 760** (the user's own phone with its address bar; 5.16 had been looked at on 412 by 915): the leagues' names have a band of their own over the two teams' big letters, which had cut into NHL and NBA; "Your team" is clear of the friends' faces under it. `scripts/front/beats.js` now holds pictures, badges and drawn letters against words, by what's really drawn at each place, at six sizes (`--quick`).
  - **Home's days** list a league that's yours when none of your teams plays that day (all its games up to three, then the first ones and how many more), and a day with only a few games on. Somebody with only shows still sees no sports.
  - **A sport's set-up cards** say what they do: at your own pace it's the result that waits, never the lock; "Lineups lock" is gone from a one-game game; a week's picks and a fantasy lineup lock as each game starts.
  - **A lock today** says its day once: "8:15 PM tonight", "1 PM today". It had said "tonight 8:15 PM tonight", and for a show at eight "tonight PM tonight".
  - To go back: `rollback.sh` to 5.16.
- **2026-12-24 4:02 PM ET, released at the user's word ("Can we push what we can, especially the homepage"; babe8a3c2, branch `release-516`, migration 0515, one new column): release 5.16, the homepage one swipe at a time.** It answered 3 s after the switch, with 150 cards and 68 marks made beside the live release before it (65 s). 4,849 tests pass, none skipped, on this commit; types clean; the homepage's own check on the package and on the live site; walked on a copy of the couch's own data as its three people and as a stranger, no errors.
  - **The homepage** (signed out; `src/front2/yours`, [design-round/front-page-2.md](design-round/front-page-2.md)'s last part): 24 stops, one ordinary swipe of a thumb each (it was 41, and 14 of them stopped between two things). A change to a game is said out loud on a page of its own ("or with a captain", "or with three lives"); each kind of game says how it's won in one bold line; sports are one stop; the bots are at a party, by name; own pace is one scoreboard that ends with "You're first". The strip's bars are 44 px to a finger; Next and Back come up for a keyboard or a screen reader. The first screen lifting by itself no longer moves Save my spot from under a finger. To take the page alone down: [RELEASE-FRONT-PAGE.md](RELEASE-FRONT-PAGE.md).
  - **A league's Games tab:** on the day of one of our games, What's on begins with "Who's watching?" and "I'm in" (0515, `sports_watching.starts_at`): the couch sees it, nobody's phone buzzes, and nobody "is watching" till they've opened it. A game that's on now comes first, right under what's due, whether or not anybody's in it. How we're doing says which column its list goes by.
  - **Scoring** says of a moment recaps often leave out that they do ("Recaps rarely mention this").
  - **Cards made in the quiet:** a card's own moment can wake them ten minutes after the last, not thirty; a finished game's card isn't made again at every kickoff of its season; the work runs in the pages' own copy of the code. On the package at the server's size, 5.15 then 5.16: the app's memory at its most 342 MB then 303; a first Home after the hourly job 1.2 s then 0.8.
  - **The show library:** Survivor 50 to 44 went in this afternoon, about 70 s of the server's processor each, one at a time with nobody on.
  - To go back: `rollback.sh` to 5.15; 0515's column may stay.
- **2026-12-24 3:02 PM ET, released under the standing word (34623b5a8, branch `release-515`, migration 0514, triggers only): release 5.15, the app as wide as the phone, kept pages made again in the quiet, and a stranger's first minute in a week's picks.** It answered 2 s after the switch, with 150 cards and 68 marks made beside the live release before it (73 s). 4,844 tests pass, none skipped, on a database of its own; types clean; walked on a copy of the couch's own data as its three people and as a stranger, at 390, 412 and 440, with no errors.
  - **Every page is the phone's own width** up to 600 px (`--nd-col`, src/app/(new)/new.css): a 390 px column left a dark strip down each side of anything wider (11 px each on a 412 one). 390 in the middle from 600 up, as before. `check-phone-widths.js` opens some 95 pages at 390, 393, 412 and 440 and names what stops short, sticks out or is stretched.
  - **What moved while nobody was on is made again before anybody comes** (BACKLOG 742; `src/lib/server/cards-quiet.ts`; the user's first Home on December 24 took ten seconds): half a minute after a look, a write, an import, the hourly job's knock (`POST /api/moved`, open, heeded once in twenty minutes) or a card's own moment, one at a time, three minutes' work an hour, off with `CARDS_QUIET=off`, one line a pass in the log ("[cards] in the quiet: ..."). A sport's results join the first looks made beside a release. 0514: a show's pictures, a season's name and a third or later season put no kept card out. A card whose own games are over is kept while another of its season's is on.
  - **A call's first tap** asks the database 42 times in a row, not 110; `/api/sports/calls` no longer reads each game's state once a game of its season (14 MB on the couch's copy). 342 starts compared with the old code's: the same.
  - **Timed at the server's size, 5.14 then 5.15:** a first Home after the hourly job 7.5 s then 1.2; after an import 8.5 then 1.4; the NFL's Games tab on its first opening 8.2 then 1.3, and 1.15 with a game on. The app's memory at its most 300 MB then 342, of the 1 GB; on the server after the switch 221 to 241 MB, 592 free.
  - **Somebody who came by a link to a week's picks:** "Week 16 picks", "Tap who you think wins"; one arrival is one notice to the couch, whatever they came for; their first Home says "Finish your picks" and, with them all in, "See your picks"; Games leads with the sport for somebody who watches no show. A winner tapped by itself still asks nobody for the rest.
  - By the numbers counts shows alone as "on your list" and "most watched".
  - The hourly workflow (`reminders-waivers.yml`) has a last step that tells the site it wrote; it does nothing before this release's route is there.
  - To go back: `rollback.sh` to 5.14; 0514's triggers may stay.
- **2026-12-24 1:20 PM ET, released under the standing word (aa60ed8ef, branch `release-514`, no migration): release 5.14, an invitation to a sport asks nothing, Christmas on two leagues' Games tabs, and Add melting into Home's row.** Answered 3 s after the restart, its cards made beside the live one in 55 s; nobody had been on for 40 minutes. 4,827 tests, none failing or skipped; walked as a stranger with a week's link (a new account, straight into the picks), then as each of the three.
  - **A sport is live, so nobody's asked how far they are in one** (`src/new/welcome/places.ts`; the user, 12:45 PM: "It's incorrectly showing How Far Are You in NFL 2026 ... shouldn't they always be live? At least with sports"). The league is followed with no place in it; an invitation with nothing to ask lets somebody straight in; its line says what you'd do ("Pick who wins each game"); a couch's own invitation lists nothing that's been played out (it listed 28, a season each). A game's link still puts whoever joins on the couch, and now says so before it's sent; "Just this game" is being planned (branch `ways-in`).
  - **Christmas** ([league-games-spec.md](design-round/league-games-spec.md); `src/lib/sports/big-days.ts`): the NBA's five as a sheet of their own, the NFL's three on Week 16's, one tap a game, on the day before and the day.
  - Nobody's told when somebody walks onto a week's picks by tapping a winner, and nobody's reminded of a week for one tap (`pick-pushes.ts`); a winner tapped in a league you don't follow doesn't put it on Home.
  - **Home:** the row of posters melts into the page at the phone's edge with Add's plus on its own, a whole card at the end (the user's pick of five: "Sure let's go with D"); a league you follow leads a day it plays, before a season that's over; one behind reads "1 episode to watch", never how long it's been out.
  - About lost "What we can see" (the user: "We don't need this section"); Settings, Who sees what, still says it.
  - The show library's importer takes a season's own rules, where each answer came from, and a reunion left out, for the back seasons; a card says "Played an advantage" where it was one.
  - To go back: `rollback.sh` to 5.13.
- **2026-12-24 11:23 AM ET, released on the user's word (9:13 AM: "The pages look much better, I approve"; 5076efb55, branch `release-513-all`, migrations 0509 and 0512, both only add): release 5.13, a league's Games tab as "Us", every page redrawn that hadn't been, but a show's, and the new Home for everybody.** Answered 3 s after the restart, its cards made beside the live one in 59 s; nobody had been on for 37 minutes. 4,795 tests, none failing or skipped; walked as each of the three on a copy of the couch (every page, then Us, then the foot and the couch's sheet), no errors.
  - **A league's Games tab is Us** ([league-games-spec.md](design-round/league-games-spec.md); the user's pick, 7:13 AM): how we're all doing on top, a line a person, last week and the season; you and a friend pick by pick; a week's games with everybody's pick; what's on; Start a game by how long it lasts. **A week's picks are always there with nobody starting them** (`week-picks.ts`: one sheet a couch, made by whoever picks first), and a pick on a matchup's page counts on it. It goes by who wins and nothing else.
  - **A league's pages** ([look-league-spec.md](design-round/look-league-spec.md)): the schedule, standings, the playoffs as a bracket, players by what they lead, a team's page, a draft, a lineup. A game you're hiding covers itself and never the page: the record, the place, the streak and the best players leave it out (tests/sports-team-held.test.js).
  - **The couch's pages and running a game** ([look-couch-spec.md](design-round/look-couch-spec.md)): the bell (answered in place), Who joins in (was Power rankings), Head to head, the trophy shelf, By the numbers, your record, planning a watch along, Manage this game, Games you run, Results, Recent changes, Start a game's settings, the public pool.
  - **Changing the points, on Scoring** ([RELEASE-SCORING-2.md](RELEASE-SCORING-2.md), 0509): Reset, Clear all, No negative points, points saved with a name; what a change does to everybody's place before it's saved; everybody told once.
  - **The new Home is everybody's** (0512, `user_settings.hub`: null means the new one now, 'today' the older one, chosen in Settings; [PLAN-hub.md](PLAN-hub.md)), and **"Ask them" is on** (app_settings `watch_ask`): somebody's couch asks each of its people once, ever, "What do you watch?", on their own Home; no push.
  - **A page is sent only what it needs before it can be used** (BACKLOG 883): Home 1,933 to 1,451 KB of script, a game 1,930 to 1,507, a matchup 1,858 to 1,374. **Nothing on every page may import** show/watch-along, sports/live-view, sports/make-game, couch/gallery-bold/bold-sheet or backstage/game-settings, or the weight comes back: `page-scripts.js` on two packages says so.
  - Chat's first release, its second part: a rewatch warns too, counts go by Home's marks, an edited question is a line. The watch along's start screen moves nothing from under a thumb (859).
  - **Home's Add button is the row's last card**, only its edge in sight till you slide there (the user, 10:35 AM: "Personally the sliver, then if you scroll all the way to the right it's a full card"), and **Home ends with a quiet foot**: Game Your Show (the front page, which answers anybody, signed in or not), About, Terms (a stand-in, BACKLOG 924).
  - The couch's own sheet has a way into Who joins in, the Trophy shelf and By the numbers, by those names (tests/couch-doors.test.js). Your record says picks on one game or one week of a sport in a line a league.
  - "Run it back" is "Play it again", and "Where everyone is" is "Who's seen what", everywhere.
  - To go back: `rollback.sh` to 5.12, which reads 'today' as the older Home and null as it did (the older Home too, for whoever never chose); points saved by name wait in their table.
- **2026-12-24 9:35 AM ET, released on the user's word (December 23 and 24; 447aa0925, migration 0503, which only adds): release 5.12, the show library,** and two spoilers closed before the night's game. Nobody had been on for 45 minutes; the site answered 2 seconds after the switch. Types clean, 4,668 tests with none failing (three that need a database run by hand), and each of the couch's three walked on a copy, before and after the first shows went in.
  - **The library** ([RELEASE-LIBRARY.md](RELEASE-LIBRARY.md), [PLAN-show-library.md](PLAN-show-library.md)): whole seasons brought in from a file, on the server alone (`scripts/server/library.sh`), taken back while nobody's used them; "What do you watch?" and Add a show offer what your couch watches, what's on now, what starts soon with its day, and what's just finished; a season that hasn't started has its own page, with its days to go; a season goes by what its network calls it ("The Traitors: New Blood").
  - **A show of teams of two**, and every question our bot asks says a season as people do (BACKLOG 903, 904; before January 14).
  - **Two spoilers in sports, live until now:** a game you're hiding was counted into players' season numbers (the Players tab, a player's card, a pick's numbers, the watch along's players) once it wasn't today's any more, and Standings and Playoffs showed the whole table for a moment, until the week's games were in. `useHeldFrom(league)` reads the hold's whole window and says nothing before it knows. tests/sports-held-from.test.js draws the screens and reads what they ask for.
  - Add a show lists the couch's shows alone: five football teams' seasons stood there as shows, with one picture between them. Go to show's sizes on the smallest phones; the tour's line about the posters.
  - **The library's key** was made on the server before the switch (`LIBRARY_KEY` in the app's settings, never printed), so one restart did for both.
  - To go back: `rollback.sh`; 5.11 doesn't read what 0503 made, and a season brought in stays, as any show does.
  - **The first shows, 9:38 to 9:41 AM:** Dancing with the Stars 35 (251 results), Hell's Kitchen 25 (384), The Great British Bake Off 17 (115), RuPaul's Drag Race 19 (not started), The Traitors 5's cast and its name, and New Blood's name. 48, 65 and 29 seconds for the three long ones, and under 2 for the rest; no errors. The user looks at these before the rest go in.
  - `library.sh` left its folder in the server's /tmp (it belongs to the app by then): taken away by hand, and the script asks for it with sudo from the next release.
- **2026-12-24 8:49 AM ET, released on the user's pick (7:13 AM: "go to show"; b2eabb8c6, no migration): release 5.11, a way into a show from Home, a league's own Scores switch, and a freeze that could have taken the whole site.** Nobody had been on for 20 minutes; the site answered 2 seconds after the switch. Types clean, 4,626 tests pass (the three that need a database run by hand), every part of the Home check passes but two measures of the check's own, and each of the couch's three walked on a copy with no errors.
  - **Go to show** ([PLAN-hub.md](PLAN-hub.md), "Go to show"): one button under the name on every channel of the new Home ("Go to Patriots", "Go to NFL"), where the only ways in were a line of words and the picture. Nothing's ever over it, on any phone from 320 by 553 up.
  - **A betting pool with a bot in it could stop the server for good** (`wallet/index.js`): asked with the largest number there is, a halving never ended, and one read held the only processor. Found by the session drawing a show's Games tab, on a copy. It never happened live, by the server's own processor time since December 17. Two tests hang without the fix.
  - **A league's own Scores switch** ("After I watch", "Straight away") is followed wherever a score, a record or a result is said, both ways round (BACKLOG 902); a league's past results stand newest first, the newest day alone open (897, 898).
  - Home's big number says many as many ("9 Jury votes received"); a number kept from before is made again.
  - To go back: `rollback.sh`; nothing in the database changed.
  - After it: the warm-up took 45 seconds beside the live release; no errors in the log.
- **2026-12-24 7:25 AM ET, released on the user's yes (7:13 AM; 26f70eeed, migrations 0502 and 0511, both only add): release 5.10, a week of TV under Home's posters, one card for a face, and what's due to its end.** The person who'd been on last had left 17 minutes before; the site answered 2 seconds after the switch. Types clean, 4,600 tests pass (2 skipped), and each of the couch's three walked on a copy of production with no errors.
  - **Home** ([home-below.md](design-round/home-below.md)): the week's days and what's on each, a day's whole list a tap in (what the TV guide was; `/home/guide`'s old address lands on the week), a friend's line that opens to everything they're on, Add always in sight at the end of the posters, and Add a show redrawn. **"Ask them" is built and off** (a couch asks its people once what they watch; 0502 keeps who was asked and when).
  - **A face opens the same card everywhere** ([one-face.md](design-round/one-face.md)), at the part that was tapped: your games with them, episode by episode, votes, every stat, their story. Four sheets and a page went for it. `tests/one-face.test.js` fails for any new face whose tap goes elsewhere.
  - **What's due** ([PLAN-games-due.md](PLAN-games-due.md)): a save on a game's own page brings the next game's move; a pick that never went in is said once, quietly; trivia and an episode's calls sit in "If you like" and are put away one by one (0511, `put_away`: a row a person, season and thing).
  - The hourly job no longer fails once a day on the paused preview site.
  - To go back: `rollback.sh`; 5.9 doesn't read the new column or table.
  - After it: the warm-up took 48 seconds beside the live release, 142 cards were ready at the switch and none had to be made after it; no errors in the log.
- **2026-12-24 2:53 AM ET, released on the user's word for the row (8517e827f, gys-8517e827f-x64, no migration): release 5.9, the row of posters on Home only browses,** and a seat put back in a game has what it had. Answered 4 s after it started; no error. 4,568 tests pass, 2 skipped, none failing; the row's own check, 205 at four widths and on a phone four times slower, all pass; walked first as this package on a copy of the couch.
  - **The row (the user, 1:14 AM: "the swiping here should just navigate the shows in the bar"):** a thumb on it moves the row by the browser's own scrolling and nothing else, so no request goes out and nothing is styled again while it moves (BACKLOG 880 closes); a tap on a poster goes to that show; a swipe on the big part on top changes the show, and the row brings its poster into view by itself.
  - **Put back in a game** (the desk, or Undo): a pool's seat used to come back as a new one with no points and no way to start. Now it's their own seat with what they did in it, and the desk says first which episodes count as missed. The state is the same byte for byte through taken out and straight back, in four kinds of game.
  - **A release nobody waits for (BACKLOG 890), its first real try:** deploy.sh now starts the new release beside the live one first (port 3001, nobody sent to it, its connections read-only, none of the keys that send anything), has it make the recent people's first looks into two side tables, and stops it before the switch. Here: 3 people, 15 calls, in 55 s, none failed. On this PC, held to a machine this size, a first Home right after a restart went from 30.9 s with 32 of 35 cards to make to 7.2 s with none.
    A release takes about a minute longer for it. With under 250 MB free, or if anything goes wrong, it says so on an `ahead:` line and goes on as before; `AHEAD=off` leaves it out. **So a migration that runs before the switch may only add:** the release still live runs on it for up to two minutes.
- **2026-12-24 1:08 AM ET, released on the user's yes (10:45 PM; 74dd4c33e, gys-74dd4c33e-x64, migration 0510 in two halves): release 5.8, what you said, on the episode you said it about** ([RELEASE-TALK-1.md](RELEASE-TALK-1.md)), and small fixes. Answered 2 s after it started, 36 s after the upload began; no error; 218 MB of memory a minute later. 4,565 tests pass, 2 skipped, none failing; walked first as this package on a copy of the couch, as each of the three of them, and its migration rehearsed there in the same order.
  - **To go back: `bash scripts/server/talk-back.sh`, not rollback.sh** (which refuses, and says so): the release before would list what was typed in watch alongs in Chat. deploy.sh refuses a package from before it too.
  - **0510** gives `chat_messages` the episode and minute a line is about, and where it was said; its second half, run once the new release answers, copies the lines typed in shows' watch alongs beside Chat's (13 on the December 22 copy). The old rows stay where they are.
  - **Two leaks closed that were live before it:** a question somebody typed in a watch along was pushed word for word to friends who hadn't started the episode; and somebody watching privately had their own question sent to the couch with their name. Now it's heard at its moment on each person's own clock, the push says who asked and on which episode, and a private watcher's is theirs alone.
  - **A tap in the first moments after a page loads** goes where it was meant (BACKLOG 881): nearly all of those on a show's Games tab were lost before, 0 of 160 now.
  - **Reminders that never came:** a season-long Pick'em and head to head are reminded now, once a day at most and one push over all of somebody's games; a full NBA, baseball or hockey lineup is no longer called short; a season league's next week is made within the hour of the last one ending.
  - A notification's badge in a phone's status bar is our mark's shape, where it was a white square (`public/sw.js` is at v8).
- **2026-12-24 12:41 AM ET, released on the user's yes to both (10:45 and 11:15 PM; dba9b6c91, gys-dba9b6c91-x64, no migration): release 5.7, what to do and when it's due on the first screen, one Scoring page, and the reason Home's cards kept being made again.** Answered 3 s after it started, 30 s after the upload began; no error; 329 MB a minute later. 4,518 tests pass, 2 skipped, none failing; walked first as this package on a copy of the couch, as each of the three of them.
  - **What's due** ([PLAN-games-due.md](PLAN-games-due.md)): one button on the Games tab for whatever's next, a line a game from four games, "If you like" with an × for what's optional, Tonight's due above Watch, and one push for everything due that night. On a made-up couch, 31 of 35 first screens say what, when and where, where 12 did.
  - **Scoring** ([scoring-spec.md](design-round/scoring-spec.md), its first release: reading only): every game's points on one page, `/show/<id>/scoring`, biggest first, in the front page's look. Its sums were held to the engine's on every game in the December 22 backup, 608 pages, none wrong. `/api/leagues/<id>/points` answers more for it, from the same reads.
  - **Home's cards (BACKLOG 742), the second cause:** ESPN calls the bookmaker behind its lines "DraftKings" one hour and "Draft Kings" the next, on every game at once, and each switch was stored as a change to every game to come, so every season with a game that week had its cards made again. A line whose numbers haven't moved now stays as it was kept. **It needs this push as well:** the hourly job on GitHub stores lines too.
  - **ESPN's quick corrections (BACKLOG 746):** a final somebody plays on is read again about 30 and 90 minutes after it ends, by the hourly job: one ESPN read a game each time.
  - Every kept card is made again once after the start.
  - **Somebody was on:** their Home, asked for 14 s after the start, was given up on after 9 (32 of 35 cards to make again, before the warming had begun). Look who's on in a step of its own before a release; a release that warms itself before it takes over is in the BACKLOG (890).
- **2026-12-24 12:04 AM ET, released on the user's standing word (dfb280ec4, gys-dfb280ec4-x64, no migration): release 5.6, the old design taken out** ([RELEASE-OLD-DESIGN-OUT.md](RELEASE-OLD-DESIGN-OUT.md)), with the clean-up ([DEAD-CODE.md](DEAD-CODE.md)). Answered 3 s after it started, 29 s after the upload began; no error; 235 MB of memory a minute later, where 5.5 took 411. The package is **49 MB, where 5.5's was 105**: the embedding model and its runtime are gone from it. 4,445 tests pass, none failing; walked first as this same package beside 5.5's.
  - **The leak it closes:** the old design's server handed anybody in a game everything in it, results they hadn't watched included, to whoever knew how to ask, and fourteen saves answered with the same. No screen showed it. Those routes are gone, and a save says only that it's saved.
  - **Tried on this package:** three seasons played again, 74 games, 9,548 reads, every one the same as 5.5's; every page as each of the couch's three, 59 of 59, its words the same as 5.5's; 156 old addresses each landing on the page that does that job now; 34 saves; a page left open from 5.5 while the release changes under it, 9 of 9.
  - **To watch for in the log:** `/was/` (an old address opened) and a 404 under `/api/` (a page still open from before).
  - **Nothing of the database goes:** no column or table is dropped, so going back is `rollback.sh` alone.
  - **A sign-in that has run out** now goes to /signin on every phone that still holds one. Before, a phone without the new design's cookie went to the front page; that cookie went with the old design.
  - **Caddy's line is up too** (12:03 AM, `scripts/server/caddy.sh --go`, a reload): an `x-gys-ahead` header that comes from outside is dropped.
- **2026-12-23 (branch `home-below`, not released; migration 0502 adds three columns to user_settings).** Home's week on TV for whoever is on the new
  Home: `/api/listings/week` is now asked on their first Home of each hour, not only when the guide opened: one query (150 to 900 rows), kept five
  minutes in the server's memory. The daily listings job asks Reddit one thing more a day (last night's most commented episode threads) and keeps five
  show ids with counts in app_settings `tv_talk`. No new polling, schedule or service.
- **2026-12-26 (branch `air-hour`, not released; migration 0538: two columns on `season_episodes`, two small tables, the `season_air_dates` view made again): an episode whose listing gives no hour.** The bot's clock has one small question more, before what's fun to count: a season
  somebody follows or plays whose next episode is within a month and has no hour is asked about once (up to four tries; `air-hour` in the desk's AI use), our bot only, never a paid key. The daily listings job runs again the day it's released (`RUN_V` 4), for this. No new poll or read: Home and a
  show's page ask one more small thing only on such an episode's own day.
- **2026-12-26 (branch `tv-guide`, live with 5.27; migration 0533, a table of its own, `tv_fame`): the guide puts first what's worth it.** The daily listings job
  also asks TMDB how well known each of the week's shows is and what's trending: about 130 small asks a day, five at a time, with the key the site has
  already, and up to 12 more of TVmaze's for trending shows it hasn't met. About 100 to 200 small rows, not backed up (made again daily). With TMDB down
  what's kept stands. The week's read is one more small query in the same trip. The job runs again once by itself after the release (`RUN_V` 3).
- **2026-12-23 (branch `old-design-out`, over release 5, the arrivals alert and the clean-up; not released; no migration of its own): the older design taken out** ([RELEASE-OLD-DESIGN-OUT.md](RELEASE-OLD-DESIGN-OUT.md)).
  - **Less asked of the server:** its pages asked for a whole game every 15 seconds while one was open, and that route is gone. An old address costs one session read, one query and a redirect
    (`/was/…`); an /api address with no route answers in words with no database at all.
  - **Less to send:** 137 KB fewer of scripts (zipped) on every signed-in page; the package is 41.7 MB (the live one 97.6, the clean-up's part included).
  - **Look the day it's released:** every kept card is made again once; `/was/` in the log says who still comes by an old address.
- **2026-12-23 (branch `clean-up`, cut from release 5 at 2d4bc28a2, not released; no migration): code nobody uses taken out** ([DEAD-CODE.md](DEAD-CODE.md)). It goes live after release 5, never with it.
  - **The language model is gone from the server.** After every stored episode it turned the research into vectors for one button of the old design (7 s of the one
    core the first time, 2 to 3 s after, for nobody). Nothing fetches it at build, nothing traces it into a route, and `episode_text_chunks` gets no new rows (the old ones stay).
  - **A release is 44.8 MB zipped and 161 MB unpacked** (release 5 as it was built the same way: 97.8 MB and 264 MB): the model 35 MB, its runtime 44, its library 19, and the old `/mock` 4.
  - Eleven API routes, a push nobody could send (Remind everyone) and `/mock` answer 404 now. No clock, job, table or service is new; nothing polls more.
  - **Look the day it's released:** every kept card of a game still being played is made again once (the packages and the engine's files are part of what they're kept by):
    `[cards] warmed after the start` says how many. After the next episode is stored, its research is there and the log says nothing of `embedded`.
- **2026-12-23 10:16 PM ET, released on the user's standing word (bfc236a7b, gys-bfc236a7b-x64, no migration): release 5.5, what's due said truly, a quicker Home, and one flick, one poster.** Answered 2 s after it started, 50 s after the upload began; no error; 105 MB, 411 MB of memory a minute later. 4,509 tests pass, 2 skipped, none failing; walked first as a built release on a copy of the couch.
  - **Home, on a copy of live's data at 16 ms a trip:** its own read 830 ms to 245 (18 trips one after another, now 2 to 4), its whole call with the couch's part 700 to 435; a show's games 550 to 430. Every answer the same but where noted in PLAN-speed.md. On live it was 2.4 s with nothing to make; the first visits after this say what it is now.
  - **What's due** is held to one truth by `due-check.js` (48 kinds of game, three paces, eight moments, four seats; about 25 minutes a pace, 450 MB, no server): a false "All set", a gap told to somebody behind that gave away who'd gone home, lock times already gone. Run it before a release that touches any of the places it lists (PLAN-games-due.md).
  - **The hourly job on GitHub changes with this push:** somebody an episode behind hears "Watch Ep 5, then pick who stays" and lands on Tonight, further back nothing; the optional add/drop push is gone. Same reads, one more join on `league_memberships`.
  - **The row of posters** is moved by the browser for a slow thumb and by `slide.ts` for a quick one; it styles more while it moves than it should (BACKLOG has the leaner version that isn't ready).
  - Every kept card was made again once after the start (the engine's files are part of what they're kept by): 25.4 s for three people's first looks, none failed.
- **2026-12-23 6:58 PM ET, released on the user's standing word (0401e412b, gys-0401e412b-x64, no migration): release 5.4, one line a league everywhere somebody's shows are listed, the watch along's fixes, and a spoiler closed.** Answered 3 s after it started, 46 s after the upload began; no error; 105 MB, 246 MB of memory a minute later. 4,494 tests pass, 2 skipped, none failing; walked first as a built release on a copy of the couch, as each of the three of them.
  - **The spoiler, live since the watch along could hold a score:** somebody with sports scores held who opened a game that was on saw their friends' whole chat until the game's first answer came, a quarter of a second here and as long as ESPN takes elsewhere. No score was in it, only friends' words. Now nothing of the game is drawn till it answers. It was all on the phone, so the log couldn't show it.
  - **Reads:** a watch along's poll also asks for what's been written since the last one, whatever its minute (`watchRead`), in the same query. `/api/me/follows` is new: one switch over a league's seasons, one write. Who follows what is left out by the server for somebody who doesn't share it (`guard.ts`), where the phone used to.
  - **Home, read from the log this evening:** the first look in 98 minutes, with two hourly jobs between, had **0 of 35 cards to make** (6:52 PM) and took 2.4 s on the server, where such a visit took 6 to 21 s all week; the next, five minutes on, 2.5 s. So the cards are no longer it. What's left is the ten or so trips one after another that a Home makes with nothing to do.
- **2026-12-23 5:12 PM ET, released on the user's standing word (242cffe47, gys-242cffe47-x64, no migration): release 5.3, a sport's game that's over keeps its cards, last week's scores let go, plainer words.** Answered 2 s after it started; no error; 105 MB. 4,477 tests pass; walked first as a built release on a copy of the couch.
  - **Why:** a week of the log had 33 returns to Home after half an hour or more away, and nearly every one took 6 to 21 s, release or not: most of a Home's cards were being made again. **One cause is mended here:** a finished one-week sports game never knew it was over, so its cards lapsed every six hours for good; now they're kept a week, and a correction or a change still makes them again at once (14 kinds of write on 24 finished games, 336 in all, each card then the same as one made from nothing). On a copy, a Home after a night away: 8.3 s before, 1.0 after.
  - **A second cause isn't found yet:** something in or around the hourly job moves the couch's seasons on the live database and not on a copy. So the log says it now: `[cards] home: 19 of 35 to make: 19 its season moved` on the server, and `[sports-refresh] seasons and games moved: ...` by step in the job. Not the betting lines (`odds_at` is ignored, one line moved one season), not the clock, not ESPN's second address.
  - The job's "60 corrected" and "32 corrected" on the afternoon of the 23rd were release 5 catching up once on what it keeps of a final: 0 since.
- **2026-12-23 4:29 PM ET, released on the user's word ("release the watch along"; 6091f4684, gys-6091f4684-x64, no migration): release 5.2, the new watch along** ([RELEASE-WATCH-ALONG.md](RELEASE-WATCH-ALONG.md)), and bots that look like robots and are called bots. Answered 2 s after it started, 47 s after the upload began; no error; 105 MB. Tried first as a built release on a copy of the couch: a watch along opened and started on five shows' episodes as each of the three of them.
  - **Nothing new to run or to set.** The reads a watch along makes are the ones it made (the clock, the talk, results, Reddit), with a little more in each answer. Its first real live night is that evening's basketball: `[timing]`, memory and Reddit's calls are being read from the log as it goes.
  - **Caddy's line is not up yet:** `scripts/server/caddy.sh` shows it (it drops an `x-gys-ahead` header that comes from outside), `--go` puts it live with a reload and no restart.
- **Not released yet (branch `talk-1`, 2026-12-24): Home counts what was said by your own marks.** Couch points and By the numbers wait for Home's marks before they ask (no query more; one trip deeper, beside reads that go deeper already), and an edit on an episode's line reads its text (one query, on an edit alone).
- **Not released yet (branch `talk-round`, 2026-12-24): Talk's slice 4, one Chat for the couch** ([RELEASE-TALK-4.md](RELEASE-TALK-4.md)), migration 0513, one column. Its poll is in the table above. Nothing new to run or to set.
- **Live since 5.8 (branch `talk-round`, 2026-12-23): Talk's slices 1 and 2** ([PLAN-talk.md](PLAN-talk.md)), migration 0510. What's said in Chat and in a show's watch along is one table, `chat_messages`, with five columns more
  (`episode`, `at_ms`, `answers`, `to_user`, `said_in`: about 12 bytes a line) and two indexes; on December 22's backup it fills in 42 lines' episodes and copies 13 lines from `watch_reactions`, which stays as it is for two releases. It takes well under a
  second. Reads cost what slice 1's do (measured, `scripts/dev-test/said-cost.js`: the same queries, a watch along's poll 20 in 9 trips); posting to a show's Chat asks two small things more. Backed up with their table; a backup from
  before it is filled in as it's restored. Nothing new to run or to set.
- **2026-12-23 3:24 PM ET, released on the user's word (fa6b21919, gys-fa6b21919-x64, migrations 0505 and 0506): release 5.1, the new front page, a moment somebody adds looked up by our AI, the admin's alert when somebody arrives, and release 5's first fixes** ([RELEASE-5.1.md](RELEASE-5.1.md)). Answered 2 s after it started, 47 s after the upload began; no error; 331 MB a minute later; 104.9 MB (275 unpacked).
  - **gameyourshow.com signed out is `play/front.html`** (73 KB on the wire) with 371 pictures beside it, handed out by Caddy and kept by a phone for good; it asks our server for nothing but itself. The pictures come from the PC that builds (`~/.gys/front-page`), since the repo is public, and a build stops if one's missing. Down in a second: `. scripts/server/target.sh; gys_ssh 'sudo mv /opt/gys/current/play/front.html /opt/gys/current/play/front.off'` (tried on the built release: `/` is the page from before it on the next visit). While the new page is up, `/welcome/old` answers 404.
  - **After a start the server makes each recent person's own first calls** (`ask-ahead.ts`: people seen in the last 8 days, 8 minutes at most, giving way to anybody who's on), since the first Home after release 5 took 10.6 s making 25 cards. Here: 14 cards in 7.5 s, then 3 people, 15 calls, in 31.0 s, none failed. The log line is `[cards] first looks made ahead`; `CARDS_WARM=off` stops both.
  - **0505, `user_steps`:** a row as somebody goes to another page, kept 30 days, cleared by the daily listings job, never backed up. Written five seconds after, one statement for everybody, at most once a minute while people stay put; no trip of its own on any request. About 10 MB for ten busy people (an estimate). `ARRIVALS=off` turns it and the alert off.
  - **0506, `couch_moment_checks` and `couch_moment_looks`:** a row a moment, and a row a moment an episode, under 1 KB each. Our bot: one ask of about 3 KB as a moment is added, one after each full research on a season where a couch has some (every couch's together, 12 to an ask, four asks at most), and one an episode for a couch on a season with no run to come. Never a paid key. Every game's sync, a reveal and the clock's call each read once more (empty where no couch has any).
- **2026-12-23 1:38 PM ET, released on the user's word (152fdc7d1, gys-152fdc7d1-x64, migrations 0488, 0496 and 0498): release 5, the redesign of every game and of sports, the Games page and one-tap starts** ([RELEASE-5.md](RELEASE-5.md)). Live 45 s after the upload began, answered 3 s after it started, no error; 97.6 MB. Every address answered from outside as before, `/about` and a page for an address that isn't there among them.
  - **A new setting on the server, `WHAT_IFS=quiet`** (/etc/gys/app.env, put there at 1:17 PM): the Games page's replays are made only once nobody has been on the site for five minutes, since a replay made beside somebody makes their Home 1.4 s slower on a machine this size. `off` stops them, no setting makes them at once. Older releases don't read it.
  - **What it adds to the database:** `what_ifs` (a replay a row, made again whenever it's lost, so not backed up), a nullable `season_cast.last_name`, and two small triggers on `sports_places`. Nothing polls more; the Games page asks for its replays every four seconds only while they're being made.
  - **The hourly job on GitHub runs this code from the push after it:** it also opens a draft at its set time and reminds whoever has a twist to choose. A rollback doesn't touch it: stop it first (`gh workflow disable "Reminders and waivers"`), as RELEASE-5.md says.
  - **After the start,** 17 of the shows' cards made again in 16.4 s, none failed.
- **2026-12-23 11:00 AM ET, released on the user's standing word (ee28ec959, gys-ee28ec959-x64, migrations 0499 and 0501): release 4.4, the new Home finished, behind each person's own switch** ([RELEASE-4.4.md](RELEASE-4.4.md)). Answered 2 s after it started; no error since; 95.5 MB (251 unpacked).
  - **Two small tables and one column, adding only:** `episode_notes` (a note left for a friend at an episode: a row each, up to 500 letters), `season_numbers` (a season's clear leaders at a mark somebody's at: a row each, made again whenever its results move, so not backed up) and `show_cuts` (a show's person and what's behind them, two pictures a show, kept by our own machine's run and never made on the server) with `shows.cut` saying where to put them. Nothing polls more.
  - **The turned-down front page is out of a build** (`FRONT_PAGE` in scripts/play/build.js): "/" signed out still goes to /welcome/old, checked from outside. The file moved aside on the server in 4.3's folder doesn't matter any more, but a rollback to 4.3 brings its own copy back.
  - **To do by the user, once:** the cut-outs' window (`.session-loop\show-cuts-prod.ps1`), which copies the pictures already made. Till then a show's name stands in front of its person, as before.
- **2026-12-23 5:03 AM ET, released on the user's standing word (b83480449, gys-b83480449-x64, no migration): release 4.3, the new front page and a new person's first evening, settings behind your picture, and a week's Pick'em that keeps every pick** ([RELEASE-4.3.md](RELEASE-4.3.md)). Live 45 s after the upload began; no errors.
  - **gameyourshow.com signed out** is a page of /play's own folder now (`play/front.html`, handed out by Caddy's files or the app): 92 KB, loaded in 0.3 to 0.4 s from outside, asking our server for itself and nothing else. To put the old one back in a second: `. scripts/server/target.sh; gys_ssh 'sudo mv /opt/gys/current/play/front.html /opt/gys/current/play/front.off'`.
  - **The build fetches three cast photos** from TMDB, since the repo is public; it says so if it couldn't.
  - **The bot's clock,** 4:14 to 4:26 AM: five older episodes looked up under 4.2's rule (Below Deck 13's 6, The Traitors 5's 11 and 12, The Traitors Australia 3's 9 and 10), 127 to 159 s each, no error. The rest of 4.1's list comes at its next calls.
- **2026-12-23 3:32 AM ET, released on the user's standing word (270ba0cea, gys-270ba0cea-x64, no migration): release 4.2, swiping between episodes, no score reaching somebody behind on a game by any door, "couldn't tell" said of nothing in new answers, dark for everyone** ([RELEASE-4.2.md](RELEASE-4.2.md)). Live 49 s after the upload began; no errors; the app holds 223 MB.
  - **The build is 96 MB again (254 unpacked; 4.1's was 130):** two development-only reads no longer have the whole repo traced into it (`turbopackIgnore` beside `process.cwd()`), and `build.sh` copies public/ into its folder, not beneath it.
  - **gameyourshow.com/play** offers last weekend's games now, not the week before's (ESPN's board moves on a day before its calendar does), and no name on a card is cut. Looked at from outside at 390.
  - **The bot's clock** asks at least every six hours and when the app tells it: 4.1's older episodes hadn't been asked for by 3:30 AM, so they're answered under the new rule. Look after 5 AM: `/api/cron/bot-research` in Caddy's log, and a new answer's `covers` has `moments`.
  - **If it's rolled back:** 4.1's code counts new answers' couldn't-tells as noes at the next settle; nothing else to undo.
- **Branch `watch-along-build`, 2026-12-23, not released: the watch along's talk** ([PLAN-watch-along-talk.md](PLAN-watch-along-talk.md)). No migration, no new service, nothing on a
  schedule. **Reads:** `/api/reddit/pick` when a watch along opens and once a minute (one small indexed query: a friend may add a thread); `/api/reddit/find` only while somebody's finding
  one, Reddit's answers kept a minute for everyone; an opened stretch reads its few minutes once (edge-cached 20 s). An episode's history does one query more, a count by ten
  seconds, beside the one it did. **Reddit:** a thread a couch adds is one more read every 10 s while it's live, four a watch along at most; none while under 200 of the
  allowance are left. **Who's on a game** rides the room's 5-second poll and is kept in the app's memory (`src/lib/server/sports/here.ts`): no write, and about a hundred bytes a
  person; it counts on production being one process.
- **2026-12-23 1:13 AM ET, released on the user's word (43f750d68, gys-43f750d68-x64, migration 0497): release 4.1, the new hub behind each person's switch, catching up as one story, honest odds on football's questions, results for every show somebody watches, Reddit's threads whole for somebody watching later, three sports spoilers gone** ([RELEASE-4.1.md](RELEASE-4.1.md)). Live 59 s after the upload began; no errors in the log; 58 cards made again in 20.1 s; the app holds 275 MB.
  - **gameyourshow.com/play is live since 1:17 AM** (`caddy.sh --go`; [RELEASE-PLAY.md](RELEASE-PLAY.md)): Caddy hands the files out, the app never hears of it. Nothing links to it. Looked at from outside as a stranger: a question four seconds after opening, asking only its own files and ESPN's.
  - **The build is 130 MB, 35 more than the last,** because the whole repo is traced into it: a development-only lab (`welcome/guests-lab/night`) reads a file by a path worked out at run time. Harmless (the repo is public, no settings are in it, the disk is 12% full); mended in the next one.
  - **Look the next day:** the bot asks for about ten older episodes in its first 40 minutes (The Traitors 5's last two, The Traitors 3's 9 and 10, Below Deck 13's); `select * from season_name_asks`; Neon's compute hours.
- **2026-12-22 (branch `hub`, not released): Channels, the new hub, behind each person's own switch** (docs/PLAN-hub.md slice 1; migration
  0497: two nullable columns and one small trigger on `show_follows`, which fires only when a mark moves). No read added, no query added;
  the home read is a few dates longer.
- **2026-12-22 9:14 PM ET, released on the user's word (4e5ba8128, gys-4e5ba8128-x64, no migration): a link that leaves the server carries the site's own address.** Behind Caddy, Next tells a route it was asked at `https://localhost:3000`, so from the move off Vercel (2026-12-17) every link ChatGPT brought home opened on "localhost" on somebody's phone, and so did the page it lands on (the user found it on Below Deck). `src/lib/server/site.ts` is the one place that says the address now (`BETTER_AUTH_URL`'s, in production); the same mistake was in a fix checked by ChatGPT, the desk's own check, a preview's Go back and Create, /admin's redirect, and the desk's queue handing itself on (read in the code, not seen in the log: Run now would stop after its first job, and a bingo bank for a game at your own pace would wait for somebody to open the desk). `tests/site-address.test.js` fails on a route that builds an address from its request.
  - **Why no check saw it:** every check ran on a development server, which is reached at the address it listens on. `scripts/server/try-release.sh` runs a built release here as the live server does; `check-episode-ask.js` reads the address ChatGPT is really given, and fails on the release before this one.
- **2026-12-22, built and not released (branch `party`): gameyourshow.com/play, playing alone** ([PLAN-guests.md](PLAN-guests.md), slice 1).
  **Nothing of it reaches the app or the database:** Caddy hands out a folder of files (about 250 KB the first time, 12 KB after, 13 KB more for the
  game that's kept with it), and the phone asks ESPN itself. No clock, no key, no row. What it uses of ours is the machine's traffic out: a thousand
  new people are about 0.3 GB. About 20 lines in Caddy's log a first visit.
  - **What a phone asks ESPN:** on the door, the scores once a minute (16 KB); in a live game, the day's scores every ten seconds and the game's page
    when there's a new play; played back, the game's page once (48 KB) and one for each team (38 KB). Nothing while the screen's off.

- **2026-12-22 8:26 PM ET, released on the user's word (5fe2aa15b, gys-5fe2aa15b-x64, migrations 0494 and 0495): release 4, quicker everywhere, what the show calls its people, and points on football's calls** ([RELEASE-4.md](RELEASE-4.md)). Live 48 s after the upload began; no errors in the log.
  - After the start: `[cards] warmed after the start: 58 cards made (58 kept), 1 people's marks, in 20.6 s, 0 failed`. The app holds 273 MB, the machine has 535 MB free.
  - **Look the next day:** Neon's compute hours; `[timing]` lines for a show's pages against release 3's (PLAN-speed.md expects a third of the wait on Tonight and Games, half on Home); `select * from season_name_asks` (a row a season with `done_at`).
  - A complete backup reads about 4 MB more from Neon (60 tables more).
- **2026-12-22, branch `watched-results` (not released yet, no migration): our bot looks up every aired episode's results by itself** for
  a show somebody watches or plays (`src/lib/server/watched-results.ts`; What uses each limit has when and how many). Before, results came
  in when a show was added, on a season's own schedule, or when someone tapped, and an episode asked twice in vain was given up for good.
  - What the clock asks, in order: scheduled research and what a person asked for, a fix, Getting it ready, the catch-up, write-ups, **then
    these**, then what a season's people go by. A look-up is answered as `job`, so the bot's machine calls again at once while more are due;
    each is a run in `bot_research_runs` (slot `watched`), which is all that's kept of it: what's due is worked out from that.
  - `next` is never in the past now, whatever a job answers (route.ts `nextOf`). Working out what's due is 14 queries (0.2 s on a PC with
    the backup's seasons), twice a clock call and once each time the desk's Inbox is read; nothing polls.
  - An answer that says "unknown" to everything is a failed try, whoever asked (it was filed as "nobody went home").
  - **Look the next day:** `select started_at, episode_number, ok, message from bot_research_runs where slot = 'watched' order by 1`, and the
    machine's log: no call every 5 minutes with nothing run.
- **2026-12-22, scripts only (run by hand from a PC, nothing on the server):** backups hold 60 tables they had missed, secret roles and
  every sports score among them, and a test fails for a new table nobody listed (Backups, above). A backup reads about 4 MB more from Neon.
- **2026-12-22 (released 8:26 PM, release 4): our bot looks up what a show calls its people** ("Kilby" for Danny Kilby; `src/lib/server/goes-by.ts`,
  migration 0494: one small table and one nullable column). The bot's clock's last job: two questions a season, twice in its life. The day
  it's released: 10 questions, once, for the five seasons past their second episode, one season a call. Nothing polls, and nothing asks a
  paid key. Every card is made again once (CARDS_FORMAT 30). **Look the next day:** `select * from season_name_asks` has a row a season with
  `done_at`, and the clock's `next` isn't stuck in the past (the machine's log: a call every 5 minutes with nothing run).
- **2026-12-22 3:09 PM ET, released on the user's word (2014b3107, gys-2014b3107-x64, migration 0492): release 3, the new Episodes tab, a result put right in a few taps, and every stat** ([RELEASE-3.md](RELEASE-3.md)). Live 43 s after the upload began; no errors in the log; no cards to make again (their format is still 26).
  - Nothing polls and nothing new runs on a schedule. The bot's clock has one more job: a fix it couldn't check when it was sent is tried again (three goes, ten minutes apart).
  - **Each visit to Tonight reads the last episode ahead** (record/ahead.ts, once Tonight is whole and the phone is idle): about 1.1 s of the live server by PLAN-speed's formula, once a minute at most. The next release asks only for what the phone hasn't kept.
  - `result_fixes` and its two tables: a row a fix, under 1 KB each. They're in the backup from the next release on.
- **2026-12-22, about 1:32 PM ET: the first complete backup of production** (`backups/prod-2026-12-22`: 126 tables, 42 MB; restored once, everything matched). The ones before it lack 60 tables.
- **2026-12-22, about 2:45 PM ET: the wait for Oracle's Arm machine is called off** (the user: "I think we can stop checking for the larger arm cloud machine"). The retry on the user's PC is stopped; `gys-app-micro` is the machine.
- **2026-12-22 12:07 PM ET, released on the user's word (2e9b6f55b, gys-2e9b6f55b-x64, no migration): release 2.2, two small sports fixes.** Live 44 s after the upload began; no errors in the log, and no cards to make again (their format is 26 as before).
  - A picks game or Squares waits for someone who is behind live on their own clock: its page, its sheets and its row told how a game over live had ended (`places.ts` `behindSeasons`, `season-games.ts` `behindMark`). It costs one small read of the person's kept places, beside the reads a games page already makes at once, so nothing waits longer.
  - Hockey's players sheet no longer marks everyone ACTIVE (ESPN's rosters give everyone fit that status). Nothing new is asked of ESPN.
- **2026-12-22 7:22 AM ET, released on the user's word (56aeb640, gys-56aeb640-x64, migrations 0491 and 0493): release 2.1, the calls during a game, a show that opens at once, and a team's players in order** ([RELEASE-2.1.md](RELEASE-2.1.md)). Live 46 s after the upload began; 17 cards made again in 9.3 s; no errors in the log.
  - Database connections are kept 4 quiet minutes: five were still open two minutes after the warm-up, where the release before closed them after 10 seconds. **Look the next day:** Neon's compute hours against the day before (an idle connection shouldn't hold it awake), and `[timing]` lines' `auth=` after a quiet minute (144 ms at the middle before, 32 when warm).
  - The calls: about 4.6 asks a minute from each phone watching an NFL game along, 5 or 6 queries each; five phones through a game are about 5 minutes of the server's CPU. The first live game with them is Thursday, December 24, 8:15 PM ET.
  - A phone keeps a show's pages (about 350 KB a season, six shows): nothing new is asked of the server, and a row is added to `user_hidden_again` each time something is hidden from someone again.
- **2026-12-22, points on the calls (branch `calls-points`, not released yet).** No new read, poll or trip: an answer carries its bet, and
  the bank is worked out from the answers `/api/sports/midgame` already brings (0.005 ms a person, on a PC). An answer's own check of what's
  left is in the query that found its call. New: a read that has the game's plays looks at every call again, not only the open ones, about
  1 ms on a PC and 3 live; and those plays are read (once in half a minute, as before) for ten minutes after a night's last result, so one
  put right by a review is caught. One nullable column (migration 0495).
- **2026-12-22, release 2.1 (not released yet): the calls the app asks during a football game.** `/api/sports/midgame`: 4.6 asks a minute from
  each phone on a live NFL game's watch along (every 25 s, every 5 while one's asking), 5 or 6 queries, about 120 ms live, 41 of it CPU; a
  game's plays are read for it once in half a minute an instance (about 410 ms), never on every ask. Five phones through 3.5 hours: about 5
  minutes of the server's CPU. `scripts/dev-test/midgame-cost.js` measures it. A matchup's page asks again every 2 minutes from an hour before a
  start until it's known who started, and the game's summary is read at most a minute old then (five otherwise).
- **2026-12-22 3:08 AM ET, released on the user's word (647f28c1, gys-647f28c1-x64, migration 0489): release 2, Tonight as the show's night, a card a game, fourteen games to start** ([RELEASE-2.md](RELEASE-2.md)). Built in 5 minutes, live 46 s after the upload began; 0489 adds one nullable column. The warm-up made the couch's 17 cards again in 11.9 s, before anyone looked. No errors in the log.
  - No new service, polling or scheduled job. Trivia is read on every Tonight (12 queries, a third of a second on a PC); Tonight reads the chat once, not every 5 seconds, so it asks less than before.
  - **What the live server costs, measured that night** (what "What's next: speed" in RELEASE-2.md didn't know): the same work takes it 3.2 times as long as the user's PC (600 ms against 190). A trip to Neon is about 16 ms on an open connection, of which 14.8 is the distance (the server is in Virginia, Neon in Ohio; Neon's Virginia address answers in 2.8). The 28 ms written below on 2026-12-21 had connections being opened again in it: pg-pool closes one after 10 quiet seconds, and over three days a read's sign-in step took 32 ms (middle) within 10 s of the last request, 144 ms after a longer pause and 227 ms with several reads at once. So a read costs about (trips in a row x 16 ms) + (CPU on a PC x 3.2). The speed lane (branch `speed`) works from that.
  - The Arm machine's retry had ended at 9:17 PM on 2026-12-21, when the network here dropped (its look for a live machine wasn't guarded). Guarded and running again since 2:56 AM.
- **2026-12-21 11:40 PM ET, released on the user's word (e98b190d, gys-e98b190d-x64, no migration): a sports season's reads fetch only the games that moved, and three things on Home and a week's picks.**
  - During a live game, every write of it had each read of the season fetch all of its box scores again from Neon: about 1.7 MB for an NFL season, 1 to 2 seconds a read (`[timing] readyLeague ... stats=1887`). Each game's stamp is asked for now (a few KB), and only the games whose stamp moved are read (`src/lib/server/sports/score.ts` movedRows). Watch for: `stats=` staying over about 200 ms while a game's on; and Neon's egress, which should fall on game days.
  - Home's scores strip keeps the live game first; a finished season's games are a row each; a week's picks opened from one of its games lead with that game.
  - A round trip from the Oracle machine to Neon is about 28 ms, and some reads make 20 to 40 one after another: what's left to win is BACKLOG 644.
- **2026-12-21 10:05 PM ET, released on the user's word (5bdcc09e, gys-5bdcc09e-x64, no migration): the game button suggests the best call to ask, and the calls come about 12 a game.** Still site admins only. Make a game opens on the best call for right now, with each answer's odds, one tap to ask it, and Another or a swipe for the next; never one already asked. The app's own calls come at breaks, two minutes of game clock and five real ones apart (about 8 a game before). Everything's worked out on the phone from the plays and projections it already has: nothing new is asked of the server.
- **2026-12-21, scripts only (run by hand from a PC, nothing on the server):** backups keep the bot's run log and the AI asks (Backups,
  above). `scripts/ai-usage-history.js` counts production's own runs, read-only: a few grouped queries, run by hand once.
- **2026-12-21 9:19 PM ET, released on the user's word (1c9826cf, gys-1c9826cf-x64, no migration): the screen stays on in a game's watch along, and "Most passing yards?" names who's really playing.** A show's watch along already kept the phone's screen on; a game's never asked. Each "Most ... yards?" question before a football game is now between the two teams' highest projected players who aren't ruled out; two projected too far apart become "Who has more ... yards?" between closer ones, or aren't asked. Checked on the live site against all 16 games of week 16.
  - The upload to the server dropped partway on the first try (the network here; the server stayed on the release before). `scripts/server/deploy.sh` run on the kept build finished it in 44 s: no second build is needed when only the upload fails.
- **2026-12-21 9:12 PM ET, released on the user's word (7d5186b7, gys-7d5186b7-x64, no migration): calls that come up by themselves during a game, site admins only for now.** A small popup in a football game's watch along asks something short, from the plays and projections the phone already has, and goes away if it's ignored. Choosing one asks the server nothing; answering one starts a call as before.
- **2026-12-21 8:52 PM ET, released on the user's word (d77d6d54, gys-d77d6d54-x64, no migration): Reddit is live when you're live.** A game watched live shows each comment as it's posted (it waited a minute). While someone watches a game live, its thread is read about every 10 s instead of every 20 (`reddit.ts` FLOOR_MS 9 s, the edge's copy 10 s), however many are watching.
- **2026-12-21 5:40 PM ET, released on the user's word (21df5d5f, gys-21df5d5f-x64, no migration): the phone's own ESPN read.** If both of ESPN's addresses refuse the server (403), the server says so and asks nothing for an hour; only then does a phone on a game's page or watch along read that game from ESPN itself, about every 15 s, asking the app again every 10 minutes. Proved from an Android browser on the live site: both addresses answer it. scripts/server/status.sh now says which ESPN address answers the server.
- **2026-12-21 4:58 PM ET, released on the user's word (f8d6ca00, gys-f8d6ca00-x64, no migration): every sports game's page works again.** From about 4 PM, ESPN's edge (Akamai) refused the server at site.api.espn.com: 403 "Access Denied" on every page and any User-Agent, while home connections and GitHub's machines still got answers. Every game said "That game isn't on the schedule".
  - A refused page is now asked at ESPN's other public address, site.web.api.espn.com (the same pages, already used for search and athletes' stats), which is asked first for an hour after a refusal (src/lib/server/sports/espn-fetch.ts).
  - A game that can't be read says "This game isn't loading right now", with Try again, and asks again every 20 s.
  - Watch for: the second address refusing too. Then live games fail for everyone; the fallback being built is each phone asking ESPN itself. The hourly job on GitHub (finals, pushes) wasn't affected.
- **2026-12-21 4:36 PM ET, released on the user's word (41086fc6, gys-41086fc6-x64, migration 0490): release 1.4** ("yes, release 1.4"). docs/RELEASE-1.4.md has what changed:
  - every AI ask leaves one row in `ai_usage` (sizes, counts, seconds and an estimated cost, never the text), one insert an ask;
  - the desk's Find › AI use reads it (site admin only);
  - nothing else changes for anyone.
  - Hosting: one more table, small (a few rows an episode). The bot still runs on subscriptions, so no new spend. After the start: /welcome 200 in 1.46 s, 190 MB, 614 MB free, 18 cards warmed in 11.2 s, 0 failed. The last hour's 3 app errors were a scanner's malformed server-action ids, before the release.
- **2026-12-21 12:25 PM ET, released on the user's word (e81752ad, gys-e81752ad-x64, no migration): release 1.3** ("yes, release 1.3"). docs/RELEASE-1.3.md has what changed:
  - no face ever guesses on first paint (a quiet placeholder in the person's colour until their choice is known);
  - default faces are Microsoft's Fluent Emoji Flat animals (MIT, bundled with the licence), each once in the picker and unique on a couch; computer players wear the robot;
  - Home's hero names a sport's week under way, never "All set" while a game is on (lane 7's 1f96e20d).
  After the start: `[cards] warmed after the start: 33 cards made (33 kept), 1 people's marks, in 17.3 s`, 0 failed; /welcome 200 in 1.4 s, /api/me 401; the app at 205 MB with 597 MB free; no errors or 5xx in the first minutes.
- **2026-12-21 9:34 AM ET, released on the user's word (641675c3, gys-641675c3-x64, no migration): release 1.2** ("yes, release 1.2"). docs/RELEASE-1.2.md has what changed:
  - the jump-to-live spoiler fix (showing one game never marks a week with a held game seen);
  - Home's sports card folded by default;
  - the resume window at 20 minutes;
  - a site admin acting as someone may change their face, picture, colour and name (each in their desk History);
  - a finale's finalists shown by their place, the winner as Won, never Out.
  After the start: `[cards] warmed after the start: 52 cards made (52 kept), 1 people's marks, in 24.2 s`, 0 failed; /welcome 200 in 1.4 s, /api/me 401; the app at 218 MB with 586 MB free; no errors or 5xx in the first minutes.
- **2026-12-21 7:18 AM ET, released on the user's word (633fbab7, gys-633fbab7-x64, no migration): release 1.1** ("yes release 1.1 when checks pass", 2026-12-21). docs/RELEASE-1.1.md has what changed: sports parts 35 to 41 (one start word per sport, a pick's stat on Pick a few, the settled-early push for calls that came true, one week from the league's calendar, the categories reveal, roto's words) and the part-game finals fix (d465f850 plus a28f838f: a 1st-half question now settles at the final; finals kept before 1.1 heal when the daily job reads them again, so no backfill). After the start: `[cards] warmed after the start: 47 cards made (47 kept), 1 people's marks, in 30.5 s`, 0 failed; /welcome 200 in 1.5 s, /api/me 401; the app at 255 MB with 545 MB free; no errors or 5xx in the first minutes. To check: one of the 3 Panthers at Buccaneers part games settled the day after the next NFL game (else redesign-sports' scripts/backfill-part-plays.js, through a Neon branch first).
- **2026-12-21 3:02 AM ET, released on the user's word (0bc55ed6, gys-0bc55ed6-x64): release 1, the redesign** ("release once checks pass, send the rest of fix 3 after", 2026-12-21; all of fix 3 made it in the end). docs/RELEASE-1.md has what changed for people, the migrations and the checks. Migrations 0483 to 0487 applied in the release; 0487 (benchFill) is a data change, rehearsed on a Neon branch of production first (rehearse-release1-2026-12-21, at e32efa9b: no league's totals move; the old rulebooks-flag check's FAILs are pre-existing). CARDS_FORMAT 20 (from 5), so every card was remade: `[cards] warmed after the start: 25 cards made (25 kept), 1 people's marks, in 16.6 s`, 0 failed. After the start: /welcome 200 in 1.2 s, /api/me 401, the app at 205 MB with 592 MB free, no errors and no 5xx in the first 10 minutes. Way back: `bash scripts/server/rollback.sh` (migrations stay; each is safe for the code before it, RELEASE-1.md "Rollback").
- **2026-12-19 2:18 AM ET, released on the user's word (99b526dc, gys-99b526dc-x64, no migration): Tonight's first view and every
  Reveal asks first** ("release both when they're ready", 2026-12-18). Until your games and the episodes are in, Tonight offers
  nothing (a wordless bar holds the buttons' place); every Reveal asks first and names every game its Yes reveals (the game page, the
  catch-up sheet, Tonight's own-pace Reveal, the Chat fold, the pool); the own-pace Reveal is one write; the timeline's dots mean "out,
  not watched"; the Tune in bumper waits for the show's reads (an 8 s cap; it folds early on a failed read). Four code reviews, each
  fixed (docs/HANDOFF.md). After the start: `[cards] warmed after the start: 18 cards made (18 kept), 1 people's marks, in 10.2 s`, no
  errors.
- **2026-12-19 1:22 AM ET, released on the user's word (a3b35449, gys-a3b35449-x64, no migration, no setting): the first look after a
  release.** A card is made by one making at a time across requests (a retry or a second tab waits for the first), and as the server
  starts it remakes the cards a release made stale in the background, between looks (cards-warm.ts; `CARDS_WARM=off` the way back).
  The 10:09 PM look after the CPU pass took 57 s (every card made by four overlapping requests); on a copy held to one core the first
  view after a release-like start went from 8.5-10.5 s to 3.4-4.5 s. Three code reviews, each fixed (PLAN-settle-once, "3, the first
  look after a release"). After the start: `[cards] warmed after the start: 18 cards made (18 kept), 1 people's marks, in 10.0 s`, no
  errors. The check still to read: the first `[timing] home` after a release says `0 made` or `N joined`.
- **2026-12-18 10:07 PM ET, released on the user's word (4c44aec9, no migration): the CPU pass on cards and its review's fixes.**
  Each screen makes only its own part of a card (and the parts read with it); a season's finished games are worked out once (frozen,
  shared by every league); Home's open question sheets come from Home's own card; a card on a season with a game being played is
  kept when nothing in it reads the live scores (BACKLOG 515); air-time formatters made once a time zone (BACKLOG 500). Measured on
  a copy: Home warm about 1.3 s to 0.1 s of CPU, first look 3.4-4.9 s to 1.3-1.8 s; the hub warm 1.1-1.6 s to 0.1-0.2 s; an NFL
  slate with 7 games live, Home 0.9 s to 31 ms (0 of 18 cards made). Every screen byte for byte against the code before it.
  Production's `[timing] home ... shows(N cards, M made)` lines on Sunday are the check.
- **2026-12-18 8:43 PM ET, released on the user's word (79107748, gys-79107748-x64, no migration): a write's answer is read after its
  write.** apiRoute opens request-once (one read a request, step 2b) for reads only (GET, HEAD, OPTIONS): the airing reveal read your
  mark, moved it, and read it again from the kept answer, answering 400 "Nothing to reveal for that episode yet" with every mark moved
  (live since 2b, 2026-12-18 06:14). check-write-reads-fresh.js fails before and passes after. The tonight lane's fix (b4a5f396).
- **2026-12-18 7:48 PM ET, the user's word: cards on for sports results, `episodes` and a game's page** (`CARDS_SPORTS`,
  `CARDS_EPISODES`, `CARDS_PAGE` = `on`, "yes, switch those three on"), so every carded screen reads cards; `CARDS_SHADOW_EVERY=1` stays
  set, but no screen is in shadow now. The way back is each one's setting `off`, or `CARDS_VERSIONS=off`.
- **2026-12-18 7:04 PM ET, the user's word: cards on for Home, the hub's standings and the Games tab and archive** (`CARDS_HOME`,
  `CARDS_HUB`, `CARDS_GAMES` = `on`; sports results, `episodes` and a game's page stay `shadow` with every load checked until Monday).
  Measured locally like for like: Home's CPU about two thirds less and its database bytes over half less, a show's opening about
  half; production's own numbers to read from the logs over the weekend. **set-setting.ps1 fixed the same evening:** Windows
  PowerShell's pipe put a byte-order mark before every value it sent (the seven CARDS_ settings went in as "\ufeffon"; the app
  read them right only because cardsFlag trims, while `SCREEN_CALLS === "off"`, say, would have failed silently). The script now
  sends UTF-8 without one, set_env.py strips one too, and `-NoRestart` sets several with one restart; the seven were rewritten clean.
- **2026-12-18 6:53 PM ET, released on the user's word (e7f4bc44, migrations 0481 and 0482): PLAN-settle-once step 3's other
  screens, cards in shadow, every load checked.** The hub's standings, sports results, the Games tab and the archive, `episodes` and a
  game's page can each read stored cards (CARDS_HUB, CARDS_SPORTS, CARDS_GAMES, CARDS_EPISODES, CARDS_PAGE, all `shadow`), and
  `CARDS_SHADOW_EVERY=1` makes every load of every carded screen, Home's included, read both ways and log `[cards] differs` on any
  difference (game, seat, mark and path; never anyone's data). 0481 moves the right cards on trivia flags and admin changes, 0482 on
  trivia plays, show formats, shared rulebooks and a show's seasons. Measured locally with every screen on: opening a show 2,078 to
  1,077 ms of CPU, its Games tab 359 to 93 ms, the visit 3,766 to 2,138 ms and 944 to 738 KB from the database ("The visit's
  budget"). Rehearsed on `rehearse-screens-2026-12-18` first; `pre-screens-2026-12-18` kept 7 days. Ways back: any screen's setting
  `off`, `CARDS_SHADOW_EVERY` unset (one in twenty), or `CARDS_VERSIONS=off` (every trigger off), each a setting and a restart.
- **2026-12-18 12:20 ET, released on the user's word (b81f2bfc, migration 0480): PLAN-settle-once step 3 for Home, cards, in shadow
  (`CARDS_HOME=shadow` set 12:21).** Every write to the tables a game's Home summary reads notes which game, season or person it
  touched, and the transaction's commit moves those versions once, in one order (about +0.2 ms a write). Home still serves today's
  read; one load in twenty is also made from stored cards and any difference is logged as `[cards] differs` (game, seat, mark and
  path, never anyone's data). Measured like for like on this machine: Home 3,015 to 937 ms of CPU and 613 to 266 KB from the
  database once cards are on. Rehearsed on `rehearse-cards-2026-12-18` first; `pre-cards-2026-12-18` kept 7 days. Ways back, each
  a setting and a restart (set-setting.ps1): `CARDS_HOME=off` (no cards read), `CARDS_VERSIONS=off` (0480's triggers off in the
  database, so a write costs what it did before; turning them on again lets every stored card go).
- **2026-12-18 06:14 ET, released on the user's word (42092630, no migration): PLAN-settle-once step 2b, one call per screen (and
  step 0.3, the visit's budget, a check).** The reads a screen starts together go as one `GET /api/screen?p=...` call, each answered
  by its own route's handler inside that one request, and the reads they share (the session, the couch, your mark, the season's
  schedule, your games read in full and their views) are made once. Measured locally on a production build ("The visit's budget",
  under Limits and usage): opening a show 30 calls to 14, 2,267 to 1,391 ms of CPU, 994 to 561 KB from the database; the whole visit
  90 to 67 calls, 5,114 to 3,876 ms, 1,905 to 1,359 KB. Every part matched its own route's answer (152 compared, as four people).
  Back out with `SCREEN_CALLS=off` in /etc/gys/app.env (set-setting.ps1, a restart): the phones read each part on its own.
- **2026-12-17 23:27 ET, released on the user's word (d35de15a, migration 0479): PLAN-settle-once step 4a, live nights.** A watch along
  asks the night's version (`GET /api/night/[seasonId]/[n]`, a signed ticket, one row) every 5 s while someone else on the couch is on
  (15 s alone, 3 s together), and reads the night again only when the version moves (triggers on what's said, called, scored, chatted and
  who's on), at the moment a read said something is due, or a minute on; the chat badge's poll stands down meanwhile. Measured locally
  (a production build): an ask 2.4 ms of CPU against 15 to 17 for a read; a phone watching along about 93 ms a minute, not 317, and
  about a fifth of the full reads, so far less Neon transfer on a night. Lines said ahead of you arrive on their second. Rehearsed on
  `rehearse-nights-2026-12-17` first; `pre-nights-2026-12-17` kept 7 days. Back out with `NIGHT_ASK=off` in /etc/gys/app.env
  (set-setting.ps1, a restart): the phones poll again.
- **2026-12-17, pushed to master on the user's word (d389093c, no migration): PLAN-settle-once step 1, a game that names nobody carries no roster.** A
  sports Pick'em, over/under or Call it kept its league's whole roster (an NFL game's 2,673 players) in its stored state and sent it to the
  phone. Measured on a copy of production: a cold home read takes 0.9 MB of state from the database instead of 11.5 MB; every game's state
  32 MB to 2 MB (Neon storage); an NFL season's games list 3.2 MB to 14 KB to the phone. Warm CPU per read only 15 to 20% less (the first
  fixes took most of it). The games already made keep their rosters until `scripts/slim-rosters.js` runs on production (a dry run first,
  then the real run on the user's word after a fresh backup; the string only through a clipboard window); `--fill --apply` undoes it.
- **2026-12-17, pushed to master on the user's word (no migration): why CPU ran out, and the first fixes.** One phone's 94 seconds on
  production: 98 calls, 45.6 s of CPU; `/api/me/home` was 22.1 s of it (10 calls, about 2.2 s each, warm). **Causes:** every sports game's
  state carries its league's whole roster (2,673 people, 1,191 of 1,218 KB), and each read deep-copied it several times a game; the
  home works out every game you've ever joined, finished ones too (24); a season's cast and box scores were read again per game (575
  queries and 10.4 MB from Neon a warm home, 28.8 MB cold, for a 30 KB answer); opening a show asked for the home four times, three at
  once (Chrome runs the same address one after another, so they queue); 16 of those 98 calls started a function cold (0.4-1 s each);
  finale night's polls (7 pm-1 am ET: 3,702 calls, 12.4 min); the preview service's hourly sweep (1.8 s cold each, 21.6 min a month).
  **Fixed:** `copyState` (src/lib/game/copy-state.js) copies a roster person by person; a season's people (`cast-props.ts`) and games
  (`sports/score.ts` `keptRows`) are kept per instance until their fingerprint moves; the home asks no questions of a game that's over
  for you (`still-asking.ts`, the engine's own rule); a show page asks for the home twice at most, not four times (once more after its
  games land, as before, but once between its parts); the sweep runs once a day. **Measured** on a
  restored copy scaled to production's 24 games: a home 1,953 to 188 ms of CPU, 10.4 to 0.28 MB from Neon; a five-tap visit 14.5 to
  4.3 s; 204 answers for three accounts identical, and still identical after five kinds of change; nothing changes a kept copy in place
  (a build with them frozen answered the same). The real visit works out at about 21 s.
  **Left, for the redesign** ([PLAN-settle-once.md](PLAN-settle-once.md)): one call per screen and pages served as static files (each Home
  open prefetches about ten server-rendered pages), each game's cards worked out when something changes rather than on reads, rosters
  stored once per season, finished games filed, and live nights without every phone polling. **Hosts, if it ever
  moves** (prices read 2026-12-17; the monthly sums are ours, at this month's use and ten times it): Cloud Run $0, $11; Railway $5, $9;
  Oracle's free A1 $0 (now 2 OCPU and 12 GB; the account's region is Ashburn); Vercel Pro $20, $20-40. Cloudflare Workers can't hold
  it (128 MB), Netlify and Amplify cut calls at 60 s. Self-hosting needs Next 16.5.2 first (GHSA-88fg-wmqf-r2vf).
  Report: https://claude.ai/artifact/8BEk1RJoJLQRLstJprcpYe

- **2026-12-13: the hub's speed pass.** Measured: Home's reads crossed regions (Vercel's functions in `iad1`, the database in Neon's
  `aws-us-east-2`, about 10 to 15 ms a round trip) about 230 times a load (`/api/couches/[id]/hub` 90, `/api/me/home` 58), and every
  API function shipped the 34 MB embedding model (45 MB a function; a cold start pays for it) though only research's routes embed.
  **Changed:** the model and its runtime ship only with the routes that can embed (next.config.ts `NO_MODEL_ROUTES`: 259 of 327
  routes leave them out; Home's functions 45 MB to 7.5-9.8 MB); the bot's schedule helpers moved to `db/bot-schedule.js` (the hub's
  trivia key no longer loads research); Home's reads are kept on the phone between visits (`src/new/kept-reads.tsx`, localStorage
  `gys.kept-reads`, about 55 kB, three days, per account, forgotten on signing out) and the couch's reads start with the home's.
  **The hub's week, two parts (same day, `/api/sports/week?part=`):** `part=schedule` (your leagues' week, no results: `s-maxage=1800`,
  30 minutes fresh on the phone and kept between visits; about 7 day-scoreboards a league from `sports_cache` when the edge misses,
  where the whole week of every pro league was read every 1 to 5 minutes) and `part=scores&events=` (the results of the games a
  person may see, for the days they're on: `s-maxage=60` with a game on, else 300; asked once the page is up, and not at all by
  someone holding every score). Fewer `sports_cache` reads and less Neon transfer; no new table, job or service.
  **Migration 0477 (same day): `leagues.settings`**, a stored generated column (`state->'settings'`), and a trigger moving
  `updated_at` on every write of the state. Why: production's timing lines showed one plain query at 500-1200 ms while the hub's
  dozens ran together on Neon's 0.25 CU minimum, and the cost was CPU: every `l.state->'settings'->>'...'` detoasted and decompressed
  the whole state (hundreds of KB to a MB a league) a dozen times a row, and leagueStates hashed every state as text each read. Now
  the same 146 places read `l.settings` (a few KB) and leagueStates versions by `updated_at`. Adding the column rewrites the table
  once (seconds). **Storage:** settings a few KB a league. **No new job, service or cost.**
  **To do on the push (the user's OK):** the `tvleagues` project's Function Region set to `cle1` (Cleveland, AWS us-east-2, beside
  Neon) in its settings, not vercel.json (the preview service builds from the same repo and its database is in `iad1`). **No cost
  change.** Open, the user's call: Neon's scale to zero off (the compute never sleeps: no wake on the first read after 5 idle
  minutes), on Launch about 0.25 CU for the idle hours, roughly $8 to $10 a month at December's use (active about half the time).

- **2026-12-07 (migration 0470; 2877eaf0): the spoiler shield** (BACKLOG 427). **Reads:** every signed-in app with a sports screen
  or the hub open reads GET `/api/sports/held` once a minute at most and every 5 minutes while it stays open: the user's
  league_follows, their `sports_shown` rows (60 days, a few a person), and each league's hold window (league-now's calendar, cached a
  day, and for a daily league the scoreboard of the last three days, both from sports_cache; each window also kept 2 minutes in
  memory). **Writes on that read:** one UPDATE moving the person's sport seasons' marks through the games before each window (it
  changes rows only when a game ages out) and a DELETE of their `sports_shown` rows older than 60 days. A reveal is one upsert
  (POST `/api/sports/shown`), Hide again one delete. **Storage:** `sports_shown`, one small row a game a person shows. Rollback
  snapshot `pre-shield-2026-12-07` (7 days); rehearsed on `rehearse-shield-2026-12-07` (1 day).

- **2026-12-05, the bot signed in to ChatGPT:** ChatGPT now walls off automated browsers that aren't signed in. The user signed the
  VM's bot in by hand (`deploy/remote-login.sh` on the VM: a plain Chrome on its own screen, seen through noVNC over an SSH tunnel).
  Google's sign-in was removed from that profile after. A question now takes 75 to 105 s there (BACKLOG 403).

- **2026-12-05 (no migration; with the push after the calls and fixes lanes): Describe your game's wait.** **Reads:** a
  wait whose request died (a phone asleep, a network change), or whose page comes back from the background, asks for its game by
  id: GET `/api/seasons/[id]/game-words?ask=` every 3 s while the page shows, one indexed row by its primary key, until the
  game is in (at most the route's 300 s, then one row's update marks it stopped). Nothing else changes. **The bot:** an ask a
  person waits on (priority "now": Describe's) goes straight to Codex while a bot's /health says its ChatGPT is failing at the
  door (signed out, no prompt box, no reply; for 3 hours at most without a newer answer), instead of three minutes of ChatGPT's
  tries before the bot's own fallback asks Codex anyway. Codex's free plan: 3% of its month used that day. BACKLOG 400.

- **2026-12-06 (no migration; local master, not pushed): Describe on a sport's page asks the small ask too (PLAN-describe-anything.md D1b).**
  **The bot:** a sport's first ask sends about 15,000 characters (its page's own games), against today's request's 50,000 on a
  sport's page; today's request stays its fallback when our check refuses the answer. No new storage.

- **2026-12-06 (no migration; pushed the same day, 824e8064): Describe's small ask, live behind its route (PLAN-describe-anything.md D3).**
  **The bot:** a show's first ask sends the small request (about 31,900 characters, against today's 50,000; measured median 16 s,
  against 23 s). Our check refusing its answer (6 of 224 measured, all cards BACKLOG 404 lists) sends today's request too, in
  what's left of the same 270 s budget: two bot asks in one request, one against the person's day. Changes, held games and a
  sport's page keep today's request alone. **Storage:** the same `game_word_asks` row; its result says which request made the
  game, and a fallback keeps the refused small answer (up to 4,000 characters) to tune on.

- **2026-11-16, on branch `cast-props` (not pushed; migrations 0439, 0440, 0441: renumber at merge if taken).** Cast properties,
  bios, holdings and **the catch-up** (docs/PLAN-cast-properties.md 6c, `src/lib/server/catch-up.ts`). New tables, all small:
  `season_catchups` (a row per season catching up), `catchup_holds` (an episode's answer that would change scores, with its
  facts and who moves: a few KB, only while it waits). `season_cast.props`/`.bio` (0439) add a few hundred bytes a person. The
  migration queues the four shows on the app (Survivor, The Traitors, The Challenge, Below Deck: each season with a game, and each
  show's newest), and **the bot clock runs their steps** after research and Getting it ready, one a call: a season's rulebook check
  (~2 min), its cast (~1 min), then a full research ask per aired episode (~2-4 min), each tried in a transaction that's rolled
  back (a few seconds of Neon per episode, the season's games read and synced inside it). About 10 asks a season, 30-40 in all,
  asked side by side through Codex (three at once a bot, both bots: up to six; Codex shares the ChatGPT plan's limits, so it's
  speed, not more allowance): roughly half an hour to an hour of the bot and of Neon awake once, then nothing. Our bot only, never the paid keys.
  Each episode's answer is a new `episode_research` row (source `catchup`, ~20-50 KB). Nothing polls; the desk reads its line on
  load.

- **2026-11-30 (migration 0466): calls in the chat (Make a game step 5).** **New column `chat_messages.sports_call`** (uuid,
  nullable; a catalog change only): a call's line points at its game. **Writes:** one line a call, 10 s after it's made. **Reads:**
  a call's card reads its game's questions every 15 s until it settles (one league's read, the same route your game's page uses).
  Nothing runs on a schedule.

- **2026-11-30 (migration 0465): watch along, late or after (BACKLOG 306 slice 2).** **New table `sports_places`**: where someone
  left a game's watch along (user, game, league, a small place and clock as JSON; ~300 bytes), one row a game, kept 3 days (2% of
  writes delete older rows; it goes with the account). **New column `chat_messages.sports_moment`** (bigint, nullable): the game
  moment a line was said at when its author was behind live; adding it is a catalog change only. **Reads:** `/api/sports/places`
  once a visit (one indexed query, at most 100 rows); the recap's `/api/reddit/game?best=` once a minute while a recap's open, from
  the kept copy (edge-cached a minute). **Writes:** a place when what it says changes and as the live view's page hides (a few a
  game). Nothing polls or runs on a schedule.

- **2026-11-16, pushed to master 1dd10b96 the same day (migration 0438 applied in production).** The design round's step 7, the hub and the TV guide.
  **New table `sports_recordings`** (migration 0438): a row per sports game someone chose to watch as if live (user, game id,
  league, when; ~100 bytes), deleted when they say they've watched it; its scores stay hidden for them on every device. A few
  rows a person at most, so nothing prunes it; it goes with the account (`ON DELETE CASCADE`). **Reads:** `/api/sports/recordings`
  once when the hub opens (one indexed query, at most 200 rows); the home read (`/api/me/home`) works out who on the couch is away
  (behind, and not on since the latest aired) from `user_last_seen` and the seasons' schedules it already reads, with no new
  query per person. **Writes:** Watch it as if live and I've watched it are one row each. Nothing new polls or runs on a schedule;
  the hub's scoreboard reads the sports week the guide already read (`/api/sports/week`, cached as before).

- **2026-11-15, on branch `explorer-sports` (not pushed, no migration).** Tonight's own-pace plate folded into the progress
  control; the behind question's Not yet kept with your mark. **Nothing new polls, runs on a schedule or is stored in a new
  table.** **Writes:** Not yet is one `show_follows.not_yet` update (the column Live's Not yet already used; a row made by it alone
  doesn't follow the show). **Reads:** opening a show reads the home (`/api/me/home`) once more when the show's games read lands
  after it, once a visit, so the strip names what that read made due (a waiver week opening); the space read returns
  `you.notYet` (no new query). A reveal of several own-pace games on one episode is one catch-up call each, as before.

- **2026-11-14, pushed to master (`4843525f` to `ba2fbc5a`, no migration).** When moves lock is the game's setting (own pace,
  live, strict), the late lock in hours retired, and four fixes to lineups and waivers (docs/PLAN-own-pace-games.md). **Nothing
  new polls, runs on a schedule or is stored in a table.** A game's state carries a few more bytes (`settings.startedTogether`,
  a move's `seen`). **Reads:** a reveal in a game at its own pace with no mark of its own reads the person's place on the show
  (one row); the trivia sheet reads the person's mark for each season they play a trivia game on, where it read the schedule
  alone (once as the sheet opens). **Pushes:** in every live game, each person who hasn't watched and hasn't set their move gets
  the after-airtime reminder once an episode (it was one switched person: BACKLOG 65); web push costs nothing, and the
  reminder job runs as before. **Static files:** four generated pictures (5.4 MB in all, `public/art/generated/`, served by
  the edge, used by no screen yet) and four small SVGs. **Dev tooling in the repo, not in the app:** the UI Atlas, the
  gameplay bench and explorer (`tools/`, `scripts/`), and one page that answers 404 anywhere but local development
  (`/show/<season>/atlas-kit`). One route gone (`backstage/members/[userId]/pace`). No paid AI anywhere in it.

- **2026-11-09, pushed to master (`e8b51c8a`, migration 0307).** U1's sports slice (docs/PLAN-start-a-game-gpt.md U1; migration 0307: `team_follows`,
  one small row a team someone follows, and `user_settings.hide_sports_scores`). **New ESPN reads, all cached, nothing polls:** the
  guide's Sports (`GET /api/sports/week`, the same for everyone, the edge keeps it 5 minutes) reads each pro league's day scoreboard
  for a week, and a couch team's league's (the same `eventsOn` the daily job reads: kept 3 minutes while a game's on, an hour before,
  30 days once over), so a cold week is about 35 calls (5 leagues × 7 days) and a warm one none; it fills teams' colours from the
  leagues' team lists (kept a week, read by the search anyway). The phone asks it when the guide's Sports is opened, never on a
  timer. **New writes:** Follow (one row), Show the score (`POST /api/sports/shown`: one UPDATE of the follows that have that game),
  and a game started on a team (the matchup's season, made once and shared, under the day's cap of ten, as L7's add). **New reads:**
  a player's game log (`/api/seasons/[id]/player-log`, one query when the sheet opens), the rail (`GET /api/sports/start`, no I/O,
  the edge keeps it a day). No paid AI anywhere in it.

- **2026-11-09, pushed to master (`3896c0bf`, migration 0216).** U1's Start a game, the wizard (docs/PLAN-start-a-game-gpt.md U1
  step 3; migration 0216, a looser check on `game_word_asks`, no new table). **Start it holds the couch's push 10 seconds** (for its
  Undo) in the request's `after()`, so each game started keeps its function about 10 s past its answer (`maxDuration` 60 on
  `/api/seasons/[id]/start`): a wait with no work in it (a timer, then one query), negligible at the couch's few starts a week. The
  wizard's page (`GET /start?wizard=1`) reads G1's context pack (a few queries, a few KB) once when Start a game opens; every game,
  change and shuffle is rolled and checked on the phone (the engine bundled, loaded with the sheet), so nothing polls and the
  server sees one write per start. **Our AI's asks from the sheet** are G1's (`game-words`, the day's 10 a person): Describe a new
  game, a change to a game the sheet holds (Creative moments, a moment of your own: a new row shape, no `change_of`), and **new
  moments rated in one ask** (up to three, where G1 asked one at a time): fewer bot asks than before. No ad network, no paid model.

- **2026-11-07, `engine` branch (not merged).** G1, the Start-a-game GPT's words to a spec (docs/PLAN-start-a-game-gpt.md;
  migration 0214). One new table, `game_word_asks` (a row each time someone's words or a typed change go to our bot: the words,
  the bot's answer and our check's result, about 5 to 15 KB; capped at 10 a person a day, the desk aside), empty until a screen
  asks (none does yet: the wizard is U0/U1's). Each ask is one question to the same bot as research, **search off** (about 20 s
  on signed-in ChatGPT for a prompt of about 43,000 characters), plus a short one for each moment the show doesn't have (two at
  most). `priority: "now"` puts it ahead of the bot's queue: llm-browser-api's `JobQueue`, built and tested on this PC
  (server.py, 2026-11-07), **not on the VM until the user deploys it** (a bot without it asks in turn). No paid key, no new
  service or schedule; nothing polls.

- **2026-11-06, `sports` branch (not merged).** L3 part 3b (docs/PLAN-start-a-game-gpt.md track L; migration 0306): which line a
  question plays by, and postponed, suspended and moved games. Stored: `sports_events.called` (a word a game, for games called off)
  and `question_lines` (one row a league, question, window and game for an over/under on a game's own line, ~120 bytes: a pick'em
  league on a team's 162 games ~20 KB a season, an NFL week's 14 ~2 KB a week a league), kept once as the question opens (an insert
  on a read of a league's questions, only while one is open with a line and none kept). New ESPN calls: a team's schedule (already
  cached 12 hours) for a linked team game its day's scoreboard hasn't got (moved), at most 10 games a daily run, one call a team; a
  suspended game's day's scoreboard read for 30 days, not 3 (rare: none in ESPN's 2025 or 2026 MLB). Nothing polls; no new job.

- **2026-11-01, branch `reactions`.** React with a GIF in place of Rate it's stars (migration 0162: `episode_gifs`, ~300 bytes a
  row, backed up; `user_settings.share_gifs`). Nothing polls, nothing runs on a schedule, no push. The one service it leans on is
  KLIPY, already set up for the chat (its key is in Vercel Production since 2026-10-31): more searches right after an episode, each
  kept at the edge an hour. Rate it's reads are gone (the hub's taste query, Couch verdicts, the rate sheet), so Neon reads a
  little less.
- **2026-11-01, branch `ready`.** Getting it ready (migration 0160): adding a show asks our bot up to three things by itself (above,
  What uses each limit), where before it asked nothing until someone tapped. At the couch's size that's a few shows a week, a few
  minutes of the bot and of Neon awake each. At scale it's the bot's capacity that runs out first (one browser, one question at a
  time): asking ChatGPT yourself is the free way that doesn't need it, offered on every step.

- **2026-10-30, local only.** The PC's bot asks **Codex** (the Codex CLI, the user's ChatGPT plan, no API key, no cost beyond
  the plan): a `codex` provider in llm-browser-api, web search only (the shell, files, browser and computer use, apps, plugins
  and memories all off; checked: it can't run a command or read a file). Each answer reports the plan's limits in `/health`
  (`limits.codex`: the 5-hour window and the week, each with used_percent and resets_at). Measured on Plus: a full research
  question is ~2% of the 5-hour window and ~0.5-1% of the week (OpenAI's estimate for the model, gpt-6.1-sol, is 15-160
  messages per 5 hours on Plus); the season tapes pause at 90% and 80%. Free includes Codex too, with limits OpenAI doesn't
  publish ("quick coding tasks"). Production stays on the VM's signed-out ChatGPT: moving it would put production on the
  user's personal account (see The stack), and OpenAI recommends API keys for automation and warns against exposing Codex to
  untrusted input, so that's the user's call, later.

- **2026-10-27, deployed.** A site admin's test couch (docs/PLAN-researched-survivor.md; migration 0151): a copy
  of a couch's games on a season, played by test players. Nothing polls and nothing new wakes Neon; its cost is the copy's size:
  for the couch's three Survivor 51 games, three more league rows (~the real ones' state each) and a handful of users, and every
  result accepted for the season syncs three more leagues (a few more writes on an episode night). Researched rules ask our bot
  once (the answer is kept). Remove it when done.
- **2026-11-06, `sports` branch (not merged).** L8 part 2 (docs/PLAN-start-a-game-gpt.md track L; no migration): a league found by
  its name (the search's team lists, else ESPN's search's leagues: a team list a league found, a week), what its slate can be (a new
  route, `/api/sports/league`, edge-cached 10 minutes: its calendar, cached a day, and a soccer league's month scoreboards while its
  round slate isn't made) and adding one (`/api/sports/add`'s slate, the matchups' day's cap). No new kind of ESPN call or table;
  nothing polls, nothing new wakes Neon.
- **2026-11-06, `sports` branch (not merged).** L3 part 2a (docs/PLAN-start-a-game-gpt.md track L; no migration): a game scored by
  a sport's stats plays, its kept finals' lines stamped on each read of its league (never stored); a 32-byte fingerprint query on
  each read of such a league (the poll's too), the finals read again only when one more is kept (each instance keeps the last
  stamp). No new ESPN call or table; a show's league asks nothing.
- **2026-11-06, `sports` branch (not merged).** L3 part 2c (no migration): a game of questions on a sport's games (pick'em, pick a
  few) plays; its league's reads take the same fingerprint query as a stats game's (which episodes' games are final, stamped, never
  stored). No new ESPN call or table.
- **2026-11-06, `sports` branch (not merged).** L3 part 2e (no migration): squares play (the same fingerprint query on a read; each
  league keeps its squares, deal and drawn digits in its state, a few KB at most); a bracket question plays, its answers and view
  reading the draw as listed (an event's board, cached an hour before it's final: the same ESPN call the finals make, one small
  query a read). No new table.
- **2026-11-06, `sports` branch (not merged).** L3 part 2f part 2 (no migration): a question about each game of a week (pick'em
  over a slate, confidence points) plays. Its questions' reads and answers take the league's games as they already do (one query of
  `season_events` and `sports_events`, now with each game's name too), handing each game's facts over by event id; an answer is a
  pick per game in `game_answers` (a week of the NFL's 14 games ~1 KB). No new ESPN call or table.
- **2026-11-06, `sports` branch (not merged).** L8 part 1's engine items, part 2, a bracket of a league's playoffs (migration 0305):
  each playoff game a slate links keeps its note and its series' length (`season_events.note`, `best_of`: ~30 bytes a game, the
  NBA's ~85 playoff games ~2.5 KB; NULL on every other link), from the same day's scoreboards the sync already reads (ESPN's `notes`
  and `series` were in them). A playoffs slate's reads group them into series in memory (no query of their own: the same
  `season_events` read, two more columns). No new ESPN call or table.
- **2026-11-06, `sports` branch (not merged).** L8 part 1's engine items, daily lineups inside a week (no migration): a lineup that
  locks at each game's start (`closes: 'game'`) has each game's start and each holding's games stamped on every read and write of its
  league (`air-times.ts` stampGameLocks: two small queries, `season_events` for the game's episodes and `season_cast`'s teams, only for
  such a game; never saved). Each lineup set is kept in the league with its time (`ep.lineupsAt`: a few sets a week a seat, ~100
  bytes each, a set no game started after replaced by the next). No new ESPN call or table.
- **2026-11-06, `sports` branch (not merged).** L3 part 2d (no migration): categories and roto play; a categories league's reads
  carry the sport's stats' definitions beside its lines (a couple of KB in the response, no query of their own). Nothing stored.
- **2026-11-06, `sports` branch (not merged).** L8 part 1 (docs/PLAN-start-a-game-gpt.md track L; migration 0304): a league's slate,
  a season of a whole league's games, several an episode (`sports_slates`; `season_events` keyed by episode and event; `game_lines`
  by event). Three new kinds of ESPN call: a league's bare scoreboard and its season's types (its calendar, a day), and a month's
  scoreboard (a soccer league's fixtures, once). Its games are linked from the day's scoreboards the daily job already reads; an MLB
  season's ~2,430 games ~1.7 MB of rows over its season. Nothing polls, nothing new wakes Neon.
- **2026-11-06, `sports` branch (not merged).** L3 part 3 (docs/PLAN-start-a-game-gpt.md track L; migration 0302): a field's and a
  card's final kept as a team game's is, from the phone's poller's calls asked once by the server (2 calls golf, ~135 an F1 weekend,
  ~47 a NASCAR race, 1 a tennis event, ~36 a UFC card), 5-40 KB an event (a Grand Slam's ~240 KB) in `sports_events.lines`, `people`
  and `shape`, cached a day; the daily listings job reads a linked field's or card's event's first-day scoreboard for 16 days to
  know when it's final. Live points on the phone (`src/lib/sports/points.ts`) cost nothing (no route, no table).
- **2026-11-06, `sports` branch (not merged).** L3 part 1 (docs/PLAN-start-a-game-gpt.md track L; migration 0301): a team game's
  counts kept once it's final (`sports_events.lines`, `people`, `lines_at`: 3-7 KB a game), from one more read of its summary (a call
  a game, once; cached a day). Asked by the daily listings job (at most 60 games a run) and a season's stats fill. Nothing polls,
  nothing new wakes Neon; a league read that asks a sports question reads them in one query.
- **2026-11-05, `sports` branch (not merged).** L2 part 2b (docs/PLAN-start-a-game-gpt.md track L): the phone's poller for a race
  weekend's and a fight card's events (`raceFeed` and `cardFeed` in `src/lib/sports/live-event.ts`): phones ask ESPN themselves,
  now ESPN's core API (`sports.core.api.espn.com`) and web API (`site.web.api.espn.com`, a card's FightCenter) besides its site
  API, all CORS `*`: racing's board every 30 s while a session's on (up to 0.5 MB an hour) with each session's core asked once
  (a grid at the start; statistics once it's over: ~140 calls and ~60 KB an F1 weekend); a card's board and FightCenter every 30
  s while it's on (2.7 MB an hour) with the bout on's plays (~150 KB an hour) and each bout's statistics once settled (Live
  games). Nothing new on Vercel or Neon (no route, no table, no writes); no screen uses it yet (U1).
- **2026-11-05, `sports` branch (not merged).** The weekend's live recordings compared, and L2 part 2a (docs/PLAN-start-a-game-gpt.md
  track L): the phone's poller for golf's and tennis's events (`src/lib/sports/live-event.ts`): phones ask ESPN themselves, golf's
  two answers every minute while a round's on (2 MB an hour), a tennis board every 30 s while a match is on (1.5 MB an hour).
  Nothing new on Vercel or Neon (no route, no table, no writes); no screen uses it yet (U1). A phone's data measured live on
  college football, the NFL, the WNBA, golf, racing, a UFC card and two tennis events (Live games). The server's scoreboard reader
  reads the same answer as before (an F1 weekend no longer final after FP1): no new call.
- **2026-10-30, `sports` branch (not merged).** L5 part 2b (docs/PLAN-start-a-game-gpt.md track L): college football read from
  ESPN's answers. No new ESPN call from the app, no table, nothing stored. A phone's data measured on three live games (Live games):
  MLB's answers are the biggest, ~40 MB for a three-hour game watched live at 15 s; the NBA's and NHL's 6-7 MB an hour.
- **2026-10-28, `sports` branch (not merged).** L5 part 1 (docs/PLAN-start-a-game-gpt.md track L): soccer read from ESPN's
  answers (its match sheets, key events and commentary). No new ESPN call from the app, no table, nothing new stored but a
  league's own name on the read shapes already cached (a few bytes; a league's show is named from it). A live soccer answer
  measured: 21-29 KB over the wire, 5-7 MB an hour a phone at 15 s (Live games).
- **2026-10-28, `sports` branch (not merged).** L2 (docs/PLAN-start-a-game-gpt.md track L): the phone's live poller
  (`src/lib/sports/live.ts`): phones ask ESPN's summary themselves, every 15 s while a game is on and the screen visible. Nothing
  new on Vercel or Neon (no route, no table, no writes); ESPN's calls 240 an hour a phone watching; a phone's data an estimated
  15-30 MB a game. The fallback route's shape and cost written down (Live games), not built. No screen uses it yet (U1).
- **2026-10-28, `sports` branch (not merged).** L1 part 3 (docs/PLAN-start-a-game-gpt.md track L; migration 0300): a matchup's
  games from a team's ESPN schedule (a new ESPN call: `teams/{id}/schedule`, cached 12 hours), each linked game's final and line
  kept (`sports_events`, ~430 bytes a game; the line from the scoreboard before the game, else the summary's pickcenter), matchups
  keyed by their games (`sports_matchups`), one show per league (`shows.sports_league`). The daily listings job reads linked games'
  scoreboards until they're final (cached). Nothing polls, nothing new wakes Neon; the 76ers opener took 5 calls, once.
- **2026-10-27, local only (not deployed).** Sports data, steps 1-2 (docs/PLAN-sports-data.md; migration 0148): a new free service,
  **ESPN** (no key, unofficial: see The stack), asked by our server only when a sport is added and by the daily listings job, every
  answer cached in Neon (`sports_cache`). Nothing polls, nothing new wakes Neon. The real World Series' four games linked in 7 calls.
  Step 3 (migration 0149): a sport's players from its linked games (a roster call per team, cached a day), their headshots hotlinked
  from ESPN's CDN at ~36 KB each through its resizer; the World Series' 52 players in 2 calls. Step 4 (migration 0150): their stats
  from the games' box scores (a call a game, once final) and each player's regular season (a call a player, once): the World
  Series' Games 1-3 and 52 players in 55 calls; `game_lines` ~10 KB a game plus ~420 bytes a player. ChatGPT never asked for stats.
- **2026-10-26.** Show art and cast photos found on their own (docs/RESEARCH-show-art-and-cast-photos.md; migration 0139):
  two new free services, **TMDB** (key `TMDB_READ_TOKEN`, non-commercial only: see The stack) and **Wikipedia/Wikidata +
  Jolpica** (no keys) for sports. Rides on existing moments and the daily listings job; nothing new polls or wakes Neon.
  Before charging users: a TMDB licence, or switch to TheTVDB (free under $50k revenue) + TVmaze and remove TMDB's images.
- **2026-10-24.** Neon transfer was at 95% with a week left: every chat fetch read each linked league's full
  state once per member (~240 KB for 12 KB of chat). Fixed in 31294fd: `src/lib/server/league-states.ts`
  (hash check, cached copies), `/chat/unread`, `/chat?v=`; checked by `scripts/dev-test/check-chat-polls.js`.
  Vercel set to build production only. The bot clock's 2-minute tick kept Neon awake around the clock (~180
  CU-hours a month); now the app tells the VM when the next run is due (`db/bot-research.js` `nextRunAt`,
  llm-browser-api `deploy/tick.py`, `POST /tick` for schedule changes), runs count from the episode's end
  (0066 `episode_minutes`), and the quick check retries for 3 hours; checked by `tests/bot-research.test.js`
  and `scripts/dev-test/check-bot-clock.js`. Found GitHub Actions stopped since 2026-10-19 (Alerts).
  Then: the repo went public (history scrubbed first: see The repo is public) so Actions minutes are free; the
  hourly workflow, found disabled by hand on 2026-10-22, was re-enabled and both workflows ran green. Neon
  branch `pre-new-design-2026-10-24` created before 0066 shipped. Migration 0067 `season_episodes` (a row per
  episode whose start or length research confirmed: tiny) and the `season_air_dates` view, which every
  air-time query now reads (no extra polling). The VM's new tick deployed (13:44 UTC) and bot research switched on
  for Survivor 51 with a 90-minute episode length: the clock's next call is the quick check on 2026-10-29 01:40 UTC
  (Wednesday 9:40 PM Eastern), quiet until then apart from 6-hourly check-ins. Network transfer read 4.73 GB six
  hours after the polling fix (unchanged). The Neon password rotation was deferred (Alerts). Later the same day the
  user switched bot research off again: its full runs stage results for review, and unreviewed results aren't used
  (PLAN-new-design 6b). The clock has nothing scheduled, so it only checks in every 6 hours. Survivor 51's air time
  corrected to 8:00 PM (was 8:05). Migration 0068 adds the bot's schedule check (when the next episode airs and how
  long it runs, nothing to review): one bot question per episode, so a few minutes of Neon compute per episode night. Survivor 51's bot research is back on
  with only that check: its first run is 2026-10-29 02:00 UTC (Wednesday 10 PM Eastern, half an hour after episode 6).
- **2026-10-24, on the `new-design` branch (not deployed).** Step 0b's migrations 0100–0105 add four small tables:
  `couches`, `couch_members`, `couch_invites` (a row per couch, per person on it, per code) and `show_follows` (a row
  per person per season they follow or play): a few KB today, growing with people, not with play. Nothing new
  polls or runs on a schedule. Each classic reveal, join, late-join start, league made, left, linked or unlinked
  adds one or two tiny queries. The new design's `/api/me/home` and `/api/seasons/[id]/space` read only the fields
  they show (no league state but the action items', through `league-states.ts`) and aren't polled yet: whatever
  polls them later should poll something smaller. The rehearsal before deploying uses a third Neon branch (of the
  10 allowed); delete it once 0b is live.
- **2026-10-24, on the `new-design` branch (not deployed).** Step R3's migration 0107 adds `rulebooks` and
  `rulebook_edits`, filled by `db/backfill-rulebooks.js`: on the local copy of production 20 rows, 728 kB with
  indexes (a season's rulebook is ~29 KB: its blocks, its compiled data and the data it was frozen from; a library
  row ~19 KB), so about 30 KB more storage per new season. Nothing polls or runs on a schedule. With the rulebooks
  flag off (the default) the only new reads are one tiny `app_settings` row per season-research format lookup and
  per show or season change. **With the flag on, every league's state carries its rules** (`settings.rulebook`):
  +12.5 KB for a Survivor league, +14 KB Traitors, +5 KB Challenge, so today's 20-25 KB states become ~33-38 KB,
  and each full state read after a change costs that much more (the `/state` and `/api/me/actions` rows above:
  the hash checks are unchanged). If that matters when the flag goes on, the lever is to leave `data` out of an
  unedited built-in's `settings.rulebook` (formatOf would read the built-in's own data), which is most leagues.
  Rehearsal: `scripts/rehearse-migrations.js` now also runs the backfill and the read-only `rulebooks-flag.js
  check` on the branch.
- **2026-10-24, on the `new-design` branch (not deployed).** Step 0c, the new design's shell. Migration 0108 adds one
  column, `user_settings.ui` (classic or new). Classic's `/api/me` reads it (one tiny query on each app start) and
  sets a `gys_ui` cookie to match; a signed-in `/` with that cookie set to new is sent to `/home` by a `next.config.ts`
  redirect, which Vercel answers in its routing layer (no function, no database). The new design's signed-in pages
  read the session once per full page load (one Better Auth query, in place of classic's `/api/me` boot, which
  reads every league's state) and then `/api/me/home` and `/api/seasons/[id]/space` once a visit, again when you come
  back to the tab after a minute (react-query's refetch on focus), never on a timer. Nothing polls or runs on a
  schedule, and only accounts that opt in use any of it.
- **2026-10-24, on the `new-design` branch (not deployed).** Step 1, the show space on real leagues. No migration, no
  new table, nothing polled or scheduled. Two new reads, each once a visit (and on refocus after a minute):
  `/api/seasons/[id]/games` reads the states of your games on that show through `league-states.ts` (hash checks; a full
  20-40 KB state only when it changed, as `/state` does) and answers ~15-20 KB for three games; `/api/seasons/[id]/how-it-works`
  reads one state and the season's rulebook row only when the page opens (~9 KB out). `/api/me/home` now also says
  who's set for each show (its games' states, read just after the moves' own read, so hashes only). Saves go through
  the classic lineup, pick and prediction routes, asked `?quiet` so they answer `{ ok }` instead of the whole state.
- **2026-10-24, on the `new-design` branch (not deployed).** Step 2, episodes and the one reveal. Migration 0109 adds one
  nullable column, `show_follows.early_seen` (a number per person per season, set only while an early reveal waits on its
  final scores). An episode's stage rides in league state (`resultsStage: "early"` on an episode, a few bytes, absent
  for every episode today). Nothing polled or scheduled. `/api/seasons/[id]/episodes` (once a visit, and on refocus after a
  minute) reads your games' states through `league-states.ts` like `/games` (hashes when unchanged) and answers ~10-25 KB
  for a 13-episode season; a show you don't play reads the season's accepted eliminations (a few rows). The reveal
  (`POST /api/seasons/[id]/reveal`) is once per person per episode: classic's results-seen writes per league, one chat
  line per chat, two small `show_follows` writes, then the states again (~10 KB out). Share your night's "Post to the
  couch" is one ordinary chat message; its image is drawn in the browser (no server, no storage).
- **2026-10-24, on the `new-design` branch (not deployed).** Step 3, the cast explorer and stats. No migration, no new
  table, nothing polled or scheduled. `/api/seasons/[id]/stats` is read when the Cast tab, Tonight's Stats card, a stats page
  or By the numbers opens (once per show, then cached five minutes in the browser), and when the episode slider lets go;
  it answers ~5-15 KB (a cast of 18-24 over a season). It reads the season's cast (~20 small rows) and its accepted
  results: those are kept in the server's memory per season while unchanged, checked each time by one row (a count and an
  md5 the database works out), so a slider's every range and everyone on a couch cost the check rather than the few
  hundred rows (~40-60 KB at a season's end) again; plus one league state through `league-states.ts` (a hash when
  unchanged). A show you don't play builds its Episodes from the same read. Share this is one ordinary chat message.
- **2026-10-24, on the `new-design` branch (not deployed).** Step 4, one chat per couch and show. Migration 0110 makes
  `chat_messages.league_id` nullable and adds two nullable columns (`couch_id`, `season_id`, set only on a message about a
  show the couch watches without a game) and a small table, `couch_chat_reads` (a row per person per couch and show they've
  read): a few bytes a message, nothing more per league. The new design's **first polls**: a show space asks the Chat tab's
  badge every 30 s (a count worked out in the database, plus who's revealed the episode you're on when one's waiting: a few
  short reveal lines), and the open Chat tab asks every 5 s with its version, like classic's (`?v=`, an md5 of the messages
  and reactions in the database, so an unchanged chat sends 32 characters; the newest 300 only when it changed, ~30-60 KB for
  a busy week). Neither runs in a background tab. While someone has a show space open, Neon stays awake as it does for an
  open classic screen. The fold needs each episode's air time: kept in the server's memory per season for a minute rather
  than read on every poll. Posting writes one row (into the couch's first game on the show, so classic's chat shows it);
  reading writes `couch_chat_reads` and classic's `chat_reads` for the couch's games there. Backups take the couch's chat
  and its reads with the leagues (`scripts/backup-leagues.js`).
- **2026-10-25, on the `new-design` branch (not deployed).** Step 5, Backstage I. Migration 0111 adds `league_changes`
  (Recent changes): a row per league per change someone makes for others (results, settings, roles, the cast, waivers, the
  draft's start), ~0.3-1 KB each (a results change keeps its exact undo: a line per result it added, ~100 bytes each). A couch
  playing three games makes maybe 10-20 rows a week, so ~1 MB a season; nothing prunes them yet (an `undo` older than its
  `undo_until` could be nulled if it ever matters). Each logged write adds one insert and, for results and settings, one copy
  of the league state in memory (no extra read). Nothing polls or runs on a schedule: Backstage's read
  (`/api/seasons/[id]/backstage`) runs when a show space, Backstage or its Results page opens, for whoever runs a game
  there only (the ⋯ menu's dot; react-query keeps it 30 s, then refetches on focus; your games' states through `league-states.ts`, the season's staged results for the open episode, two small reads of
  `league_changes`; ~2-6 KB out), and Recent changes when its page opens (~1-10 KB). Ask an AI parks its question as a brief
  (`ai_briefs`, the classic flow's table: ~2 KB for the quick question, ~33 KB for the full one, expiring in a week) and
  pasting an answer is research's own paste (the same storage as before). No model is called and nothing costs money:
  copy and paste stays the free way.
- **2026-10-25, on the `new-design` branch (not deployed).** Step 6a, Backstage II. No migration, no new table, nothing
  polled or scheduled. New reads, each once a visit (react-query keeps them 30 s, then refetches on focus): your waivers
  (`/api/seasons/[id]/waivers`) when a show space opens for someone playing Outlast or Weekly Lineup there (Tonight's
  "Waivers ran" plate and Episodes' row share it) and on the Waivers page: your games' states through `league-states.ts`
  (hashes when unchanged), your own claim (one tiny `waiver_claims` row) and the stats' season facts (the same in-memory
  read as `/stats`), ~5-15 KB out. Backstage's Waivers, Game settings, Scoring rules and Members pages read when they open,
  for whoever runs a game there (~2-10 KB each; Scoring rules adds the rulebook row, Members one memberships query). Every
  write is one league write plus its Recent changes line, as before; a removal or leave keeps its undo for 30 days (one
  `league_changes` row per game). The run's "seen" mark is kept in the browser (localStorage), not the database.
- **2026-10-25, on the `new-design` branch (not deployed).** Step 6b part 1, results from everyone. Migration 0112: every
  answer sent is kept as its own `episode_research` row (a full answer's parsed JSON, ~10-30 KB; who went home or a tick,
  under 1 KB), plus `fact_sources` (~100 bytes per result per answer), `fact_disputes` and `league_rulings` (a few rows a
  season). Two couches filling in every episode of a 13-episode season is under 1 MB. Nothing polls or runs on a schedule.
  The cost that grows is writes: an answer now brings every league on the season in line (the season sync: each league
  locked, read and written once, about what an admin's Accept already did for Survivor 51), where step 5 wrote only the
  couch's games, and a correction adds a `league_changes` row per league it reaches. New reads, each once a visit: an
  episode's page reads its shared results (`/api/seasons/[id]/results/[n]`: the episode's facts, sources, flags, the couch's
  corrections and rulings; ~2-6 KB), the episodes read adds one corrections query, Backstage's read adds who filled each
  recent episode in, the open questions and the couch's flags (~1-3 KB), and the stats read one query for its "1 source"
  marks.
- **2026-10-25, on the `new-design` branch (not deployed).** Step 6b part 2, the admin's desk and the rulebook editor.
  Migration 0113: `admin_changes` (one row per desk change with its undo, under 1 KB; a handful a week),
  `rulebook_suggestions` (a note each), two lock columns and `show_seasons.rulebook_live`. Nothing polls or runs on a
  schedule. Every desk read is a site admin opening a page: the Inbox (a few small queries and four counts over the week's
  results, ~1-3 KB; also when a site admin opens the profile menu), Find (at most ~40 rows), each page ~2-10 KB, a
  rulebook's ~30-60 KB (its blocks as they are now and How it works). Writes: deciding a result or overriding a castaway
  brings every league on the season in line (the season or cast sync, as an admin's Accept already did); switching a
  season's leagues onto its rulebook adds `settings.rulebook` to their state (+5-14 KB each, R3's figure, which the 15 s
  state poll's hash check absorbs) and every later save rewrites it; Fix a mistake also reads the season's pasted answers
  again (one pass over a few dozen rows). Save as a starting point adds one library rulebook (~30 KB). Changing Confirmed
  needs settles every community result again but syncs only seasons where something moved. Backups now include
  `rulebooks` (~30 KB a season) and `rulebook_edits`.
- **2026-10-25, on the `new-design` branch (not deployed).** Step 6b part 3, Make it ours. Migration 0114: `couch_answers`
  (one row per person per couch moment per episode, under 200 bytes). A couch that makes its rulebook its own adds one
  rulebook row (~30 KB) and puts `settings.rulebook` into each of its games' state (+5-14 KB each, R3's figure; the real
  couch's three games would carry it if they made it theirs); every change to the copy rewrites that in each game. Nothing
  polls or runs on a schedule. New reads, each once a visit: Scoring rules adds the copy's half (a few small queries,
  ~1-3 KB), and an episode's page asks for the couch's own moments (one small read; empty for a couch without any). An
  answer writes one row and, when it settles something, each of the couch's games once.
- **2026-10-25, on the `new-design` branch (not deployed).** Step 6c part 1, how results get in. Migration 0115:
  `results_plans` (a row when a couch unlocks One tap for a season; nothing is charged in beta), `quick_waits` (a row per
  quick check that couldn't be sure, under 1 KB), and two columns on `bot_research_runs` (each One tap is a run row, ~1 KB
  with its outcome). **One tap** asks the bot from the server: the request answers at once and the function stays alive
  until the bot does (`after()`, at most 300 s; see Vercel function time above); the sheet polls the run every 2.5 s
  while it asks, and Backstage › Results polls the ways every 4 s while one runs (both under 1 KB a time, both stop when
  it's done). Opening the Ask an AI sheet asks the bot's `/health` (a call to the VM, no database; cached 20 s). **The
  bot's scheduled runs are now sources** (`src/lib/server/bot-results.ts`): what's trusted reaches every league on the
  season through the season sync (each league locked, read and written once, as a paste does), and a quick check that
  isn't sure waits for a commissioner and counts as a failed try, so it's asked again on the quick check's usual retry
  pace (every 5 minutes for half an hour, then every 15, for up to 3 hours: the same rule as "no source yet"). Survivor
  51's schedule is unchanged (only the schedule check), so nothing new runs on production when this ships.
- **2026-10-25, on the `new-design` branch (not deployed).** Step 6c part 2, settling without the admin. Migration 0116:
  `rulebook_notices` and `rulebook_notice_votes` (a row per episode whose research said the show changed, and one per
  person who answered; under 1 KB each, a handful a season), new kinds on `season_decisions` ("nobody went home", a fact
  like any other) and `bot_research_runs`. **The tie-break run** is a scheduled bot run: when a shared result has been
  disputed for a day, the bot asks that episode's full research once more (~2 min of the bot, up to three tries 20 minutes
  apart). It's planned with the rest (`db/bot-research.js planRuns`), so the VM's clock is told when one is due and calls
  only then; planning it adds one tiny `app_settings` read to each clock call, and while it's on two small queries (the
  episodes with a question open, their tie-break history). It's **off** (desk › Settings); switched on, it reaches every
  season with shared results. A flag, and the switch, tell the clock at once in production (one planning pass and one
  call to the VM). **Show changes the couches confirm**: once two couches agree an episode brought something new, the bot
  is asked the rulebook question once (~1-3 min of the bot), after the vote's response (`after()`, at most 300 s: Vercel
  function time, as One tap), and the episode's card polls every 4 s while it's added (under 1 KB a time; it stops when
  it's in). The rulebook's edit is written like the desk's The show changed (its version moves on; leagues on rulebooks
  rewrite `settings.rulebook`). The desk's season page reads the season's bot schedule and its last 6 runs (~1-2 KB).
  Nothing else polls; "nobody went home" is a fact like any other (one row, applied by the season sync).
- **2026-10-25, on the `new-design` branch (not deployed).** Step 7, the draft room and the blind draft. Migration 0117:
  `draft_queues` (each player's starred castaways in a game: a handful of ids, one row per player per game with a draft;
  backed up with the league). League state gains the draft's own log (`draftLog`: one small entry a pick, ~100 bytes, so
  ~1-2 KB for a 16-pick draft) and two timestamps. **The draft room polls** while it's open (`/api/seasons/[id]/draft?v=`):
  every 4 s while a turn-based draft is live, every 15 s while a draft waits to start or a blind draft waits for people
  to lock in, and not at all once every draft on the show is done; each poll is a hash check per league (league-states.ts)
  plus a few small reads (your seat, your queue, your mark), and an unchanged draft answers its 16-character version. A
  draft is an evening's thing: four people in the room for an hour is ~3,600 calls (Vercel) and a few MB from Neon, once a
  season. The pick timer (off by default) has no job of its own: when it runs out, any phone in the room asks the server,
  which checks the clock and, if the game says so, picks from their queue. The ⋯ menu reads the drafts once when it opens.
  Nudge sends one push (once a turn). Nothing runs on a schedule.
- **2026-10-25, on the `new-design` branch (not deployed).** Step 8, Hub I. **Nothing polls and nothing runs on a
  schedule**: the hub still reads only when it opens (and after a reveal), never on a timer. Opening it is now two reads
  instead of one: `/api/me/home` (as before, plus a hash check per league of yours, which league-states.ts answers from
  its cache, and one small `show_follows` read, for "results are in" and the morning update) and the new
  `/api/couches/[id]/hub` (power rankings, the trophy shelf, Commercial break's games, By the numbers' couch accolades,
  your numbers and On the couch): a hash check per game on the couch, the couch's memberships, your mark per season, the
  seasons' schedules, people's shared follows, a count of the couch's messages this month, and the newest 40 messages
  with their reactions (folded past where you are, on the server). About 5-15 KB from Neon per open for a couch like the
  live one, and two Vercel invocations; it's cached a minute in the browser. Previously on reads each show's episodes
  and stats when you open it (the same reads the show space makes; stats are cached on the server by the decisions'
  md5). Migration 0118 adds `show_follows.early_night` (JSONB): what your Weekly Lineup stood at when you revealed an
  episode early (the total, your starters' points, the table: a few hundred bytes), kept only until you've seen that
  episode's final scores, then cleared, so the morning update can show "so far +14 › final +22".
- **2026-10-25, on the `new-design` branch (not deployed).** Step 9 part 1, couches and joining their games. **Nothing
  polls and nothing runs on a schedule.** Migration 0119 adds `couch_members.via` (a word per member) and
  `game_join_requests` (one small row each time someone asks to join a game: who, which game, when it was answered and
  how). `couch_invites` (from 0100) now gets rows: one code per person per couch, made the first time they open Invite
  (a few dozen bytes each). New reads, each only when a screen or sheet opens: an invite page (`/api/couches/invite/[code]`,
  open signed out: the couch, its members and its games' join rules, a hash check per game; a few KB), the couch's games
  and who may join them (Commercial break, a show's Games tab when there's a game you're not in, the join sheet: a few KB),
  and the catch-up reveal (one game's episode, like a reveal). The chat badge's 30-second poll asks a slightly different
  question about late joiners (who the games can't see, instead of who's catching up) from the same league states, at the
  same cost. Two new pushes, both rare: a join request to whoever runs the game, and "You're in" when they're let in.
- **2026-10-25, on the `new-design` branch (not deployed).** Step 9 part 2, the way in. **No migration, nothing polls,
  nothing runs on a schedule.** New reads: the catalog (`/api/catalog`, signed out, cached at the edge for 5 minutes,
  a few KB), and first run's save (`POST /api/me/first-run`: one `show_follows` row per show picked, and
  `user_settings.ui`), once per new account. A new setting, `app_settings 'signups'` (the desk's Who gets in: approve /
  invites / open; unset means invites, the user's call: an invite lets a new account straight in, anyone else waits). A new service once the user makes it: a **Google
  OAuth client** for Continue with Google (free; Better Auth keeps each Google sign-in's tokens in `account`, encrypted
  now with `account.encryptOAuthTokens`: a few hundred bytes per Google account). Password resets and email
  verification go through Resend as before (a sign-up that gives an email gets one verification email; nothing new is
  sent otherwise).
- **2026-10-25, on the `new-design` branch (not deployed).** Step 9 part 3, solo. **Nothing polls and nothing runs on a
  schedule.** Migration 0120 adds `leagues.solo` ('public' | 'practice') and `leagues.solo_season_id`. New stored data:
  a **public pool** per season (one league made by its first Join; ~2 KB per player per season in its state, capped at
  100 players, so at most ~200 KB a pool) and a **practice couch** per person per season (an ordinary small league with
  three computer players). The pool is read in full after any pick or call changes it (league-states.ts' hash check
  otherwise): ~200 MB of Neon transfer a month for a full pool's 100 people (What uses each limit). New reads, each when
  a screen opens: `/api/me/solo` (the solo hub: per show you follow, its pool and your practice couch), `/api/seasons/
  [id]/pool` and `/practice` (the Games tab and the pool's page). The computer players' moves happen inside writes and
  reads that already happen (bots.ts in withLeagueLock; league-read.ts readyLeague), so nothing new wakes the database.
  A pool's players get the usual results pushes from the season sync (as any league's do); nobody hears who joined.
- **2026-10-25, on the `new-design` branch (not deployed).** Step 10 part 1, watching. **Nothing polls and nothing runs on
  a schedule.** A new service: the **TVmaze API** (free, no key, CC BY-SA, credited on Add a show), asked through
  `/api/listings/search` (edge-cached an hour per query, no Neon) and `/api/listings/[id]` (one show's season and how much
  has aired, edge-cached an hour) and when someone adds a show (`POST /api/me/shows`: two TVmaze calls for a show nobody
  has added). Migration 0121: `shows.set_up_at` (NULL = not a game yet), `shows.tvmaze_id` and `shows.listing`,
  `show_seasons.listing_id` and `listing_fetched_at`, `season_episodes.source` may be 'listing', `show_follows.nudge_off_at`.
  New stored data per added show: ~1 KB for the show, a season row and ~100 bytes per episode; at most 10 new shows per
  person a day. The catalog now lists every show's seasons (it grows as people add shows; What uses each limit says when
  that starts to matter). Posters are hotlinked from TVmaze's CDN at its medium size (~25 KB).
- **2026-10-25, on the `new-design` branch (not deployed).** Step 10 part 2a, Make it a game. **One new poll, only while
  our bot asks** (`/api/seasons/[id]/make?poll=1` every 3 s, a version of under 200 bytes, a few minutes once per show set
  up); nothing runs on a schedule. Migration 0122: `show_setups` (one row per attempt at setting a show up: ChatGPT's two
  answers kept as text, ~10-40 KB, at most 5 attempts per person a day). Setting a show up stores its season's rulebook
  (blocks and compiled rules, ~20-60 KB), the same rules as a stored format (`show_formats`, ~10-30 KB, so older readers
  agree), the season's cast (`season_cast`, ~200 bytes a person) and a desk History line. Our bot is asked one or two
  questions per show set up (Bot capacity); TVmaze one more call (`/shows/:id/cast`) for a series or talk show.
- **2026-10-25, on the `new-design` branch (not deployed).** Step 10 part 2b, Start a game that fits, and archive or delete
  a game. **Nothing polls and nothing runs on a schedule.** Migration 0123: `leagues.deleted_at` and `deleted_by` (a deleted
  game is kept 30 days, restorable from Recent changes, then removed the next time anyone deletes one). A started game is an
  ordinary league (~20-40 KB) with one Recent changes line; Tell the couch is one web push per person on the couch. An
  archived game is skipped by the season sync, the hourly waiver job and the reminders (`db/waivers.js`, `db/reminders.js`
  now leave out archived and deleted games), so it costs less than one that's playing.
- **2026-10-26, on the `new-design` branch (not deployed).** Step 10 part 3, rulebooks phase 8: the library and the desk's
  New show. **Nothing polls and nothing runs on a schedule.** Migration 0124: `rulebook_checks` (one tiny row per couch that
  says a made rulebook looks right), `shows.reviewed_at`/`reviewed_by`, and wider checks on `rulebooks.review_status`,
  `show_setups.via` and `admin_changes.entity`. The library is read by the desk only, once per open (a few hundred KB at
  most). A starting point the desk saves is one rulebook copy (~20-60 KB); a set-up show's next season copies last season's
  rulebook once. A made show's stored format no longer becomes a library template whenever its season is read (it did on
  the branch since 2a; nothing reached production).
- **2026-10-26, on the `new-design` branch (not deployed).** Step 11 part 1, the TV guide on the couch's shows. **Nothing
  polls and nothing runs on a schedule.** Migration 0125: `guide_hidden` (one ~100-byte row per show someone hides from their
  guide). The hub's home read now carries each show's week (when its episodes air, cut from schedules it already read: no
  more from Neon, ~60 bytes an episode to the browser) and what you've hidden (one tiny query). One read fewer everywhere:
  the catalog (`/api/catalog`) is asked only once Add a show opens, not by every signed-in page. Part 2 (all of TV, a
  `tv_listings` table and its daily refresh) and part 3 (planned nights) will add their own lines.
- **2026-10-26, on the `new-design` branch (not deployed).** Step 11 part 2, all of TV and the daily listings job. **Nothing
  polls, and nothing wakes the database on its own.** Migration 0126: `tv_listings` (the week's evening airings and streaming
  drops from TVmaze, ~500 rows and ~150-200 KB, replaced daily; not backed up). The job runs at most once a day after a bot
  clock call that ran no bot job (`after()`; the VM is unchanged), ~20 TVmaze calls a day, and keeps listing seasons current,
  makes a listed show's next season and links shows by name. A new open read, `/api/listings/week`, kept at the edge an hour
  (at most one Neon read an hour, ~130 KB). `/api/cron/listings` (CRON_SECRET) for a run by hand, its status, and a backstop
  Vercel cron should the VM stop calling (~0.6 CU-hours a month; not set up). The bot clock's answer gains `listings` (true
  when it queued the job); the VM's tick ignores it.
- **2026-10-26, on the `new-design` branch (not deployed).** Step 11 part 3, planned nights. **Nothing polls and nothing runs on
  a schedule.** Migration 0127: `watch_plans` and `watch_plan_people` (a ~150-byte row a night and ~80 bytes a person asked;
  backed up). One web push to each person invited when a night is planned (push-core, the `invite` setting). The home read
  gains one small query (your couches' nights still to come), the hub's feed one more, and the plan sheet a few small reads
  when it opens (`/api/seasons/[id]/plans`); writes answer with the plans, so the home isn't read again.
- **2026-10-26, on the `new-design` branch (not deployed).** Step 12 part 1, Rate it and the couch verdict. **Nothing polls and
  nothing runs on a schedule.** Migration 0128: `episode_ratings` (a ~100-250-byte row per person and episode rated; backed up).
  No pushes. The Episodes read gains one small grouped query, the hub's read one compact query for your taste and the rating
  accolades (~5 KB at a couch of four with a year of ratings) and one for your marks, and the rate sheet and Couch verdicts a
  couple of small reads when they open.
- **2026-10-26, on the `new-design` branch (not deployed).** Step 12 part 2, Call it, Weekly Calls and the couch's polls. **Nothing
  polls and nothing runs on a schedule.** Migration 0129: `episode_calls` (~120 bytes a call, two a person and episode),
  `episode_call_says` (~100 bytes), `couch_polls` (~0.4-1.5 KB a poll) and `couch_poll_votes` (~100 bytes); all backed up. No
  pushes. The call sheet, Tonight's Call it row, a show's polls and Commercial break's This week only read when they open (a few
  small queries each); games that count calls (a public pool, Weekly Calls) add two small queries to the games and hub reads, and
  the home read one small read per Weekly Calls game. A public pool's Who goes home? moved out of its league's state into
  `episode_calls` (the pool's state is a little smaller).
- **2026-10-26, on the `new-design` branch (not deployed).** Step 12 part 3, bingo, trivia and Weekly Bingo. **Nothing polls and
  nothing runs on a schedule.** Migration 0130: `bingo_cards` (~600 bytes, kept from a card's first tick), `bingo_marks` (~40 bytes
  a tick) and `trivia_plays` (~300 bytes a person, show and week); all backed up. No pushes. A bingo row or sheet and trivia read
  when they open (a few small queries; trivia reads the stats facts of up to two seasons); `/api/me/trivia` (Commercial break, the
  solo hub) reads up to about a dozen seasons' facts per open; Commercial break's This week only gains two small queries a show;
  Weekly Bingo adds two small queries to the games and hub reads.
- **2026-10-26, on the `new-design` branch (not deployed).** Step 13 part 1, watch along on your own time. **One new poll, only
  while someone watches along with its clock running** (`/api/seasons/[id]/watch/[n]?at=&since=` every 5 s: the reactions since the
  runtime it has, under 1 KB when nothing's new; paused, before you start or in a hidden tab, nothing); nothing runs on a schedule.
  Migration 0131: `watch_reactions` (~150-400 bytes a reaction; backed up). A new service once the user makes a key: **KLIPY**
  (`KLIPY_API_KEY`, since 2026-10-31; GIPHY's before; no key, no GIFs): searches asked by our server and kept at the edge an hour,
  pictures loaded from KLIPY's hosts in the browser; a test key allows 100 calls an hour, a production key (free on request) no limit. Tonight reads one more small thing when a show opens (its Watch along card). No
  pushes.
- **2026-10-26, on the `new-design` branch (not deployed).** Step 13 part 2, who's on now and the live airing. **No new poll, nothing on a
  schedule.** Migration 0132: `watch_sessions` and `watch_session_people` (one small row each per person, episode and couch watched along;
  not backed up). Each open watch along writes its clock when it starts, pauses or moves, and a heartbeat: on the running 5 s read
  (written every 15 s or so), or every 20 s while paused for ten minutes at most (a paused watch along used to ask nothing). Who else is
  on it comes back with those reads, Tonight's card, and the hub's On now (`/api/couches/[id]/now`, read when the hub opens). No pushes.
- **2026-10-26, on the `new-design` branch (not deployed).** Step 13 part 3, watching together. **One new poll, only while someone is in a
  together watch along with it open and in front** (every 3 s: a few bytes while nothing moved; while its clock runs it's the reactions
  read, now every 3 s instead of 5; 30 s after ten still minutes, nothing after an hour); nothing on a schedule, no pushes. Migration 0133:
  four columns on `watch_sessions` (`plan_id`, who last changed the clock, how, when) and an index; still not backed up. The hub's read
  gains two small grouped queries (By the numbers' most reactions and most watch alongs). Bingo's read gains one small query while you're
  in a together session (who's in it and what they've ticked since it began).
- **2026-10-26, on the `new-design` branch (not deployed).** Step 14 part 1, streaming shows and the rail. **Nothing new: no read, no
  poll, nothing on a schedule, no migration, no pushes.** The rail is drawn from the hub's home read and its On now read; season headers
  carry two more short fields (the drop time and the listing's service).
- **2026-10-26, on the `new-design` branch (not deployed).** Step 14 part 2, the fold by progress, first to finish and daily streaming
  off Also on. **Nothing polls and nothing runs on a schedule; no pushes.** Migration 0134: `chat_messages.author_seen` and
  `show_follows.finished_at` (a number and a time; both backed up with their tables). Posting a chat message reads one to four small
  things more (the season, and on a streaming or finished season the author's mark and open watch along); the hub's read gains one small
  query (First to finish). Also on leaves daily streaming shows out in the browser.
- **2026-10-26, on the `new-design` branch (not deployed).** Step 15 part 1, your settings and your profile. **Nothing polls and
  nothing runs on a schedule; no pushes.** Migration 0135: `user_settings.colour` and `.ai` (backed up) and `user_pictures` (~10-30 KB a
  person who chooses a picture; not backed up), read through `/api/people/[id]/picture?v=`, which browsers keep for good. The home read
  carries each couch member's colour and picture version; Settings reads your profile when it opens.
- **2026-10-26, on the `new-design` branch (not deployed).** Step 15 part 2, notifications by moment. **Nothing polls and nothing runs on
  a schedule.** One sender for every push (`push-core.js`), worded per reader through the spoiler guard, in their time zone, opening the
  design they're on; results once per person per stage however many games (was once per league), plus new pushes: Final scores are in,
  watch-only couch chat, polls, bingo lines, flags settled, a game started, a watch along planned or called off (8 s after, past its
  Undo), someone joining your couch. Migration 0136: `notifications` (the bell, ~40 KB a person at its 30-day cap; not backed up),
  `waiver_runs_seen` (not backed up), `notification_prefs.chat`/`.shows`, `user_settings.tz`/`.notes_read_at`, `fact_disputes.told_at`
  (backed up with their tables). The home read gains the bell's count and keeps the phone's time zone (written only when it changes).
- **2026-10-26, on the `new-design` branch (not deployed).** Step 15 part 3, what your couch sees. **Nothing polls, nothing runs on a
  schedule, no pushes.** Migration 0137: four booleans on `user_settings` (backed up). The guard's sharing checks are primary-key lookups
  inside existing queries (no more bytes sent, the polls unchanged); the home and space reads carry each person's mark where they share
  it and one more small query; the profile read two; trivia's one; Seen it all one write.
- **2026-10-26, on the `new-design` branch (not deployed).** Step 15 part 4, Studio and the rest, which finishes step 15. **Nothing new
  polls and nothing runs on a schedule; no pushes.** Migration 0138: `user_settings.theme` (backed up), copied to each device as the
  `gys_theme` cookie (the page is drawn in it before anything loads; no read for it). Lock it down: a league setting, no migration. The
  open Chat tab's read sends one row more (whether there's anything earlier); Earlier messages reads 100 at a tap, and someone who has
  read back polls from the earliest they've loaded (its unchanged answer is the same 32 characters; a changed one carries what they've
  loaded, at most 1,000 messages).
- **2026-10-27, pushed to master (deploys with migration 0146).** The bingo bank, step 1 (docs/PLAN-bingo-bank.md). **Nothing polls, nothing
  runs on a schedule, no pushes.** Migration 0146: `bingo_squares` (~150 bytes a square, ~30 an episode plus a season's own; not backed
  up), `bingo_square_flags` (step 4), `bingo_cards.rerolls`/`.called_lines` (backed up with their table). A card read gains one small
  query (the episode's bank); the admin's prompt is built from a few reads, no model call. Step 2's bot run will add one ChatGPT ask
  per episode on the free VM.
- **2026-10-27, pushed to master (deploys with migration 0146).** The bingo bank, step 2: the bot's `bingo` run (in the default schedule,
  a day before each episode airs). **Per episode, on a season with the bot's schedule on and bingo in it: two ChatGPT asks on the
  free VM** (write, then check; up to ~4 min, inside the route's 300 s), plus two more once per season for its own bank (on the next
  call). Free (our bot), but it's VM time: with trivia, a season now asks four times between episodes. The planner reads one more
  tiny EXISTS query per bingo season per cron call (whether the season has its own bank). The VM is told to come back a day before
  each episode, as for trivia; nothing polls. A failed run tries three times, 20 minutes apart, never once the episode airs.
- **2026-10-27, pushed to master (deploys with migration 0146).** The bingo bank, step 3: calling BINGO and "Did it?". **Nothing polls,
  nothing runs on a schedule, no migration** (0146's `bingo_cards.called_lines` holds the calls). A call is one small UPDATE and
  at most one push per couch-mate per caller and episode (the existing `bingoLine` type, kept in the bell); a "Did it?" answer is
  one row in `episode_call_says` (~80 bytes). A seen card's read now carries the couch's called squares waiting on you (computed
  from the cards query it already ran) and someone else's card (`?of=`) is one query plus, while you're behind, one presence
  check of the together session.
- **2026-10-27, pushed to master (deploys with migration 0146).** The bingo bank, step 4: flags. **Nothing polls, nothing scheduled, no
  migration, no pushes.** A flag is one row in `bingo_square_flags` (0146, ~60 bytes); dealing a card adds two small subqueries
  per square of the episode's bank (counted flags, an admin's flag: indexed by the flags' primary key). The hub's read gains one
  query for the couch feed's BINGO lines (couch members' cards with a call, guarded as the notice is).
- **2026-10-29, pushed to master (deploys with migrations 0420-0430).** The desk, steps 1-7 (docs/PLAN-desk-parity.md): the
  site admins' pages that take over classic /admin's work (classic stays until step 8). **Nothing runs on a schedule, and a page
  polls only while something it started is running.** Storage: two new tables, `desk_runs` (a row per Run now, ~200 bytes) and
  `season_cast_answers` (a row per cast answer, its text and the people read from it: a few KB); nullable columns on
  `issue_reports`, `show_seasons`, `bingo_squares`, `couches` and `shows`; `admin_changes` takes person, report and game lines.
  Two triggers: on `leagues` (a game's insert, or a change to its couch or its delete, reads its couch's row by key) and on
  `shows` (a change to a show's words). **Run now no longer waits inside its request:** it queues a `desk_runs` row and answers at
  once; the request driving the queue asks the bot (up to 300 s, as classic's Run now did), then hands the next queued run to a
  request of its own through `/api/desk/runs/next` (Bearer `CRON_SECRET`, which production has): one more short function call
  per queued run. **While a page shows something running it polls** until it ends: a run's log every 3 s, a bingo bank being
  written or a cast being asked every 4 s, the rulebooks flag's check every 1 s; one site admin, so under a hundred small reads
  a run. A deleted couch or game is restorable for 30 days; `purgeDeleted` removes older ones when deletes and the desk's reads
  run, not on a schedule. Let in sends one Resend email per account let in. Which AI our bot asks (`app_settings` 'bot_ai') is
  one small row read with each ask; it stays ChatGPT until production's bot has the Claude Code CLI signed in.
- **2026-10-29, on the desk branch (step 8, not pushed; no migration).** Classic's admin retires (docs/PLAN-desk-parity.md
  step 8): `/admin` sends a site admin to the desk, and every `/api/admin` route is gone (part 8a). Part 8b: the nightly
  **wiki sync** (`.github/workflows/wiki-sync.yml`, `db/wiki-sync.js all`) and **paid Claude research's** hourly step
  (`db/auto-research.js`) are gone; the hourly job is `reminders-waivers.yml` ("Reminders and waivers": `db/reminders.js`, then
  `db/waivers.js`, as before), on the same schedule. Actions: ~720 runs a month, one a day fewer. Its secrets are
  `AUTH_DATABASE_URL` and the three VAPID keys; **`ANTHROPIC_API_KEY` and `GEMINI_API_KEY` aren't read any more, for the user to
  remove**. Nothing new polls or runs. In the database, `wiki_proposals` and the seasons' auto-research columns stay,
  unread (a few KB); `wiki_extractions` stays and is still read (the episodes' titles and dates it holds: `schedule.ts`,
  `desk-schedule.ts`, episode research), and the desk's schedule and Clear still prune `auto_research_attempts`.
- **2026-10-29 evening, pushed to master (deploys with migration 0431).** The app fixes: back closes a bottom sheet, pages
  show their loading look once, early and final results, the research pattern. **One new table**, `bot_research_episodes`
  (a row per episode given runs of its own: a few hundred bytes), and `app_settings` 'bot_usual' (our usual runs, once the
  desk saves them). **The hourly Reminders and waivers job does a little more:** `db/reminders.js` finalResults sends
  "Episode N final results are in" at 12:00 noon the day after an episode (the season's zone), once per person and episode:
  for each airing season (or one whose finale was in the last 3 days), the episodes whose final time came in the last day,
  then one query for the show's name and its members' marks. `season-clock.js` loadSeasons reads `bot_research_episodes`
  per season (a primary-key lookup, for the job, waivers and the bot's plan), and the plan reads 'bot_usual' once. Our
  usual runs: who went home at the episode's end, full results 1 h and 12 h after, trivia, bingo. Nothing else new polls
  or runs on a schedule.
- **"If you like", put away (0511 `put_away`, 2026-12-24):** a row of about 80 bytes a tap on its ×, a week at most for trivia and one an episode for calls; not backed up. Its read (`/likes`) is five small ones as the Games tab opens, kept a minute.
- **A sports game's next week (2026-12-24, sport-pace-clock.ts `openNextWeeks`):** the hourly sports job readies each game whose last week is over and next isn't made, once a week a game.
- **Reminders about questions, bets, trivia and calls (2026-12-23, `db/sheet-dues.js`):** the hourly job reads these through the app's own TypeScript,
  loaded with jiti (a dev dependency: the job's `npm ci` installs it), about 195 MB and 7 s, only in an hour when a game that asks questions airs within
  a day; each person in one is then a few reads. If that code won't load there (a module that needs Next, a missing package), or one person's read
  fails, the lineup and pick reminders go out all the same, the step stays green, and the log has a warning GitHub shows on the run: "nobody was
  reminded about questions, bets, trivia or calls this hour (lineups and picks still were): <why>". Nothing is written to `reminder_log` for them, so
  the next hour tries again. Look for it with `gh run view <id> --log | grep "reminders\]"`.
- **2026-10-30, pushed to master (`df527fe6`, deployed 9:29 AM ET with migrations 0200-0202).** The engine's track A to A11 part 5b and track F
  (docs/PLAN-start-a-game-gpt.md; docs/STUDY-format-changes.md). **Nothing polls, nothing scheduled, no new pushes, no new
  service.** Two new tables: `game_answers` (0200, with 0201's two small counters: a player's answer to a question in a game
  of questions, one row per league, player, question and episode, the answer at most 2,000 bytes, graded on each read and never
  stored; deleted with its league, backed up with the couch's games) and `seat_moves` (0202: who made a shared seat's latest
  move of each kind, written only on a seat two or more accounts hold, so empty until someone shares one).
  `league_memberships` gains `seat_slot` (a small integer, 0 on every existing row) and its seat unique now includes it. **The
  research prompt is longer for every show:** its format section (who is with whom at the episode's end and what changed,
  F2) adds about 7,800 characters to each full research ask (1,000 of words, 6,700 of its JSON schema: Survivor 49's episode 6
  asks 35,000 in all) and its answer a few hundred more, on our bot (no API cost); the
  format's state over time is built from a season's stored research on read (one query) where the prompt or a group question
  needs it. The engine lab (`/desk/lab`, site admins only) reads the capability tracker and starts test games on a test couch:
  by hand, one admin. The game-specs flag stays off in production, so nothing writes `settings.game` there until it's
  switched on.
- **2026-10-30, the game-specs flag on in production** (2:39 PM ET, `scripts/game-specs-flag.js on` from the user's terminal,
  after its read-only check passed on all 10 leagues). Every league row now carries its game as a spec (`settings.game`, a
  small JSON object, written once under each league's row lock); reads are unchanged. Nothing polls or runs on a schedule.
- **2026-10-30, pushed to master (`46b77bba`, migration 0203).** The engine's A11 part 5c, A12 part 1 and R1. **Nothing polls,
  nothing scheduled, no new service.** `leagues` gains `stage_of` and `stage_key` (null on every existing row: a game in stages
  keeps each stage as a league of its own, deleted with it) and a partial unique index on them. Classic's me route
  (`classic-list.ts`) now reads only each league's settings, not its whole state (20-40 KB a league), so it moves less from
  the database than before.
- **2026-10-31, pushed to master (`075d193e`, no migration).** The engine's A12 parts 2–4c and R1 part 3. **Nothing polls,
  nothing scheduled, no new service, no new table.** A game in stages keeps one league per stage (as since 0203): a stage a
  format change starts, or a side stage, adds its league mid-season, and a stage on another show is a league on that
  show's season. Only the engine's API and lab make such games so far (no screen does), so production has none; after each
  season sync, one query asks for the ids of the season's leagues whose stages a change or a grouping starts (none today).
- **2026-10-31, pushed to master (`e06e0e31`, migration 0157).** Power rankings are Couch points. **Nothing polls, nothing
  scheduled, no new service.** A new table, `user_days` (0157: one row a person a day they open the app, ~40 bytes; not backed
  up), written in the same statement as `user_last_seen` (a CTE, so no extra round trip; at most once a minute a person, as
  before). The hub's read (`/api/couches/[id]/hub`, when it opens) gains one query: a count by person and kind over the couch's
  memberships, games, moves, chats, polls, plans, reactions and its people's follows, trivia, bingo, calls, ratings and days
  (11 ms on the local copy's live couch), returning a few dozen small rows. The same afternoon, the moves kept in the games'
  states count too (couch-moves.ts): read from the states the hub already loads, plus one tiny read of the couch's games'
  `created_at`. No new table.
- **2026-10-31, pushed to master (migration 0158).** The first-time tour (docs/PLAN-first-time-tour.md).
  **Nothing polls, nothing scheduled, no new service, no new table.** `user_settings` gains `tour_seen_at` and `tour_reached`
  (0158; null on every existing row, backed up with the table). The home read selects one more column from the join it
  already makes; one small POST an account when the tour ends (`/api/me/tour`, keepalive), and again only when someone
  replays it from Settings. Its pictures are static files (`public/tour/`, 80 KB), loaded only while it plays.
- **2026-11-05, pushed to master (`1d4b20a0`, migrations 0204 and 0436).** The engine's A13, trivia and episode facts. **One more
  bot run per episode; nothing else new polls or is scheduled; no new service, no new table.** Bot research has a `facts`
  run 12 h 30 min after each episode ends, on seasons that follow our usual schedule (Survivor 51 keeps its own saved one),
  and it asks the bot (ChatGPT on the VM) only when the episode's stored research wasn't sure of a fact; the answer is
  filed into that stored research (a few hundred bytes). The trivia sheet's read also checks the player's trivia games (one
  small query). 0204 and 0436 widen two kind checks; no data moves.
- **2026-11-06, pushed to master (`e450fcd4`, migrations 0205 and 0206).** The engine's A14 parts 1-2, C1 and C2. **Two new
  small tables, empty until a game uses them; no new service, job or poll.** `stage_change_votes` (a seat's vote on a
  format change) and `bot_calls` (the bot's call on a beat-the-bot question), each read a game at a time; nothing can
  make such a game yet. C2 runs every game's scoring through one sequence in the same request, at the same cost as
  before (`playsAs` 0.29 µs a call, was 0.21).
- **2026-11-06, pushed to master (`f22c9753`, migration 0207).** The engine's C3, C4, C5 and C4b. **No new table, service, job
  or poll.** 0207 adds one small number to each league's stored settings (`perHolderFrom`), once. Scoring stays in the
  same request at the same cost.
- **2026-11-06, pushed to master (`abfa4a74`, no migration).** The engine's C6 and C7 part 1. **Nothing new is stored, runs or
  polls:** a week's card is worked out from the spec and the episode on each read, and stakes and tickets are answers
  like any other (`game_answers`).
- **2026-11-06, pushed to master (`9d74258d`, migration 0208).** The engine's C7 part 2. **One small new table
  (`card_choices`, a row a season-episode) and a new bot research run kind, `card`: one bot ask per season per episode,
  two days before it airs, only for seasons with a live game whose card the bot chooses** (none yet). It goes through the
  same bot (ChatGPT on the VM) as research's other runs; no paid key, no new service or schedule beyond the hourly job's.
- **2026-11-07, pushed to master (`e7f5dc0b`, migrations 0300 to 0306).** Track L's live sports, released with no screens yet.
  **Nothing polls or wakes on its own:** the daily listings job reads ESPN only for sports games someone has added (none
  in production yet), and the search, schedule, league and add routes call ESPN only when someone asks (each call cached).
  New tables `sports_events`, `sports_matchups`, `sports_slates` and `question_lines`, empty until a sports game is made.
  The sizes and calls are in the entries above (Matchups, finals and lines; Finding a game by team; A league's slate).
- **2026-11-07, pushed to master (`fbc7dc0a`, migrations 0209 to 0213).** The engine's A14 parts 2b to 7b. **Four small new
  tables, empty until such a game is made** (`secret_role_deals`, `twist_choices`, `host_cards`, and `outside_numbers`,
  unused while TVmaze ratings are off), and a bot research run kind, `call`: one ask a game a lock, six hours before the
  episode, only for games with a beat-the-bot question (none can be made yet). Same bot as research's other runs; no paid
  key, no new service or schedule.
- **2026-11-07, pushed to master (`f4ace1d8`, migration 0214).** The engine's G1 and G4. **Nothing runs until a screen asks:**
  a typed request is one bot ask with search off (about 12,000 tokens of manual and page), at most 10 a person a day,
  each a row in `game_word_asks`; a season's added moment adds one short ask inside research's full run after each
  episode (capped at 150 s, only for seasons with an added moment: none yet). Same bot as research; no paid key. The
  bot's priority queue for these asks isn't on the VM yet (with U1): until then such an ask waits its turn there.
- **2026-11-07, the ask-AI bot (no app change).** The PC's ChatGPT signed the bot out ("Sign in to continue": ChatGPT no
  longer answers signed out). Both bots now run a server.py that clicks the sign-in page's remembered account ("Continue
  as …", never typing anything), closes ChatGPT's promo pop-ups, and re-asks a question that fails at the door through
  Codex (the Codex CLI on the user's ChatGPT Plus plan; its sign-in refreshes itself). **On the Oracle VM:** Node 18 and
  npm (Ubuntu's) and `@openai/codex@0.166.0` installed, Codex signed in as the bot's user by device code (the account's
  device code authorization switched on at chatgpt.com/#settings/Security), and the self-test **hourly** (was daily):
  one small ChatGPT question an hour, failing to healthchecks.io when ChatGPT had to fall back. Still free (the VM's 1 GB
  has room: Codex is a CLI, no browser). The PC and the VM share the account's ChatGPT and Codex limits. **On the PC:**
  the bot runs as the Windows task `llm-browser-api` (hidden, at logon, restarted on crash). The details are in the bot's
  own READMEs (`llm-browser-api/README.md`, `deploy/README.md`).
- **2026-11-09, made-for games (G5, migration 0437):** one bot ask a season, only when an admin taps Make them / Make more
  on the desk (no schedule, nothing per couch or per person); 2 to 3 minutes on the free bot (run kind `made`), the request
  held open up to 280 s (`maxDuration` 300, as the desk's other runs). Storage: one `season_game_ideas` row a season (the
  kept games' specs plus the last ask's raw answer, roughly 50 to 150 KB). The wizard reads it with one indexed query.
- **2026-11-07 afternoon, the bot answers up to 3 Codex questions at once** (`CODEX_PARALLEL`, on the PC and the VM; the
  sports lane's step 1 of the bot's throughput). On the VM three one-word asks took 10.6 s together (one alone about
  10 s), MemAvailable 701 MB before and 570 MB at the lowest, so the free 1 GB VM holds it. ChatGPT stays one at a
  time (one browser). Codex's limit reached drops it back to one and queues the rest. The research clock still starts
  one run a call, so it helps when asks come together. Next, with the app's part merged: the trivia and bingo banks
  sent to Codex (the user's yes, 2026-11-07), through the desk's `bot_ai_runs` setting.
- **2026-11-07, the bot's throughput, step 1 (the bot on the PC and the VM; the app merged and live 2026-11-07, `7ec197d8`;
  no migration).** The bot answers up to `CODEX_PARALLEL` Codex questions at once (default 3, in `.env`; 1 is one
  at a time): a CLI, no browser, so each is one more `codex` process; ChatGPT, Gemini and Claude stay one at a time. It's
  speed, not more allowance: the PC, the VM and the playtests share the plan's Codex limits, and once Codex says a limit is
  reached it goes back to one at a time, the rest queued, until an answer comes again. `/health` says `running` and
  `parallel` (`slots`, `taking`, `held`). On the PC, three one-word asks took 5.6 s at once and 15.1 s one after another.
  Memory on the VM, measured: MemAvailable 701 MB before three at once, 570 MB at the lowest. Before that it read: watch `free -m` with three running, and set `CODEX_PARALLEL=2` if it's tight. **The
  app:** each bot run kind (quick, full, schedule, tiebreak, rulebook, trivia, bingo, facts, card, call) can ask an AI of
  its own (`app_settings` 'bot_ai_runs', `{ kind: "codex" }`, set with the desk's `PUT /api/desk/settings` `botAiRuns`,
  logged with Undo; no screen yet); one small row read with each ask, beside 'bot_ai'. **None is switched:** every run
  asks ChatGPT, as before, until the user says otherwise.
- **2026-11-07, 3:54 PM ET: the trivia and bingo banks ask Codex** (the user's yes; the desk's `bot_ai_runs` = `{ trivia:
  codex, bingo: codex }`, set through `PUT /api/desk/settings`, in Settings history with Undo). Every other run kind
  (the quick and full research that settle results first) still asks ChatGPT. Codex's limits are the plan's, shared by
  the PC, the VM and the playtests; the bot queues rather than spends past them.
- **2026-11-08, planned: after the ChatGPT Plus trial** (the user keeps a free ChatGPT account and won't pay for Plus;
  nothing changed yet). OpenAI's pages today: Free has unlimited text chats with web search, on its free model (Luna;
  Plus's menu offers only GPT-6 and GPT-5.6 Sol, so the bot's GPT-6 pick may not match on Free), and other sites put
  its context at 27K tokens (our research and game prompts are 8 to 12K); Codex on Free is GPT-6 Luna in the desktop
  app only (the CLI comes with Plus), so the bot's `codex` provider stops on the PC and the VM. Before the trial ends:
  the trivia and bingo banks back to ChatGPT (the desk's `bot_ai_runs`), and the bot's door fallback to Codex off
  (`CHATGPT_FALLBACK`) or onto Claude; the season tapes can't record on Codex. Claude (the user's Claude plan, through
  the Claude Code CLI) is unaffected, and was 3 to 6 times faster than ChatGPT's browser on one game from words and a
  button's change (docs/PLAN-start-a-game-gpt.md, U0 "Speedy asks"); it shares the plan's weekly limit with the
  lanes, and on the VM it would need Claude Code installed and signed in. The Gemini CLI's personal sign-in ended in
  June 2026; a free Gemini API key (Flash, about 250 a day by others' counts; Google may use free-tier inputs to
  improve its products) is the free API option. None is set up.
