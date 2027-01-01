# Games for a story: the build

> **Status (December 31, 2026):** live: 5.26 (December 26), and on every show as "What happens next?" since 5.37 (December 27). Left: the scripted shows' other games (BACKLOG 1085).

**"Will we see it?" is every show's, as "What happens next?", since the `predictions` branch (December 26, waiting on the user's look):** see "On every show", at the end. What's above that is how it began, on scripted shows alone, and still how it works there.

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
| Setup's question | "Got together" and "Broke up", and `watchFor`: up to five things to count by eye, a few words each, never researched (part B's) |
| Characters (`src/new/show/story/characters.tsx`) | Who's who, large, with who plays them. Whoever a write-up names stands with the last sentence that names them, those in one sentence together, newest episode first; then who's gone, then everybody else. No Faces and Stats |
| A character's card | What happened to them, plainly, and every sentence that names them, by episode with its picture; nothing told yet: their picture, large. No bars, stats or Compare |
| An episode's page | Its write-up, anything big that happened, then who's in it. Never "who did what" on its way |
| Tonight | No Stats; its episode by its name; "The characters", never how many are still in |
| The watch along | No "Not scored" and no Score it, but for somebody's own moment or a game that counts by one; its characters' door, and a game's own |
| Start a game | No kind that scores by moments, till somebody's added their own to count; and none about who goes home or who's left (the user, 2026-12-26: "Remember Harry Potter is scripted, so it's not a competition show"), though people in one can be killed off. Both are said under Not on this show. What's left, in this order: Will we see it?, Read each other, Trivia, Take a sip. Nor any that only asks about what they do (Over or under, The show's calls, Who does it most) or a question of your own on the wall, since till somebody's added things to count all there'd be to ask about is who got together. A new person's first game goes by the same rule and opens on Will we see it? |
| A game made before, by those moments | Its rules, points and history to its end (`blocks.everything`, only in memory). Our bot isn't asked for them any more: from then on they're in only if somebody puts them in |

**Built, part B (counted by whoever watches), December 26, on the branch: waiting on the user's look.** `src/new/show/story/count.tsx`, `src/lib/server/story-counts.ts`, migration 0535 (`story_counts`: one person's own tally of one
character doing one thing in one episode).

- **What's counted:** up to five things that are fun to count (below), and until a show from before has been asked about, the first three our AI had thought of counting each time they happened (`watchOf`).
- **While you watch:** the characters' door in the watch along is a wall of faces. What's being counted is lit over it; a tap is one more; Undo is on the line under it.
- **After:** the same wall on the episode's page ("What did you see?"), and − and + on a character's card.
- **What it comes to:** on Characters, "What your couch counted", the middle of what those who counted came to (between two, the lower). Nobody counted: it isn't there, and never a 0. Nobody's numbers but your own from an episode you haven't seen.
- Our AI never writes one, and no game scores by one. Every time (below) is the game of it.

The sentences are found in the write-ups by name (`src/lib/game/story-told.ts`), and only in episodes the reader's seen. `scripts/dev-test/check-story-keeps.js` holds all of it, on ZT Clinic with its rules written the old way.

**Which ones (the user, 2026-12-26: "used magic is fun, discovered a secret is not. We need to make sure our prompt get us fun stat ideas").** Nobody had ever asked for fun ones. Now it's asked for as a running joke, the thing
that makes somebody on the sofa shout "there it is again!", in one place: `src/lib/game/formats/fun-counts.js` has the question, the same rules in a few lines for setup's own question, and what's made of either's answer.

- **Ten are asked for, five are used** (the user, the same night: "the scripted can have more suggested moments, 5 is probably a decent number"): the first signature ("Used magic"), the first habit ("Ate a sweet") and the first line
  (Said “Muggle”), then the next best, never two for the one moment. Four or three will do; under three it's asked again. And a line the answer itself says comes round less than three times an episode stands behind one that does. The others
  are kept as spares. Code throws out what's too long, a name, the story's own turns, anything that judges how it was done, and what fits any show.
