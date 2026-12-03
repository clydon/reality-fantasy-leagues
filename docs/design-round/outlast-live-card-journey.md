# Outlast's card in the live view: the journey

A mini design session (docs/HUMAN-WALKTHROUGH-DESIGN.md step 4), 2026-12-02. The user, on the couch's "Last Survivor Standing" in
Episode 11's watch along: "doesn't show the info a typical user would want nor expect. There's no real comparison needed."

## The person, the moment, the goal

It's Wednesday, Survivor's on, paused at 34:53. Conor (tinkers) swipes past Weekly Start/Bench to Last Survivor Standing: "Are my
three still in? Did one of mine just win immunity, or get votes? Who's got the most left?" Andrew (drives by) glances once and wants
the same in a second. Joanna (forgets) doesn't remember who she drafted: the faces with names are her answer.

Situations: a couch of 3 to 6, teams of 2 to 5; pre-merge (tribes) or merged; nothing scored yet tonight, or a boot tonight; someone
with everyone out; behind (results covered) or caught up; playing alone.

## Today's walk (.ui-atlas/stories/outlast-live-card, `story-live-view.js --outlast`)

| You do | You'd expect | What happened | Verdict |
|---|---|---|---|
| Swipe to Couch Cup | My castaways' faces, who's in | "1st of 4", rows with "2 in", then a Yours vs jordan's block | Which two? Not on the table |
| Read the compare | Something that differs | Every face says 6 (everyone in has lasted as long) | A comparison of equals |
| Look for the 4th player | Everyone (the card says "of 4") | Three rows: sam never shows | Hidden by the narrowed table |
| Tap riley | — (no reason to) | The block swaps to riley's | A mode nobody needs |
| Reveal all (Danny voted out tonight) | "Danny's out: jordan's" said | jordan's row says "1 in", nothing else | Tonight's biggest moment invisible |

## What it answers instead (PFD R1 to R5)

Everyone's team, at once, as named faces in the order they were drafted; out dimmed where they stand with the episode they went;
tonight's moments on the face they happened to; the season total (the only number that differs) on each row; your row on the plate.
No compare, no fold.

## States

| State | What shows | A mis-tap costs, and its undo |
|---|---|---|
| Nothing tonight yet | Rows: rank, chip, name, total; faces with first names | Nothing: a face opens the cast sheet; Back (or Escape) closes it |
| A moment tonight (immunity, a reward, votes) | Its dark tag under that face's name ("Immunity"), a tribe's win on each face of the tribe | As above |
| Out tonight | The face greys in place, its tag turns "Out tonight" | As above |
| Out before tonight | Greyed in place, "Ep 5" under the name | As above |
| Everyone of someone's out | All their faces grey; their row stays in its place by total | — |
| Results covered (not revealed) | Only what you've revealed tags a face; the rest says nothing | — |
| More than 5 people | The window: the leader pinned, you and those either side (4 rows) | — |
| Playing alone | Your row only | — |

## Paths

- **Main:** swipe to the card; the rows are there, your plate second-brightest thing after tonight's tags; "2 of 3 still in" in
  the place line; you read down the faces like a grid. A tag lands on a face when you reveal it; nothing moves.
- **A mis-tap on a face:** the row slides to the cast card and the face's sheet opens (the live view's one way into a castaway);
  Back returns to the cast card, one swipe from the game. A tap on a row's name does nothing (no compare mode to fall into).
- **Change of mind:** there's no state to undo; the card has no modes.
- **Too late (all revealed, the episode over):** the same card, every tag in; totals move to the episode's draft.
- **No connection:** the card keeps the last read; the Draft tag stays.
- **Back** from anywhere in the live view: unchanged (the card adds no history).

## Copy

- Place line: "1st of 4" and, on the right, "2 of 3 still in" (all out: "All 3 out"; one each: "1 of 1 still in").
- Under a face: the first name; then "Ep 5" (out before), "Out tonight" (red-on-dark tag), or tonight's moment ("Immunity",
  "Reward", "2 votes").
- Screen reader: a face is "Danny, jordan's, out tonight" / "Eric, yours, still in, Immunity tonight"; a row is "2nd, riley, 21
  points, 3 of 3 still in".

## Interaction

- A face is a button (at least 44 px tall with its name), opening the cast card's sheet as every game face does.
- Out: grayscale and 40% opacity, a 300 ms fade when it happens tonight (off under reduced motion). Tags fade and rise 4 px in.
- Rows move to their new place when totals change (the Elevator's move, then the number counts).
- Held height: the name line and the tag line are always reserved, so a tag or an out never changes a row's height.

## Open questions

- Should the finale calls this game also asks (Who makes the final three? Who wins?) show on the card, or stay on the game page?
