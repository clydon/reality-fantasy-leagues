# The stats panel, built: PFD's check (step 4, PFD half, 2026-12-19)

`perception-first-design:evaluate`, run once on real 390 px renders (`.ui-atlas/stories/stats-panel/`, t-alex), scored against
R1-R5 in [stats-panel-pfd.md](stats-panel-pfd.md). Read only: the skill's HTML rebuild and insight log were skipped. Only the corpus is
cited; anything else is marked practitioner observation. No caps apply.

| Layer (L0 weighted 1.5) | Today's | Built | Why |
|---|---|---|---|
| L0 Load | 58 | 82 | Today, live: five bars, two forecasts, leaders, 20+ figures. Built: R1 in every state |
| L1 First view | 60 | 68 | Bars lead in both; built loses hue in same-colour matchups (2 of 3 fixtures) |
| L2 Fluency | 46 | 62 | Built's first view agrees row by row; opened rows and More picks' words don't |
| L3 Prediction | 45 | 70 | Today: "On pace" 26-20 vs "Projected" 23-21 under 7-3. Built: held forms exact |
| L4 Trail | 50 | 78 | Built: every team number and each team's players one tap; held keeps one Show |
| **Overall** | **52** | **73** | |

## R1-R5
- **R1 met.** `after/01-pre`: 8 figures, 19 words, longest label 18 characters ("Total yards a game"), panel and doors ~300 px.
  `04-live`: 16 figures, 14 words, ~280 px. `09-watch-stats`: head, rows, control and both doors whole in the top pane.
- **R2 partly.** The bars are the mass, with no yellow, fill or badge (`01-pre`, `04-live`, `06-final`). But the split pops by hue only
  for Bills/Chiefs. Cowboys/Giants are blue on blue (`01-pre`) and Eagles/Jets teal on green (`04`, `09`). The head is ~90 px (budget 84),
  with ~26 px saturated logo tiles (budget: two 20 px marks).
- **R3 partly.** The first view agrees everywhere: the longer bar, full ink and the better side match (20/23, 371/390, 0.9/1.6;
  26/20, 54/50, 1/0; 27/24, 426/365, 1/2). Takeaways, "a game" and View/Hide all hold. Missed: More picks on the same live page says
  "Projected 44 · on pace for 46" beside "Projected final 26-20" (`05-live-all-whole`). Opened, the fewer-is-better rows give the
  longer bar to the worse side while ink marks the better (allowed, Turnovers, Penalties: ink in `02`, bars in `03`).
- **R4 met.** `held/01-pre` matches the table exactly (struck eye "Records and season stats hidden" · Show, doors). `held/04-live`:
  Projected score, then the hatched "Game stats", with no control and no doors. Season rows say "a game". Behind (`11`): reached counts only.
- **R5 met.** View team stats opens in place and reverses to Hide (`02`). The doors open a sheet named to match (`03`). The white rule
  is on yours only (`01-pre`, `06-final`), with no dot on Stats (`09`).

## Casey's five seconds, as the frames support them
- **Before kickoff** (`01-pre`): "Giants likely, 59 to 41, about 23-20." The sides come from position and the doors, not colour. Today's says the same.
- **Held before** (`held/01-pre`): "Giants likely, about 23-20; the season's hidden, Show brings it."
- **Live** (`04-live`, `09`): "Eagles up 7-3, heading for about 26-20, more yards." Today's: "On pace 26-20 but projected 23-21: which?"
- **Final** (`06-final`): "Bills won 27-24, beating their projected 22; the Chiefs were projected 26." Today's frame is a held final.
- **Held after kickoff** (`held/04-live`): "It's on; Eagles were expected to win 23-21; the game's covered."
- **Behind, at kickoff** (`11`): "0 yards each." It doesn't say who's likely. No frame shows the behind-with-plays target ("Jets up 3-0").

## Findings
**P0.** 1. **"Projected" means two things on one live screen** (L2/L3, R3; A2 was not carried through). More picks says "Projected 44 ·
on pace for 46" and "On pace for Eagles 14, Jets 10", while the panel says "Projected final 26-20". That's the round's own named
failure, one section down. Fix: More picks live says "Projected final 46 · 44 at kickoff" and "Projected Eagles 14, Jets 10", and "on
pace" leaves the app (Reber & Schwarz 1999; Clark 2013).

**P1.** 2. **Same-hue matchups flatten the split** (R2). Fix: a clash rule. When the two primaries are near (small ΔE, the same hue
family), the away side takes its alternate colour (Cowboys silver, Eagles black or silver), in the bars and hero alike (Bujack 2022;
Wertheimer 1923: like colours group as one bar).
3. **Opened fewer-is-better rows contradict their ink.** Fix: split those rows' bars by the other side's figure so the longer bar is the
better side, as ink says. Do it on every such row, or draw none (Reber & Schwarz 1999).
4. **Giveaways sit under DEFENSE** (Intent's structure): "Turnovers a game" (`02`), then "Interceptions thrown", "Fumbles lost" and
"Sacked" (`05`, `07`), next to the head's Takeaways. Fix: Offense gets "Giveaways a game"; Defense keeps takeaways, sacks and
interceptions (Clark 2013: a heading predicts its rows).
5. **Behind at kickoff has no Row 1** (`11`): no line score and no forecast, just 0-0 empty tracks. Fix: with no plays reached, Row 1 is
the forecast at your moment (the pre-game Projected score, as `held/04-live` draws it) under a dashed line score. Then shoot a stand-in
with plays.

**P2.** 6. **Tiny counts draw a rout:** Takeaways 1-0 (`04`, `09`) and 4th down 0-1 (`07`) are whole bars. Fix: draw one pip per event
when both sides are under 3 (Clark 2013). 7. **41% sits in full ink beside 59%** (`01-pre`), unlike every other trailing figure: mute it.
8. **The head is over budget:** trim it to ≤84 px with 20 px marks. 9. **The covered row is a dead tap** (`held/04-live`): a tap flashes
or scrolls to the screen's one Show the score, never a second Show (practitioner observation; human guards). 10. **The story misleads
twice.** Whole-page frames (`02`, `05`, `07`) show rows below the first viewport without bars: the draw-in fires on view, and `03`
shows they draw. Re-shoot at rest. `before/06-final` is a held final, so re-shoot or caption it.

**Unverified:** before kickoff, on landing, whether More picks' head and first row show whole. Also the injured-first sheet (no injuries
in the stand-in) and behind with plays reached.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
