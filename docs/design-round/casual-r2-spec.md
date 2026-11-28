# Round 2, the live view: Start watching and the screen it opens (shows)

The user, 2026-11-27: "Can we mock design this live view? So when a user opens the app, goes to the show on the tonight tab, taps
the watch now button. Let's just consider shows since sports actually comes in live." [PLAN-casual-first.md](../PLAN-casual-first.md)
Part B is the brief, with its community scoring as the user settled it on 2026-11-27 (decisions.md): a live draft score, results
streamed by the couch, shared live and covered until tapped, one result however many add it, at the latest episode time of the
taps that agree, "Which is right?" for a different answer, the most recent confirmed counting, research final.

## What the established apps do (research, 2026-11-27)

Notes with 26 sources: `.ui-atlas/stories/casual-r2/research/live-view.md`.
- **Sofascore already runs community results:** a score "Awaiting confirmation" beside a "Community suggestions" chip,
  contributors weighted by their record, a moderator confirming. Our draft, replaced by research, is the same shape.
- **A pinned "where I stand"** (ESPN's matchup score, Sleeper's live card, DraftKings' live rank, labelled "not guaranteed").
- **One-tap moments, timed to the viewer** (Netflix live voting's ~60-second window; YouTube TV's stats tied to your point in the
  game, never ahead).
- **Covers that say nothing about what's under them** (Discord's spoiler bar, but blank): a fake blur, the same shapes, lengths and greys for every result, so not even a category (Tribal, an advantage) or a tribe's colour leaks; only who added it and Tap to reveal. "Reveal all up to here" when they pile up.
- **"Agree" instead of a duplicate** (Waze, Sofascore), and a conflict shown as a choice.
- **Celebrate a climb, never a drop** (Kahoot found streaks mattered more than points; a podium revealed one place at a time).
- Avoid: a fast chat in the first view (HQ's was "barely visible"); everything at one weight (ESPN's 2025 redesign: "everything
  blends together"); assuming the live view is the only moment (Zeebox: 65% of use came before and after the show).

## The page's one job

**Watch the episode with your games alive:** see where you stand as it happens, score what you just saw in two taps, and see what
your friends scored, without seeing anything before you've watched it.

## The way in

1. **Tonight** leads with **Start watching** for your next episode ("Start watching Episode 6"): one button that replaces Watch
   along, Lock in and I'm watching (the brief's answer 8). Under it, who's watching now and where they are in it.
