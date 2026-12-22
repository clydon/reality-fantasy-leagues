# Release 2: Tonight as the show's night, a card a game, fourteen games to start

The cut is `release-2` (folder `C:\Users\conor\rfl-merge-sports`) over production (origin/master 087d7fb8): Tonight A 2.0
([PLAN-tonight-a2.md](PLAN-tonight-a2.md), story https://claude.ai/artifact/72znLbjKzJWZZJu8pwuVcG), the gallery pass and short games
(HANDOFF sessions 46 to 48), lanes 7 and 8's views, the Traitors' secret moments, then this check's own fixes (b8e4834e to the head).
The release itself is the main session's `bash scripts/server/release.sh` ([DEPLOY.md](DEPLOY.md)). The user, 2026-12-21, about midnight:
"It can go out whenever it's ready. Tonight even is fine." Never on a Wednesday (December 23).

## What changes for people

What plays differently comes first.

- **Someone knocked out of a head to head's playoffs has nothing left to do:** no lineup to set, no pickups, no reminders. Whoever they
  hold stays on their team. No game in production is in that state.
- **The Traitors' secrets hold until the person has left.** A murder done or stopped, an offer to recruit and a secret mission used to
  give a Traitor away on the stats, the results and a game's own sheets. A lineup's points stay as they are; a sheet says "Told once
  they've left +7" for the part it can't name, so the sums add up.
- **Your moves still count the same.** Every league in production's backup scores the same, person by person and episode by episode.
- **The bell says less, and never too early.** A knocked-out person is told once, not after every reveal. A game's night isn't told from
  the first results (who went home) when points are still to come: it's told once, with the final ones.
- **Trivia is on every show's Tonight,** with last week's answers and the season's scores.
- **Bingo is in the watch along** and out of Start a game, with a switch for playing it as a drinking game (Sips).
- **An auction draft can't be started.** There's nowhere in the app to place a bid yet, so one left everyone with a random team. It comes
  back with the room to bid in. Nobody has one.

Everything else is new screens and words:
- **Tonight is about the show:** what's next and when, the season as a strip of episodes with who left each one, where the couch is, last
  time's recap, the couch's talk, trivia, who's left and who's gone, and the season's stats.
- **The Games tab is one card a game,** with your place, what's due and how the last episode went.
- **Start a game is fourteen tiles** in place of 56, the rest as ways to play inside them, and it asks how long first: one episode, the
  next three, or the season. Late in a season, Tonight offers a game for the final stretch.
- **The reveal says who won,** on a slide a game, for a game of one to three episodes too.
- **Home's plate shows your games under the show,** and the season's end says how each was won.
- **The swap row says what you can do:** "You can still swap a player in 4 games", and until when.
- **People go by the name the show uses,** where the desk says so ("Kilby", not "Danny").

Not in it: the new Episodes tab, every stat, the sports lane's screens and the new mid-game graphic.

## The migration

| # | What | Safe twice | The code before it |
|---|---|---|---|
| 0489 | `season_cast.goes_by`, a nullable column | `IF NOT EXISTS`; run twice here on a copy of production with 0490 already in | ignores it: production's build ran on the migrated copy all evening |

CARDS_FORMAT goes from 20 to 26, so every kept card is made again once. The first look after the release costs more (Home about 1,400
queries instead of 250, on a copy of production); the warm-up makes the couch's again before most looks, one at a time
(`journalctl -u gys-app | grep "cards\] warmed"`).

## Checks

| Check | Result |
|---|---|
| **The couch's real leagues,** `real-leagues-same.js` (new), prod-2026-12-20 against origin/master | every read the same: 78 leagues, each person at each episode. compare-totals.js: no league's totals move |
| Golden, against origin/master | 5 seasons, 118 games, 14,140 reads, every one the same (Below Deck 11 and 12 can't make a game in this database, as before) |
| Blind | The Traitors 4: 116 of 116 played through. Survivor 49: 164 of 164 |
| The season rehearsal | on prod-2026-12-02, since Survivor 51 is over on the 12-20 backup and nothing would play forward: realistic and rough to the finale, every invariant holds, 1,008 reads a comparison, all the same as origin/master's |
| tsc · eslint on every changed file, with the style baseline | 0 · no error in the source; tests and scripts carry the repo's `require()` style |
| Unit set | 3,681 tests: 3,679 pass, 0 fail, 2 skipped |
| Production build | compiled; tonight-lab and tonight-round answer 404 outside development |
| **Every page of a copy of production, as each person** (`crawl-copy.js`, new) | 65 pages on the final build, and 24 more at 390 x 667: no page error, no 5xx, nothing wider than the screen |
| **A game that ends before its season** (`check-end-slides.js`, new) | one and three episodes: the winner's slide for the winner, for those who lost, and for someone two behind when they get there; the season-long games at the finale |
| Tonight: check-tonight-look (and `--reveal`), check-tonight-homes on three stages | pass (trivia's two lines need somebody to have played: played, they're there) |
| check-moves-run · check-reveal-wait (pace, airing, steps) · check-own-pace · check-whats-on · check-tune-in | pass. Two timing steps failed once each on a busy machine, then passed: reveal-wait's pace (run again once) and tune-in's fold after a failed read (run again twice) |
| check-home-cards · check-new-notify · check-call-prompts · check-ask-people · check-short-games · check-busy-buttons | pass |
| check-double-taps | pass; its invite flow timed out once under load, then passed alone |
| **A game started from the tiles** (`check-gallery-start.js`, new) | Just Ep 6 makes a game of Episode 6 alone; How long wins; a couch of one gets its computer player; no auction can be started |
| check-start-a-game | the server's half passes; the browser's half stops at Computer players' controls, as before (BACKLOG 618) |
| check-new-hub | everything through On the couch passes; two later steps are behind screens production changed before this release (BACKLOG 651) |
| check-invite-join | not run: it needs a sports game still to come today |
| The Traitors 3's Episode 6 revealed on the copy, ten games | a slide a game, no error; Tonight moves on to Episode 7 |
| Someone brand new | signs up, Home, a show's Tonight, Games and Episodes: no error |

### What this check fixed

Five fresh reviewers read the whole change; about 25 faults, nearly all new in this cut. The ones people would have met:
- A game's own sheets named a Traitor's secret moments.
- Behind, after a finale: "Ep 14 · date to come", with the episode out.
- Tonight asked for the whole chat every 5 seconds.
- A live lineup's deadline was hidden by an own-pace game's step.
- "Nobody left" on a show with no results.
- Below Deck and other series lost their question games from Start a game; a tile that said "With a computer player" opened without one.
- An answer was crossed out while it could still come true.
- The bell told "you're out" after every reveal, and early points as final.
- A game that ends early never showed who won in the reveal (the sports lane's fix, the reveal's part).
- Trivia read every season you'd ever followed: 82 queries and 3.3 seconds, now 12 and a third of a second.

## What's left

- **Whoever hasn't finished an own-pace game or Bingo holds up its end** for everyone else. Left as it is (the main session, 2026-12-22):
  they can still change who won. The others should be told why, and whoever runs the game should be able to end it (BACKLOG 651).
- The rest of what the check noticed is BACKLOG 651.

## After the release

1. **Survivor 51's cast page on the desk:** set Goes by to "Kilby" for Danny Kilby and "Thien An" for Thien An Nguyen. Tonight no longer
   guesses, so until then it says "Danny" and "Thien".
2. Read the log once: `cards] warmed`, and `[timing] home` after it.
3. Rolling back is `bash scripts/server/rollback.sh`; the column stays and does no harm. While rolled back, don't use the desk's Undo on a
   Goes by change: the older code would write it into the person's starting tribe.

## What's next: speed

The user's standard is Home well under 2 seconds, never blank. This release is no slower than production, and that's three times it.

**How it was measured:** `screen-cost.js` (new) on a copy of production's backup, a production build, the database 28 ms away
(`db-far.js`, new), cards kept, nothing on the phone. The PC was busy, so read the times against each other. "In a row" is how many of a
read's queries wait on one another: (time far, less time near) / 28 ms. The player has ten games on The Traitors 3; the watcher has none
there.

**Against production's code** (`home-load.js`, new; the page settled, warm, median of four):

| | Production | Release 2 |
|---|---|---|
| Home, the player | 4.3 s, 351 queries | 4.5 s, 352 queries |
| Home, two others | 4.1 s and 3.3 s | 4.7 s and 3.6 s |
| Tonight, the player | 6.4 s, 674 queries | 5.9 s, 567 queries |
| Tonight, two watchers | 3.5 s and 3.1 s | 3.6 s and 3.3 s |

Home's first words come at 1.2 to 1.4 s in both.

**Where each screen's time goes:**

| Screen | Reads | Queries | Waves, each waiting for the one before | CPU |
|---|---|---|---|---|
| Home, player | 15 | 348 | me/home (1.8 s) → the hub's seven (1.2 s) → results and the week (2.1 s) | 0.5 s |
| Home, watcher | 15 | 247 | me/home (0.9 s) → the hub's seven (1.0 s) → results and the week (1.0 s) | 0.2 s |
| Tonight, player | 20 | 705 | me/home (1.5 s) → twelve show reads as one (2.9 s) → me/home again (1.5 s) | 1.1 s |
| Tonight, watcher | 10 | 174 | me/home (0.7 s) → four (0.6 s) → stats, trivia, me/home again (0.8 s) | 0.2 s |
| Games, player | 21 | 770 | me/home (1.5 s) → nine (2.6 s) → a read a question game, then four more (1.6 s) | 1.8 s |
| Games, watcher | 15 | 293 | me/home (0.7 s) → four (0.6 s) → seven more (2.4 s) | 0.5 s |

**The slowest reads, asked alone:**

| Read | Who | Queries | In a row | Far | Near | CPU |
|---|---|---|---|---|---|---|
| seasons/…/backstage | player, Tonight and Games | 71 | 66 to 69 | 2,950 ms | 1,009 ms | 141 ms |
| seasons/…/games?running=1 | player | 101 | 63 | 2,708 ms | 945 ms | 191 ms |
| seasons/…/games?others=1&over=1 | watcher, Games | 63 | 57 | 2,516 ms | 909 ms | 184 ms |
| sports/results | player, Home | 108 | 41 | 1,667 ms | 512 ms | 100 ms |
| me/home | player, every screen | 126 | 42 | 1,662 ms | 436 ms | 144 ms |
| seasons/…/waivers | player | 61 | 25 | 1,037 ms | 347 ms | 94 ms |
| couches/…/hub | both, Home | 50 | 20 | 983 ms | 418 ms | 84 ms |
| seasons/…/episodes | player | 61 | 23 | 976 ms | 341 ms | 112 ms |
| seasons/…/how-it-works | both, Games | 21 | 22 | 996 ms | 390 ms | 53 ms |
| seasons/…/answers, one a question game | player, Games | 20 | 19 | 902 ms | 372 ms | 59 ms |

**What the numbers say:**
- **It's distance, not work.** About two thirds of a slow read is trips to the database, one after another. CPU is a tenth or less.
- **Backstage is the worst value:** 69 queries in a row for whoever runs a game, and Tonight's one call waits for it to draw one line
  ("1 team is short").
- **One call is as slow as its slowest part.** Tonight's twelve reads come back together at 2.9 s though eight are done by 0.5 s.
- **me/home is asked twice on Tonight and Games,** the second time because the games read landed after it (useShow's `homeAgain`).
- **Games asks one read a question game,** after everything else: four in a second wave.
- **A first look after a release** makes every card again: 5 to 14 s on this PC for the first person in, if the warm-up hasn't reached
  them.
