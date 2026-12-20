# The watch along's overview round: Intent (organize), 2026-12-19

The user's answer to the layout round (relayed ~8:35 PM, BACKLOG 572): "with sports it's very important that the field components
are always shown. There a a number of game types where we need a quick reference up (show what our picks were, our lineup,
predictions, etc) That's why I leant with the split view. With shows it's also very important to have the cast quick reference
component. I'm not sure any of the mocks are able to achieve the overview-with chat mentality".

**The job:** keep the split. On top, an overview that is always there: the reference (a show's cast, a sport's field) and yours
(your place in each game; your picks, lineup and calls). Under it, the chat with its weight: the couch and Reddit are where most of the
night is spent. The overview earns its room and never grows a row per game, from 1 game to 8, shows and sports.

## What's wrong with today's split (the structure, not the paint)

From today's frames (the layout round's story, run2, alex, 02 to 09):

1. **The top is a list that grows.** The cast rail, then a fold line a game, then Tonight's feed, in one pane whose content depends on
   how many games you're in. At 4 or more games the lines fold into "6 games · Couch Cup · Lineup League · Pool Party · Blin..." and
   every place disappears.
2. **Yours is said in words, never shown.** A lineup's line says "Your 3 starters · Ep 6"; a pool's says "You picked Aaliyah for Ep 6"
   (or "No pick for Ep 6", which the cold read took for a to-do). Seeing who your starters are takes a fold opened and a card read.
   The quick reference the user asks for is two taps and a scroll deep.
3. **The face book and yours never meet.** The rail says who's who; the games under it say where you stand. Nothing on screen ties a
   face to a game until a card is open.
4. **The seam is the only lever, and it cuts.** At 60/40 the top's last line fades under the seam wherever it falls. Every game you
   join is chat you lose, and getting it back is a drag by hand.
5. **Sports stacks everything under the field.** Plays · Stats tabs, Players, your games' lines and every play share one scrolling
   pane; your picks are words in a line ("You picked NYJ"); the chat gets about a quarter of the phone.
6. **A waiting call is a card in the same stack,** so the chat dragged up can hide the one thing that needs you.

What A, B and C got wrong, by the user's answer: they bought the chat's room by moving the cast and the field into sheets. The
reference has to stay up. The room has to come from the games instead: one row for all of them, not a row each.

## The inventory: what has to live somewhere

Last round's table still holds. The last column is where each thing lives in the pick (T, below).

