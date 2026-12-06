# Your team, as one control: the check

**The user's review (2026-12-05): "Looks great".** Approved as built, so Make it shared stays at the count. Guillotine's words
(BACKLOG 410) are still open.

Step 4 of docs/DESIGN-PROCESS.md, 2026-12-05. One reviewer ran Impeccable's critique and PFD's evaluation once each, on the first
build's renders at 390 (four games on the setup screen, and Describe's answer). Then one batch of fixes and one confirming run:
`scripts/dev-test/check-team-control.js` (Outlast, Guillotine, Fantasy league, Best ball: all pass) and
`scripts/dev-test/check-describe-choice.js` (all four rows: all pass), with no words over words in any frame.

## Scores, first build

- **Impeccable:** 26/40 (Acceptable). The detector found 5 advisory font sizes in the new file (14 px), all the app's common size.
- **PFD:** 60/100 (L0 68 · L1 56 · L2 62 · L3 50 · L4 58).
  - R1 (one question, one object) was met.
  - R2 to R5 were each partly met.

## Findings, ranked, and what the batch did

1. **[P1] A way to score showed a number its tap didn't give** ("Your best 4 count" gave 3). Fixed: a way's number and its switch
   come from one value (one less than the team when switching from everyone counting; otherwise how many score now). The check
   now fails any way whose number isn't what it starts with.
2. **[P1] The ways weren't the engine's.**
   - The engine's verdicts:
     - A game scored by place (Outlast, Reverse draft, Out of a hat, Traitors, Bounty) counts everyone; our check refuses the
       other two ways.
     - One scored by moments has no "everyone counts" except "your best N of N". That's Guillotine's base, which read as "best 3
       of 3".
   - The control, as built first, offered all three ways to every game (the catalog's own segment still does: BACKLOG 412).
   - Fixed: every way and every stop is asked of our check.
     - A game scored by place shows one line: "They all count".
     - A game scored by moments counts everyone as its best N of N.
     - A number stops where the game would fail (a bench past 6, starters past 8, a place-scored team past 10). A shared team
       stops at the cast.
3. **[P1] "Let two of you share" also made a draft by turns private, and said neither.** Fixed:
   - The control calls it **Make it shared**, the engine's own words.
   - The button says what it does: "Anyone can have the same castaway; everyone drafts in private."
   - Its toast says it again and has Undo.
   - Once shared, the line keeps saying it.
   - The tap past the limit now dims the + and nudges it, lights the line and tells a screen reader why. The quiet toast that
     pointed "below" is gone.
4. **[P1] The setup screen didn't open on the team** (two ticked squares led it, and tapping the draft's square took the team
   away). Fixed: Your team opens on the control. The row's other changes follow under a hairline, and the "How many" square is
   gone.
5. **[P1] A screen reader never heard the team.** Fixed:
   - Only the people are hidden. The sentence is the live region.
   - The steppers are named ("More castaways each", "Fewer that play").
   - The ways move with the arrow keys (roving focus).
   - Focus lands on the sentence after Make it shared.
6. **[P2] The drawing read as tappable chips, and best and choose drew the same.** Fixed:
   - The gallery's bust, no boxes; the scorers in bone.
   - A lineup stands on a band with the bench apart. The best few are spread along the team.
7. **[P2] On Describe the question was taller than its window, with three headings for one question.** Fixed:
   - The ask fits on one line ("How many each, and who scores?").
   - The group's heading is for screen readers only.
   - The ways' group drops its fill inside the panel.
8. **[P2] Picking a way grew its row.** First fix: the number moved to a row of the group. The confirming render showed it then
   read as the row above's (with "Your best 3" chosen, it sat under "You choose"). Fixed again: it sits under the group, named for
   the way chosen. Rows never change size.
9. **[P2] Words.** Fixed:
   - Each way is a title, then its weekly ask: "Nothing to do each week", "Pick your 3 before each episode".
   - The missed-week safety net is said only for "You choose", under the group.
   - The cast's line names its people ("13 castaways still in").
   - The sentence breaks at its dot.
10. **[P2] Smaller.** Fixed:
    - Touch targets are all 44 px.
    - A smaller team that cuts how many score gives the number back when the team grows again.
    - Ids are unique (useId).
    - A stray doc comment is moved.
    - A change square's text is held to three lines (a long "why" pushed the draft's name out of view).

## Left open

- **The row's other changes** (the picking family's round, BACKLOG 409):
  - How the draft runs is always on, yet shown as a ticked square.
  - A dashed square's why is in the engine's words.
  - Sharing can be changed in two places.
- **Guillotine's words and its game disagree** (BACKLOG 410).
- **The catalog's own "Who scores" segment** still offers the ways our check refuses, to anything else that sets it (an AI's
  order, Make it…). The team control asks our check (BACKLOG 412).
- **Not rendered this round** (BACKLOG 411):
  - Late in a season, with few still in.
  - A team past eight.
  - Studio (light).
  - Describe's team question on a draft nobody shares.
- The advisory 13, 14 and 17 px sizes are off DESIGN.md's ramp across the app: a design-system call.
- **For the user (the review's question):**
  - The way past the cast's limit. Built as the spec has it: Make it shared at the count, said in full, with Undo.
  - Both reviews leaned instead to stopping the count at the cast and leaving sharing to How the draft runs, so the team control
    never changes the draft.
- **Moved from the spec, on the review's perception call:** the spec had how many score inside each way ("not a second stepper
  below it"). In the group's rows it read as the wrong way's. It's now under the group, named for the way chosen, and its number
  is still in that way's title.
