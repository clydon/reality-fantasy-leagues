# Plan: the live view for shows and sports, with Reddit's comments

The user, 2026-11-29: "move on to the live view page making sure it works for both shows and sports (We also want to get the
reddit comments in)". Branch `casual-backend`, after Tonight E (PLAN-tonight-e.md).

## Read first

- The designs: Round 2b's live view and 2l/2n's Score it, reactions and room (built for shows: BACKLOG 278, slices 3a-3e);
  Round 2m, sports during a game (story `.ui-atlas/stories/casual-r2m`, mock `.impeccable/mocks/casual-r2g/sports.part.js` and
  `sportsb.part.js`); Round 2n, reactions, Bingo and the Reddit thread (story `casual-r2n`, mock `react.part.js`).
- Decisions: docs/design-round/decisions.md, 2026-11-28 "Sports during a live game", "Sports: watching later, starting late, and
  an easy sync", "Reactions, Bingo and the Reddit thread inside the live view"; BACKLOG 277 (Reddit's rules, the user's).
- Today's code: the live view is the watch along (`src/new/show/watch-along.tsx`, 1,759 lines; its parts in `live-view.tsx` and
  `live-cards.tsx`), a show's only. Sports have no live view: a game's sheet, "I'm watching" (`/api/sports/watching`) and
  ESPN's live data through our proxy (`src/lib/server/sports/live-proxy.ts`: shared at the edge, nothing in Neon), read by
  `src/lib/sports/live.ts` (`GameClock`, every play with ESPN's `wallclock`).

## The end goal

One live view, two clocks. A show's runs on the episode's time (as built). A sport's runs on the game: score and period across the
top, the game's progress with each score pinned, plays as the feed, this game's call and your sports games as the cards, React at
the thumb. Both carry one line above the thumb with the room: the couch's reactions and, between them, Reddit's live thread, each
at its moment on your clock, so someone behind never sees what's ahead.

## Slices (each its own commit; tsc, eslint and the focused checks per slice)

Done: slice 1 (2026-11-29). `src/new/sports/live-view.tsx` (SportLive; SportLivePage over any page, `?page=live&league=&event=`,
mounted in the app's frame; SportLiveForEpisode for a sports season), the frame shared with the show's (`src/new/ui/live-layer.tsx`).
Ways in: a game's sheet (Watch along while it's on, its score yours to see), and a sports season's Tonight (its Start card and
Watch along open the show's watch along, which hands a sport's season here; the reverse read `GET /api/sports/game/seasons?season=&
episode=`). The cards are your games on the game (`/api/sports/mine`), their tables from `useSeasonsGames`, scored live by the
server (live-lines.ts), asked every 30 s. The room: the couch's league room for the game, as a sheet. Checked by
`scripts/dev-test/check-sport-live.js` (15 checks) on `scripts/dev-test/sport-live-fixture.js` (a recorded NFL game replayed as if
on now, on the stand-in league football/zt-live).
Done: slice 2 (2026-11-29). A game whose score is hidden from you (watching it as if live, or Sports scores hidden) asks How are you
watching? first and shows nothing of it until you choose: From the start (your own clock), Catch me up, then live (the score shown
everywhere), or Set where you are. The top's clock button (Where are you?): a clock sport's period and clock (momentAtClock), baseball's
half-innings, held for a tap at its first pitch (momentAtHalf); watching on, the next half-inning's first pitch is the thumb's one
tap. Plays after your mark arrive at their broadcast gaps (GameClock, synced); "N plays wait for you" with Skip to live; your games'
cards hold their tables while you're behind (the server's are live's); the end on your own clock, I've watched it. Your clock is kept
on the phone per game. The fixture takes `sport: "mlb"` (a Wild Card game) too; check-sport-live.js --sport=nfl|mlb (28 checks each).
Story of slices 1-2: https://claude.ai/artifact/8Re4AKctg2eowArwrxxWe2 (real renders at 390, both sports); waiting on the user's look.
Done: slices 3 and 4 for sports (2026-11-29). The reader (`src/lib/server/reddit.ts`, `/api/reddit/game`): each team's subreddit
(`src/lib/sports/subreddits.ts`: the NFL, NBA, MLB and NHL by ESPN's codes), its game thread by title (a game thread naming one of the
teams, not a pre- or post-game's or a catch-all's) and time (six hours before the start to two after), its newest 100 comments
(deleted, removed and AutoModerator's left out), shared at the edge 20 s. Checked once against real Reddit on 2026-11-29 (a catch-all
"Game Thread: Other Teams" found and since refused; the game threads weren't up yet, hours before kickoff). The line above the thumb
(live-view.tsx RedditLine): a comment every 6-10 s from the three minutes up to your moment (a burst of three after a score), -3 and
below dropped, upvoted first leaning newest, 15 s for votes live, swearing masked, a link to each; tapped, the room's Reddit layer.
No thread yet, live: a link to the subreddit's game threads. Checked by check-sport-live.js with `scripts/dev-test/fake-reddit.js`
(the fixture's `reddit: true`: comments at the recording's times, one buried, one deleted, one swearing), both sports.
Done: how a thread is found and read, measured on real ones (2026-12-22, branch `reddit-threads`; no migration).
- **Finding it.** Everything known of titles is in `src/lib/sports/game-threads.ts`, written from what the 124 teams' subreddits really
  title theirs ("GDT", "GAMETHREAD", "Game-Day Thread", "Game Chat", "Game Day Talk", "Game 162: ..."; teams by nickname or by code,
  "VGK @ ANA"; up from the start itself to 35 hours before). A title's date must be the game's day; without one it's 17 hours before at
  most (football three days), so never yesterday's. Of two that could be it: the time in the title, "Game 2", then the one people are in.
  Of each team's last game it finds 124's thread (86's before), and of 1,044 team-games since September 1,042 (624 before; the other two
  had none). Four teams' subreddits had moved or were never asked (Mammoth, Marlins, Athletics; ESPN's schedule says UTA, its team list
  UTAH). **When a season starts, or a thread's missed:** `node scripts/dev-test/reddit-titles.js read`, then `score` (baseball in April).
