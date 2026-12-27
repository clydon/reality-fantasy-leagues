# Games for a story: the build

The user's yes, 2026-12-26 ("I think agree with your picks. Essentially we can community settle, ask gpt again (or for the first time if it's after the episode), or tap into a question and ask for that one question."). What it looks
like and why: [design-round/scripted-games-shape.md](design-round/scripted-games-shape.md); the drawings, `src/new/dev/scripted-lab/`. Live since 5.26, December 26. BACKLOG 1085; Take a sip is 1086, live since 5.25.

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

**Built, part A (what's unreliable goes), December 26.** One place decides it, `src/lib/game/formats/story-moments.js`: of the moments a scripted show's rulebook builds, only killed off, written out, back again, got together and
broke up hold, and anything a person added; the rest are switched off as they're read (`rulebook-moments.js` momentsFor), for every season there is, with no show named and no job to run. Rules compiled before are read without them
(`heldData`, `db/rulebooks.js`), results that have them stay where they are and aren't asked about, settled again or shown (`goneResults`).

| Where | What a story has |
|---|---|
| Setup's question | "Got together" and "Broke up", and `watchFor`: up to three things to count by eye, a few words each, never researched (part B's) |
| Characters (`src/new/show/story/characters.tsx`) | Who's who, large, with who plays them. Whoever a write-up names stands with the last sentence that names them, those in one sentence together, newest episode first; then who's gone, then everybody else. No Faces and Stats |
| A character's card | What happened to them, plainly, and every sentence that names them, by episode with its picture; nothing told yet: their picture, large. No bars, stats or Compare |
| An episode's page | Its write-up, anything big that happened, then who's in it. Never "who did what" on its way |
| Tonight | No Stats; its episode by its name; "The characters", never how many are still in |
| The watch along | No "Not scored" and no Score it, but for somebody's own moment or a game that counts by one; its characters' door, and a game's own |
| Start a game | No kind that scores by moments, till somebody's added their own to count; and none about who goes home or who's left (the user, 2026-12-26: "Remember Harry Potter is scripted, so it's not a competition show"), though people in one can be killed off. Both are said under Not on this show. What's left, in this order: Will we see it?, Read each other, Trivia, Take a sip. Nor any that only asks about what they do (Over or under, The show's calls, Who does it most) or a question of your own on the wall, since till somebody's added things to count all there'd be to ask about is who got together. A new person's first game goes by the same rule and opens on Will we see it? |
| A game made before, by those moments | Its rules, points and history to its end (`blocks.everything`, only in memory). Our bot isn't asked for them any more: from then on they're in only if somebody puts them in |

**Built, part B (counted by whoever watches), December 26, on the branch: waiting on the user's look.** `src/new/show/story/count.tsx`, `src/lib/server/story-counts.ts`, migration 0535 (`story_counts`: one person's own tally of one
character doing one thing in one episode).

- **What's counted:** three things that are fun to count (below), and until a show from before has been asked about, the first three our AI had thought of counting each time they happened (`watchOf`).
- **While you watch:** the characters' door in the watch along is a wall of faces. What's being counted is lit over it; a tap is one more; Undo is on the line under it.
- **After:** the same wall on the episode's page ("What did you see?"), and − and + on a character's card.
- **What it comes to:** on Characters, "What your couch counted", the middle of what those who counted came to (between two, the lower). Nobody counted: it isn't there, and never a 0. Nobody's numbers but your own from an episode you haven't seen.
- Our AI never writes one, and no game scores by one. Every time (below) is the game of it.

The sentences are found in the write-ups by name (`src/lib/game/story-told.ts`), and only in episodes the reader's seen. `scripts/dev-test/check-story-keeps.js` holds all of it, on ZT Clinic with its rules written the old way.

**Which three (the user, 2026-12-26: "used magic is fun, discovered a secret is not. We need to make sure our prompt get us fun stat ideas").** Nobody had ever asked for fun ones. Now it's asked for as a running joke, the thing
that makes somebody on the sofa shout "there it is again!", in one place: `src/lib/game/formats/fun-counts.js` has the question, the same rules in a few lines for setup's own question, and what's made of either's answer.

- **Eight are asked for, three are used:** the first signature ("Used magic"), the first habit ("Ate a sweet") and the first line (Said “Muggle”), never two for the one moment; a kind with none that'd do is filled from the rest, and a line the answer itself says comes round less than three times an episode stands behind one that does. The others
  are kept as spares. Code throws out what's too long, a name, the story's own turns, anything that judges how it was done, and what fits any show.
