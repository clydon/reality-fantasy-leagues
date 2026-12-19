# The show watch along in Prime Time: the page spec (Intent, session 11)

The census's verdict for the start was **restructure** ("24 words, but old design": a rounded Lower Third sheet over the show's art dimmed
to 40%). The user, 2026-12-19 2:45 PM: "Yes watch along needs a look ... we have a 'score it' feature in progress that allows us to quickly
live add player and game moments during show watch alongs via free text". So this round takes in **Score it, typed** (its own round of
2026-12-11: [score-it-typed-spec](../../.session-loop/inputs/score-it/score-it-typed-spec.md), first view, shape, check; way in **B**, the
typing sheet from the pill, chosen for the user as that round recommended; theirs to overturn). The split and the chat stay as the user
approved them (W1-W7, docs/PLAN-watch-along-split.md).

## 1. The job

Start the episode in step with where you are in one tap; keep the night (who's still in, the calls, your games, tonight's results and the
couch's talk) beside the show without spoiling anything; say what just happened in a few seconds and look back at the TV; leave knowing
where you stand.

## 2. The drill tree

| Level | Door | Joanna asks (forgets) | Conor asks (tinkers) | Data that exists | Today | Verdict |
|---|---|---|---|---|---|---|
| 0 The start | Tonight's Watch along, the hub's Up next, On now, a plan | Which button starts it? | Where exactly do I start, with whom | The watch card (air time, status, who's on now), your locks (live-games.ts liveLocks), the saved spot, the plan | A rounded sheet at the foot of dim art: a title, a sentence or two, one yellow; locks as name lists; the ads question | **Restructure**: the show's art in full colour as the field, a title card (the show, the episode, its state as a tag), who's on it, the ways in as their outcome, one yellow |
| 0b The start, back in | Reopening one you'd started | Pick up where I was | The exact second | The saved spot, its running clock | Carry on (yellow, its clock running), Pick up at a time, From the start (the user's, 2026-12-02) | **Repaint**: the same three, squared, one connected group |
| 0c The start, together | A planned night (`&plan=`) | Who's coming | When it starts for everyone | The plan, the session, who's here | "Watching together" over the art, a 20-word rule, one choice, who's here | **Repaint** in the same title card; the rule said in four words |
| 1 What locks | The start's games | Will my team count? | Change a starter before it locks | liveLocks: each game you're in with a move, what you've set (names only) | "These lock when you start", each game's name and first names in a line, Change / Set it underlined | **New display**: each game by its own name, your picks as cast photos with their tribe's edge, Change as a small action; the read gains each pick's photo and group colour |
| 1 The ads question | The start, your own clock | — | Reddit's comments in step with a stream with no ads | Kept on the phone a season (watch-without-ads) | A grey segmented Yes / No | **Repaint**: the approved words, the chosen lift (no grey block) |
| 0 Watching (the split) | Start | What's happening, what did people say | Every result at its moment | The stack (cast card, calls, games), Tonight's results, the chat | Approved W1-W7; a yellow playhead; couch lines tinted yellow | **Keep** the split; **repaint**: the show's colour at the head's leading edge, the playhead and your pins white (yours), couch lines on the panel with the person's colour, never yellow |
| 1 Score it | The yellow pill | Tell it what happened without learning tiles | Fast, typed shorthand | ScoreIt (the rulebook's entries and words, the cast and groups at the episode's start), the stages (score-stages.ts) | A row of stage chips over the bar, then the stage sheet or a 25-moment list and a face grid | **New screen** (B): a sheet with the box focused and the stages as chips under it; typing reads it on the phone into read-backs (section 5) |
| 2 A stage | A chip under the box | — | The stage's own questions | StageSheet (W4) | The same | **Keep** (W4, approved) |
| 1 The cast card, a game, a call, a result | The stack's rows | — | — | W2-W5 | Approved | **Keep** |
| 1 The clock | The clock in the head | Fix the time | ±10 s | SetTimeSheet | Rounded sheet | **Repaint** (squared, the chosen lift on Streaming / Live TV) |
| 0 The end | The episode's end, or End | How did I do? | Each game's line | LiveGames (each game's line for you), reveal status | "Your night", each place in big **yellow**, a dashed Draft tag and a 15-word sentence, up to three buttons | **Restructure**: the show's art behind its head, each game by its name with your line, places in the ink (white is yours, yellow is only the move), "Couch draft · final by noon" as a tag, one yellow |

**A Stats tab, as sports got?** No. The sports watch along's Stats tab is the box at your moment. A show's numbers at your moment are already
the cast card's Faces · Stats (W3/W7: the rulebook's columns, only what you've seen) and Tonight's results; a tab would be a second copy of
the same table. The pattern it shares with sports is the head (colour and art) and the one stats table (`CalmTop`), which it keeps.

## 3. Per situation (the start), content in rank order

Every start: the show's key art in full colour as the field at the top (washed to the ground below it), a glass Close; the title card
(the show and season as an 11 px kicker, **EPISODE 6** in the 48 px italic caps, the state as a caption tag); who on the couch is on it;
then the ways in; the ads question last, where it applies.

| Situation | Tag | Who | The ways in (yellow first) | Below |
|---|---|---|---|---|
| Soon (airs later) | AIRS TUE 8:00 PM | the plan's people, if any | **Start · counts down to 8:00 PM** | — |
| Aired, fresh | AIRED · 3 H AGO (or the date) | who's on it now, at where | **Start from 0:00**; Join Riley at 12:30 (when someone's on it) | What locks (each game, your faces, Change); the ads question; Already watching? Set where you are |
| On air | ● ON AIR · 7:26 IN | who's on the live airing | **Join live · 7:26 in** | What locks; Already watching? Set where you are |
| Back in | YOU LEFT AT 12:05 · 1 MIN AGO | who's on it | **Carry on 12:19** (its clock running); Pick up at [12:05] Go; From the start / Join the live airing | the ads question (own clock) |
| Together, early / ready / going | WATCHING TOGETHER · 3:05 PM | who's in, who's here | **Start at the same time** (3, 2, 1 for everyone) / **Join them · 12:30 in**; From the start, on your own | "Anyone can pause for everyone" as the tag's second line |

Words: each way in says its outcome ("Start from 0:00", "Join live · 7:26 in"), never the same "Start Episode 6" for three different things.
No sentence explains a choice; a tag carries the fact.

## 4. Watching: what changes, what stays

- **Stays** (W1-W7): the head's Close, clock, pause and Ad break; the bar with tonight's pins; the stack (the cast card first, the calls,
  your games, each a fold line unless it waits on you or just changed); Tonight's results; the seam; the chat with the couch and Reddit
  together at your moment; the bar (Score it at the thumb, the chat box, the game button); covered results; the landed toast.
- **Changes** (Prime Time, no structure moved): the head carries the show's colour as a field from its leading edge and the show's name
  as a kicker over "Episode 6"; the playhead (your place) is white, never yellow; your pins white, the couch's muted; couch lines sit on
  the panel with the name in the person's colour (the Chat page's way), never a yellow tint; the stack's rows and the result rows square
  to 4 px; the Score it pill opens Score it, typed.

