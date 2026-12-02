# Make a game on the episode you're watching (shows)

A human walkthrough design session ([HUMAN-WALKTHROUGH-DESIGN.md](../HUMAN-WALKTHROUGH-DESIGN.md)), 2026-12-02. The walk is round 18
of [WALKTHROUGH.md](../WALKTHROUGH.md). The sports sibling is [make-a-game-journey.md](make-a-game-journey.md) (built:
[PLAN-make-a-game.md](../PLAN-make-a-game.md)); this is the same sheet, cards and promises for a show's episode.

**The ask (the user, 2026-12-02):** "sports have watch along/live games you can add, but shows don't. Can we design and add that?
The results will either have to be researched and/or honor based answered or answered from the live 'score it'. Let's think this
through: what is the best user experience for all types of players."

**Status:** settled (2026-12-02: Round 2's answers below, its two questions answered at the foot), redrawn on the mock and walked again (story:
https://claude.ai/artifact/PFW9D5HKEGtmtt81DJ5hZG). Nothing in the app is built. The engine steps it needs are listed under "The
engine step it needs".

## Round 2: the user's answers (2026-12-02)

- **What's offered depends on the show** (the user: "the games that we are allowed to add need to take into consideration the
  show's rulebook, the show's stage, and other factors that could change what watch along games and its parameters are available").
  The menu and every setup's choices are worked out from the season's state at your point, never a fixed list: see "What decides
  what's offered" below.
- **The UI stays very close to sports'** ("for additional user comfort/familiarity"). The sheet already was; the call card is now
  the sports call card's anatomy (a small "whose call · when" line, the question, answer buttons in a grid, faces on the answers once
  closed, "You called it, +1", the "Calls tonight" tally), with the show's faces and tribe colours where sports has team marks.
- **Decided the moment it's scored** (question 1; the user: "having it 'determined' during the game makes the user have a sense of
  accomplishment without having to wait for something they already saw ... sure we can make a correction both mid-watch or the
  research itself makes that correction automatically"). A call is settled when someone scores its answer, at that moment, with no
  Draft mark: "You called it, +1". It can be corrected mid-watch (someone scores a different answer: "Which is right?") and research
  corrects it automatically afterwards, with a line on the card and a notice to its players. This is a watch-along call's rule; a
  season game's live points stay the community-scoring draft they are.
- **Computer players are optional** (question 2: "the games could have optional bots yes"): any call or pool can add them, off unless
  you do; alone, the setup offers them first.
