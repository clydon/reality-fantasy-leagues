# Human walkthrough design session

**Used only when the user names it** (the user, 2026-11-29). Otherwise UI work follows [DESIGN-PROCESS.md](DESIGN-PROCESS.md) as
usual. This way of designing grew out of 2026-11-29's walkthrough rounds and the game card's call
([WALKTHROUGH.md](WALKTHROUGH.md), [the card's journey](design-round/sports-polish-card-journey.md)).

The idea: play the app as a person does on a phone, goals, mistakes and second thoughts included, **before** anything is
designed and again **after** it's built. What a person would naturally expect is written down before each step is played,
and every surprise is a finding. The design answers the surprises; the same walk then checks the answer.

## The steps

**1. The person, the moment and the goal, in their words.** Not a feature: "It's halftime of Raiders-Browns. I want each of us
to pick 2 players we think will score a touchdown in the second half." Name who's playing it (the friend-group archetypes:
Joanna forgets, Andrew drives by, Conor tinkers) and the situations that change it: game day or midweek, live or behind, scores
hidden, solo or a couch, nobody following yet, a phone put away and picked up later.

**2. Walk it as it is today.** Playwright at 390 (`scripts/dev-test/walkthrough.js`; add the scenarios to its list), as that
person would. Start where they'd look first, even when it's the wrong place: that's the finding. For each step write:

| You do | You'd expect | What happened | Verdict | Shot |
|---|---|---|---|---|

Play the mistakes on purpose, at every step where a person might: a mis-tap, the phone's Back part-way through, Escape or a tap
outside a sheet, closing something half-done, changing one's mind, coming back an hour later. Never stop at a surprise; write it
down and carry on. When the thing doesn't exist yet, walk the nearest way a person would try to do it today: where they get
lost is the brief.

**3. Sort the surprises.**
- A fix that leaves what's noticed first unchanged is just a fix: make it.
- One that changes what's noticed first, how much is on screen, or what the screen is for becomes a mini design session (4).
- Backend first: the rule lives on the server, so the design only moves pixels.
- A redesign can make a finding moot: close it against the redesign instead of fixing it first.

**4. A mini design session** for each one, the three skills once each ([DESIGN-PROCESS.md](DESIGN-PROCESS.md)):
- **Perception-First Design**, short (R1 to R5): what must be noticed first, what must never move, what's too heavy.
- **The journey** (Intent), saved as `docs/design-round/<name>-journey.md`:
  - a states table whose last column is **"A mis-tap costs, and its undo"**;
  - **the paths a person takes**, always including the main path, a mis-tap, a change of mind, too late, no connection, and Back
    at each step, each written as what they see and feel ("the ring fills, your face slides in, the page doesn't move");
  - the copy for every moment (hints, confirmations, take-backs, errors, the screen reader's label);
  - the interaction: what's a button, its size, aria, motion (transform and opacity, off under reduced motion), held height;
  - open questions, each a plain question for the user.
- **Familiar apps first:** how an established app does the same job, before inventing one.
- **Impeccable** builds it in the committed world (Lower Third), phone first at 390.

**5. Walk it again.** The journey's paths become walkthrough scenarios, and they run on what was built: every undo, switch and
Back the journey promised is played as a person plays it. Surprises found here are fixed in one batch, then one confirming walk.
What's still off is listed as open, not chased.

**6. The screenshot story** at 390, as an Artifact: before and after, and the paths as sequences (tap, what changed, the undo).
Then pause for the user.

## What it holds to

- **A mis-tap costs nothing.** The same tap undoes it, or an Undo shows for a moment. A destructive step asks first.
- **Back goes back one level and keeps what was done**, or asks before losing it. No dead ends.
- **The page never jumps under the thumb.** Things hold their height, empty or full.
- **The expectation is written before the step is played**, never fitted to the shot afterwards.
- **What was noticed and left alone is written down**, with who takes it (WALKTHROUGH.md's "Noticed, not filed").

## Where the results go

- The walk's notes: a round in [WALKTHROUGH.md](WALKTHROUGH.md) (what went wrong, what held up, what was noticed).
- Findings: BACKLOG.md, worst first, closed as they're fixed or made moot.
- The journey: `docs/design-round/<name>-journey.md`.
- The scenarios: `scripts/dev-test/walkthrough.js`, so every later round walks them again.
- The user's look: the screenshot story Artifact.