- **A new show** has some from its first minute, out of the question that writes its rules. Those are duller than the question gives on its own (tried on Harry Potter: "Cast a spell, Read a book, Wore school robes" to "Used magic, Ate a
  sweet, Said Muggle"), so **every story somebody follows or plays is asked about once by itself**, new or here before, on the bot's clock, as what people go by is (`src/lib/server/fun-counts.ts`; `STORY_BOT=off` stops it). A few hours clear of
  anybody's last tap, so nothing changes in front of somebody watching; and where somebody's counted one of setup's already, those all stay and the question's only fill the room after them.
- **They're the season's own from then on, and from anybody's first tap before it** (`story_watch`, migration 0537), never its rules': a later check of those changes nothing people are counting, and no game's rules or points move for it.
- **What's been counted is somebody's:** one kept in the same words goes on. One that goes leaves the wall and the cards, and its numbers stay on Characters under its name.
- To try the wording: `node scripts/fun-counts-question.js --show="..." --season="season 1"` prints it, and `--read=<answer's file>` says what would be counted, what's spare and what's thrown out, with why.

## The game

A league like any other: its spec asks one question each episode, `{ id: 'see', answer: 'seen', settle: { by: 'seen' }, asked: 'each', points: 1 }`, the way trivia is asked (A13): the episode's five live outside the game's state, the server
hands them to the scorer as a fact, and an answer is `{ [question id]: a choice's key }`. So the lock (before you watch), your own pace, spoilers, points, the table, computer players, reminders and the game's card are the engine's.

What differs from trivia: it's about **this** episode, not the one before; its key arrives after, a question at a time, and can change (a wrong one put right); and it doesn't wait for the episode's results, only for you to have seen it.

**A scripted episode is always one where nobody goes home,** so no results are ever waited for. Every read of a game that asks these puts on its copy which of the season's episodes have been (`ep.been`, by the clock; `src/lib/server/story-been.ts`), and that
counts as results having come: the game, whoever's mark it is and the reveal all go on to the next. Never saved.

**It isn't over while its last episode has something open** (`state.storyWaits`, put on the same way): nobody's won till it's known what happened. All of them in ends it; so do two days after the first came in, whatever's still open then, and two weeks where nobody ever asked.

## What's kept (migrations 0530 and 0536)

| Table | What |
|---|---|
| `story_questions` | an episode's five, one set for everybody on that season: the words, its shape, its choices, what settles it and what it's worth; and the answer everybody shares: yes, no, or the keys of the choices it was (0: nobody), a few words of why, how it was settled |
| `story_sets` | our bot's getting an episode's answers: till when, and when it was last done |
| `story_says` | what somebody who's seen it says they saw: the choice or choices it was, nobody, or not sure. One each |
| `story_asks` | a game's own word on one: its people asked (who asked, when) and what they made of it, or what somebody's own ChatGPT said |
| `shows.from_book` | whether the show's from a book, as TMDB's keywords have it (the daily listings job); only then can a game take the book too |

A game's own word wins in that game; else the shared answer; else it's open. What comes home by somebody's own link is that game's word, and everybody's once two people's agree. A shared answer is ChatGPT's (ours or somebody's own), or everybody's once five people who saw it have said and two thirds agree.

## The two ways, and one

- **Ask ChatGPT**, for everything still open: our bot where it may be asked, else the regular sheet and its link (`/r`, `ai-asks.ts` kind `story`). `answer-codes.js` makeClaims with the trial's own words (`storyClaims`), a few words of why only where nothing
  later's out. Tapped into a question: the same for that one, looking for a transcript, and it picks one of three addresses whole.
- **Ask the couch**, for everything still open, a card each; or for one. It reaches everybody else who's seen it on Tonight.
- **The five themselves** come round by the show's rules and the episode's number, at once ("On every show"). Nobody's asked for them.

## Where it's told

| Where | What |
|---|---|
| Before you watch | a card a question, then the five listed, yours to change; the same in the game's own page, listed from the start |
| The reveal | **With some in:** a slide like any game of questions', "3 of 5 right", each one ticked or put right, then the table. **With none in:** it's the last slide, "Your guesses" and what you said, and the yellow is Get the answers, which opens the page and asks at once. A move that's due waits on Tonight |
| Tonight | a row under Watch Episode 2, "Get Episode 1's answers", while nobody's asked; gone as soon as any are in. "Rose is asking" over everything, while somebody is |
| The game's page, the Games tab, Home | nobody's anywhere till something's in: "Answers to come", never "Tied 1st"; an episode with nothing in has a dash, never 0 |
| One episode's game | the same, and it isn't over till its answers are in; then who won, in the reveal, under Ended with Ep 1, and on Home |

