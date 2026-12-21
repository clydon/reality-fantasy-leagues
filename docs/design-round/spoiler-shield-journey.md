# Spoiler shield: walking into a sports league, or the hub, without a score

A human walkthrough design session (the user, 2026-12-07: "make sure we dont spoil scores as you walk into the league page or view
on the hub ... default to hide all scores and have an easy, recognizable, and noticable toggle to show all, or reveal particular
games ... a user who is starting a game late or at their own pace can easily and quickly get to the watch along without spoiling").
Walk: `node scripts/dev-test/walkthrough.js --world=spoil` (round 23 in [WALKTHROUGH.md](../WALKTHROUGH.md)).

**Decided (the user, 2026-12-07):** direction B without Choose. "We don't need the choose button, just one by one or show all. And
the tap and hold length won't be long so it won't accidentally get revealed." So: held by default, a short hold on a cover shows that
one game, Show all (asked first) shows the rest; no checklist. The Yankees fan and the NFL Monday cases below become holds one by one,
or Show all. **Watch along keeps its name** (the user: "if we can't think of anything better, watch along might be the best ... would need
to relay that we can watch from the start, live, late"). Rejected: Watch (in sports apps it means streaming), Tune in (the user),
Follow along (clashes with Follow), Catch up (late only), Play along, Watch party, Sync up. The held card's one label opens one sheet:
**From the start** (the sport's word: From kickoff, From first pitch), the main button; **From my point** (period chips and your TV's
clock); **Jump to live** (a game on now) or **Skip to the result** (a final), the one that shows the score, kept secondary. Shows keep
their situation labels (Start watching, Watch live, Catch up); a held sports game can't know you're behind, so it keeps one.

**What's held, and for whom (the user, 2026-12-07):**
- **A league played in weeks** (the NFL; any league the app cuts into weeks): every game of the current week (the league's "Week X")
  that has begun and you haven't shown. Earlier weeks show.
- **A league played in days** (MLB, the NBA, the NHL; any league the app cuts into days): the latest day's games, held until the first
  game of the next day begins ("within the past day, before the first game of the following day airs"); then they show and the new
  day's begun games are held.
- **Show all** shows every game held at that moment (the week's earlier games and those on now). Each shown game is remembered on the
  account (every phone, for good), so it never asks again; a game that begins afterwards, or one that began while you were away, is
  held until you show it.
- **Held for everyone,** whatever Settings said before. Only the games you show are remembered.
- Assumed, not yet asked: the hub's Scores strip holds the same games (the walk's first finding was the hub). Built as parts on branch
  `design-system-proof` (src/new/sports/shield.tsx, no page yet).
- **Holding off holds nothing (the user, 2026-12-20: "yes, show finished games too when holding is off"):** Settings' Sports scores
  "Straight away" shows live games, finals not yet seen and the latest day's or week's games alike, on every surface the hold touches
  (Home's Scores, the league page, game pages and doors, player sheets, the Pick'em rows, the bell's lines, the reveal). Your own
  watch along still runs on your clock. Holding on is unchanged. Built on `redesign-sports` (lane 6 part 30: hide.ts gameScoreFor).

**As built (2026-12-07, branch `spoiler-shield`):** src/lib/sports/hold.ts (the window, tested with the clock changes),
src/lib/server/sports/held.ts and GET /api/sports/held (windows, your shown games, marks moved by age), sports_shown and
POST/DELETE /api/sports/shown (kept, taken back), migration 0470 (held for everyone; marks caught up first),
src/new/sports/shield.tsx (ShieldRow, HeldCover, ShowAllSheet), GameCard's `shield` (cover, Watch along on its face),
src/new/sports/held.tsx (the league's held games, Show all with one Undo), Standings and Playoffs held by the window's games naming
them, the hub's strip on the same rule, Watch from's Jump to live and Skip to the result, Settings' held as recommended.

## The people, the moment, the goal

- **Conor, Sunday 11 PM.** "I recorded Bills at Chiefs. I want my league, Thursday's pick, and the game from kickoff, without
  learning who won anything I haven't watched." Tinkers: has Pick'ems and an Over/under on tonight's two games.
- **Andrew, Sunday 1:30 PM.** "The Jets kicked off half an hour ago and I'm 20 minutes behind on the DVR. Get me into the watch
  along at my moment." Drives by: one look, two taps, gone.
- **A Yankees fan, any summer evening.** "Show me every score but the Yankees'. I'm watching that one later."
- **An NFL fan, Monday morning.** "I watched Thursday night and the 1 PM games. Hide the 4:25s, Sunday night and Monday night."
- **Joanna** doesn't follow sports: nothing here should reach her (the couch's shield already holds; unchanged).

Situations that change it: live or behind, a final from last night or last week, a team followed or not, a game played on or not,
the phone put away and picked up tomorrow, a second device.

## What the walk found (round 23, today's defaults: Sports scores Live)

| # | Where | What a person sees | Verdict |
|---|---|---|---|
| 1 | Hub, Scores strip | Eagles 7 Jets 3, Q1 4:12: Andrew, 20 minutes behind, has it in the first view | spoiled |
| 2 | League, Schedule, Your team | The same live score, the clock, in the first card | spoiled |
| 3 | Standings, Playoffs | Every record and clinch, tonight's two unseen finals counted | spoiled |
| 4 | Schedule, tonight's finals | "Final · not seen" with an eye: held, the eye asks first | held up |
| 5 | Games tab, Your picks | Results "Not seen · Show", ✓/✗ held, "5 held" | held up |
| 6 | Watch along from a held final | Two taps from Schedule to Watch from; "Nothing about the game shows" | held up |
| 7 | Hiding at all | Settings › When results show › Sports, three levels from the league; nothing on the page says it exists | missing |
| 8 | A reveal | Lasts until the app closes (the visit); not on the account, not on the other phone | surprise |
| 9 | Groups | One game at a time, or the whole week; nothing for a day, a kickoff window, or "all but my team" | missing |
| 10 | Hidden mode, Standings | "Standings carry every result so far" and one Show: honest, but the whole table or nothing | look |

Noticed, not filed: a game's sheet asks `/api/seasons/<id>/gifs/2` and gets 403 (a console error on every sheet open in the zt
world; its GIF strip just doesn't show). Taker: the next GIF round.

## The rule underneath (all three structures)

- **Held by default, on every sports surface.** A game that has begun and that you haven't seen says only that it began (on now,
  or over) until you show it or watch it. The league page and the hub's strip hold the same games the same way.
- **What you've seen is yours, kept.** A shown or watched game is remembered on your account, on every phone, for good (today:
  the visit). Older games count as seen on their own (open question 1).
- **The watch along is one tap from a held game.** A held game's card carries Watch along on its face; it opens Watch from, as
  today's sheet does, without the sheet in between.
- **Standings count what you've seen.** Records, places and clinches through the games you've seen, with one line saying what's
  left out ("Not counting 2 games you haven't seen · Show them"). Backend first: records less the held games' results.
- **Nothing shows by accident.** Every reveal is a deliberate press (a hold, or a Show button that names how many), never a tap
  on a card that meant to open it.

## Three structures

### A. Spoiler tags: one switch, hold a score to show it

The league's bar gets a **shield row** under its tabs: `Scores hidden · 3 held` with a switch (`Show all`). Each held score is a
striped plate where the numbers sit; **press and hold** it (a ring fills in 0.5 s) to show that game. A day's head says
`Show Sunday` (asks, naming the count). Familiar from chat apps' spoiler tags (tap the blur to read) and sports apps' Hide scores
switch, brought out of settings onto the page.
- Yankees fan: holds each other score, or Show all with the Yankees first held? No: Show all shows everything. A needs a team rule
  to serve "all but mine" without seeing it, so it fails that case cleanly.
- NFL Monday: `Show Thursday`, then hold the three 1 PM scores one by one. Works, slow.

### B. Choose what to show (chosen, without Choose: see Decided above)

The shield row: `Scores hidden · 7 held` with **Show all** and **Choose**. Choose turns the schedule into a selection, as a photo
library's Select does: every held card gets a check, every day head and kickoff window (`Sun 1:00 PM · 6 games`) gets its own
check, the filter chips (Your teams, a division) still narrow what's listed, and a footer holds `Show 7 games` and `Cancel`.
Nothing shows until that footer is pressed. One game still shows straight from its card (hold its plate, as in A).
- Yankees fan: Choose, check Today's head (all 15), uncheck the Yankees, `Show 14 games`. Four taps; the Yankees never shown.
- NFL Monday: Choose, check Thursday's head and Sunday's 1 PM window, `Show 9 games`. Four taps.
- Conor: does nothing; everything's held; taps Watch along on Bills at Chiefs.

### C. Hide what you care about: a rule, set once

The shield row is a three-way control: `Hide all · Hide my teams · Show all`. "My teams" is the teams you follow and the games
you play on. Every other game shows live. One game still shows by holding its plate; a day head says `Show Sunday`.
- Yankees fan: `Hide my teams`, once, for good. One tap, every day after.
- NFL Monday: `Hide all`, then `Show Thursday` and holds on the 1 PM scores. Slower than B.
- Risk: a game you don't follow but care about tonight (a rival's) shows live under "my teams"; the rule is invisible at the
  moment of harm.

**Why B:** it's one method for every group (a day, a window, a team, all but one) and costs nothing until the footer's press, so a
mis-tap is a check undone by the same tap. A's hold stays inside B for the single game; C's rule can come later as a saved choice
inside Choose ("Always keep the Yankees hidden") if people repeat the same selection (open question 3).

## What's noticed first (Perception-First Design, R1 to R5)

- **R1 No digit in a held slot.** A score's digits are read before a person decides to look (Treisman & Gelade 1980; Wolfe 1994):
  a held card's score box never holds a number, a clock or a record; the box keeps its place and size.
- **R2 Covered on purpose, not loading.** Still (no shimmer), hatched like a censor bar, an eye-off mark in it; the shield row wears
  the same hatch so the two read as one system (Wertheimer 1923, similarity).
- **R3 A state control, not a banner.** One line, held height, in the switcher's band, in the page's own greys: it says the state
  and the count, and moves only when the state changes (Benway & Lane 1998, banner blindness; Sweller 1988).
- **R4 Safe first, deliberate always.** The held state is drawn before anything could show (no flash on load); one game takes a
  hold, many take a press that names the count; Watch along is the strongest thing on a held card (Kahneman & Tversky 1979; Norman
  2013, forcing functions).
- **R5 The default is the protection.** Held by default, remembered across phones, two taps from the hub to your moment (Johnson &
  Goldstein 2003).
- **Gaps in the candidate:** a hold is invisible until tried, so a tap on a plate says `Hold to show`; the hub's tile needs its
  own Watch along (R5).

## States (B)

| State | What shows | A mis-tap costs, and its undo |
|---|---|---|
| Held, nothing seen | Shield row `Scores hidden · N held` · Show all · Choose; held cards with striped plates; live ones with Watch along | Nothing: cards open their sheet, as now |
| Holding a plate | A ring fills round the plate (0.5 s); lift early and it empties | Lift before the ring closes: nothing shown |
| One game shown | Its score fades in; a toast `Bills at Chiefs shown · Hide again` (5 s) | Hide again covers it and forgets it (it may have been read: the toast can't promise more) |
| Choosing | Checks on held cards and heads; footer `Show N games · Cancel`; filter chips still work | A wrong check: the same tap clears it; Cancel or Back leaves with nothing shown |
| Show all asked | A sheet: `Show all 7 held scores?` `Show them` / `Keep hiding` | Keep hiding, Escape, Back: nothing shown |
| All shown | Shield row `Scores showing` · `Hide them` | Hide them re-holds what you haven't watched (a final you've seen stays seen) |
| No held games | Shield row stays (held height): `Nothing held · Hide scores` | Hiding costs nothing |
| No connection | The shield row's count from the last read; Show presses wait and say `Couldn't save, try again` (the score never shows on a failed save) | Nothing shown until the save lands |
| Standings, games held | The table through what you've seen; line `Not counting 2 games you haven't seen · Show them` | Show them goes to Choose with those two checked |

## Paths

- **Main (Andrew):** hub, the strip's Jets tile says `On now` and `Watch along` (no score) · tap Watch along · Watch from opens at
  kickoff with the clock box ready · he types his TV's clock. Two taps to his moment; no score anywhere on the way.
- **Main (Conor):** hub, nothing tells him who won · his league's card · Schedule opens with `Scores hidden · 3 held` under the tabs ·
  Bills at Chiefs's card says `Final · not seen` with `Watch along` · tap · Watch from kickoff.
- **Groups (NFL Monday):** Choose · the page doesn't move; checks slide in beside each held card · tap Thursday's head (1 game checks),
  Sunday 1 PM's head (8 check), footer reads `Show 9 games` · press · checks slide out, nine scores fade in, the shield says `5 held`.
- **Mis-tap:** a thumb lands on a plate while scrolling: a tap does nothing but a hint `Hold to show` under it for 2 s. A held
  thumb that meant to scroll lifts early: the ring empties.
- **Change of mind:** in Choose, uncheck the window; or Cancel: everything as it was, still held.
- **Too late:** a game you held finishes while you look: its plate stays a plate, its line moves from `On now` to `Final · not seen`.
- **Back at each step:** in Choose, Back leaves Choose (nothing shown); on the Show all sheet, Back closes it; on Watch from, Back
  returns to the Schedule where it was, still held.
- **Tomorrow, the other phone:** the nine shown games are shown there too; the rest still held.

## Copy

- Shield row: `Scores hidden` · `N held` · `Show all` · `Choose`; showing: `Scores showing` · `Hide them`.
- A held plate's label for screen readers: `Score hidden. Press and hold to show.` Hint: `Hold to show`.
- A held live card: `On now` · `Watch along`; a held final: `Final · not seen` · `Watch along`.
- Choose footer: `Show N games` (`Show 1 game`) · `Cancel`; a day head: `Sunday · 13 games`; a window: `1:00 PM · 8`.
- Show all sheet: `Show all N held scores?` `Records and standings move with them.` `Show them` · `Keep hiding`.
- Standings line: `Through the games you've seen · not counting 2 · Show them`.
- Toast after one: `<Away> at <Home> shown · Hide again`.

## Interaction

- The shield row: 44 px, sticky under the schedule's switcher, held height in every state. Buttons 44 px tall.
- The plate: the score's box, striped, `role=button`, hold 500 ms with a ring (transform/opacity only; under reduced motion the ring
  is a fill of the plate's border, no movement). Keyboard: Enter held, or Space then Enter on `Show score?`.
- Choose: checks appear beside cards without moving them (the card's right edge yields to a 28 px check); the footer slides up over
  the tab bar; the page doesn't scroll.
- Watch along on a card: a 44 px button in the card's top line, the chyron's yellow only for the live one you follow.

## Open questions for the user

1. Which games are held by default? All that have begun and you haven't seen, back to Week 1? Or this week's only, older ones seen
   on their own? (Recommended: begun in the last 7 days.)
2. Is "Hide" the new default for everyone, including people who chose Live in Settings? (Recommended: yes, as a one-time switch for
   everyone, the Settings row then reading the same rule.)
3. A saved rule ("always keep the Yankees hidden") now, or wait to see if people repeat the same Choose?
4. The hub strip: hold the same games, or show nothing at all from sports until opened? (Recommended: same games, held.)