- **Reading it** (`reddit.ts` readFor). Past a thread's first 500, Reddit's list of the rest isn't in posting order (it's a heap's), so
  "read as far as someone's got" was never true: someone watching r/detroitlions' Sunday thread through afterwards was shown 637 of its
  7,873 comments. A comment's id is its moment, though (`reddit-ids.ts`), so the ids alone (one small ask) say what's unread and when:
  `more_ids` is what's unread, `read_to` when the ids were last asked for, and what's read is what's around the person's moment, that
  first, then the next few minutes. Past `read_to` the ids are asked for again, a minute apart at least, and only those not kept are
  read; a thread's whole once it's been asked for after its end. The same person is now shown all 7,873, in 85 asks. Threads kept before
  read on from where they are.
- **What it costs** (this PC's processor; the live server's is about 3.2 times that): live, as before (one ask, two trips, about 5 ms);
  behind, 1 to 2 ms with nothing to read (5 before) and 10 to 17 ms reading three hundred comments (20 to 30 before).
- Checked by `scripts/dev-test/check-reddit-reader.js` (each case on the stand-in and the real tables) and tests/reddit-game-threads.test.js
  (the real titles). `likelyThreads` lists a subreddit's likely threads, the busiest first, for choosing one by hand: no route or screen
  calls it yet.