2. **A tap opens a short sheet:** "Your picks lock as you start" with your moves in each game (as the reveal covers all of an
   episode's games), who you're watching with, and **Start Episode 6**. "Already watching? Set where you are" for someone who
   started on TV first (today's Set the time).
3. **Start** locks your moves for that episode in every game you play (the honour moment, once) and opens the live view at 0:00,
   its clock following you (today's watch-along clock).

## The live view: content in rank order

1. **The episode's clock** (top, thin): Episode 6, where you are, pause, and a ruler of the episode with a mark at each result so
   far. You're always in charge of the clock; nothing reaches you past it.
2. **Your games, live** (the dominant element): for the game you care about most (your first game; a switch for the others), the
   standings as a draft, moving as results land: your place, its change tonight (▲1), tonight's points beside each person, and a
   **Draft** mark: "from the couch · research confirms by noon".
3. **What's happened** (a feed at its episode times): each result as a line ("10:05 · Reward · Dina won"), yours at once, the
   couch's **covered until you tap** with a community mark ("From Alex · Tap to reveal"), each one removable from your view.
4. **Score it** (fixed at the bottom, the one action): the episode's segments as buttons, in the show's words and its order
   (Reward Challenge, Immunity Challenge, Tribal Council, an advantage), from the rulebook. A tap swaps them for what that segment
   decides: tribes when tribes take part, people when people do, several when several can ("Received votes and survived"), the
   cast's faces with names. One more tap lands it in the feed, at your episode time, and the standings move.
5. **Tabs for the rest:** Live (the above) · Picks (everyone's picks or lineups, locked, with tonight's points) · Reactions (today's
   watch-along comments and GIFs at their moments) · Bingo (your card).

## Situations

| Situation | What changes |
| --- | --- |
| Before you start | Tonight's Start watching, the start sheet |
| Watching, a result of yours | The pick, the flight into the feed, the standings moving |
| A friend's result reaches you | Covered, with a community mark; revealed with a tap |
| A different answer from yours | "Which is right?" with both; the other joins, yours if you confirm it |
| Behind a friend | Nothing past your clock: "2 results ahead of you arrive when you reach them" |
| The episode ends | The draft's final place, "research confirms by noon", then the reveal (today's How was Episode N? / Reveal) |

## The drill tree, with verdicts

| Level | Today | Verdict |
| --- | --- | --- |
| Tonight's button | Watch along, Lock in on the strip, I'm watching | **Restructure:** one Start watching |
| The start | Watch along opens at once; locking is separate | **New screen:** the start sheet (locks, who's watching, Set where you are) |
| The live view | Watch along: the clock, reactions arriving at their moments, who's on now, bingo, End | **Restructure:** the draft standings lead; reactions become a tab |
| Scoring a moment | None | **New display:** Score it, segment then who |
| A result | None | **New display:** a feed line; covered when a friend's |
| A conflict | None | **New screen:** Which is right? |
| Everyone's picks | The game page | **New display:** the Picks tab, live |
| The end | How was Episode N? / Reveal | **Keep** (the brief: the reveal stays), with the draft's line first |

## Data it uses (no show-specific code)

The rulebook's segments in order and what each decides (`decidedBy`, `takesPart`: groups or everyone, `decides`); its moments
with points (stats' defs: Won the Reward challenge 1.5, Tribe won the Immunity challenge 1, Received votes and survived 1.5...);
the cast with groups and photos; your games' lineups and picks; watch-along's clock and sessions (who's on now). The live results,
covers, removals and conflicts are PLAN-casual-backend.md 3.7.

## Open

1. Which game leads the standings when you play several: your first, or the one tonight's moments move most? (Default: your first,
   with a switch.)

## The ways in

Every way into the live view, and the clock it runs on. A moment's time is always the episode's own minute (0:00 is the
episode's start); what differs is how a viewer's clock reaches it.

| Way in | When | Tonight's button | Clock | Results |
| --- | --- | --- | --- | --- |
| Live, early | from 10 minutes before airtime | Watch Episode 6 live · in 5 min | the airing's: 8:00 PM is 0:00, ads included; a countdown until then; Score it opens at 0:00 | the couch's draft, shared at once |
| Live | while it airs | Start watching | the airing's | the couch's draft, shared at once |
| Fell behind live | paused or rewound while live | (in the live view) | "You're 2:10 behind live": Back to live, or Stay on my clock | friends' results past your clock arrive covered |
| Behind | after it airs, before the next episode | Start watching · aired tonight at 8:00 PM | your own: your player's bar's number | friends' results arrive covered at their moments; you score too |
| Partway already | any of the above | Already started? Set where you are | yours, from the minute you set | as its row |
| Catching up | one or more episodes behind, at your own pace | Catch up: Episode 4, with the episodes to go | your own | research's final results, each covered for a tap as you reach it; nothing to score |
| Rewatching | an episode you've watched | Episodes tab, not Tonight | your own | reactions only; nothing locks or scores |
| Too early | more than 10 minutes before airtime | Airs at 8:00 PM (no button yet) | none | none |

The airing's clock counts the ads, so a moment comes later on it than on a streamer's clock (20:00 into the show is about
26:00 on the airing's). A live result stamped 26:00 reaches a streamer at their 26:00, six minutes after they saw it: late,
never early. The reverse would spoil: a streamer's 20:00 stamp reaches a live viewer at the airing's 20:00, before the moment.
So a result stamped on an own clock is held for live viewers until the airing's clock passes it plus the ads so far
(PLAN-casual-backend.md 3.7).

Games and the ways in: a live game (Weekly Lineup) locks at airtime and plays without a viewer who's behind; they see its
results as they reach them. An own-pace game (Survival Pool, Outlast) locks as each person starts the episode, and waits for them.

## Setting your place: the number on your player's bar

**The job.** Make the app's clock match the TV in one look and one tap, without the person knowing how their player treats ads.

**The mental model.** Every player prints the time elapsed at the left end of its seek bar (Paramount+, Peacock, Hulu, YouTube TV,
a cable recording). People already trust that number. So the app asks for exactly that number, and nothing else. Your clock
is your player's number from then on. Entering a time works the way a phone's timer does (Google Clock): digits fill from the
right, so 2-1-3-0 is 21:30, and 1-0-2-1-0 is 1:02:10.

**Where it opens.**
| From | Opens with | Then |
| --- | --- | --- |
| The start sheet's "Already watching? Set where you are" | 0:00, the keypad ready | Sync starts your clock there |
| Tapping the clock in the live view | your clock now, still running | type the bar's number; or nudge ±10 s |
| Fell behind live: Stay on my clock | your clock already right | nothing to set |

**What drifts, and the one fix.** You pause the TV: tap pause here too. You skip ads on a recording, or the clock looks off:
tap the clock and type the bar's number. One fix for every drift, so the start sheet no longer asks how you're watching
(streaming or recorded): the number on the bar already says it.

**Typing.** Seconds past 59 carry, as a timer does (21:90 is 22:30). A time past the episode's end disables Sync, and the
button says so ("Episode 6 ends at 44:00"). Long-press the backspace to clear. A player that shows only the time left
("Only time left on yours?", Netflix's way) takes that number instead, and the app counts back from the episode's length.
On re-sync the running clock is held while the sheet is open, shown selected; the first key replaces it; ±10 s change only
the number until Sync.

**Safety.** A friend's result is held 30 seconds past your clock reaching its moment, and arrives covered: a clock a little
fast never spoils. The app doesn't need to know whether your bar counts the ads: it treats an own-clock stamp as ad-free
time, the earliest it could be on the airing's clock, so both directions stay late, never early.

**The landing.** Sync closes the sheet; the clock rolls up to the new time; the playhead sweeps the bar to it; results you've
passed drop onto the bar as hollow pins and lead the feed, covered, under "Synced · 2 covered, waiting · Show". The all-level
table folds to one line until something's revealed. The clock is a chip with an adjust mark: the way to fix it later.

### First view (PFD)

- R1 (load): one number to find and one to type. No reading needed to know which number: a small seek bar drawn with its left
  number lit.
- R2 (first impression): the digits are the hero, in the clock's own display face, as large as the header clock's twice over.
- R3 (fluency): the keypad is a phone keypad, 3 by 4; the digits fill from the right like a timer; nothing else on the sheet.
- R4 (trust): the number shown is the person's TV's number, not a converted one; the sheet says the clock keeps running from it.
- R5 (decision): Sync is the only primary action and names the time ("Sync at 21:30"); disabled at 0:00 only from the start sheet.

Motion: at rest, only the hint's playhead moves (it slides and the left number pulses). On Sync, the landing (600 ms).
Reduced motion: no slide; the end state.

Rejected: listening to the TV (audio fingerprinting) needs each episode's audio from a paid service; a wheel picker (slow for
four digits, and fiddly while watching); "tap when the title card appears" (no per-episode times to anchor it).
