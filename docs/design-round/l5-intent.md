# Lane 5: Intent (structure), 2026-12-20

The first of three steps (DESIGN-PROCESS.md) for lane 5 of the game-type plan (PLAN-game-types.md): predictions, bets and party. Then
l5-pfd.md (what's noticed first) and l5-shape.md (the build spec). The witnesses, on "ZT Survivor 51" (results through Ep 5, Ep 6 Thu
8:00 PM): W8 Called It (a sheet of four: who goes home, who wins immunity only-right, an idol yes or no, "Who will most of us say goes
home?" settled by the boot question's answers), W9 Long Game (winner, final three and the boot order, asked once before Ep 1), W10
Weekly Calls (two calls an episode), W11 Bingo Night (a card an episode; a square counts when two ticks agree), W12 Bank Night (bank 500,
100 bonus bets an episode, split bets, a ticket of two, a 10-point pot that rolls over), W13 Sure Thing (rank who goes home, surest
first). The people: alex (plays all six), casey (watches), sam (2 episodes behind). Skills: intent:organize (where things live, their
names), intent:journey (the sheet, the night, the season's end), intent:articulate (words the structure leans on). Decisions are B1 to B41.

## The job

A guessing game asks one small thing every week and one big question all season. The small thing: **what do I say this week** (the
sheet, the calls, the ranking, the bets) and, the morning after, **was I right**. During the episode: **tick my card, watch my calls
land**. The big question: **where am I** (points, right calls, lines, the bank) or, for season calls, **is my winner still in**. The
grandma reads last episode's answers as ticks and crosses beside the faces she chose, what a question pays before she taps it, and
one line ("1st · 6 points ahead of Riley"). The data lover, one tap down, finds everyone's answer to every question, the couch's split,
how each pot was paid, her hit rate, the bank over the season and what each kind of bet returned, which squares hit and who called the
line first, and how many points each person can still score on season calls.

## What today's frames show (.ui-atlas/stories/game-types/l5-before/mid-alex/)

- **Every game says "Questions · points"** under its name (page-W8 to W13; Bingo "Bingo · lines"): six games, one meaningless line.
- **Called It's first view is a face grid with noise.** page-W8.png: "Who goes home?" as 13 faces, a stat line "Received votes at
  Tribal Council and survived · through Ep 5" and "0×" under most; the whole page (page-W8-whole.png) is four stacked grids about
  6,000 px tall, two explaining sentences and a grey "Answer to save". Last episode's answers are a footer row, "Ep 5: +3 points · 1st".
- **Answers has good bones and two bugs** (tabs-W8-answers.png): "It was a tie: it doesn't count either way: it doesn't count"; the
  majority row shows the herd question's own votes (all on Carter) while its verdict is about the boot answers (a four-way tie); the
  only-right rule is said neither before nor after; immunity reads "It didn't happen" without saying what didn't.
- **A tick means two things.** Standings' grid (tabs-W8-standings.png, tabs-W12-standings.png) uses ✓ for "In" (answered), Answers
  uses ✓ for right; the legend adds "○ Your move", "– Not yet" and a boxed "+4 Top that episode".
- **Long Game is an empty page.** page-W9.png: "Nothing open right now" over "Ep 5: 0 points · tied 1st"; the winner, final three and
  boot order are nowhere on it. Standings is a flat line of zeros with four people "1st". Its Answers files season calls under "Ep 5: who
  said what", and the boot order reads "Waiting for the results" with five castaways already gone. Only the watch along's row
  (chip-W9.png) says "Your winner: Sharonda · still in".
- **Weekly Calls contradicts itself.** page-W10-whole.png: "2 calls for Episode 6 · Locks Thu 8:00 PM" directly above "Nothing open
  right now"; "Ep 5: 0 points · 2nd" while Standings counts Ep 5 as +1 in a "Right" column; Answers says "Nobody's answers to show for
  Ep 5 yet" under "Final" (the calls live in their own store and the tab doesn't read it).
- **Bingo Night shows no card.** page-W11-whole.png: a sentence explaining bingo, the time twice ("Airs Thu", "Opens Thu"), no mini card.
  Scores (tabs-W11-scores.png) is an empty panel. Standings is headed "Points" over lines. Home's feed (home.png) says "Jordan called
  BINGO on Episode 5 · look at their card": caps, and for sam a bingo line names moments he hasn't seen.
- **Bank Night stacks four grids and a form.** page-W12-whole.png: a "ROLLOVERS" tag, "Bank 1046.7" three times with a decimal, a big
  "100 bonus bets left", four face grids each with a stake slider and chips, "Who goes home?" asked twice (a bet at 2× and the pot),
  the ticket as three checkboxes with a sentence, the rollover as two sentences at the foot. Bets (tabs-W12-answers.png) follows each
  block with a rule sentence ("no was the answer. Right wins 1× the stake..."), ticket rows say "2 on a ticket (20 staked)" with no
  legs, and the pot's result pays nobody visibly. Tonight's board says "380 points ahead of Riley" with no bets settled.
- **Sure Thing says its rule three times** (page-W13-whole.png: the head, "Your surest scores the most", "Tap your surest first: it
  scores the most · 0 of 18") over 13 faces; Answers marks all four rankings "Right ✓", saying nothing of where each put Carter.
- **The glance views carry the lead only.** games.png truncates ("Place your bets · 100 bonus bets · locks …") and gives Long Game
  "Tied with Riley and 2 more · 1st" at 0; board.png has no answers, no card, no bets; the watch along's chips cut names ("CALLED",
  "LONG", "WEEKLY", "BEST"), and every lane 5 door (door-W10/W11/W12.png) is "EARLY" over tonight's bar table of zeros: no card to tick,
  no calls landing, no open bets.

## The structure

### A. Names: one name, one line of what it is

- **B1.** The line under a game's name says what it asks, composed from its spec: Called It "4 questions an episode", Long Game "Winner,
  final three and boot order, called once", Weekly Calls "2 calls an episode", Bingo Night "A bingo card an episode", Bank Night "Bet
  from your bank · 100 bonus bets an episode", Sure Thing "Rank who goes home, surest first": six games, six lines.
- **B2.** Tabs follow lane 4's "My pick · Picks · Standings": **My X · X · Standings**, X the game's own noun: Called It "My answers ·
  Answers", Long Game "My calls · Calls", Weekly Calls "My calls · Calls", Bingo Night "My card · Cards", Bank Night "My bets · Bets",
  Sure Thing "My ranking · Rankings"; Bingo's empty "Scores" becomes Cards.
- **B3.** The watch along's chip carries the game's full name, never a cut word ("Called It", not "CALLED"), because a game has one name.
- **B4.** Each game keeps one unit everywhere: Called It and Sure Thing "points", Weekly Calls "right calls" (what it ranks by, so Ep 5
  reads "1 of 2 right", never "0 points"), Bingo Night "lines" (Standings' head "Lines after each episode"), Bank Night "points", which
  are the bank.

### B. The sheet (answers, payoff, stakes)

- **B5.** My answers' first view is the sheet as one row a question (your answer's face or word, or "Answer"), each row opening that
  question's picker in a sheet; the four stacked grids go, so the sheet and last episode's result share the first view at 390.
- **B6.** A pick saves on the tap with Undo in the toast; "Answer to save" goes, and the row says "3 of 4 answered" until all are in.
- **B7.** The picker opens on the faces with no stat line and no "0×"; the stat sort lives behind its Stats switch and reads at the
  viewer's own mark (sam's says "through Ep 3"), so no stat spoils.
- **B8.** Each row says its payoff before the tap, in the row: "2 points", "6 points · only if you're the only one right", "1 point ·
  match the couch's most-said boot", "Pot 20 points · split between everyone right".
- **B9.** The result row under the sheet is last episode against the results: "Ep 5: 3 of 4 right · +3 points", a small mark a
  question (✓, ✗, "No points"), opening Answers at Ep 5.
- **B10.** A tick means right, everywhere: the Standings grid drops its ✓ for "In", its "○" and "–" legend; who has answered the next
  episode moves to Answers' next-episode page.
- **B11.** Answers opens on the next episode while it's open: "Ep 6 · locks Thu 8:00 PM", each person "Answered" or "Not yet" (Nudge
  beside "Not yet"), "Answers show at the lock" said once there and nowhere else; at the lock it becomes who said what, as Ep 5's is.
