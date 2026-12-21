# Lane 5: Impeccable (shape), 2026-12-20

The build spec for lane 5 (W8 Called It, W9 Long Game, W10 Weekly Calls, W11 Bingo Night, W12 Bank Night, W13 Sure Thing), in Prime
Time, Operate mode, 390 by 844 first, from [l5-intent.md](l5-intent.md) (B1 to B41) and [l5-pfd.md](l5-pfd.md) (P1 to P7). Where they
disagree it's a named choice, built as Intent's until the user picks; what's assumed is marked so. Tags: **[words]** screens and words,
**[read]** an engine or read change, **[fixture]** game-types-world.js `--predict`. Sizes are named steps, colours tokens.

## The brief

- **Job:** a guesser says this week's answer (and sees what it's worth) before Thu 8:00 PM, sees the morning after whether they were
  right, and where they stand; during the episode ticks a card and watches calls land. Grandma's words: her faces with ticks and
  crosses, "2 points", "1st · 6 points ahead of Riley". The data lover: everyone's answers, the split, each pot, the bank, one tap down.
- **The focal moment:** your answer's face wearing its fate (P1): a ✓ in Win Green or a ✗ in muted, at your moment, on every view.
- **Scope:** W8 to W13 on every view and state, the sheet's parts every game of questions shares, fresh picks' slide (609.1), the
  hand-typed sizes in the files touched (609.4). Untouched: the header, title card and tab strip's look, the lifecycle cards' layout
  (lane 1), the race chart (lane 2), the watch along's split, rail and chat (W1 to W7's), Outlast's finale call (it reads C13's words).
- **Anti-goals:** no ✓ for anything but right; no legend under a grid; no "0×", "ROLLOVERS", "EARLY", "BINGO", "Questions · points";
  no display numeral for a budget or a zero; no rule said after its verdict that wasn't said before the tap; no decimal bank; no
  cast grid outside a picker you opened; one yellow a screen (the soonest lock); no white block (`chosen` for what's chosen).

## Part 3: Called It and the sheet (W8; the sheet's parts serve W10 and W13 too)

**C1. A game's line is its ask [words].** glance.ts `kindOf` becomes `askLine(page)`, composed from the spec: W8 "4 questions an
episode", W9 "Winner, final three and boot order, called once", W10 "2 calls an episode", W11 "A bingo card an episode", W12 "Bet from
your bank · 100 bonus bets an episode", W13 "Rank who goes home, surest first". `type-sub` under the title (`show/game-title.tsx`).

**C2. Tabs, the game's noun [words].** glance.ts `tabsOf`: "My answers · Answers · Standings" (W8), "My calls · Calls · Standings"
(W9, W10: a game asked once or scored by calls), "My card · Cards · Standings" (W11: `scores` becomes `cards`), "My bets · Bets ·
Standings" (W12), "My ranking · Rankings · Standings" (W13: a game whose one question answers `order`).

**C3. My answers: a row a question [words].** game-page-parts.tsx `InPlaceQuestions` renders `SheetRows` (new, questions.tsx) in one
connected panel (Night Panel, hairlines). Head (`MineHead`): "Ep 6 · answer 4 questions" `type-head`, aside "locks Thu 8:00 PM", the
chyron-line dot while any is blank: the page's one yellow, no button (a tap saves). Under it four pips (8 px round, filled ink for
answered, a Control Edge ring for blank) and "3 of 4 answered" `type-small`; all in, "All 4 answered". Each row 56 px min: the question
`type-row`, its payoff (C5) `type-small`; at the right your answer's 40 px face (2 px corners, the tribe's 3 px foot) with its first name
`text-detail`, or a word ("No") in `type-row`, or "Answer" muted with a chevron; it opens C4. Behind (sam): "Ep 4 · answer first".
Loading: four 56 px Raised rows. Error: "Couldn't load the questions · Try again". The four grids and "Answer to save" (:552) go.