1. **A sport's live view, live.** Entered from a game's sheet and its row ("Watch along" while it's on). The top: the two teams'
   marks, score, period and clock from `GameClock`; the progress bar, each score a pin. The feed: plays newest first (scoring
   plays as lines, the rest folded). The cards: your sports games on that event (today's game views) and the couch's call on it
   (BACKLOG 3.1's call, where it exists). The thumb: React (the room, as the show's). Reuses the watch along's frame (`Layer`,
   the room sheet, the wake lock), not a copy: the frame takes a clock, the show's or the game's.
2. **Watching later and syncing** (decisions 2026-11-28): Watch later hides that game's score for you everywhere until you've
   watched; late, three ways in (from the start, catch me up then live, set where you are). A clock sport types its period and
   clock; baseball picks the next half-inning and taps at its first pitch (`momentAtClock`, `momentAtHalf`, built). Nothing ticks:
   the plays after the mark are released at the gaps they had on the broadcast (`wallclock`). Skip to live always there. The
   final: your game, a line a game.
3. **Reddit's reader** (server). Finding the thread: a team's subreddit's game thread (a map of team to subreddit, NFL, NBA,
   MLB and NHL first; the thread by its title and date); a show's live episode thread, where its subreddit runs one (a
   season's subreddit and title pattern, editable on the desk). Reading it: an app-only token (installed client grant; the ID
   only in `.env.local` and Vercel's env as `REDDIT_CLIENT_ID`, never the repo), one shared read a thread, only threads
   someone's watching: the newest 100 every ~20 s and vote refreshes through `/api/info` (100 ids a call), about 5 requests a
   minute a thread, shared at the edge like the live proxy. Behind live: once the game or episode ends, a trimmed copy of the
   thread (each comment's id, time, score, text and media link; no usernames) is kept for 30 days for whoever watches later
   (~0.3 MB a thread). Rate limit 1,000 requests a 10 minutes, so ~20 threads at once; past that, the busiest first.
4. **Reddit in the live view** (shows and sports). The stream is the user's spec (BACKLOG 277): one comment every 6-10 s, a burst
   of up to 3 after a big play, chosen from those around your moment; -3 and below dropped, deleted and removed dropped, upvoted
   preferred with a lean to the newest; live waits 15 s for votes; behind, a comment arrives on its moment with its votes
   settled. Swearing masked (on by default), GIFs and pictures inline, a link to each comment, the subreddit's badge (the other
   team's thread mixable). It rides the line above the thumb between the couch's reactions, and the room shows it as its own
   layer, filterable. Until a thread's found: an "Open r/… game thread" link, offered only to someone watching live.
5. **The game's own live calls** (A15, BACKLOG 179): its own plan first; until then the thumb holds React for sports.
6. **The story**: real renders at 390 of a show (Survivor 51 on the test couch) and a sport (an NFL game replayed by
   `fake-espn`), live, behind and synced, with Reddit's line and room; the motion filmed. Published as an Artifact; then pause.

## Decisions it assumes

| Assumption | Why | Ask before |
|---|---|---|
| Shows get Reddit's thread too, where the show's subreddit runs a live episode thread | The user's "reddit comments in" for a live view that "works for both" | Slice 3 |
| Rounds 2m and 2n are the designs to build, as drawn, with their later changes (typed clock, first pitch) | The user's "move on to the live view" after both rounds | Slice 1 |
| Comments behind live come from a trimmed copy kept 30 days in Neon | Reddit's API can't ask for a thread's comments by time; a 6,000-comment thread takes ~15-60 calls once | Slice 3 |
| Sports first ship without live calls (React at the thumb) | A15 needs its own plan; the view stands without it | Slice 1 |

## Waits on the user

- ~~Reddit's app ID~~: in `.env.local` since 2026-11-29 (`REDDIT_CLIENT_ID`, and `REDDIT_USER_AGENT`, which names the user's Reddit
  account, so it stays out of the repo too); a token checked the same day. Vercel's env needs both before slice 3 reaches production.
- Reddit's free tier is for non-commercial use: once the app charges, this needs Reddit's written agreement (BACKLOG 277).

## Noticed, not fixed

