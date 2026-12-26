# Games for a story: the build

The user's yes, 2026-12-26 ("I think agree with your picks. Essentially we can community settle, ask gpt again (or for the first time if it's after the episode), or tap into a question and ask for that one question."). What it looks
like and why: [design-round/scripted-games-shape.md](design-round/scripted-games-shape.md); the drawings, `src/new/dev/scripted-lab/`. Branch `story-games`. BACKLOG 1085; Take a sip is 1086, built beside it on `sip`.

**Settled:** the five are answered a card at a time, then listed; what's ticked is what suits the show; a tie goes to everybody else who's seen that episode. No screen says what ChatGPT can't find.

## What a story keeps of its people (the user, 2026-12-26)

"I think scripted shows might be over ambitious in all the stats it gets. So many small nuances aren't covered in recaps." "That's not to say the community can't design it themselves, but that's for them to create not us." "We can even
keep some ambitious stats but leave it blank to be community tracked. Like used magic is a great thing that people might want to do."

- **From recaps, by our AI:** only what every recap says. Who's killed off or written out, who got together, who broke up, and the write-up.
- **Counted by whoever watches:** a couple of things the show's known for ("Used magic"), blank till somebody taps them. While you watch, tap the face of whoever just did it; it goes on that character's page. Several people counting the
  same episode: the middle number, so nobody can run it up. Nobody counted: blank, never 0. Our AI never fills one in. This and the game Every time are one thing.
- **Anybody's own moment** stays as it is: added by hand, looked up by our AI, put right by a person.
- **All of it is worked out as a show's added** (the user: "I don't want to have to ask Claude code to customize things like this all the time when adding new shows"). Setup already knows a story from the rest, and that alone turns these on;
  what's worth counting on this one is asked in the same question that writes its rules, and what people call everybody as its cast's filled in. Shows added before get both by themselves, the next time the daily job looks at them. No show's
  named in the code.
- Start a game leads with these games on a story, never with one that scores characters by what they did. Nothing saved is deleted.

## The game

A league like any other: its spec asks one question each episode, `{ id: 'see', answer: 'seen', settle: { by: 'seen' }, asked: 'each', points: 1 }`, the way trivia is asked (A13): the episode's five live outside the game's state, the server
hands them to the scorer as a fact, and an answer is `{ [question id]: 'yes' | 'no' }`. So the lock (before you watch), your own pace, spoilers, points, the table, computer players, reminders and the game's card are the engine's.

What differs from trivia: it's about **this** episode, not the one before; its key arrives after, a question at a time, and can change (a wrong one put right); and it doesn't wait for the episode's results, only for you to have seen it.

**A scripted episode is always one where nobody goes home.** So once it's aired the season's shared `noexit` is recorded by itself (no research, no ask), and the game goes on to the next. Nothing else about a scripted show changes.

## What's kept (migration 0530)

| Table | What |
|---|---|
| `story_questions` | an episode's five, one set for everybody on that season: the words, whose picture, small or not, out of the book or not, who wrote them; and the answer everybody shares (yes / no, a few words of why, how it was settled) |
| `story_says` | what somebody who's seen it says they saw: yes, no, not sure. One each |
| `story_couch` | a couch asking itself about one (who asked, when), and its own word once it's settled: yes, no, or nobody's |

A couch's word wins in its own games; else the shared answer; else it's open. A shared answer is ChatGPT's (ours or somebody's own), or everybody's once five people who saw it have said and two thirds agree.

## The two ways, and one

- **Ask ChatGPT**, for everything still open: our bot where it may be asked, else the regular sheet and its link (`/r`, `ai-asks.ts` kind `story`). `answer-codes.js` makeClaims with the trial's own words (`storyClaims`), a few words of why only where nothing
  later's out. Tapped into a question: the same for that one, looking for a transcript, and it picks one of three addresses whole.
- **Ask the couch**, for everything still open, a card each; or for one. It reaches everybody else who's seen it on Tonight.
- **The five themselves:** our bot writes them where it may be asked, else somebody's own ChatGPT does, else a list that fits any story, so there are always five and nobody waits.

## Order

1. The engine: the answer kind, its verdict, points, words, computer players. Unit tests.
2. The tables, the five, the two ways, the couch's settle, `noexit` on a scripted season. A zt fixture over the real routes.
3. The screens: the cards, the page, the question, the sheet, "Rose is asking". At 412, against the drawings.
4. Start a game: "What'll happen?" on a scripted show, first; Surprise me.
5. The book: the choice, the label, the door.
6. A season played through by three people at their own pace; then out.

Then, one at a time and each its own release: Every time (with what's counted, above), I think…, The awards, Season calls, Theories.

A scripted cast's names as people say them ("Snape", never "Severus") are looked up by themselves already, once its cast's in and again after its second episode (`goes-by.ts`), so the five and every page say them.
