# Round e3m: midseason moves you can't miss (page spec)

The user, 2026-12-10, from real play: "my one user joanna has a nearly empty roster because she never knew she could swap players.
in fact, sometimes i missed that window too." PLAN-e2e-games.md, E3's coverage map, thread one: every open or owed move reaches a
seat that doesn't know it exists, before its window closes; a missed one says what happened and what's still open. Intent's step
(DESIGN-PROCESS.md): the job, the situations, the content in rank order, the drill tree with verdicts, what's left out.

## Diagnosis (production, read only, the user's OK of 2026-12-10)

From `backups/prod-2026-12-10-group` (production at 05:23 UTC on 2026-12-10, after Survivor 51 Ep 12 aired; a restored copy walked
as each seat with `scripts/dev-test/walks/midseason-moves.js`). Real people's data: counts and kinds only here.

**Joanna's game is Weekly Start/Bench:** shared ownership, 5 drafted, 3 start. Waivers: **autoFill off, free agency off, replace
rule `whenShort`** (a replacement only once a team is down to 2 still in, and only back up to 3), windows of 5 swaps every 3
episodes (after 4, 7, 10, 13). Every seat plays at its own pace. e3r reached production on 2026-12-09, a day before Ep 12.

| Week (after) | Joanna owed | What happened |
|---|---|---|
| Ep 4 (a window the commissioner opened, "replace everyone", Joanna nudged) | Ana (out Ep 2) | no claim; the other two claimed 3 each |
| Ep 10 (a window) | 1 (down to 2 after Carter, Ep 10) | no claim, no swap |
| Ep 11 | 1 | no claim |
| Ep 12 (open now; claims run Tue Dec 15, 8:00 PM ET) | 2 (down to 1 after Thien) | nothing in yet |

So by Ep 12 she starts 1 of 3. Andrew is the same: 4 of his 5 out, no claim in the Ep 10 or Ep 11 weeks, 0 starters for Ep 12.
Conor let two windows' swaps pass (Ep 7, Ep 10): "sometimes i missed that window too".

**What she sees today** (the copy, her seat lent to a throwaway, production's code):
- **Behind (her usual state: she's watched Ep 12 but hasn't told the app):** Tonight's rows say `Mike · 1 open · Set` (the lineup);
  nothing says Waivers exist, a spot is hers to fill, or when it closes. The game page's lineup card says, in grey under an empty
  slot, `No one left to start a spot · Replace who went home in Waivers` (not a link, no time). Waivers is a wall: `Reveal Episode
  12 first · Who you can replace this week would give away who went home`, with no time and no consequence. The waiver view
  (`waiver-view.ts`) drops the week's time with its names for a hidden week, though the time is the schedule's, not a result.
- **Caught up (her mark moved to 12 on the copy):** e3r works: the strip says `Replace Ana and Danny · Pick who survives · 1 more ·
  Due Tue 8:00 PM`, the game page `2 owed · Ana and Danny · Replace all 2 · Claims run Tue 8:00 PM · in for Ep 13`, Waivers `No
  claim by Tue 8:00 PM? The spot stays empty.` Two flaws: it names **Ana (out Ep 2) and Danny (out Ep 8)** while Thien just left
  (whenShort fills spots, and the engine pairs a claim with the oldest losses, so the names read as if a ten-week-old exit were
  news); and the game page card never says what no claim means when auto-fill is off.
- **After a missed week:** nothing anywhere. Waivers' `Past waivers` reads `After Episode 9 · 1 move` (someone else's). The pushes
  are already right (6 hours before a run: `Ep 12 waivers close at Tue 8:00 PM · Reveal Ep 12 first to claim`, or `Replace Ana by
  …· Forget, and the spot stays empty`; after it: `You still have someone to replace`), but only reach a phone with notifications
  on. Whether Joanna's phone has them is not in the backup (an open question for the user).

**The problem, in one line:** a seat behind is told nothing until it reveals, the week runs on the clock anyway, and afterwards
nothing says it ran. Joanna is behind more often than not (memory friend-group-archetypes: she has usually watched, and hasn't
told the app), so for her the move effectively doesn't exist.

## The rule this round adds

