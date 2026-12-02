# Every game's glance, generated (show games, round 2)

> **Status (2026-12-01): Settled. Build from [show-games-build.md](show-games-build.md).** Chosen from this round: the `GLANCE` registry and `glanceOf`,
> Tonight's board, the Games tab's cards, and moves as sheets. Its game page ("Three distances", the page's first view) is superseded
> by [game-page-league.md](game-page-league.md). Round 2 of the show games redesign
> ([round 1: show-games-journey.md](show-games-journey.md)). The story: https://claude.ai/artifact/Xv2v3pxNdVQiE2wMZH4EDR. The mock:
> `.impeccable/mocks/glance` (local only). Nothing built. BACKLOG 318.

## The ask

The user, after round 1's three directions: keep thinking. The test bench shows all UI for every game and its sub-components. Every
design, whether it lives on the game page or on Tonight, should give a good glance moment. Look at how other apps show:

- how you are doing;
- you with others;
- this week and last week;
- the moves to make, and the actual edits.

Work out how this applies programmatically, since every game is made of structure and capabilities.

## The world it was designed on

`scripts/dev-test/glance-world.js` (reusable). One Survivor season, six friends (Conor, the viewer; Riley, Jordan, Sam, Alex and
Morgan, all made-up names), and 14 games: one of every main block the engine plays on a show, plus a cut, a pool with lives and a race
to 40.

The explorer's own runtime played 8 episodes, with no database and no hand-made numbers:

- people move as the friend group does (Morgan misses about a third of the nights; Sam watches two behind);
- results often follow someone's answer, so answers and the co-op's lives can go either way.

Each game was projected as the production GameView for the viewer, a friend and whoever's behind. With `--live`, the same world is
written to the local database as zt-gb- rows, so today's app renders the identical games. That gives the story's "before". With
`--dress=real`, the cast wears Survivor 51's names and photos.

How the viewer stands in this world:

- **Weekly Start/Bench:** 6th, 2 pts behind Alex. Only 2 of 5 still in.
- **Couch Cup:** 2nd, 4 behind.
- **Last One Standing:** 1st on an 8-episode streak, pick due.
- **Head to Head:** 4–3–1, Jordan next.
- **The Chopping Block:** 0.5 pts above the cut.
- **Couch vs the Show:** on its last life of 5, question due.
- **Win the Week:** 3rd on episodes won.
- **Race to 40:** last, 34 to go.

## Familiar apps first

A research pass (2026-12-01, 46 sources, 2025–26 where possible). Per facet:

| Facet | What they do |
|---|---|
| How you're doing | FPL's league row is four numbers: rank, previous rank (a green or red arrow), this gameweek's points, total. Splash ranks alive entries above eliminated ones. DFS shows rank with the time still to play. |
| You with others | Duolingo draws promotion and demotion zones in the list. Sleeper Chopped opens on the chopping block (Chop Zone, Danger, Safe; a Graveyard). Golf shows a live projected cut. Yahoo features a Matchup of the Week. Strava filters to people you follow. |
| This week | Golf's "Thru" changes with state (a tee time, holes played, F). DFS counts play left in the sport's own unit. FPL's live scores are provisional until the next morning. PrizePicks puts live progress small under the line. |
| Last week | Yahoo's weekly recap and Sleeper's weekly awards are posted in the league's chat. Duolingo has a full-screen results moment. ESPN's knockout gives "Any last words?". |
| Moves | ESPN's action items for the day. Splash's deadline, then lock, picks revealed at the lock. Safe defaults: Yahoo's Start Active Players, the most popular answer for a miss, Splash's marked auto-pick. |
| The edits | Yahoo is slot first, then the player. Splash greys used teams with the reason and confirms the pick. FPL shows a transfer's cost before you confirm. |

What users complain about elsewhere:

- ESPN's 2025 redesign is "so zoomed in" you can barely see the roster.
- F1's timing showed only seven drivers at once, and a flashing gap was removed as "visual overload".
- An arrow can answer the wrong comparison (overall rank when you care about your league).
- Promotions crowd the tools.

Taken from this: a row is standing, movement and this episode. The rule is drawn into the list as a line. Each state is a word from
your own mark. A move is a to-do with a default only where one is obvious. The rule is shown where you make the edit. Every
comparison is within the couch.

## Perception-First Design: what changed from round 1

Round 1's R1 to R5 stand ([show-games-journey.md](show-games-journey.md#perception-first-design-mode-2-short-r1-to-r5)). Two sharpen
for many games at once:

- **R1 across games:** standing is drawn, and where several games stack, their scales align. Every game's rail runs from its last
  to its first in one column, so one look down the column shows where you lead and where you trail. Small multiples (Tufte) read by
  position before any number.
- **R3 at the board's distance:** a row carries at most these:
  - the field as dots, with you ringed;
  - your place and its arrow;
  - the last episode's change;
  - this episode's state, in one word or line.

  Everything else (names on the field, the gap in points, reasons) is one tap down on the card or the page.

## The design

### Five questions, every game

Every game answers the same five, in its own unit, at every distance:

1. **Where am I?** Your place, ringed, among everyone on the game's own scale.
2. **Against whom?** The nearest goal, in words: "2 pts to catch Alex", "0.5 pts above the line", "Jordan next", "1 life left",
   "34 to go · Morgan needs 20.5", "1 episode won to catch Jordan".
3. **What just happened?** The last episode's change and who moved: −1 ▼1 · Stayed · T vs Sam · −1 life · Won it, plus the
   night's best.
4. **What's on now?** This episode's state: due (yellow), set, out, and when it locks. If you watch behind, it's your own next
   episode's state, locking when you reveal it.
5. **Do it.** One tap to the move's editor, a sheet over wherever you are.

### Three distances

- **Tonight's board** goes where Tonight's game updates are, under the episode, the recap and the couch's reactions. Tonight's order
  is unchanged; only the game rows change. Each game is one aligned row:
  - its name, with this episode's state under it (yellow when due);
  - the field as dots on its rail, you ringed, with the spec's lines on the rail;
  - your place and arrow (W–L for head to head; hearts for co-op);
  - the last episode's change.

  Nine rows show, then "N more". The section's stamp says Final, or Early, or "Your pace" when you're behind. The strip above it opens
  one sheet: everything due before the next episode, then what's set.
- **The Games tab's card** shows one game as:
  - its name and its kind in two words, derived from the spec ("lineup · points", "pool · longest streak", "questions · co-op · 5
    lives");
  - everyone's face at their value, with ties stacked;
  - the nearest goal;
  - the last episode in a line;
  - this episode's move as a chip that opens its edit.

  Head to head draws this episode's pair; co-op draws the couch's hearts.
- **The game page** runs top to bottom:
  - the field in full: a ladder, with the gap between rungs and the last episode lit on each bar; head to head adds the pair above the
    records; co-op shows its hearts;
  - the nearest goal;
  - this episode: the move made in place, with its edit;
  - the last episode: your plays with their points and why;
  - the doors: the season grid, how it scores, waivers, how it plays.

### The registry (one per main block; `NIGHT_ROWS` grown into it)

| Main block | Field drawn as | Ranked by | Nearest goal | Last episode | Moves |
|---|---|---|---|---|---|
| team (a lineup, a draft) | rail | points | catch the one ahead (or your lead) | points | lineup, waivers |
| picks, objectives | rail | points | catch | points | pick |
| ladder (a pool) | rail | streak; with lives, still in first | best streak / lives left | stayed or went home | pick |
| week | pips | episodes won | catch | won it, else points | pick |
| race | rail to the finish (its end is the target) | points | to go, and the leader's | points | lineup |
| matchup, categories | this episode's pair, then records | W–L | who's next | W, L, T and the score | lineup |
| worth | rail | worth | catch | change | lineup, trades |
| together (co-op) | hearts | the couch's lives | lives left | a life lost or kept | answers |
| card (bingo) | rail | lines | catch | lines | ticks |
| ballot, slate | rail | points | catch | points | answers |
| board (squares) | rail | points | catch | points | squares |
| stages | rail, with the stage on now | overall | catch | points | the stage's own |

**Settings add marks, never designs.** These come from the grammar's places:

- **A cut** (`rank.cut`): a line between the bottom still in and the rest, the cut greyed below, and the goal "above the line" or "to
  climb".
- **A race** (`rank.race`): the finish, and the goal "to go".
- **Playoffs** (`rank.matchups` with playoffs): a line after the last seed.
- **A pool's lives** (`score.lives`): hearts on each row, and an "out of lives" group.
- **Last one standing** (`rank.by standing`): still in first.
- **A captain, a bounty, a secret role**: a badge on the face, on the page.
- **×2** (an `event` times): in that episode's state.

**Where it plugs in.** `glanceOf(view, page, ctx)` sits beside `pageModel` (src/lib/game/game-page/model.ts), with
`GLANCE: Record<MainBlock, …>` (src/lib/game/glance.ts) grown from `NIGHT_ROWS`. It replaces the four places that each say a game in
their own way:

- Tonight's row design (`NIGHT_ROWS`, `night.tsx`);
- the Games tab's `LongRow` and `glanceShape`;
- the page's `heroOf`, `couchOf` and `previouslyOf`;
- the strip's `stripOf` and `movesOf`.

Each surface then draws `GlanceM` at its density. The prototype is `.impeccable/mocks/glance/glance.js`.

**Checks:**

- **Compile time:** a new main block doesn't compile without its glance, as `NIGHT_ROWS` works today.
- **Glance test:** `tests/glance.test.js` runs `glance-world.js`'s 14 games through `glanceOf`. A game with no glance, a goal with
  no words, a line with no place, or a move with no editor fails it.
- **Review map:** docs/UI-REVIEW-MAP.md's rows point at the glance.

### The edits

Every move has one editor, a sheet over whatever screen you're on (Tonight's strip, a card's chip, the game page). Back closes it and
leaves the screen as it was.

- **A lineup:**
  - the rule in a line;
  - each castaway's last five episodes as a spark;
  - presets (Best lately, Same as the last episode, Clear).

  When someone went home and the bench can cover, the best still in already fills the spot ("filled for you"). When it can't (only 2
  of 5 still in), it says so and where to replace them. It keeps what today's sheet does (a captain, group slots, Lineup · Stats), and
  its button is Save, as today's.
- **A pick:**
  - who you can still pick;
  - the used ones greyed with the episode you used them;
  - the rule for a miss;
  - how many on the couch have picked, theirs hidden until the lock.

  Nothing is chosen for you.
- **A question:**
  - what rides on it (the co-op's last life);
  - everyone still in;
  - whose answers show when.
- **Before the next episode:** the strip's sheet lists everything due first, then what's set. Each row opens its edit and comes back.

### Watchers and someone behind

- **On the couch, playing nothing:**
  - the board, the cards and the page as players see them, with nobody ringed;
  - the line is who leads ("Riley leads · by 1 pt");
  - "Join from Ep N" sits where the move would be.

  It closes BACKLOG 319. `/games?others=1` sends the couch's games and their tables today; a watcher's full view (each castaway's
  points, `was`, side bets) is sent only to a seat (`game-view.ts`, around 440 and 533–537), so it's a small add.
- **Behind:**
  - the board holds at your mark, stamped "Your pace";
  - "Ep 7 and 8 are out" with a way to watch;
  - your moves are your own next episode's, locking when you reveal it;
  - nothing past your mark anywhere.

  Today's app is already careful here; this keeps it on the new rows.

### Structural lens

| Level | Verdict | Why |
|---|---|---|
| Tonight's game rows | **Restructure** | An aligned board: the field drawn, your place and arrow, the change, this episode's state |
| The strip | **Repaint** | The same strip; it opens one sheet of every move, each opening its edit |
| Games tab row | **Restructure** | Round 1's card, generated for every kind |
| Game page, first view | **Restructure** | The field first; this episode's move in place; the last episode's reasons |
| The editors | **Restructure** | Sheets over any surface, the rule where you choose, a default only where obvious |
| A watcher's Games tab and page | **Restructure** | The same parts with no "you", Join where the move would be |
| Season grid, scoring, waivers, rules | **Keep** | Round 1's designs, one tap down |

## States

| State | What shows | A mis-tap costs, and its undo |
|---|---|---|
| After an episode, results final | The board stamped Final, the arrows, the change | Nothing: a row opens its game; Back returns |
| Early results | Stamped Early; the change marked early until final | Nothing |
| Behind (results you haven't seen) | Held at your mark, "Your pace", a way to watch | Nothing: revealing is its own tap |
| A tie | Faces stacked at one value, "Tied 2nd", "with Riley" | Nothing |
| Many players (8 and up) | Dots on the board, faces stacked on the card; past 8 on the card, the leader, the one ahead, you, the one behind, the rest as dots | Nothing |
| Co-op | Hearts where the field would be; no place | Nothing |
| Out (cut, out of lives, a pool's streak over) | "Out" or "Cut" in your place; your total stands; your next state is "Watching the rest" | Nothing |
| A lineup that can't fill | "2 of 3 starting · only 2 of your 5 still in", and Waivers | Nothing |
| Before the game counts | Everyone on 0, "Starts Ep N" | Nothing |
| Over | The final field, the winner first | Nothing |
| A sheet open | The edit over the screen | Back or ✕ closes it and saves what you chose, saying so (BACKLOG 281), as Save does; saving never locks (airtime does, or the strip's Lock in) |
| Watching | No ring; who leads; Join | Join asks first (it seats you) |

## Paths a person takes (walked on the mock: `scripts/dev-test/walks/glance.js`)

- **The board (Conor, the morning after Ep 8):** fourteen rows; the due ones yellow → taps Last One Standing → its page, best streak,
  the pick due → Back → the board as it was.
- **Every move from Tonight:** the strip → the sheet of what's due → Pick who stays → the pick sheet (two left, used greyed) → Back
  → the list → Back → Tonight.
- **An edit from a card:** Games → "2 of 3 starting" → the lineup sheet over the Games tab (why only 2, where to replace) → Back.
- **Two behind (Sam):** the board held at Ep 6, Ep 7's moves.
- **A watcher:** the couch's games, nobody ringed, "Riley leads" → a game → Join from Ep 9 → Back.
- **The cut:** "0.5 pts above the line", the line in the list.
- **A mis-tap (Joanna):** Couch Cup for the lineup game → its page → Back → the right row.

The first walk: 17 of 20 as expected. All three surprises were the walk's own checks:

- two read labels drawn in capitals ("TO DO") as if they were lower case;
- one had a stray control character my own edit put in.

The confirming walk: 20 of 20.

## Data

| What | Where | Cost |
|---|---|---|
| Place, value, the last episode's points, place before it | the games read's `table`, `was` | Free |
| Each starter's points and why, a castaway's points an episode | `table[you].weeks[].started[].why`, `castWeeks.points` | Free |
| Who's set for the next episode | `plays.next.set` | Free |
| Matchups, hearts, episodes won, the cut, a pool's lives | `matchups`, `coop`, `weeksWon`, `twists.cut/out`, picks' `correct` | Free |
| The waiver move in the glance | the waivers read (the strip has it today) | Small add |
| The results stage (early, final) as the board's stamp | the episode's results stage | Small add |
| A watcher's games and tables | `/games?others=1` | Free |
| A watcher's full view (`castWeeks`, `was`, `bets`) | sent only to a seat today (`game-view.ts`) | Small add |

## Not shown yet

- **The sports-only blocks** (categories, slate, squares): the explorer's sports runtime can generate them.
- **A game in stages:** the runtime makes it live only; own pace has no product path.
- **The motion:** after a reveal, each dot slides from where it was to its new place (transform only), once; reduced motion shows the
  end.

## Decided (the user, 2026-12-01)

- **Moves:** in a sheet over wherever you are (Tonight's strip, a card's button, the game page); the game page stays the full view.
- **Watchers:** a couch member who plays nothing sees everything players see, under the same rules (standings, everyone's plays and
  teams once each episode locks), nothing past the episode they've watched. They can join from where they are when the game allows
  it: an own-pace game takes a late joiner from the episode after their mark, catching up one episode at a time from Tonight's strip
  (couch-joins.ts `ownPaceStart`, the team picked from the castaways as they were then). A live game starts them at the next
  episode, and the join button says which.
- **A friend who keeps missing** (round 1's question 3, BACKLOG 321): a one-tap Nudge on their row when they have something due. It
  sends the app's own reminder with your name ("Riley nudged you: your pick for Ep 9 locks Wed 8 PM"), at most once an episode, seen
  only by them.

## The direction (3a): superseded by [game-page-landing.md](game-page-landing.md)

The user turned the tabs combo down (2026-12-01: tabs could bury important information; pills preferred) and asked what someone
needs on landing. The answer is in game-page-landing.md: a moment slot, the field with three pills as views of the same people, how it
scores in a line, and doors. The combo below is kept as the record of what was tried.

### The tabs combo (not taken)

The user (2026-12-01): B's page might be best (no long scrolling), but A's graphics are more informative; is there a combo? The
combo, mocked (`page-<game>` in the mock; the long page is kept as `page-long-<game>`):

- **The top (B's frame)** never moves: the game's name and kind, everyone on the line with you ringed (A's rail; head to head's
  pair; co-op's hearts), the gap in words, and this episode's move as one bar whose button opens its sheet.
- **Four tabs** follow, each drawn A's way. A tab bar replaces history, so Back leaves the page:
  - **Standings:** A's ladder with the gaps, last episode lit, and the spec's lines.
  - **Ep N:** round 3's plays.
  - **Season:** the last five episodes, each night's best bright.
  - **How it works:** every moment and its points grouped, then waivers and the rules.
- **The rest of the merge stands:** Tonight's board (C's density, drawn), the Games tab's card (A), B's arrows and the night's best.

The walk: 28 of 28 as expected, with a tabs path. The side-by-side page with the combo first: https://claude.ai/artifact/7tWxgoqKqvLtiCmnrqDmHm.