- **A new show** has three from its first minute, out of the question that writes its rules. Those are duller than the question gives on its own (tried on Harry Potter: "Cast a spell, Read a book, Wore school robes" to "Used magic, Ate a
  sweet, Said Muggle"), so **every story somebody follows or plays is asked about once by itself**, new or here before, on the bot's clock, as what people go by is (`src/lib/server/fun-counts.ts`; `STORY_BOT=off` stops it). A few hours clear of
  anybody's last tap, so nothing changes in front of somebody watching.
- **They're the season's own from then on, and from anybody's first tap before it** (`story_watch`, migration 0537), never its rules': a later check of those changes nothing people are counting, and no game's rules or points move for it.
- **What's been counted is somebody's:** one kept in the same words goes on. One that goes leaves the wall and the cards, and its numbers stay on Characters under its name.
- To try the wording: `node scripts/fun-counts-question.js --show="..." --season="season 1"` prints it, and `--read=<answer's file>` says what would be counted, what's spare and what's thrown out, with why.

## The game

A league like any other: its spec asks one question each episode, `{ id: 'see', answer: 'seen', settle: { by: 'seen' }, asked: 'each', points: 1 }`, the way trivia is asked (A13): the episode's five live outside the game's state, the server
hands them to the scorer as a fact, and an answer is `{ [question id]: 'yes' | 'no' }`. So the lock (before you watch), your own pace, spoilers, points, the table, computer players, reminders and the game's card are the engine's.

What differs from trivia: it's about **this** episode, not the one before; its key arrives after, a question at a time, and can change (a wrong one put right); and it doesn't wait for the episode's results, only for you to have seen it.

**A scripted episode is always one where nobody goes home,** so no results are ever waited for. Every read of a game that asks these puts on its copy which of the season's episodes have been (`ep.been`, by the clock; `src/lib/server/story-been.ts`), and that
counts as results having come: the game, whoever's mark it is and the reveal all go on to the next. Never saved.

**It isn't over while its last episode has something open** (`state.storyWaits`, put on the same way): nobody's won till it's known what happened. All of them in ends it; so do two days after the first came in, whatever's still open then, and two weeks where nobody ever asked.

## What's kept (migration 0530)

| Table | What |
|---|---|
| `story_questions` | an episode's five, one set for everybody on that season: the words, whose picture, small or not, out of the book or not, who wrote them; and the answer everybody shares (yes / no, a few words of why, how it was settled) |
| `story_sets` | our bot's work on an episode's five: being written or answered, till when, and when each was last done. Five out of the book are a set of their own |
| `story_says` | what somebody who's seen it says they saw: yes, no, not sure. One each |
| `story_asks` | a game's own word on one: its people asked (who asked, when) and what they made of it, or what somebody's own ChatGPT said |
| `shows.from_book` | whether the show's from a book, as TMDB's keywords have it (the daily listings job); only then can a game ask out of it |

A game's own word wins in that game; else the shared answer; else it's open. What comes home by somebody's own link is that game's word, and everybody's once two people's agree. A shared answer is ChatGPT's (ours or somebody's own), or everybody's once five people who saw it have said and two thirds agree.

## The two ways, and one

- **Ask ChatGPT**, for everything still open: our bot where it may be asked, else the regular sheet and its link (`/r`, `ai-asks.ts` kind `story`). `answer-codes.js` makeClaims with the trial's own words (`storyClaims`), a few words of why only where nothing
  later's out. Tapped into a question: the same for that one, looking for a transcript, and it picks one of three addresses whole.
- **Ask the couch**, for everything still open, a card each; or for one. It reaches everybody else who's seen it on Tonight.
- **The five themselves:** our bot writes them where it may be asked, else somebody's own ChatGPT does, else a list that fits any story, so there are always five and nobody waits.

## Where it's told

| Where | What |
|---|---|
| Before you watch | a card a question, then the five listed, yours to change; the same in the game's own page, listed from the start |
| The reveal | **With some in:** a slide like any game of questions', "3 of 5 right", each one ticked or put right, then the table. **With none in:** it's the last slide, "Did we see it?" and what you said, and the yellow is Get the answers, which opens the page and asks at once. A move that's due waits on Tonight |
| Tonight | a row under Watch Episode 2, "Get Episode 1's answers", while nobody's asked; gone as soon as any are in. "Rose is asking" over everything, while somebody is |
| The game's page, the Games tab, Home | nobody's anywhere till something's in: "Answers to come", never "Tied 1st"; an episode with nothing in has a dash, never 0 |
| One episode's game | the same, and it isn't over till its answers are in; then who won, in the reveal, under Ended with Ep 1, and on Home |

**The book.** "Book spoilers" stands on the game's own page, its page of questions, its line on the Games tab and in Settings; and wherever somebody could come into it (Join, its link, an invite) it says what that means: "Its questions can give away what's ahead in the book."

## Order

1. The engine: the answer kind, its verdict, points, words, computer players. Unit tests.
2. The tables, the five, the two ways, the couch's settle, `noexit` on a scripted season. A zt fixture over the real routes.
3. The screens: the cards, the page, the question, the sheet, "Rose is asking". At 412, against the drawings.
4. Start a game: "What'll happen?" on a scripted show, first; Surprise me.
5. The book: the choice, the label, the door.
6. A season played through by three people at their own pace; then out. **Live since 5.26, December 26.**

Then, one at a time and each its own release: Every time (with what's counted, above), I think…, The awards, Season calls, Theories.

A scripted cast's names as people say them ("Snape", never "Severus") are looked up by themselves already, once its cast's in and again after its second episode (`goes-by.ts`), so the five and every page say them.