**The week's time is everyone's; what you're owed is yours from what you've seen.** A waiver week's claim run is set by the
schedule (a day before the next episode airs), never by a result, so every seat can be told it, revealed or not. What a seat is
owed is said as far as its own mark shows it (`from what you've seen, 1 spot to fill`), never further. Who went home this week stays
behind the reveal, as now. A missed week is said once the seat has seen that week's episode: what ran, that nothing of theirs was in,
what it left (`the spot stayed empty`), and what's open now.

## Situations

- **behind, a week open** (Joanna, one behind; Andrew, three behind): own pace, the week after an episode not yet revealed.
- **caught up, a week open, owed**: the e3r case, its words fixed.
- **after a missed week**: the week ran with the seat owed and no claim in; the seat has seen its episode.
- **strict**: the same week; a seat behind at strict is gated the same way (spoilers are everyone's), so the same words, with the
  week's time before airtime.
- **not owed**: a week open, nothing to replace (swaps only, or a full team). The time is said only where Waivers are already the
  subject (the page, the game page's quiet line); Tonight stays quiet.

## Tonight

**Job (unchanged):** your night: what's due, and when.

1. **The Seen-it ask, behind with a week open** (the reveal is the gate, so the stake sits on it): under `Seen it? They play when
   you say, not before.`, one line per game with a week open after the episodes asked about:
   `Weekly Start/Bench · waivers run Tue 8:00 PM · 1 spot of yours to fill so far`, or, owed nothing so far,
   `Weekly Start/Bench · waivers run Tue 8:00 PM`. Both buttons stay equal (Joanna: ask in one tap, both answers equal).
   Where Tonight asks by the pace plate's Reveal instead of this card, the same line sits under it.
2. **The strip, caught up:** e3r's, with whenShort said as spots: `Fill 2 spots · Due Tue 8:00 PM` (not `Replace Ana and Danny`).
3. **After a missed week:** the strip's due line for the open week leads with it once: `Ep 11's waivers ran without you · Fill 2
   spots by Tue 8:00 PM`. The reminder row's "slipped by" (only while no phone of yours gets notifications) counts a missed week too:
   `Ep 11's waivers slipped by · Want a nudge before claims run?`.

## The game page (My team)

**Job (unchanged):** your lineup for the next episode, why your score is what it is, anything owed.

1. **The replacement card, behind** (it shows above the lineup, as caught up does; today a seat behind gets none):
   `1 spot to fill so far · Waivers run Tue 8:00 PM` / `Watch Ep 12 first: who went home decides who's free` / `Seen Ep 12`
   (the reveal; two or more behind: `Seen Ep 10`, the next one). With nothing owed so far, the card is the quiet line
   `Waivers run Tue 8:00 PM · after Ep 12` with no button.
2. **The replacement card, caught up:** whenShort as spots, the faces those who went home most recently:
   `2 spots to fill` / `You're down to 1 of 3 starters` / `Fill 2 spots` / `Claims run Tue 8:00 PM · in for Ep 13. No claim by then?
   The spots stay empty.` (Auto-fill on keeps e3r's `No claim by then? You get the free castaway with the most points.`) The rule
   `always` keeps e3r's names (`3 owed · Mike, Kamilla, Dee`): each exit is replaced, so the names are the news.
3. **After a missed week:** the card's first line becomes `Ep 11's waivers ran without a claim from you · the spot stayed empty`,
   the rest as 2.
4. **The lineup's empty row** (`No one left to start a spot`) links to Waivers and says the time: `Fill it in Waivers · by Tue 8:00
   PM` (behind: `Fill it in Waivers after Ep 12 · by Tue 8:00 PM`).

## Waivers

**Job (unchanged):** this week's claims and what they mean.

1. **Behind:** the wall keeps its reason and gains the stakes: `Reveal Ep 12 first` / `Who you can replace would give away who went
   home.` / `From what you've seen: 1 spot of yours to fill.` / `Claims run Tue 8:00 PM. No claim by then? The spot stays empty.` /
   `Reveal Ep 12`.
2. **Caught up, whenShort:** each card names the spot, not a fresh exit: `Fill Ana's spot` / `Out in Ep 2 · Claim by Tue 8:00 PM ·
   in for Ep 13`. (Your team's list already says `Open spot · Ana's · out Ep 2`.)
3. **After a missed week:** above the cards, one line: `Ep 11's waivers ran without a claim from you · the spot stayed empty`.
   `Past waivers` names your own outcome when you had something owed: `After Ep 11 · no claim from you`.

## Pushes

Kept: the reminder 6 hours before a run (behind: `Reveal Ep N first to claim`; owed: the move and what no claim means) and the
run's own (`You still have someone to replace`). whenShort's words as spots: `Fill 2 spots by Tue 8:00 PM`.

## Add/drop windows, with a full team (the user, 2026-12-10, mid-round)

"Just adding, even if someone's team is full, are they appropriately alerted that they could swap players?" No: a window's optional
swaps reached nobody unless they opened the game page caught up or Waivers. Tonight and the pushes said nothing ("Optional add/drops
get no reminder"), behind said nothing, and a window that closed unused was never mentioned. In the couch's game a window comes every
3 episodes with 5 add/drops; Conor let Ep 7's and Ep 10's pass, and so did Joanna and Andrew. Decided (the main session's default, said to
the user): a window is **named but never due** (optional: no badge, no yellow):
- **Tonight:** caught up, a quiet row a game, `Add/drop window open · Weekly Start/Bench` / `5 add/drops you haven't used · optional · until
  Tue 8:00 PM`, opening Waivers; behind, the Seen-it line adds `a add/drop window, up to 5 add/drops`.
- **The game page:** nothing owed, the card is the window: `Add/drop window open · until Tue 8:00 PM` / `Optional: up to 5 add/drops, one
  of yours for anyone free · you've used none` / ink `Look at add/drops`; behind, `watch Ep 12 first: who's free depends on it` / ink
  `Seen Ep 12`. Owed too: the owed card's line `a add/drop window too`.
- **A window you let pass:** `Ep 10's add/drop window closed: you didn't use your 5 add/drops · next window after Ep 13` (or `no more windows
  on the schedule`), on the game page and Waivers (Past waivers: `you didn't use your add/drops`), until the next window opens.
- **Push:** one before the window's claims run, to a seat with every swap unused and someone to swap: `Add/drops close at Tue 8:00 PM` /
  `Survivor 51 · Weekly Start/Bench · 5 add/drops you haven't used · optional`.

**Renamed (the user, 2026-12-10: "rename swap windows to add/drop everywhere"):** a window's optional move is an **add/drop**
in every surface, push, description and classic page; a team row's button **Drop**, free agency's **Add**, a replacement card's
**Claim**. "Swap" is left to the lineup (starter for bench) and the show's tribe swaps.

## The drill tree, with verdicts

| Level | Question brought | Verdict |
|---|---|---|
| Tonight › Seen-it ask | "Do I need to watch before something closes?" | **restructure**: the week's time and what's owed so far on the ask |
| Tonight › strip | "What do I have to do?" | **repaint**: spots for whenShort; a missed week leads once |
| Tonight › reminder row | "Can it tell me next time?" | **keep + one case**: a missed week counts as slipped by |
| Game page › replacement card | "Am I owed anyone, and by when?" | **restructure**: a behind version, spots, no-claim words, a missed line |
| Game page › lineup's empty row | "Why is this empty?" | **repaint**: a link with the time |
| Waivers › wall (behind) | "What's waiting, and by when?" | **restructure**: what's owed so far, the time, what no claim means |
| Waivers › cards | "Who am I replacing?" | **repaint**: `Fill Ana's spot` under whenShort |
| Waivers › Past waivers | "What happened last week?" | **repaint**: your own outcome named |
| Waivers › claim sheet | (choosing who comes in) | **keep**: e3r's, untouched by this thread |
| Push | "Tell me before it closes" | **keep**: already says the time and the stakes; spots words only |

## Left out, and why

- **Claiming without revealing** (ranked claims as backups, like the lineup's "set it without spoilers"): an engine rule a seat behind
  would need to claim before watching. One tap on Seen-it covers Joanna, who has usually watched; listed for the user (BACKLOG).
- **Changing Joanna's league's settings** (auto-fill on): production data, the commissioner's call; recommended to the user, not done.
- **A new push** (a day before the run): the 6-hour reminder already says it; the question is whether her phone has them on.
- **Home**: it already says `Reveal the results · then 3 moves`, and opens Tonight.
