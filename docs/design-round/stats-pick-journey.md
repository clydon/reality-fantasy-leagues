# Picking by the numbers: the journey (2026-11-30)

The user, 2026-11-30, on the old stats plans: "This new sports athlete stats page is obviously very important for the sports section,
but I also really like it to be similarly applied for shows too since it can inform a user before every decision (and casual players
can just think 'welp, ill pick the person with the best stats, no nuance because im not deeply informed but this will get me at
least an informative decision'). That being said, shows should also have some kind of face plate view similar to what we have
because its a nice quick overview of the cast (tribe makeup, pairs, team, etc)."

Made by the human walkthrough design session ([HUMAN-WALKTHROUGH-DESIGN.md](../HUMAN-WALKTHROUGH-DESIGN.md)). The plan it feeds:
[PLAN-player-stats.md](../PLAN-player-stats.md). The mock: `.impeccable/mocks/stats-pick/index.html` (local; its story is linked
from the plan).

## 1. The people, the moments, the goals

| Who | The moment | In their words |
|---|---|---|
| Joanna (forgets, half-watches) | Survivor night, her Survival Pool pick, 20 minutes before she starts the episode | "I don't really know who's safe. I'll take whoever the numbers say." |
| Andrew (drives by) | Halftime of Broncos at Steelers; Riley made a touchdown pool on the second half | "I don't follow the Steelers. Who actually scores?" |
| Conor (tinkers) | Tuesday night, before Sunday | "Who are the best receivers this year, and who's hot the last few weeks?" |
| Conor | The Cast tab, any night | "Who's on which tribe now, who's paired with whom, who's gone?" |
| Sam (two episodes behind) | His pick for an episode he hasn't watched | Nothing he sees may say what happened after Episode 3. |
| Anyone hiding sports scores | A pick on a game they're watching later | The numbers can't give the game away. |

Situations that change it: before anything has happened (a draft before Episode 1, a rookie), a pick that closes while you look, no
connection, someone out or injured, a show with no groups, a show with pairs (The Amazing Race), 30 episodes, a long name.

## 2. The walk as it is (WALKTHROUGH.md round 15)

`stats-pool`, `stats-cast-wall` (show world), `stats-make-pick`, `stats-leaders` (sports world): 26 steps, 7 as expected, 6 not.

- **Survival pick:** faces, first names and tribes, no number. A tap on a face picks; there's no way to look first.
- **The Cast tab's numbers** are 1,200 px down, under the face wall: 17 columns headed by the rulebook's sentences ("Received votes
  at Tribal Council and survived"), mostly 1s and dots. Its castaway sheet has no way back to the pick.
- **Make a game, Your pick:** names and positions, no number (sorted by an average it doesn't show). A tap anywhere on a row picks.
  No Stats view.
- **The league's pages** (This week · Schedule · Games · Chat): no players or leaders anywhere. A team in Schedule has no players'
  numbers; a live game's sheet has no box score.
- **Held up:** the Cast tab's face wall by tribe (the quick overview the user wants kept); the castaway sheet's bio, each-episode
  chart and their numbers with ranks; the "Most X" question's StatPicker (a sortable table at the pick: the pattern this design
  generalises).
- **Noticed, not this design's:** a touchdown pool's move says "Lock in your draft picks"; the game sheet's On the couch row truncates
  "zt_nd_alex's Tou…".

## 3. Sorted

Every finding changes what's noticed first or what a screen is for, so it's one mini design session (this file). Backend first:
which stat a question is about, who can be the answer, and what's held are the server's (the plan's Phase 1).

## 4. Perception first (R1 to R5, the derivation in this session)

- **R1 Load:** at a pick, one number per person (the one the question is about), named once in a header; every other stat a
  deliberate tap away, the pick kept while you look.
- **R2 First view:** sorted by that number, best first, a bar against the leader; the leader in the first phone view; a number you
  haven't watched shows held, never 0 or blank.
- **R3 Fluency:** the pick row's number and the column Stats opens on are the same stat with the same short label (two words at most,
  the show's or sport's own words; the rulebook's sentence on a press). One table part everywhere.
- **R4 Bias:** the default sort is the server's choice per question (the stat that predicts it); who can't be the answer is set
  apart, not ranked; looking and choosing are different targets; the same tap undoes a pick.
- **R5 Decision:** a person opened from a pick ends in that pick ("Pick Devin · Survival Pool, Ep 6"); Back returns to it as left;
  recent form (the last 5 against their average) before season totals; nothing past your mark anywhere.

## 5. Familiar apps first

- **ESPN (league → Stats):** leaders by category (Passing, Rushing, Receiving), each ranked by one stat with face and team; "See all"
  opens the sortable table. → the Players tab's chips and the sorted column.
- **Yahoo Fantasy (Players):** a sortable table, "Season · Last 4 weeks", position chips; the name opens the player card, a separate
  "+" adds. → the ring that picks, apart from the name that opens.
- **Sleeper (player card):** the last games as bars, the season line, the game log. → the person's page.
- **PrizePicks / Underdog:** one number on each option ("hit in 4 of the last 5"), the last five as bars against the line. → the pick
  row's one number, the last-5 chart.
- **DraftKings (Odds · Stats & Trends):** a toggle that swaps in place and keeps your bet slip. → Pick · Stats.
- **Fan stat sites for Survivor** (a table a season: challenge wins, votes against, idols): sortable columns, the cast's photos. → a
  show's table reads like a sport's.

## 6. The design

**One table part** (`StatsTable`), the same in three homes:
- the league's new **Players** tab (This week · Schedule · Games · Players · Chat), the whole league;
- the show's **Cast tab**, behind **Faces · Stats** (Faces first: the wall stays the overview);
- every pick's **Stats** side, opened sorted on the question's stat.

A row: rank · face (opens the person) · name over team · position (or the group's colour square and name) · the sorted number, big,
with a bar under the row against the leader · two neighbouring stats, small · a ring when the row can answer the pick. Above it:
chips (a sport's categories from code; a show's from its own moments' parts: Tribal Council, Challenges, Advantages, Any time),
the scope (This game · Whole NFL; Still in · Everyone), and one line saying what's counted ("2026 · at least 20 carries", "Through
Ep 5, as far as you've watched"). A header tap sorts (again: flips); a header press shows the rulebook's full name.

**At a pick**, the sheet gets **Pick · Stats** under its title:
- **Pick, a list** (sports): each row the question's one number and its bar, best first; the ring picks; the name opens the person.
  Who can't answer (out, injured, not in this game) folds under "Can't score here · 6".
- **Pick, face plates** (a show's survival pick, a question naming a castaway): the plates stay, in the number's order, each plate's
  caption the number ("0 votes"); the plate picks, as today. Looking is the Stats side (a plate is too small for two targets).
- **Stats:** the table on the question's stat, rings only on who can answer, the pick shared with the Pick side.

**The person's page** (the athlete sheet and the castaway sheet, restructured): who (photo, team · position or group, still in;
a castaway's bio, what they hold and properties stay, the user's 2026-11-16 rule) · **form** (the last 5 games of the question's
stat against their average; a castaway's each-episode chart) · the season line · the game log (a castaway's: their numbers with
ranks) · past seasons. From a pick, its foot: **Pick J.K. Dobbins · Touchdown pool**.

**The Cast tab's Faces** keeps the wall and adds a one-line **makeup strip** on top: the groups' sizes as one bar (Toka 4 · Savu 4 ·
Dina 5 · 5 out), a tap on a group jumps to it. Pairs (a race's teams) show as two faces on one plate; no groups: one wall.

## 7. States

| State | What you see | A mis-tap costs, and its undo |
|---|---|---|
| Pick, nothing picked | Rows sorted by the question's number; the foot "0 of 1 picked" | A ring tapped by mistake: picked; the same ring undoes |
| Pick, one picked | Its ring filled, the foot names them, Lock in | Another ring: it moves there (a one-pick pool), "Warren picked (was Coleman) · Undo" puts it back; Lock in only by its button |
| Pick · Stats, switched | The table on the question's stat, the pick's ring filled where it is | Nothing changes; Pick takes you back as you left it |
| Stats, Whole NFL | The league's top, muted "not in this game"; a divider "In this game, at their NFL rank" | None |
| A person opened | Their page over the pick; Pick them at its foot | Back: the pick as left, scroll and sort kept |
| Pick them (from the page) | The page closes, the ring fills, a toast "Dobbins picked · Undo" | Undo, or tap the ring again |
| Held (scores hidden) | Numbers "–", one line "You're hiding scores. Show the numbers" | Show is for this sheet only; nothing else changes |
| Behind (a show) | "Through Ep 3, as far as you've watched"; nothing later | None |
| Before anything (Ep 1 not aired, a rookie) | Last season's numbers labelled "2025", or "Numbers start after Episode 1"; a rookie unranked at the foot | None |
| The pick closes while you look | The sheet says "Picks closed at the start of the 4th" over the table; rings go | None: what was picked stands |
| No connection | The table's last numbers, "Can't refresh" with Retry; picking waits and says so | A pick made offline is saved when back, or says it wasn't |

## 8. The paths

1. **Main (Andrew, halftime):** Make a game's Your pick opens on "Touchdowns a game · this season", Dobbins 0.8 first with the
   longest bar. He taps Dobbins' ring: it fills, the foot says "Dobbins · Lock in". Lock in. Under 10 seconds, one look.
2. **The casual Stats peek (Joanna):** Survival Pool's plates, captioned "0 votes", "0 votes", "1 vote"... She taps **Stats**: the table
   slides in on Tribal Council, "Had votes" sorted fewest first, rings on who's still in and not used. She taps Devin's ring; **Pick**
   shows Devin's plate ticked. Save.
3. **Look before picking (Conor):** in Stats he taps Lewis's face: the page slides up with his episodes and numbers, "Pick Lewis ·
   Survival Pool, Ep 6" at the foot. He's not sure; phone Back: the table as he left it, sorted, scrolled.
4. **Mis-tap:** a ring tapped while scrolling: it fills and the foot says the name. Tap it again: empty, the foot says "0 of 1".
5. **Change of mind:** Coleman picked, then Freiermuth's ring: the pick moves (one pick); the toast says "Freiermuth picked (was
   Coleman)" with Undo. On a show's plates the same: a mis-tap on Eric with Devin picked says "was Devin", and Undo brings Devin back
   (the mock walk found this missing: tapping Eric again left nobody picked).
6. **Too late:** the 4th quarter starts while he's on Stats: a line over the table, "Picks closed at the start of the 4th", the rings go,
   his pick stands.
7. **No connection:** Stats opens on the last numbers with "Can't refresh · Retry"; a pick says "Saved when you're back online".
8. **Back at each step:** the person's page → the pick (as left); Stats → the sheet's Back goes to Pick (not out); the sheet → where
   it was opened from.
9. **Midweek (Conor):** the league's Players tab: Receiving, YDS/G sorted; "Last 4 weeks" switches the window; a player's page;
   Back to the list as left.

## 9. Copy

- Pick header: "Touchdowns a game · 2026". Show: "Times they had votes · through Ep 5". (The sorted column's label, R3.)
- Switch: "Pick" · "Stats". On Stats the Pick half reads "← Your pick" once something's picked: "← Dobbins".
- Whether someone can be picked is about the person (in this game, not out, not used), never the chip: rings stay on every chip.
- Folded: "Can't score here · 6" (sports: not in this game, out); "Out or used · 7" (a survival pick).
- Held: "You're hiding scores." with "Show the numbers". Behind: "Through Ep 3, as far as you've watched."
- Before anything: "Numbers start after Episode 1." / "2025 season · no 2026 games yet".
- The person's foot: "Pick J.K. Dobbins · Touchdown pool" / "Pick Devin · Survival Pool, Ep 6"; already picked: "Picked · Undo".
- Screen reader: a row "J.K. Dobbins, Broncos running back, 0.8 touchdowns a game, 1st"; the ring "Pick J.K. Dobbins" (pressed when
  picked); a header "Sort by touchdowns a game, sorted most first".

## 10. Interaction

- Rows 56 px (a pick list 60 px); the ring 28 px drawn, 44 px hit area; the face 36 px; header buttons 44 px tall.
- Pick · Stats: a two-segment control 40 px tall, the chosen side bone; Stats slides in from the right (240 ms, transform), Pick
  back from the left; bars grow from zero once a sort is set (240 ms, stagger capped at 150 ms). Reduced motion: end states.
- The table holds its height while a sort or scope reloads (rows stay, numbers fade 120 ms); a sorted column's header carries
  `aria-sort`.
- The sticky part: the first column (rank, face, name) stays as the stat columns scroll sideways, only when a table has more than
  three columns (the Players tab's "All" chip).

## 11. The questions (answered 2026-11-30: all the recommendations; and fluid, from the rulebook and spec: the plan's "Fluid by design")

1. **The league's new tab: "Players" or "Stats"?** Recommended: Players (Sleeper and Yahoo say it; the show's people tab is its twin).
2. **Face plates at a show's pick: the plate picks, and Stats is where you look.** Or a small "i" on each plate that opens the person.
   Recommended: the plate picks (big targets, as today); the Stats side's faces open people.
3. **The Cast tab opens on Faces or Stats?** Recommended: Faces (the overview you liked), and it remembers which you used last.
4. **"A row picks" (2026-11-29):** built as a ring on the row, the name opening the person, so a tap to learn never picks. Is that it?

## 12. The walk on the mock (step 5)

`node scripts/dev-test/walk-mock.js --file=.impeccable/mocks/stats-pick/index.html --walk=scripts/dev-test/walks/stats-pick.js`:
the paths above as nine scenarios. First walk 29 of 29, but one expectation was too weak: a mis-tap on another plate lost the pick
before it. Fixed (the replaced pick's Undo) and the step made strict; the confirming walk 31 of 31. Not walked on the mock (it has no
clock or network): too late, no connection. Those wait for the build.
