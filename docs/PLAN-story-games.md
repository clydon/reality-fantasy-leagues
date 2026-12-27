# Games for a story: the build

**"Will we see it?" is every show's since the `predictions` branch (December 26, waiting on the user's look):** see "On every show", at the end. What's above that is how it began, on scripted shows alone, and still how it works there.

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

- **What's counted:** `watchFor`, or on rules from before setup asked, the first three things our AI had thought of counting each time they happened (`watchOf`): "Used magic", "Met a creature", "Discovered a secret". No job, no ask.
- **While you watch:** the characters' door in the watch along is a wall of faces. What's being counted is lit over it; a tap is one more; Undo is on the line under it.
- **After:** the same wall on the episode's page ("What did you see?"), and − and + on a character's card.
- **What it comes to:** on Characters, "What your couch counted", the middle of what those who counted came to (between two, the lower). Nobody counted: it isn't there, and never a 0. Nobody's numbers but your own from an episode you haven't seen.
- Our AI never writes one, and no game scores by one. Every time (below) is the game of it.

The sentences are found in the write-ups by name (`src/lib/game/story-told.ts`), and only in episodes the reader's seen. `scripts/dev-test/check-story-keeps.js` holds all of it, on ZT Clinic with its rules written the old way.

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

## On every show

The user, 2026-12-26: "A game could be 'curated predictions' from research", and then: "the writer makes a prediction for episode 4 without any knowledge of what actually happened in episode four only what someone could reasonably
ask about episode 4 ... and the decision has no influence on episodes later than 3." BACKLOG 1093, migration 0536.

Offered wherever a season has episodes, by its rules and never its name; never on a sport. It leads a show's Games tab with nothing going, on any show; a kind played out follows it, then the wall. On a story's wall it's first; on any
other it stands after what those shows are watched for (fantasy, who stays, who lasts).

### A writer that can't know

| | |
|---|---|
| What it reads | Our own record of the season as far as the episode before: the write-ups, who won what, who went, who's been met. One function hands it over, `pastThrough(season, episode)` in `src/lib/server/story-notes.ts`, and every read in it stops at that episode |
| What it's told | The last three episodes' write-ups and the last two's results, a numbered line each; what somebody's done again and again; who's in and who's gone; the parts of an episode that have been seen. Never the show, the season, how far on it is, a date or a sum |
| Names | Every person, team, place and part of the show gets a made-up one, by code (`src/lib/game/story-notes.ts`), and the real ones go back after. Whatever else has a capital is taken for a name. A line that names one of two people who share a name isn't told |
| Searching | Off. Somebody's own ChatGPT is given the same notes |
| What's kept | Ten are asked for, each with the line it grew from and what happens in it. Code leaves out one that names anything not in the notes or anybody who's gone; a happening that isn't in them or on a short list; one that isn't a plain yes or no about the next episode; one a write-up wouldn't settle; one that's certain; one that's asked already. At most two about one person or one thing. Five go in |
| Filled up | With what's been happening here, dealt by code (`src/lib/game/story-fill.ts`): the questions nearest even so far, some about either of two people. A moment the rules have and nobody's done yet is never asked about: it'd say it's coming. A story's are still the list that fits any story |
| When | A season's first episode, and one whose last isn't settled: the code's five, at once. As soon as the last is settled the clock has the writer's put over them, if nobody's answered. On a season that's over, when the first person here gets that far |
| Who sees them | Only whoever's seen everything they were written from |
| The answers | Another job, later. Nothing it finds is read by the writer, or by anything that picks, orders or counts the questions |
| Out of the book | A game that takes the book, and says so, is still written the old way: there's no knowing what's in it without knowing what it is |

**Proved** by `scripts/dev-test/check-story-notes.js`: with everything after Episode 3 in the database and with it taken out, what the writer's told for Episode 4 is the same to the letter, and so are the code's five, whom they're about
and their order, and the one the Games tab leads with.

### What it waits for

A story's episode has been once it's aired. Any other show's waits for its results, as every other game on it does: nothing's stamped (`story-been.ts`), so the reveal, the table and the next five go on when they're in. Its answers can come
sooner, from the couch. Its last episode, like a story's, isn't over while something it asked is open: two days from the first answer, or two weeks.

### Settled by what we already know

`src/lib/server/story-record.ts`, in this order, and a person can put any of them right as before:

1. **The results, by code.** A question about something they record (`about`: a moment, and whose) is answered as they come in, and follows them if they're put right. On finished seasons 51 of 72 the writer wrote, and 56 of the 60 code dealt.
2. **Our write-up and results, read.** What's left is asked over them and nothing else, with nothing looked up; each answer has to point at the line it's in. Once an episode, and not on a story, whose write-up is a line or two.
3. **ChatGPT or the couch,** as ever, for what's still open.

**What it asks of our bot:** one to write an episode's five, and at most one more to read its answers and one to look up the rest; the same for everybody on that season, so a season of 14 episodes is 13 to write and up to 26 more, inside the
15 a day the whole site has. With none to ask, the code's five and the results alone still play the game.

### Does it leak?

`scripts/dev-test/story-leak-trial.js`, on ChatGPT's own site, December 26. Four finished seasons of different shows, three episodes each; numbers only, since the questions and answers are results.

