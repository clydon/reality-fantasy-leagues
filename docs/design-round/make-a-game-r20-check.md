# Make a game, polished: the check (step 4)

2026-12-04, on the built screens at 390 (`walkthrough.js --world=watch`, the `w-story-make` scenario and round 19's, re-walked). One
look against the first-view requirements R1 to R5 (make-a-game-r20-first-view.md) and Impeccable's critique heuristics (hierarchy,
states, copy, one accent per screen), done in this session rather than by invoking the PFD evaluate and Impeccable critique skills a
second time. Then one batch of fixes, then one confirming walk.

## Found, and fixed in the batch

| Where | Finding | Fix |
| --- | --- | --- |
| The chat's call line | "Answer ↑" on a call you're not in, long after it closed (nothing read for a call you're not in says it's open) | Answer only while the strip holds the card (yours, or made in the last 3 minutes at your moment); else "See it" |
| The chat's call line | The question cut to one line ("How does the next drive e…") | Two lines |
| The chat's call line, decided | "✕ Field goal" read as "not a field goal" | What happened first, then how you did: "Field goal · you missed"; right, "✓ Field goal" in green |
| Your pick, slow network | A faint empty block where the list goes (SportPick's own wait on the numbers) | Six row shapes in bg-secondary where the list will be |
| Your pick | Its foot sat mid-sheet under a short list | The foot at the sheet's bottom (the view fills the sheet) |
| A call's setup | Its foot still said the old rule line, repeating the line under the preview | Gone from the foot for a call |
| Your pick | "closes the 2nd-half kickoff" (lost its "at"); "Cooks's your pick" | "closes at the 2nd-half kickoff"; "Your pick: Cooks (was Knight)" |
| The drive square | "TURNOVER" touched the square's edge | Tighter columns, 12.5 px words |

## Held up

- R1/R2: every setup's Start it and Your pick's Done sit at the bottom edge; the toast rises above them.
- R3: one answerable card (the strip's); the chat's line is a different shape and brings the card into view.
- R4: a tap is the pick; a second tap on your own pick or answer changes nothing.
- R5: the drive's result showed 3 s after the drive ended (round 19: up to ~30 s); Skip to live asks first and Stay keeps her clock.

## Open (listed, not chased)

- The menu's For now leaves the lower third of its tall sheet empty under four squares (the sheet keeps one height so its views
  don't jump). A choice for the user if it reads as unfinished.
- "Nothing here says who's likelier, so here's everyone by name." stays above a pick with no numbers (SportPick, shared with every
  pick; the stand-in world has no player numbers).
- A 404 in the console when Start's Undo lands while the new call's read is on its way (the read of a game just undone). Harmless.
- The chat's stamp on a call after the replay jumped ahead reads the jump's time (the stand-in's clock, not the app's).