| Thing | Who needs it, when | Today | In the pick |
| --- | --- | --- | --- |
| Header: close, the episode or the score, your clock, ad break, pause | everyone, always | fixed | fixed, unchanged |
| The bar (how far in, tonight's pins) | everyone, always | fixed | fixed; a door at its end (shows: "Tonight 3"; sports: Plays, Stats) |
| Together and near lines ("Riley paused", "Catch up") | a shared night | transient, under the bar | unchanged |
| **The chat** (couch, Reddit, call lines, notes, covered lines) | everyone, most of the night | under the seam, 40% | under the seam, about two thirds |
| **Your place in each game** | a player, a glance every few minutes | fold lines; hidden at 4+ | the Yours panel's first row: one chip a game |
| **Your people in a game** (starters, team, pool pick) | a player, at a result or a scene | inside a card | the Yours panel's second row, for the chosen game |
| **Tonight's calls** (yours, and one waiting on you) | when one opens; after, how you did | an outlined card on top; lines in the chat | the Calls chip and its row; lines in the chat |
| **The cast** (faces, names, who's out, who did what tonight) | shows, all night | the rail, pinned first | the cast rail, the overview's second panel |
| Tonight's scored moments | everyone after a stage; the scorer | a feed under the games | a card in the chat at its time; the whole night behind the bar's door |
| **Sports: the field** (diamond, court, rink) | sports, constantly | under the score | the overview's second panel, never hidden |
| Sports: every play, the stats | now and then | tabs in the top | behind the bar's two doors |
| Sports: your picks on this game | a player | fold lines, in words | the Yours panel, as answers with how each stands |
| A game's full card (standings, compare) | now and then | a fold opening in place | the Yours row's door: it opens in the top, the split widened |
| The foot: Score it, the box, the game button | always | fixed | fixed, unchanged |
| A landed result's plate with Undo | the scorer, 6 s | rises above the foot | unchanged |

## Three structures, one frame

All three keep the user's frame (the split, the overview on top, the chat below) and keep the header, the bar, the foot and the
landed plate as they are. They differ in one thing: how yours meets the reference.

### P · Marks on the cast (the main session's proposal)

```
┌ header, the bar
│ CC 1st · LL 1st · PP 2nd · BL 3rd · LO 1st · FT 2nd      one line: your place in each game
│ [Cristian][Eric][Kristin][Maggie][Sharon] →               the rail, every game's marks at once:
│    a ring in a game's colour = its starter, a "Pick" tag = a pool's pick, a small badge = your call's answer
├ seam
│ THE CHAT
└ the foot
```

One component carries everything: a glance at the faces says who's who and which are yours, no tap. Sports: the field with your
side and your players marked.

### L · The lens (the brief's example b)

```
│ [CC 1st] [LL 1st] [PP 2nd] [Calls]                         chips; one is chosen (lifted)
│ [LL ›][Jelly][Eric][Cristian] ┃ [Kristin][Maggie] →        the rail: the chosen game's people lead it, then the face book
```

The chips are your places and a filter. The chosen game's people move to the head of the rail behind a tile naming the game; the face
book follows, unmarked. One game's marks at a time.

### T · Yours over the cast (the brief's b and c together)

```
┌ header, the bar ──────────────────────────────── Tonight 3 ›
│ ┌ YOURS ───────────────────────────────────────────────┐
│ │ [CC 1st][LL 1st][PP 2nd][BL 3rd][LO 1st][FT 2nd] [CALLS ✓1]   one chip a game, one chosen
│ │ LINEUP LEAGUE · LEVEL WITH JORDAN                   › │   the chosen game: its name and one fact,
│ │ [▪ Jelly +5]  [▪ Eric 0]  [▪ Cristian +1.5]           │   your people as faces with names and tonight's points
│ └───────────────────────────────────────────────────────┘
│ ┌ THE CAST ─────────────────────────────────────────────┐
│ │ [Cristian][Eric][Kristin][Maggie][Sharon][Aaliyah] →  │   the face book: who's who, who did what tonight, who's out
│ └───────────────────────────────────────────────────────┘
├ seam (the chat's filter on it)
│ THE CHAT: about two thirds of what's between the bar and the foot
└ the foot (Score it, the box, the game button)
```

Two panels, two jobs. Yours: where you stand in every game, and one game's people (the chips choose which). The cast: the face book,
whole and calm. Sports swaps the cast for the field.

Also tried and folded in: the brief's c on its own, a card a game paged sideways. It shows one game's place at a time, so at 6 games
five places are a swipe away. T keeps c's strip of your people and gives its paging to the chips, which keep every place in view.

## Where each thing lives

| | P · Marks on the cast | L · The lens | T · Yours over the cast |
| --- | --- | --- | --- |
| Your place in each game | a line of chips | the chips | the Yours panel's chips |
| Your people in a game | rings, tags, badges on the faces, all games at once | the chosen game's, at the rail's head | the chosen game's, in the Yours row |
| The face book | the rail, marked | the rail, after yours | its own rail, unmarked |
| Your calls (predictions) | a badge on the face you called | the Calls chip; your answers lead the rail | the Calls chip; your answers in the row |
| A call waiting on you | the Calls chip's dot; its line in the chat | the same | the same |
| A game's card | tap its chip | the lead tile | the row's door (›) |
| The overview's height at 390 | about 154 px | about 154 px | about 207 px |
| The chat's share between the bar and the foot | about 73% | about 73% | about 65% |

## The test: each situation in each

The world: alex in ZT Survivor 51, Episode 6, 13 still in. Three games (Couch Cup, Outlast; Lineup League, 3 starters; Pool Party);
six with Blindside Lineup, Last One Standing and Fire Tokens Cup. Sports: Eagles at Jets, live.

| Situation | P · Marks on the cast | L · The lens | T · Yours over the cast |
| --- | --- | --- | --- |
| 1 game (Lineup League) | 3 rings, wherever they fall: the rail shows 6 of 13, so two may be past the edge | the 3 starters lead the rail | the 3 starters in the row with points; the face book whole |
| 3 games | about 8 marks in 3 colours; a face in two games can't wear two rings; the colours need a key | one game's people; the others a tap | the same as L; the face book untouched |
| 6 games | about 12 to 16 marks on 13 faces: nearly every face is marked, so a mark says nothing. Six games share six hues, so two games often wear the same colour | one game's 1 to 5 faces; every place in view | the same as L; every place in view |
| 8 games | worse again | the chips scroll | the chips scroll |
| An Outlast team of 5 | 5 rings | the 5 lead the rail and the face book starts off screen | 5 faces in the row; the face book whole |
| A starter scores | "+5" on a face, if it's in view | the face at the head counts up | the row's face counts up; the chip rolls |
| A show call ("Who wins Reward?") | a badge on the face you called, maybe out of view | Calls chosen: your answers lead the rail | Calls chosen: your answers in the row, ticked once decided |
| Sports picks (over 44.5, Eagles' 1st half) | no face to put a mark on | nothing to lead: the field has no head to put them at | your answers in the row, each with how it stands |
| A waiting call | the Calls chip's dot and its line in the chat | the same | the same; Calls chosen, it leads the row |
| Someone going home | the face greys, and its rings with it | the face greys in both places it shows | the face greys on the rail and, if yours, in the row |
| A busy Reddit thread | the chat holds its size | the same | the same, a little shorter |
| The 12-02 face book ("don't mark players at all") | broken: marks everywhere | half kept: marks only at the head, but it pushes the face book off | kept: the face book carries only tonight's |

## The pick: T, yours over the cast

- **It's the only one that holds at 6 and 8.** P's marks work at 1 game and stop meaning anything by 6: when nearly every face is
  marked and two games share a colour, a mark needs a key, and a key is a sentence the grandma bar doesn't allow. T shows one game's
  people at a time, and every game's place at once.
- **Both of the user's "very important" things stay whole.** The face book is never pushed off its own rail (L's cost: a team of
  four or five fills the first view before anyone else's face). The yours row is always up.
- **It answers the questions the night asks.** "Where do I stand?" is the chips, all games, no tap. "Who's in my lineup?" is the row,
  one tap to another game, and the choice is kept. "Who's that?" is the face book. "Is she mine?" is answered when it matters: the
  moment she scores, the chips that moved light up and her points count in the row.
- **The cost is about 53 px of chat** against P and L (65% against 73%). That buys a legible yours (names, points, the game's name
  and its one fact) and a calm face book. The chat still gets about two thirds, the brief's mark.
- **It holds in sports with no special case.** The field takes the cast's place; the Yours panel holds your picks on this game the
  same way it holds a lineup.

## The sports twin

```
┌ header: ×  [PHI] 7  3 [NYJ]   Q1 4:12 · Live   ◷        your side to win: a white underline under its mark
│ the bar (scores as pins) ───────────────── Plays 12 · Stats
│ ┌ YOURS ───────────────────────────────────────────────┐
│ │ [PW 1st] [CALLS –]                                      your games on this matchup, one chosen
│ │ PICK'EM · WEEK 12 · 1 AHEAD OF SAM                  › │
│ │ [NYJ to win] [Over 44.5 · 10 so far] [PHI 1st half · up 4] →
│ └───────────────────────────────────────────────────────┘
│ ┌ THE FIELD (as today: the snap's words, the field) ────┐
│ └───────────────────────────────────────────────────────┘
├ seam
│ THE CHAT (the couch and the teams' game threads)
└ the foot
```

- **The field is never hidden** (the user's first point), at any share of the split.
- **Yours on this game:** a chip for each of your games here, its place where it ranks (Pick'em 1st of 4); the chosen one's row shows
  what you have in it here, each answer with how it stands at your moment ("10 so far" on a total, "up 4" on a half, "88 yds · 1st" on a
  leader, a player's points in a lineup). That's a sportsbook's live slip, in the app's words.
- **Your side and your players:** the side you picked to win wears the white underline under its mark in the header (DESIGN.md's Your
  pick on a score strip). A player of yours named in the field's play line gets the same white underline.
- **Plays and Stats are a tap away**, as doors at the bar's end. Each opens in the top: the split widens, the field stays, and Plays ·
  Stats sit under it as today. Fold or drag up to go back.
- Organized by the matchup (the rule): every chip and answer here is about this game; the week's other games live on the game page.

## From 1 game to 8

- **No games** (a watcher): no Yours panel. The overview is the cast rail (sports: the field), and the chat gets the rest. A call made
  tonight brings the panel with only its Calls chip.
- **1 game:** one wide chip with the game's whole name, its place and fact; its row under it. Nothing to choose.
- **3 games:** three chips and Calls, sharing the row; the row shows the chosen game.
- **6 games:** six chips and Calls in one row at 390 (each at least 44 px), every place in view.
- **8 games:** the chips scroll sideways under a fade, Calls pinned at the row's end; a game that changes off screen puts a green pip
  at the fade. The chosen chip is kept in view.
- **Which game is chosen:** the one you chose last for this show, kept on this phone; else your first game in the game page's order.
  Nothing chooses for you.

## The night in T

- **A busy Reddit thread:** the chat holds its share whatever happens above it; the overview never changes height. Each Reddit
  comment keeps its upvote mark (opens it on Reddit), the sub's tag once per run; New messages when you've read back.
- **A lineup game:** the row is your starters with tonight's points ("Jelly +5", "Eric 0"); the kicker says the one fact that
  matters ("level with Jordan"). The bench is in the card, through the door.
- **A predictions game, a show call:** Calls chosen, the row shows each call you made tonight as the face or tribe you called with the
  call's word ("Reward"), a green tick once right, faded once wrong, nothing while it's covered. **Sports picks:** as above, each
  answer with how it stands.
- **A waiting call:** the Calls chip gets the needs-you dot, the call's line arrives in the chat (as today), and with Calls chosen an
  outlined Answer chip leads the row. Its line or the chip opens its card in the top. Score it stays the screen's one yellow.
- **A moment being scored and landing:** the plate with Undo rises over the foot as today. The moment lands in the chat as a card at
  its time (who, what, who scored it, what it did to your games: "LL +5"). The face it's about gets the stage's word under its name on
  the rail ("Reward"). Every chip it moved rolls its place and shows "+1.5" for 8 seconds. If it's the chosen game, the starter's points
  count up in the row. The bar gets its pin.
- **Someone going home:** once you've seen it, the rail brings their face into view, greys it, and moves it to the head of Out past the
  divider (12-02's going, on the rail). In the row, if they're yours, the face greys with "Out tonight" in red. A pool pick that went
  home ends its run: the kicker says "run ended at 5".
- **Covered results** (spoilers): nothing you haven't chosen to see draws anywhere. Places count only what you've seen; a covered
  moment is a hatched card in the chat; no word goes under a face for it; its pin on the bar is hollow.
- **Own pace:** everything is at your moment; the chips are your places as of what you've seen.
- **Story shows** (nobody leaves): the rail has no Out; calls and bingo-like games fill the Yours row the same way.

## The split: where it opens and how it's kept

- **It opens at the reference:** the top is exactly the overview's height, so no row is ever cut by the seam. At 390 by 844 that's
  about 207 px for shows and 239 px for sports, which leaves the chat about two thirds of what's between the bar and the foot (about
  450 px: eleven or so Reddit lines).
- **Three places it settles** (the drag is free; it settles at the nearest):
  - **Compact:** the Yours panel keeps its chips, its people row folds away; the cast or the field stays (the user's "always shown").
    The chat gets about three quarters.
  - **The reference** (the default): everything above.
  - **Open:** the top grows (up to 80%, as today) and scrolls under the overview, which stays pinned at its top: the chosen game's
    card, tonight's calls, Tonight's feed, the cast card (sports: Plays · Stats, the game's card, Players).
- **Kept** per person on this phone, as which of the three (and the open share), separately for shows and sports: a phone of any
  height opens at the same place. A double tap on the seam puts it back to the reference. A door (the row's ›, the bar's Tonight,
  Plays, a call's line) widens it for that one look and doesn't keep it; folding the part returns it.

## Drill-downs and returns

| From | Tap | Goes to | Return |
| --- | --- | --- | --- |
| A game chip | once | chooses that game: its people in the row | |
| The row's › | once | the game's card, in the top, the split widened | the card's fold, or drag up |
| A face (row, rail, a card) | once | that person's sheet, with Score it for them at its top while you watch | swipe down; the overview as it was |
| The rail's round button | once | the cast card (Faces · Stats), in the top | its fold |
| The bar's Tonight | once | Tonight's feed, in the top (empty: the stages as doors to Score it) | its fold |
| A moment's card in the chat | once | Score it's edit for it (as a feed row's tap today); covered: Tonight with it open | the sheet's close |
| A call's line, or its Answer chip | once | the call's card, in the top | it folds once answered |
| Sports: Plays, Stats | once | Plays · Stats under the field | its fold |

## The 12-02 decision, weighed

On 2026-12-02 the user took the yours mark off the cast card's faces ("don't mark players at all"): the card is a face book "for
people who are bad at names". The new answer asks for a quick reference to "what our picks were, our lineup, predictions". The newer
words win where they conflict, and here they barely need to: T puts yours in its own row, a game at a time, and leaves the face book
as 12-02 has it (faces with names, each group's colour, tonight's revealed word under a face, who's out dimmed in their group). The
only marks on the face book are what's true tonight. Yours never scatters across it.

## Left out, and why

- **A newest-moment line in the overview** (A's row 2): the moment already lands in four places (a card in the chat, the word under
  the face, the chips that moved, the bar's pin) and the whole night is one tap at the bar's end. A fixed line would cost 44 px of chat.
- **Game colours as a code** on faces or anywhere: six hues for any number of games, and a colour no one chose means nothing without a
  key. The chips are named by their letters; the row names the game in words.
- **An "All" chip:** all games at once is P, and P fails at 6.
- **Moving or choosing on its own:** a change lights the chip it's on; it never switches the chosen game or moves the split.

## Open questions (structure)

1. Compact: when the chat is dragged up, should the yours row fold (keeping the face book) or the face book (keeping the yours row)?
   The pick folds the yours row; the chips still say where you stand.
2. Is a yours row, apart from the faces, the quick reference the user meant, or do they want marks on the face book itself (P), with
   the clutter at 6 games accepted?
