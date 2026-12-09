# Round e3r: the check, and the one batch of fixes

The round's one check: Perception-First Design's evaluate (e3r-check-pfd.md) and Impeccable's critique (e3r-check-impeccable.md),
each once, on the six E3 seasons replayed on the built screens (.ui-atlas/e2e/play-r1/), 390 × 844. Then one batch of fixes, and
the six replayed again as the confirming look (.ui-atlas/e2e/play/). Objective checks on the check run: every mark passes in all six
but the first mark's standings (16 lines: the driver read the grid's face initial into the name, "TYou"; fixed in the driver), and
three browser moves (a page load aborted once; the strip sent a replacement to the move's classic link twice: fixed, below).

## Fixed in the batch

| Finding (who raised it) | Screen | Fix |
|---|---|---|
| Six yellows when a move is due (Impeccable P1) | the game page | Cards on the grey edge, the lock line in the ink, open spots grey; one yellow: the lineup's button when the bench can fill a spot now, else Replace |
| Waivers said "in for Ep 12" where the game page said Ep 13 (both) | Waivers, the game page | One sentence for both (`claimPlays`): at your own pace your next lineup, together the next to air or the one after; a non-breaking "·" so a line never starts with it |
| "Ep 10Ep 11" ran together; "+10.5" clipped; six white best cells (Impeccable P1) | standings grid | Bare numbers once five columns show; long numbers a step smaller; the name column capped at 108 px; the best on the grey lift with a bone edge |
| Reveal above the move it would lock (both) | Tonight, a seat behind | Reveal steps back from the white plate while the strip has a move due |
| "Set your lineup" for a seat behind, whatever its state (PFD) | Tonight's strip | The same forms as everyone's (`lineupStrip`): the starters named, or "2 of 3 starting" |
| The strip's replacement opened the classic page (the check run's browser moves) | Tonight's strip | Opens Waivers for that game |
| Three yellow ticks beside the yellow Save; "0 pts" and "Best lately" before anything scored (both) | the lineup sheet | Ticks on the grey lift with a bone ring; before results: "Plays Ep 1", no "last 5", no Best lately; from the strip, the sheet is titled by the move ("Your lineup for Ep 8") |
| Lost points in red (Impeccable P2, the Red Is For Leaving Rule) | the reveal's lineup, Final's chart | Muted number and bar; the worst night a hollow ring |
| The lineup slide's headline a third of the way down (both) | the reveal | The slide sits at the top; reasons each said once ("Finalist" beside "Finalist with no jury votes" goes) |
| Finale out slide: every card "On your team"; 3 + 1 (both) | the reveal | The tag only when the team is mixed; four finalists 2 × 2 |
| Solo's finished card led with "You finished it" (PFD) | Tonight | The points are the headline, the best-lineup % under it |
| The privacy line ran three lines (Impeccable P3) | Tonight's finished card | "Hidden from Fan and Drive-by until they finish." |
| "Episode 10" here, "Ep 10" there; two phrasings of the claim fallback (both) | finished card, Waivers | One form each |
| The draft reveal's faces small over an empty screen (Impeccable P2) | the draft reveal, solo | Three across, the names larger |
| "4 of 4 in · Everyone's in" (PFD) | the game page before results | "4 of 4 in · Everyone's in · scoring starts with Ep 1" |
| The solo legend broke mid-phrase; best night said twice (both) | solo's Final | Two lines by meaning; best night once (the season's best) |
| "You won Fantasy league." (own look) | the reveal's end | "You won." in the caption size |

## Open, listed and not chased

- **Tonight's order** (PFD minor): the spec puts the strip under the ruler, above the episode card; today the Start card sits between
  them on the first mark. A structural change to Tonight for its own step.
- **The ruler's stacked faces** (Impeccable P2): four at one tick still stack with a "+1"; neighbours overlap at the end. Its own fix
  in progress.tsx's Ruler.
- **The selected pill tab is a white plate** (Impeccable P3): app-wide; for the user (the grey lift, or pill tabs as an exception).
- **"Won by · led since · best night" also in the chart** (Impeccable P2): kept: the spec asks how the champion won for every seat;
  the chart is your season, the line theirs.
- **Before results, the grid keeps a PTS column of 0s** (PFD minor).
- **94 font sizes off the type ramp in reveal.tsx; one overshoot easing** (the detector): pre-existing; a type pass of the reveal.
- **The waiver pick sheet's range slider** (Impeccable P2): only two candidates fit above Save.
- **Strict's end-of-episode recap** (the spec, deferred): needs a rule for when a strict seat has watched.
