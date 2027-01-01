# Sports polish: NFL first

> **Status (December 31, 2026):** steps 0 to 6 built and live, November 29; what it noticed is in BACKLOG.

*Before that:* **Status (2026-11-29):** a plan, not started. The next work after the casual-backend release (bf544832), before anything else in
the backlog's sports groups.

## The direction (the user, 2026-11-29)

- **Sports first, the NFL above all.** Fix and redesign the NFL's screens before the rest of the walkthrough's findings.
- **Everything clear to the user, nothing cluttered, the information they'd most likely want shown.** Beautiful and cohesive:
  one family of screens, not a set of separately polished parts.
- **Fixes and mini design sessions together.** A fix that leaves what's noticed first unchanged is just a fix. When a simple
  fix can't solve the problem (what's noticed first, the load, what the screen is for), the step becomes a mini design
  session.
- **Backend tidy first, so the redesign is mostly frontend.** The data each screen needs comes from one tidy read, and the
  rules (a call's game, its week, a dismissal) live on the server, so the design steps only move pixels.
- **A redesign can make an earlier finding moot.** When a redesign removes the screen or the behaviour a finding was about,
  close the finding against the redesign; don't fix it first.

## How a step runs

1. **Baseline:** run the walkthrough's sports world on the step's surface (`node scripts/dev-test/walkthrough.js --world=sports`,
   docs/WALKTHROUGH.md). Add the step's scenarios first if they're missing, as a person would play them: game day, midweek,
   scores hidden, solo, nobody following, the mis-taps.
2. **Fix or design.** If the fix leaves what's noticed first unchanged, fix it and check. Otherwise run a mini design session:
   - the three skills once each (docs/DESIGN-PROCESS.md): Intent (what the screen is for, what goes), PFD (what's noticed
     first, the load), Impeccable (craft, in the Lower Third world);
   - real data first (docs/DATA-SNAPSHOT.md), a familiar app's way of doing the job (MLB.com, fantasy apps) before inventing;
   - one check, one batch of fixes.
3. **Show the user.** A design step's before and after go into a screenshot story at 390 (several steps' worth in one story, so
   the pauses are few), then pause for the user's look. A plain fix needs no story; it shows in the next one.
4. **Rerun the walkthrough**, update docs/WALKTHROUGH.md (its round, what's closed), and close the BACKLOG items.

## The order

**0. The backend, tidy** (no screens change)
- BACKLOG 279: taking back the only call on a game ends the couch game it started (no game left with nobody in it).
- BACKLOG 280: a call's game is named for the league's own week.
- BACKLOG 287's server half: a dismissed suggestion can be brought back (undo).
- An audit of what This week, Schedule, a team's schedule and a game's sheet each read: one read a screen where it can be, the
  card's data whole on WeekGame (split, records, line, network, TBD), nothing worked out in the page that the server knows.
  List what moves to the server; do it before step 1.

**Step 0 as built (2026-11-29, branch sports-polish).** 279, 280 and 287 done (3ae4e7ed): a take-back takes you out of the call's
game, handing it to the next caller, and a call's game nobody calls is deleted; a football game is named by the league calendar's
week (sportsGameNames reads the request's providers at start, so the stand-in world names it too); DELETE /api/sports/suggested
and the dismissal toast's Undo. The walkthrough checks all three.

**The audit** (`node scripts/dev-test/page-reads.js`, the stand-in world at 390):

| Screen | Requests | Kinds | Notes |
|---|---|---|---|
| This week | 21 | 20 | laps read twice; Suggested worked out in the page from week, couch, calls, own and dismissals |
| Schedule | 16 | 16 | |
| A team's schedule | 17 | 16 | calls read twice |
| A game's sheet (the tap) | 6 | 6 | `/api/sports/start?count` is 8 KB, the biggest read on any sports screen |
| A team's month + series sheet | 19 | 17 | the week read three times |

Every read is small and quick (none over 310 ms locally). The app-wide ones (home, profile, league art, team pictures, mine) are
shared with every screen and stay. The league's own, private ones (couch teams, calls, own calls, laps, follows, watching,
recordings, chat latest, unread and counts, suggestions) are what the page stitches together.

**Recommendation, before step 1:** one private read for a league's screens, `GET /api/sports/league/page?league&couch` (no-store),
holding the couch's teams and fans, your follows, the week's calls and splits, your own calls, the laps, watching and recordings,
the chat's latest, unread and counts, and **Suggested worked out on the server** (with the dismissals applied). The public reads
stay separate and edge-cached as now: the week (`/api/sports/week`), standings, the league's now, a team's schedule. Each card's
data then comes whole from the week plus the page read, and the redesign steps touch only components. The duplicate reads (laps,
calls, the week on the series sheet) go with it.

**What was built instead, for now (2026-11-29).** Read closer, most of the private reads are app-wide and already cached across
screens (follows, recordings, mine, dismissals, the couch's teams): a bundle would mostly save a wait on a cold load, and the
redesign of steps 1 and 2 will decide what This week needs. So the bundle waits for step 2, where it's shaped with the page.
Done now: the couch's calls are one read a league (`/api/sports/calls?couch&league`: the calls' own events name their teams), and
laps and your own calls take no list of teams on a league's screens (the server uses your followed teams), so none of the three
waits on another read or is asked twice (page-reads: laps and calls once each on every screen). Left for step 2: Suggested worked
out on the server, and the week read three times on the series sheet.

**1. The game card and the call** (likely a mini design): the split bar that moves the page (288), where the couch's split
lives, the pills before, during and after a game, TBD, hidden scores. Every NFL screen uses this card, so it goes first.

**Step 1 as built (2026-11-29, 9dacd025).** PFD derived five requirements (one name a side, one value slot a row, the same
height in every state, the row as the tap, the consequence said in place); Intent mapped every state and path
(docs/design-round/sports-polish-card-journey.md); Impeccable built it in game-card.tsx: each row is the call before kickoff, the
slot holds the callers' faces, the count and a ring, then the score (a dot by your side, ✓ or ✗ at the final), and the top line
says what a tap did for a moment. No split row: the card and the page never move (BACKLOG 288 closed by the redesign). One change
from the journey: the hint is "Call" beside each empty ring, not a top-line line, so the betting line stays.

**Step 2 as built (2026-11-29, facea039).** PFD: each game once, your team's game in the first view, offers after the content.
This week's order: your teams' games (the live one leading), the couch's, your games here, More to play (your team's season call
and a week of Pick'em), the room, Every team. Rivalry and back-or-fade suggestions went (the card is the call and shows who's on
each side); a one-game call is its card, never a row in Your games here. Story of steps 1-2:
https://claude.ai/artifact/PRtBd1VnVLNYk7bfsruck8 (two questions in it: two sets of faces a row; the word Call). **The user, 2026-11-29: both
fine** (the fans' nameplates and the callers' faces stay; "Call" stays beside each empty ring).