| | Questions settled | Came out yes | Guessed right, knowing only the question | Always saying the commoner | As good by dealing the same guesses at random |
|---|---|---|---|---|---|
| Written with no names and nothing to search | 63 | 13 (21%) | 31 (49%) | 50 (79%) | 30 times in 100 |
| Dealt by code, which can't know | 56 | 7 (13%) | 28 (50%) | 49 (88%) | 54 in 100 |
| Written with the names on and searching allowed | 18 | 4 (22%) | 9 (50%) | 14 (78%) | 71 in 100 |

No sign of a leak. **But the third row was there to show this test can catch one, and it didn't:** either that writer kept what it had read to itself, or 18 is too few to tell. So the test says little by itself, and what the rule rests on is
the check above, that nothing later is ever in the words handed over. What's left open is a writer that knows the season from its story alone, names or no.

(A first go at the guesses had the word "Does" changed to a made-up name in every question, by a fault since fixed: 36 of 63 right, and 2 times in 100 by chance. It was asked again clean, which is the first row.)

Most of them come out no. The code's were made nearer even after this (from 17% to 26% yes over 14 seasons), and the writer's asked for the same; how that one does isn't measured.

## What the other guesses go by

The user's rule holds for every guess, 2026-12-26: "for over unders or any kind of guess it should be reasonable to what someone knows up to episode 3 and the decision has no influence on episodes later than 3." Looked at one by one, for
somebody at Episode 3 of a season that's over. **Checked** is by `scripts/dev-test/check-guesses-past.js`, with everything after Episode 3 there and with it gone; **read** is by reading the code.

| The guess | What it goes by | Could Episode 4 or later have a part in it? |
|---|---|---|
| Will we see it? | Our record through the episode before | No (checked: check-story-notes.js) |
| The show's calls (`calls.ts`) | Who's in as of the episode before; the rules as told by then, a moment in turn | No result does (checked). The moment asked about comes from the season's rules, A below. Somebody who comes in later, B below |
| Over/unders in the watch along: the line, and "usual" (`show-calls.ts` usualAt) | The average of the episodes before this one, then what's scored so far tonight | No (checked) |
| The watch along's other calls | The rules and who's in as the episode begins | No (checked); A and B below |
| Over or under in Start a game ("6.5 times") | A number of the catalogue's, 6.5 for a season and 1.5 for a night, or your own | No (read): it's the same on every season and knows nothing of this one's |
| Betting pool, parlays | Even money, your own odds, or a share of what everybody staked | No (read) |
| Season-long guesses (who wins, the final three, how many times) | Whoever's still in as far as whoever starts it has seen | No (read); B below |
| Prices (a team on a budget, the stock market) | Points as far as you've seen | No (read) |
| What a moment's worth | Fixed when the show's rules are scored, by an ask that says how rare it is on the show, and may have read this season whole; a moment new this season is held till it's been seen | A little, on a season added once it was over: half a point more or less for how rare something is. Never a count of this season's (read) |
| Trivia | About episodes you've seen, each dated | No (checked for what's handed out). Its writer searches by name, C below |
| Bingo squares | An episode's are written a day before it airs. A season's own are written searching the whole season, told to name nobody and predict nothing, and checked by a second ask | Its notes, no (checked). The writer, C below |
| The bot you play against | Its call before an episode airs; on a season that's over it's never asked, and plays its fallback | No (read) |
| Computer players | Each one's own copy of the game, as far as it's got | No (read) |
| The played-out cards | Made as far as the furthest person here has got, a week at a time, each choice from the weeks before it, then cut at yours | No (read). In Guillotine, how many computer players and the week it starts at go by that furthest person: somebody further behind may have no card, and never a wrong one |
| Made-for games (the desk's Setup) | Written by an ask that names the show and season and may search | It could: C below. None is made unless it's asked for from the desk |
| What to count on a story | The rules as told by where you are | It was told the whole season's; put right |

**Three things are bigger than a small fix, and are the user's to want** (BACKLOG 1094 to 1096):

- **A. A season's rules are written by whoever's looked at the whole of it.** A twist said to have been sprung partway is held back till you've seen it; a moment nobody marked so ("Beat a Mercenary") can be asked about before it's ever
  come up. For the calls: ask only about what's come up already, or is part of every episode. It changes which question an episode has, so games already played have to keep theirs: each episode's question written down as it's asked.
- **B. Somebody who only comes in later is in the season's list from the start,** so they can be named in a call, a draft or a season guess before they've turned up, and so can a team that doesn't exist yet. Our research says who came in and when
  (about a dozen of the seasons here have somebody); `season_cast.shown_from` is there to keep it and only sports fill it. Fill it from the research, once for the seasons we have, and have the cast, the calls, the drafts and Start a game
  go by it.
- **C. What's written by an ask that searches by name:** a season's bingo squares, trivia written after the season's over, and made-for games. The way round is this page's: give them `notesThrough` in place of the name. Bingo first; its
  squares are moments, which the notes have.

## Order

1. The engine: the answer kind, its verdict, points, words, computer players. Unit tests.
2. The tables, the five, the two ways, the couch's settle, `noexit` on a scripted season. A zt fixture over the real routes.
3. The screens: the cards, the page, the question, the sheet, "Rose is asking". At 412, against the drawings.
4. Start a game: "What'll happen?" on a scripted show, first; Surprise me.
5. The book: the choice, the label, the door.
6. A season played through by three people at their own pace; then out. **Live since 5.26, December 26.**

Then, one at a time and each its own release: Every time (with what's counted, above), I think…, The awards, Season calls, Theories.

A scripted cast's names as people say them ("Snape", never "Severus") are looked up by themselves already, once its cast's in and again after its second episode (`goes-by.ts`), so the five and every page say them.