- **Call it and couch polls fold into this sheet later** (question 3: "it probably should because its redundant ... but i agree, its a
  later step"). BACKLOG 330.
- **A watch-along game is for the episode only** (question 4). One the episode leaves undecided (a Traitors episode that ends before
  the murder or the banishment is shown, a Survivor two-parter, a "to be continued") offers, when you finish the episode, to **carry
  it to the next episode as a one-episode game**, everyone's answers carried and changeable until that episode starts. The user isn't
  sure how often it applies: it's offered only when the episode ends with the call undecided, never otherwise. See "Carried to the
  next episode".

## The person, the moment, the goal

- **Conor tinkers, Wednesday, live, the couch on the sofa, 22 minutes into Survivor.** The tribes are walking into the reward
  challenge. "Everyone call who wins this. And who goes home tonight." He wants it made before the challenge starts, in under 20 s,
  without leaving the live view.
- **Andrew drives by.** At the same moment he's at his desk with the episode on a laptop. The push says what Conor asked; one tap,
  an answer, gone again.
- **Joanna forgets, and watches Thursday at her own pace.** Conor's call should meet her where it met everyone else: at minute 22
  of *her* episode, with the same two minutes to answer. Nothing about who won reaches her before her episode does.
- **Riley, alone with The Traitors.** No couch. "Who gets murdered tonight?" She'd like to keep score of her own calls, maybe
  against the computer.
- **Sam is on the couch but plays none of its season games.** He watches every week; a call is the easiest game there is to join.
- **The picture-first partner** won't read the question. The answers have to look like the people and tribes on the screen.

What changes it: live or behind; in the live view or watching on the TV with the phone down; the couch there or not; the segment
already happened at your point; nobody scores it; a question the rulebook doesn't have ("Does Jeff say 'dig deep'?"); the show
isn't a competition (a talk show, SNL: only your own questions).

## The walk, today (round 18; the expectation written before each step)

`node scripts/dev-test/walkthrough.js --world=show --only=night-live,night-tonight,night-games-tab,night-chat`: alex, new-fixture's
couch on ZT Survivor 51, Episode 6 on air 30 minutes.

| You do | You'd expect | What happened | Verdict |
|---|---|---|---|
| Start watching, look over the live view | A game button, like the sports live view's | The race card (Couch Cup, draft), the feed ("Nothing scored yet tonight"), a chat button and **Score it · next: Reward**. Nothing to make | Surprise |
| Open the room | The couch's chat, a game button by Send | Reactions: Bingo, five reactions, GIF, "Say something at 21:30". No game | Surprise |
| Try Score it | It's for what happened | What happened?: faces, segment tabs (Reward, Immunity, Tribal Council, Fire-making), tiles. The right tool for *after*; nothing for *before* | As expected (and a clue: it already knows the next segment) |
| Open Tonight while it's on | Episode 6 on now and a way to play along on it | Start watching, Before you watch (Locked), Your games, Stats. Nothing to play on the episode that's on | Surprise |
| The Games tab | A way to make a game on the rest of it | "For Ep 6 · Start a one-episode game · anyone on the couch can join" and "Also each episode: bingo, trivia, calls and polls" (folded) | Close |
| Tap it | Start a game on Episode 6, said | Choose a game, step 1 of 3, opening on **Fantasy leagues** (season-long). No episode named anywhere in the sheet | Surprise |
| Predictions | Who wins immunity, quick | A Prediction sheet: "Who goes home? Who wins immunity? Does anyone find an idol? **3 guesses before each episode**" — closes at airtime | Surprise: too late by design |
| The Chat tab | A way to turn a question into a call | GIF, a message box, Send. People type "who are we starting this week" and "called it" there | Surprise |

**The brief, from where they got lost:** the impulse ("everyone call it") has nowhere to go once the episode starts. Today's
pre-episode pieces (Call it, polls, the Prediction sheet) all close at airtime; Start a game is a season-long gallery three steps
deep; the chat has no structure, no score and no spoiler guard. What already exists and must be reused: Score it knows the
season's segments, the answer type of every moment ("pick a tribe", "pick any", faces) and which segment is next at your moment;
community scoring places a result at its episode moment and covers it until each person reaches it; the sports sheet's squares,
slots, Start it with Undo and its call card.

Noticed, not filed (round 18, for the sports owner): the sports Make a game sheet opened with "This game · Before the start" while
the Eagles at Jets game was in the 3rd quarter, then read "Q3 6:41" on the next screen; and the sports walk's `make-main` couldn't
press Start it in the stand-in world (it may be the world's data, not the app). Both are written in WALKTHROUGH.md round 18.

## What must be true (Perception-First Design, R1 to R5)

**The problem.** Mid-episode, someone wants the couch to commit to a call on what's about to happen, and everyone else to answer in
seconds, wherever they are in the episode, without missing the show and without anyone behind being spoiled. The person's eyes and
mind are on the TV: the phone gets a glance.

- **R1 (load, L0).** Making a call is at most two taps from the sheet, every choice preset to the moment (the next segment, its
  answer type, two minutes); answering is one tap on the card already in front of you, with nothing to read past the question.
  *Citations:* Cowan (2010) for 3 to 5 chunks under split attention; Hassin et al. (2009) for background noise taking working memory.
- **R2 (first view, L1).** The menu's squares and the card's answers are drawn as the answer itself: the castaways' faces, the
  tribes in their colours, Yes and No, a number with up and down. The door sits in the live view's thumb row, beside Score it, in
  the first phone view. *Citations:* Lindgaard et al. (2006) for the 50 ms judgement; Leder et al. (2004) for recognition before
  classification.
- **R3 (fluency, L2).** One wording and one look everywhere a call shows (the sheet, the card, the push, Tonight, the recap), the
  same as the sports sheet's (squares, slots with ▾, Start it, Undo), with a call decided the moment it's scored (Round 2: no Draft mark).
  *Citations:* Reber & Schwarz (1999) for fluency read as truth; Alter & Oppenheimer (2009) for its spread to trust.
- **R4 (expectation, L3).** Everyone meets a call at the same point of the episode, on their own clock, its time left a ring that
  empties; an outcome only ever arrives covered, naming nothing, and never before that person reaches it. *Citations:* Clark (2013)
  for a matched prediction reading as fair; Seckler et al. (2015) for trust as a perceptual result.
- **R5 (the decision, L4).** Picking the answer is the only decision when answering. Start has a 10-second Undo; an answer changes
  with a tap until the ring empties; how it's decided is one concrete line before Start ("Decided when someone scores it. Research
  checks it after."). *Citations:* Hertwig & Erev (2009) for showing over describing; Trope & Liberman (2010) for near-term,
  concrete words.

**The gap:** today's Call it and polls fail R4 (they close at airtime, not at your moment) and R1 (separate sheets, before the
episode only); Start a game fails R1 and R2.

## Familiar apps first

- **Twitch Predictions** is the nearest job: a streamer opens a question mid-stream with two or more outcomes and a timer; viewers
  pick in a tap on a card that shows the timer draining and how many are in; it locks; the streamer resolves it (honor) or refunds
  it. Borrowed: the question card with a draining timer and "N in", picks hidden until it locks, and a person settling what the
  feed can't. Not borrowed: points to wager (the couch's tally is enough; no currency to explain).
