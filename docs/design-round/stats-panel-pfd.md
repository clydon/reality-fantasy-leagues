# The stats panel and the watch along's Stats tab: first-view requirements (PFD, step 2)

`perception-first-design:solve` on [the brief](stats-panel-brief.md) and [Intent's spec](stats-panel-intent.md), run once; Intent owns
structure and rank, this the first view and load. At 390 x 844: hero 214 px; a split-bar row about 52 px (`before/t-alex/04-live.png`);
the watch along's top pane about 390 px, about 318 readable under Plays · Stats and above the seam's 28 px fade. [Round 2](matchup-r2-first-view.md) stands.

**The problem.** In a glance, the TV the main task, two readers meet one panel in seven states on two surfaces. Casey must say who's
likely to win, who's winning or how it went from bars, never a box score; Alex must reach every number in one tap. Today's live panel
stacks five bars under a line score, two of them forecasts that can contradict the score (a 3-3 tie reading 26-20).

## The layers, bottom up

**L0 Cognitive load.** About four chunks at once, fewer in a glance away from the TV. Today: a line score and five bars, two near-twins
(Projected, On pace), 20 figures. **R1.** The first view is one head, three rows and one control: 20 figures and 20 words at most, each
label one line of 18 characters or fewer, no sentence; head, rows and control in 300 px, so the Stats tab holds them whole. Season
figures on the rows, a second forecast and leaders stay out. **Citations:** Cowan (2010) for about four chunks; Sweller (1988) for
repeats as extraneous load.

**L1 First impression.** The 50 ms gist classifies before anything is read; colour and length pop out before digits. A digit grid on
top classifies the panel as a fan's box score and casey leaves before the bars. **R2.** The strongest mass is a coloured split (the
lead split before kickoff, Row 1's bar live and at the final). A head table is quieter than the bars: 84 px or less, hairlines,
17 px figures, unplayed as muted dashes, the total the only full-ink pair, two 20 px marks its only colour. No yellow, fill or badge.
**Citations:** Leder et al. (2004) for a classification stage that fails on its own; Treisman & Gelade (1980) for colour and length.

**L2 Processing fluency.** One form, one meaning, a row's cues agreeing. Turnovers gives the longer bar to the team that lost the ball
while its ink marks the other better; "On pace" names the rate so far but shows a blend. **R3.** In the first view the longer bar,
the full-ink number and the better side are one side; a fewer-is-better stat becomes its positive twin or stays out. One noun a stat in
every state, the season form adding only "a game"; one forecast word ("Projected") before, during and after; a control mirrors its
reverse; away left and top, home right and bottom, as the hero. **Citations:** Reber & Schwarz (1999) for easy reads feeling true;
Spence (2011) for every cue telling one story.

**L3 Perception bias.** Predictions run first: a longer bar is winning, a number before kickoff is this game's, a blank is loading.
**R4.** Nothing reads as a result not chosen: a season row says "a game", a forecast says "Projected", a held row is the app's held form
(struck eye, its noun, the still hatch), never a blank, shimmer or blur; behind on your clock, no OT column or box-only row before you
reach it. **Citations:** Clark (2013) for prediction errors firing attention; Seckler et al. (2015) for trust as a perceptual output.

**L4 Decision architecture.** Build the trail; one way to do one thing. Today the rest and the injured sit in Mores. **R5.** One tap to
every team number (a down arrow, in place) and one to a team's players (two doors at the foot, mark and name, a right arrow, in the
sides' order). Held, the only control is the screen's one Show. No yellow, nudge or dot on Stats; your pick marks only your door (the
white rule). **Citations:** Hertwig & Erev (2009) for showing over telling; Thaler & Sunstein (2008) for the easiest path deciding.

**Intent's spec against R1-R5:** meets R1, R4 (its spoiler rules are complete) and R5; misses R3 (Turnovers' polarity, On pace's word);
leaves R2 open. **The gap:** a fan's table and a non-fan's bars in one first view. A quiet table and loud bars do it: Alex reads top-down
by intent, casey's eye lands on colour.

## First view, state by state (once the panel is reached, in the eye's order)

| State | In view | Never in view | Casey's five seconds |
|---|---|---|---|
| Before kickoff, shown (matchup, no heading: where Who's favoured sits) | Chance to win (lead split) → Projected score → Total yards a game → Takeaways a game → More team stats ⌄ → the two doors | Records, the last five, leaders, injuries, the last meeting, odds or a total, an open fold | "Giants are likely, 62 to 38, about 24-21." |
| Before kickoff, records held | Chance → Projected score → the held row and its Show → the doors | Any season figure, More team stats (after the Show), a second Show | "Giants likely, about 24-21; the season's hidden, Show brings it." |
| Live, shown (matchup after the last play, heading "Team stats") | Line score (quiet) → Projected final → Total yards → Takeaways → More team stats → doors at the edge | The pre-game Projected score, season figures on rows, leaders (after the doors), passing and rushing rows | "Jets up 10-7, heading for about 26-20, gaining more yards." |
| Final, shown (matchup, after More picks' outcomes) | Line score, the winner's total in full ink → Final score with each projection → Total yards → Takeaways → More team stats → Game leaders (one row) → doors | Projected final, leaders unfolded, a tick or lit bar for the winner (the hero says it) | "Giants won 27-20, more than the 24 expected, and out-gained them." |
| Held after kickoff (matchup) | Projected score → one covered row, no control | The line score, any game figure, doors, leaders, a Show of its own | "It's started; Giants were expected to win 24-21; the game's covered." |
| Watch along, Stats at live | As Live, no heading (the tab names it); head, rows and control whole in about 318 px, the doors cut by the fade | As Live; a dot on Stats when numbers change | As Live |
| Watch along, Stats behind | Line score to your moment (the quarter you're in so far, the rest dashed) → Projected final at your moment → yards and Takeaways from the plays reached → More team stats | Live box figures, an OT column or box-only row before reached, a "you're behind" line (the clock says it) | "At my point, Jets up 3-0 in the 1st, heading for about 24-20." |

**On landing.** Before kickoff the whole panel (about 320 px) sits under the pair's line, moving More picks' head from about 390 to
about 640 px: its head and first row must still show whole (this moves round 2's R6). Live, the edge cuts through the panel's head,
never a clean gap. The part draws no heading; the matchup gives it "Team stats" live and final, where it's reached past other sections.

## Each row's words
- **Labels**, centred, 13 px muted, sentence case, one line between three-digit numbers. Before: "Chance to win" (the ends say "each
  team's"), "Projected score", "Total yards a game", "Takeaways a game". Live: "Projected final", "Total yards", "Takeaways".
- **A season row says "a game"**, always (a rate keeps its %), one decimal where two would round alike (1.4 · 0.9).
- **Live Row 1, "Projected final":** so far plus the projection for the time left, updated, as fantasy apps' live "projected" is.
- **The final's Row 1:** centre "Final score"; each end the score (`type-num` 18, the winner's full ink), "projected 24" under it in
  13 px muted, mirrored right; the bar split by the score. The outcome first, the user's "Projected 24 · Scored 27" as its context
  (read aloud: "Giants scored 27, projected 24").
- **The control:** "More team stats" ⌄, open "Fewer team stats" ⌃ (A4). **The doors:** mark, short name in condensed caps, "players"
  in body type, a right arrow: "GIANTS players", "COMMANDERS players" (about 160 px, fits a half); not "roster", not "View".
- **Held, before kickoff:** struck eye · "Records and season stats hidden" · Show › (one line at 14 px). **Covered, after kickoff:**
  struck eye · "Game stats" over the still hatch, no button.

## Load and the sweat's path
Figures: before 8; live up to 16 (line score 10, rows 6); final up to 18, 20 with overtime. Words: before 19, live 14, final 18. The
line score helps casey as a gauge (dashes say how much is left) and at the final as the story by quarter, skippable whole; it hurts as
the first block classified (R2's quiet table answers it) and as the score's third showing (the total stays: a fan reads to the end).
**Alex, live:** line score, three bars, More team stats (1 tap: Offense, Defense, Discipline, each game figure over its season's) →
GIANTS players (1 tap: Out first, then this game's lines) → a player (last five against his average) → "Back to the Giants". Every
team number 1 tap, a player's game 1, his season 2. In the watch along the same at his moment, the tab kept through the visit.

## Advice to Intent (PFD wins on first view and load only; the structure is Intent's)
- **A1. Row 3 Takeaways, not Turnovers** (the same counts from the other side; ESPN's season read has takeaways). Turnovers' longer bar
  goes to the team that lost the ball, so casey reads the worse team as on top, and ink and bar disagree. Keeping the fans' word is
  the user's named choice, with the first view's one reversed bar.
- **A2. "Projected final", not "On pace to score".** On pace means the rate so far carried on; the row is a blend and can contradict the
  score above it. More picks' "on pace for" (asks.tsx, the same onPace) follows, or two words mean one thing.
- **A3.** Total yards, before and after, and the line score as the head live and final: agreed (the line score on R2's condition).
- **A4. "More team stats" over "View team stats":** the rows already are team stats, and "View" doesn't mirror "Fewer". The
  reference's word kept: a named choice.
- **A5. Basketball's "Allowed a game"** is fewer-is-better (A1's problem): "Points a game" alone there, unless a positive twin exists.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
