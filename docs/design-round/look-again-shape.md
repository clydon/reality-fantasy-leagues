# Look an episode up again: compare, then choose

The user, 2026-12-15, after a right answer was refused whole: "We can reuse the view that shows the corrections, discrepancies, not in
new results, in new results but not in old", then "I say we build it so we can properly include or exclude or changes things".
It joins two designs that stand: [episode-ask-shape.md](episode-ask-shape.md) (getting an episode from the show's page) and
[results-check-shape.md](results-check-shape.md) (the desk's check). Nothing new was drawn where one of them already had an answer.

- **Before.** A second lookup counted as one more voice: what only it said went straight in, what it left out was disputed, and a
  different way out could be outvoted unseen. Its write-up replaced the old one.
- **Now.** A second lookup changes nothing. Its links are kept; when the last is in, ChatGPT's link lands on the comparison.
- **Rows.** Missed (goes in), Wrong (comes out), **Differs** (both have it, told differently: "Murdered → Banished"; "2 now, 3 in the
  new one"), all ticked. **Yours to decide**, never ticked: what the new answer says both ways, and anything an admin set by hand.
  **Not mentioned**, folded: in the games, the new answer doesn't say; they stay. The new recap beside the one there, its own tick.
- **Differs' sign** is a half-filled tag with two arrows: between Missed's hollow and Wrong's solid, and it reads in greyscale.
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