## 5. Score it, typed (way in B) in the watch along

From the 2026-12-11 round, placed here:
- **The sheet**: Score it rises a short sheet over the bar with the box focused and the keyboard up ("What happened?"), the time it'll be
  saved at as a tag beside it (when you started scoring), and under the box the stages as chips (the next one outlined, Other moments
  last): today's taps one tap away. Closing keeps your words until it's closed twice.
- **Typing reads it, on the phone, free**: the cast still in at the episode's start (first name, last name, a nickname's prefix, a near
  spelling), the groups (a tribe), and the moments in the rulebook's words plus a shared bank of everyday words ("won", "went home",
  "voted out", "found", "played", "idol"). Moments that can happen now rank first; nothing ranks on a result you haven't seen.
- **The read-back** (one card, directly above the keyboard, updating in place): faces with first names (or the tribe's colour and name),
  the moment in the show's words, large, and one button. **Sure**: yellow **Score it**. **Unsure**: two or three equal choices, no
  yellow. **Not tracked** (a moment the games don't score, "jelly cried"): **Note it**, plain, "Not in your games" small. **Nothing read**
  ("lol this edit"): no card; a quiet "Say it in the chat" moves the words to the chat box. **Two in one line**: two cards.
- **Saving**: Score it saves through the existing save (the same result rows, the landed toast with Undo, the pin); Note it saves a
  couch note: a line in the chat at its moment ("Jelly cried · noted by Alex") and a pin, no points ever, reaching the couch at their own
  moment as any line does, Undo in its toast.
- **Fixing a wrong read**: edit the words (the card follows). Tapping a card's part to swap a face or a moment in place, the time's
  slider, Track it? after a note (the added-moments path with the maker's yes) and the night's "noted cried 4 times" are **handed on**
  (BACKLOG) if this session can't build them whole.

## 6. Flows and return paths

- Tonight → Watch along → the start → one tap → watching. Close → Tonight (the return bar). Reopen → back in.
- Watching → Score it → type → Score it → the landed toast (Undo) → watching, the sheet closed. → a chip → the stage sheet (W4) → back.
- Watching → Score it → type → Note it → the chat line and its toast (Undo).
- Watching → the clock → Set the time → back. → End → the end.
- The end → Reveal Episode 6 (asks first, as every Reveal) / Back to Tonight; How was it? (a GIF); Keep watching → watching.
- A double tap on any start or save does one thing (ref guards); every one-tap save has Undo.

## 7. Left out, and why

- **A Stats tab** (section 2).
- **Reactions** (gone with W1, the user's call).
- **Bingo's door** (gone; the user's "bingo is not fun" stands undecided).
- **Score it ways in A and C** (B chosen; C's voice comes through the keyboard's own mic).
- **Track it? and the night's pattern** if they can't be built whole here: the added-moments path needs the maker's yes, a feasibility ask
  and research, never one person's say-so (custom-moments).
