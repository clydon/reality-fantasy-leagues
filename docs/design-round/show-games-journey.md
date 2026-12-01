# Show games: where you stand, how it scores, and who's watching (a human walkthrough design session)

> **Status (2026-12-01): Round 1, settled. Build from [show-games-build.md](show-games-build.md).** Its directions A, B and C are superseded: the chosen
> game page is a fantasy league page ([game-page-league.md](game-page-league.md)), and A's cards and C's density live on as the
> Games tab's cards and Tonight's board. Its walk, findings and data
> rows stand; which of its shared parts stand (you beside them, one name, the season grid) and which the chosen page's Rules sheet
> replaced (the scoring ticket, the waiver strip, the two doors, the episode-points screen) is listed in show-games-build.md. Its three open questions are answered: the direction (the league page), watchers (everything players see, nothing
> past their mark, join from where they are) and the nudge (yes).

**The ask (the user, 2026-12-01):** a human walkthrough design review and redesign of the show games, on Survivor (production's real
league progress), The Challenge and The Traitors. "I don't know how some games are scored (point values for moments), waiver
schedule, the rulebook. Then each game's glance and entry into game page. Most of the dopamine that comes from sports fantasy
leagues comes from the ability to easily see where other people are at and how you compare with them. Audit then mock up a handful
of possible redesigns. Original design then a design that takes inspiration of other fantasy apps (realizing the hundreds of games
our app can create from picks, to 'currency', to 'lives', etc etc). Additionally the screens should work well for people 'just
watching' aka don't play games, don't play games but other in their couch play games, etc."

Method: [HUMAN-WALKTHROUGH-DESIGN.md](../HUMAN-WALKTHROUGH-DESIGN.md). The walk is round 17 of [WALKTHROUGH.md](../WALKTHROUGH.md).

## The worlds walked

| World | What | How |
|---|---|---|
| **Survivor 51, production** | The couch's three real games after Episode 10 (Episode 11 airs tomorrow): a survival pool ("Avoid Elimination Streak": pick one who stays, streaks), a draft scored by how far your castaways go ("Last Survivor Standing": snake draft of 3, plus final-three and winner picks), and a lineup scored by moments ("Weekly Start/Bench": blind draft of 5, start 3, its own points, waiver windows, side bets). Three players: Conor (through Ep 10), two friends (through Ep 9, one has missed six pool picks in a row). | A production backup (2026-11-30), restored into a scratch database (`restore_walk`), its own dev server; each person's seat lent to a throwaway account for the walk (`scripts/dev-test/walk-app.js --lend`), put back after. Two watchers made in the copy (`walk-watchers.js`). |
| **The Challenge 41** | Replayed from a recorded season through Episode 9 of 21: an 8-player Weekly Lineup, an 8-player Outlast draft with waivers and a late joiner, a 4-player Survival Pool. | `playtest.js run --keep --through=9` on the playtest database, the friend-group stand-ins (tinkerer, forgetter, drive-by, reader, contrarian...). |
| **The Traitors (US) 4** | The same three kinds through Episode 6 of 12 (its Weekly Lineup spans 1 to 6, so it has just ended). | The same. |

Each world's reads are saved for the mocks: `.ui-atlas/show-games/data/<world>/` (gitignored; real people's data).

## The people, the moment and the goal

- **Conor tinkers.** Tuesday night, Episode 11 tomorrow. "How am I doing in each game? What's an immunity win worth? When can I swap
  Carter, who went home?"
