# Release 4: quicker everywhere, people called what the show calls them, and points on football's calls

**Go.** Build `release-4` at the commit that adds this page (folder `C:\Users\conor\rfl-merge`). What was proven is the app at `bcccbe905`;
everything after it is checks and docs, nothing under `src/`, `db/` or `public/`. It goes over release 3 (production, 2014b3107; GitHub master
5c354b4d0). Proven 2026-12-22. The release is the main session's, in its two halves ([DEPLOY.md](DEPLOY.md)).

## What changes for people

- **A show's pages open sooner.** Tonight and Games do about a third of the work on the server, and a page starts loading as the finger goes down
  ([PLAN-speed.md](PLAN-speed.md), steps 3 to 8).
- **People go by what the show calls them:** CT, Johnny Bananas, Tori, Dicko, never Chris, John, Victoria or Ian. Our bot looks the rest up by itself
  for every season (Kilby, Thien An). A name is never cut: it steps down a size or takes two lines.
- **Points on football's mid-game calls:** 200 each a game, 20 on a tap, or 10 or 40, as poker chips; it pays by the odds. For Thursday, December 24,
  8:15 PM ET, Texans at Eagles. Anyone can turn points off for themselves.
- **Deciding one result on the desk no longer throws out the rest of an older episode.** Live does this today (below).
- **Start a game offers the main games again** on The Traitors 5 and 6, The Amazing Race 39 and Below Deck 13. Nine kinds were hidden.
- **Home says the date** for anything more than a week away.
- **Backups hold every table** (60 were missing), nothing anyone sees.

## The migrations

| # | What | Safe twice | The code before it |
|---|---|---|---|
| 0494 | `season_name_asks` (new), and `season_cast_changes.why`, a nullable column | yes | never reads them |
| 0495 | `midgame_call_answers.bet`, a nullable column | yes | never reads or writes it |

Run on today's whole copy of production at 0493, as the release will, then again, then each file by hand once more. The whole database was compared
before and after: those three things are new, and no row's values changed.

**If it has to be rolled back** (`rollback.sh` to release 3): nothing to undo. Release 3's build ran on the migrated copy, reads and writes, beside
this one. Names go back to first names (a name our bot found stays), and an answer to a call carries no points.

**The first look after it:** every card is made again once (`CARDS_FORMAT` 30), as after any release.

## Checks