**C4. The picker sheet [words].** A bottom sheet, `type-sheet-title` the question, `type-sub` its payoff (C5). Faces four across
(answer-controls.tsx `Faces`), 64 px, the cast's order so nothing jumps; no stat line, no "0×" (`StatPicker` keeps its Pick · Stats
switch, Stats off by default, read at the viewer's mark: "through Ep 3" for sam). A tap saves, closes the sheet, the toast "Carter ·
your answer for Ep 6 · Undo"; Undo restores the last answer. A binary (idol yes or no) is the answer pair (`asks.tsx`) in the same
sheet. A failed save: the toast's quiet tag "Not saved · Try again", the row unchanged.

**C5. The payoff before the tap [words].** questions.tsx `worth` becomes `payoffWords(q)`, the same words before and after (P5):
"2 points"; "6 points · only if you're the only one right"; "1 point · match the couch's most-said boot"; "Pot 20 points · split
between everyone right"; a double "4 points · double tonight". Read by C3, C4, C7 and the reveal (C39).

**C6. Last episode under the sheet [words].** questions.tsx `SheetResultRow`: "Ep 5: 3 of 4 right · +3 points" `type-row`, then your
four answers as 32 px faces (or a word), each wearing its mark: a 16 px Win Green disc with a `good-foreground` tick at the face's
lower right for right, a 16 px Raised disc with a muted cross for wrong (the face at 55%), "No points" `text-badge` muted for a void.
The row opens Answers at Ep 5. Before any result: no row.

