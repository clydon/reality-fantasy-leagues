# Score it: another one, or a fix, said before the tap (BACKLOG 569)

## Intent

### 1. The job

Say what just happened in a few seconds. When that moment already has an answer tonight, see before the tap whether yours is another one
(the finale's 2nd immunity) or a fix (it wasn't Cristian), so nobody's answer stops counting unless someone chose that; Undo after either.
Today a second answer to a one-answer moment lands in the same slot as a split, the newest confirmed counts (live-results.ts `counting`),
and the 1st winner silently stops counting: the user's finale.

### 2. One model, two ways in

The typed card (score-typed.tsx) and the stage sheet (score-stages.tsx OneStage) take their state the same way: from the stage's read at
your moment (score-stage.ts `stageRead`: the time you're on, done, the answer to show) and `addOrFix` (seen results only). The card compares
your read with **the latest answer you've seen of that stage tonight**; Another adds the time after it.

| State | When |
|---|---|
| **First** | nothing in that stage you've seen, and nothing covered there |
| **See first** | someone's answer at the time you'd write is covered for you (yours never is) |
| **Theirs** | the latest you've seen is a couch member's or research's |
| **Yours** | the latest you've seen is yours (added or agreed) |

Every couch member's result is covered for you until you open it (live-results.ts `reaching`), so See first is the common case on a couch,
not an edge. Without it, typing the 2nd winner over a covered 1st reproduces the bug.

### 3. The typed card

The head row stays as built: faces with the tribe's edge, the moment in caps, the save time line ("Kilby · 41:12"). In a choice, one row of
two equal options sits under the head, and nothing sits at the head's end. Each option is two lines: the outcome (15 px bold), the fact
that decides it (12 px muted). The same-time option is on the left, **Another always on the right**.

| State | Under the head |
|---|---|
| First | no row; yellow **Score it** at the head's end (as built) |
| See first | a covered plate naming nothing · "Riley scored it" (research's: "In the results") · **Hold to see**. No save until it's opened; holding opens it here and the card becomes Theirs |
| Theirs, a different person | **Replace Cristian** / Riley's · 20:00 — **Another immunity** / 2nd tonight |
| Theirs, the same person | **Same one** / Riley's · 20:00 — **Another immunity** / 2nd tonight |
| Research's, a different person | "The results: Cristian · 20:00" as text — **Another immunity** / 2nd tonight (no Replace) |
| Research's, the same person | **Same one** / The results · 20:00 — **Another immunity** / 2nd tonight |
| Yours, a different person | **Replace Cristian** / Yours · 20:00 — **Another immunity** / 2nd tonight |
| Yours, the same person | "Yours · 20:00" as text — **Another immunity** / 2nd tonight |

**Lead.** The two are equal (neither yellow) everywhere except a season finale where this show's earlier finales had two winners of that
moment (`ScoreIt.twice`, `addOrFix.lead` "add", while the 1st is the latest): there Another is the yellow, in its same place.

**Words.** Whose: "Riley's", "Riley and Sam's", "The couch's" (three or more), "Yours", "The results"; the time is that answer's moment
(none when research's has no time). Another names the stage ("Another immunity", "Another reward", "Another vote"); a stage name that
won't fit the option ("Head of Household") reads "Another one". Replace names what goes: a person, a tribe ("Replace Belo"), "Replace
“nobody”" (a vote nobody went home at), "Replace Kristin +1" (a set). "2nd", "3rd": which time tonight, the same ordinal everywhere.

### 4. The stage sheet

| View | Body | Foot |
|---|---|---|
| First | as built: "Who won it?", faces | **Score it** |
| See first | as built: the covered tag, "Marked by Riley", Hold to see | — |
| Theirs | the tag: CRISTIAN · Won Immunity · Riley's at 20:00; the save time | off the finale: **That's it** yellow, full width; under it, equal: **Replace Cristian** · **Another immunity** / 2nd tonight. On a twice finale: **Another immunity** / 2nd tonight yellow, full width; under it **That's it** · **Replace Cristian** |
| Yours | your tag (the white rule): Won Immunity · yours at 20:00 | equal: **Replace Cristian** · **Another immunity** / 2nd tonight; on a twice finale Another yellow full width, Replace under it |
| Another | back arrow; "Who won the 2nd immunity?"; faces, none picked, the 1st's winner among them | **Score it**, yellow once a face is picked |
| Replace | back arrow; "Who won it instead of Cristian?"; faces, Cristian ticked as it stands | **Replace Cristian** dimmed until another face is picked, then **Replace Cristian with Kilby** yellow; a set: **Change to Kristin and Danny** |

The vote reads the same: "Another vote" / 2nd tonight, "Who went home at the 2nd vote?" with the faces less whoever went home at an earlier
vote, **Nobody went home** beside Score it. "Not quite", "Done" and the foot's hint sentences go; the sheet's Close stays.

### 5. "idol", nobody named

1. The card's head: "Which was it?" and the save time, no face; under it two or three equal tiles in the rulebook's words ("Got an idol or
   advantage", "Played an idol or advantage", "Had one used against them"), the next stage's first.
2. A tile: the head becomes that moment, its line "Who? · 41:12", a small **‹ Back** at the head's end (to the tiles); under it a row of
   who can (the cast card's order, 52 px faces with the tribe's edge, first names under), sliding sideways; a group's moment shows tribes.
3. A face: it moves into the head, its name in the line; the row stays with that face lifted (the chosen lift) and another face swaps it;
   the head's end or the row under it takes the state's action (First: yellow **Score it**; Theirs or Yours: the pair; See first: the cover).
4. The save; the card goes; the toast.

A moment with one meaning ("won immunity") starts at step 2. Typing a name meanwhile ("idol kilby") reads again: that person's likely
moments as tiles, each one tap (the pick read, as built), or the pair if that stage has an answer.

### 6. The stages row and Tonight's slots

On a twice finale, once its 1st is seen: a second tile, **Immunity** with "2nd" small, last among the stages (before Other). It is "next"
(the outline) once every stage before it has something seen, then "✓ 41:12". Tonight's quiet slots add IMMUNITY 2ND the same way. Never for
the vote (its sheet asks Another), a tribe's win, or any other episode. It rests on earlier finales and on what you've seen, never on
this episode's results.

### 7. Saving, Undo, mis-taps

| Tap | The toast's line | Its button |
|---|---|---|
| Score it | Kilby · Won Immunity (as built) | Undo |
| Another | Kilby · 2nd immunity tonight | Undo: the 2nd goes |
| Replace, yours | Kilby · replaced Cristian | **Put it back**: Kilby goes, your Cristian is back |
| Replace, theirs | Kilby · replaced Cristian | **Put it back**: yours goes, Riley's counts again |
| Same one / That's it | Kilby · same as Riley's | Undo: your mark comes off |

The second line stays "Couch draft · final by noon". A double tap does one thing: one save a card at a time, the options disabled while
it saves, and after a save nothing new takes a tap at that spot for 500 ms (the next card moving up, the chips coming back), as the toast's
button ignores its first half second. A wrong tile or face: ‹ Back or another face before saving; after: the toast's button; after the
toast: the result's own row in Tonight's results (the picker is the editor). The phone's Back closes the panel or the sheet, words kept;
the sheet's back arrow steps from Another or Replace to its view.

### 8. Edge cases

- **A covered result elsewhere**: the card reads only the stage it's about, at the time you'd write; another stage's cover never shows.
- **Three of a stage**: the card compares with the latest; Another says "3rd tonight"; an earlier one is fixed from its own row.
- **The vote**: someone who went home at an earlier vote tonight can't go home again: "Yours · 41:12" (or Riley's) as text, no Another.
- **A tribe's win**: the tribe's name and colour stand where a face does. Two tribes winning one challenge save as Another (it scores
  the same).
- **Research's result**: never replaced from here (an answer it contradicts stops counting: `reaching`, `verdictOf`); a dispute takes the
  results' own path (BACKLOG 230). A save it contradicts says "Saved as you saw it" (as built), naming no count.
- **A split you've seen** (Riley's Cristian, Sam's Kilby): typing either side's person gives Same one with that side (your mark makes it
  the newest confirmed, so it counts); anyone else gives Replace with the side that counts.
- **Two moments in one line**: two cards, each in its own state.
- **Moments that add up** (found an idol: each time a happening) never ask: only one-answer moments (a winner, who went home, a save, a
  pick of N).
- **A slow read**: the card needs the stage read only when a covered result has reached you; it's asked as the card settles, and until
  it's in, the option row holds a wordless place its own height (the slow filmstrip rule). With nothing covered, `addOrFix` decides at once.

### 9. Left out, and why

- **Saving at once when yours matches a covered answer, stopping only when it differs**: the stop tells you theirs differs before you
  look. See first is the spoiler rule's answer; the cost is in the PFD section's choice.
- **A lead from the clock** ("20 minutes since the 1st, so it's another"): a guess, not the episode's structure.
- **Replace against research's**: a button that says Replace and changes nothing is a bait and switch.
- **A 2nd tile for the vote or a tribe's win, or off the finale**: the sheet's Another covers them in one more tap.
- **Explaining sentences** (the foot's hints): each option's second line carries the fact that decides it.

**For the build**: Put it back on a replace of yours restores your old tap (the in-progress `Landing.restore` needs a route that clears its
`taken_back_at`); the typed card asks `stageRead` as the stage sheet does; whose names the people on it, not only the first.

## PFD

### Problem

The person is mid-episode, remote in one hand, phone in the other, eyes back on the TV within seconds. They scored, or saw scored, the
1st immunity; now a 2nd happens, or they notice the 1st was wrong. Their tap does one of two very different things, and nothing on the
card shows which; the consequence (the 1st winner stops counting) is found later, if ever.

### Layers

**L0, cognitive load.** Constraint: a glance holds about three chunks while most of working memory holds the show. Violation: the choice
needs your read, what's already there, whose and when it was, and two outcomes: five or more chunks, and the engine's slots, splits and
newest-confirmed rule can't be on screen. **R1: the decision is three chunks: your read (face and moment), and one pair of outcomes; the
facts that tell them apart (whose, when, which time tonight) live inside the options as their second line, never as a sentence or a row
of their own; the engine's terms never appear.**
**Citations:** Cowan (2001) for the 3 to 5 chunk ceiling; Sweller (1988) for extraneous load crowding out the task.

**L1, first impression.** Constraint: a glance classifies before it reads. Violation: a choice that looks like the plain sure card (one
button at the head's end) is classified as "Score it, as usual" and never read. **R2: the card's shape says its state before a word is
read: one yellow at the head's end (a plain save), a row of equal options under the head (a choice), a covered plate with a hold (see
first), text and no button (already yours); the face and the moment stay the first fixation in every shape.**
**Citations:** Leder et al. (2004) for classification preceding evaluation; Lindgaard et al. (2006) for judgements in the first 50 ms.

**L2, processing fluency.** Constraint: the same thing named the same way in the same place reads as true. Violation: today the sheet
says "Not quite", the vote asks in a sentence, and the card would say something else again. **R3: one option anatomy (outcome big, the
deciding fact small) and one vocabulary ("Another immunity · 2nd tonight", "Replace Cristian", "Riley's · 20:00") on the card, the sheet,
the stages row, the toast and Tonight's row; Another in the same place every time it shows.**
**Citations:** Reber & Schwarz (1999) for ease read as truth; Alter & Oppenheimer (2009) for fluency carrying trust.

**L3, perception bias.** Constraint: after a few saves the thumb predicts the target and taps without reading; only a broken pattern
draws the eye. Violation: Score it has always lived at the head's end; anything yellow there in a choice takes the habitual tap.
**R4: the habitual target holds the likely move or nothing: on the card, a choice leaves the head's end empty, the pair stays equal
unless the episode's shape names the likely one, and the option that overturns nobody's answer (Another) sits on the right, nearest
the thumb; on the sheet, the full-width foot button holds the likely move (That's it; Another on a twice finale); a cover opens only by
a hold, never a tap.**
**Citations:** Clark (2013) for prediction match running on autopilot; Kahneman (2011) for fast habitual choice.

**L4, decision architecture.** Constraint: the right choice should be the easiest, near actions want concrete words, and a consequence
shown beats one described. Violation: the consequence today is described nowhere and discovered after. **R5: each option names what it
adds or what goes ("2nd tonight", "Replace Cristian") before the tap; a default only where the episode's structure supplies one; the
toast says what happened and its button what it puts back; a wrong guess costs an Undo, never someone else's answer in silence.**
**Citations:** Trope & Liberman (2010) for concrete words on near actions; Hertwig & Erev (2009) for showing over describing.

### Requirements

- **R1** Three chunks: your read and one pair; whose, when and which time inside the options; no engine terms.
- **R2** Shape tells the state before reading: plain, choice, see first, already yours.
- **R3** One option anatomy and one vocabulary across card, sheet, stages row, toast and row; Another in one place.
- **R4** The habitual target holds the likely move or nothing; equal unless the episode says; Another nearest the thumb; covers by hold.
- **R5** Outcomes named before the tap; defaults only from the episode's structure; the toast and Put it back say what happened.

### What satisfies all five

The card as section 3 draws it: the head unchanged, the pair under it at 172 px each (366 less 8 px insets and a 6 px gap), each 52 px
tall with its two lines, the same-time option left and Another right, neither yellow but on a twice finale. "Replace Christopher" (19
characters) fits at 15 px bold; anything longer truncates the name, never "Replace". The sheet as section 4: the likely move full width,
the rest equal under it. See first is a new shape on the card (a hatch and a hold), so it breaks the pattern and is read (R2, R4). In the
Who? flow the face row stays while picking: it is the control in hand, not a new chunk (R1 counts decisions, and there is one at a time).

### Against the draft

- **Another moves to the right, the same-time option to the left** (R4): the thumb's habitual path should land on the option that
  overturns nobody, and in a fixed place on every card (R3).
- **"That's it" on the card becomes "Same one"**: with "Another immunity" beside it, the big words alone carry the decision (R1); "That's it"
  needs its small line to mean anything there. The sheet keeps That's it, where it answers the tag above it. The toast and the row say
  "same as Riley's" for both, so the saved result reads one way (R3).
- **No yellow That's it on the card off the finale**: one rule for every lead, the user's ("equal when it can't tell").
- **See first is added**: everyone's result is covered until opened, so without it the draft's First state saves the 2nd winner over a
  covered 1st, the bug itself.
- **Research's answer has no Replace**: research contradicts it and it stops counting; the button would lie (R5).
- **The 2nd tile sits last among the stages, "Immunity" with "2nd" small**: outlined next straight after the 1st, it would point ahead of
  the vote that comes between them.
- **Replace's save names both** ("Replace Cristian with Kilby") and is dimmed until a different face is picked; **Done goes** (the sheet's
  Close stays).
- **The replace's Undo reads "Put it back"** (DESIGN's toast: the button says where it goes back to); "Kilby · replaced Riley's Cristian"
  would truncate beside it, so whose stays on the card.
- **The Who? row stays after a pick, with ‹ Back**: a mis-tapped face is swapped in one tap before saving.

### Where the two pulled apart

- **Same one (card) beside That's it (sheet)**: one action, two words. The words are Intent's question; R3 holds through what the save
  becomes (toast and row). Settled.
- **The sheet's lead changing place on a finale**: R4 puts the likely move in the full-width slot, which on a finale is Another; on the card
  the yellow stays in Another's own place. Both follow from R4. Settled.

### The choice for the user

**See first, or save at once when it matches.** When a couch member has scored that stage and you haven't opened theirs, the card asks you
to hold to see it before saving: two people scoring the same immunity, the commonest couch case, costs a hold and a tap instead of one tap.
The other way saves at once when yours matches theirs and stops only when it differs, which tells you theirs differs before you look.
The spoiler rule ("a covered result is never hinted at") chooses See first; it is the user's to change.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