**2. This week** (a mini design): the page has grown (Your move, Your games here, Play this week's games, Suggested, Your teams,
the couch's teams, Every team). Lay-of-the-land and busy tests at 390 on game day and midweek; Suggested's undo (287).

**3. A game's sheet and Start a game from it** (a mini design): the sheet leads with the card, not the scorebug; Start a game
on, shortest first; Back steps back one level into and out of Start a game (282, 285).

**4. Schedule and a team's schedule** (fixes, then a look): the Schedule tab opens the league's (286); football's team
schedule by week with the bye in words; one Follow on a team's page; Follow's toast clear of the header (284).

**5. The live game** (the sports live view): Back and its X agree (283's sports side); the walkthrough's live scenarios.

**Steps 3 to 5 as built (2026-11-29, 49fdfc8e, 8ea0fead, ff3098b3, 2c0ec273).** One rule for every sheet: the phone's back does what
the sheet's own back arrow does, one level at a time (sheet-history.ts; a sheet still up after it keeps its history entry): a game's
sheet › Start a game › back is the game's sheet; the series › a game › back is the series; Score it's and Start a game's own steps
unwind one by one (BACKLOG 282, 285). A game's sheet leads with its card, the same as This week's, without its open line. The
Schedule tab opens the league's: a tab's step back to the page behind matches the whole address (nav.tsx; BACKLOG 286). A
football team's schedule says each game's week (Wk 13) over its day and date; its Follow names the team. The live view's X goes
back to the page it came from, however it was opened (ui/page.tsx; BACKLOG 283). Story of steps 3-5:
https://claude.ai/artifact/JvJWQQnUd1ZtpfpwtPXSSj, with one question (where toasts sit: BACKLOG 284). Waiting on the user's look.

**Step 6 as built (2026-11-29, 6a48425e, d0e91a79).** The other sports: a baseball This week in the walkthrough found Every team
empty where the provider has no standings; it now lists the league's teams (`/api/sports/league/teams?all=1`). A daily sport's
"Week 5" header stays: it's the Monday-to-Sunday week the app counts on purpose (tests/sports-league-now.test.js), as fantasy
apps run daily sports. The rest of round 1: closing Your moves saves what you chose (281), the strip counts every move (290),
End stays as it is (289: Keep watching undoes it). Walkthrough round 2 in docs/WALKTHROUGH.md: none not as expected. 284 done on the user's pick: toasts rise from the bottom, above
the screen's floor (ui/toast.tsx floorOf).

**6. Then the other sports, then the rest** of round 1 (the show's 281, 283-285, 289, 290), each closed by a redesign where one
covers it.

## Noticed, not fixed

(Steps add what they notice and leave alone here, with who takes it.)

- check-sheet-back.js waits for Settings' "How each game works" row, which the settings overhaul moved: it fails at its first
  step on master too. For whoever owns settings' checks.
- check-show-back.js waits for Tonight's `[data-night-line]`, gone since Tonight E: it fails after its first check on master too.
  For whoever owns Tonight's checks. The walkthrough's Back scenarios cover sheets meanwhile.