**The book.** "Book spoilers" stands on the game's own page, its page of questions, its line on the Games tab and in Settings; and wherever somebody could come into it (Join, its link, an invite) it says what that means: "Its questions can give away what's ahead in the book."

## On every show

The user, 2026-12-26: "A game could be 'curated predictions' from research", then "the writer makes a prediction for episode 4 without any knowledge of what actually happened in episode four", and then, of a question about one
person who'd been in the elimination the week before: "it would make us feel like this was a leading question. It makes us suspicious of questions being a red herring or a spoiler." BACKLOG 1093, migration 0536.

Offered wherever a season has episodes, by its rules and never its name; never on a sport. It leads a show's Games tab with nothing going, on any show; a kind played out follows it, then the wall. On a story's wall it's first; on any
other it stands after what those shows are watched for (fantasy, who stays, who lasts).

**The name:** "Will we see it?" fitted a yes or no. "What happens next?" is what's proposed for both kinds of show, and what's drawn; the user's to decide. A game somebody's named already keeps its name.

### Being asked tells you nothing

**The rule: no question, on any show, live or finished, scripted or not, is about somebody we chose.** Everybody it could be is a choice in it. And the kinds come round the same whatever's ahead: which five an episode asks goes by the
show's rules and the episode's number (`src/lib/game/story-shapes.ts` fiveOf), never by what's in our notes, but for one case, a cliffhanger.

| Shape | What it asks | The choices |
|---|---|---|
| Team | Which team wins what every team's in, while whole teams win | One each |
| One of two kinds | "Who goes home, a woman or a man?" A rookie or a veteran | Two, only where that splits everybody still in no worse than three to two, and one person at a time does it |
| Who | "Who goes home?" "Who ends up in the Gulag?" | A wall of faces of everybody still in |
| The few left hanging | The same, first, where the last episode's write-up ends on a few people up for something | Those two to six, and it says so: "Left hanging at the end of Episode 4" |
| How many | "How many go home?" "How many get votes at Tribal Council?" Those two and no others, where it isn't nearly always the same | Three: nobody, one, two or more, around how many it usually is |
| Does it happen | What comes up near half the time here, "Does somebody get a shield?" Where the results have too little: "Does somebody get the giggles?" | Yes and no |

An episode's five: who leaves; two of what's won or who ends up where; one that may or may not happen, by the results; and always one to nudge somebody about. Each list's taken up where the last episode's left off. The one from the
results is, of those near enough even, one the show's own points make the most of (a small moment only where there's no big one), and never being named, chosen, made or put up for something. There's never a second: where there's none, it's
how many, or one more of what's won, and then the list again. A story's: four yes or no's and one "who", of everybody who's been met. Never
a character by name.

**The lists for any story and any show** are what you'd nudge somebody about: seen in a second, honestly in doubt, and never the plot ("used magic is fun, discovered a secret is not": the user, 2026-12-26). Nothing that's certain any week, nothing you'd argue
over (did they lie?), nothing you couldn't ask of a small child's show or a dark one. Rain, a slammed door, the giggles, somebody falling over, something catching fire; who gets in trouble, who cries. Nothing comes round again within four
episodes. And never "do two or more people": nobody argues about that on a couch.

- **A choice can be more than one:** two went home, either's right. Or nobody. Somebody whose name's put right since is still who they were: a choice is kept by their row in the cast.
- **They keep up while nobody's answered.** Whoever went home last time comes off the wall as soon as that's in. From the first answer on they stay as they are.
- **What was asked the old way plays out as it was asked** (`shape` null): yes or no, a point each.
- **The book too,** for a game that asks for it, on a show that's from one: two of a story's five are about the book as a whole ("Does something happen that isn't in the book?", "Does it end where a chapter ends?"), one of anything else's. Nobody's
  singled out in them and none gives away what's in it. The label and the warning at the door are as they were. The ask that settles them may set the episode beside the book, and only for those.

