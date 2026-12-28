# The party's rooms

Branch `rooms` (folder `C:\Users\conor\rfl-calls`), built 2026-12-23. **No migration, no key, nothing in the app's database or its API.** How it works and why:
[PLAN-guests.md](PLAN-guests.md), "2a to 2c as built". The release is the main session's.

## What's new

1. **gameyourshow.com/play opens on a code:** four letters, your name, Play. Playing against the bots is under it.
2. **gameyourshow.com/KQRM** is the same page with the letters in.
3. **Start a room:** a football game that's on or within the hour, or last Sunday's played back in 20 minutes with no TV.
4. **The lobby:** everybody's face, a chat, standing on each other, and trivia about tonight's players. Whoever does best wears a paper crown.
   At half-time there's a round for the crown again, on the game's own card, for no points ([halftime-trivia.md](design-round/halftime-trivia.md)): the room and the page each need the other's new version for it, and without it
   half-time is as it was.
5. **The same questions to everybody at once,** 200 points each, one table, who won. Each shuts as soon as everyone who's playing is in. The talk goes on under who won.
6. **Who's here,** in words. The host removes somebody in two taps, with ten seconds of Undo; anyone else can ask the room.
7. **The host's two settings:** who can come in, and whether new people can type.
8. **A television that's behind:** say you're on an app and nothing on that phone gets ahead of it, whoever typed it. It asks once whether it's waiting long enough.
9. **No signal:** what you tapped in time counts for five minutes after, and says so.
10. **Full at 100** (`HOLDS` in `rooms/wrangler.jsonc`; 25 where it isn't said). Whoever comes after plays the same game on their own. Past 25 people the talk is held to two
   lines each in four minutes, the same thing said again is one line, and "Typing the most" is on top of Who's here.
11. **The numbers, for whoever wants them,** a tap under your points: what's riding, every chance and prize, how your answers have gone by stake and by kind, and what anybody's said.

## What goes where

| | What | How |
|---|---|---|
| **Cloudflare** | The rooms: `rooms/`, one Worker at room.gameyourshow.com and one small store a room. Free plan, which stops rather than charges | `npx wrangler deploy` |
| **Our server** | The page, in a release beside today's, and Caddy's file. Nobody in a room reaches the app | `release.sh`, then `caddy.sh --go` |
| **The switch** | One file, `/opt/gys/rooms-on`. Not there: /play is as it is today, and four letters are the app's 404 | `ssh`, below |

## To put it up

From this folder. Steps 1 to 4 change nothing anybody can see.

1. **The sign-in, once,** with the user at the PC: `cd rooms && npm install && npx wrangler login`. It opens Cloudflare in the browser and asks to let Wrangler in.
2. **The rooms:** `cd rooms && npx wrangler deploy`. It makes room.gameyourshow.com and its certificate by itself (the domain's DNS is Cloudflare's already). Check:
   `curl -s -H "Origin: https://www.gameyourshow.com" https://room.gameyourshow.com/` says `{"open":true}`. A new name can take a few minutes.
   *If it refuses the rate limit on the free plan,* take the `ratelimits` line out of `wrangler.jsonc` and deploy again: the rooms' own limits stay.
3. **The release:** `bash scripts/server/release.sh`.
4. **Caddy:** `bash scripts/server/caddy.sh` to see it, `--go` to put it there. It also gives /play a stricter rule about what the page may reach, rooms or none.
5. **Open:** `. scripts/server/target.sh; gys_ssh 'sudo touch /opt/gys/rooms-on'`
6. **Look:** /play on two phones, one of them on mobile data. Start a room on one, type its letters on the other, play a question.

## Public lobbies (up since December 26, 2026, 7:41 AM ET, and on since 7:46)

- **The rooms first, then the page.** The page asks the rooms whether there are any, and with the old rooms, or with `LOBBIES` "no", it's the door it was. `npx wrangler deploy` makes one more
  object (`HALL`) by itself (`migrations`, `v2`). *A migration can't be rolled back past:* `wrangler rollback` won't go to before it, so going back is this code with `LOBBIES` "no".
- **One key, in two places** (both have it), so the desk can reach them: `openssl rand -hex 24`, then the same thing as `npx wrangler secret put DESK_KEY` in `rooms/` and as `LOBBIES_KEY` in the site's settings
  (docs/DEPLOY.md). Without it the desk's page says so, and nothing else is any different.
- **OpenAI's key, in two places too** (`OPENAI_KEY`: `npx wrangler secret put OPENAI_KEY` in `rooms/`, and the site's settings), for what a line means (`rooms/src/meaning.ts`). An account with no card on it can't be charged.
  `.session-loop/openai-key.ps1` takes it from the clipboard, tries it, puts it in both and measures it. Take it out of either and that one goes by the filter alone.
