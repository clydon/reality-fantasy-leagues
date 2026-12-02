# The league page, round 2: stages, bots, one-episode games and the dials (show games)

> **Status (2026-12-01): Chosen; build it as slice 5 of [show-games-build.md](show-games-build.md).** The user: computer players keep
> their names "as long as we give them a robot nameplate profile picture" (done: a robot face in their own colour, the text tag gone);
> the stage's own place stays beside the overall; the frames picked. Story: https://claude.ai/artifact/Cr8tS34kn4E7TM7syUXz5h. Mock
> frames: `state-stages*`, `state-bots*`, `state-oneep*`, `state-dials*` in `window.CHOSEN` (14 frames). Walk: `walks/dials.js` (17 of 17).
> Lane B's second coverage round ([game-page-coverage.md](game-page-coverage.md), "Lane B's
> rounds"), the sequel to [game-page-lifecycle.md](game-page-lifecycle.md) on the same chosen page and frame. Intent's page spec,
> Perception-First Design's first-view requirements, Impeccable's brief, then the check and its one batch of fixes. Worlds:
> `glance-world.js --state=stages|bots|oneep|dials`.

## 1. Intent: the page spec

### What stays fixed, and the one new rule

The frame is round 1's: the header with your line, four pill tabs at most, yours first, a yellow dot on the tab that needs you, a state
renaming a tab rather than adding one, and no second row of pills. This round's four subjects aren't moments of a season but **shapes
of a game** (stages, who's playing, how long it lasts) and **dials on it** (a captain, a doubled episode, a twist, a bank). So:

> **A shape changes what the header says and what the tabs hold. A dial is a mark where it acts.** A dial never earns a block of its
> own unless it asks you for something (a twist to choose, a stake to set); otherwise it's a chip, a badge or a column on the thing it
> changes. This is the grammar's rule (badge, event, rider, table places: `grammar.ts`), drawn.

| Subject | Kind | Where it lands |
|---|---|---|
| A game in stages | Shape | The header names the stage and the overall; My team is the stage's; Standings is the overall, each stage a segment of its bar; the next stage's draft is the Draft tab, with numbers |
| Computer players | Who's playing | A row like anyone, with a Bot tag on its face (never ringed); in Standings, Scores, plates, you and them |
| Playing against the bot | Who's playing | The bot's call joins everyone's answers once locked, as a row; "You beat the bot" on your result; the bot's season in Standings |
| A one-episode game | Shape | No Standings (one episode's standings are its result): My picks · Picks · Castaways before; Final · Picks · Castaways after, with Again |
| A captain | Dial (badge) | A "C ×2" on the captain's face wherever it shows; who's captain set in the lineup sheet (today's control) |
| An episode counting ×2 | Dial (event) | A ×2 chip on that episode: My tab's head before it, its episode head in Scores after |
| The top scorer's twist | Dial (move, then event) | The chooser gets the move on My tab ("You scored most in Ep 8: choose Ep 9's twist"); everyone else a line on the head ("Alex chooses Ep 9's twist"); once chosen, an event chip |
| A bank with stakes | Dial (rider, table) | The stake sits on each answer (a control, its payoff in words); the bank left in the header's line; each stake's result in Answers; Standings shows the bank beside the points |

### Rank order, per situation

**A game in stages, mid stage 2 (Two Halves: two Weekly Lineups split at the merge, the overall by points).**

1. **The header's line names the stage and the overall:** "Stage 2 of 2 · Merged · 4th overall · 1.5 pts to catch Alex". The overall
   is what wins, so it stays in the line; the stage is where you play now.
2. **A stage strip under it, one line:** "Before the merge: you T2nd (10.5) · Merged: 6th so far". It says a stage ended and how you did,
   without a pill.
3. **My team** is the current stage's lineup (Ep 9), as chosen.
4. **Standings** is the overall: the ladder's bars stacked by stage (stage 1 a quiet segment, stage 2 bright), each row's stage places
   small ("T2nd · 6th"). One display answers both "who's winning" and "how did each half go", with no Stage/Overall pills.
5. **Scores** is the current stage's last episode, as chosen.

**The merge: the next stage's draft opens.** The first tab becomes **Draft** for the stage's draft ("Stage 2 · the merge · pick 4"), as in
round 1, except now the table has numbers: the span reads Ep 1–5 ("Before the merge", a turning point preset), so the pool is ranked by
what each castaway did in stage 1. Standings stays (the game already counts).

**Computer players (Ada and Max, seated beside four of the couch).**

1. A bot is a row like anyone: the same tile, its name, and a **Bot** tag beside it. It's never ringed (only you are) and never gets a
   nudge (321). In Standings, Scores, the stats table's plates and you and them.
2. Tapping a bot opens you and them, as anyone: comparing with a bot is useful ("Ada started Maggie every week").
3. Nothing else changes. The bar for a bot is "never makes an obvious mistake" (bot-logic.js), so no "why did the bot…" explanations.

**Playing against the bot (Beat the Bot: one question an episode; the bot answers it too).**

1. **My answers:** the question, your answer in place, and one line: "The bot answers too: its call shows when it locks".
2. **Answers** (the second tab): everyone's answers for the episode, then **the bot's**, as a row with the Bot tag; the right answer
   marked. Your line says "You beat the bot" when you were right and it wasn't.
3. **Standings:** the ladder, then the bot's season in a line: "The bot: 0 of 8 right · Alex beat it 3 times, you 0".

**A one-episode game, before its episode (Ep 9 Picks).** Tabs: **My picks** · Picks · Castaways.

1. The header's line: "One episode · Ep 9 · locks Wed 8:00 PM" (no place yet: nobody has scored).
2. My picks as chosen (Pick · Stats, "Pick Maggie and Linnea").
3. No Standings tab: a one-episode game's standings are its result, which the Picks tab and then Final show.

**A one-episode game, after it (Ep 8 Picks, over).** Tabs: **Final** · Picks · Castaways.

1. The header's line is the result: "Final · you won · Ep 8".
2. Final: the podium (round 1's), your picks and what each scored, and **Again for Ep 9** as the tab's one action: a one-night game's
   natural next move is the next night's game.

**The dials on a lineup game (Captain's Choice: a captain ×2, Ep 9 counting double, the top scorer's twist).**

1. **My team's head carries the episode's dials:** "Ep 9 · your lineup ×2", and under it the twist line: "Alex scored most in Ep 8 and
   chooses Ep 9's twist: double or half". When both apply, the line says what they make together: "Ep 9 counts double; Alex's twist
   could make it ×4 or ×1".
2. **The captain's face wears "C ×2"** in My team; under the lineup, "Captain: Brady ×2 · change it in Edit lineup".
3. **The chooser's My team** (Alex's) leads with the move: "You scored most in Ep 8: choose Ep 9's twist", two cards (Double points,
   Half points) with what each does to everyone, and "Locks when Ep 9 starts". It's a due move: the dot.
4. **Scores** for an episode with a twist or ×2: a chip on its head ("Ep 8 · Sam chose Double points").

**A bank with stakes (High Stakes: one question an episode, a bank of 10 to stake from).**

1. The header's line: "1st · 4 pts · bank 4 of 10 left".
2. **My answers:** the question, your answer in place, and **the stake**: a stepper from 0 to what's left, presets (None · Half · All
   4), and the payoff in words that change as it moves: "Right: +2 and +3 back · wrong: −3".
3. **Answers:** each person's answer with their stake and what it did ("Riley · Devin · staked 2 · −2").

### The drill tree

| Level | Questions | Today | Verdict |
|---|---|---|---|
| A stage | Which half is this; how did the last one go? | Stage plates (`Stages`, `StagesDone`) and an Overall line | **Restructure**: the header's line and one stage strip |
| The overall | Who's winning across both? | The Overall line above a ladder | **New display**: bars stacked by stage |
| The next stage's draft | Who did well before the merge? | Today's draft room, no numbers | **Reuse**: round 1's Draft tab, the table with the stage's span |
| A bot | Is that a person? | A row like anyone (the bot flag unused on the page) | **Repaint**: the Bot tag |
| The bot's call | What did the bot say; did I beat it? | `AgainstTheBot` in the results | **Restructure**: a row in Answers, a line in Standings |
| A one-episode game | What's this game; did I win; again? | Today's page: the week card is the result, "Again for Ep N" | **Restructure**: no Standings; Final with Again |
| A captain | Who's my captain? | "Captain: Alexis ×2" line | **Repaint**: a badge on the face, the line kept |
| ×2 and the twist | Does this episode count more? Who chose what? | `TwistChooser` under your entry; a chip | **Restructure**: the head's chip and line; the chooser's move first |
| A stake | How much do I risk; what do I win? | The question sheet's stake control | **Reuse** its control, drawn in place with the payoff in words |

### What's left out, and why

- **Three stages, a stage of a different kind (an Outlast after a lineup), head to head inside a stage:** the same header line and
  stacked bar take any count; not drawn.
- **A parlay, double or nothing, a ticket:** riders like the stake; they sit on the answer the same way. Not drawn.
- **A bounty, a secret role, best ball's counted starters, scoring in reverse:** badges on faces and a line in Rules; next to draw when a
  real game uses them.
- **Bots drafting and claiming:** they do it through today's routes (bots.ts); the page shows their picks like anyone's.

## 2. Perception-First Design: the first views (Mode 2, derived)

**The problem.** Each of this round's subjects changes how everything else on the page should be read. An "overall" isn't a stage's
standing, a bot isn't a friend, a one-night game has no season, and a ×2 or a stake changes what a point is worth. The person opening
the page still brings last week's reading of it. If the change isn't seen first, every number below it gets misread, and a dial that
asks for a decision gets skipped.

**Foundation (L0), cognitive load.** Working memory holds three to five chunks. Dials multiply: a captain, a doubled episode and a twist
can all apply to one lineup on one night.
- **R1. A dial that asks for nothing costs no chunk:** it rides on the thing it changes (a badge on a face, a chip on an episode, a
  column in a table). Only a dial that asks for a decision now (a twist to choose, a stake to set) takes the first view's first chunk,
  and only while it's due.
  **Citations:** Cowan (2001) for the three-to-five-chunk ceiling; Hassin et al. (2009) for unattended marks still spending capacity
  (so a dial's marks must be few and quiet).

**L1, first impression.** The gist classifies the page before anything is read. The game's shape (a stage of a larger game, one night,
bots at the table) decides how the rest is read.
- **R2. The shape is in the header, before the tabs:** the stage and the overall in the line, a one-night game named as one, a bot's
  tag on its face wherever the face appears. A shape is never discovered on a later tab.
  **Citations:** Lindgaard et al. (2006) for the 50 ms judgement; Leder et al. (2004) for classification preceding evaluation.

**L2, processing fluency.** A mark means one thing everywhere.
- **R3. One mark per dial, identical wherever it shows:**
  - ×2 is the same chip on My team's head and on an episode in Scores;
  - "C ×2" is the same badge on every face it marks;
  - Bot is the same tag on every row, plate and comparison;
  - a multiplier is always written with the times sign;
  - stacked stage segments read the same in every row, with a key once.
  **Citations:** Reber & Schwarz (1999) for fluency read as truth; Alter & Oppenheimer (2009) for fluency's reach into trust.

**L3, perception bias.** People act from System 1 and don't do arithmetic on a phone. A 6th in the stage beside a 4th overall reads as
"I'm losing" unless the page says which counts. Nobody multiplies ×2 by a doubling twist in their head.
- **R4. The page does the sums and says which number counts:**
  - "4th overall" leads, and the stage's place comes second, as the stage's;
  - combined dials are said as their result ("could make it ×4 or ×1");
  - a stake's payoff is written out for both outcomes, and changes as the stake moves.
  **Citations:** Kahneman (2011) for decisions on autopilot; Clark (2013) for errors read against expectation.

**L4, decision architecture.** The twist and the stake are real decisions with consequences for others or for yourself. Points aren't
money, and the couch's casual player must never feel hustled (the round's frame: no casino patterns).
- **R5. Each decision is shown, not described, and its default is safe:**
  - each twist option says what it does to everyone's Ep 9;
  - the stake starts at none, its presets end at "All", and its payoff is shown before you commit;
  - nothing counts down unless the game has a lock, and the lock is said once;
  - Again (one-night) is the only act on a finished game.
  **Citations:** Hertwig & Erev (2009) for experience over description; Trope & Liberman (2010) for concrete words for a near act.

### What satisfies R1 to R5, per situation

| Situation | In the first view | Kept out | The eye's order | Five seconds says |
|---|---|---|---|---|
| Stages, mid stage 2 | The header's line "4th overall · 1.5 to catch Alex", the stage strip ("Before the merge: T2nd · Merged: 6th so far"), My team's lineup for Ep 9 | The overall's breakdown (Standings), the stage's own season grid | Overall → the stage strip → the lineup | "Two halves; I'm 4th overall; this half's lineup is next" |
| The merge's draft | "Stage 2 · the merge · pick 4", who's in, your slots, the pool ranked by Ep 1–5 | The overall ladder | The rule → your slots → the best of stage 1 | "New half, new team; pick from who did well" |
| Standings in stages | The stacked ladder with its key ("Before the merge · Merged") and each row's two stage places | Per-episode grids (below) | The leader → your row → the segments | "Sam leads overall; I won more of the first half" |
| Bots at the table | The ladder with Ada and Max tagged Bot | Any explanation of how bots play | Rows → the tags | "Two of these are bots" |
| Against the bot | My answer in place and "the bot's call shows when it locks"; in Answers, the bot's row and "You beat the bot" | The bot's whole record (Standings) | Your answer → the bot's | "I answer; the bot answers too" |
| One episode, before | "One episode · Ep 9", My picks with Pick · Stats | Standings (there's none) | The game's span → the pick | "Just tonight; pick two" |
| One episode, after | "Final · you won · Ep 8", the podium, Again for Ep 9 | A season grid | The result → Again | "I won last night's; play tonight's" |
| Dials, everyone | My team's head "Ep 9 · your lineup ×2", the twist line with the combined result, the captain's C ×2 on the face | How the twist is chosen (Rules) | ×2 → the twist line → the lineup | "Ep 9 counts double, maybe more; Brady's my captain" |
| Dials, the chooser | "You scored most in Ep 8: choose Ep 9's twist", two cards with their effect, the lock | The lineup's detail (below it) | The ask → the two cards → the lock | "I get to choose; double or half for everyone" |
| A bank with stakes | The header's "bank 4 of 10 left", the question, the stake at none with its payoff | Everyone's stakes (Answers) | The question → the stake → the payoff | "Answer, then decide what to risk" |

### Testing the page spec

- **The stake's presets "None · Half · All"** pass R5 only with None selected first. The spec says nothing about the default, so the
  build must start at none.
- **The stacked Standings** needs its key once, above the ladder, to pass R3.
- **The stage strip** is a line inside the header block, not a fourth chunk below the pills: it passes R1.
- **"Alex chooses Ep 9's twist"** for everyone else passes R1: it's a line on the head, not a block.

### The gap

A twist chosen after you set your lineup changes what your lineup is worth after you've committed. The page can say so ("Alex chooses
by Ep 9's start; your lineup locks then too"), but the order of the two locks is the game's, not the page's.

## 3. Impeccable: the brief (shape)

- **Job (Operate):** the same couch, the same page; R1 to R5 above. Success is each situation's five-second sentence.
- **Inside the committed world** (the glance mock's Lower Third). The new marks grow from round 1's:
  - **the stage rail:** the header block's second line, each stage a labelled segment of one thin bar, the finished stage muted with
    its result, the current one in bone with "now";
  - **the stacked ladder:** the chosen ladder's bars split by stage, with a key once;
  - **the Bot tag:** a nameplate-scale outlined plate, "BOT", after the name; a bot's tile carries a dashed edge (never the yellow ring);
  - **the captain badge:** a bone corner plate "C ×2" on the face (bone: a fact about yours, not a due move);
  - **the ×2 chip:** round 1's `.x2`, on every episode it marks;
  - **the twist cards:** two option cards, each with its effect on everyone in a line, a ring to choose, and the commit naming the
    choice ("Choose Double points");
  - **the stake:** a row of stake chips from None to all of what's left (a bank is small), None preselected, with the payoff line
    rewritten as it moves;
  - **one-night Final:** round 1's Final, its Again as the tab's one action.
- **Scope:** `state-*` frames in `window.PROPOSED` (round 1's are chosen and stay untouched), each world's real engine data; choosing in
  place saves nothing.
- **Assumed, marked for the user:**
  - the bots' moves are the world's (the explorer runtime doesn't seat computer players), so the before shows Ada and Max as people;
  - the merge's draft frame reads the stage game's state at Ep 8 with Ep 1–5's numbers (the world plays the merge's draft at once);
  - the lock and air times are placeholders.

## 4. The check, and its one batch

PFD's evaluation (65 of 100, perception bias lowest) and Impeccable's critique (25 of 40, from two independent reviewers) ran once
each. One batch fixed:
- **The bot and the computer players looked alike.** A computer player is now a row in its own colour, with a quiet ring and a filled
  **Computer** tag. "The bot" is only Beat the Bot's opponent, with its own chip tile and no tag.
- **A dashed tile already means an empty seat:** computer players use a solid ring instead.
- **The captain was left out of the sum:** "Brady counts ×4 in Ep 9 · ×8 if the twist doubles it", with CAPT on the face (an initial
  read as a person).
- **The twist is one line, its result first** ("Ep 9 counts ×2 · Alex's twist makes it ×4 or ×1"), not a box, and says what happens if
  nobody chooses. The chooser's cards are radios.
- **The stake sits under the answer, as a plate stepper** (None, −, +, All), not pills (which read as a second row of pills). The commit
  names it ("Answer Mike · stake 2").
- **The stakes recap disagreed with Answers:** the games read's rows carry no week total for a game of answers, so both now read the
  engine's own per-answer result (`decided`, the stake in it), and Answers lists everyone, "no answer" included.
- **The stage rail read backwards:** each stage now fills by episodes played. The stage segments were too faint, so the overall's bars
  lose their track and each row prints its stages' points ("10.5 + 1.5").
- **Four names for one stage:** "Before the merge" and "After the merge" throughout.
- **The one-night lock was said twice,** and its second tab is "Picks" until it airs.
- **A four-way tie overflowed the podium:** it shows two faces and "+2".
- Found writing the story: Beat the Bot scores only when you're right and the bot isn't (today's words), so My answers says so.

Declined: naming each one-night pick on Final. The games read's rows don't carry a pick game's picks per person (round 1's Two Picks
has the same gap); it's a data add.

**Nothing chosen moved:** every chosen frame, round 1's included, renders the same words and pixels as before this round (120 images).
Round 2's new class names were checked against the chosen ones; `.srow` collided and was renamed (`.strk`).

## Noticed (for the build)

- **Computer players:** the explorer runtime doesn't seat them (`automated`), so the bots world's Ada and Max play as the world plays.
  The real app seats them through Start a game and `bots.ts` (`playtest.js` does).
- **A pick game's picks per person** aren't on the games read's table rows (`picks` and `weeks` are empty for a picks game): the build
  reads them where today's page does.
- **A game of answers has no week total on its rows** (`week` is null), so the chosen recap line reads "0 pts" for one. The build's
  recap reads the answers' own results.
- **The stats read marks "left" at the viewer's mark, not at a span's end:** a draft drawn mid-season "as it was at the merge" can't
  list who was still in then.
- **The chosen parts' own contrast** (round 1's noticed): `.lab` at about 3:1, which round 2's labels share.

## How to rebuild the frames

```
node scripts/dev-test/glance-world.js --state=<stages|bots|oneep|dials> --out=.ui-atlas/glance/world-<state>.json --dress=real [--live]
node scripts/dev-test/glance-mock-data.js .ui-atlas/glance/world-<state>.json .impeccable/mocks/glance/data-<state>.js
BASE=http://localhost:3013 node scripts/dev-test/glance-stats-data.js --world=.ui-atlas/glance/world-<state>.json --out=.impeccable/mocks/glance/stats-<state>.js --who=conor
node scripts/dev-test/story-mock.js --file=.impeccable/mocks/glance/index.html --out=<dir> --only='^state-(stages|bots|oneep|dials)'
node scripts/dev-test/walk-mock.js --file=.impeccable/mocks/glance/index.html --walk=scripts/dev-test/walks/dials.js
```

The stats need the world `--live` (and the app running). Take every `--live` world down after (`glance-world.js down <key>`).

## 5. After the user's look (2026-12-01)

- **Computer players' faces are robots** (the user's call), in their own colour, in every tile and nameplate (`botMarks`: the initial
  becomes a robot drawn in one stroke, with an accessible name "Ada, a computer player"). The face says it at every size, so the
  Computer text tag went (say each thing once). Through Impeccable alone, as a small change on the user's decision; the walk is 17 of 17.

## 6. Round 3: the last dials and round 2's later moments

Status: **chosen 2026-12-01** (slice 6 of the build; story https://claude.ai/artifact/24NwGDh4oDsKL8fs2j1qSm). The user's three calls are in section 7. The same page, frame and shape-and-dial rule. World:
`glance-world.js --state=more` (Every Trick: a group slot, a bounty and a secret role on one lineup; Parlay Night; Three Legs; Captain's
Choice with Ep 7 doubled and Ep 9's twist chosen; Beat the Bot going the viewer's way in Ep 8).

### 6.1 Intent: the page spec

| Subject | Kind | Where it lands |
|---|---|---|
| A group slot (a pair the show forms) | Dial that asks (a move) | My team, above the lineup while it's empty: "Pick a pair for your slot", the pairs on offer as cards, the slot's rule in a line; filled, it's a row of the lineup (the pair's two faces) |
| A bounty | Dial (table) | Standings: each person's season of bounties as one diverging bar (taken right, given left), under the ladder; the night's bounty in Scores' stories; the rule in Rules |
| A secret role | Dial, private | Only its holder's My team, a quiet line: "Your secret role: Traitor · +16 so far · only you see this until the end"; nobody else sees anything until the reveal |
| A parlay | Rider | My answers shows both questions in place and the parlay as one line across them ("Both right and both count double: up to 6"); Answers marks a parlay that hit |
| Three legs | Shape | Round 2's header and rail with three segments; Standings stacked in three; nothing else changes |
| A twist chosen (hidden until it starts) | Event, pending | Everyone else's twist line: "Jordan has chosen Ep 9's twist · it shows when Ep 9 starts"; the chooser's: "You chose Double points · change it until Ep 9 starts" |
| An episode's twist looking back | Event | Scores' episode head carries a chip: "Double points · Sam's twist" |
| A lost stake | Rider result | Answers: the row's "staked 1 · −1"; the recap line "Ep 7: −1 · staked 1" |
| Beating the bot | Result | Answers' verdict leads: a teal Won tag and "You beat the bot"; the header's tally moves |

**Rank order where something asks.**
- **Every Trick, Conor (slot empty):** the slot block first (due: the dot), then the lineup. The bounty and role ask nothing, so neither
  shows on Conor's My team.
- **Every Trick, Riley (role holder):** the lineup as chosen, the role line under the lineup's head: private, so never above the move.
- **Parlay Night:** two questions in place, one under the other, each with its answer grid kept short (the faces most likely first); the
  parlay line between the head and the first question.

**Left out:** pairs that change partway through an episode, a slot that can swap (spec `swap`), a role that counts votes rather than
boots, parlays of three, bounty disputes. Each lands in the same place as its drawn sibling.

### 6.2 Perception-First Design (Mode 2, derived)

**The problem.** The remaining dials are the ones people misread most. A pair is two people filling one slot, a bounty moves points
*between* players, a secret role must stay secret, a parlay ties two answers together, and a hidden twist is known to exist but not
what it is. Each looks like ordinary information unless its nature is visible.

- **L0. R1: one decision at a time in the first view.** A slot to fill is the only new chunk on My team, and while it's due it goes
  first. A parlay's two questions read as one decision (one line ties them), not two blocks.
  **Citations:** Cowan (2001) for the chunk ceiling; Hassin et al. (2009) for marks costing capacity.
- **L1. R2: the unit is visible at a glance.** A pair is drawn as two faces joined, a bounty as a two-sided bar (points left you,
  points came to you), a hidden twist as a sealed state ("chosen · shows when Ep 9 starts").
  **Citations:** Lindgaard et al. (2006); Leder et al. (2004).
- **L2. R3: the privacy of a thing is visible in its form.** The role line wears "only you" and sits in the quiet style. Nothing about
  a role ever appears on anyone else's page before the reveal.
  **Citations:** Reber & Schwarz (1999); Alter & Oppenheimer (2009).
- **L3. R4: results that move between people say so.**
  - A bounty is "you took 2 from Sam", never just "+2".
  - A parlay says what both-right is worth before you answer.
  - A lost stake reads as a loss you chose ("staked 1 · −1").
  - Beating the bot is said as a win, first.
  **Citations:** Kahneman (2011); Clark (2013).
- **L4. R5: the move is in place and safe.**
  - Filling a slot is a ring on a pair card, with the commit naming the pair.
  - The rule's consequence sits beside the move ("no pair, the slot scores nothing").
  - The chooser of a twist can still change it until the lock.
  **Citations:** Hertwig & Erev (2009); Trope & Liberman (2010).

| Situation | First view | Kept out | Five seconds says |
|---|---|---|---|
| Group slot due | "Pick a pair for your slot", three pair cards (two faces joined each), the commit | The bounty, the role | "I pick a pair as well as my lineup" |
| Bounties (Standings) | The ladder, then the bounty bars below it | Per-episode bounty detail (Scores) | "Sam's been taking points off people; it's cost me 38" |
| A secret role (its holder) | The lineup, with the quiet "only you" role line | Anything about others' roles | "I'm the Traitor; nobody knows" |
| A parlay | The parlay line, then both questions with their answers | Everyone's answers | "Get both right and they count double" |
| Three legs | The header's three-segment rail | — | "Third leg of three; I'm 2nd overall" |
| A twist chosen, hidden | The twist line: "Jordan has chosen · shows when Ep 9 starts" | Any guess at what it is | "It's decided; I'll see at the start" |
| Beating the bot | A teal Won tag and "You beat the bot" leading Answers | — | "I beat it" |

### 6.3 Impeccable: the brief

- **Inside the committed world.** The new marks:
  - **a pair card:** two faces overlapped, the pair's names, what they've scored, and a ring to choose;
  - **bounty bars:** one diverging bar a person from a centre line, taken in teal to the right, given in red to the left, the net in
    words;
  - **the role line:** a quiet line with a lock and "only you";
  - **the parlay line:** a bracket in the question card's gutter tying the two questions, with its worth;
  - **three legs:** round 2's rail and stacked bars, three segments;
  - **the pending twist:** the twist line with a sealed mark;
  - **the twist chip:** round 2's chip on Scores' episode head.
- **States:** the slot due; the role (its holder); bounties in Standings; the parlay unanswered and its results; three legs; the twist
  pending, chosen by its chooser, looking back; a lost stake (Ep 7); beating the bot (Ep 8).
- **Scope:** `state-more-*` frames in `window.PROPOSED`; chosen frames untouched.

### 6.4 The check, and its one batch

PFD's evaluation (65 of 100; perception bias lowest at 55, where numbers stopped adding up) and Impeccable's critique (22 of 36) ran
once each, on the first renders. The walk found four of the same things first. One batch fixed:
- **The bounties were two screens down,** under the season's grid, while the ladder showed −24 unexplained. They now sit right under the
  ladder, "already in the totals above, not in the episodes below"; the rule names "that starter's owner"; a "gave" number is muted
  (the bar stays red).
- **The pair slot read as the lineup's empty spot** (the dashed "No one left to start" just below it). Its block is now "Ep 9 · your pair
  slot", and the lineup has its own dashed **Pair slot** row ("No pair yet · choose one above"). All five pairs show (four did).
- **"2 pts each, on average"** read as per episode: each card now gives each person's season ("Lewis 7 · Jenna 8 this season") and
  says when one is already yours ("counts in both": the slot is `own: shared`).
- **The parlay was a callout over the first question,** with the second off screen. It's now a bracket headed ×2 across both
  questions; the first question shows its top three faces, so Yes and No are in the first view, drawn as buttons (they were bare words).
- **The parlay's recap said "Ep 8: 0 pts"** while Answers said +1 (a game of answers has no week total: round 2's noticed). It reads the
  answers' own results.
- **Answers:** "No answer · no answer" is "Didn't answer"; a tick marks each right answer; the note gives the second question's result
  and who got both.
- **Three legs:** a leg below zero was dropped from the stacked bars (Jordan's bar drew 6.5 for a total of 4). It now cuts back from the
  bar's end, hatched red, with Lost in the key; "6 + -1" reads "6 − 1"; the footnote says three legs; the rail's captions are one form
  ("you 3rd · 2 of 5"); the key's swatches are bigger. (`stackedLadder` changes only when a stage is negative: the chosen stages frames
  render the same.)
- **The chooser's "change it until then" had nothing to tap:** a Change pill opens the two cards in place, the current one ringed, and
  the line names the lock ("until Wed 8:00 PM").
- **"×½"** was cryptic in the condensed face: the chip says "Half points · Jordan's twist".
- **The role line** was louder than a private line should be, and its lock sat under "Locks Wed": it's quieter, with a hidden-eye mark,
  and says when its points count ("+16 so far, added at the end of the game").
- **Numbers:** a hyphen for minus, and halved points rounded apart from their totals (+0.8 + 0 − 3.5 beside −2.8). Round 3's frames show
  the build's rule, a real minus and quarter points exact (`window.G_NUM`, on for the `more` moment only, so no chosen frame moves).

Declined: each bounty's label at its own bar's end (a right-hand column scans better down six rows); the parlay's chip at the bracket's
middle (it heads the bracket, where the eye comes in); a robot for the bot in Beat the Bot (round 2 kept the opponent distinct from the
computer players on purpose).

Left in chosen code, as the story's call 3 (each would move a chosen frame; done, section 7): the hyphen and rounding everywhere (the waivers frames show
"-1 pts"); a ladder bar can't show a negative total (Every Trick's −24 and −53.5 both draw empty); Beat the Bot's Won tag shares its
teal with the question tag; the stakes head wraps ("Ep 7: who said what, and staked") and five rows say "staked none"; "2 had votes";
"Ep 8 0" in lineup rows.

