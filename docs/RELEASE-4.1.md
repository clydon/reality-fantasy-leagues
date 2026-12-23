# Release 4.1: the new hub behind its switch, catching up as one story, and Reddit's threads

**Go.** Build `release-4.1` at the commit that adds this page (folder `C:\Users\conor\rfl-r4`). What was proven is the app at `43f750d68`; everything after it is
docs and checks, nothing under `src/`, `db/`, `public/` or `scripts/server/`. It goes over release 4 and its link fix (production 4e5ba8128; GitHub master
dead2ea7c). Proven 2026-12-22 and 23. The release is the main session's ([DEPLOY.md](DEPLOY.md)).

## What changes for people

- **Catching up is one story.** Several recaps go on at a tap, back at the left, and Skip all leaves the lot; every slide says its episode. Nothing at the end asks "I've
  seen Ep 8 too". Tonight says "4 to watch", "Watch Episode 8", "I've seen it" and "I've seen up to…", and every seen box on the strip has something of its night.
- **Loading the page again under a reveal reveals nothing more.** It used to reveal the next episode, then the next.
- **Football's mid-game questions have honest odds** for the part of the game they're asked over. In time for Thursday, December 24, 8:15 PM ET.
- **Our bot looks up every aired episode of a show somebody watches or plays,** and tries again when one isn't found.
- **Reddit's game threads** are found by what each team's subreddit really titles theirs, and read whole for somebody watching later.
- **Three spoilers gone:** going behind on a game you'd watched live hides its score everywhere; the bell keeps a final from somebody still behind; Welcome back doesn't
  move your place on while it asks.
- **The new Home is there, off for everybody:** Settings, Appearance, "The new Home" ([PLAN-hub.md](PLAN-hub.md)). Off again, today's Home, whole.
- **gameyourshow.com/play,** nothing links to it. The release carries its files; it goes live only with `caddy.sh` ([RELEASE-PLAY.md](RELEASE-PLAY.md)).

## The migration

| # | What | Safe twice | The code before it |
|---|---|---|---|
| 0497 | `show_follows.seen_at` and `user_settings.hub`, nullable columns; a trigger that stamps `seen_at` when a mark moves on; the cards' own trigger on that table leaves `seen_at` out | yes | never reads or writes them |

Run on today's whole copy of production at 0495, as the release will, then again, then the file once more by hand. Every table's rows were compared before and after: nothing
else changed. **Rolled back** (`rollback.sh` to release 4): nothing to undo. Release 4's build ran on the migrated copy beside this one, and opens what phones kept under this.

## Checks

On the final build unless a row says otherwise: the reveals and recaps on real seasons, nothing past a mark, `check-tonight-homes`, `check-tune-in`, `check-new-reveal` (run again on the built
release), `check-reveal-linked`, `check-reveal-wait`, `check-strip-settle`, `check-own-pace` and the bot's clock ran on the builds just before it. What came after them: the three spoilers, the Undo plate,
"Got a Shield" and a space before "Loading…".