- **Reddit a play** starts with the site, once it has `LOBBIES_KEY` and somebody's in a lobby. `LOBBY_REDDIT=off` stops it.
- **On and off:** the desk's Find › Public lobbies. Off closes every one that's open, at once, and /play is the door it was. Once it's been touched it wins over `LOBBIES` in
  `rooms/wrangler.jsonc`, which is only what a new one starts as.
- **Watching over it:** the same page. The ones open now with Shut; reports, with the line and the two before it, and Silence; who's silenced and why, with Undo. It asks Cloudflare three times a minute while it's open, and never otherwise.
- **Rooms that are open as it's deployed** are read as they were written, and written the new way from then on.

## What a link shows (branch `lobby-codes`, December 27, 2026)

No migration, no key. Three things go up. **Any one of them works with the others missing,** so nothing breaks in between; in this order each has something to talk to:

1. **The Worker** (`cd rooms && npx wrangler deploy`): `/link/Bills-Patriots.png`, a game's picture, and `/tags/KQRM`, which game some letters are, told only to `SITE_IP` (`rooms/wrangler.jsonc`: our server's own
   address, 141.148.59.22. Check it's what the server asks from: `gys_ssh 'curl -s https://room.gameyourshow.com/cdn-cgi/trace'`, its `ip=` line; an IPv6 one there goes in as well, by comma). It's 1.9 MB bigger; the
   free plan takes 3. *By itself:* nobody asks, and nothing's any different.
2. **The page,** in a release. *Without the Caddyfile:* /play has its new picture, and a room's letters have it too, with "Watch the game with me" (they've had no picture and no words till now). *Without the Worker:* the same.
3. **The Caddyfile** (`bash scripts/server/caddy.sh`, then `--go`): asks the Worker which game it is as it hands out a room's page, and puts it in. *With an older page:* nothing to put it in, and it's as it was. *With the
   Worker old, away or slow:* the page's own words, after a second and a half at most, and only a chat waits.

**What's new in the Caddyfile:** in `handle @rooms`, `request_header X-Gys-For {remote_host}`, `@chat` and `templates @chat`; then `@tags` and its `handle`; then `handle_errors`. Its own check, in Caddy itself with a stand-in
for the rooms: `node scripts/dev-test/check-link-words.js`.

**A hundred people opening one link in the same minute:** a tap has the file from the disk, as it does today, and asks nobody anything; the app's never reached. Only a chat that's reading the link has the
page put together, with one ask of the Worker, which answers for all of them. In Caddy on a quarter of one of this PC's processors, a hundred at the same instant: /play
1.9 to 2.2 seconds for all of them, a room's letters tapped 2.0 to 2.3, a hundred chats reading them 2.7 to 2.8. So a tap is what a tap on /play already is, and spread over a minute none of it's a queue. The pictures are
Cloudflare's to hand out, and never come to our server.

**After:** `curl -s https://www.gameyourshow.com/KQRM | grep og:title` with a lobby's real letters says its game. A chat that's shown a link before keeps what it had.
**Back:** the Caddyfile by `/etc/caddy/Caddyfile.before`, the page by `rollback.sh`; the Worker can stay.

## A night kept (branch `kept-nights`)

**Migration 0521** (it only adds: one table, `kept_nights`), **and a Caddyfile that has to go up by hand:** a release doesn't touch it.

1. **The release:** `bash scripts/server/release.sh`, as ever.
2. **Caddy, after it:** `bash scripts/server/caddy.sh` shows one change, `https://www.gameyourshow.com/api/party/` at the end of `connect-src`; `bash scripts/server/caddy.sh --go` puts it there with a reload.
3. **It took,** if this prints the folder: `curl -s -D - -o /dev/null https://www.gameyourshow.com/play | grep -i content-security | grep -o "https://www.gameyourshow.com/api/party/"`. Nothing printed is the old file still.
4. **Look,** signed in: /play has your name in it. A game with a friend to its end says "Kept in Your parties".

**In either order nothing breaks.** The new file with the old page: the old page asks for nothing there. The new page with the old file: a night somebody signed in has played waits on their phone, and the app sends it as it's next opened; "I have an account" works, by way of the app; the couch line isn't there; and **Keep this night
says there's no signal,** which is the one thing wrong with that order, so step 2 follows step 1 closely.

**Back:** a release rolled back leaves the table and the rule where they are, and neither does anything. Nights waiting on phones go with the next release that knows them.

## Reddit in a private room (after December 26, 2026)

