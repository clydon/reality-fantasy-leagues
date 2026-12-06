# How the draft runs, as one control: the page spec (D4b round 2, picking)

Step 1 of docs/DESIGN-PROCESS.md (Intent: structure; `journey`, since the question is how someone decides how everyone gets their
castaways), 2026-12-05. Picking is the next most-asked family after round 1's team (70 of the questions real answers ask,
`scripts/dev-test/open-questions-asked.js`). One question carries it: "Can two of you have the same castaway?" alone is 51, on 23% of
answers, Describe's second question on most draft games now the team takes one slot. Then "Who can everyone pick from?", 13 (6%).
The rest of the family are 2% or less (docs/PLAN-describe-anything.md D4b).

## The decision, and what's wrong with deciding it today

People decide a draft in one thought: "we take turns, like a real draft", "everyone picks in secret and we reveal them together",
"pull names out of a hat", "an auction". Today it's split across two controls under a square, "How the draft runs", that is always
ticked: a yes/no ("Can two of you have the same castaway?", its answers' sub-lines naming the way) over a four-way choice ("The
draft": By turns, In private, Out of a hat, Bids), then a budget and, under More, what happens to a team its bids didn't fill.
Describe asks the yes/no alone.
- **The yes/no is a consequence, asked as the decision.** Sharing follows from the way:
  - by turns and by bids, nobody shares;
  - in private, anyone can;
  - out of a hat, either.
  The two controls overwrite each other: "In private" turns the yes/no to yes, and "No" turns the way to by turns. Nothing says
  so.
- **None says what each way asks of people.**
  - By turns: a draft together (the room; a timer only if the Commissioner sets one; whoever runs it can pick for someone).
  - In private: picks on your own before it starts, revealed at once.
  - Out of a hat: nothing at all, dealt at random when it starts.
  - Bids: sealed bids from a budget before it starts.
- **None says what the cast allows** for the ways nobody shares: 13 still in for 4 of you is 3 each by turns or by bids; in
  private, anything. Round 1's team control says it at the count; the draft's own choice doesn't.
- **Bids appear as an option on a cast too small for them.** The gallery quietly fits an auction to a private draft (BACKLOG
  405), yet the option shows as if it would play.
- **Who can be picked** (the pool: everyone still in, one kind, one tribe) is a separate square further down. Its options don't
  say how many each leaves to pick from, the number every team size rests on.

## The structure: how you get your castaways, then who you can get

Both controls sit on the setup screen's Your team, under round 1's team control and before the row's toggles. Describe asks the
draft as one question. In rank order:

1. **How the draft runs: the ways, as one choice.** Each way says what it asks of everyone and whether two of you can have the same
   castaway, in one shape:
   - By turns: a draft together; once someone's taken, they're gone.
   - In private: everyone picks on their own before it starts; two of you can have the same castaway.
   - Out of a hat: nothing to do; dealt at random when it starts.
   - Bids: everyone bids from a budget before it starts; the highest bid gets each castaway.
   The way chosen says the draft in one sentence ("By turns · nobody shares · up to 3 each with 13 still in"). A way's own details
   are under the group, named for it, as round 1's how many score:
   - the hat's sharing (everyone different, or anyone can be dealt twice);
   - Bids' budget, and what a team its bids didn't fill gets.
2. **Who's in the pool:** where picks come from (everyone still in; one kind, from the cast's properties; one tribe, Coming; a
   sport's team or position). Each option says how many that leaves for this couch.

| Situation | First | Then | What changes |
| --- | --- | --- | --- |
| A draft by turns on a small cast (13 for 4) | the draft's sentence with the cast's limit | the ways | in private is offered as the way past it (round 1's Make it shared is the same act, said the same) |
| A private draft anyone can share (Fantasy league) | the sentence | the ways | by turns says what it would cost ("up to 3 each with 13 still in") before it's chosen |
| Bids on a cast too small for them | the ways, Bids quiet with why ("Needs more castaways still in to bid on: 13 left for 4 of you") | | a tap says why; never chosen |
| Out of a hat | the sentence | the hat's sharing under the group | the cast's limit only when nobody shares |
| A season with cast properties | the pool's options with how many each leaves | | the team's limit follows the pool chosen |
| A sport | the pool's sport options (a team's players, a position) | | the same shape, its people's words |

## Paths and returns

- A tap applies at once: the sentence, the team's limit above (round 1's control reads the draft's sharing), the Your team row
  and the Start bar follow. No ask. Done marks the row Changed, with Undo.
- A change of way that changes sharing says so on the way itself, before the tap. Nothing flips out of sight.
- Round 1's Make it shared at the cast's limit is "In private" here. Both say the same words for it, and either can be the one
  tapped.
- **Describe:** "How do you draft?" replaces "Can two of you have the same castaway?" as one question (the bank's `draft.own` and
  `draft.order` collapse into one, as `size.*` did into the team). The pool keeps its own question.

## Left out, and why

- **Who's in the pool, to its own round (2b), found while building:** for a show, neither the start page nor our check knows
  each castaway's properties (sports have `ctx.poolOf`). So "Women only" can't say how many it leaves, and the team's cast limit
  would still count everyone still in. The pool waits on that data and on our check counting a filtered pool (BACKLOG 413). This
  round is the draft.

- **The draft's day, time, order of turns and timer:** the draft room's settings, the Commissioner's, after Start.
- **A pick game's questions** (what a pick is, picking the same one again, a second pick): 2% or less, a later picking round.
- **The row's toggles** (prices and a cap, buy and sell, one from each, a slot for a pair, keepers): changes you turn on, as
  squares, below the two controls.
- **Teams, twists, replacements, handicaps:** their own rows and rounds.