- **B12.** Every question's head on Answers says its rule and its outcome in one line: plain "You called it: Carter went home · +2";
  only-right "Only one right scores · Riley alone · +6" or "3 said Kristin · nobody alone · no points"; void "No individual immunity
  in Ep 5 · no points".
- **B13.** A majority question shows the answers it is settled by: "The couch said" with the boot question's tally as faces (Carter,
  Mike, Sharonda, Linnea, one each), then "You guessed" with each person's guess; its verdict "A tie · no points".
- **B14.** A tie is said one way: "A tie · no points", or "A tie · all tied score" where the game counts ties for everyone; the doubled
  "it doesn't count" goes (verdictWords, src/new/show/questions.tsx:314).
- **B15.** A pot says its state before and after: before "Pot 20 points · rolled over from Ep 5"; after "Split 2 ways · 10 each" or
  "Nobody right · 20 points roll to Ep 7"; the header's "ROLLOVERS" tag goes.

### C. Season calls (W9; Outlast's finale call reads the same)

- **B16.** My calls' first view is the three calls with where each stands: "Winner: Sharonda · still in", "Final three: Mike, Ori,
  Sharonda · all 3 still in", "Boot order: 5 of 5 in place · you said Cristian next", then "Called before Ep 1 · pays at the finale".
