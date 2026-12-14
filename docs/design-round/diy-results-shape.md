# The DIY results round: the shape (Impeccable, before any code)

From [diy-results-journey.md](diy-results-journey.md) (what's on each screen and why) and
[diy-results-first-view.md](diy-results-first-view.md) (R1 to R5). Mode: Operate. World: Lower Third as committed in DESIGN.md,
dark, phone first at 390. Nothing here is a new look; it's two of today's parts re-cut and one new page.

## Job and audience

Someone on the couch the morning after an episode, on a phone, wanting their score. Results aren't in and nobody is in charge.
She has never used ChatGPT. Or: a friend who hasn't watched, with ten seconds, who must learn nothing about the episode.

## Outcome and proof

- From Tonight's first view she knows results are missing and that she can get them; three taps later who went home is in for
  the whole couch, with her name on it, and she read nothing about the episode on the way.
- Proven on a phone (PLAN-diy.md, "The phone test"): ChatGPT answers who went home as a link that opens the app, and full scores
  as one line of codes, on a free account and signed out.

## The direction

**Today's two parts become one.** Tonight's episode chapter already has a "Waiting for results" card and, under it, a three-stage
track (Aired · Early results · Final results). They merge into the **results card**: the track is the picture (R1), and it's
re-labelled in the couch's words:

```
EP 6                                         Aired
┌──────────────────────────────────────────────┐
│  EPISODE 6'S RESULTS AREN'T IN               │   title: caption caps, the card's largest words
│  Anyone on the couch can get them.           │   one muted line: who brought it / what's next
│                                              │
│  ━━━━━━━━━━━   ─ ─ ─ ─ ─ ─   ─ ─ ─ ─ ─ ─    │   the track: filled = in, pulsing = someone's getting it
│  Aired         Who went home  Full scores    │
│  Wed 8 PM      not in         not in         │   under each stage: when, or who brought it
│                                              │
│  [ Get the results ]   I watched it          │   one filled button + at most two quiet text actions
└──────────────────────────────────────────────┘
```

- **Nothing in:** stage 1 filled, 2 and 3 empty. **Someone's getting them:** the stage being fetched shimmers and carries the
  getter's face. **In:** the stage is filled and the name sits under it (`Joanna`, `another couch`, `two couches`, `our bot`,
  `the couch` for its own scoring). So who brought what is read off the picture, and the second line says it in words.
- **Something's off** and **two answers disagree** draw the stage split in two.
- **The one yellow** is the button, only in states where nothing is coming by itself; Start watching for the next episode is an
  outline while it is. In every other state the card has no fill.
- **Its place:** the first thing in the aired episode's chapter, and that chapter comes first on Tonight while anything is missing
  and the person is up to that episode. Once all is in and she's seen it, the chapter goes back to its usual place.

**The sheet** is today's bottom sheet with the words taken out:
- three dots for the three beats (drawn, not tappable, no numbers);
- **Before:** title, three short lines, **Open ChatGPT**, one quiet line (tap its arrow if it waits), one quiet action (I watched it);
- **Waiting:** the title *is* the instruction, large, with a small drawing of what to tap in ChatGPT (its `Continue` link; its
  copy button on the grey line). A filled button only on the copy path (**Paste the answer**);
- **Landed:** the card's own stage filling, `Episode 6 is scored for the couch`, `Brought in by you`, `Undo` quiet, **Done**;
- **It didn't work:** four plain choices in one connected group, each ending on Open ChatGPT again or on tapping it in.

**The return page** (`/r/…`), new: the app's ground and wordmark, one line, one button. No names, nothing else on it.

**The picker** stays today's faces grid (name with the face); its two-step confirm becomes one filled **That's it** with an Undo toast.

## Scope and boundaries

- This round: the results card (every state in the journey's table), the sheet's five beats, the return page, the picker's confirm,
  built as real components with fixture states so each renders at 390 for the story. No server change yet.
- Untouched: the reveal, Score it, the strip, Episodes' rows, the desk. Games you run › Results stays until the card is live, then
  loses its Ask an AI part (rulings and a locked episode stay a runner's).
- Anti-goals: no prices or plans on any of it; no "AI", "prompt", "paste it back" or "research" in the words; no numbered steps;
  no cast member's name anywhere in the carrying; no second filled button; no card that grows when results land.

## States and ranges

The journey's twelve card states and five sheet beats. Ranges to fit at 390: a 15-letter first name under a stage; three names
(`Joanna, Riley and Sam`) on the second line; a show whose word isn't "episode" (`Leg 6`, `Week 14`); a 30-episode season
(`Episode 27's results aren't in` must stay one line or wrap to two without moving the track); two people out; nobody out.

## Interaction and layout

- The card holds one height: title (up to two lines reserved), one line, the track, one action row. State changes cross-fade in
  place; a stage's fill wipes left to right once when it lands (transform and opacity; none under reduced motion).
- Every tap answers at once and a double tap does one thing. Use them, Undo and That's it change the card first, then send.
- The sheet keeps the screen on while waiting, and opens on the beat it was left on.
- Targets 44 px or more; the quiet actions are text buttons with their own hit area, set apart from the filled button's edge.
- The track is a list for a screen reader: "Aired, Wednesday 8 PM. Who went home: in, brought in by Joanna. Full scores: not in."

## Constraints, and what a builder must not invent

- Reuse: the app's sheet, toast with Undo, NamePlate (face with first name), the chapter head, keep-awake. The track is today's
  stage bar, moved into the card.
- The words are the journey's copy table, as written.
- Open, for the user: the three questions at the journey's end.