**No AI writes any of it.** The cliffhanger's found in our own write-up by code. Of nearly 2,000 write-ups three said how the episode ended, all of them real; so since December 26 our recap question asks for it: where an episode ended before
showing which of a few named people was going home, one last sentence says so, "It ended with A, B and C up for murder.", and where it didn't, nothing's said. Nothing already written is asked again. It's told as the rest of a write-up is, to
whoever's seen that episode. Where one of the few is down as gone in that same episode, it's not asked: the ones left would say who. (Somebody's own ChatGPT writing one into a link isn't asked for that sentence yet: `answer-codes.js` STORY.)

### What it goes by

Our own record of the season as far as the episode before, handed over by one function, `pastThrough(season, episode)` in `src/lib/server/story-past.ts`; every read in it stops at that episode, but one that only leaves people out: whoever
comes in later (below) isn't on a wall of faces yet. **Proved** by `scripts/dev-test/check-story-past.js`: with everything after Episode 3 in the database and with it taken out, Episode 4's five are the same, with their shapes, every
choice in its order and what each is worth, and so is the one the Games tab leads with.

### Points, and no habit

A right one is worth 1, 2, 3, 5 or 8: by how many there are to choose from and how many are likely to be right, so a guess made blind is worth about the same whichever question it's on. It's said on each question. The table's the points.

Measured on every season that's over in the database, 132 of them, 9,215 questions (`scripts/dev-test/story-even.js`; numbers only):

| Shape | Questions | Choices, on average | Worth | Always the first side / always the second | Came out nobody's | A blind guess gets |
|---|---|---|---|---|---|---|
| Team | 744 | 2.3 | 1 (89%), 2 (10%), 3 (1%) | 41% / 43% of 562 with two | 18% | 0.46 |
| One of two kinds | 832 | 2 | 1 | 51% / 48% | 14% | 0.50 |
| Who | 2,864 | 14.5 | 1 (2%), 2 (16%), 3 (33%), 5 (30%), 8 (19%) | | 14% | 0.45 |
| The few left hanging | 3 | 2 | 1 | too few to say | 0% | 0.67 |
| How many | 827 | 3 | 2 | 33% / 36% / 24% for its three | 7% | 0.62 |
| Does it happen, by the results | 679 | 2 | 1 | 45% yes / 55% no | | 0.50 |
| Does it happen, off the list for any show | 3,266 | 2 | 1 | not known | | not known |

Over every two-way one our results settle, always tapping the first side is right 46% of the time and always the second 49%. On a few shows it's further off, where they record little: America's Got Talent comes out no nine times in 11, and
Big Brother seven in 8. The list for any show is in every episode, and is 35% of all the questions: nothing we keep says how those come out, so whether they're even is only known once people have settled some. Worth measuring after a month.

### A guess never looks like a result

The user, 2026-12-26, of a "No" lit white: "Are these spoilers for the next episode??" So: before, the head is "Your guesses for Episode 5", a question's the big words with its choices under it, your own face is on what you picked, and what you
didn't is as plain to read as before. After, the head is "What happened in Episode 4", what happened is the big words, with a face where it's somebody's, and who guessed it is under that, ticked, with what it paid. Either head stays in the bar as
it's scrolled. The same inside the game's own page, and in the reveal.

### What it waits for

A story's episode has been once it's aired. Any other show's waits for its results, as every other game on it does: nothing's stamped (`story-been.ts`), so the reveal, the table and the next five go on when they're in. Its answers can come
sooner, from the couch. Its last episode, like a story's, isn't over while something it asked is open: two days from the first answer, or two weeks.

### Settled by what we already know

**The results, by code** (`src/lib/server/story-record.ts`): a question about something they record (`about`: a moment) is answered as they come in, and follows them if they're put right. What's left is **ChatGPT's or the
couch's**, as ever, and a person can put any of them right. That's the only asking of our bot there is: most of a story's, and a question or two of a competition's.

### Does it leak?