- **B17.** A busted call stays visible, its face dimmed with "Out Ep 4", and the calls still alive keep their line.
- **B18.** A game whose points settle only at the finale shows no place until a point is scored: the plate leads "Your winner: Sharonda
  · still in", the Games row carries no "1st", and Standings leads with "Still in play" (the points each person can still score) in
  place of a ladder of zeros.
- **B19.** Calls (the second tab) is a row a call with everyone's answer as faces, alive or dimmed; the boot order is a grid of
  positions by people, ✓ where a boot landed in place; it is never filed under an episode.
- **B20.** Ranking is one control for the boot order and Sure Thing: tap in order, the number appears on the face, a tap takes it back.

### D. Weekly Calls (W10; live-calls)

- **B21.** "Nothing open right now" is the absence of a move, computed from the same move list as the banner, so it never shows under
  an open call.
- **B22.** My calls' first view: Ep 6's two calls as rows (the face, Yes or No), then "Ep 5: 1 of 2 right" with ✓ and ✗.
- **B23.** Calls reads the calls store (src/lib/server/calls.ts), so Ep 5 shows everyone's two calls and the answers.
- **B24.** On the watch along each call settles at the viewer's own moment: the row shows the call, then ✓ or ✗ when the moment is
  scored at your clock; a call opened mid-episode is the row's one yellow "Answer" until its moment passes.

### E. Bingo (W11): played on the watch along

- **B25.** The watch along's door for Bingo Night is the card itself, tickable, with "Call bingo" as the yellow move once you hold a
  line; under it everyone's lines tonight, settled at the viewer's moment.
- **B26.** A square has three states, named: your tick, "Agreed" (two ticks, it counts), and untouched; the rule "Counts when two of you
  tick it" is said once, under the card's head.
- **B27.** The watch along's row is the mini card with your ticks lit and "2 squares from a line"; the chip stays the lead's ("1st").
- **B28.** My card before the episode: the Ep 6 card as a preview, "Plays on the watch along · Thu 8:00 PM" once (no explaining
  sentence, no second time), then "Ep 5: no line · 3 squares" with that card's mini.
- **B29.** Cards (was Scores) shows each episode's cards side by side, lines drawn, "First line: Jordan at 32:10".
- **B30.** Home's feed holds a bingo line until the reader's reveal of that episode and says it plainly: "Jordan got a line in Ep 5".

### F. The bank (W12)

