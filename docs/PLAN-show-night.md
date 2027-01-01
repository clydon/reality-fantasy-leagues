# Plan: a show's night on the couch

> **Status (December 31, 2026):** overtaken by [PLAN-show-nights.md](PLAN-show-nights.md), December 27. Slice 0, how each moment is asked and told (migration 0499), is live and used there; nothing else here was built.
>
> *Before that:* **Status (2026-12-23, 9 AM): the drawing is open again; only slice 0 (the words) is built, on branch `guests`.** The user turned the first drawing down: "Hourglass looks tacky. It was a figurative design pattern, not
> literal. Also the UI looks misleading, you make your prediction and it looks like it's the definitive answer." Then, on the new one: "each show has 3 main things to predict. Then the fourth tile is an 'other'", "other predictions that players
> manually make could appear", "they need to be able to collapse when game tiles open and vise versa", "how does a user get to the cast view", and "we are still in the spitballing phase so nothing is concrete".
> **What's settled:** no hourglass; a guess never looks like what happened; about three main things from the show, and an Other for the obscure ones; everything folds so the talk keeps its room; the cast is always reachable. **What isn't:** how many tiles, how they're laid out, where
> people's own predictions live, what Other opens. The sketches: https://claude.ai/artifact/SmtX8fnaaxVJs2rHSaHov2 (every one at `/welcome/guests-lab?f=x-*` and `f=g-couch*`). **So everything below about glasses, a row of three to five and a yes or no is the first drawing's; the slices
> are rewritten once they've picked.** The rules underneath stand (points run down till somebody says it; a mark gives the others back only what its own took; one of you is enough to six; checked at the end).
>
> **Two nights to be ready for:** Below Deck 13's Episode 12, Monday December 28, 8 PM Eastern. The Traitors 6, Thursday January 14: Episode 1 at 9, Episode 2 at 10.
> **Built on release 5** (`rfl-nba`), after the watch along's talk ([PLAN-watch-along-talk.md](PLAN-watch-along-talk.md), branch `watch-along`) has done its slices 1 and 4.
> Dark only: light mode is retired.

