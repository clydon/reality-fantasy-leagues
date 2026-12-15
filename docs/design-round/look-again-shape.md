# Look an episode up again: compare, then choose

The user, 2026-12-15, after a right answer was refused whole: "We can reuse the view that shows the corrections, discrepancies, not in
new results, in new results but not in old", then "I say we build it so we can properly include or exclude or changes things".
It joins two designs that stand: [episode-ask-shape.md](episode-ask-shape.md) (getting an episode from the show's page) and
[results-check-shape.md](results-check-shape.md) (the desk's check). Nothing new was drawn where one of them already had an answer.

- **Before.** A second lookup counted as one more voice: what only it said went straight in, what it left out was disputed, and a
  different way out could be outvoted unseen. Its write-up replaced the old one.
- **Now.** A second lookup changes nothing. Its links are kept; when the last is in, ChatGPT's link lands on the comparison.
- **Rows say where a result comes from, never who's right** (the user, 2026-12-15: "the 'wrong' label can be misleading. It's possible
  new research missed a small detail that was previously captured"). **New** (goes in) and **Differs** (both have it, told
  differently: "Murdered → Banished"; "2 now, 3 in the new one") are ticked. **Only in the old answer** is a list of its own, unticked,
  each row saying "Stays" until it's ticked to come out: one new answer never takes a result out by itself. **Yours to decide**,
  never ticked: two answers that disagree on who left (one in without the other out is two people gone), what the new answer says both
  ways, and anything an admin set by hand. **Not mentioned**, folded: the new answer doesn't say; they stay. The new recap beside the
  one there, its own tick.
- **A row shows how it will stand, ticked or not** (the user, the same day: "strikethru the result that's overwritten ... so it's clear
  what the staying result is whether a box is checked or not"): what will be in the games is bright, what won't is crossed out.
  Ticked, Murdered is crossed out before "→ Banished"; unticked, Banished is. A recap is too long to cross out and still read: the one
  that goes is dimmed and its label says "replaced" or "left out".
- **The desk's check keeps Missed and Wrong**: there a source of the show's own, or two that agree, says so.
- **Signs** that read in greyscale: New a hollow tag with a plus, Differs half filled with two arrows, Old only quiet with a clock.
- **One answer against itself** no longer refuses the rest when looking again. A first lookup still refuses it: there's nothing to
  compare it with.
- **Keep it all as it was** ends it with nothing changed. Closing the sheet ends nothing: Look it up again opens on it.
- **Not seen the episode:** how many of each, never who, until Show names; its recap isn't offered.
- **Every kind of result** is compared (roles, groups, nobody went home), not only moments and ways out as the desk's check does.
- **Who.** A site admin, for now: a correction is for every couch on the season. Anyone else's lookup counts as it did.

Code: `results-check.ts` (`again`, `fixResults`, `keepAsIs`), `sources/check.js` (`again`, `differs`), `episode-ask.ts` (held parts,
`review`), `desk/results-check.tsx` (`again`), `show/compare-results.tsx`. Check: `scripts/dev-test/check-look-again.js`, whose
screenshots are the frames.

Open: our bot's look compares results only (no new recap) and its sheet has to stay open; a runner who isn't an admin (trust per couch,
PLAN-diy round 1, steps 5 and 6).
