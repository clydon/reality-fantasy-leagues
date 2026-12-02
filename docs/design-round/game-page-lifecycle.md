# The league page across a season: the draft, waivers, the finale, Final (show games)

> **Status (2026-12-01): Chosen; build it as slice 4 of [show-games-build.md](show-games-build.md).** The user took all four
> recommendations and picked the frames (decisions.md, 2026-12-01): Standings sits out a draft, the finale picks lead while due, co-op
> counts a behind player's answer once they catch up (BACKLOG 325), and the `state-*` frames are chosen. Lane B's first coverage round ([game-page-coverage.md](game-page-coverage.md),
> "For Lane B"): the season's lifecycle on the chosen league page ([game-page-league.md](game-page-league.md)). Intent's page spec,
> Perception-First Design's first-view requirements, Impeccable's brief, then the check and its one batch of fixes. Story (before and
> after at 390): https://claude.ai/artifact/R5YYkBHS8FjGKqkkNmrNDt. Mock frames: `state-*` in `window.CHOSEN`
> (`.impeccable/mocks/glance`, 20 frames). Worlds: `glance-world.js --state=draft|waivers|finale|over`. Walk: `walks/lifecycle.js`
> (24 of 24).

## 1. Intent: the page spec

### The job, and what stays fixed

The page's one job doesn't change with the season: **what's yours to do for the next thing that happens, then how everyone stands.**
What happens next changes: a draft, then episodes, then waivers between them, then the finale, then nothing. So each moment renames
the first tab and fills it with that moment's move, and the frame stays the fantasy apps':

- the header (the game, its kind, your line), Rules, the gear and ⋯;
- four pill tabs at most, the first one yours, a yellow dot on the tab that needs you;
- no second row of pills;
- a state renames a tab and changes its content; it never adds one.

| Moment | Tabs | The first tab's job |
|---|---|---|
| A snake draft (each castaway on one team) | **Draft** · Board · Castaways | When you're up, your team so far, who to take next |
| A blind draft (castaways on several teams), before the reveal | **Draft** · Castaways | Choose your team in private and lock it in |
| A waiver window (between episodes) | **My team** · Scores · Standings · Castaways | Replace who went home, then set the lineup |
| The finale next | **My team** · Scores · Standings · Castaways | The finale's lineup and the finale picks |
| Over | **Final** · Scores · Standings · Castaways | Who won, your season, the season's best |

**Standings sits out the draft** (three tabs, or two for a blind draft). Before the first episode counts there's nothing to rank, and
an empty tab is worse than a missing one. It comes back when Ep 1 counts. This is the one place a state removes a tab rather than
renaming it; the alternative (Standings at zeros, or renamed Teams beside a Board saying the same thing) fails "earn every element".
**It's a choice for the user** (below).

### Who, and the situations each moment must hold

Judged by the archetypes: Joanna forgets (the casual path), Andrew drives by (one tap from wherever he is), Conor tinkers (the sweat's
numbers beside the decision).

| Moment | Situations drawn | Situations specified, not drawn |
|---|---|---|
| Snake draft | Up in 2 (a queue that just lost someone); You're up | Waiting to start (today's "Waiting for Riley to start the draft"); done; a pick made for you; a timer |
| Blind draft | Choosing (3 of 5 chosen); locked in, waiting on two | Revealed (the game counts from Ep 1: My team) |
| Waivers (exclusive) | Owed, nothing claimed; the claim sheet; claim in; the run's result | A swap with no loss (the same sheet, a drop first); nobody free; reveal first; shared (no order, no scarcity) |
| The finale | Lineup set, a finale pick due (your winner went home) | Lineup due too; behind going into the finale |
| Over | Final for a points game; head to head's champion; Final for someone two behind (held at their mark) | A pool's Final; a co-op couch that won or lost |

### Rank order, per moment

**A snake draft, mid-way (Couch Cup: six people, three each, Conor picks 3rd).**

