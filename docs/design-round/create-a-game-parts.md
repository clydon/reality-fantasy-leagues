# Creating a game: every part (round 24b)

The user, 2026-12-07, after round 24's mocks: "there are many other gametypes and capabilities we'd need to look at to make sure
its designed properly ... game with point balances, traitors, races, etc etc. try to get to all of them and making sure if the game
engine allows something it is exposed in the UI."

Round 24 ([create-a-game-journey.md](create-a-game-journey.md)) set the grammar: say it, pick a square (Your own last), a setup whose
question is a sentence with slots, More rules folded. This round gives **every** base and rule in the engine a place in that grammar,
proves it with a check, and draws each part. Same mock (`.impeccable/mocks/create-a-game/index.html`, frames `d-*` and `e-*`), same
walk file (`scripts/dev-test/walks/create-a-game.js`: 70 of 70 as expected, round 24's paths included), and the coverage table
[create-a-game-coverage.md](create-a-game-coverage.md), written by `scripts/dev-test/create-coverage.js`.

## How "everything the engine allows" was counted

Three sources, none typed by hand:
- **The engine's dials** (docs/ENGINE-CAPABILITIES.md, 296 rows): 241 play now. `scripts/dev-test/gallery-coverage.js` already proves
  every value they set (210 of 210) has a home in Start a game's catalog, and every number limit has a control.
- **The catalog itself** (src/lib/game/start-gallery): 56 show bases, 70 changes in 8 rows, 24 question kinds, 8 question controls;
  sports.json's 48 sports bases.
- **What the screens hold back**: gallery-bold/flags.ts, and fields the spec carries that no control writes.

So the catalog already *reaches* nearly everything; the problems are that (a) ten things the engine allows have no control at all
when making a game (below), and (b) the rest sit two to four taps deep behind rows named in the abstract ("The rules · Change them
by goal"), on a 7,557 px sheet. The coverage check now maps every base, change, question kind and question control to a part of the
design and a frame of the mock, and fails (`--check`) when the engine gains something without one.

## The ten gaps: the engine allows it, making a game doesn't offer it

| What | Proven by | The design |
|---|---|---|
| A question's thing counted, about whom, its line and its words | QUESTION_CONTROLS has no line or moment | The sentence with slots (a-ou, a-ou-what, a-own) |
| Your own moments when making a game | flags.ts OWN_MOMENTS off (plan step E8) | "Add your own moment" in Scoring, bingo's squares, sports (d-scoring, d-bingo, e-stats) |
| A season's suggested moments | SUGGESTED_MOMENTS off (E5) | Say it's Try examples, bingo's squares |
| A moment's points while making a game | The show's points has no controls (only the maker's Scoring page after start) | Each moment with − and + (d-scoring) |
| Sports: points for each stat | gallery-coverage: score.by=stats has no home | Standard / Half PPR / PPR, then each stat's points, "Another stat" (e-stats) |
| Sports: a lock by the week | closes=weekly has no home | "Lineups lock: each day's first pitch / Monday, for the week" (e-cats, e-week) |
| A pick game from a draft's base | get.by=pick, score.by=survive have no home | By design: a pool is its own square, not a change |
| The show's calls as an answer | ask.answer=calls has no home | By design: its base (The show's calls) |
| A call that opens late (opens: { last }) | QUESTION_CONTROLS has no opens (BACKLOG 326) | Not drawn yet: a question's Opens row under its More |
| Live: your own over/under with a line and unit | show-calls.tsx OwnKind is yesNo, choices, people | Over/under as an answer kind, line and unit (c-own). **Built** in B0 (the engine) and B4 (its screen: Your own number, the last square of the watch along's Over/under; the line, its unit and the card, 2026-12-07) |

## The parts, in order

A setup is built from the same parts for every game, in this order; a part a game doesn't have isn't shown. In view: the parts that
make the game what it is. Folded under **More rules**, each with its value on its row: the rest.

| # | Part | In view for | What's in it (the engine's own words) | Frame |
|---|---|---|---|---|
| 1 | **The game's own** | every game | A draft: On a team, Who scores each week (you choose who plays · your best count · everyone counts), How many of them. A pick: Pick (someone who stays · scores · for their points), Picks an episode, Picking the same one again. Questions: the list of sentences, Add a question. A card: lines an episode, points a line, squares | d-fantasy, d-pool, d-qtwists, d-bingo |
| 2 | **How you get them** (drafts) | drafts | The way, least asked first: Out of a hat · Pick your own, in private · Draft in turns · Bids (everyone has 100 or 200 to bid; a team its bids didn't fill). **Pay for them** (a points balance for buying): Prices and a cap (100 or 200; someone gone home counts), Buy and sell (money not spent; a trade costs). **Who you can have**: One from each, Who's in the pool, A slot for a pair, Keepers, Replacements | d-draftway, d-draftway-bids, d-cap |
| 3 | **Scoring** | drafts, picks | Points for: what they do · how long they last. What's worth points: each moment with − and +, "and 18 more", **Add your own moment**. Ways to score: Only some moments, A captain, Points multiply, Reverse, How they joined, Bounties on the vote | d-scoring |
| 4 | **How you win**, drawn | every game (a row with its value) | Eight tiles, each a small picture of how it ends: Most points (bars), Head to head (A vs J), Race to a target (a track to 50), Last one standing (hearts), Knockouts (a face struck through), Most weeks won, Together (vs the show), Most worth. The chosen tile's controls open under the grid; a tile that needs something else is dashed and says what (Most worth: "Needs Buy and sell: a tap turns it on") | d-win, d-win-standing, d-win-knock, d-win-h2h |
| 5 | **Bets**: the points balance | bets games in view; others under More rules | A big number (everyone starts with 100 · 500 · 1,000), A guess can take, At zero (keep playing · you're out). The bets as sentences, Add a bet. Ways to bet: A stake on each guess (up to 3/5/10; even money or the couch's odds), Double or nothing, Parlays (×2/×3/×5), Build a ticket, Split the pot, Only a lone right answer, Jackpot, Side bets | d-bank |
| 6 | **Twists** | the twist games in view; others under More rules | Secret Traitors drawn as the couch with masked faces (how many, they score when, each time, know each other, their name). More twists: Twist of the week, Guess who goes home too, Finale picks. Questions games: Who writes them (a new card each episode, a rotating host) and How answers score (match the majority, beat the bot, worth more early) | d-traitors, d-qtwists |
| 7 | **Who's playing** | under More rules (Just me and teams games in view) | The couch · In teams (drawn as the teams; how many, drawn or chosen, average or added up) · Share a team · Just me. Also: Computer players (seats), Head start for newcomers | d-who-teams |
| 8 | **Over the season** | under More rules (stage games in view) | The season strip, coloured by stage and named under it. One game · A new draft at a stage (the overall) · A redraft on a shake-up (when, who decides) · Two halves · A season of mini-games · Two games at once · A side game while a pair lasts (dashed where the show forms none, saying so) · Then another show | d-stages, d-stages-minis |
| 9 | **How long, Pace** | every game | Round 16's timeline and pace cards, unchanged | (round 16) |
| 10 | **More rules** | folded | Bets · Twists · Who's playing · Over the season as rows with their values, then The details: Waivers, The draft's time, Who can join | d-more |

**Make it…** (the discoverability layer for people who don't know the catalogue): under the in-view parts, eight drawn shortcuts
that are verbs, not settings: Head to head, A race to 50, A secret traitor, With bets, In teams, Redraft at the merge, Last one
standing, Computer players. A tap makes the change, opens its part with it chosen, and says "Made it: … · Undo". Which eight show is
the game's own (a pool's are lives, a second pick, bets, teams; a questions game's a host, beat the bot, the majority).

**The summary over START IT** always says the game as set, in the engine's sentence: "The first to 100 points wins, and the game
ends there: about week 17 at 6 a week." "2 secret Traitors score 2 each time someone else's castaway goes home." "Everyone starts with
500 points and bets on 3 guesses an episode; parlays pay ×3. At zero you're out."

**What can't be done here is said, not hidden:** a dashed square or row with why ("Two against one: coming, it needs sides of
different sizes (step C8)"; "Live calls: made during the episode: Start watching, then the game button"; "A side game while a pair
lasts: Survivor 51 doesn't form pairs"; "Against the spread: coming, it needs each game's spread").

## Sports

The same parts; a sport's own content:
- **Points for each stat** (e-stats): Standard · Half PPR · PPR, then every stat with its points (− and +, yards stepping "1 per 25"
  to "1 per 30"), "Another stat: sacks, 2-point conversions, a 40-yard TD", and "Your own moments: the couch settles what ESPN
  doesn't record".
- **Categories and roto** (e-cats): How you win: Most points · Head-to-head categories · Roto; the stat columns as chips (R, HR, RBI,
  SB, AVG, OBP …); Lineups lock: each day's first pitch · Monday, for the week.
- **A week's picks** (e-week): the games ticked, How picks score (who wins · confidence · against the spread, dashed: coming), Picks
  lock (each kickoff · the week's first), the tiebreaker.
- The 14 sports bases still "coming" in sports.json (salary cap, survivor pool, dynasty, tiers…) show as dashed squares with their
  why, as on d-coming.

## States (added to round 24's)

| State | What shows | A mis-tap costs, and its undo |
|---|---|---|
| A change turned on (a row's box) | Its controls open under it; "On: Double or nothing · Undo" | Undo, or the same box again |
| Make it… tapped | Its part opens with it chosen; "Made it: A race to 50 · Undo" | Undo: the setup as it was, back on the game |
| A tile or row that needs something | Dashed, saying what; a tap does what it says (Most worth turns Buy and sell on) or nothing (a side game on a show with no pairs) | Nothing |
| A stepper at its limit | It stops there (Buy back in at 0; lives at 5) | Nothing |
| Back from any part | The setup, every choice kept | Nothing |

## Walked (70 of 70 as expected, both rounds' paths)

New paths: race-undo (Make it a race, 100, Undo back to Most points), pool-lives (lives to 3, buyback past 0, Back keeps 3), bank-balance
(500 said once, Double or nothing on and Undo, out at zero), traitors (3 masked faces, named Moles, knowing each other off), worth-dashed,
stages (a shape the show can't do, then Two halves), sports-stats (PPR, a passing TD worth 5, 1 per 30), sports-cats (OBP, roto, a
weekly lock), teams (3 teams, chosen).

The first run's misses: **Back lost a change** (lives back to 2): the mock restored the whole setup from history. Fixed so Back
changes the screen and keeps every choice, the rule the build follows. **Rows under the sticky Start bar**: the sheet now scrolls a
row clear of the bar (scroll-padding). Two were the walk's own: a frame that opens on 2 traitors, and Playwright refusing to tap a row
marked aria-disabled.

## What the engine and screens need (beyond round 24's)

- E8 (your own moments) and E5 (suggested moments) turned on, with the design above.
- A moment's points settable at start (the maker's Scoring page's editor, reused).
- Sports: a stat-scoring change (presets, per-stat points, another stat) and a weekly/daily lock control; the catalog has neither.
- A question's Opens row (BACKLOG 326).
- Make it…: which changes each base offers first (a short list per kind, from what couches turn on most).
- Computer players' seats as a control (the catalog's change has none; the start route takes `bots`).

## Open questions (for the user)

1. **What stays in view:** How you win as a row on every setup (this design), or only on versus games, with the rest under More rules?
2. **Make it…:** eight shortcuts under every setup. Too many for Joanna? (Four, then "More ways" is the alternative.)
3. **Sports stat scoring:** presets first (Standard, Half PPR, PPR) and every stat editable under them, or presets only?
4. **Coming games:** dashed squares with why (this design), or hidden until they play?