| Check | Result |
|---|---|
| tsc · eslint with the style baseline · production build | clean (one warning, in call-odds.ts) |
| Unit set, on a migrated database | 3,947 tests: 3,945 pass, 0 fail, 2 skipped |
| **The switch off: the same answers as release 4** (`cpu-cost.js same --all`), today's whole copy | 2,247 reads as the couch's three people on the final build, and 2,247 with everyone two episodes back on the hub's own. What differs: new fields on Home's two reads and on Fill in what happened's, which today's Home never looks at, and ids made fresh each read. No value that was there changed |
| **The switch off: the same picture** (`home-copy.js same`, new) | Home whole on the final build, for each of the three, at 844 and 667: the same words and picture. (On a fresh copy, whichever build is opened first still has Andrew's Watch along on Thursday's game: that first visit catches his football mark up. Tried both ways round) |
| **The switch on** | `check-hub-channels.js` 72 of 72, `check-couch-talk.js` 44 of 44, `check-hub-sport.js` whole (its scores part run again: it looked for the stand-in ESPN at another port), `check-tonight-homes.js`, `check-tune-in.js` |
| **The copy, as each of the three** (`home-copy.js look` and `walk`, new) | on in Settings as they would; every channel at both heights; into each show and back to the same channel; I've seen it on one only watched (and Undo) and on one played (its reveal, which asks); who's where; Ask; On the couch; off again, today's Home word for word. No error, nothing cut, no picture missing. Somebody's private show is on nobody else's row |
| Tonight's real games (Warriors, Bruins, Golden Knights) | held everywhere on Home, and in every answer the phone got, till asked for |
| A phone that's never been here, on the real couch | Channels in 0.6 to 0.8 s for each of the three, as today's Home. Nothing on the page moves (today's moves once) |
| The row under a thumb, the processor slowed 4 times | half the frames within 20 ms, 19 in 20 within 60 to 85; a channel change's longest task 80 to 120 ms on a busy PC (52 to 68 on a quiet one) |
| **The reveal and recaps on real seasons** (`reveal-copy.js`, new), 844 and 667, some at 412 | Below Deck 13 as a watcher (one, three and ten in a row), Survivor 51 as a player (one, three, the finale) and as a watcher from nothing to the end, The Traitors 3 and The Challenge 42 at their own pace, The Traitors 5 and The Challenge 42 as a watcher, four football weeks: every slide's words read, about 45 looked at. Each says its episode; no later episode is named |
| **Nothing past anybody's mark** (`marks-copy.js --page`, new) | Below Deck 13, Survivor 51, The Traitors 3 and The Challenge 42 at every mark: the records, the stats, and Tonight's boxes and cards say the same with everything after the mark taken out |
| A player's moves between two episodes, Undo, reload, slow, tiles (`check-step-through.js`) | 86 of 86 |
| `check-new-reveal` · `check-reveal-first-link` · `check-reveal-linked` · `check-reveal-wait` · `check-strip-settle` · `check-own-pace` | pass |
| **Behind on a live game** (`check-gone-behind.js`, `check-bell-waits.js`) | live, then back in the 1st quarter, then live again: nothing past his clock on any screen or his other phone. Walked off mid-game: nothing told, his place stays. Somebody live hears how it went at once |
| **The bot's clock, two days ahead on the copy** (`bot-clock-through.js`) | ten look-ups in the first 40 minutes, then nothing due; never a time that's gone; each moved its own episode and no other |
| **Reddit through the app,** three of this week's real games (Mavericks at Warriors, Golden Knights at Ducks, Patriots at Chiefs) | both teams' threads found for each, and ten minutes from the middle of each game brings 75, 10 and 148 comments, none from outside those minutes |
| Phones: what release 4 kept, opened by this, and the other way (`check-kept-version.js`) · `check-kept-pages.js` · `check-hidden-again.js` · `check-seen-at.js` | pass |
| **Every page** (`crawl-copy.js`), nine people | 941 pages at 844 (`--deep`) and 111 at 667: nothing to look at |
| **The built release, run as the live server runs it** (`try-release.sh`) | `check-episode-ask.js` whole (brought along to today's Episodes page), a reveal (60 of 60), the new hub, `/welcome`. /play's files are in the release, and the app itself answers 404 for it |
| Signing in and out on both builds (`check-auth.js`) | the same, all 20 steps |

**Fixed here:** Where everyone is drew the people of two episodes near a season's end on one spot (Survivor 51: "12" printed over "13"). "You're through Episode 7 · Undo" took
the tap across the middle of a short phone's first slide: now a tap on it goes on, and only Undo takes its own. A box said "Abby, Got one": now "Got a Shield".

**Fail, and aren't this release's** (each fails the same on release 4): `check-reveal-asks.js` after a refused write; `check-watch-return.js` opening Back to Episode 3;
`check-sports-own-pace.js`, where a week's lineup is locked once played though the check says it stays yours until you watch it. `check-new-tour.js` fails three, all because the copy
has a real Saturday Night Live beside its made-up one.

**Not covered:** a real phone; a sport's finale; an own-pace game's finale; /play
itself (its own page has its checks). No long checks: nothing here scores a game.

## After the release

1. **The first 40 minutes:** the bot asks for about ten older episodes (The Traitors 5's last two, The Traitors 3's 9 and 10, Below Deck 13's 6 to 11). The Traitors 3's two will move
   totals in some games once they're watched, as their results always would have.
2. **The first look** makes every card again once, as after any release.
3. **Thursday, 8:15 PM ET:** the calls' odds, and r/Texans' and r/eagles' threads in the watch along.
4. **The switch** is the user's: Settings, Appearance, "The new Home".

## What's left

[BACKLOG](BACKLOG.md) 681.