1. **The clock, in a line:** who's picking now and when you're up, as faces in order with you ringed: "Alex is picking · you're up
   in 2". When it's you: "You're up · pick 10 of 18", and the dot on Draft. Nudge stays where it is today (on the clock, once a turn
   drags).
2. **Your team so far:** a slot per round, filled with the face and the pick it was ("Maggie · pick 3"); an empty slot says which pick
   fills it ("Pick 10").
3. **Your queue, if you have one:** the first still free leads, one tap to draft them when you're up. Someone taken from it says so
   once ("Alex took Brady from your queue"). Starring is the queue: no auto-pick unless the game has a timer (today's rule).
4. **Who's left:** the stats table, Available listed. A star queues when it isn't your turn; a ring drafts when it is. Two glyphs for
   two acts, never one control that changes meaning. Before the premiere it has **no numbers**: the table's no-numbers state, each
   row the face, the name and the bio as billed, and a caption saying numbers start after Ep 1 (below).
5. **At the foot:** nothing. There's no last episode yet.

**Board** (the second tab, everyone's): the draft board, Sleeper's: a column per person in draft order, a row per round, the snake's
direction drawn, the pick on the clock outlined, your column ringed. Tap a castaway for their sheet; tap a person for you and them.

**Castaways** during a draft: the stats table, Everyone listed, a plate for who took each. Nothing new: the chosen table.

**A blind draft, before the reveal (Weekly Start/Bench: everyone picks five; three start each episode).**

1. **The rule and the privacy, in two lines:** "Pick 5 in private · start 3 each episode". "Nobody sees anyone's team until
   everyone's in."
2. **Who's in:** faces, never their picks: "Riley, Jordan and Alex are in · waiting on you, Sam and Morgan".
3. **Your team:** five slots, filling as you ring.
4. **The pool:** the stats table (no numbers yet), a ring each; no plates (a shared draft: nobody's scarce).
5. **The commit:** "Choose 2 more", then "Lock in Maggie, Ori, Linnea, Devin and Carter". Lock in is right here: it's a real lock
   (today's "Locked in. You can change it until everyone is in"), not a save.

Locked in: your five, "Change" (today's unlock), "Waiting on Sam and Morgan", and no dot.

**A waiver window (Draft Day: three people, exclusive, three each, start two; Ep 5 took Alexis).**

My team keeps its job (the next episode's lineup) and gains one block **above** the lineup while a window is open, because it's due
first (claims run before the lineup locks):

1. **The waiver block**, one of three states, each one line and one action:
   - owed: "Alexis went home in Ep 5 · you're owed a replacement" · **Claim** (the dot), and under it "Claims run Tue 8 PM · you pick
     2nd of 3 · forget, and the most points left comes in" (the safety net Joanna needs);
   - claimed: "Your claim's in: Maggie, then Kristin" · **Change**; no dot;
   - run: "You got Maggie, your 1st choice" (highlighted the first time it's seen) · **Everyone's moves**; then "Free agency until
     Wed 8 PM: first come, first served".
   A window with a swap adds a quiet second line, "1 free swap this window", opening the same sheet with a drop chosen first.
2. **The lineup** as chosen, the newcomer tagged New on the bench.
3. **The recap line** at the foot.

**The claim sheet** (a move's sheet, like the lineup sheet, from My team and from +moves): titled "Replace Alexis". The stats table,
**Free** listed first (Free · Still in · Everyone), the game's Points first, a ring per free agent numbered in the order you tap
(1, 2): your first choice, then backups. The foot: "Claim Maggie, then Kristin". A line above the table says what order means: "You
pick 2nd: if Jordan claims Maggie first, Kristin comes in".

**Castaways during a window:** the chosen table; in an exclusive draft each row's plate is its one owner or **Free**, and the "who"
control gains Free (Still in · Free · Everyone). A free agent's ring claims, opening the claim sheet with them first.

**The run's moves** (a sheet, from "Everyone's moves"): the week in picking order, each line "Conor got Maggie (1st choice) for
Alexis", "Riley swapped Ana for Eric", "Jordan's filled: the most points left". It's the run as today's Waivers page plays it, as a
sheet.

**The finale next (Weekly Start/Bench, Ep 12; the finale counts double).**

1. **The finale's chip on the move's head:** "The finale · ×2" (the grammar's event place).
2. **What's due first leads.** Conor's lineup is set and his winner pick went home, so **the finale picks** lead: "Who wins? · 3 pts ·
   you said Lewis, out Ep 6 · Pick again" and "Final three · 1 pt each · Carter still in, Ana out Ep 11, Alexis out Ep 2". Picking is in place
   (Pick · Stats on the still-in seven), as at every pick. Each says when it locks: when the finale starts.
3. **The lineup** (set), ×2 on its head.
4. **What it'll take**, one line under the head: "Riley's 4 ahead · your picks are worth up to 6". The sweat's number at the one
   moment it matters; the casual player reads it as "still in it".
5. The recap line.

**Over (Final).** The first tab becomes **Final** and the header's line becomes the game's result: "Final · Sam won · you 6th of 6".

1. **Who won:** the podium (the top three as faces, the winner tallest, each one's total); head to head's champion and the final's
   score; a pool's last one standing; a co-op couch's "The couch won · 2 lives left".
2. **Your season, as a picture:** your place episode by episode (a line on the ladder, your best and worst marked) and your points
   each episode (bars), with your finish in words: "6th of 6 · 3.5 pts · best night Ep 4, +4".
3. **The season's best, three at most:** best night, best call (from the settled season-long picks: "Riley called it: Ori wins"),
   who carried whom ("Maggie scored 9 of Sam's 25.5"). Each a line, each a door (the night, the comparison).
4. **Your season picks, settled:** "Who wins? Lewis: made the final three · Final three: none right".
5. **Again:** today's Again row ("Play it again next season").

**Behind at the end:** someone two behind sees no Final, no podium and no result in the header: the page holds at their mark with
today's behind alert ("Ep 11 and 12 are out · I've watched Ep 11 · Reveal"), and My team stays their first tab. Final arrives when they
reveal the finale.

### The drill tree (the structural lens)

| Level | Questions (casual · sweat) | Today | Verdict |
|---|---|---|---|
| Draft tab | Am I up? Who should I take? · Who's left by what they'll score; what my rivals need | The draft room, a page of its own (clock, slots, Available by tribe, Picks, Queue) | **Restructure**: the room becomes the league page's first tab, its parts split across Draft and Board |
| The pool | Who's good? · Numbers, sorted | A face wall by tribe | **New display**: the stats table, in its no-numbers state before the premiere |
| Board | Who took whom? · Rivals' teams, the run on a group | Picks: a column per person | **Keep**, as its own tab (the reason: it's the draft's "everyone" view, the role Scores plays later) |
| Blind draft | What do I do? Who's in? · Nothing to scout but the cast | A pushed page, "Choose 5" | **Restructure** onto Draft; **keep** its words and lock |
| Waiver block | Do I need to do anything? · Who's best of the free agents | A line on the week card, opening the Waivers page | **New section** on My team, three states |
| Claim sheet | Who comes in? · Points over a span, who's free | The Waivers page's picker | **New screen** (a sheet): the stats table with Free, ordered rings |
| The run | Did I get them? · Everyone's moves | The run as a page of its own | **Repaint** as a sheet from the block |
| Finale picks | Who do I say wins? · Who's still in, by the numbers | In-place questions under the entry | **Restructure**: they lead when due; Pick · Stats on them |
| Final tab | Who won? How did I do? · My season's shape, the best calls | The week card's Final line, the champion, Again | **New screen** (the tab), **new display** (your season's place and points) |
| Header once over | Is it over? | The week card's line | **Repaint**: the header's line is the result |

### What's left out, and why

- **An auction's budget, a draw, keepers, a draft spread across tribes, group slots:** the next round's dials; each lands in the
  same Draft tab (a budget is the header's line; a draw has nothing to do but wait; keepers fill slots first).
- **The commissioner's draft controls** (start, pick for someone, undo, the timer): today's, behind the gear and on the clock.
- **Stages' second draft:** the stages round; it's this Draft tab with numbers (the span's presets have "Since the merge").
- **Free agency's own editor:** the claim sheet with "first come" in place of the order line; not drawn.
- **Waivers in a game at its own pace** (the week waits for everyone's episode, `pace.gather`): the block's owed line says who it's
  waiting on; not drawn.

### Choices for the user (decided 2026-12-01: both as recommended)

1. **Standings during a draft:** left out until Ep 1 counts (recommended and chosen), rather than showing "Standings start after Ep 1".
2. **The finale picks lead when they're due** (recommended and chosen), rather than staying under the lineup.

## 2. Perception-First Design: the first views (Mode 2, derived)

**The problem.** Someone opens a game they know. Its moment has changed since they last looked (the draft is on, a castaway of theirs
went home, the finale's next, it's over), and in one glance they need three things: is anything mine to do, what's the one thing, and
where do I stand. The frame they know (the header, about 150 px, and the pill row, about 50) takes a quarter of the 844 px view and the
app's tab bar another 70, so each moment has about 570 px of its first tab to say it. What they carry in their head is last week's
page.

**Foundation (L0), cognitive load.** Working memory holds three to five chunks, and noise costs bandwidth even unattended. The draft
room alone has six parts (clock, order, slots, queue, pool, board); a waiver window puts a second move on My team; the finale has two
questions, a lineup, a ×2 and the stakes; Final has a podium, your season, awards, your picks and Again.
- **R1. Each moment's first view holds at most three chunks below the pills:** the moment's line with its one action, what you own
  (your slots, your claim, your picks, your finish), and the start of what you choose from (or, once over, your season). Everything
  else goes below the fold, into a sheet, or onto another tab.
  **Citations:** Cowan (2001) for the three-to-five-chunk ceiling; Hassin et al. (2009) for unattended noise spending working memory.

**L1, first impression.** The gist forms in about 50 ms and classifies before anything is read. A renamed pill is small text in a row
of small text: a returning player's glance matches "my game, my tab" and autopilots past the change.
- **R2. The moment is carried by the top of the first tab, as a shape, not by the pill's word alone:** the draft's order as faces in a
  line, the claim as the chyron line, the finale's ×2 chip, the podium. Arousal matches the stakes: your turn and a due claim fill
  with the chyron; "up in 2", a claim that's in, and a set lineup stay calm. The ending gets the page's one celebration (the podium).
  **Citations:** Lindgaard et al. (2006) for the 50 ms judgement; Leder et al. (2004) for classification before evaluation.

**L2, processing fluency.** Consistency reads as truth. The chosen page already gave its parts meanings: the yellow dot and the chyron
mean due, a ring means choose, the stats table is every list of castaways, a plate says whose, a sheet holds a move of several steps.
New states that invent controls, or re-mean old ones, cost trust.
- **R3. Every moment reuses the chosen parts with their meanings exactly,** and adds a new glyph only for a new act (queueing a
  castaway is a star: it is not choosing). Free is a plate like any owner's. Buttons name the act and its object ("Draft Aaliyah",
  "Claim Maggie, then Kristin", "Lock in your team"), as "Pick Linnea" does.
  **Citations:** Reber & Schwarz (1999) for ease of processing read as truth; Alter & Oppenheimer (2009) for fluency's reach into
  trust and confidence.

**L3, perception bias.** People act from prediction and notice only prediction errors. They predict last week's layout, and Joanna's
real behaviour is to forget: a move that looks risky to skip draws anxiety, and one that doesn't look like hers is skipped.
- **R4. The only prediction error is the moment itself:** the header, the tabs' order and the lineup's place stay where they were, and
  what's new arrives in one slot (the top of the first tab). Where doing nothing is safe (the run fills a forgotten claim, a draft has
  no timer, a blind team can change until everyone's in), the line beside the action says so.
  **Citations:** Clark (2013) for attention firing on prediction error; Kahneman (2011) for decisions made on autopilot.

**L4, decision architecture.** Each moment has one right next act: draft (your turn), queue (not yet), lock in (blind), claim (owed),
pick again (finale), and none once it's over. Order and stakes told in prose are under-weighted; shown, they're felt.
- **R5. One primary action in the first view, in the chyron, named act and object, at the end of the moment's line or as its
  list's commit;** the rest quiet. Stakes are concrete (points, your place in the order, when it locks), shown rather than told (a
  claim's rings numbered in the order you tap them; the finale's "worth up to 6"). No manufactured urgency: no countdown where there's
  no timer. Final's job is closure, so its only action, Again, sits low.
  **Citations:** Hertwig & Erev (2009) for experience over description; Trope & Liberman (2010) for concrete words for a near act.

### What satisfies R1 to R5, per moment (the first view, top to bottom)

| Moment | In the first view (three chunks) | Kept out of it | The eye's order | Five seconds says |
|---|---|---|---|---|
| Snake, up in 2 | The order as faces ("Alex → Sam → you", "up in 2"), calm; your three slots (a face and its pick, or the pick that fills it); the pool's head and first rows, a star on each, your queue's first named in the head ("Alex took Brady from your queue") | The board, the order's full list, the timer and settings, numbers that don't exist yet | Faces in order → your slots → the pool | "A draft; I'm up after Sam; I have Maggie" |
| Snake, you're up | The line filled chyron: "You're up · pick 10 of 18 · Draft Aaliyah" (your queue's first); your slots with pick 10 lit; the pool with rings | The same | Chyron line → the named act → the pool | "My turn; Aaliyah's my queue's pick" |
| Blind, choosing | "Pick 5 in private · revealed when everyone's in" with the three faces who are in; your five slots with the commit beside them ("Choose 2 more", then "Lock in your team"); the pool with rings | Anyone's picks (there are none to show), the board | The rule → your slots and the commit → the pool | "Choose five, nobody sees, three friends are done" |
| Waivers, owed | The chyron line: "Alexis went home in Ep 5 · Claim"; under it, "Claims run Tue 8 PM · you pick 2nd of 3 · forget, and the most points left comes in"; then the lineup's head and starters | The free agents (the sheet holds them), the order's list, how waivers work (Rules) | Chyron line → the safety line → the lineup | "Replace Alexis by Tuesday; I'm covered if I forget" |
| Waivers, claim in | A calm line, "Your claim's in: Maggie, then Kristin · Change", the two faces; the lineup | The same | The lineup leads again | "Done; my lineup's next" |
| Waivers, run | Maggie's face, "You got Maggie, your 1st choice", highlighted once, and "Everyone's moves"; the lineup with Maggie tagged New | The run's whole list (the sheet) | The face → the word "got" → the lineup | "I got her" |
| The claim sheet | "Replace Alexis"; "you pick 2nd: if someone ahead takes your 1st, your 2nd comes in"; the table, Free listed, the game's Points first, rings numbered as tapped; the commit | Other spans' numbers until asked; owned castaways (Still in and Everyone are a tap) | The order line → the top free agents' numbers → the rings → the commit | "Pick who I want, in order" |
| The finale | "The finale · ×2" on the head; the due pick first: "Who wins? You said Lewis, out Ep 6 · Pick again", the seven still in as picks; one stakes line in the head ("Riley's 4 ahead · your picks are worth up to 6") | The lineup's detail (below: it's set), the final three's grid (a line until opened) | ×2 chip → the crossed-out pick → the seven faces | "The finale doubles; my winner's gone; pick again" |
| Final | The podium (the winner tallest); your finish in words with your season's place line; the first of the season's best | The rest of the season's best, your settled picks, Again (all below) | Winner's face → your line → your season's shape | "Sam won; I came 6th; here's how it went" |

### Testing the page spec against R1 to R5

- **The blind draft's commit at the pool's foot** fails R5 (18 rows push it out of view): it moves beside your slots.
- **The finale's "what it'll take" as its own line** fails R1 (a fourth chunk): it joins the head's second line.
- **Final's three awards in the first view** fail R1: one shows, the rest follow below.
- **Standings sitting out the draft** passes R4: the draft is the first moment there is, so nobody has learned a four-tab frame yet,
  and Standings arrives with Ep 1's results, itself a new moment.
- **Waivers above the lineup** passes R4 only because it's one block in the first tab's top slot and leaves when the window closes;
  the lineup keeps its place under it.

### The gap

The page can't tell a drive-by player they're up while they're away: "up in 2" is a moment that changes without them. Today's draft
room has the nudge and a push ("You're up in the Couch Cup draft"); the first view leans on it and doesn't replace it.

## 3. Impeccable: the brief (shape)

- **Job and audience (Operate):** the couch, on phones, opening a game they already know at a new moment of its season: Joanna
  forgets, Andrew drives by, Conor tinkers. Success is the five-second sentence in PFD's table, then one tap.
- **Direction: inside the committed world** (the glance mock's Lower Third: Night ground, Archivo condensed caps, one chyron yellow
  for what's due, people as coloured initial tiles, castaways as photos). No new visual world; each moment's identity is a shape at
  the top of the first tab (R2):
  - **the draft's order** as a row of people tiles with arrows, the one on the clock outlined, you ringed;
  - **your slots** as a row of squares (a photo, or the pick number that fills it, dashed);
  - **the claim** as the strip's own look (bone plate, chyron wedge) shrunk to a line, since it's the same "yours to do" object;
  - **the finale's ×2** as a chip in the move's head;
  - **the podium** as three people tiles on stepped bars, the one celebration (a single rise-in, reduced motion: static).
- **The new parts, each from an existing one:** the board grid is the season grid's cell language (a cell per pick, faces 30 px);
  the claim sheet is the lineup sheet's frame with the stats table inside; queue stars sit in the table's ring column; claim rings
  carry their order number; Free is a nameplate; your season is the castaway sheet's episode bars plus a place line.
- **Scope:** frames in `window.PROPOSED` (`state-*`), each world's real engine data (drafts from DraftLogic and draftView; waiver
  weeks from waiverWeek); the chosen frames untouched; choosing in place saves nothing (as the chosen frames).
- **States drawn:** snake up in 2 and up; the board; blind choosing and locked in; waivers owed, the claim sheet, claimed, run, the
  run's moves sheet, Castaways with Free; the finale with a pick due; Final for a points game, head to head's champion, Standings once
  over; behind at the end.
- **Assumed (marked for the user):** pre-season bios are a placeholder line (the world has no billing); the air and claim times are
  the mock's placeholders; the stakes line's "worth up to" counts the open picks' points (3 + 3 × 1), not a projection.

## 4. The check, and its one batch

PFD's evaluation (overall 68 of 100; fluency lowest, at 58) and Impeccable's critique (26 of 40 on the first renders, from two
independent reviewers) ran once each on the built frames. One batch fixed:
- **The finale and Final came from two worlds that disagreed** (Lewis "went home Ep 6" in one and "made the final three" in the
  other). Now `--state=over` is the finale's world played one episode more: both carry the same games (the others on a side stream),
  and whoever's behind stays where the finale left them.
- Castaways someone owns were greyed like those who'd gone home (`table3`'s `dimOthers: false` for Castaways in a window).
- Yellow was used on reassurance ("No timer", the best-call tag, Standings' "Sam won").
- The claim sheet had two "1, 2" columns: the rings now say 1st and 2nd.
- Free plates repeated on every row while Free was the list.
- The scope order differed between Castaways and the sheet (now Still in · Free · Everyone, the sheet opening on Free).
- The snake's order strip clipped and doubled at the round's turn (five faces, an R3 mark).
- The header's "you pick 3rd" was wrong in round 2 (now "pick 8 of 18").
- The finale's pick showed three of seven (now everyone still in, four across, with the commit in view), and its stakes repeated the
  header.
- Head to head's final score read "0–-5", and nothing said why the best record finished 3rd (now "out in the semifinal to Alex,
  −2 to −1").
- The waiver block's button squeezed its text (now full width under it).
- "Swap" meant two things (a waiver's is now "a change").
- Copy a first-timer misreads.
- The behind frame is now two behind (Morgan), as the spec draws it.
- A pool's tie is a shared win ("You and Alex won").
- Contrast and tap targets on the new parts; the podium's winner on a caption plate.

Declined, to stay with chosen parts:
- rings on the pick faces (the chosen pick grid chooses by tapping a face);
- the sheet's X beside Back;
- Standings' own line;
- red for negative bars (the castaway sheet's convention: red is for leaving).

The confirming look left three wraps open (the optional change line, "Lost the final, −5 to 0", "worst Ep 11, −2"), listed in the story
and not chased.

**Nothing chosen moved.** Every chosen frame, rendered from the mock before and after this round, has the same words and the same
pixels (50 frames). Two shared functions gained gated flags, off for every chosen frame:
- `platesOf`: `window.FREE_PLATE`;
- `table3`: `ctx.dimOthers`.

The state frames load their own world (`window.MOMENT`: `data-<moment>.js`, `stats-<moment>.js`).

## Noticed (for the build)

- **In chosen parts:**
  - the dim labels (`.lab`, a minehead's quiet half) measure about 3:1;
  - the stats table's empty ring outline about 1.7:1;
  - Swap, Start and the "went home" disclosure are 32 px targets;
  - the header writes "-1 pts" with a hyphen;
  - three behind, the behind alert reads "Ep 10 and 12 are out" (it needs "Ep 10 to 12").
- **Data adds for the build:** head to head's per-week results aren't in the games read (only `last` and `next`), so Final draws
  points, not wins and losses.
- **An exclusive draft at a couch's size runs out of free agents by about Ep 8** (`WaiverWeek.nobodyFree`): the waivers world opens its
  window after Ep 5 so there's a claim to draw. The nobody-free state needs its own line in the block (not drawn).
- **The draft room becomes the first tab:** today's draft page (`draft.tsx`) has the commissioner's start, pick-for-someone, undo and
  the timer. They stay behind the gear and on the clock, as today.

## How to rebuild the frames

```
node scripts/dev-test/glance-world.js --state=<draft|waivers|finale|over> --out=.ui-atlas/glance/world-<state>.json --dress=real [--live]
node scripts/dev-test/glance-mock-data.js .ui-atlas/glance/world-<state>.json .impeccable/mocks/glance/data-<state>.js
BASE=http://localhost:3013 node scripts/dev-test/glance-stats-data.js --world=.ui-atlas/glance/world-<state>.json --out=.impeccable/mocks/glance/stats-<state>.js --who=conor
node scripts/dev-test/story-mock.js --file=.impeccable/mocks/glance/index.html --out=<dir> --only='^state-'
node scripts/dev-test/walk-mock.js --file=.impeccable/mocks/glance/index.html --walk=scripts/dev-test/walks/lifecycle.js
```

The stats need the world `--live` (and the app running); the draft's world has none (`stats-draft.js` is `window.STATS = {};`). The
befores: `glance-before.js --world=<world> --who=conor --top=0 [--extra=waivers]`, and for the draft
`draft-fixture.js up --live=6 --world=.ui-atlas/glance/world-draft-fixture.json` then `glance-before.js --extra=draft,blind`. Take
every `--live` world down after (`glance-world.js down <key>`, `draft-fixture.js down`).
