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

## Round 2: polished and approachable (the user, 2026-12-05)

The user, on the first story: "The design doesn't look great"; asked for a direction (doors across, or a card over a list), they
answered "The design should be polished and approachable. Not gimmicky." So neither drawn direction: the behaviour and structure
stay (R1 to R5, the check's fixes), the look changes.

- **One plain question in sentence case** ("Which game did you mean?"), their words under it; the all-caps labels ("Which did you
  mean?", "How Betting pool plays") are gone. Caps stay for game names, as the gallery has them.
- **One quiet list, not a box per game:** a single panel, hairlines between rows, each row the pictogram, the name, the gallery's own
  line, and a radio circle (the system's empty ring; picked, a bone fill with a tick). The picked row is a faint lift, not a white
  plate with a yellow outline, so yellow is Start alone. "Closest to your words" under the AI's pick. Can't be had: quiet, no
  radio, its reason as its line (a Coming pill for one still coming).
- **The picked game's card over the show's art** (the title card's colour and wash, contained): its name, "You said …" when it's
  the one their words pointed to, how it plays in whole sentences (never cut mid-word), its length and size.
- **Start alone at the sheet's foot;** Open it to change more and Change the words below, in the flow.
- Checked again with real art (`check-describe-choice.js --art`): every check passes, no words over words.

