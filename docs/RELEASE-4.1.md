# Release 4.1: Channels behind its switch, and what joined it

**Not decided yet.** The hub's own part is proven (below) on branch `release-4.1`, folder `C:\Users\conor\rfl-r4`, 2026-12-22. What gathers on `adds-4.1` (catching up, Reddit's
threads, watched results, quarter odds, the hub's quicker first visit) isn't in it yet, and the last pass waits for it. It goes over release 4 and its link fix (production
4e5ba8128; GitHub master dead2ea7c).

## What changes for people

- **Nothing on Home,** for anybody. Settings, Appearance has one new row, "The new Home", off. On, Home is Channels ([PLAN-hub.md](PLAN-hub.md)): one show fills the
  phone and a row of posters changes it. Off again, today's Home, whole.
- **A score asked for comes when its game starts.** A day's scores were kept an hour whatever started in it (`sports/cache.ts keepDay`); now to the next start.
- **"Riley is watching the Bruins"** where it said "a game" (`watching-now.ts`).

## The migration

| # | What | Safe twice | The code before it |
|---|---|---|---|
| 0497 | `show_follows.seen_at` and `user_settings.hub`, nullable columns; a trigger that stamps `seen_at` when a mark moves on; the cards' own trigger on that table leaves `seen_at` out | yes | never reads or writes them |

Run on today's whole copy of production at 0495, as the release will, then again, then the file once more by hand. Every table's rows were compared before and after: nothing
else changed. **Rolled back** (`rollback.sh` to release 4): nothing to undo; release 4's build ran on the migrated copy beside this one.

## Checks: the switch off

| Check | Result |
|---|---|
| tsc · eslint with the style baseline · production build | clean (the 2 errors eslint has are in files this release doesn't touch) |
| Unit set, on a migrated database | 3,880 tests: 3,877 pass, 0 fail, 3 skipped |
| **The same answers as release 4** (`copy-paths.js`, `cpu-cost.js same --all`), today's whole copy | 2,247 reads as the couch's three people at their marks, and 2,247 with everyone two episodes back. What differs: seven new fields on Home's two reads that today's Home never looks at, and ids made fresh each read. No value that was there changed |
| **The same picture** (`home-copy.js same`, new) | each of the three, the whole page at 844 and at 667: the same words, the same picture (up to 193 dots of three million, on a scaled picture's edge) |
| `check-seen-at.js` · `check-hidden-again.js` | pass |

## Checks: the switch on

| Check | Result |
|---|---|
| `check-hub-channels.js` | 72 of 72, on the production build |
| `check-couch-talk.js` | 44 of 44: nothing past someone's mark on any route |
| `check-hub-sport.js` | all but two at first, both the league line's six scores, read 0.8 s after the tap on a PC at 100%; they pass run again |
| `check-tonight-homes.js` · `check-tune-in.js` | pass |
| **The copy, as each of the three** (`home-copy.js look` and `walk`, new) | on in Settings as they would; every channel at 844 and 667; into each show and back to the same channel; I've seen it on one only watched (and Undo) and on one played (its reveal, which asks); who's where; Ask; On the couch; off again, today's Home word for word. No error, nothing cut, no picture missing |
| Someone who watches a show privately | on nobody else's row (one of the couch's own, on the copy) |
| Tonight's real games (Warriors, Bruins, Golden Knights) | held everywhere on Home, and in every answer the phone got, till it's asked for |
| Opening cold | nothing on the page moves, for any of the three (today's Home moves once) |
| The row under a thumb, the processor slowed 4 times | half the frames within 20 ms, 19 in 20 within 60 to 85; a channel change's longest task 80 to 100 ms on a PC at 60 to 80% (52 to 68 measured when it was quieter) |

**Fixed here:** Where everyone is drew the people of two episodes side by side on one spot when they were near a season's end: on the couch's own Survivor 51, Episode 12's face
over Episode 13's, "12" printed over "13". Now they stand side by side (`channels.ts stepAside`).

**Noticed and left:**
- A phone's very first visit takes 2.5 to 3.4 s for someone who follows a team, against 1.1 to 1.7 s for today's Home (this PC, busy). Every visit after comes from the phone in half a second.
- Show scores on a league's line fills one game at a time (six in 1.2 s): each is saved before the next shows. The same `showScores` is behind a week's Show today.
- Show the score on a game past its hour that hasn't tipped off says "Score shown" with none to show; it comes when the game starts.
- Two seasons of one show in the row are both "The Traitors": only the posters tell them apart.

**Not covered:** a real phone.
