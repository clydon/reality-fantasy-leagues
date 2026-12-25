# The party's rooms

Branch `rooms` (folder `C:\Users\conor\rfl-calls`), built 2026-12-23. **No migration, no key, nothing in the app's database or its API.** How it works and why:
[PLAN-guests.md](PLAN-guests.md), "2a to 2c as built". The release is the main session's.

## What's new

1. **gameyourshow.com/play opens on a code:** four letters, your name, Play. Playing against the bots is under it.
2. **gameyourshow.com/KQRM** is the same page with the letters in.
3. **Start a room:** a football game that's on or within the hour, or last Sunday's played back in 20 minutes with no TV.
4. **The lobby:** everybody's animal, a chat, standing on each other, and trivia about tonight's players. Whoever does best wears a paper crown.
   At half-time there's a round for the crown again, on the game's own card, for no points ([halftime-trivia.md](design-round/halftime-trivia.md)): the room and the page each need the other's new version for it, and without it
   half-time is as it was.
5. **The same questions to everybody at once,** 200 points each, one table, who won. Each shuts as soon as everyone who's playing is in. The talk goes on under who won.
6. **Who's here,** in words. The host removes somebody in two taps, with ten seconds of Undo; anyone else can ask the room.
7. **The host's two settings:** who can come in, and whether new people can type.
8. **A television that's behind:** say you're on an app and nothing on that phone gets ahead of it, whoever typed it. It asks once whether it's waiting long enough.
9. **No signal:** what you tapped in time counts for five minutes after, and says so.
10. **Full at 25.** Whoever comes after plays the same game on their own.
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

## Not checked

- **Cloudflare itself.** Everything ran on this PC's copy of it. Three things its pages don't say, each built for the worst reading: whether a room has 10 ms a message or
  30 s (ours takes well under one), whether twenty messages count as one on the free plan, and what a request looks like once the day's gone (anything but a yes is "full for today").
- **A real iPhone or Android,** and a real television. Only Chromium.
- **A game that's really on.** The live part was a recorded game, given out as ESPN would have.
- **Fifty or more in one place.** The limit is 25 people a room, and it holds.

## Known, and left

- **Cloudflare's own check for a person before a room opens** (the plan's table, "Use up the day") isn't in: it needs a script of theirs on the page. What there is: three
  rooms a day from a connection, a cap on what each phone sends, and their count of requests in ten seconds.
- **"Not signed in" beside a host's name** waits for sign-in: till then nobody is.
- **The three reactions** from the drawings aren't in; nor are drafts, squares, three picks, rooting, shows, public rooms or other sports.
- **A play ESPN puts right later** changes on a phone that's behind as it does on the rest: a touchdown taken back could show a few seconds early.
- **"Same again?"** isn't there: after a game the letters are done, and the host starts another room.