- ~~Reddit for shows isn't built~~: built 2026-11-29. A show's subreddit (migration 0460, shows.subreddit) set on the desk's show page
  (About the show › Reddit; logged, with Undo); `/api/reddit/episode` finds the episode's live discussion thread (reddit.ts
  findEpisodeThread: two title searches, "E10" and "Episode 10", one naming the episode, a discussion or live thread, not a
  post-episode, day-after, survey or megathread one, posted from three hours before airtime to one after, the nearest). Found for real
  on 2026-11-29: "Survivor 51 | E10 | Eastern Time Discussion" in r/survivor. The watch along shares its line above the thumb between
  the couch's line and Reddit's (whichever said something later at your place): live, your moment is now (the airing's time, ads and
  all); on your own clock, the airtime plus your place. Checked by `scripts/dev-test/check-show-reddit.js`. Left: The Traitors (USA)'s episode 12 thread wasn't found in a read-only try (its
  airtime there was guessed; worth a look with its real season).
- The watch along's Score it read answers 409 for new-fixture's Episode 6 on air (community scoring's; seen by check-show-reddit.js,
  which leaves it out).
- ~~Behind live, only the newest 100 comments~~: the stored copy built 2026-11-29 (migration 0461, reddit_threads and reddit_comments:
  trimmed, no usernames, kept 3 days: the user, 2026-11-29, nobody watches much past 48 hours). Each live read is kept (a busy game
  thread's 20 s are within its newest 100, so a thread watched live is kept whole). (How it's read since 2026-12-22 is under slices 3
  and 4, above; this is how it was.) Behind live, a thread is read in order only as far
  as someone's got (the user, 2026-11-29: read on demand, pause when nobody's watching; migration 0462, reddit_threads.more_ids and
  read_to): Reddit can't give comments by time, only in order, in pieces (500 top-level oldest first, then its "more" stub's ids, 100 a
  request: /api/morechildren), so the next piece is read only once someone's within 5 minutes of where the read's got (3 pieces a
  request at most), one reader a thread at a time (a lock), and nothing's read while nobody asks. Someone behind asks `&from=&to=`
  (their moment, whole minutes: viewers near one moment share an answer at the edge). Checked (check-sport-live.js, the stand-in at 50
  a read): synced to the first quarter, the read stops 47 minutes short of live; further in, it goes on a piece at a time; with the view
  closed, no asks at all. Left: replies under a comment aren't kept (top-level only, as the line shows); votes are as
  asked (no `/api/info` refresh).
- ~~Swearing is masked always~~: a switch on each room's Reddit layer since 2026-11-29 ("Swearing hidden · Show it"; your account's,
  user_settings.reddit_swearing, migration 0463; masked by default). The show's room has its Reddit layer too (live, each comment said
  by its time of day: its place in the episode would count the ads and read ahead of you).
- ~~Vercel needs `REDDIT_CLIENT_ID` and `REDDIT_USER_AGENT`~~: both in Vercel's Production since 2026-11-29 (the user added them).

- check-sport-live.js is behind the sports view (2026-12-22, found while fixing its Reddit lines): its recording is from September, and since
  2026-12-21 a game watched live shows only what's posted now, so none of the stand-in's comments come until it's synced back (five
  lines); the way in from the league's sheet, the Pick'em card, the 60/40 split and the held tables are older designs' (five more). For
  whoever next works on the sports view: a recording moved to today would mend the first five.
- check-new-watch-along.js waits for Tonight's old Watch along card (`data-watch-card`), which Tonight hasn't drawn since d91c6807:
  it throws there, after its API checks pass (seen 2026-11-29; not this plan's).
- Behind live, your games' cards hold their tables: the phone could score them at your moment (sports/points.ts livePoints, the
  game's spec and its holdings), a later step.
- A league's slate is several games an episode: its Watch along opens the one that started last; a chooser between them is undrawn.
- The pins take the scoring side's colour; two red teams (the Cardinals and the 49ers) can't be told apart on the bar.
- A sports season's Start card on Tonight says "Start watching" as a show's does; its words and its sheet's (Join someone ahead,
  Set where you are) are a show's until slice 2 designs a game's.
