# Check the results: the shape (Impeccable), and what the one review found

After [the journey](results-check-journey.md) (Intent) and [the first view](results-check-first-view.md) (PFD). Built:
`src/new/desk/results-check.tsx`, on the desk's Episode page. Frames: `.ui-atlas/stories/results-check/`
(`scripts/dev-test/story-results-check.js`).

## The brief

- **Job and audience.** A site admin on a phone, an episode already scored, something in it wrong. One tap to see what, one to
  put it right. Operate mode: scanning beats expression; the brand is in the details.
- **Direction.** Lower Third, Night, as the desk already is. One tall sheet, a title that is the answer (the tally, each number
  beside the sign its rows wear), a list read down its left column of marks, a foot that never moves with the one yellow.
- **Missed against Wrong without colour.** The word, the sign (plus, cross), the fill (hollow: not in the games yet; solid: in
  them now), the place (Wrong first). No red: red is for leaving and deleting (DESIGN.md).
- **Chosen.** A tick in an outlined box, never a white block; an unticked row dims to 60% and keeps its place.
- **Groups.** One connected panel a person: the face and name once, their rows under it. From the AI and Left alone are panels
  of their own, below. The AI's panel sits last, where its answer will land, so nothing above it moves.
- **States.** Checking (full height at once, the button's plate in place), found, only left alone, nothing to fix (a large
  tick, an outlined Done, no yellow), not there yet, couldn't check, no sources (the AI or by hand), names hidden (counts
  wearing the marks), a person, Who?, correcting, a stale fix.
- **Not built here** (PLAN-diy.md, "Check the results", Left): a stepper for counts, points on a person, See what moves, the
  check row's own Undo after the toast, "the episode itself".

## The review (step 4: PFD evaluate and Impeccable critique, once each, 2026-12-14)

Fixed in one batch:

1. The toast's Undo rose exactly where Correct was: a double tap would have undone the correction. The toast's Undo now takes
   no tap in its first half second (every toast, `src/new/ui/toast.tsx`).
2. Couldn't check showed the sources lit and a door to an empty Who?. Lit only with an answer; no door without one.
3. Tell players' line wrapped and the label jumped on the switch. The line is its own row, one line, a kept height.
4. The count beside the button narrowed it. The count has a kept line above; the button is always full width.
5. White tick boxes broke No White Blocks and outshone the Wrong tag. Ticked is an edge and a tick.
6. No mark on a person's rows. A row that will change wears its mark.
7. The sources were listed in two orders. One order everywhere, a name that starts small (survivoR) last.
8. "Reading" to "Checked against" moved the names. One word, "Against", in both.
9. An unticked row was too faint. 60%, and its empty box has a clear edge.
10. Who?'s names broke mid-word and tiles differed in height. The name under the face, tiles one height.
11. The foot is a raised panel (a hairline above it).
12. A row's label drops its bracketed gloss ("Voted with the majority"); the person's level keeps the full words.
13. The check row wears the tally's signs and holds one height.
14. "By you" is said once; the person's level doesn't repeat its subtitle; Nothing to fix names the sources once.
15. Type on the ramp (19, 16, 13).

Also from the walk: undoing a correction from History left the row saying "corrected" (the row now reads the page's own
History), and a tap in the first third of a second after the check lands doesn't press the button.

Open (not fixed, by choice or for later): the sources light together, not one by one (the check is one read); "Decided by
hand" names nobody; the frames for a stale fix and a failed correction aren't shot.