- **HQ Trivia and Kahoot:** a ring that empties is understood without words; answers are big tiles. Borrowed: the ring.
- **YouTube and Discord polls:** a question in the chat stream, answered in place, results as bars. Borrowed: the card lives where
  the talk is (the live view's feed and the room), not on a separate page.
- **Our own sports sheet** (the strongest precedent for these people): squares drawn as the answer, a slot ▾ for what can change,
  Start it with Undo, the call card in the chat with "N in", locked, settled in place, a night's tally. The show version keeps all of
  it, so a couch that does both never learns two things.

## The design

**Make a game**, one sheet with the sports sheet's shape, on a show's episode. A **call** (one question everyone answers) is what
it's mostly for; an over/under, a castaway pool and your own question are the rest.

### The doors (three, as on sports)

1. **The live view's thumb row:** a game button between the chat button and Score it, the Games tab's own gamepad icon (people
   already know it means games), 56 px. It opens the sheet at your moment. When a call is open on your clock, the button shows a
   small ring of its time left, so a second call isn't made on top of it by accident.
2. **Tonight's episode card,** under Start watching (or Keep watching): a quiet outlined row, "Make a game on Episode 6 · calls,
   over/unders, your own". From an hour before airtime until you've seen it.
3. **The Games tab's For Ep 6:** "Make a game on Ep 6" replaces "Start a one-episode game" and opens the same sheet; "Every kind of
   game" at the sheet's foot is today's Start a game (the gallery), so nothing is lost.

### The sheet's first view (the menu)

- Title **Make a game**, under it the episode and your point: `Episode 6 · at your 22:04`.
- Chips, as a couch talks: **For now · Call it · Over/under · Castaways** (the show's word for its people) **· Your own**.
- One line: "Each square is a starting point. Tap a slot ▾ to change it."
- **For now** is four squares fitted to your moment (from the rulebook's segments and what's been scored at your point):
  1. **Who wins Reward?** (drawn as the two tribe tiles in their colours; slot `Reward ▾`, any segment still to come);
  2. **Who goes home?** (four faces and "+9"; no slot: it's tonight's Tribal);
  3. **Votes against whoever goes: over/under `4.5 ▾`** (the number with up and down arrows);
  4. **Each picks a castaway to `get a vote ▾`** (a face and a ballot).
  After the couch has played a night, an **Again** square leads ("Who wins Immunity? · last week Riley 2, you 1").
- **Call it** lists every call still to come tonight, segment by segment, each drawn by its answer type. **Over/under** the season's
  amounts (votes read; the show's own). **Castaways** the moments a person can do (get a vote, find an idol, win anything, play an
  idol). **Your own**: a question in your words.
- A call already open on the same thing leads the menu instead: "Riley's call is open: Who wins Reward? · Answer it".
- Everything comes from the season's rulebook (`entryShapes`, the same source as Score it): Big Brother gets HOH and Veto, The
  Traitors who's murdered and banished, a talk show only Your own. Never one show's list in code.

### The setup (a tap on a square)

Controls, not a sentence, like the sports setup:
- **The question,** drawn as its answers (the tiles people will tap), with the slot to change the segment or the moment.
- **Answers close in** `1 min · 2 min · 5 min` (2 by default), and under it in plain words: "At 24:04 in the episode, for
  everyone at their own point."
- A pool: **What counts** (icon squares), **Castaways each** (1), **How you pick** (Pick in private / Draft in turns, the sports
  tiles), counting **the rest of tonight** from the next segment.
- **Your own:** a text box ("Ask anything that happens tonight"), the answers `Yes / No` by default, or `+ An answer` up to four, or
  `Castaways` (faces).
- **Computer players** (Round 2: optional): a quiet `+ Computer players` row under the setup, off unless added; alone, it's shown as
  a stepper at 2, first.
- The summary line above Start: the sentence, then how it's decided ("Decided the moment someone scores it. Research corrects it if it's wrong." Or
  for your own: "You and the couch say what happened.").
- **Start it** (the one yellow). After it: `Made · the couch hears in 10 s · Undo`, and the sheet becomes the call's card with your
  answer to give.

### The call card (as everyone gets it)

The card is the call; it lives in the live view's feed (newest first, held to each person's moment), in the room's chat, and alone
on a call page from the push. **Round 2: it is the sports call card** (src/new/sports/call-card.tsx), with a show's answers:
- **Open:** a small line, the maker's face, `Conor's call`, and on the right the time left as text with a small ring (`1:42 left`);
  the question (20 px, as sports'); the answers as buttons at least 48 px tall in a grid (3 across for three, 2 for two or four):
  a tribe's colour mark and name where sports has a team mark, a face with the name for a person (four across, the rest behind
  `+6`), Yes / No, Under 4.5 / Over 4.5. The foot: `3 in · closes at your 24:04`.
- **Yours picked:** the button fills, as sports' does; the same tap takes it back until it closes.
- **Closed:** answers stay as buttons, now with the faces of who called each; the foot `Closed · 4 in`.
- **Decided, covered:** for someone who hasn't reached the moment it was scored at, the answers sit under the fake blur Score it uses
  for a friend's result: `Decided · tap to see`. Nothing named.
- **Decided:** the answers fold to the sports card's compact row (small chips: the right one with a check, yours with a cross if it
  missed), and the foot `Savu won · You called it, +1` (good colour) or `Savu won · You had Toka`. No Draft mark.
- **Corrected:** `Toka, not Savu · research changed it` under the row (or `· Riley changed it` mid-watch), the points moved.
- **Waiting on what happened:** closed, the moment over on your clock, nobody's scored it: `What happened?` and the answers live
  again, so the card is where it gets scored (the same community result as Score it).
- **Not shown this episode** (research's word, the next morning): `Not shown in Episode 4` · `Carry it to Episode 5` · `Let it go`.
- **The occurrence it means:** a small line under the question when the moment already happened at the maker's point: `The next one
  after 31:10 · not tonight's first`.
