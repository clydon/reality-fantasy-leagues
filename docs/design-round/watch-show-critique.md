# The show watch along in Prime Time: Impeccable's critique (session 11)

DEGRADED: single-context. The design review sub-agent had not returned at hand-off, so the parent reviewed the 390 px frames
(`.ui-atlas/stories/watch-show/after/w-alex/` 01-12 and 15, `w-riley/02-aired`, `before/w-alex/`) and the code itself. The detector
ran in its own sub-agent. Targets: `src/new/show/watch-along.tsx`, `src/new/show/score-typed.tsx`, `src/new/ui/live-chat.tsx`.

## Score: 26/40 (Acceptable, the top of the band)

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | System status | 3 | Clock, state tag, Saving..., toasts all clear; the pill says "next: Reward" after Immunity's scored |
| 2 | Real world | 2 | Carry on jumps 7 minutes past where you left; "AIRED 3 H 1 MIN AGO" |
| 3 | Control and freedom | 3 | Undo on every save, Close, Keep watching, Change |
| 4 | Consistency | 2 | Round head buttons vs a square start Close; two Undo surfaces; 12 px rows beside 3 px parts |
| 5 | Error prevention | 2 | The yellow Start locks a game with nothing set; two sure reads make two yellows |
| 6 | Recognition | 3 | Faces, tribe edges and the show's words on every read-back |
| 7 | Efficiency | 3 | Typed shorthand plus chips, Enter saves only a sure read, digits-only time |
| 8 | Minimalist | 3 | The title card is spare and strong; the watching top is a heavy stack |
| 9 | Error recovery | 3 | "Nothing to score in that" offers Say it in the chat; "Who?" has no action |
| 10 | Help | 2 | The lightning icon and the green "Your clock" dot are never said |

Design specificity: authored. The title card, the slanted state tag and the read-back cards are this product's broadcast package. Below
the head, the watching screen is still generic rounded-card chrome. Detector: `impeccable detect --json` over the three files exited 0 with
no findings (clean with `--no-config` too); it reads source by regex, so it says nothing about renders. The browser overlay was skipped
because the target needs sign-in.

## What works

- **The start as the show's title card** (01, 02, 11, 12): the art in full colour, EPISODE 6 at 48 px, the state as one forward-cut tag
  (Live Red with its dot only when on air), and one yellow whose words are its outcome ("Start at 8:00 PM", "Join live · 7:30 in").
  Today's version had a dim sheet and "Start Episode 6" for three different things.
- **Score it, typed reads like a broadcast lower third** (05-08): who as faces with the tribe's edge, what in the show's words in condensed
  caps, one button. Unsure splits into two equal choices with no yellow, a note is plain, and every save is timed at 0:04, when it opened.
- **The end puts your place in the ink** (15): the yellow places and the 15-word draft sentence are gone; one connected panel, a quiet
  "Couch draft · final by noon" tag, one yellow. The locks show picks as cast photos with tribe edges (riley 02).

## Findings, by severity

1. **[P1] The yellow Start locks an empty pick** (riley 02-aired; `StartPanel`, watch-along.tsx 2236-2266). Pool Party says "Nothing
   set yet" and offers SET IT as the same quiet small action as CHANGE, while Start from 0:00 holds the yellow. One tap locks the night with
   no pick and puts the 5-in-a-row streak at risk. Fix: when a lock has nothing set, that row leads the panel and takes the move (the
   yellow says "Set Pool Party's pick"; Start goes optional), or at least the chyron-line due dot on the row and Start saying
   "Start · Pool Party locks empty".
2. **[P1] Back in: Carry on doesn't say where it takes you** (10-back; `BackChoices`, 2299-2361). The tag says "You left at 12:07"
   while the yellow, "Carry on · As if you never paused", jumps to 12:14. A person whose TV is paused at 12:07 taps it and is 7 minutes
   ahead. The three ways in are also three different looks (a yellow slab, a panel with a field, an outline), not the one connected group
   the spec asks for. Fix: say it ("Carry on at 12:14 · your clock kept going"), or make Pick up at 12:07 the yellow when the person
   paused; put all three on one panel with hairlines.
