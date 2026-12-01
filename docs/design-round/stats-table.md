# The stats table, redesigned (show games first; sports later)

> **Status (2026-12-01): Chosen.** The user took all three recommendations: this is the table; the nameplate as drawn; the season's
> turning points as span presets. Build it in the show games build's slice 1 ([show-games-build.md](show-games-build.md)). It went
> through the method (docs/DESIGN-PROCESS.md: Intent → Perception-First Design → Impeccable, one check, a story, a pause). The user, on the informative-picks story: "I like the direction; the ability to switch between pick
> and stats. I want player nameplates next to cast rather than player names typed out (scales better). Also we can consider a
> redesign for the stats tables; I certainly want a timespan filter available too. Go thru the methodology for that particular
> subsection so we get it right and displayed properly. (my guess is the stats will be similar to sports, or if it can be
> improved we can always apply our better UIUX to sports, at least for the filtering. but thats tbd)". Part of BACKLOG 318.
> Mock: `.impeccable/mocks/glance` (its `stats.js` is the server's own tables for the world, `glance-stats-data.js`).

## Intent: the page spec

### Today, assessed (real renders at 390, `.ui-atlas/stories/glance/stats-round/before`, `stats-before.js`)

One part (`src/new/stats/stats-table.tsx`, the server's `src/lib/stats/table.ts`) in five homes:
- a pick's **Stats** side (Pick · Stats in Your moves);
- a lineup's **Stats** side (Lineup · Stats, a table of its own: `lineup-stats.tsx`);
- the show's Cast tab (Faces · Stats);
- the sports league's Players tab;
- on the new league page, the Castaways tab.

**What works and stays:**
- **One part everywhere:** the same structure reads the same in every home.
- **Chips are the show's own parts,** in its words. This world's are Reward challenge, Immunity challenge, Tribal Council, Idols and
  advantages, and Journeys, each with one to five columns (Won, 2nd, Had votes…). A sport's are its categories.
- **A pick leads on the question's number,** the server's ("Had votes, fewest first" for who stays).
- **Sorting:** a column head sorts and tapping it again flips the order.
- **Rings and names:** a ring picks; a name opens the castaway.
- **Spoilers:** counting stops at your mark. Sam, two behind, gets four chips, not five: a part he hasn't seen yet doesn't exist
  for him.

**What's missing or wrong:**
1. **No when.** A show counts the season up to your mark, and that's all. Sports have any span since 2026-11-30, and the
   server already counts any range of episodes for a show (`?from=&to=`). Nobody can ask "who's been good lately" or "since the
   merge".
2. **No who-has-them.** Inside a game, who has a castaway is the attribute a decision turns on: is he free, who else rides him.
   Every fantasy app shows it on its player list (ESPN's Status column with a team's abbreviation or FA, Yahoo's Owner, Sleeper's
   owner avatar). Today it's only on the castaway sheet ("In the couch's games") and as faces on a stat's board.
3. **Two tables for one job inside a game.** A lineup's Stats side is its own table (the game's points an episode), apart from
   the show's parts. The decided rule (step 2c, decisions.md): "one stat table with three lenses: the show, the game and the
   matchup". Inside a game, the game's points should be the first chip of the same table.
4. **No "who can I get".** In an exclusive draft, the free castaways are the waiver question, and no scope shows them.
5. **The counted line is a sentence,** "Through Ep 8". It becomes the span control itself: the place that says what's counted is
   the place that changes it.

### The job, per situation

| Home | The job | Leads on | Who's listed first | Who has them |
|---|---|---|---|---|
| A pick (pool, picks, objectives, a question naming someone) | Choose one (or N) for the next episode | The question's number (the server's lead) | Still in, rings on whoever can be picked | **No**: picks carry no ownership, and a pool's next picks stay hidden until the lock |
| A lineup sheet | Choose who starts from your team | The game's points an episode | Your team | Under Everyone, yes |
| A game's Castaways tab | Scout: who's good, by any stat, over any span; who has them; who's free | The game's points | Still in | **Yes**: the plates beside each castaway |
| The show's Cast tab | Browse the show's own facts | The show's first part | Still in | **No**: a game's facts live inside the game (the user's rule); the castaway sheet says which games have them |
| Sports: the league's Players tab | Browse hundreds of athletes | The sport's first category | Everyone, by search, Team and span | In a couch's game, yes (one owner each: exclusive) |

### One toolbar, three questions: what, who, when

Every home asks the same three questions, in the same order. The facets are independent and each holds one value:

1. **What's counted:** the chips.
   - The show's parts, in its words. A sport's categories.
   - **Inside a game, its points come first,** as a chip named **Points**: Pts/ep, total, last episode.
   - A column head sorts inside a chip. A chip remembers its sort.
2. **Who's listed:** one segmented control, at most three options.
   - **Still in · Everyone** in a shared game and on the Cast tab.
   - **Still in · Free · Everyone** in an exclusive draft (Free: on nobody's team, the waiver question).
   - **Your team · Everyone** in a lineup sheet.
   - A season with groups (tribes) adds a **group menu**, like sports' Team menu, only when it has groups.
3. **When:** the span, a button that reads its own value.
   - **Its label is the value itself:** "Ep 1–8", or a preset's name with its range ("Last 3 · Ep 6–8").
   - **It opens a panel in place:**
     - presets as chips: Season so far, Last episode, Last 3;
     - **the show's own turning points as presets** when its structure has them ("Since the merge", "Since the swap": a phase's
       or a group change's first episode);
     - a two-thumb range over the episodes you've watched.
   - **Its end never passes your mark.** Behind, it says so: "as far as you've watched".

   Applied when the thumb stops, as sports' does.

Changing any facet changes the view in place. It's never a new screen and never a Back step.

### Who has them: player nameplates (the user's ask)

- **Where:** inside a game with teams (lineup, Outlast, a cut, a race, the stock market, head to head) and only there: the
  Castaways tab, a lineup sheet's Everyone, and later the draft room's and waivers' lists (Lane B). Never at a pick or an answer,
  and never on the show's Cast tab.
- **What:** each couch member's own plate, the same everywhere a person is named on a row. It holds:
  - their colour;
  - their face where they've uploaded one, else their initial;
  - their first name: a face never stands alone (the user, 2026-11-22).
- **Next to the castaway,** under their name, where a sport's row has its team and position.
- **Yours first, marked as yours.**
- **The cases:**

  | Case | What the row shows |
  |---|---|
  | An exclusive draft | One plate, or a **Free** plate |
  | A shared draft | Up to two plates, then a +N plate |
  | Nobody has them | Nothing |
  | A blind draft before its reveal | Nothing |

- **A tap on the plates** opens the castaway's sheet at "In this game": who has them, and their points with each. It's not a new
  screen.
- **Scale:**
  - six friends and a shared draft: two plates and +4 at most;
  - a sports league of twelve: always one plate (exclusive);
  - hundreds of athletes: the plates ride the rows already there.

### The rows

- **The parts of a row:** rank, face, name, the plates (in a game with teams), the sorted number, a ring when the row can be
  picked.
- **The number and its bar are one reading:** the bar sits with the number, on one scale from a shared baseline, never across the
  row (today's bar under the whole row reads as a divider).
- **Out castaways:** under Everyone, out rows stay in rank, dimmed, "Out Ep 6". Under Still in, they're gone.
- **Neighbouring columns:** they stay, small, when the chip has them; past three they scroll sideways under the name, which stays
  (today's rule).

### The drill tree

| Level | Questions brought to it | Verdict | Return |
|---|---|---|---|
| The table, in each home | Who's best at this? Lately? Who can I get? Who has them? | **Restructure:** what · who · when; Points first inside a game; the plates; the bar with its number | — |
| A chip | What else is counted in this part? | **Keep:** the show's parts, in its words, already right | In place |
| A column head | Sort by this | **Keep:** tap sorts, again flips, a press explains (a familiar convention that works today) | In place |
| The span panel | Lately? Since the merge? | **New display** for shows: sports' pattern, plus the show's turning points as presets | Closes in place; the table keeps its chip and sort |
| A ring | Pick this one | **Keep** | In place; "Pick Linnea" lights |
| A name or face | Who are they? How do they score? | **Keep:** today's castaway sheet, the same from every way in. Its "In the couch's games" faces become the plates: **repaint** | Back to the table as left (chip, sort, span, scope and scroll) |
| The plates | Who has them, and how they've done for each | Opens the castaway sheet at "In this game" (**repaint**, no new screen) | As above |
| The sheet's numbers, then a stat's board | Where do they rank on this? | **Keep;** the board's holder faces become plates (**repaint**) | Back to the sheet |

The Pick · Stats switch keeps a chosen pick on both halves; Lineup · Stats keeps starters.

### Left out, and why

- **A spark of each episode on every row.** The castaway sheet graphs each episode; a spark on 18 rows at 390 is load the decision
  doesn't need. Perception-First Design weighs one exception: a form column in the Points chip.
- **Search for a show's 18 to 20.** It's needed at sports scale only, where it stays.
- **The game's lens on the show's Cast tab.** A game's facts live inside the game; the castaway sheet already says which games
  have someone.
- **Projections.** A show has none.
- **A mark on faces for what someone holds.** It's the user's 2026-11-16 rule: only a mark that reads neutral, and none is
  designed.

### Sports, compared (for later, the user's "tbd")

Sports already have the facets:
- chips (a sport's categories);
- This game · Whole league;
- a Team menu;
- any span.

This round gives both one grammar (what · who · when), and three ideas could flow back to sports once proven here:
- the span button that reads its own value;
- the plates (a couch's games over a sport);
- Points first inside a game.

The short sports check at the end of this round only proves the plates and the toolbar hold at a real-size pool. It polishes
nothing.

### Open (structure)

- **Free as a scope** in an exclusive draft, beside Still in · Everyone. Recommended: yes. It's the waiver question, and the
  Free plate alone answers only row by row.
- **The game's chip named Points** (not the game's name, which can be long). Recommended: Points.

## Perception-First Design: the first view's requirements (Mode 2)

| | Layer | The requirement |
|---|---|---|
| **R1** | Perception | The sorted value is a length from one shared baseline, in its own column, beside its number; only that number is in high contrast. A plate's identity is the person's hue, their face or initial, and their name. Yours stands out by one accent outline, Free by having no hue (a neutral outlined plate). *Cleveland & McGill (1984); Treisman & Gelade (1980).* |
| **R2** | Attention | The eye takes: what's counted (the active chip, the sorted column), then when, then the rows. The span sits on the toolbar's second line reading its value, and a span other than the season is marked (filled) so a narrowed table never passes for the whole season. *Mack & Rock (1998); Rensink (2000).* |
| **R3** | Load | At most two toolbar lines above the rows (chips; who and when together). The plates sit with the castaway's name, as one chunk. At most two plates, then +N. At a pick and in a sheet, six rows or more in the first view. *Cowan (2001); Chandler & Sweller (1991).* |
| **R4** | Meaning | The span reads in the show's words, a preset's name with its range ("Last 3 · Ep 6–8"), and "as far as you've watched" when someone's behind. A stat keeps one short name on the plate, the column head and the sheet. A plate reads a first name, yours **You**. Free appears only in an exclusive draft and means on nobody's team. *Pirolli & Card (1999); Reber, Schwarz & Winkielman (2004).* |
| **R5** | Motivation | Each home opens on the default that answers its job: at a pick, the question's number, season so far, Still in, rings only on who can be picked; at a lineup, Your team on Points; Castaways, Points and Still in. Choosing (a ring) and learning (the name) never share a tap. Joanna sees Free and the longest bar without reading a number. *Johnson & Goldstein (2003); Fogg (2009).* |

**What they derive:**
- **Line 1:** chips (Points first inside a game).
- **Line 2:** who on the left, the span button on the right. It turns filled when narrowed.
- **Column heads:** the sorted one in ink, with its direction.
- **Each row:** rank, face, name over its plates, a fixed number column (the number over a short bar from its own edge),
  neighbours small, a ring where the row can be picked.

**Tested against them:**
- Today's table fails R1 (its bar is a rule line under the row) and R2 and R4 (no span, a static "Through Ep 8").
- The mock's typed names fail R1 and R3.
- Intent's spec passes on structure, with these made explicit.

## Impeccable: the brief (shape), then the build

The user said go ahead, so the brief is written down rather than stopped on. Its assumptions are marked.

- **Job and mode:** Operate. The person is mid-decision (a pick, a lineup) or scouting a game's castaways, at 390 on the couch.
  The casual player reads the order and the plates; the competitive one reads the numbers, chips and span.
- **Direction (the incumbent world, Lower Third):**
  - **The table runs flat:** hairline rows, no card.
  - **The player nameplate is a lower third in miniature:**
    - the player's colour as a small angled tag with their initial (the Tags Not Fills Rule);
    - their first name in condensed caps;
    - yours in the You badge's bone fill reading YOU (not yellow on every row: the One Chyron Rule);
    - **Free** hueless with an outline only;
    - **+N** quiet.
  - **Numbers:** condensed and tabular. The sorted one is the row number, with a truthful bar under it from the column's own edge.
  - **The span button reads its value,** in the secondary style, and takes the bone fill when narrowed (the chosen state's fill).
  - **The span panel opens in place:** the span in hero numerals, presets as chips, one stop per watched episode.
- **Homes drawn:** the Castaways tab, a pick's and a question's Stats side, the lineup sheet's Stats side, the span panel (Conor,
  and Sam behind), the castaway sheet's In this game, and a frame of the plate's states.
- **Real data:** the server's own tables at every span (`stats.js`, `glance-stats-data.js`). The Points chip is the game's own
  points an episode (the world's `castWeeks.points`).
- **Assumptions:**
  - The world has no exclusive draft, so Free is drawn only on the states frame.
  - It has no merge, so the turning-point presets aren't drawn.
  - The range is stops to tap, not a dragged thumb (the mock).

## The check (step 4, once each)

### Perception-First Design, evaluate (on the built frames, `.ui-atlas/stories/glance/stats-round/after`)

| | Verdict | Evidence |
|---|---|---|
| R1 | Pass | The bars are true lengths from each number column's edge (zeros empty; today's inverted full-row bars are gone). The plates read by hue, initial and name; YOU's bone fill pops. Free is only on the states frame (no exclusive draft in the world). |
| R2 | Partial | A narrowed span is bone-filled like the active chip and the chosen scope: three white pills compete, and the filter doesn't stand apart. |
| R3 | Partial | Two plates, or one and +N, held. The lineup sheet shows 7 rows; a pick's Stats side about 5.5 (the pick panel's head and rule come first). |
| R4 | Pass, one minor | The span words hold ("Last 3 · Ep 6–8"; "Ep 7–8 count once you've watched"), one name per stat. The sort direction on the Stats side is only an arrow. |
| R5 | Partial | The defaults hold, and ring and name never share a tap. In the pool, eight castaways tie at 0 votes and the alphabetical tie-break puts the two pickable ones 7th and 8th: no ring in the first view. |

Layers (adapted to an in-app table: its hero, CTA and social-proof checks don't apply):

| Layer | Score |
|---|---|
| Load | 78 |
| First impression | 84 |
| Fluency | 72 |
| Conventions | 80 |
| Decisions | 68 |

Findings:
1. Ties break with the pickable first.
2. The fade dims real digits where nothing scrolls, and the pick panel's width math leaves a column half under the ring.
3. A narrowed span gets a reset (×).
4. The sorted head says its direction in words.
5. Two plates touch the bar's start.

Run on the framework's layer rubric. The full corpus load, and its rebuild into the plugin's own folders, were skipped: fixes go into the mock.

### Impeccable, critique (dual-agent: a design review and the detector, run apart)

- **The design review: 26/40, Acceptable.** "Authored where it matters": the nameplate, a lower third in miniature, and the span
  built around spoilers. Its priority issues:
  1. **Plates ran over the bars,** so equal values looked unequal.
  2. **The neighbouring columns were faded** under the ring's edge.
  3. **At a pick, rows you can't pick looked pickable,** and the two you could were below the fold.
  4. **Out castaways left the ranking** under Everyone.
  5. **The span stops couldn't count a single episode** and won't scale to 30.

  Also: a span choice didn't carry to the sheet or the Pick side; heads explained only by tooltips; no table roles; a red bar for a
  loss on the sheet's chart.
- **The detector:** 30 findings, 2 inside the table. The real ones:
  - dim text at 3.0–3.5:1 (heads, ranks, dimmed rows);
  - targets under 44px (the ring 30, the pills 30–36);
  - radii and sizes off the scale.

  The stripes on the unwatched episodes are a working track, a false positive.

### The one batch, then one confirming look

- **At a pick, the pickable come first at a tie.** The rest are dimmed by colour and say why ("Used Ep 2", "Not on your team").
- **The fade shows only where columns scroll,** and the numbers are padded clear of it. The columns that fit share the room up to
  the ring, sized per home.
- **A narrowed span is filled with a reset (×);** the scope is quiet (raised), the chosen chip and Pick · Stats bone.
- **A caption names the sorted number in full** with its direction ("Had votes · received votes at Tribal Council and survived ·
  fewest first").
- **Plates:** two when they fit the name column, else the first and +N, clipped to it.
- **Out castaways stay ranked in place,** dimmed, "Out Ep 7" on the name line. A loss draws a muted bar.
- **The span stops:** a tap counts one episode, a second makes a range, and presets close the panel. The span carries to the
  castaway sheet and the Pick side. Past 12 episodes the stops become a track with a tick every 5 and two thumbs (written, not
  drawn: the world has 8).
- **The craft:**
  - 44px hit areas, muted (not dim) heads and ranks;
  - the tokens' radii (6 and 4, pills 9999), the 15 and 13 type steps;
  - table roles and aria-sort, plates' initials hidden from screen readers;
  - the sheet's chart on a zero line (gains up in the good colour, losses down muted).
- **The name column stays the same width** across a home's scopes.

The walk: 45 of 45 as expected (league-stats checks the pickable lead and the reasons). The confirming look found one more mechanical
fault (digits under the fade), fixed with the frames reshot. Nothing else was chased.

## The story (2026-12-01)

https://claude.ai/artifact/FCVYBN59TgmG8r7jo7dD6v. It covers:
- today against the redesign;
- the Castaways tab (Points, Everyone, many owners);
- the span (open, Last 3, narrowed);
- a pick (Pick, Stats, a name, a question);
- a lineup;
- someone behind;
- the nameplate and the sheet.

The frames are in the mock's `window.PROPOSED` until the user picks.

**Open:**
- Free is drawn only on the states frame.
- The turning-point presets aren't drawn (no merge in the world).
- The long-season track is written, not drawn.
- Heads don't pin on a long scroll.
- "In this game" gives one total, not each holder's.
- The stock market's first chip says Points.
- No sports-scale check yet.
- Bios and holdings are stand-ins in the mock.

**Asked:**
1. Is this the table?
2. Is the nameplate right?
3. The show's turning points as presets?

## Chosen (the user, 2026-12-01: "ill take all your reccommendations")

1. **This is the table:**
   - one toolbar (what, who, when);
   - the player nameplates;
   - the span;
   - the caption;
   - a true bar beside each number.
2. **The nameplate:**
   - a lower third in miniature: the player's colour as an angled tag with their initial, then their first name;
   - yours is YOU in the You badge's bone;
   - two when they fit, else the first and +N;
   - Free in an exclusive draft, hueless.
3. **The season's turning points become span presets** when a season has them, beside Season so far, Last 5, Last 3 and Last
   episode:
   - "Since the merge": a phase's first episode;
   - "Since the swap": the episode a group change took effect.

   They're named in the show's words and drawn from its structure: the rulebook's phases, and the groups' changes as
   src/lib/stats/groups.ts replays them. A season without them shows none.

**For the build (Lane A, slice 1):**
- **One table part.** `src/new/stats/stats-table.tsx` becomes this table in every home: a pick's and a lineup's Stats side, a game's
  Castaways tab, the show's Cast tab and, at the user's later word, sports.
- **The server already counts a span:** `/api/seasons/<id>/stats?from=&to=`.
- **The Points chip** is the game's own points an episode (`castWeeks.points`).
- **The presets need the turning points' first episodes** in the stats read: a small add.
- **The mock's numbers:** `scripts/dev-test/glance-stats-data.js` against the lane's `--live` world.