- **A friend who forgets** (Joanna's habits). Watched Episode 10 but never told the app; hasn't made a pool pick since Episode 4.
  Opens the app the day before the next episode.
- **A friend who drives by** (Andrew's habits). One look: am I winning?
- **On the couch, playing nothing.** Watches every episode with the couch, plays none of its games. Wants to see who's winning, maybe
  join next week.
- **Following the show, no couch.** Found the show; nobody to play with yet.

## The walk, today (the expectation written before each step)

Shots are full length at 390 (`walk-app.js --out`), kept outside the repo.

| Who | You do | You'd expect | What happened | Verdict |
|---|---|---|---|---|
| Conor | Open the app | Each of my games with my place and who leads | Up next (Ep 11, all set), the TV row, Your shows (a viewing-progress strip per show), the couch's feed. No standings; "Power rankings: you lead the couch" is a row in More on the couch | Surprise |
| Conor | Tap Survivor (Tonight) | What's due, where I stand | Ep 10's recap, then **Your games**: "SURVIVAL POOL · From Ep 2 · 3 left · riley's pick went home · Stayed · 1st"; "WEEKLY LINEUP · Your +13 was the couch's best · +13 pts · 3rd"; "OUTLAST · riley and jordan had... · Lost 2 · 1st" | Partly: a place, no gap, no leader |
| Conor | Tap Games | Each game with my place, the others' and the gap | Three rows: "SURVIVAL POOL · Set: Devin · 1st of 3", "WEEKLY LINEUP · Optional swaps open · 3rd of 3", "OUTLAST · 1 of 3 still in · 1st of 3" | Surprise: only my place |
| Conor | Tap Weekly Lineup | Everyone's points and the gap, my lineup | Titled **WEEKLY START/BENCH** (another name), "3rd of 3 · 88 pts · 4.5 behind riley", "Optional swaps open · until Tue 8:00 PM · swap up to 5", Side bets, **The season** grid (each episode's points per person, Eps 5 to 11 in view), Your team, How it plays | Good bones; the gap and the grid are there |
| Conor | Look for what an immunity win is worth | A points table, or one tap to it | How it plays: "Points come from what happens: Idols & Advantages, Challenges, Tribal Council, Journeys & Exile, Endgame, Leaving the game, Tribal Council, Journeys and Other moments" (two repeat). All 8 rules: the same words. No values anywhere a player can reach | **Broken** |
| Conor | Look for when he can swap | Next window, swaps left | This window's deadline on the page; the schedule is three taps down: the swaps line, Waivers ("EP 10 · Any swaps? 5 free this week"), How waivers work here ("Once every 3 episodes"; a When moves happen grid) | Buried |
| Conor | Tap a friend | Their team beside mine | Their sheet: their weeks as bars, Ep 10's starters with each one's points and why ("Cristian +8.5, Won the Immunity challenge"). Rich, but never beside his | Half |
| Conor | Open the pool | Everyone's streak, who's alive, my pick | "1st of 3 · best streak 9 · in front", **Change your lineup** (a pick game), the season grid of picks (faces, ticks and crosses), streaks 9, 3, 1 | Good grid; wrong word |
| Conor | Open the draft | Each person's castaways, who's in, places | "1st of 3 · 39 pts · in front", 2 finale picks to make (locks Dec 16), the grid (how many of each team still in), Your team, How it plays (1 point plus 1 for every boot they outlast) | Good; others' teams a tap away |
| Conor | Look for how Survivor works | On the show, a tap away | Not on Tonight. At the very bottom of the Games tab, under Start a longer game: How Survivor works (a good page: each episode in order, the season, who's playing) | Buried |
| Friend, behind | Open the app | What's due; nothing of Ep 10 | "Results are in · Reveal the results · then 2 moves"; Games: "Before you start watching · 2 to set", "Pick a survivor for Episode 10", "Set your Episode 10 lineup" | Good |
| Friend, behind | Open the pool | My pick, how many I've missed | Pick a survivor for Episode 10 (one tap); her row of six crosses and DUE; streak 1; "Missed: you made no pick that counted" | Good for her; nobody else is prompted to nudge her |
| On the couch, plays nothing | Open the show | Who's winning | Tonight: **The couch's games**: "SURVIVAL POOL · Conor leads", "WEEKLY LINEUP · JORDAN leads", "OUTLAST · Conor leads", each with a line ("Conor had the night") | Good |
| On the couch, plays nothing | Tap Games, then a game | Standings, a way to join | "Longer games to join": three rows, "3 in · from Ep 11", **Join** / **Ask**. The rows don't open: no way to look at a game without joining it. A **Play it · Survivor 51 with your couch · Start a game** card, though the couch plays three | **Dead end** |
| No couch | Tap Games | An example of a game; start or join | "Survivor 51 with your couch · Start a game" (there's no couch), then On your own: the public pool, Join | Odd words |
| Tinkerer, Challenge | A game linked while another couch is picked | The game | **"This game isn't one of yours here"**: a game you're in, on another of your couches, refused | **Broken** |
| Tinkerer, Challenge | The 8-player lineup's season grid | In order of the standings | Rows in seat order: 6th place drawn 4th; "15 behind" the leader in one game, "2 behind" the one above in another | Surprise |
| Tinkerer, Traitors | Games, after a game's last episode | Who won, the final table | "1 Finished game · No firsts yet" | Surprise |

## What the walk found (worst first)

1. **No point values anywhere a player can reach** (the game page, its rules sheet): a moments game lists categories only, two of them
   twice. The values exist (the game's own table: individual immunity 6, voted out −3...), and a person's sheet shows sums ("+8.5").
2. **The glance says only your place.** "3rd of 3": no gap, no leader, nobody else's face. The comparison, the fun of it, starts two
   taps in.
3. **A couch member who plays nothing can't look at the couch's games** from the Games tab: Join or Ask, rows that don't open.
   Tonight already tells them who leads, so the Games tab is a step back.
4. **A game on another of your couches is refused** by its own link ("isn't one of yours here"): a reminder that links to it lands
   there.
5. **One game, two names.** Its name (Weekly Start/Bench) on its page and the commissioner's row; its kind (Weekly Lineup) on Tonight,
   the Games tab, Waivers and sheet headers.
6. **The waiver schedule is three taps down**, and the window is labelled "EP 10" when it's for Episode 11.
7. **The rulebook (How Survivor works) sits at the bottom of the Games tab** and nowhere on a game or on Tonight.
8. **The season grid isn't in standings order** (8 players: 6th drawn 4th); only seven episodes fit; in a place game the cells (how many
   still in) don't add to the total (boot-order points).
9. **A friend is never shown beside you**: their sheet, alone.
10. **"Change your lineup" in a pick game**; **"3 left"** reads as three players (it's episodes, by your own mark: 3 for Conor, 4 for
    a friend a week behind); "1 Finished game · No firsts yet" says nothing of who won.
11. **Nobody's prompted when a friend keeps missing** (six pool picks): the couch's game quietly loses a player.

Noticed and left alone: the hub's On the couch feed names the lent seat's throwaway account (a walk artefact); the replay's clock
airs episodes at odd hours (Mon 12:19 PM).

## Perception-First Design (Mode 2, short): R1 to R5

**The problem.** A person opens a show and wants to know, in a glance, where they stand in each game against the people they play
with, and what it would take to move up; inside one game, why the numbers are what they are. Today the glance gives a rank word
("3rd of 3"), the page puts a big title and a "YOU" block before anyone else, and the reasons (point values, the waiver schedule, the
show's rules) are missing or several taps down. A watcher on the couch can't look at all.

- **Foundation (perception).** Constraint: position along one common scale is read before any number, and a single odd feature (a
  colour, a ring) pops out of a crowd without search. Violation: standing is text ("3rd of 3") that has to be read, and "you" is a
  row like the others. **R1: standing is drawn, every player on one scale in the game's own unit (points, streak, lives, still in,
  bank, record), you marked by one feature only you carry; legible in under a second at 390.**
  *Citations:* Cleveland & McGill (1984) for position on a common scale as the most accurate graphical judgement; Treisman & Gelade
  (1980) for a single-feature pop-out.
- **L1 (attention).** Constraint: the eye takes the first view top down from its strongest element, and stops early. Violation: the
  page leads with the game's title, a "YOU" block and the move, the standing below them. **R2: the first view's order is the standing
  (who's ahead, where you are), its one line (the gap), then the one thing due; nothing competes above them, and they never move
  between visits (the standing holds its height empty or full).**
  *Citations:* Nielsen (2006) for the F-shaped scan that rewards what's first; Itti & Koch (2001) for salience deciding the first fixation.
- **L2 (load).** Constraint: about four things held at once. Violation: a seat-ordered grid of 8 rows by 7 columns, cells in a unit
  other than the total. **R3: a glance shows at most four marks besides you (the leader, the one above, the one below), always in
  standings order; one number with its unit word; the grid, the points table and the schedule are one tap down, dense where they
  live.**
  *Citations:* Cowan (2001) for four chunks; Sweller (1988) for extraneous load from search.
- **L3 (meaning).** Constraint: a number without its reason is distrusted, and a thing with two names is two things. Violation: point
  values nowhere, a game with two names, "3 left" that reads as players. **R4: every number is one tap from its reason (a total to
  its episodes, an episode to its moments, a moment to its value), in the game's own words; one name per game everywhere; every unit
  named (pts, streak, lives, still in, episodes left).**
  *Citations:* Reber, Schwarz & Winkielman (2004) for fluency feeding trust; Norman (1988) for mappings that match the model.
- **L4 (motivation).** Constraint: people compare up to the nearest person ahead and speed up as a goal gets close; pressure turns
  play into chores. Violation: no gap at the glance, no movement, a watcher dead-ended, a friend's missed picks unseen. **R5: each
  standing names the nearest goal ("4.5 to catch Andrew", "2 ahead of Joanna", "alive, 2 of 4") and shows who moved since the last
  episode as its one moment of motion; a watcher sees the same standing (no "you") with one light door (look, call the next episode,
  join from the next one); no countdown alarms, nothing that nags.**
  *Citations:* Festinger (1954) for upward comparison to the nearest other; Kivetz, Urminsky & Zheng (2006) for the goal gradient.

**What satisfies all five.** One standing part, drawn per game from its ranking (rank.by and score.by: total, streak, standing with
lives, place, worth, matchups, weeks, co-op, a race or a cut), the same at every distance: a compact strip on the glance (you and the
three that matter, sorted, the gap as its line), the full field on the page's first view, two people side by side one tap down. Every
number on it opens its reason. Watchers get it without the "you".

**Today against R1 to R5.** The Games tab's rows fail R1 and R5 (text, no gap). The game page fails R2 (YOU before the field) and
R3 (seat order); every page fails R4 for a moments game (no values). Nothing today meets R5 for a watcher.

## Familiar apps first

A research pass (2026-12-01) over fantasy, pools, contests and reality fantasy. What they do with the same jobs:

- **The glance is the game in its own terms, one row each:** DraftKings' contest rows (rank, points, minutes still to play), ESPN
  Tournament Challenge (points, percentile, rank; "max" points still possible), survivor pools (alive or out, picks hidden until the
  lock, then everyone's), a freshness stamp (Sleeper's Ticker widget).
- **Inside, the comparison leads:** ESPN's matchup pins both scores while you scroll; Yahoo's Matchup tab puts rosters side by side;
  Sleeper Chopped opens on the chopping block, lowest first, zoned Chop, Danger, Safe; Duolingo's league draws promotion and demotion
  lines on the list.
- **Lines beat ranks:** a cut line, a playoff line, a zone. You read above or below, not a number.
- **The reason sits by the number:** Sleeper shows each play with its points; DraftKings a scoring column beside each player; Kalshi a
  rules summary on the market (what's measured, when, who settles it) with the full rules below; Purple Rock's Survivor league prints
  "immunity 3, idol 3, reward 1" above its table.
- **Waivers are an event:** Sleeper's countdown, then the results posted in chat; Yahoo puts waiver order in the standings.
- **Spectators:** ESPN lets non-members see standings and box scores; the BBC's Traitors game gives anyone a quick stake (who's
  murdered, who's banished) before each episode; eliminated players stay visible (Chopped's Graveyard).
- **Dopamine without pressure:** rank-change moments, weekly awards in chat, a full-screen results moment; never a paid undo,
  manufactured urgency or rewards for opening the app.
- **Reality fantasy today is a spreadsheet:** results a day or two later as a table, no gaps, no lines, nothing tappable. Room to lead.

## The design

### One part at every distance: the standing

Every game gets one **standing**, drawn from its ranking, never its type's name (the engine's `rank.by` and `score.by`):

| The game ranks by | Drawn as | Its line (the nearest goal) |
|---|---|---|
| total points (`total`) | everyone on one rail by their total, zoomed when the race is tight (the rail starts below the last, broken at its left end) | "3rd · 4.5 pts to catch riley" / "1st · 2 pts ahead of riley" |
| a streak (`streak`) | the rail by best streak; the page's rows carry each pick's face, ticks and crosses | "1st · best streak 9, riley 3" |
| how far yours go (`place`) | the rail by points; the page's rows carry each team's castaways, lit while in | "1st · 2 pts ahead · Devin is your last one in" |
| lives (`standing`, `survive` with lives) | hearts a person, out greyed with the episode | "You and riley still in · you're 1 life up" |
| a bank (`worth`, bets) | balances, the last episode's change under each | "2nd · 25 to catch riley" |
| head to head (`matchups`) | this episode's pair side by side, the record, the playoff line | "Up 2.5 with tribal to come · playoffs: top 2 after Ep 11" |
| co-op (`coop`) | the couch's shared hearts, who called it | "3 of 5 left · Ep 10: you called it" |
| a cut or a race (`cut`, `race`) | the list with the line drawn across it (Chopped's chopping block, Duolingo's zones) | "Below the line by 4.5 · 2 episodes to climb" |

You carry the one feature nobody else does (the chyron ring); a person keeps one colour in every game. Who moved since the last
episode (the table's `was`, already sent) gets the one moment of motion: their face slides to its new place, an arrow beside the
number. A watcher sees the same part with nobody ringed.

### Three directions (the mock: `.impeccable/mocks/show-games`, frames A, B, C)

- **A · The Race (ours).** The Games tab's card is the game's name, a one-word kind, the rail with every face, the line, and what's
  due. Inside, the field leads as a ladder (rank, face, name, this episode's points, the total, a bar with the last episode lit; the gap
  between rungs), the line under it, then the one move, then the season grid in standings order, how it scores, waivers and rules.
- **B · The League (fantasy apps).** Sleeper's and ESPN's shapes: a card with a rank medal ("3rd of 3"), the total and how far back,
  the top three as a mini table with movement, a status footer ("Lineup set · Ep 11 · Wed 8 PM"). Inside: you against the leader side
  by side (ESPN's matchup), tabs (Standings, Scoring, Waivers, Rules), a standings table with the last episode, the total and points
  back, and the episode's high score (Sleeper's weekly awards). A watcher gets the closest race instead.
- **C · The Ticker (numbers first).** A row of chips (each game's place), then a tile a game: your place large, the total, how far to
  the next place, the last episode, and a line of your place after each episode. For the tinkerer; the least for the casual player.

**Recommended: A**, with two of B's pieces: the movement arrows and the episode's high score. A is the only one that passes R1 at the
glance (a drawn standing, not a table to read), it fits every kind of game the engine makes on the same rail, and it's ours. B is the
safe, familiar choice; C is a power view.

### The shared parts (the same in every direction)

- **How it scores.** On the page, a ticket of what's scoring lately (the last three episodes' moments, the season as the tie-break:
  the walk caught "+3 tribe immunity" read as the immunity answer after the merge, when an individual win is +6), then "All 25
  moments and their points": the game's own table, grouped (challenges, tribal council, idols and advantages, the end of the game,
  leaving). Every total opens its reason: an episode's points open each starter's moments with their values, adding up exactly
  (`castWeeks.moments`, already sent).
- **Waivers.** On the page: this window (until Tue 8 PM, 5 swaps), the season's windows as a strip of episodes (after every third),
  and what happens when you lose someone. "This is the season's last one" when it is.
- **You beside them.** Tap anyone in the field: both totals, each episode's points side by side, episodes won between you, both teams.
- **Rules.** Two doors at the foot of every game: how this game plays (its rules) and how the show works (the rulebook), so neither
  hides at the bottom of the Games tab.

### Watchers

- **On the couch, playing nothing:** the Games tab lists **The couch's games** with the same card (nobody ringed, "jordan leads
  by 9 pts", a Look chip); a card opens the game as the players see it, with "Join from Ep 12" where the move would be. The light stake
  (Call it for Ep 11) sits under the cards. The data is already there (`/games?others=1` sends each couch game's table).
- **No couch:** the same card on the public pool, and Start a game; no "with your couch" words.

### One name

A game is its name everywhere (Weekly Start/Bench); its kind is the small word under it (lineup · points), never a second title.

### Structural lens (every drill level)

| Level | Verdict | Why |
|---|---|---|
| Games tab row | **Restructure** | A drawn standing and the line replace "3rd of 3" |
| Tonight's game rows | **Repaint** | The same card, excerpted (the episode's story line stays) |
| Game page, first view | **Restructure** | The field leads; YOU stops being a block of its own |
| The season grid | **Repaint** | Standings order, the latest episodes in view, the total pinned |
| How it scores | **New display** | The ticket and the full table, from the game's own points |
| An episode's points | **New screen** | Every moment with its value, adding up |
| A friend | **Restructure** | Beside you, not alone |
| Waivers | **New display** | The schedule on the page; the sheet for the rest |
| Rules | **Repaint** | Two doors at every game's foot |
| Watcher's Games tab | **Restructure** | Look before Join |

## States

| State | What shows | A mis-tap costs, and its undo |
|---|---|---|
| Your games, after an episode | Each card: the rail, the line, what's due | Nothing: a card opens its page; Back returns |
| A tight race (spread under a third of the lead) | The rail zoomed, broken at its left end | Nothing |
| A tie | Faces side by side, the line says "tied 1st" | Nothing |
| Many players (8, 16) | Every face apart on the rail (at least 13% between), yours ringed; past 8, the leader, the one above, you, the one below, the rest as dots | Nothing |
| Behind (results not seen) | The rail holds at your mark; the line says "Ep 10's results are in · see them first" | Nothing: revealing is its own tap |
| Before the first episode | Everyone on 0, "Ep 2 starts it" | Nothing |
| Game over | The final rail, the winner first: "riley won · you 2nd by 4.5" | Nothing |
| Watching | The couch's cards, nobody ringed, Look and Join | Join asks first (it seats you) |
| A sheet open (scoring, a friend, waivers, an episode) | The sheet over the page | Back or ✕ closes it; the page as it was |
| Link to a game on another of your couches | The game, on its couch (the couch switches, said once) | Nothing |

## Paths a person takes

- **Main (Conor, the night before Ep 11):** Games → the first card reads "3rd · 4.5 pts to catch riley", his face ringed between
  two others → tap → the field, his rung lit, "+13 in Ep 10" → the ticket: "+6 Won individual immunity" → Back → the game as it was.
- **A mis-tap (Joanna):** taps the pool's card meaning the lineup's → the pool's page (nothing changed) → Back → the Games tab → the
  right card.
- **Change of mind:** opens riley beside him, then decides to look at waivers instead → Back closes the friend → scrolls to Waivers
  on the same page.
- **Too late:** the swap window closed at 8 PM while he read → the strip says "Closed Tue 8:00 PM · no more this season"; Change stays
  for the lineup until airtime.
- **No connection:** the cards keep their last standing, stamped "after Ep 10"; a tap that needs the server says so in place.
- **Back at each step:** card → page → sheet; Back closes the sheet, then the page, then leaves the tab where it was.
- **A watcher:** The couch's games → jordan leads → Look → the field, "Join from Ep 12" → Back.

## Copy

- Card line: "3rd · 4.5 pts to catch riley" · "1st · 2 pts ahead of riley" · "1st · best streak 9, riley 3" · watching:
  "jordan leads by 9 pts". One point: "1 pt".
- Due: "Lineup set" · "Pick set" · "2 finale picks" · "Lineup due · Wed 8 PM".
- Ticket: "Your three starters score what they do. What's scoring lately:" then "All 25 moments and their points".
- Waivers: "Swap window open · until Tue 8:00 PM" · "After Ep 10, for Ep 11 · 5 swaps · lost someone? replace them once you're down
  to 2" · "A window after every 3rd episode. This is the season's last one."
- A friend: "You and riley · 4.5 pts between you · you've won 4 of 9 episodes".
- Watching: "The couch's games · you're watching" · "Join from Ep 12 · Anyone on the couch can".
- Screen reader, a card: "Weekly Start/Bench. You're 3rd of 3 with 88 points, 4.5 behind riley. Your lineup for Episode 11 is set.
  Opens the game."

## Interaction

A card is one button (its line row at least 48 px; the whole card taps). The rail's faces aren't separate targets on the card (they are
on the page). Every rung, row and total on the page is a button. Sheets open over the page and close with Back or ✕; the page never
re-renders under them. Motion: after results, each face slides from its old place to its new one (transform only, 900 ms, eased out),
once; reduced motion shows the end. Cards and the field hold their height empty or full.

## Data (from the walk's reads)

| What | Where | Cost |
|---|---|---|
| Place, total, each episode's points, the place before the last episode | the games read's `table`, `plays.rows`, `was` | Free |
| A watcher's couch games, with tables | `/games?others=1` | Free |
| Each castaway's moments an episode, with points | `castWeeks.moments` | Free |
| The game's own points table | the game's spec (`score.points`); the games read doesn't send it yet | Small add |
| The waiver window, swaps, every N episodes | the waivers read | Free; the list of the season's windows is a Small add |
| Rules and the rulebook | `rules`, How it works | Free |
| A game linked from another couch | the game page refuses it today | Build (open it on its couch) |
| One name a game | `name` (not `gameName`) on every surface | Small add |

## The mock walk

The paths above as `scripts/dev-test/walks/show-games.js` on the mock (`walk-mock.js`): 23 steps. The first walk found one surprise:
the scoring ticket ranked moments by the whole season, so after the merge it led with "+3 Tribe won immunity", and someone asking what
an immunity win is worth would read +3 (an individual win is +6). Fixed (the last three episodes lead); the confirming walk: 23 of 23 as
expected.

## Open questions (answered 2026-12-01: see the status at the top)

1. Which direction: A (the race), B (the league), C (the ticker), or A with B's arrows and high score (recommended)?
2. Watchers on the couch: may they see every couch game's standings and each player's team (as players do), or the standings only?
3. A friend who keeps missing (six pool picks): a one-tap nudge from their row, or leave it to the app's own reminders?
