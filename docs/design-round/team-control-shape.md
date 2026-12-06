# Your team, as one control: the build (D4b round 1)

Step 3 of docs/DESIGN-PROCESS.md (Impeccable: craft and code), on [team-control-spec.md](team-control-spec.md) and
[team-control-first-view.md](team-control-first-view.md). 2026-12-05. Built in `src/new/couch/gallery-bold/team-control.tsx`;
used by Describe's "left open" and the setup screen's Your team (bold-sheet.tsx `LeftOpen`, `ChangeBody`, `teamWiring`).
Operate mode, Night first, Lower Third (DESIGN.md), 390 first. As it stands after the round's check and its one batch of fixes
([team-control-check.md](team-control-check.md)).

## The pieces, top to bottom

- **The team, drawn.** A person for each pick: the gallery's own bust (icons.tsx `bust`, the Fantasy league pictogram's), no
  box, so it reads as a picture and never as chips to tap. The ones that score are bone, the rest at 30%.
  - A lineup you set stands together on a 3 px bone band, the bench apart after a gap.
  - Your best few are lit spread along the team: whoever scores most, wherever they are.
  - When they all count, every person is lit.
  - Sizes step down past 8 and 11 people so 14 fit at 390.
- **The sentence**, 17 px semibold: the control's readout and its screen reader's live region ("5 castaways each · you choose 3 to
  play each week"). It breaks at its dot, the second half kept whole. The Your team row says the same sentence (`teamLine`).
- **How many each:** the gallery's stepper (ControlView's: 44 px squares on the ground, the condensed numeral at 22 px). Under it,
  the cast's line in 14 px muted ("13 castaways still in for 4 of you: up to 3 each when nobody shares").
  - At the limit, the line turns to foreground and + dims to 35%. It's still reached and heard (aria-disabled).
  - A tap there gives the app's nudge (press and back), lights the line (`team-flash`, a colour, not a movement) and tells a
    screen reader why.
  - Make it shared sits under the line: the app's optional button (an outline, never yellow), with what it does beside it.
- **Who scores each week:** one connected group (`GROUP`, `ROW` and `Radio`, moved to parts.tsx and shared with Describe's
  choice). The chosen row takes the grey lift with the bone radio, never a white block. Each row is its title, then its weekly ask
  in 13 px muted. Rows never change size.
- **How many count / play:** the way's number, under the group and named for the way chosen. As a row in the group it read as the
  row above's (the check's batch). Its note says what that way means each week: "Whoever scores most that week", or "Miss a
  week and your last lineup plays again".
- **One way only** (a game scored by place): "They all count · nothing to do each week" on one line, no radios.

## On Describe

The question names the control ("How many each, and who scores?", on one line), so "Who scores each week" becomes the radio
group's name for screen readers only. Inside the left-open panel, the ways' group keeps its outline but drops its fill (no box in a
box).

## On the setup screen

Your team opens on the control. The row's other changes (How the draft runs, prices, trading, keepers) follow under a hairline:
"The draft, and more for your team: each says what it changes." The "How many" square is gone; tapping the draft's square opens
its controls under it, and the team stays where it is. A square's text is held to three lines; the rest is said on a tap.

## What it rests on

- Every stop is our check's (`test`: a problem the game didn't already have). That covers ways it doesn't play, a bench past 6,
  starters past 8, a place-scored team past 10, and a shared team past the cast.
- The cast's limit is the one stop the control words itself, since it has a way past it.
- Make it shared is the draft's own setting (`draft.own`). Its toast says what it does and has Undo.