| Check | Result |
|---|---|
| tsc · eslint on the 194 changed source files, with the style baseline · production build | clean (one warning, an unused name in start-gallery) |
| Unit set, on a migrated database | 3,825 tests: 3,823 pass, 0 fail, 2 skipped (they were before). One failed at first: the test was wrong (it expected an auction, which is off on purpose), fixed |
| **The same answers as live's code** (`copy-paths.js`, `cpu-cost.js same`), today's whole copy of production | 2,247 reads as three people at their marks, and 2,247 with everyone two episodes back. What differs: names; ids made fresh each read; a season that doesn't exist is refused (it said "no results"). Every place in each was read, not the first five (`--all`, new) |
| The same words on screen as live's | nine pages of the couch's shows, word for word, but for names |
| Writes (`check-writes-same.js`), whatever is shared frozen | 24 steps, 6,336 answers, none different |
| The couch's real leagues (`real-leagues-same.js`) | every read the same: Survivor 51 (225), The Challenge 42 (64), The Traitors 3 (1,864), the sports leagues |
| Golden, against live | 14,140 reads, every one the same (Below Deck 11 and 12 can't make a game in this database, as before) |
| Blind, with a computer player | The Traitors 4: 113 of 114. Survivor 49: 163 of 164. The one in each is game 34's trivia, as before |
| The rehearsal (production's backup of December 2) | 1,008 reads three ways, every one the same |
| **An ordinary settle on real seasons** (`settle-copy.js`, new) | all 53 episodes with anything to settle: this build changes what live's does and no more. **No game's state or total moves.** On both, 30 results of The Traitors 3's Episode 1 that were out become questions again, with no effect on any game. Survivor 51, The Challenge 42: nothing |
| **One result decided on the desk, then undone** (the same script) | 50 episodes of five seasons: nothing else moves. On live's code it moves 8 to 89 other results an episode on The Traitors 3, and totals in up to 5 games |
| `check-settle-order.js` | 19 of 19; its 52 ordinary settles match the list kept from the settle branch's own proof exactly |
| `check-result-fixes.js`, the first time since the names changed it | 205 pass; its kinds on The Traitors and Below Deck too |
| The Episodes tab and a fix through the screens (`check-episodes-tab`, `check-episodes-fix`, `check-episode-doors`) | pass on a finished season; the tab and the doors a week after an episode too |
| `check-every-stat-pages.js`, which had never passed whole | passes whole (37), on a busy PC |
| Phones: what release 3 kept, opened by this (`check-kept-version.js`) · `check-kept-pages.js` · `check-hidden-again.js` | pass: every page of three people is there from the phone, no error, nothing dropped |
| **Every page** (`crawl-copy.js --deep`), nine people | 941 pages at 844 and 941 at 667: no error, nothing cut off sideways |
| The calls on a football game (`check-call-prompts.js`, `check-midgame-people.js`): the whole game on four phones, twenty minutes behind, watched later, points, twelve on a couch, the route's rules, NBA and NHL | pass. Two stops on a PC at 100% passed when run again (the first call, before the dev server had made the page; one call for someone 20 minutes behind) |
| Names: the bot's look-up on its own clock (`check-goes-by.js`) · long names on every screen (`check-names-fit.js`) | 34 pass · every name whole. It fails two spots, both only for someone with no picture (BACKLOG 672) |
| Looked at by eye, about 45 screens of the couch's shows on the copy | The Challenge 42 revealed through its screens to the finale (five winners, CT and Johnny Bananas among them), Survivor 51, The Traitors 3 and 5, Below Deck 13, each show game's page: names right and whole, nothing new nobody meant |
| Speed against live's code, taking turns, PC at 100% | Tonight 4.7 s to 2.8 s, Games 4.7 s to 2.7 s (9 and 8 calls to 7 and 4), Home the same (6.1 and 6.3 s). Only the comparison means anything at that load |

**What the crawl had been missing:** in releases 2 and 3 it never opened a game's page. The address it used for one doesn't exist, so it saw the
Games tab each time and called it well. It opens the real ones now, with the bell and Settings, and says so when it ends up somewhere else.

**Not covered:** the time from a finger down to the next page wasn't measured again (`time-taps.js` stopped at 100% CPU; the speed branch measured 453
to 238 ms); the draft room and a team full of long names weren't walked again on the merged code; the calls were checked on recorded games, never a
live one; real phones; the live server's own times.

## After the release

1. **Names, the next morning:** `select * from season_name_asks` has a row a season with `done_at`. The first evening is about ten questions to our own
   bot (never a paid key), a call every five minutes. Kilby and Thien An are Survivor 51's to look for. "Kween" (The Traitors 3) stays short: type
   "Kween Kong" once on her desk page.
2. **`[timing]` lines** for a show's pages against release 3's: PLAN-speed.md expects about a third of the wait on Tonight and Games, and half on Home.
3. **Thursday, 8:15 PM ET:** the first call comes about eight seconds into a break, everyone at 200. Watch the logs for `/api/sports/midgame`.
4. **The desk's Check the results** is safe on older episodes again; release 3's warning about it ends.

## What's left

None of it is about whether it's safe to release. BACKLOG 643, 670 and 671 have what each piece left; 672 has what these checks noticed: a finale
with nine people runs off the reveal's screen, a team's name is cut in it, five winners leave a big empty plate (all three live today), and a name
sits over its stand-in letter for someone with no picture.
