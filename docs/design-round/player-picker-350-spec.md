# One player picker everywhere: the page spec (BACKLOG 350)

Step 1 of docs/DESIGN-PROCESS.md (Intent: structure; `organize`, since the question is where one shared part lives), 2026-12-04.
The user, on round 20's story: "We need to make sure we use our player picker with face plates and stats. Make sure wherever players
are listed we use that." Round 20 did it in Make a game; this round is the rest of the app.

## The structure: one list of players, three uses

The app has one way to show sports players: **the player row** (the picker's: a face plate, the name, the team mark and position,
the number that leads with its bar and "N in G", a tap on the name opens the player's sheet, Back returns with the list as it was).
It appears in three uses, and each surface is one of them:

| Use | What a row ends with | The surfaces |
| --- | --- | --- |
| **Pick** (choose one or a few) | A ring (SportPick: Pick · Stats) | A pool's pick, a question naming players, Make a game (done) |
| **Draft** (choose in turn, queue ahead) | A star, and the list's own search and positions | The draft room |
| **Browse** (look, then open) | A chevron | The sports Cast/Players tab, Players by team, "Everyone in this game" |

**Which number leads** is never a surface's choice; it's lead.ts's, from the game's spec (docs/PLAN-player-stats.md 1.3): a pool or
question settled by a stat leads with that stat a game; a draft or lineup in a game scored by stats leads with **points a game in
this game's scoring**; a question nothing informs leads with the sport's headline number (football: touchdowns a game). Browse lists
lead with the sport's headline number unless the game scores its own way, then its points a game.

## Verdicts, surface by surface (worst first)

| Surface | People bring | Today | Verdict |
| --- | --- | --- | --- |
| **The draft room** (draft.tsx DraftList, sports) | Who's best still free at my position; queue my next few | Face, name, position · team and a text line of three stats; star; search; positions; rank order | **Restructure**: the player row (draft use). Keeps search, positions, the star and 40-a-time; the order stays the draft's ranking; the number is points a game in this game's scoring, the bar against the best free. A tap on the name opens the player's sheet (as today), with Draft and Queue at its foot |
| **A sport question naming players, not settled by a stat** (answer-controls Faces) | Who's likely | A 4-up grid of faces, no numbers | **Restructure**: SportPick with the sport's headline number. (A question settled by a stat already has it) |
| **Your moves' pool on a sports season** (dock PoolPanel → ShowPick) | Who to pick this week | Show-style plates by game points by episode | **Restructure**: SportPick, the pool's counted stat leading |
| **The sports Cast/Players tab** (cast.tsx SportCast) and **Players by team** (roster.tsx) | Who's doing well; open someone | Face, name, position and a text line | **Restructure**: the player row (browse use) with the sport's headline number; Players by team keeps its team groups, a row per player |
| **"Everyone in this game"** (game-week.tsx GameTable) | Who's scoring in our game and who holds them | Face, name, position, holders, weekly game points (the survey missed its faces) | **Keep**: it has faces, and this game's weekly points are its number |
| **Lineup · Stats** (lineup-stats.tsx, sports) | How my players are doing in the sport | The team by this game's points by episode, sport off | **Restructure**: the sport's stats table (StatsTableView, sport on) for your roster, a This game's points chip first |
| **Your moves' lineup tiles** (dock LineupPanel) | Who starts | Face tiles with this game's points | **Keep**: setting starters is slot work, not a list; faces are there; points in this game are the number a lineup is about. The tile opens the player's sheet, where the sport's numbers are |
| **Waivers and free agency** (waivers.tsx) | Who to bring in | Face, name, this game's points with weekly bars, Ranked by any stat | **Keep**: it already has faces and leads with this game's points and weeks, the numbers a claim is about; Ranked by gives the rest |
| **Results views** (Your team, the lineup sheet's weeks, drafted slots, the board) | What happened | Faces with this game's points | **Keep**: results, not lists to choose from |

## Paths and returns

- A row's name → the player's sheet (PlayerSheet or the draft's AthleteSheet) → Back: the list where it was, the search, position
  and scroll kept. In a pick, the sheet's foot picks; in the draft, Draft (on the clock) and Queue.
- Pick · Stats (pick use): Stats opens the table on the same players; the Pick half names what's picked.

## Left out, and why

- No new sort controls on the draft list: its ranking is the draft's own, and the number shows why someone's high.
- Waivers aren't rebuilt: they already meet the bar with the game's own numbers.
- Shows' (non-sport) lists: ShowPick is their picker already; this round is sports.