**What it is (the first drawing's words).** Before an episode starts you pick who it'll be for each of three to five things. Each is an hourglass losing a point a minute. Whoever sees one happen taps it, "Yes, Mike won Immunity", and it's settled for the couch; the others turn over. It
works with one person, with no Reddit, on an episode from last spring.

## What's already right

Most of this exists. Nothing in this table is rebuilt.

| It needs | It's there | |
|---|---|---|
| Tonight's questions, from any show's rulebook | `callOffers` (src/lib/game/show-calls.ts) | Two mends, below |
| **Saying it happened, with the minute and who said so** | **Score it.** A `live_results` row is what happened; each `live_result_taps` row is a person and their minute (`runtime_ms`), and can be taken back | A tile's yellow button is one more way to make that write |
| A second Immunity, a second vote | `nth` and `vote` on that write; slots `...:2` (BACKLOG 569) | |
| "Nobody goes tonight" | `nobody` on that write | |
| Two people saying different things | A split: both shown, the last confirmed counts | |
| Your own place in the episode; pausing; an ad break; a copy without the ads | `watch_sessions`, and `broadcastAt`, which puts everyone's minute on one clock | The sand runs on it |
| Never hearing it early | Others' taps reach you 30 seconds late (`LATE_MS`), covered till you open them | So everybody has half a minute to say it themselves, for the five |
| Somebody on another couch having marked it | `markResults`: the minute crosses, never who | On your own with an old episode, it's a nudge that something's happened |
| The results putting it right | `verdictOf`: before noon the day after, research only fills what nobody said; from then it corrects | One change, below |
| Who may see whose | The same sharing rules as reactions | |
| It scoring your leagues' draft | Any result does already | Saying it on a tile **is** Score it |
| Episode lengths and air times | `season_episodes` | |

## What changes in the data

**Two tables, one migration.** Nothing existing is altered.

- **`show_nights`**: a season, an episode, a couch (or a person, on their own), and **the tiles as they stood when the first pick was made**: id, nth allowed, words, how it's answered, how big. *Why it's kept, when it could be worked out each time:* last week's results
  can arrive an hour before tonight's episode, and a glass mustn't change size under somebody's pick. Till anyone picks, nothing's written: opening the page only works it out.
- **`show_night_picks`**: whose night, who, which tile, `nth`, the answer, where their clock was (empty: before they started), and when. **Only ever added to:** the pick you changed is still yours for two minutes, so the last one can't replace it.

**A mark is not a new thing.** It's a counting result that answers a tile, found the way a show call finds its answer (`about`, in show-calls.ts). Its minute is **the first standing tap's.** `momentOf` gives the latest, which is right for keeping it from reaching anybody early and
wrong for this: a friend agreeing ten minutes later would make it worth ten points less. It gets its own small `saidAt`.

**What it paid isn't kept.** Picks, marks and the night's tiles go in, everybody's points come out (`sandOf`, `standings`), as the leagues' draft standings do. Taken back or corrected, there's nothing stored to be wrong. An episode that's over and final is worked out once and kept with its card.

**One rule changes: your own wrong tap isn't told to you during the episode.** Today a tap the results contradict is marked wrong in front of you at once. On an old episode that's an oracle: tap a face, and the app says whether it's going to be them. For anything a tile asks, **neither "wrong" nor "confirmed" shows until your clock
reaches the end.** Both, because the silence of one would give away the other.

**The rulebook gains two words a moment:** `tile` and `ahead` (the bot's question, below), beside `short`, in the same three places: `customMoments`, `momentNotes` (the ones built in) and `waysOut`. The schema's check is theirs: 12 letters, 44.

## The rules, in code

`src/lib/game/show-night.ts`: the lab's `glass.ts` moved, with its sums (`glass-nights.js`) turned into tests. Pure, so the server, the couch's screen, the party's page and the tests have one. The same nine rules, with what the couch has already:

- **Others' word reaches you after 30 seconds, not 10.** It's what the app does, and the price is set by the minute it was first said, so it costs nobody anything.
- **One of you is enough,** to six people. Couches past that take two, as drawn.
- **A pick made after somebody's said it is too late,** by our server's own time, or setting the watch along back an hour would win everything. Somebody watching tomorrow is on their word: it says the day by their name.
- **`callOffers` is mended for everyone, not here:** it offers "Who wins it all?" on a last episode, and what people do (the rulebook's own moments) to a show whose segments decide nothing.
- **A premiere has no episodes to say what usually happens,** so till the third one it's the show's last season's. *Tried on The Traitors 6 with season 5's results:* Mission 60, Banished 90, Murdered 90, Shield 100.
- **A way out is kept by its name in some seasons and its id in the rulebook** ("Banished as a Faithful"). The matching takes either.

## The bot's question: slice 0, built

Every tile needs two things no rulebook has: how it's **asked** before it's happened ("Who gets told off?") and how it's **told** once it has ("Sam got told off"). A guess that reads as a guess stands or falls on the tense. ("Who's voted out?" could be about last week, so it's never "Who's".) The first question asked for a word of 12 letters instead; tiles say
sentences now, so it doesn't.

- **The question and what's believed of its answer:** `src/lib/game/formats/moment-words.js`. 28 letters for the question, 24 for the past; nothing that isn't still to come; no two the same; "nobody could see that" is an answer.
- **Who asks it, and when:** `src/lib/server/moment-words.ts`, our bot's clock's last job, with nobody doing anything: once for the rulebook of each season somebody follows or plays, and again only when a rulebook moves on a version, for what has no words by then. Everything, then once more for the few that didn't fit, with what was wrong.
- **A new season takes the show's own words from its last one,** somebody's by hand before the bot's.
- **Kept in a table of its own** (`moment_words`, migration 0499), not beside `short` in the rulebook as this plan first had it: any change to a rulebook's blocks moves it on a version, pushes it to every league playing by it and scores its episodes again, for words no score reads.
- **The desk:** the rulebook's page, Research, *How each is asked*: what has no words first, each one a person's to write. Theirs stand for good, or go back to the bot.

**Tried on five real rulebooks** (the ChatGPT account, no search, nothing of the site's paid), asked twice as the app does:

| | Moments | Have words | Didn't fit twice | "Nobody could see that" |
|---|---|---|---|---|
| **Below Deck 13** | 18 | **16** | 0 | 2 |
| The Traitors 6 | 37 | 35 | 1 | 1 |
| Survivor 51 | 26 | 25 | 1 | 0 |
| The Challenge 42 | 21 | 20 | 1 | 0 |
| The Amazing Race 39 (teams, legs, no votes) | 38 | 37 | 1 | 0 |

*Below Deck's:* Who gets praised by a guest? · Who gets called out at work? · Who goes on an excursion? · Who gets to duty late? · Who makes a mistake? · Who performs for guests? · Who stays up with the crew? · Who clashes with a guest? · Who does the captain warn? · Who quits?

**Checked:** `tests/moment-words.test.js` (two shows' real answers, and the clock's turns on zt- rows). *Not yet:* read by `callOffers` or any screen but the desk; that's slice 1's. It was built on this branch, so it reaches release 5 when `guests` merges, or as its own commit.

## Where it sits

The redrawn watch along's own order, top to bottom:

1. The episode and your clock.
2. **Your games,** as they are. The chip at the end, *Calls* today, is ***Tonight***: your points. Chosen, its row is your place and whoever leads.
3. **The glasses, where the cast's strip is** (`CastRail`), and where a game has its field. The strip's faces are in every tile's picker, and in Score it. A show with no tiles keeps the strip.
4. The talk's edge, the talk, the box. What's been said lands in the talk as a line. A tile opens over the talk.

**What it costs the talk:** the row is about 30 px taller than the strip. At 844 the chat goes from the 52% that plan wins to about 48%; at 667, with four games on, from 39% to about 35%. If that's too little on a real night, the glasses' name line goes first (the face says it).

**One yellow at a time.** *Score it* stays at the foot for everything that isn't a tile. While a tile's open, its own button is the yellow one and the foot's goes quiet.

**What gives way, so nothing's asked twice:**

- **Call it** (before an episode: who goes home, and a yes or no). On a show with tiles, its row on Tonight opens the picks instead, with what you'd already called filled in. A public pool's Who goes home? stays the same call, and fills it in too.
- **Make a game,** mid-episode: whatever's on a tile isn't offered there. Your own question, over-unders and the rest stay.
- **The reveal** gains one slide where Calls tonight is: how the night went.
- **The catch-up:** somebody behind is asked for picks on the episode they're about to watch, never the latest.

**Words on the screen: one line, once.** "See it happen? Tap its picture. Sooner pays more." The first glass running, and the first time they turn over, say the rest.

## What it costs

One read more when the watch along opens. While it runs, the picks and marks ride in the answer the 5-second poll already gives, only when something's changed (its version already moves on a tap; it'd move on a pick). The sand is worked out on the phone. A pick is one insert, saying it is Score it's. A couch of four: about 30 small rows a night. HOSTING.md gets the line with slice 2.

## The slices

Each is behind one switch till the last (a setting only we can see, as the hub's was), and each is proved in an evening.

| | What's live after it | Proved that evening by |
|---|---|---|
| **0. The words** (built 2026-12-23) | The bot's question, asked of every rulebook in force and of each new one; `tile` and `ahead` on the desk | Reading Below Deck’s seventeen and The Traitors’ thirty-two aloud |
| **1. The rules** | Nothing to see. `show-night.ts`, `callOffers`' two mends, last season's rates for a premiere | The tests: both Survivor nights to the point; every way of cheating the lab's check found; a rulebook of each kind of show, from the samples |
| **2. On your own, an old episode** | The picks page, the row, saying it, the end. The two tables. "Wrong" held to the end | **Traitors Australia 3, Episode 6, alone.** Then the same episode tapping every face as fast as possible: nothing may tell you anything |
| **3. The couch, on the night** | Friends' marks half a minute behind, the five, your place, *Not what I saw*, a line in the talk | Two phones and an aired episode, one paused for a minute. **Then Below Deck, Monday** |
| **4. When the night does something odd** | A second of its kind, a changed pick at half, late, nobody goes, noon's correction | Survivor 51's finale played back: two Immunities, a fire, a winner |
| **5. The doors** | Tonight's row, Call it folded in, the reveal's slide, the switch off for good | A Thursday, start to finish, by somebody who's never seen it |
| **6. The Traitors** | A premiere on last season's rates, two episodes in one evening, no adverts | Season 5's first two episodes back to back |

**Monday needs 0 to 3.** If 3 isn't proved by Sunday night, Monday is 2: everyone on their own, compared after. That's still a real night, and it can't go wrong in front of anybody.

**After it:** the party's room takes `show-night.ts`, the row, the picks page and what a tile opens, and brings its own way of telling people.

## What has to be true by Monday, and isn't yet

Read from a copy of production whose last result is from December 17, so look again first:

- **Nobody's researching Below Deck 13.** The bot's research is off for it, and its accepted results stop at Episode 6. Nothing would check Monday, and what "usually happens" is read from the first six episodes alone. *Turn it on and fill 7 to 11 first.* The Traitors 6 is off too, and has no cast yet: it needs one before its picks page can have faces.
- **Below Deck's three tiles are what people do,** and its rulebook says recaps catch them "usually", not always. A praise nobody wrote up would come back at noon as wrong. For a moment that isn't marked reliable, **the results can only add, never take away:** what the couch saw stands.

## Left alone, on purpose

- **Moments nobody can pick ahead** (an idol found, somebody sent off on a journey): Score it's, as now. The user tabled the secret cards.
- **Computer players on the glasses.** On your own it's you against the episode. Easy to add: they pick, and never say.
- **A season's table of nights.** Worth asking once there have been three.
- **Bingo** stays its own chip.

## The checks to write

With slice 1, tests: `show-night` (both nights; saved up, held back, a small one to fill the rest, two at once either way round; half worked out after a mark's taken back; a yes or no that can't be changed). With slice 2, over the real routes: `night-no-oracle` (every face on every tile of an aired episode, and every byte that comes back the same for right and wrong) and
`night-too-late` (a pick after the mark, a clock set back). With 3: `night-first-minute` (a friend agreeing later costs nothing), `night-held` (nothing on a phone from its own next thirty seconds, a turning glass included). With 4: `night-taken-back` (every total equal to a night where it was never said).