**C7. Answers opens on the next episode while it's open [words].** league-page.tsx `ResultsTab` kind "answers" starts on `NextAnswers`
(`NextPicks`' twin) until the lock: `EpHead` "Ep 6" with the lock "locks Thu 8:00 PM"; a row a person: `PersonTile` 34, first name,
"Answered" or "Not yet" `type-small`; your "Not yet" a button to My answers; Nudge (small action) beside others' "Not yet" for whoever
runs it. "Answers show at the lock" once under the head; line 1933's "Answers show once their question locks." goes. At the lock the
page becomes Ep 6's who said what. A watcher (casey): the same, no Nudge, no move.

**C8. One line a verdict, a tie said once [words].** `SaidBody`'s `story` and questions.tsx `verdictWords` share `verdictLine(q)`:
plain "You called it: Carter went home · +2"; only-right "Only one right scores · Riley alone · +6" or "3 said Kristin · nobody alone
· no points"; void "No individual immunity in Ep 5 · no points"; a tie "A tie · no points", or "A tie · all tied score" where
`st.tie === 'all'`. The head is `type-row` beside the question's `type-label`, the green tag kept for a question you got right. The
bug's two halves both go: game-spec/answers.js's `off(...)` reasons drop ": it doesn't count either way" (line 682 becomes
`off("A tie")`, 405 to 469 likewise), and `verdictWords` appends " · no points", never ": it doesn't count".

**C9. A majority question shows what settled it [read].** The herd question's verdict carries `tally: { id, count }[]` from the
question it's settled by (answers.js near 682). SaidBody draws it as `type-label` "The couch said", the boot answers as 32 px faces
with `type-num` counts (Carter, Mike, Sharonda, Linnea, one each), then "You guessed" with each person's guess, then C8's "A tie · no
points". The herd question's own votes never stand in for the tally.

**C10. A tick means right [words].** game-page-parts.tsx `SeasonGrid` for a game of questions: `NextCell`'s ✓ for "In", `nightKey`'s
"○ Your move", "– Not yet" and the boxed "+4 Top that episode" go (who's answered lives on C7); the top of an episode is its cell's
`type-num` in full ink, the rest muted. Standings' head "Points after each episode".

**C11. The sizes touched (609.4) [words].** questions.tsx: `text-[17px]` to `type-head`, `[14.5px]` to `type-sub`, `[56px]` to
`type-score`, `[24px]` to `type-section`, `[11.5px]` to `type-label`; `[44px]` and `[20px]` go with C26.

## Part 4: Long Game's season calls (W9)

**C12. My calls: three calls and where each stands [read] [words].** For a game whose questions are asked once (`asked === "once"`),
MineTab renders `SeasonCalls` (new, questions.tsx) in one panel: "Winner" with your 44 px face and "Sharonda · still in"; "Final three"
with three 40 px faces and "All 3 still in"; "Boot order" as a row of slots (one a boot, 20 by 20 at 2 px gaps, filled ink once that
boot has gone, a Win Green 2 px foot where it landed in place) with "5 of 5 in place · you said Cristian next". Foot `type-small`:
"Called before Ep 1 · pays at the finale". A busted call keeps its face at 45% greyscale with "Out Ep 4" `text-badge`; the rest keep
their line. Read: `QuestionView.standing` (answers.ts): each pick alive or out at the viewer's mark, so sam's winner is "still in"
at Ep 3. Before Ep 1 the three rows are the move: "Call the winner, the final three and the boot order · locks Ep 1 at 8:00 PM".

**C13. No place before a point [words] [read].** modules.ts `leadForms`: a game whose points settle only at the finale (every
question seasonal) with nobody scored leads "Your winner: Sharonda · still in" (the plate, Tonight's card, the Games row, Home); no
"1st", no "Tied with Riley and 2 more". `cardWords` and `chipForm` give the chip "Still in" (or "Out"). Standings leads `type-label`
"Still in play", a row a person, `type-num` "up to 18 points" (read: `stillInPlay` a seat, the points its live calls can still
score), then the ladder once a point exists. Outlast's finale call reads the same words.

**C14. Calls, never filed under an episode [words].** `ResultsTab` for once-asked questions renders `CallsBoard`: a row a call, its
head `type-row` ("Winner"), everyone's answer as 32 px faces (dimmed 45% once out) with first names under; the boot order a grid,
positions down (1 to 13, `type-label`) by people across (`PersonTile` 20), each cell the face they put there at 20 px, a Win Green
disc where it landed. Sealed until Ep 1's lock: "Calls show at the lock".

**C15. Ranking, one control [words].** answer-controls.tsx `Order`: the faces four across; a tap gives the next number, a 20 px plate
at the face's upper left with `type-num` in the ink; a second tap takes it back and closes the gap; the order list under the faces
reads "1 Carter · 2 Mike · …". Unranked stays blank and scores nothing (named choice B). Toast on each change, Undo.

## Part 5: Weekly Calls and bingo on the watch along (W10, W11)

**C16. "Nothing open" only when nothing is [read].** league-page.tsx `firstOf` takes the season's moves (`show.moves`) and returns
"Nothing open right now" only when none is this game's; else the move (C18). W10's frame loses its contradiction.

**C17. One unit a game [words].** modules.ts `amountOf` gains units "right calls" and "lines": W10 "2nd · 1 right call behind
Jordan", "Ep 5: 1 of 2 right" (never "0 points"); W11 "1st · 2 lines ahead of Riley", Standings "Lines after each episode".

**C18. W10's My calls [words].** Head "Ep 6 · make 2 calls" with the lock and the dot; two rows, each the call `type-row` and its
answer pair in place (a call is Yes or No: the pair's two halves at 44 px, yours the `chosen` lift); two pips. Under them C6's row:
"Ep 5: 1 of 2 right" with ✓ ✗ on the two answers.

**C19. Calls reads the calls store [read].** `SaidBody`, for a game whose pieces have calls, reads the view's `GameCalls`
(season-games.ts `readViewWithCalls` → calls.ts `leagueCalls`, carrying everyone's says per episode after its lock), not
`useGameQuestions`: Ep 5 shows both calls, each with everyone's Yes and No as faces and C8's verdict line.

**C20. A call lands at your moment [words].** watch-overview.tsx `YoursRow`, for a Weekly Calls chip: kicker "Tonight's calls", your
two calls as words ("Idol found? · No"); when your clock reaches its moment the Win Green tick lands (`chip-land`, 240 ms) or the call
fades to 55% with the muted cross. A call opened mid-episode leads the row as "Answer: Idol found?" with the chyron-line dot (the
pattern the show's calls use) until its moment passes. No push during the episode.

**C21. Bingo's door is the card [words].** The watch along's door for a card game opens bingo.tsx `Card` in the top, not night.tsx's
ladder: a 3 by 3 of squares about 106 by 72 at 4 px gaps (fills the panel at 390), each square's words `text-detail` 600 centred, three
states by fill alone: untouched the panel with a hairline; your tick the `chosen` lift (the ink at 13%, the white 2 px top rule);
agreed (two ticks, it counts) Win Green at 22% with its rule turned green. A line is a 3 px ink stroke through three centres, drawn
by `scaleX` 300 ms (end state under reduced motion). Under the head, once, `type-small`: "Counts when two of you tick it". Holding a
line, the one yellow: `Btn` must "Call bingo"; called, "Called · 1 line" with Take back. Under the card, `type-label` "Tonight's lines":
"Jordan · 1 line at 32:10", settled at your moment. Sealed: others' cards are counts until you've seen the episode.

**C22. The row and the chip [words].** `YoursRow` for a card: a 3 by 3 mini of 10 px cells at 2 px gaps (cells only, the same fills),
then "2 squares from a line" `type-small`. The chip stays the lead's "1st".

**C23. My card and Cards [words].** My card before the episode: Ep 6's card as C21 drawn read-only, "Plays on the watch along · Thu
8:00 PM" once (the explaining sentence and the second time go), then "Ep 5: no line · 3 squares" with that card's mini. Cards (was
Scores): an episode a page (`EpHead`), everyone's minis four across (74 px at 10 px gaps), lines drawn, `PersonTile` 20 and name
under each, "First line: Jordan at 32:10" `type-small` under. bingo.tsx `HowItWent` and `TheirCard` supply the parts.

**C24. The feed's bingo line, held [read] [words].** hub/sections.tsx:793 and couch-hub.ts: "Jordan got a line in Ep 5", shown to a
reader only once they've revealed Ep 5; push-events.ts `notifyBingoCall` held the same way (its "has a card" exception goes), titled
"Bingo Night: Jordan got a line", body "ZT Survivor 51 · Ep 5". No caps "BINGO" anywhere.

## Part 6: the bank and Sure Thing (W12, W13)

**C25. Whole points [words].** modules.ts `amountOf` for unit "bank" and questions.tsx `n0` everywhere: "1,047" with a thousands comma;
the exact value lives in a bet's why ("Paid 60.5 · shown as 61").

**C26. My bets: bank, slip, offers [words].** questions.tsx `BudgetHead` becomes `BankHead`: one `type-head` line "Your bank 1,047"
(`type-num` in the line) and `type-sub` "100 bonus bets · use by Thu 8:00 PM", the dot on it while unplaced; no 44 px "100", no
"Use them before ... or they're gone." Then `type-label` "Your slip": each open bet a row, `type-row` "Carter goes home", `type-small`
"50 · pays 100", Remove a small action; empty "No bets yet". Then `type-label` "On offer": "Who goes home? · pays 2×", "Who wins
immunity? · pays 2×", "Is an idol found? · pays 1×" as rows opening C27. The four grids and their sliders go. Behind: named choice E.

**C27. The stake, preset, the outcome before saving [words].** The bet sheet: C4's faces, then answer-controls.tsx `Stake`: chips
25, 50, "All 100" on Raised as one connected choice, preset to the bonus bets left (capped at the most on one bet), the chosen one
the `chosen` lift; above the button, `type-row`: "Carter · 50 · pays 100 if he goes home". `Btn` must "Place it" (the sheet's one
yellow). Toast "Bet placed · Undo". Over the bank: "50 more than you have" in muted words, the button off.

**C28. The pot, its own row [words].** "The pot" `type-row`, under it "Who goes home? · 20 points, split"; rolled over, "Pot 20
points · rolled over from Ep 5". After: "Split 2 ways · 10 each" or "Nobody right · 20 points roll to Ep 7". game-page/model.ts:536's
"Rollovers" tag goes.

**C29. Split bets and tickets [words].** A split bet: "Sharonda or Ori · 40 · pays 60 if either". A ticket is made from the slip: with
two bets on it, a small action "Put 2 on a ticket" opens "Both must hit · pays 3×" with its stake (C27's control); the ticket row reads
"Ticket: Carter goes home and no idol · 20 · pays 60". answer-controls.tsx `Ticket`'s three checkboxes go.

**C30. Bets: each bet with its result [read] [words].** league-page.tsx's stakes block: each person's row "Carter · 50" and their
`type-num` net (`+100` in Win Green, `−20` muted with "from bonus bets" `type-small` where they covered it); a ticket's legs as two
lines, each with ✓ or ✗. The rule sentence after each block (league-page.tsx ~1818) and "Bonus bets covered" go. Read: a bet's
`fromBonus`. Standings: "Bank after each episode", columns "Won" and "Bank"; the board's lead "Bank 1,047 · 380 ahead of Riley".

**C31. Sure Thing's ranking [words].** The rule is the head, once: "Rank who goes home · surest first" with the lock; C15's control;
under the faces, what each place pays before a tap, `type-small`: "1st · 13 points · 2nd · 12 …"; the count of who's still in: "0
of 13 ranked". "Your surest scores the most" and "Tap your surest first" go.

**C32. Rankings: where each put the boot [words].** `RankDots` (new, league-page.tsx): a row a person, `PersonTile` 20 and name in a
72 px column, then a 1-to-13 scale (a hairline, 13 ticks), a 10 px dot at the boot's place (yours ringed in the ink), at the right
`type-num` "+13". Over it `type-row` "Carter went home". The "Right ✓" on every ranking goes; a row opens the person's whole order
and "Points left: 0".

## Part 7: the glance views across all six, the bell and the reveal

**C33. Chips carry the whole name [words].** watch-overview.tsx `chipWord` goes; `GameChips` sets the name in `type-caption`
`text-badge` over the place, each chip sized to its name (min 72 px), the next chip peeking 24 px. W9's chip "Still in".

**C34. The watch along's row, by game [words].** `YoursRow`: W8 your answers tonight as 28 px faces, marks landing at your moment;
W13 "Carter, your 1st"; W9 "Your winner: Sharonda · you said Cristian next"; W10 C20; W11 C22; W12 "3 bets open · 170 on the line".
Never the cast strip.

**C35. The door, by game [words].** watch-along.tsx's door renders a lane 5 game's own card, not night.tsx's ladder: W8 each question
(yours, everyone's after the lock as 20 px faces, its verdict at your moment); W9 the three calls compact (C12's rows at 32 px);
W10 both calls and everyone's answers; W11 C21; W12 your open bets with pays, each settling at your moment. night.tsx `Stamp` "Early"
never shows in the door. 40 words at most.

**C36. Tonight's card [words].** night-rows.ts: `NightFaces` gains "answers", "card" and "bets": ballot your Ep 5 answers as 32 px
faces or words with marks (≤4); card Ep 5's mini; W12 up to three settled bets ("Carter +100", "No idol +50", "Ticket +20", "and 2
more"); W9 your final three, a busted one dimmed. Opened (`open: "everyone"`): each question's split, everyone's card, everyone's bets
and net. Each design's `seen` names its new story ids.

**C37. The move's words everywhere [words].** answers.ts `sheetMoveText` and glance.ts `nowOf`: "Answer 4 questions" (C3), "3 of 4
answered", "Make 2 calls", "Rank who goes home", "Place your bets"; the lock follows in the line ("locks Thu 8:00 PM"); "100 bonus
bets" goes to the composer's mark slot (modules.ts), never the title, so the Games row (games.png) never cuts. Read by moves.ts, the
strip, Home's plate and the Games sheet.

**C38. The bell and the push [words] [fixture].** Due (due-moves.ts, 24 h and 1 h before): "Called It: answer 4 questions · locks Thu
8:00 PM"; day of, "Bank Night: 100 bonus bets · use by 8:00 PM". Held: "Episode 6 results are ready · 6 games" (`heldWords`). After
your reveal, one a game: push-events.ts `notifyPoolNight` becomes `notifyGameNight` (reveal.ts:98 calls it for every game): "Called
It: 3 of 4 right · still 1st", "Long Game: Jenna, your winner, is out" (only when one busts), "Weekly Calls: 2 of 2 right", "Bingo
Night: you got a line", "Bank Night: +170 · bank 1,217", "Sure Thing: Carter, your 1st · +13". The end: "You won Called It · 31 of
48 right", "You won Long Game · winner and final three right", "You won Bank Night · bank 1,412". The world writes them for alex.

**C39. The reveal's slide for guesses [read] [words].** episode-view.ts `revealIn` gains `answers` (from the sheet's graded answers at
the mark): `GameSlide` draws your answers as rows, 56 px face, the answer `type-row`, the payoff `type-small` ("Only you · +6", "A tie
· no points"); each mark lands in turn (opacity and scale, 300 ms, 250 ms apart), then the `Ladder`. W9 a busted call fades to 45%,
the rest "still in"; W10 both calls turn; W11 squares light in episode order and the line draws; W12 each bet settles and the bank
counts up (`count-roll`). Others' answers follow on the ladder's slide, never before yours.

**C40. Fresh picks' own slide (609.1) [read] [words].** episode-view.ts's `freshPicks` branch returns a `lineup`-shaped part: the
night's two faces with their points (`GameSlide`'s starters block: 44 px face, first name, `type-num` `text-num-row` "+2"), then the
table's change as the fact line ("Still 2nd · 1 point behind Riley").

**C41. The reveal's sizes (609.4) [words].** reveal-slides.tsx: the fact line `text-[17px]` to `type-body`; the totals `text-[17px]`
and `text-[19px]` to `text-num-row` and `text-num`; the Headline's `text-[40px]` (lines 128, 368) and `WinnerSlide`'s 48/40/34 and
26/30 to named steps `text-headline` (40) and `text-headline-card` (30) added to globals.css's scale with DESIGN.md's Headline;
league-page.tsx's lock chip `text-[12px]` to `text-badge`.

## States

Before the start: the rule as three pictures in `BeforeLine`'s card (W8 "4 questions an episode", "2 points a right answer",
"Only-right pays one"; W12 "Bank 500", "100 bonus bets an episode", "A ticket pays 3×"; W11 a sample card), no places; W9's three
calls are the move on every view. Mid-season: C1 to C41. The finale: W9 "Finale: if Sharonda wins, +5 · your final three all still
in"; W12 "Last bets · your bank is your score"; the others' sheet is the move. The end, after your reveal only: C38's lines; W11 "You
won · 14 lines". Archived: read-only, no pips, no dot. A watcher (casey): "Riley leads · 6 points ahead", W9 "Sharonda and Mike
picked to win, 2 each", nobody white, no move, everyone's answers after each lock. Behind (sam): every view at Ep 3, Answers, Cards
and Bets stop at Ep 3, Ep 4 and 5 under `held-hatch`, his winner "still in" at Ep 3, the picker's stats through Ep 3, feed lines held.
Loading: rows at their height on Raised. Error: "Couldn't load · Try again"; nothing guesses.

## Not shot yet

Intent's list stands (W19, objectives, W12's made slip, a mid-episode call, doors settling, bells, reveal slides, before/finale/end/
archived, casey's and sam's frames), plus light mode and large text: each a [fixture] in `--predict` before the after frames.

## Named choices for the user

- **A (the sheet's binaries, Intent's choice 3):** every question a row opening its picker sheet (Intent, B5), or a yes/no answered
  in place in its row (PFD: a sheet for a binary is load for nothing). Built as Intent's, one prop on `SheetRows` from PFD's; W10's
  calls are pairs in place either way (B22).
- **B (a ranking from blank, B20/B38 against P6):** blank, unranked scoring nothing (Intent), or "Filled for you · move anyone",
  the likeliest order preset (PFD; it herds the couch). Built blank. It settles W9's unranked boot order too.
- **C (full names on chips, B3):** both agree; the cost is about four chips in the first view instead of six, the next peeking.
- **D (bingo ticked only on the watch along, Intent 2):** built so; My card is the preview and the history.
- **E (behind on Bank Night, Intent 4):** assumed bonus bets only until he catches up (his bank is held at Ep 3, never shown live).
- **F (several sheets at one lock):** lane 4's choice A recurs (four lane 5 games and Pool Party lock Thu 8:00 PM); its answer applies.
- Intent's choice 1 (no place before a point, C13) is built as written; PFD confirms it (P5).