**Put the rooms up first** (`cd rooms && npx wrangler deploy`), then the release. Nothing new to set: it goes by the key they both have.

- **The new rooms with the site as it was:** nothing's different. A page from before asks for none, and the site's server isn't told of any.
- **The new page with the rooms as they were:** a private room has no Reddit button, as before. The room says whether it can have any.
- **Rooms that are open as it's done** go on, and have it from when their phones have the new page: a room drops everybody for a second as it's put up, and each says what it wants as it's back.
- **To take it down:** `LOBBY_REDDIT=off` on the site stops all of it, public rooms' too. The rooms from before can be put back under it.
- Checked by `node scripts/dev-test/rooms-across.js --was=<the last release's rooms/src>`, both ways.

## When the faces go up (branch `faces`)

People at a party are the faces they've made, not animals, and the room checks what a phone sends against the lists. **Put the rooms up first** (`cd rooms && npx wrangler deploy`), then the release: a room from before throws a new
page's face away and calls everybody Quick Owl, where the new room takes both.
- **A party that's on while the rooms go up** keeps going: everybody in it is dealt a face, the same one on every new page, and a page from before goes on drawing the animals it knew.
- **A page from before, in a new room,** sends its animal: it's dealt a face the new pages see, keeps "Quick Owl" for a name, and draws everybody else as one of eight animals (`room.ts` ANIMALS).
- **Taken back:** the rooms can stay as they are; a page from before finds an animal kept beside the face on the phone (`src/play/keep.ts` writeMe).

## Keeping how nights were played (branch `nights-kept`)

Built switched off ([PLAN-guests.md](PLAN-guests.md), "A record of a night"). **Migration 0548**, in the release. The rooms and the release go up in either order: an old room takes no notice of what a new page says.

- **To turn it on:** the release first, and a day for pages left open to go, since a page from before it can't say that somebody's to be left out. Then `"KEEP_NIGHTS": "yes"` in `rooms/wrangler.jsonc` and `npx wrangler deploy`. The privacy page has to have been changed by then.
- **To turn it off:** "no", and deploy. What's kept stays, and can still be read; nothing's added.

## To turn it off

- **All of it, in a second:** `. scripts/server/target.sh; gys_ssh 'sudo rm /opt/gys/rooms-on'`. Whoever's in a room stays in it till they reload; nobody new gets in.
- **New rooms only:** in `rooms/wrangler.jsonc`, `"OPEN": "no"`, then `npx wrangler deploy`. The door says rooms are full for today.
- **For good:** `npx wrangler delete` in `rooms/`. A release rolled back takes the page with it, whatever the switch says.

## When something's away

| | What people see |
|---|---|
| **The switch goes on under somebody playing alone** | Nothing. Their page is on their phone already and goes on as it was. The next time they open /play the code's first, and their game's still there to carry on with |
| **Our release restarts the site mid-game** | Nothing. The page is on the phone, the room's at Cloudflare and the plays are ESPN's. A reload in those few seconds is held by Caddy, and comes back to the same seat |
| **A new version of the page goes out mid-game** | Nothing. A page from before it that goes into its first room afterwards opens itself again, once, since the old files are gone |
| **The Worker's put up again mid-game** | The connection drops for a second or two and comes back by itself; answers tapped meanwhile count |
| **Cloudflare is away, or the day's allowance is gone** | The door says "Rooms are full for today", with the bots under it. A room that was open says No signal, and the plays go on |
| **ESPN is away** | The lobby and the talk stay, without trivia. A game that's started waits, says why, and carries on when it's back |

## Trying it

**At home, today, with nothing put up:** `node scripts/dev-test/try-rooms.js`, from this folder (`cd rooms && npm install` once before it).

- **It prints** one address, like `192.168.1.20:3037/play`, to type into each phone on the same Wi-Fi. The games are ESPN's own, live.
- **Windows may ask once** whether to let *Node.js* through its firewall. Private networks: yes. Said no by mistake, the phones can't reach it: Windows Security ›
  Firewall & network protection › Allow an app, and tick Node.js under Private.
- **Ctrl+C** stops all of it. Nothing's left running or kept.
- *Not as it'll be live:* Send it copies nothing there, a screen may go to sleep, and everyone counts as the host's own Wi-Fi.

**Anywhere:** the six steps above. Nothing links to /play today, so opening the switch for an evening is as near to private as it gets without being locked.

## Checked