Nothing about a later episode is read, by code or by anybody, so nothing written from one can show. One thing stands: a show's rules may have been written by somebody who'd read the whole season, so what a part of it is called can be known before it's come up. An earlier version, whose questions were written by ChatGPT from notes with every name changed, was tried on ChatGPT's own site on December 26 (63 questions; 21% came out
yes; a guesser that knew only the question did no better than chance). It showed no leak, and wasn't kept: whatever it wrote was about somebody it had chosen.

## What the other guesses go by

The user's rule holds for every guess, 2026-12-26: "for over unders or any kind of guess it should be reasonable to what someone knows up to episode 3 and the decision has no influence on episodes later than 3." Looked at one by one, for
somebody at Episode 3 of a season that's over. **Checked** is by `scripts/dev-test/check-guesses-past.js`, with everything after Episode 3 there and with it gone; **read** is by reading the code.

| The guess | What it goes by | Could Episode 4 or later have a part in it? |
|---|---|---|
| What happens next? | The show's rules, the episode's number, and our record through the episode before | No (checked: check-story-past.js); A below |
| The show's calls (`calls.ts`) | Who's in as of the episode before; a moment that's come up by then, or is part of every episode by the rules | No (checked): A and B below |
| Over/unders in the watch along: the line, and "usual" (`show-calls.ts` usualAt) | The average of the episodes before this one, then what's scored so far tonight | No (checked) |
| The watch along's other calls | The rules and who's in as the episode begins; for somebody watching behind, only what's come up | No (checked): A and B below |
| Over or under in Start a game ("6.5 times") | A number of the catalogue's, 6.5 for a season and 1.5 for a night, or your own | No (read): it's the same on every season and knows nothing of this one's |
| Betting pool, parlays | Even money, your own odds, or a share of what everybody staked | No (read) |
| Season-long guesses (who wins, the final three, how many times) | Whoever's still in as far as whoever starts it has seen | No (checked): B below |
| Prices (a team on a budget, the stock market) | Points as far as you've seen | No (read) |
| What a moment's worth | Fixed when the show's rules are scored, by an ask that says how rare it is on the show, and may have read this season whole; a moment new this season is held till it's been seen | A little, on a season added once it was over: half a point more or less for how rare something is. Never a count of this season's (read) |
| Trivia | About episodes you've seen, each dated | No (checked): what's handed out, and what its writer's told, C below |
| Bingo squares | An episode's are written a day before it airs, by an ask that may look. A season's own name nobody, by one that isn't told which season it is | No (checked): C below |
| The bot you play against | Its call before an episode airs; on a season that's over it's never asked, and plays its fallback | No (read) |
| Computer players | Each one's own copy of the game, as far as it's got | No (read) |
| The played-out cards | Made as far as the furthest person here has got, a week at a time, each choice from the weeks before it, then cut at yours | No (read). In Guillotine, how many computer players and the week it starts at go by that furthest person: somebody further behind may have no card, and never a wrong one |
| Made-for games (the desk's Setup) | The season's page as somebody who's seen none of it has it, with nothing that says which it is | No (checked): C below. None is made unless it's asked for from the desk |
| What to count on a story | The rules as told by where you are | It was told the whole season's; put right |

**Three could still peek, and don't since the branch `no-peeking`, December 27** (BACKLOG 1094 to 1096):

- **A. The show's calls, and what hasn't come up yet.** A season's rules are written by whoever's read the whole of it, so "Anyone this episode? Beat a Mercenary" could come round before anybody had met one. Now what's asked is something the season's results have
  by the episode before, or something in every episode by the rules that isn't a sure thing, whichever's gone longest without being asked. With nothing fair to ask, only who goes home is. An episode's is written down the first time anybody's shown it
  (`season_calls`, migration 0539; `asked-calls.ts`), so a result put right never changes a question. The first look at a season writes down everything asked before that as it was asked then: games played keep theirs, computer players' calls among them. The watch
  along's calls go by the same for somebody watching behind; on the night, when nobody can know more than the rules do, nothing changes. A talk show's are as they were.
- **B. Somebody who only comes in later, and a team that isn't there yet.** Below.
- **C. What an AI writes about a season it could have read the whole of:** a season's own bingo squares, trivia on an episode with later ones out, and made-for games. Whoever writes them is told our own record as far as the episode it's for (none of it, for squares and games that fit
  any episode), by `pastThrough`, with every name changed (`src/lib/game/blind.ts`, `src/lib/server/blind.ts`), and not which season it is; it's asked not to search, and so is the ask that checks it. The names go back in what comes home. Over all 119 finished seasons on a copy,
  at Episode 0 and halfway, not one name of a person, a team or the show was left in what it's told. The show's own name is told only for squares, and only where it's had other seasons. What's left: a made-for game may be about anything the rules have a moment for, as Start a game's
  own list is.

### Somebody who only comes in later

A season's list has them from the start, so a call, a draft, Start a game, a watch along's choices or the cast could name them before they'd turned up: the plainest spoiler of the three.

- **When they come in** is `season_cast.shown_from`: null from the start, or where nobody's said. It's worked out from our research, which is asked each episode who's new, as results come in, as a season's file goes in, and over every season once a day (`src/lib/server/came-in.ts`). A
  result that has them in it sooner says they aren't new, so somebody who left and came back isn't. On the copy, 33 people over 13 seasons.
- **The rule, everywhere:** they're there from when you've seen the episode they come in at. One place each for the three ways a season's people are read: `SHOWN` for a read of the list, `db/who-is-in.js` (`toCome`) for who's in at an episode, and `ComeInLogic` in `state-logic.js` for a game, where each
  has it beside their name (`inFrom`).
- **In a game** a viewer's copy leaves them out, and any team that isn't there yet: one only they're on, one named after them ("Lou & Zed"), one first moved into past your mark. Nobody can pick them before they're in: a draft, a hat, a computer player. Whoever has them on a team keeps them,
  and then they're there for everybody in that game.
- **An ask somebody sends to their own ChatGPT** lists who they've got to, and the question asks who's new.
- **Not hidden:** the desk, which has to be able to put a season right; and the names a phone's given so it can hide them in the fans' comments (Hide names), which say everybody the season has, in the alphabet's order, and are never shown.

**Proved** by `scripts/dev-test/check-guesses-past.js`: 50 kinds of game started on a made-up season by somebody who's seen four episodes, beside a friend who's seen it all and has the newcomer on their team; then every read the app answers, 2,441 of them, asked as that somebody. None
says a word of who comes in at Episode 5, the team that forms in Episode 6, or anything else ahead. With nobody having said when they come in (`--unsaid`), it finds them at once.

## The last two that picked somebody out

The user, 2026-12-26: a question never picks a person out; everybody it could be is a choice, or it asks whether anybody does. Built 2026-12-27 on `nobody-singled`:

- **Who outlasts whom** has everybody still in it, each in one pair, drawn by luck (`pairs: "all"`; `pairsFrom` in `game-spec/answers.js`). An odd one out makes one pair a three. There are never more than twelve to call: past 25 people, more of them
  are threes. A game that's there keeps the number it has, and its pairs. A game being made has everybody however it was typed (`everybodyPaired`). On its page they come one at a time (`show/pairs.tsx`); a reveal says the pairs that night settled.
- **An episode's bingo squares** name nobody who's in it: the ask no longer lists them, and `parseBingoAnswer` leaves out any square with a name in it. Somebody who isn't one of them (the host) can be. Cards and banks already there stay as they are.

## Order

1. The engine: the answer kind, its verdict, points, words, computer players. Unit tests.
2. The tables, the five, the two ways, the couch's settle, `noexit` on a scripted season. A zt fixture over the real routes.
3. The screens: the cards, the page, the question, the sheet, "Rose is asking". At 412, against the drawings.
4. Start a game: "What'll happen?" on a scripted show, first; Surprise me.
5. The book: the choice, the label, the door.
6. A season played through by three people at their own pace; then out. **Live since 5.26, December 26.**

Then, one at a time and each its own release: Every time (with what's counted, above), I think…, The awards, Season calls, Theories.

A scripted cast's names as people say them ("Snape", never "Severus") are looked up by themselves already, once its cast's in and again after its second episode (`goes-by.ts`), so the five and every page say them.
