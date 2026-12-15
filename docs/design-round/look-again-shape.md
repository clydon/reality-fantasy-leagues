# Look an episode up again: compare, then choose

The user, 2026-12-15, after a right answer was refused whole: "We can reuse the view that shows the corrections, discrepancies, not in
new results, in new results but not in old", then "I say we build it so we can properly include or exclude or changes things".
It joins two designs that stand: [episode-ask-shape.md](episode-ask-shape.md) (getting an episode from the show's page) and
[results-check-shape.md](results-check-shape.md) (the desk's check). Nothing new was drawn where one of them already had an answer.

- **Before.** A second lookup counted as one more voice: what only it said went straight in, what it left out was disputed, and a
  different way out could be outvoted unseen. Its write-up replaced the old one.
- **Now.** A second lookup changes nothing. Its links are kept; when the last is in, ChatGPT's link lands on the comparison.
- **The bar** (the user, 2026-12-15): "we want the user action to be so clear a grandma who can't figure out how to open a pdf would
  understand what happens." So the desk's marks (Missed, Wrong) stay on the desk, and this has a list of its own (`desk/compare-list.tsx`):
  - **A tick always means it counts,** whichever answer it came from. The first version ticked a new result to add it and an old one to
    take it out: the same mark, opposite things.
  - **What won't count is crossed out**, as it's tapped, so the list always reads as it will be once it's saved ("so it's clear to the
    user what the staying result is whether a box is checked or not"). One line at the top says both rules by doing them.
  - **Two answers to one thing are two lines to pick from** ("How did Kriste leave?" Murdered, what you have now; Banished, the new
    answer). A recap is too long to cross out and still read: the one not picked dims.
  - **Nobody's answer is called wrong** ("it's possible new research missed a small detail that was previously captured"). What only the
    old answer has starts ticked, "You have this now. The new answer doesn't".
  - **Who left?** is its own question, first, when the two name different people: what's there now ticked, the new one not (one in
    without the other out is two people gone). Someone the new answer says both ways about isn't ticked, and it says why.
  - **The button counts:** Save 3 changes, or Nothing to save. The faces lead each person (the user: "player photos could be used too").
  - What the new answer doesn't mention is one folded line: "They stay."
- **One answer against itself** no longer refuses the rest when looking again. A first lookup still refuses it: there's nothing to
  compare it with.
- **Leave everything as it was** ends it with nothing changed. Closing the sheet ends nothing: Look it up again opens on it.
- **Not seen the episode:** how many things, never what or who, and what Save would do in words, until Show me anyway.
- **Every kind of result** is compared (roles, groups, nobody went home), not only moments and ways out as the desk's check does.
- **Who.** A site admin, for now: a correction is for every couch on the season. Anyone else's lookup counts as it did.

Code: `results-check.ts` (`again`, `fixResults`, `keepAsIs`), `sources/check.js` (`again`, `differs`), `episode-ask.ts` (held parts,
`review`), `desk/results-check.tsx` (`again`), `show/compare-results.tsx`. Check: `scripts/dev-test/check-look-again.js`, whose
screenshots are the frames.

Open: our bot's look compares results only (no new recap) and its sheet has to stay open; a runner who isn't an admin (trust per couch,
PLAN-diy round 1, steps 5 and 6).