3. **[P1] Two sure reads make two yellows** (score-typed.tsx 202: every sure card is `bg-chyron`). The spec's "two in one line: two
   cards" ("Devin won reward, Cristian won immunity") puts two yellow Score it buttons on screen. This breaks the One Move Rule. Fix: the
   first sure card keeps the yellow and the others go optional, or one yellow "Score both" under the cards.
4. **[P2] The watching screen isn't squared yet** (03-09). The Score it pill is `rounded-[12px]` with no forward cut (live-view.tsx
   266), unlike Watch along's 12 px slant. The head's Close, Pause and Ad break are circles (watch-along.tsx 1565, 1595, 1599) while the
   start's Close is square glass. The stack rows stay at 12 px (ui/fold.tsx 217, 224, 291; the spec asked 4 px), and so do the cast rail
   (live-cast-card.tsx 123) and the landed plate (watch-along.tsx 1852). Fix: 3 to 4 px everywhere, the pill cut on the forward slant,
   and the head's buttons square like the start's.
5. **[P2] The stage chips mark "next" in yellow and don't read as buttons** (04-score; score-stages.tsx 100-103). Reward is outlined
   in chyron-line with "next" in yellow. Immunity, Vote out and Other look like plain text, and the four chips are separate tiles. Fix: the
   next stage takes the chosen lift with the ink's top rule, and all four sit on one connected panel with hairlines. No yellow.
6. **[P2] One kind of save, two Undo surfaces** (08 vs watch-along.tsx 1852-1875). A note lands in the shared toast (tag cut, ink Undo).
   A score lands in a bespoke plate with a 12 px radius, a hard-coded shadow and a `#121018` pill Undo in `text-white`. Fix: send both
   through `ui/toast`.
7. **[P2] Red and yellow off their meaning** (live-view.tsx 268; watch-along.tsx 1595). Waiting calls show as a Live Red badge on the
   pill, but due is the chyron-line dot. A pressed Ad break is a yellow fill next to the yellow pill, so ads put two yellows on screen.
   Fix: make the badge the due dot and Ad break's pressed state the chosen lift.
8. **[P2] Tonight's row loses its words and its stages** (09-later). "Aaliyah won the Immunity chall..." is cut off. Reward and Vote out
   disappear once one stage is scored, while the pill still says "next: Reward". Fix: give the moment two lines and keep the unscored
   stages as chips after the scored rows.
9. **[P3] Smaller things.** The tag says "AIRED 3 H 1 MIN AGO" (`awayText`, 2283), better as "Aired 3 hours ago". On the end screen,
   Back to Tonight is 10 px short of the rows' edge (the empty `auto` column of `grid-cols-[1fr_auto]`, 2576), and "No pick tonight"
   sits beside "5 in a row" as if one undid the other. A chat stamp's "0" shows at the toast's left edge (08). Fields focus to a white
   outline (score-typed.tsx 140, watch-along.tsx 2341), though DESIGN gives a focused field a chyron-line border with a halo. The
   head lacks the show-name kicker the spec asked for. The couch plates lack the brief's 3 px edge (live-chat.tsx 282). "Your clock"
   uses win green for running.

## DESIGN.md named rules broken

- **One Move:** two sure read-backs (finding 3); Ad break pressed plus the pill (7); the "next" chip in yellow (5).
- **Red Is For Leaving:** the pill's waiting-calls badge (7).
- **No White Blocks:** the stack row's "mine" status is a white fill and Just now a white chip (ui/fold.tsx 342, 173), inside the
  watch along.
- **Forward Lean and corners:** the pill has no cut and a 12 px radius; the rows, the rail and the landed plate are 12 px; the head's
  buttons are round (4).
- **Connected Group:** the back-in ways (2); the stage chips (5).
- **Motion:** `fold-pop` overshoots (a bounce) and the fold animates `grid-template-rows` (ui/fold.tsx 173, 217). DESIGN allows only
  transform and opacity, with no bounce.
- **No hard-coded shadows or inks:** the landed plate's shadow, `#121018` and `text-white` (6); the badge's `text-white` (7).

Questions skipped: run as a sub-agent with no user to ask; the caller relays the findings.
