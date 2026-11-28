# Round 2b, the live view uncluttered: the check

One check on the mock (`.impeccable/mocks/casual-r2b/`): PFD's evaluation and Impeccable's design review, independently; one
batch of fixes; one confirming look. Reports (local): `.ui-atlas/stories/casual-r2b/check/pfd.md`, `critique.md`.

| Read | Round 2 | Round 2b |
| --- | --- | --- |
| PFD evaluate, /100 | 54 | 73 |
| Impeccable design review, /40 | 24 | 27 |

## Fixed in the one batch

| Finding | Fix |
| --- | --- |
| Race faces collided (five looked like three; the leader's value covered) | By points, never closer than 30 px; ties side by side; only the leader and you labelled; your +n flashes |
| A number moved with no cause (Sam, on Jelly's votes) | A friend's line names whose points moved (+1.5 and their face) |
| Undo vanished after its pill | Every line of yours keeps ⋯; the fresh line shows +2.0 beside a lighter Undo |
| The climb blanked the number for 700 ms; the chyron covered the card's name and Draft | The old place rolls out as the new rolls in; the chyron crosses the header at 1 s |
| The next game's peek was a sliver; no Bingo | Cards 306 px, a readable peek; a Bingo card |
| "of 5" gone; Draft didn't look tappable | "pts · of 5"; Draft carries an info mark |
| Before 8:00: a Live dot, two countdowns, a wrapping button | "Starts soon", the start time in the header, "Score it · opens at 8:00 PM" |
| Catching up had two React buttons | One |
| The Synced toast covered the card's title | At the thumb |
| The score sheet's Advantage cut off | Four equal moments |
| A line's points under another game's card | Dropped there |

The confirming look caught the race wider than the narrower card, the chyron framed by the swipe track (a transform), and a
sliver of chyron left in the end state. Fixed.

## Open

- Results fold after five; the first view at 14:20 has room to spare (one result so far). It fills as the night does.
- Tribe tiles as full colour fills (Toka's is close to the app's yellow): a choice for the user.
- The detector's 18 advisories are the inherited Round 1b sheet's off-scale sizes and radii, none in this surface.

## The chart of the night: its own check

The user found the dot strip uninspired; its replacement, a step chart, had one check. PFD 72/100 (the dot strip 56);
Impeccable "a clear step up", not yet shippable (reports: `check/worm-pfd.md`, `worm-critique.md`).

| Finding | Fix |
| --- | --- |
| Steps at clock time: the newest result landed on the right edge, so its draw-in showed 2 px; early empty time filled half | A step per result, spaced evenly, then a short run to now |
| The step didn't draw | The last riser and run are their own path and draw themselves (600 ms), the dot pops at the tip |
| Ties: offset lines made a rainbow fringe; labels collided | No offsets; one label per score, faces stacked |
| The level state broke | All five faces on the flat line, "All five level" |
| Who leads by how much needed arithmetic | One line under the chart: "Jordan leads · you're 0.5 behind" |
| The player you're chasing barely showed | Drawn at full strength |
| The ping never stopped | Three after a change, then rest |
| You were orange, then teal when final | Yellow throughout |
| Ticks carried nothing | R, I, T under each step (to open its result, when built) |
| No text equivalent | A ranked list for screen readers |