- **B31.** Bank Night's numbers are whole points on every view; the exact value (a split bet's 1½× leaves a half) lives in its why.
- **B32.** My bets' first view, in order: the head "Your bank 1,047 · 100 bonus bets · use by Thu 8:00 PM" (once), your slip (each open
  bet a row: "Carter goes home · 50 · pays 100"), then the bets on offer as rows ("Who goes home? · pays 2×") opening a picker with the
  stake; the four grids and their sliders go.
- **B33.** The stake control is preset to the bonus bets left, and the outcome shows before saving: "Carter · 50 · pays 100 if he goes
  home".
- **B34.** The pot is its own row named "The pot" with its question under it ("Who goes home? · 20 points, split"), so "Who goes home?"
  is never two look-alike blocks.
- **B35.** A split bet reads as its two names with "or" and its pay: "Sharonda or Ori · 40 · pays 60 if either"; a ticket is made from
  the slip ("Put 2 on a ticket · both must hit · pays 3×"), never three checkboxes.
- **B36.** Bets (the second tab) shows each bet with its result on its row: the legs of a ticket with ✓ or ✗ each, "−20 · from bonus
  bets" where bonus bets covered a loss; the rule sentence after each block and the "Bonus bets covered" footer go.
- **B37.** Standings heads "Bank after each episode", the grid's columns "Won" an episode and "Bank" for the total.

### G. Sure Thing (W13, stakes)

- **B38.** The rule is the question, said once ("Rank who goes home · surest first"); each slot shows what it pays before the tap
  ("1st · 13 points"), and the count is of who is still in ("0 of 13").
- **B39.** Rankings says where each person put the boot and what it paid ("You: Carter 1st · +13", "Riley: Carter 9th · +5"); the
  "Right ✓" on every ranking goes; points left on the table sits one tap down.

### H. Trivia, objectives and stages (W19, not shot)

- **B40.** Trivia stays quiet: a "Trivia · 3 of 5 right" expander on Tonight's last-episode section and the reveal's E, never a chip,
  push or plate line.
- **B41.** Bingo then trivia shows its stage track on the plate's card ("Bingo now · Trivia next") and the overall place as the lead.

## Every view, every state (C card, E expander, G glance)

| View | W8 Called It / W13 Sure Thing | W9 Long Game | W10 Weekly Calls | W11 Bingo Night | W12 Bank Night |
|---|---|---|---|---|---|
| Tonight's card (C) | Lead; your Ep 5 answers as faces or words with ✓ ✗ (W13: "Carter, your 1st · +18"); due "Answer 4 questions · locks Thu 8:00 PM" (W13 "Rank who goes home") | "Your winner: Sharonda · still in"; your final three's faces, a busted one dimmed | Lead "2nd · 2 right calls behind Jordan"; your 2 calls ✓ ✗; due "Make 2 calls" | Lead; Ep 5's mini card | Lead; Ep 5's bets settled ("Carter +100", "No idol +50", ticket +20); due "Place your bets", mark "100 bonus bets" |
| Tonight opened (E) | Each question's split (faces a choice), the race line | Everyone's calls alive or busted; still in play | Each call's split | Everyone's Ep 5 card | Everyone's bets and net; the bank line |
| WA chip (G) | Full name over "1st" | "Still in" | "2nd" | "1st" | "1st" |
| WA row (C) | Your answers tonight, each ✓ ✗ at your moment | Your winner and "you said Cristian next" | Your 2 calls landing | Mini card, ticks lit, "2 squares from a line" | "3 bets open · 170 on the line" |
| WA door (E) | Each question: yours, everyone's (shown after the lock), settled at your moment | The three calls compact | Both calls, everyone's answers; a live call's "Answer" | The card, tickable; "Call bingo"; tonight's lines | Your open bets with pays, settling; no "EARLY" |
| Games row (C) | The move, else the lead's G | "Your winner: Sharonda · still in", no place | Same as W8 | Lead's G | "Place your bets · locks Thu 8:00 PM", else lead |
| Home plate, strip (G) | The move first; the strip names the games | The calls' line | The move | Lead; feed lines held | The move; "100 bonus bets" as its mark |
| Bell, push (G) | Due: "Called It: answer 4 questions · locks Thu 8:00 PM"; held: "Episode 6 results are ready · 6 games"; after reveal "Called It: 3 of 4 right · still 1st" | After reveal only: "Long Game: Jenna, your winner, is out" | After reveal: "Weekly Calls: 2 of 2 right" | After reveal: "Bingo Night: you got a line"; no push during the episode | Day of: "Bank Night: 100 bonus bets · use by 8:00 PM"; after reveal "Bank Night: +170 · bank 1,217" |
| Reveal's slide (C then E) | Each answer turns ✓ or ✗ with its payoff ("Only you · +6", "A tie · no points"), then the ladder | A busted call fades; the rest "still in" | Both calls turn | Squares light in episode order, the line draws | Each bet settles, the bank counts up |

