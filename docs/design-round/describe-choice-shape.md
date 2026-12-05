# "Did you want this, or that?" on Describe: the shape (Impeccable)

Step 3 of docs/DESIGN-PROCESS.md, on [the spec](describe-choice-spec.md) and [the first view](describe-choice-first-view.md).
2026-12-05. Mode: **Operate** (a task: tell which game, then start it). Refinement of the incumbent world: Lower Third (DESIGN.md)
and the gallery's grammar (parts.tsx: "a white plate is chosen; a dashed edge is can't be had, with why; yellow is Start alone").

## The parts

- **The question:** `QuestionHead`'s 26 px condensed caps, "Which did you mean?", their words under it on two quiet lines at
  most, in quotes (R1: context, not content).
- **The choice:** one `radiogroup`, each option a row built from the gallery's own parts: the base's pictogram (as its square
  has it), the name in 21 px condensed caps, one line. Not chosen: a night panel with a hairline (`OptionCard`'s). Chosen: the
  flow's white plate with the 3 px chyron-line outline and a tick (`CHOSEN`), and it opens to the engine's sentence for this
  show and its length mark (R1: only the chosen one's rules). The closest is chosen to begin with and carries a quiet tag,
  "Closest", its line their own phrase in quotes (R4); the others' lines are the AI's, in their terms, the gallery's plain line
  if the AI gave none (R3).
- **Can't be had yet:** a coming game is the gallery's dashed edge with its Coming tag; a game that needs a setup of its own is
  dashed with what it needs. Both are shown, never chosen (aria-disabled), as the gallery's own squares for them are.
- **The actions:** the sure answer's own: Start, named for the chosen game ("Start Betting pool", the confirm bar's "Draft
  Jelly" grammar; R5), 52 px chyron; Open it to change more, outlined; Change the words, a link. Yellow: Start alone, plus the
  chosen outline (chyron-line, the system's selected-tile outline).
- **Not built yet:** the question's slot says "<Game> isn't ready yet" (or "…needs a setup first"), their phrase in quotes and
  one line on what it waits on, in the ground's own ink: never an error's look (no red, no dashed alert box). Then "Closest you
  can play now" (`Label`) and the same choice; with nothing offered, the closest by tapping (today's squares).
- **Change the words, from an answer:** the field opens with Build it and Back to the answer (outlined), so a mis-tap costs
  nothing.

## Behaviour

- A tap chooses: the plate, the sentence and the button change in the same frame (no request: each option is built already).
  A second tap on the chosen one does nothing. The choice is kept with the answer (ai-jobs' job), so Back from the next step,
  from the game's screen, or after closing the sheet comes back to it as it was; the answer is cleared once its game starts.
- Keyboard and screen readers: a radiogroup ("Which did you mean?"), arrows move the choice, the coming one skipped; each
  option's name, line and state read in order.
- Motion: the chosen one's sentence opens with a 160 ms fade and rise; none under reduced motion. Nothing else moves.

## Words

| Where | Words |
| --- | --- |
| The question | Which did you mean? |
| The closest's tag | Closest |
| A coming option's tag | Coming |
| A needs option | Needs <what it needs> |
| The button | Start <game> |
| Not built yet | <Game> isn't ready yet · <Game> needs a setup first |
| Its line (coming) | We're still building it. These play now: |
| The closest-now heading | Closest you can play now |
| From the field | Back to the answer |

## States checked at 390

Two options and three; a coming option last; a needs option; a long name ("Season of mini-games") on the button; a long
quote (two lines, then cut with an ellipsis, the full words a line above); an option with no AI line (the plain line); Night and
Studio.