| Check | |
|---|---|
| `tests/rooms.test.js`, `tests/rooms-night.test.js` | The attacks in the plan's table that a friends' room has, each tried against the room itself; whole nights with three phones, played back and live, every table the same |
| `check-rooms.js` | Over the network: other sites turned away, guessing, three rooms a day, a room that's slept, one that's knocked over and comes back with everybody in their seats |
| `check-rooms-page.js` | In the browser, on the built page: every way out of it to our own routes, the door, names, the host's powers, the talk, trivia, no signal, a reload, a second tab, a live game forty seconds behind read twice a second, 320 to 412 wide |
| `check-half-time.js` | In the browser: a room started a minute before half-time, two real pages (one forty seconds behind) with up to a hundred in, followed to the second half's kick-off |
| `check-play-release.sh` | Caddy, the switch both ways, the letters in either case, a rollback |
| `watch-night.js` | It checks nothing: a whole real game with fifteen people in it, seven of them real browsers, for somebody to judge (`night-cast.js`, `night-numbers.js`) |
| `room-load.js` | 25 phones through a night over WebSockets; the room's own work, for 25 and 100 |
| `check-play-alone.js` | Playing alone, as before |

**Last run, 2026-12-23, evening, on this branch with release 5 in it:** tsc and eslint clean on what changed. `check-rooms-page.js` 161 of 161, `check-rooms.js` 51 of 51, `check-play-alone.js`
232 of 232, `check-play-release.sh` all right; after the last page's one late fix, the parts it touches again. The whole unit set, 4,439: 4,431 pass, 7 skipped, and one fails on this folder's own
database, a migration behind (`cards.test.js`, "column s.cut does not exist"); nothing here touches it. `watch-night.js` three times over one game, 42 minutes each, and what people made of it:
https://claude.ai/artifact/Ep5LbCfUrTdXpkkQaSCjF3. The Wi-Fi command was tried from this PC over its network address at midday, not since. **Not yet from a phone.**

`golden.js`, `blind.js` and the rehearsal weren't run: nothing here touches the app's engine, a rulebook or a result.

**December 24, 2026, on a real game** (Texans at Eagles; the user: "Run a whole bunch of tests, including for the party mode"). Five friends in one room from half an hour before kickoff to the
last page, each a browser of its own, one with a television 50 seconds behind, one at large text, one on a small phone; and from the third quarter a hundred in one room, six of them
spammers (`scripts/dev-test/live-party.js`, `full-room.js`).
- Asked within a second or two of each other, and 50 seconds on where the television is; every bank and place the same on all five; no page errors; every signal lost came back to its seat.
- The hundred: a question on every phone in 70 ms, about 725 KB to each phone in an hour, 52 signals lost and none for good. The host stopped one typing, removed one and took it back, and
  the room voted one out (25 needed).
- **It found, and this has:** two phones naming two winners at the end, because five of them had left one question out (`together.ts` `backed`: one that enough of the rest have answered is
  asked, or counted, here too); a question whose words were whoever passed it on's to write (`questions.ts` `named`); a late television never asked again after two let go by; a crowd's
  talk that nobody could read; a tie told as one winner.

**On Cloudflare itself,** the same evening, on a copy put up for it and taken down: 100 in within 4.2 s, a question on every phone in 80 ms in the middle and 200 at most, every answer kept, and
1,067 messages in for the night (the free plan has 100,000 a day). The room's own work a message at 25, 50 and 100 people: 0.16, 0.25 and 0.41 ms, 24 at the most. The rate limit is on the
free plan. **It's up for real at room.gameyourshow.com since 10:38 PM**, and again on December 25 at 3:15 AM from `e90416137` with release 5.20; Caddy's file and the switch on at 3:16 AM.

**With `along-three` (2026-12-27): a new Caddyfile, and the rooms as they are.** The page's rule on pictures has KLIPY's address in it (`https://static.klipy.com`), for a GIF in a private room: without the new file one's
an empty box there, and nothing else is different. No migration, no `wrangler deploy`.

## Not checked

- **A real iPhone or Android,** and a real television. Only Chromium.
- **What a request looks like once the day's allowance is gone** (anything but a yes is "full for today").
- **More than one room of a hundred at a time.**

## Known, and left

- **Cloudflare's own check for a person before a room opens** (the plan's table, "Use up the day") isn't in: it needs a script of theirs on the page. What there is: three
  rooms a day from a connection, a cap on what each phone sends, and their count of requests in ten seconds.
- **"Not signed in" beside a host's name** waits for sign-in: till then nobody is.
- **The three reactions** from the drawings aren't in; nor are drafts, squares, three picks, rooting, shows, public rooms or other sports.
- **A play ESPN puts right later** changes on a phone that's behind as it does on the rest: a touchdown taken back could show a few seconds early.
- **"Same again?"** isn't there: after a game the letters are done, and the host starts another room.