**States.** Before the start: the rule as three pictures (W8 "4 questions an episode", "2 points a right answer", "Only-right pays one";
W12 "Bank 500", "100 bonus bets an episode", "A ticket pays 3×"; W11 a sample card), no places; W9's only move is its three calls,
"Call the winner, the final three and the boot order · locks Ep 1 at 8:00 PM", first on every view. The final: W9 is the main event,
"Finale: if Sharonda wins, +5 · your final three all still in"; W12 "Last bets · your bank is your score"; the others' finale sheet is
the move. The end, after your reveal only: "You won · 31 of 48 right"; W9 "You won · winner and final three right"; W12 "You won · bank
1,412 · 220 ahead of Riley"; W11 "You won · 14 lines". Archived: the same, read-only. A watcher (casey): "Riley leads · 6 points
ahead"; W9 "Sharonda and Mike picked to win, 2 each"; nobody white, no move, everyone's answers after each lock, the cards. Behind
(sam): everything at Ep 3: Answers, Cards and Bets stop at Ep 3 (Ep 4 and 5 held), his winner "still in" at Ep 3 even if out in Ep 4,
the picker's stats through Ep 3, the feed's lines held.

## Labels

| Thing | Label | Rejected |
|---|---|---|
| A game's line | its ask ("2 calls an episode") | "Questions · points" |
| An open sheet | "Answer 4 questions · locks Thu 8:00 PM" | "Fill in your sheet · 4 questions · locks Thu…" |
| A sheet part done | "3 of 4 answered" | "Answer to save" |
| A tie | "A tie · no points" | "it doesn't count either way: it doesn't count" |
| Only-right | "6 points · only if you're the only one right" | unsaid |
| The pot | "The pot · rolled over from Ep 5" | "ROLLOVERS" |
| Bonus bets | "100 bonus bets · use by Thu 8:00 PM" | "Use them before Thu 8:00 PM or they're gone." |
| A bingo unit | "1 line · 2 squares from the next" | "1 bingo", "BINGO" |
| A season call | "Your winner: Sharonda · still in" | "Tied 1st with Riley, Jordan, Sam" at 0 |
| Answered | "Answered" / "Not yet" (words) | ✓ for "In" |

## Named choices for the user

1. Long Game shows no place until a point is scored, and Standings leads with "Still in play" (B18), instead of a ladder of zeros.
2. Bingo is ticked only on the watch along (B25), and the page's My card is the preview and the history; or ticked on both.
3. The sheet as a row a question with a picker sheet (B5), at one extra tap a question, instead of the faces inline.
4. Someone behind on Bank Night: their bank shows at their mark, so may they bet Ep 6 from bonus bets only until they catch up, or bet
   their live bank unseen?
5. An unranked boot order (alex's frames show an alphabetical order): left blank and scoring nothing, or filled with the likeliest order
   and shown as "Filled for you"?

## Not shot yet

- W19 Bingo then trivia isn't a witness yet (B40, B41 rest on the catalog only); objectives have no lane 5 witness.
- W12's ticket and split bets on My bets at mid-season (the frames show the offer and Bets' rows, not a made slip).
- The bell and the push for every lane 5 witness; the reveal's slides.
- A live call opened mid-episode (W10's calls lock before the episode); the watch along's doors with answers settling at a moment.
- Before the start, the finale, the end and archived for W8 to W13; casey's and sam's frames.
