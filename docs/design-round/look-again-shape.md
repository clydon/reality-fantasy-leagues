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
    user what the staying result is whether a box is checked or not").
  - **Two answers to one thing are two lines to pick from** (Murdered, Old; Banished, New). A recap is too long to cross out and still read: the one not picked dims.
  - **What goes against a settled result starts on the old one** (1172, 2026-12-31: every wrong line was ticked, with Tell players on, so one tap put
    it all in and told everybody). Each is a question with both answers under it ("Immunity challenge: who won?"), the new one never ticked by itself; a
    result somebody put right by hand says By hand. **Tell players starts off.** What can't be so (first and second at once, no votes and votes) can't be
    saved, and says why over the button; what only looks odd says so, and the button reads Save anyway. The server holds to the same rules
    (`lib/game/results-sanity.js`).
  - **Nobody's answer is called wrong** ("it's possible new research missed a small detail that was previously captured"). What only the
    old answer has starts ticked.
  - **Who left?** is its own question, first, when the two name different people: what's there now ticked, the new one not (one in
    without the other out is two people gone). Someone the new answer says both ways about isn't ticked: Not sure.
  - **One button:** Save, or Keep as it is when nothing would change. Closing the sheet leaves it for later. The faces lead each person (the user: "player photos could be used too").
  - **Three sections** (the user: "maybe sections of conflicting results, new results, did not come up in new results"): **Conflicting
    results** (two ways of telling one thing, who left, what the new answer isn't sure of, the two recaps), **New results**, **Not in the
    new results** (what it says didn't happen, ticked; never what it couldn't tell or wasn't asked: that isn't a difference). The heading says why a row is
    here, so Old and New are said only where the two sit side by side. A row is a face, a name, what happened and a tick.
  - **Opposites are one choice** (picked, not picked), under Conflicting. A new moment worth nothing on the show isn't listed. The same
    thing for three or more people is one row with their faces, opened to see each (the user's first real one, The Traitors Australia 3
    Episode 1, ran to over thirty rows and read as jumbled).
  - **No explaining** ("It's very wordy. If the UI needs a lot of words to explain then it isn't a good UI"): a line is what happened and its
    tick. Captions, a legend, a count and the "nothing changes until" lines were all cut. A row that would need a sentence is redesigned.
- **One answer against itself** no longer refuses the rest when looking again. A first lookup still refuses it: there's nothing to
  compare it with.
- **Not seen the episode:** nothing but Show me anyway.
- **Every kind of result** is compared (roles, groups, nobody went home), not only moments and ways out as the desk's check does.
- **Who.** A site admin, for now: a correction is for every couch on the season. Anyone else's lookup counts as it did.

**A link ChatGPT broke** (a space in the middle, about 1 in 8 whatever it's told: `scripts/dev-test/answer-link-trial.js`): its reply still
holds the answer, so That link broke has one button, I copied it, and the address is mended (answer-codes.js `mendAddress`).

Code: `results-check.ts` (`again`, `fixResults`, `keepAsIs`), `sources/check.js` (`again`, `differs`), `episode-ask.ts` (held parts,
`review`), `desk/results-check.tsx` (`again`), `show/compare-results.tsx`. Check: `scripts/dev-test/check-look-again.js`, whose
screenshots are the frames.

Open: our bot's look compares results only (no new recap) and its sheet has to stay open; a runner who isn't an admin (trust per couch,
PLAN-diy round 1, steps 5 and 6).