**The walk:** 19 of 19 (`walks/more.js`; the batch's new words went into its checks, and it gained the Change step). Rounds 1 and 2's
walks still pass (24, 17).

**Nothing chosen moved:** every chosen and superseded frame (88) renders the same words and pixels from the mock before round 3 and
after (152 images). Round 3's classes were checked against the chosen ones (`.pairs` and `.pair` collided and were renamed).

### 6.5 Noticed (for the build)

- **Today's season table, in Conor's view, lists You (−24) above Morgan (15)** (Riley's view orders it right).
- **Today tells someone without the secret role "You're not a Traitor"** (Jordan) and Conor nothing. Decided: everyone is told
  (section 7).
- **Who voted for whom** (the bounties) is drawn by the world (`Data.voteFacts` on the state stream), not research.
- **Not drawn:** a filled pair slot (the lineup row with the pair's two faces), a night's bounty in Scores' stories, the role's reveal,
  parlays of three, a pair the show changes partway through an episode.

### 6.6 How to rebuild the frames

```
node scripts/dev-test/glance-world.js --state=more --out=.ui-atlas/glance/world-more.json --dress=real [--live]
node scripts/dev-test/glance-mock-data.js .ui-atlas/glance/world-more.json .impeccable/mocks/glance/data-more.js
BASE=http://localhost:3013 node scripts/dev-test/glance-stats-data.js --world=.ui-atlas/glance/world-more.json --out=.impeccable/mocks/glance/stats-more.js --who=conor,riley,jordan
node scripts/dev-test/story-mock.js --file=.impeccable/mocks/glance/index.html --out=<dir> --only='^state-(more|dials-stakes~answers\.ep-7)'
node scripts/dev-test/walk-mock.js --file=.impeccable/mocks/glance/index.html --walk=scripts/dev-test/walks/more.js
```

The stats need the world `--live`; take it down after (`glance-world.js down <key>`). This round's (`zt-gb-df68eb8f`) is down.

## 7. After the user's look (round 3, 2026-12-01)

The user: "1 yes. 2 id go with the latter so a player always definitively knows. 3 yes fix all". Through Impeccable alone, as small
changes on the user's decisions.

- **The frames are chosen** (moved to `window.CHOSEN`; slice 6 of the build). **Lane A needs the mock copied again** (the whole folder:
  `glance.js` changed too).
- **A secret role is said plainly to everyone,** never who: its holder's line is "Secret role · You're the Traitor" (+16 so far, added
  at the end of the game · only you can see this); everyone else's, in the same place and form, "Secret role · You're not the Traitor"
  (1 of the 6 of you is · everyone finds out at the end of the game). The name and count come from the spec, with the schema's
  defaults (`ROLES`: one Traitor); a watcher sees no line.
- **The check's fixes to chosen frames,** all of them:
  - a real minus sign and quarter points exact in every frame (`glance.js` `num`; the round 3 switch is gone);
  - a ladder with a total below zero diverges from a zero mark, red to its left (unchanged when nobody is below zero);
  - Beat the Bot: the Won tag solid teal, the question's tag beside it quiet;
  - the stakes head "Ep N: answers and stakes" (one line), "staked" only where someone staked;
  - a face's caption at a pick is a count in words ("2 times", "once", "never"; points keep "pts"), the column named in the line above;
  - a lineup row's last episode the ladder's way ("8 pts · +1 Ep 8", "1.5 pts · 0 Ep 8").
- **Checked:** every frame re-rendered (100). Its words changed only where these say (the lineup rows, the minus signs, the captions, the
  stakes head and rows, one quarter value, the role lines); the walks pass (round 3's 19, with the non-holder's step rewritten for the
  decision; round 2's 17; round 1's 24).