- **How it gets decided** (Round 3), under the answers while it's undecided: `Score it when it happens, or it's filled in with
  tomorrow's results`; your own question: `Say what happened on this card when you see it`.
- **The night's tally** under the race card and above the room's input, sports' words: `Calls tonight: Conor 2 · You 1 · Riley 1`.

### Score it's shortcut for calls (Round 3, the user, 2026-12-02)

"'score it' should have shortcuts for ongoing calls ... makes it easier to complete those." Score it's sheet opens with **Calls
waiting** above its faces and tabs: each undecided call at your point (open or closed, nobody's scored its occurrence) as its question
and answers, one tap scoring what happened (the same community result as the tiles below, for that call's anchored occurrence). The
thumb row's Score it wears a count badge while any are waiting (`Score it, next: Reward. 1 call to score`). A tap closes the sheet:
`Savu won · your call's decided · Undo`. Only calls at your point appear, so the list itself never spoils.

### How it's decided (the user's three sources; Round 2: decided at once)

1. **Score it, live:** the moment anyone scores the answer (in Score it or on the card), the call is **decided**, at that result's
   moment on each person's clock: "Savu won · You called it, +1". No Draft mark: they saw it happen.
2. **Corrected mid-watch:** someone scores a different answer: the one answering last is asked "Which is right?" and the most recent
   confirmed counts (community scoring's rule); the card changes in place and says who changed it.
3. **Research, after:** research's results correct it automatically. A call research agrees with says nothing more; one it changes
   reads "Research says Toka · changed" and its players are told.
4. **The couch, for its own question:** anyone in the call answers What happened? on the card; it's decided at once like any other,
   and research is asked too where it can answer.
5. **Not shown this episode** (research's word, by tomorrow): carried to the next episode, if a player chooses (below).

### Which occurrence a call means (Round 3, the user, 2026-12-02)

"If the traitors episode starts with a murder and during the mid game we ask 'who will get murdered' and the episode ends on a
cliff hanger of who'll get murdered, our research should know contextually that we aren't talking about the murder that opened the
episode." A moment can happen more than once in an episode (two murders, two votes, a double elimination), so a call is pinned, when
it's made, to **the next occurrence after the maker's point**:
- The anchor is worked out from what's been scored at the maker's moment (Score it's results then) and the rulebook's segment order:
  `{ moment: murder, after: 31:10, nth: 2 }`, "the episode's 2nd murder", "the banishment at tonight's Round Table".
- The words say so wherever it shows. The square and the card read **"Who's murdered next?"** once one has happened at your point
  (never "tonight"), with a small line under the question: `The next one after 31:10 · not tonight's first`. Anyone who sees the card
  is at or past the maker's point, so naming the first one spoils nothing.
- Score it's shortcut and the card's own "What happened?" score that occurrence only; a result for an earlier one (the opening
  murder scored late) never settles it.
- Research is asked with the anchor in plain words ("Episode 4 opened with a murder. Was a second murder shown in Episode 4, after
  the Round Table? If so, who?"), and its answer is applied only when it names that occurrence. One it can't place (it knows of one
  murder and not which) isn't applied: the card stays `What happened?` for the couch.

### Carried to the next episode (Round 2, settled in Round 3)

An open call is answered by tomorrow's results (the card says so: `Score it when it happens, or it's filled in with tomorrow's
results`), so carrying waits for them. When research says **the anchored occurrence wasn't shown in this episode**, and the rulebook
says that moment can carry (a Traitors murder or banishment, a two-parter), the card says `Not shown in Episode 4` and offers
`Carry it to Episode 5` and `Let it go`; its players get the one quiet morning notice. Carry it makes a one-episode game on the next
episode with the same anchored question ("Who's murdered next?", now that episode's first), everyone's answers carried and
changeable until it starts, in the Games tab's For Ep 5. Let it go ends it with no points. The first to choose decides, Undo for 10 s.
Anywhere the rulebook says a moment can't carry, an undecided call just ends. A call research settles (it happened, nobody scored it)
is decided by research and never offered.

### What decides what's offered (Round 2)

Every square, every setup's choices and every parameter come from the season's state at your point, from what the engine already
holds; nothing is a fixed list.

| What | Where it's read | What it changes |
|---|---|---|
| The show's rulebook | `entryShapes` (segments, their entries and answer types, any-time moments), `kind` | Which calls exist at all: Survivor's Reward and Immunity, Big Brother's HOH and Veto, The Traitors' murder and Round Table. A talk show or series has no segments: Your own only |
| The season's stage | `season.phases`, each segment's `often` (`everyEpisode` / `someEpisodes` / `onePhase` with its phase), `cast.groups.change` | Pre-merge "Which tribe wins Immunity?" (tribe tiles) becomes post-merge "Who wins Immunity?" (faces); a segment of one phase (fire-making, the finale's vote) only in it; groups as answers only while the show has groups |
| This episode | the schedule (a finale, a two-parter), the format timeline (`format-timeline.js`: who's in which group at the episode's start), research's notes on what this episode is | A finale offers its own calls ("Who wins?") under the finale rules ([finale-call-opens-late]); a reunion or recap episode offers only Your own |
| Who's still in | the cast as the episode began (`scoreItFor`'s cast) | The faces on every answer; a group with nobody left is gone |
| Your point in the episode | what's been scored at your moment; Score it's "next" | Only segments not yet scored at your point; the next one leads For now; "too late" moves a square on |
| How reliable a moment is | `momentNotes` (`reliability`, `answeredBy`) | A moment research answers patchily, or the league answers, is offered with the couch as its settler ("You and the couch say what happened"); a moment marked off isn't offered |
| The season's numbers | the season's results so far | An over/under's line (votes against whoever goes: the season's average, to the half), how often a pool's moment happens |
| What the couch has open | open calls on the episode | "Riley's call is open" leads instead of a second one on the same thing |
| Twists | `twists`, the season's added moments | A twist the season has (an idol, a shield) can be called or counted; one it doesn't have isn't offered |
| Live-only or own pace | the couch's games' pace | Own pace by default (each person at their point); a call made under live-only closes on the live clock, said in its line |

The engine step (328) works these out on the server, in one place, so the sheet, the card and the push agree.

### Who sees what, when (the spoiler rules)

- A call reaches each person at its moment on their own clock (the maker's point, plus the live results' 30 s), and stays open for
  the same span of *their* episode.
- **Behind without the live view** (Joanna on the TV, phone down): it's on Tonight as "2 calls from the couch's night · answer
  before you start", open until she starts watching; starting the live view hands them to her at their moments instead.
- **Ahead of it** (someone who's seen the episode when a behind friend makes a call): it's in the recap with how it went; they can't
  answer it.
- Outcomes arrive covered, as Score it results do; the push says only the question and when it closes, never how it went.

## States

| State | The door | The sheet / card | Start / answer | A mis-tap costs, and its undo |
|---|---|---|---|---|
| An hour before airtime | Tonight's row; Games' For Ep 6 | For now: Who goes home?, the first segment's call | "Start it"; closes when the episode starts | nothing until Start; Start's Undo for 10 s |
| On, you in the live view | the thumb row's game button | For now fitted to your point (next: Reward) | "Start it"; closes in 2 min of your episode | as above; an answer tile taps off again |
| A segment scored at your point while the sheet's open | | its square moves to the next segment and says so | as above | the slot ▾ to choose again |
| A call already open on it | | "Riley's call is open … · Answer it" leads | Answer it, or make yours anyway (second) | answering's take-back by the same tap |
| A call open on your clock | the button wears its ring | the card leads the feed | one tap on a tile | tap it again to take it back, until the ring empties |
| Closed, not yet decided | | Closed · N in, everyone's faces on their answers | | none |
| Decided at your point | | covered: Decided · tap to see | a tap uncovers | none (uncovering only shows) |
| Nobody scored it | | What happened? on the card | a tile scores it (a community result) | the result's own Undo ("Savu won Reward · Undo") |
| Behind, not in the live view | Tonight: "2 calls from the couch's night" | the card, open | one tap | as on any card |
| You've seen the episode | | the recap's Calls tonight | | |
| Solo | the same doors | Computer players 2 in the setup | "Start it" | as above |
| A watcher (no season game) | the same doors | the same | the same | the same |
| A talk show or series | the same doors | For now is Your own only | | |
| No connection | | "Didn't start. Try again." the setup kept | | nothing lost |

## Paths a person takes

1. **Live, the main path (Conor, 22:04).** The thumb row's game button: the sheet rises over the live view, the race card dimmed
   behind. **Who wins Reward?** leads For now, Savu and Toka already in their colours. One tap: the setup, the two tribe tiles big,
   "Answers close in 2 min", the line "At 24:04 in the episode, for everyone at their own point. Decided when someone scores it."
   **Start it**: the sheet sinks into a card at the top of the feed, `Made · the couch hears in 10 s · Undo` at the bottom, the ring
   starting to empty. He taps Savu: the tile fills. Under 15 s; the challenge hasn't started.
2. **The couch answers (Andrew, from the push).** "Conor's call · Survivor Ep 6: Who wins Reward? Closes in 2 min." The call page:
   the card alone, the ring at 1:31. Toka. The tile fills, `4 in`, he's gone.
3. **Joanna, Thursday, her own pace.** In the live view at her 22:04 the card slides into the feed: `CONOR'S CALL · 2:00`. She taps
   Savu. At her 24:04 it closes and everyone's faces sit on their answers: three on Savu, Andrew on Toka. At her 31:40 the feed's
   cover appears: `Decided · tap to see`. Tap: Savu ringed, `+1`, Research agrees.
4. **A mis-tap on an answer.** Toka by mistake: the tile fills. Toka again: it empties; Savu: Savu fills. The card never moves.
5. **A mis-tap on the game button.** The sheet opens. Back, X or a tap outside: it closes, the live view as it was, nothing made.
6. **Back part-way.** A square's setup open: the sheet's ‹ or the phone's Back goes to the menu, that square's changes kept on it
   until the sheet closes. Back again closes the sheet: nothing made.
7. **A change of mind after Start.** Undo within 10 s: the card goes, nobody was told. After that, the maker's card has `End this
   call` (under ⋯) until it closes; with answers in it asks "End it? 3 have answered" (End it / Keep it).
8. **Too late.** Reward is scored at an earlier point on his clock while the sheet's open: the square becomes **Who wins Immunity?**
   and the line says "Reward's been scored at your point: Immunity instead".
9. **Nobody scores it.** The challenge ends; nobody opens Score it. The card, closed: `What happened?` with Savu and Toka live again.
   Riley taps Savu: `Savu won Reward · Undo` at the bottom, the card decided as a draft for everyone at that point.
10. **Your own question.** Your own › "Does Jeff say dig deep?" › Yes / No › Start it. After it happens, the card asks `What happened?`
    of anyone in it; Riley says Yes, then Andrew says No: Andrew's card asks "Which is right? Riley said Yes" (Yes / No, his answer
    first).
11. **Alone (Riley, The Traitors).** For now: **Who's murdered tonight?** (faces), Computer players 2. Start it: no Undo line about
    the couch ("Made · Undo"); the computer players answer at once; her tally reads `You 1 · Bot A 0 · Bot B 1`.
12. **No connection.** Start it: "Didn't start. Try again." The setup stays as it was.

## Copy

- Thumb row button: aria `Make a game on this episode`; with a call open: `Make a game on this episode. Conor's call is open, 1
  minute 42 left.`
- Tonight's row: `Make a game on Episode 6` / `Calls, over/unders, your own`. Games' row: `Make a game on Ep 6` / `On now · from your
  point on` (before: `For tonight · anyone on the couch can join`).
- Sheet title `Make a game`, under it `Episode 6 · at your 22:04` (before airtime: `Episode 6 · airs at 8:00 PM`).
- The line: `Each square is a starting point. Tap a slot ▾ to change it.`
- Squares: `Who wins Reward?` · `Who goes home?` · `Votes against whoever goes` · `A castaway to get a vote` · `Your own question`.
- Setup labels: `Answers close in` · `What counts` · `Castaways each` · `How you pick` · `Computer players`.
- Close line: `At 24:04 in the episode, for everyone at their own point.` Before airtime: `When the episode starts.`
- How it's decided: `Decided the moment someone scores it. Research corrects it if it's wrong.` Your own: `You and the couch say what happened.`
- Start: `Start it`. After: `Made · the couch hears in 10 s · Undo`; solo `Made · Undo`. Failed: `Didn't start. Try again.`
- Moved: `Reward's been scored at your point: Immunity instead`.
- Already open: `Riley's call is open: Who wins Reward?` · `Answer it`.
- The card: `CONOR'S CALL` · `1:42` · `3 in` · `Your call · tap it again to take it back` · `Closed · 4 in` · `Decided · tap to see` ·
  `Savu won · You called it, +1` · `Savu won · You had Toka` · `Toka, not Savu · research changed it` · `Not decided in Episode 4` · `Carry it to Episode 5` · `Let it go` · `What happened?` · `Which is right?
  Riley said Yes`.
- Push: `Conor's call · Survivor Ep 6: Who wins Reward? Closes in 2 min.` Never an outcome.
- Tonight, behind: `2 calls from the couch's night` / `Answer before you start, or at their moment in the live view`.
- Tally: `Calls tonight · Conor 2 · You 1 · Riley 1`.
- Screen reader, a tile: `Savu, tribe. Your call. Double tap to take it back.`; the ring: `1 minute 42 seconds to answer`, announced
  at 1 minute and at 10 seconds only.

## Interaction

- The game button is a 56 px square button like the chat button, aria-haspopup="dialog"; its ring is an SVG stroke (transform only,
  none under reduced motion: the time as text instead).
- The sheet is one level with its setups pushed inside it (the sports sheet's), Back closing a setup first; it never stacks a sheet
  on a sheet. Its menu holds the height of four squares whether For now has two or four.
- Answer tiles are a radio group (aria-checked), at least 56 px tall, the whole tile the target; faces in a 4-column grid with names
  under them, the cast beyond 8 behind `+9` that opens the full grid in place.
- The card holds its height through every state (open, picked, closed, covered, seen): the foot line changes words, never rows. The
  feed above the thumb row is the card's slot; the "Nothing scored yet" line it replaces had the same height.
- Motion: the sheet becomes the card by a 240 ms transform and opacity; a tile's fill is instant; the ring empties linearly; the
  cover lifts by opacity over 200 ms. Under reduced motion all of it lands at once.
- The one yellow in the sheet is Start it; on the card, nothing is yellow except your own face mark (the app's "you").

## The engine step it needs (backend first; nothing built)

1. **A show call:** a one-question game for a couch on an episode (sports' `sports_call` generalised, or a show twin of it), made at a
   moment (the maker's episode position, `at`, as sports' `moveMoment`), with a window `closes = at + span` applied on each person's
   own clock; answers stored with the answerer's moment and refused after their window; a call reaches a person when their clock
   passes its moment (live results' reach rule).
2. **What it asks:** a rulebook entry from `entryShapes` (a segment's winner, who goes home, an amount's over/under, a person's
   moment in a pool) or the couch's own question (choices, or the cast). A show's "part" is its segments: a pool on "the rest of
   tonight" counts the moments of segments not yet scored at the maker's point, so research's results (which carry no times) still
   settle it.
3. **Settling:** decided the moment a community result scores the call's anchored occurrence (live-results.ts's slot, matched on
   the anchor, never an earlier occurrence), corrected by a later confirmed one ("Which is right?") or by the season's accepted
   results with a quiet morning notice; research asked about the anchored occurrence in plain words (added-moments, with the episode's
   context: "Episode 4 opened with a murder; was a second shown?"), its answer applied only when it names that occurrence, and its
   "not shown this episode" opening carry-over where the rulebook lets the moment carry; the couch's own question settled by its
   players (couch-answers' rule) and asked of research too.
3b. **The anchor:** `{ moment, after, nth }` stamped when the call is made, from the maker's point and what was scored by then.
4. **The tally** per couch per episode, and the push (to those live or not yet started; never to anyone past the moment).
5. **The screens' review** (docs/UI-REVIEW-MAP.md): the live view, Tonight's row and a Tonight night row for calls (night-rows.ts),
   the Games tab, the strip, the recap and reveal (Calls tonight), notifications.

## Open questions (for the user)

None. Round 1's four are answered (Round 2, top); Round 2's two were answered the same day (the user: "ill take your recs"):
1. **A call research corrects after it was celebrated:** the card and the tally change; players get one quiet notice in the morning
   ("Research corrected Who wins Reward?: Toka. Your call: Savu."), never a push at night.
2. **Carry it to the next episode** is offered only where the rulebook says the moment can carry (the Traitors' murder or banishment,
   a two-part episode); anywhere else an undecided call just ends, no points either way.

**Next:** the build, engine first (BACKLOG 328), then the screens (329).
