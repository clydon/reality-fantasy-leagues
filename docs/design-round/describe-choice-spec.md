# "Did you want this, or that?" on Describe: the page spec (D4)

Step 1 of docs/DESIGN-PROCESS.md (Intent: structure; `journey`, since the question is the path from someone's words to a game),
2026-12-05. The user, the same day: "If it makes better sense, tell them 'did you want this, or that', because if the game we
generate isn't what they want it'll discourage them, and there's also a chance or suggestion makes them think 'hmmm, actually this
other option sounds better'." The evidence is the small ask on the blind bank's 56 held descriptions
(docs/PLAN-describe-anything.md, "D2 and D3 on the held rows").

## The structure: one answer screen, one game slot

Describe's answer is one screen whatever kind of answer it is: **their words, then the game slot, then the actions.** The slot
holds one game when our AI is sure, and a **choice** when the words fit more than one: two or three games in one control, preset to
the AI's closest, the selected one shown in full, with the button reading the game it starts. Learned once: a choice is the sure
screen with a question in the game's place, not a new screen to learn.

Each option is a ready game: the AI names games from the gallery's menu, and our catalog builds each on the server before the
answer arrives, so picking one shows it at once (no second ask, none of the day's ten spent).

| The answer | Share (held, small ask) | People bring | Today | Verdict |
| --- | --- | --- | --- | --- |
| **A choice**: the words fit more than one game | 11 of 56 | Which of these did I mean? Is there one I'd like better? | Doesn't exist. Today's request hands over one game (the wrong one 12 times in 56) or asks "Which game?" with five preset names | **New display**: the choice in the game slot |
| **Not built yet**: the game they mean isn't playable | 4 of 56 | Can I play what I asked for? What's closest? | "Not a game our engine can play yet", the struck words, and only Change the words | **Restructure**: name the game and what it waits on; one that needs a setup opens its own screen; the closest games that play now, as the same choice |
| **The right game, part of it can't count yet** | 7 of 56 | What did I get, and what's missing? | The game, the struck words, the reasons in a grey line | **Keep**: it already says what made it and what didn't. The reader's fix (build what the order can) moves these here from the choice |
| **Sure**: one game | 32 of 56 | Is this my game? | What we heard, the game, Start it | **Keep**: the choice reuses its order and parts |
| **No game in the words** | 1 of 56 | What now? | "No game in those words yet", the closest by tapping | **Keep** |
| **Change the words, from an answer** | | Let me fix a word | The field opens; the answer can't be reached again without closing the sheet or asking again (the wait, and one of the day's ten) | **Restructure**: the field opens with "Back to the answer"; the answer is kept until a new one arrives |

## A choice, in rank order

1. **The question.** The words fit more than one game: which did they mean. (The words of it are Impeccable's, with clarify.)
2. **The options: one control, preset to the AI's closest** (the meant game in 10 of the 11 held choices). Two or three, the
   closest first. Each: the gallery tile's icon and name, the catalog's own line (as the gallery says it), and why it fits these
   words: for the closest, the bit of their words that points to it, quoted; for the others, the AI's line in their terms.
   A game not built yet sits last, in the gallery's own coming or needs look, shown and never chosen: a "coming" one (Me vs the
   bot) and a "needs" one (Season of mini-games, Two shows, Keeper league: the gallery can't start these yet either; a tap on
   their squares only says why).
3. **The selected game in full:** the engine's sentence for this show (what everyone does, how someone wins), its length and effort.
4. **The actions:** Start it (naming the game), Open it to change more, Change the words.
5. **Their words**, as a quote, plain (no marks: marks say what made it into one game; the closest's quote carries that here).
   Where it sits in the first view is PFD's call (context after a wait or a return, against the room the options need).

## Not built yet, in rank order

1. The game they mean, named, and what it waits on (coming: not built yet; needs: what it needs).
2. The closest games that play now (the AI's alternatives; if it gave none, the closest by tapping), as the choice control above.
3. Change the words. Their words with the part that can't count struck, as today.

## Paths and returns

- An option, tapped: selected in place, its sentence and the button follow at once. Not a level (the phone's Back isn't spent on
  it); a second tap does nothing more. Nothing is committed, so no Undo: another tap changes it.
- Start it → the next step of Start a game, as from a sure answer → Back: the choice, that option still selected.
- Open it to change more → the game's screen with what the answer set marked as ours (today's) → Back: the choice, as it was.
- Change the words → the field, their words in it, Build it and Back to the answer → Build it asks again and the new answer
  replaces this one; Back to the answer returns without asking.
- Leaving (the sheet closed): the answer and its choice wait while the app's open (ai-jobs keeps them), and open as they were;
  a reload starts the sheet fresh, as today. A wait still going survives a reload for 30 minutes.

## What the screen needs from the answer

One AI turn returns, for each option: the gallery game it names, its line in their terms (the closest: their quoted words), and
its state (plays; needs, and what; coming, and when). For each that plays, the server builds it (the spec, the engine's short line
and sentence) and checks it, so a tap shows it at once. An option that doesn't build on this show's page is dropped, never shown
broken (BACKLOG 404's cards). A not-built-yet answer names the game it means and its alternatives the same way.

## Left out, and why

- **More than three options:** a vague sentence fits half the gallery; the AI offers two or three, and three is what can be
  compared at once.
- **Asking the AI again to compare or explain:** one AI turn (decisions.md, 2026-11-17); each option is already a game.
- **Every option's full rules at once:** the selected one's sentence only; the others a line each.
- **Starting straight from a row:** the selected game's sentence is the check that it's the game they meant before it starts.
- **"Tell me when it's ready" for a coming game:** no notification exists for it; an idea for the backlog, not this round.
- **Sports:** this round is shows (the small ask's menu is the shows' gallery); sports' Describe is BACKLOG 401.

## How it's judged

- The bank's held descriptions: right, a choice with the meant game, or "not yet" said so, 95% or more; sure on a game they didn't
  mean, 2% at most (the small ask: 54 and 1 of 56).
- Live, once on: how many choices end in a started game; how many start on an option other than the closest (the "this other one
  sounds better" the user hoped for); Change the words after a choice (a miss).

## Round 3: your words, then your game (the user, 2026-12-05)

The user, on round 2's story: "did we lose functionality? I don't see a redesign of 'what everyone should put their chips on'";
"we are taking into consideration the end goal of this gpt and llm output, where we can view and tweak the settings if we changed
our minds"; "What about the game preview? We have that functionality." Two global rules came with it (DESIGN.md: No White Blocks,
Connected Group; chosen and answer states only, the on-air plates stay white: their answer).

**The structure now: the answer leads into the game's own setup screen.** Describe's level shows the answer's head (a sure answer:
"Here's your game", their words marked, the game named, the AI's questions each as a connected group; a choice: "Which game did you
mean?", their words, the games as one group), then the picked game's own Set it up screen under it (bold-sheet's BaseBody: its title
card over the show's art with "You said …", Try it when previews are open, how long, every setting a row that opens its control),
and its Start bar at the sheet's foot. "Open it to change more" and the separate card are gone: the screen they led to is here.
- Picking another game of a choice swaps the screen below; each game keeps what was changed on it (bold-sheet `answered`, by the
  answer's key), and Done from a setting comes back to the answer as it was.
- Today's request's questions keep their behaviour (another answer asks our AI again), now said under each group.
- Starting the game ends the answer (the job and the kept changes cleared).
