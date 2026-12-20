// The game-type plan's catalog (docs/PLAN-game-types.md): every module a game is drawn from, what it shows at each of the four
// sizes, both benchmarks, which modifiers turn it on, and its status on every view in every lifecycle state. The data the lanes
// update as they build; `node scripts/game-types-grid.js` checks it against the gameplay matrix (every family, main, rank, twist and
// dial value has a home) and writes the catalog page and the scannable grid.
//
// A module's `s` is one string a view, its six states in this order: before (not started, joining), draft, mid (mid-season),
// final (the finale week), end (the win or end card), archived (the look-in). Each letter:
//   B built   in its own design on the redesign branch (Prime Time)
//   P partly  built, but generic (the one-size glance, "N playing") or missing part of what this module asks there
//   D designed a recorded decision says how (decisions.md, BACKLOG, a round doc), not built
//   M missing  neither
//   - n/a      this view doesn't carry this module in this state, by design
// Statuses as of 2026-12-19 (commit 8c5dd892), from the planning session's inventory of the code, then lane 1's after frames
// (2026-12-20, part 7: game-types/after/<state>-<who>/); a lane changes a letter only with a frame that shows it (the `frames` list),
// never from the code alone.

const STATES = [
  { id: 'before', name: 'Before the start', say: 'Not started: joining, the rule, who is in. The draft not yet open.' },
  { id: 'draft', name: 'The draft', say: 'Before it opens, on the clock, done.' },
  { id: 'mid', name: 'Mid-season', say: 'A move due, set, live tonight, results held, behind on your own pace.' },
  { id: 'final', name: 'The final', say: 'The finale week: what must happen for you to win.' },
  { id: 'end', name: 'Won / ended', say: 'The win or end card: who won, where you finished, the season in one look.' },
  { id: 'archived', name: 'Archived', say: 'A look-in at a finished game, months later.' },
];

// Each view, and the size it draws a module at (G glance, C card, E expander, F full).
const VIEWS = [
  { id: 'page', name: 'Game page', size: 'F', say: "The game's tabs; its plate is the lead module's glance line." },
  { id: 'tonight', name: "Tonight's card", size: 'C/E', say: 'Closed: yours (faces, the change) over the lead line. Open: everyone, by the lead.' },
  { id: 'wa', name: 'Watch along: chip + row', size: 'G/C', say: "The chip is the lead's chip form (a word of the game over its place or its one number); the row is one fact and your people tonight." },
  { id: 'door', name: 'Watch along: its door', size: 'E', say: "The expander the row's door opens in the top: the game's card for one look." },
  { id: 'games', name: 'Games sheet row', size: 'C', say: "Home's Games sheet (and the show's Games tab card): the name, the lead's glance, the move." },
  { id: 'home', name: 'Home plate + strip', size: 'G/C', say: "The hero's plate (the move first, else the lead's glance) and the strip's due line." },
  { id: 'bell', name: 'Bell + push', size: 'G', say: 'One sentence: the move, the result, the lifecycle (starts, your turn, you won).' },
  { id: 'reveal', name: "Reveal's game slide", size: 'C/E', say: 'What your plays did, then the lead moving (the line steps, the ladder reorders).' },
];

const GROUPS = [
  { id: 'lead', name: 'How you win', say: "One leads every game: the plate, the chip, the card's second line, the Standings tab." },
  { id: 'yours', name: 'What you hold', say: "Your plays: the card's faces, the watch along's row, the My tab, Scores' rows." },
  { id: 'answers', name: 'What you answer', say: 'Questions, calls, bets and their payoffs.' },
  { id: 'moments', name: 'Cards, boards, events', say: 'Bingo, squares and what happens to a season (a merge, a bounty, secret roles).' },
  { id: 'marks', name: 'Marks on others', say: 'Badges and lines a module carries: captain, ×2, the cut, extras, who else holds them.' },
  { id: 'life', name: 'Lifecycle cards', say: 'The game before it starts, at the draft, in its finale, at the end, and archived.' },
];

// v: [page, tonight, wa, door, games, home, bell, reveal]
const V = (page, tonight, wa, door, games, home, bell, reveal) => ({ page, tonight, wa, door, games, home, bell, reveal });

const MODULES = [
  // ── How you win ──────────────────────────────────────────────────────────────────────────────────────────────────────────
  {
    id: 'points-race', group: 'lead', name: 'Points race',
    on: ['rank:total', 'dial:rank.by=total', 'twist:reverse', 'dial:rank.handicap.who=new', 'dial:rank.handicap.newTo=couch', 'dial:rank.handicap.newTo=show'],
    G: '"Tied 2nd · 1 point behind Jordan"',
    chip: '"2nd"', watcher: '"Jordan leads · 1 point ahead of Riley"',
    C: 'The rail: you, the leader and your neighbours at their totals (ties stacked "+2", at most 5 faces, names under), yours ringed in white; "21 points · 3 in Ep 5"',
    E: 'The running-total line graph, the last six episodes: a line a person in their colour, you in white, the gap to the next place labelled at the line ends; a point tapped is that episode',
    F: 'Standings: the line graph over the whole season (scrub an episode, the bars under it show that moment; at rest "now"), the bars, the season grid; a handicap is a head start on the line; reverse says "fewest wins" in the header',
    grandma: 'Your place and the gap in words; faces with names, no legend.',
    lover: 'Every episode\'s total and change on the line, the bars "now", the grid\'s per-episode points, points for and against.',
    s: V('B-PPBB', 'B-BBB-', 'B-BB--', 'B-BB--', 'B-BBBB', 'B-BPB-', 'M-PBM-', '--BPB-'),
    notes: ["Lane 1 (parts 1 to 7, 2026-12-20): Tonight's card (the place chip, the gap in words, your people), the watch along's chip, row and door, the Games row, Home's plate and champion plate, and the reveal's slide a game, built on every state (frames: game-types/after/<state>-<who>/).", "The season graph is RaceChart (src/new/sports/race-chart.tsx, canonical for shows and sports): the end card's second card and Tonight's opened ended card. Standings during the season still has bars and the grid: L2 draws the race over its rows (a row lighting its line).", "The finale's 'you win if ...' needs finale scenarios at a glance (BACKLOG 576 (i), (k)): the views say 'Finale next · 2 points behind Jordan'. The bell's lines have no frames (the witness world sends none)."],
  },
  {
    id: 'streak', group: 'lead', name: 'Streak ladder',
    on: ['rank:streak', 'dial:rank.by=streak'],
    G: '"1st · 5 in a row"',
    chip: '"1st"', watcher: '"Riley leads · 6 in a row"',
    C: 'Faces stacked by streak (at most 5; "Riley has 4" under the closest), out ones dimmed with "Run ended Ep 5"',
    E: 'The run chart: a row a person, an episode a cell (stayed filled, the break a gap), the current run lit; yours white',
    F: 'Standings: the ladder (Best streak over its column) and the run chart for the season; the pick grid in Picks',
    grandma: '"5 in a row" and who\'s closest.',
    lover: 'Every run and where it broke, best streak against current, the picks that broke each.',
    s: V('B-PPBB', 'B-BBB-', 'B-BB--', 'B-BB--', 'B-BBBB', 'B-BPB-', 'M-PMM-', '--BBB-'),
    notes: ["No run chart anywhere yet (L4); the ladder and the pick grid are built (piece 6); every glance view says the run in words ('5 in a row · tied with Riley and Sam') since lane 1."],
  },
  {
    id: 'still-in', group: 'lead', name: 'Lives and still in',
    on: ['rank:standing', 'dial:rank.by=standing', 'dial:score.by=survive', 'dial:rank.oneLeft=ends', 'dial:rank.oneLeft=plays', 'dial:rank.allOut=points', 'dial:rank.allOut=share', 'dial:rank.allOut=back'],
    G: '"Still in · 2 lives left"',
    chip: '"2 lives"', watcher: '"4 still in · Riley has 3 lives"',
    C: 'Faces with their hearts, out ones dimmed "Out Ep 5" (never folded away)',
    E: 'The lives timeline: who lost a life when, the episode that cost it',
    F: 'Standings: the ladder with hearts; the timeline for the season; last one standing marked at the end',
    grandma: 'Hearts, not numbers; who\'s out, dimmed.',
    lover: 'Every life lost and the pick or moment behind it; who\'s safest by lives and streak.',
    s: V('P-PPBP', 'M-PPP-', 'M-BPM-', 'M-PPM-', 'P-PPPP', 'M-PPM-', 'M-PMM-', '--BBP-'),
    notes: ['Hearts are built (league-page.tsx:434); no lives timeline.'],
  },
  {
    id: 'head-to-head', group: 'lead', name: 'Head to head',
    on: ['main:matchup', 'rank:matchups', 'dial:rank.by=matchups', 'dial:rank.odd=median', 'dial:rank.odd=bye', 'dial:rank.quiet=skip', 'dial:rank.quiet=tie'],
    G: 'While the episode plays, at your mark: "Beating Riley by 3 this week"; between episodes: "3rd · Riley next"',
    chip: '"Up 3", "Down 3", "Won", "Lost"', watcher: '"Jordan leads · 4 wins, 1 loss"',
    C: 'The people\'s matchup head: two faces, two scores (live while the episode plays), your side\'s white rule, "3 wins, 2 losses" under each face',
    E: 'Both lineups side by side, starter against starter, each bench under it with what it left; the bye or the median said where there is one',
    F: 'Matchup (this week), Schedule (every week\'s opponent, the result, the record, the playoff line; a bracket after the cut), Standings by record with points for as the tiebreak',
    grandma: '"You\'re playing Riley this week, and you\'re winning."',
    lover: 'Points for and against, the schedule ahead, the playoff picture, each slot\'s duel.',
    s: V('M-BBBB', 'M-BBB-', 'M-BBB-', 'M-PMM-', 'M-BPBB', 'M-PPP-', 'M-MBM-', '--BBB-'),
    notes: ['Built: this week\'s opponent, W–L, the Matchup tab (league-page.tsx:869, 1738). Missing: the season schedule, a bracket, the watch along\'s opponent line (BACKLOG 572.2), W/L in the reveal.'],
  },
  {
    id: 'categories', group: 'lead', name: 'Categories and roto',
    on: ['main:categories', 'rank:categories', 'rank:roto', 'dial:rank.by=categories', 'dial:rank.by=roto'],
    G: '"Winning 5 of 9 against Riley" · roto "2nd · 41.5 roto points"',
    chip: '"5 of 9" · roto "2nd"', watcher: '"Riley leads · 6 wins, 2 losses"',
    C: 'A strip of the categories, a cell each: won, lost or tied, yours white',
    E: 'A two-sided bar a category (the shared split bar), each side\'s number at its end',
    F: 'The categories table (units, which way is better, rates), roto\'s ranks a category and their sum',
    grandma: '"You\'re winning 5 of 9."',
    lover: 'Every category\'s value, unit and margin; roto points by category.',
    s: V('M-PMMM', 'M-DMM-', 'M-MMM-', 'M-MMM-', 'M-PMMM', 'M-MMM-', 'M-MMM-', '--MMM-'),
    notes: ['Drawn as a plain W–L pair (game-page/model.ts); NIGHT_ROWS designs it but no frame has seen it.'],
  },
  {
    id: 'weeks-won', group: 'lead', name: 'Weeks won',
    on: ['main:week', 'rank:weeks', 'dial:rank.by=weeks'],
    G: '"2nd · 2 weeks won"',
    chip: '"2 weeks"', watcher: '"Sam leads · 3 weeks won"',
    C: 'A crown row: an episode a cell, its winner\'s face in it',
    E: 'This week\'s race as bars',
    F: 'Standings by weeks won, each week\'s winner and margin',
    grandma: 'Crowns you can count.',
    lover: 'Each week\'s points for everyone, the close calls.',
    s: V('M-BMPP', 'M-PPP-', 'M-MMM-', 'M-PMM-', 'M-BPPP', 'M-MMM-', 'M-MMM-', '--MMM-'),
  },
  {
    id: 'race', group: 'lead', name: 'Race to a target',
    on: ['main:race'],
    G: '"3rd · 8 points to the finish"',
    chip: '"8 to go"', watcher: '"Riley is 4 points from the finish"',
    C: 'The track: the finish line, faces at their values',
    E: 'The line graph with the target as a line',
    F: 'Standings with the finish marked, the pace each needs',
    grandma: 'How far to the finish.',
    lover: 'Pace a week, episodes left, who can still get there.',
    s: V('M-PPPP', 'M-PPP-', 'M-MMM-', 'M-PMM-', 'M-PPPP', 'M-MMM-', 'M-MMM-', '--MMM-'),
  },
  {
    id: 'co-op', group: 'lead', name: 'Together (co-op)',
    on: ['main:together', 'rank:coop', 'dial:rank.by=coop', 'dial:score.saves=one', 'dial:score.saves=most', 'dial:score.saves=all'],
    G: '"The couch has 2 lives left"',
    chip: '"2 lives"', watcher: '"The couch has 2 lives left"',
    C: 'The couch\'s shared hearts and its progress bar',
    E: 'Who saved it each episode (everyone\'s answer, right or wrong)',
    F: 'The couch tab: each night, everyone\'s answers, the lives over the season; the couch won or lost at the end',
    grandma: '"We\'ve got 2 lives left."',
    lover: 'Each person\'s hit rate and saves.',
    s: V('M-PPPP', 'M-PPP-', 'M-MMM-', 'M-PMM-', 'M-PPMP', 'M-MMM-', 'M-MMM-', '--MMM-'),
    notes: ["The couch tab shows hearts and nights, nobody's answers; \"The couch won/lost\" (glance.ts:310) is never shown."],
  },
  {
    id: 'worth', group: 'lead', name: 'Worth (market)',
    on: ['main:worth', 'rank:worth', 'dial:rank.by=worth'],
    G: '"2nd · worth 12.5 coins" (the market\'s own currency)', chip: '"2nd"', watcher: '"Jordan leads · worth 15 coins"', C: 'Your worth and its change, your top holding', E: 'Holdings with prices and cash', F: 'The market: holdings, prices over time, trades',
    grandma: 'One number and whether it went up.', lover: 'Prices over time, every trade.',
    s: V('M-PMMM', 'M-PMM-', 'M-MMM-', 'M-MMM-', 'M-PMMM', 'M-MMM-', 'M-MMM-', '--MMM-'),
  },
  {
    id: 'objectives', group: 'lead', name: 'Objectives',
    on: ['main:objectives', 'twist:objectives', 'dial:score.hits=objective'],
    G: '"2nd · 3 of 5 done"', chip: '"3 of 5"', watcher: '"Riley leads · 4 of 5 done"', C: 'A checklist, ticks with the face who did it', E: 'Each objective, who hit it and when', F: 'The objectives table',
    grandma: 'Ticks.', lover: 'Who completed what, count-once rules.',
    s: V('M-PMMM', 'M-PMM-', 'M-MMM-', 'M-MMM-', 'M-PMMM', 'M-MMM-', 'M-MMM-', '--MMM-'),
  },
  {
    id: 'stages', group: 'lead', name: 'Stages',
    on: ['main:stages', 'family:stages', 'dial:score.by=stages', 'dial:overall.by=points', 'dial:overall.by=places', 'dial:overall.by=wins', 'dial:get.groups.fallback=next-stage', 'dial:ask.fallback=next-stage'],
    G: '"2nd overall · the merge stage"', chip: '"2nd"', watcher: '"Jordan leads overall · the merge stage"', C: 'A stage track (done, now, next) and your overall place', E: 'The stage\'s standings beside the overall', F: 'Each stage\'s page and the overall standings',
    grandma: 'Which part of the game you\'re in.', lover: 'Each stage\'s result and how it fed the overall.',
    s: V('M-BPBP', 'M-PPP-', 'M-MMM-', 'M-PMM-', 'M-PPPP', 'M-PMM-', 'M-MMM-', '--PMM-'),
  },
  {
    id: 'teams', group: 'lead', name: 'Couch teams',
    on: ['twist:teams', 'dial:rank.teams.made=draw', 'dial:rank.teams.made=choose', 'dial:rank.teams.score=sum', 'dial:rank.teams.score=mean', 'dial:rank.teams.unplaced=smallest', 'dial:rank.teams.unplaced=none'],
    G: '"Team Orchid 2nd · you added 6 points"', chip: '"2nd"', watcher: '"Team Lake leads · 4 points ahead"', C: 'Team totals with their members\' faces', E: 'Your team\'s members and what each added', F: 'Team standings, then people within teams',
    grandma: 'Which team you\'re on and where it is.', lover: 'Each member\'s share, the mean or sum rule.',
    s: V('P-BMMM', 'M-MMM-', 'M-MMM-', 'M-MMM-', 'M-BMMM', 'M-MMM-', 'M-MMM-', '--MMM-'),
    notes: ['Only a picture before the start (first-look.tsx:64); the game data has teams, nothing draws them.'],
  },

  // ── What you hold ────────────────────────────────────────────────────────────────────────────────────────────────────────
  {
    id: 'lineup', group: 'yours', name: 'Lineup',
    on: ['base:lineup', 'dial:count=start', 'family:active-roster'],
    G: 'Due: "Start 3 · locks Wed 8:00 PM"; set: "All set · locks Wed 8:00 PM"',
    C: 'Your starters\' faces with tonight\'s points (at most 5 faces); the bench only as bench-left\'s line, when a bench player outscored a starter',
    E: 'Each starter\'s points and why, projected against actual where the game has projections; the bench\'s points ("Ori +2 on your bench")',
    F: 'My team: Swap and Start in place with Undo; Best lately\'s swap; Your season',
    grandma: 'Faces with names; the yellow says who to start.',
    lover: 'Every player\'s points by episode, the spark, what the swap would have earned.',
    s: V('B-BBPP', '--BB--', '--BB--', '--BB--', 'P-PPPP', 'B-BBM-', 'P-PPM-', '--BPM-'),
    notes: ['The reveal shows only the first game\'s lineup across all games (episode-view.ts:363-387, 538).'],
  },
  {
    id: 'bench-left', group: 'yours', name: 'Left on the bench',
    on: ['dial:count=start'],
    G: '"6 points left on the bench" (the reveal, after your reveal a push)',
    C: '"Ori +2 on your bench" under your row',
    E: 'Everyone\'s bench an episode: "Riley left 6: Ori +4, Devin +2"',
    F: 'Scores: everyone\'s bench line under their row; Standings: a season column of points left on the bench, and the best lineup each could have started',
    grandma: 'One line saying who sat out and scored.',
    lover: 'Bench cost for everyone over the season, the optimal lineup a week.',
    s: V('--BBBP', '--MMM-', '--PPM-', '--MMM-', '--MMMM', '--MMM-', '--MMM-', '--MMM-'),
    notes: ['Yours is on Scores (league-page.tsx:1386); everyone\'s only in sheets (game-week.tsx:805, lineup-sheet.tsx:326); "Bench cost" in the person sheet; the "Left on your bench" award is filtered out (league-page.tsx:1334). BACKLOG 575 designs Scores\' everyone\'s bench.'],
  },
  {
    id: 'best-ball', group: 'yours', name: 'Best ball (counted)',
    on: ['base:best-ball', 'dial:count=best'],
    G: '"Your best 3 scored 14 points"', C: 'Your roster\'s faces, the counted ones ticked, the rest dimmed', E: 'Who counted and who just missed', F: 'The roster with each episode\'s counted marks',
    grandma: 'Ticks on who counted.', lover: 'The margin by which each missed, counted rate over the season.',
    s: V('M-PPPP', 'M-PPP-', 'M-PPM-', 'M-PPM-', 'M-PPPP', 'M-PPM-', 'M-PPM-', '--PPM-'),
    notes: ['badge:counted is a spec-only placement in the matrix: nothing draws "counted".'],
  },
  {
    id: 'team-roster', group: 'yours', name: 'Your team (whole roster)',
    on: ['base:outlast', 'main:team', 'family:classic-draft', 'dial:count=all', 'dial:score.by=place'],
    G: '"2 of 4 still in"', C: 'Your team\'s faces, out ones dimmed "Out Ep 5"', E: 'Each member\'s points or finish', F: 'My team with each member\'s season; Outlast\'s race to the end',
    grandma: 'Faces; who\'s still in.', lover: 'Each member\'s finish and points, how far each went.',
    s: V('P-BBBP', '--BB--', '--BB--', '--BB--', 'P-PPPP', 'M-PPM-', 'M-PPM-', '--BBB-'),
  },
  {
    id: 'fresh-picks', group: 'yours', name: 'Fresh picks',
    on: ['base:picks', 'main:picks', 'dial:get.by=pick', 'dial:count=pick', 'dial:get.repeat=any', 'dial:get.repeat=cycle'],
    G: '"Jenna and Ori · 4 points"', C: 'Your picks\' faces with their points', E: 'Everyone\'s picks this episode (sealed until the lock where the game hides them)', F: 'My picks and the season\'s picks grid',
    grandma: 'The faces you picked and what they got.', lover: 'Each pick\'s points, the couch\'s most-picked, the best pick each week.',
    s: V('B-BBPP', 'M-PPP-', 'M-MMM-', 'M-PPM-', 'P-PPPP', 'B-BBM-', 'P-PPM-', '--MMM-'),
    notes: ['The watch along\'s row says "N playing" for picks scored by moments (watch-overview.tsx:403).'],
  },
  {
    id: 'pool-pick', group: 'yours', name: 'Pool pick',
    on: ['base:pool', 'main:ladder', 'family:pickem', 'dial:score.means=staysIn'],
    G: 'Due: "Pick who stays · locks Wed 8:00 PM"; set: "Your pick: Danny"', C: 'Your pick\'s face and whether they stayed', E: 'Everyone\'s picks this episode (shown as made, or sealed)', F: 'My pick: the faces by tribe, used ones dimmed in place; Picks\' grid',
    grandma: 'Tap a face; it\'s saved.', lover: 'Who\'s safest, picks used and left, the couch\'s split.',
    s: V('B-BBBP', '--BB--', '--BB--', '--BB--', 'P-PPPP', 'B-BBM-', 'P-PPM-', '--BBB-'),
  },
  {
    id: 'draft-board', group: 'yours', name: 'The draft board',
    on: ['dial:get.by=draft', 'dial:get.order=snake', 'dial:get.order=blind', 'dial:get.order=draw', 'twist:draw', 'twist:redraft', 'dial:extras.draft.opens=any', 'dial:extras.draft.opens=start', 'dial:get.keep.cost=place', 'dial:get.keep.cost=round', 'dial:get.keep.cost=price', 'dial:get.keep.fallback=best', 'dial:get.keep.fallback=none'],
    G: 'Before: "Draft Sun 7:00 PM · you pick 3rd"; on: "Your turn" / "Riley\'s up · you\'re next"; after: "Your 1st pick: Jenna"',
    C: 'Your column (your picks in order), or the last three picks while it\'s on',
    E: 'The round so far and who\'s left',
    F: 'The board (rounds by people) kept after the draft, with how each pick has done since; the room; keepers marked',
    grandma: 'Whose turn it is, and your team so far.', lover: 'Every pick by round and how it has scored since: who drafted best.',
    s: V('BBMMMM', 'MM----', '------', '------', 'PP----', 'BB----', 'PP----', '------'),
    notes: ['The board exists only while a snake draft is on (league-moments.tsx:1061, 1295); nothing after the draft; Tonight has no draft guard.'],
  },
  {
    id: 'budget', group: 'yours', name: 'Budget (auction)',
    on: ['twist:auction', 'dial:get.order=auction', 'dial:get.budget.gone=zero', 'dial:get.budget.gone=last', 'dial:get.budget.fallback=fill', 'dial:get.budget.fallback=short', 'dial:get.budget.left=cash', 'dial:get.budget.left=lost', 'dial:get.budget.left=bids'],
    G: '"$34 left"', C: 'The budget bar beside your column', E: 'What each player cost', F: 'The board with prices; value for money since',
    grandma: 'Money left.', lover: 'Price against points.',
    s: V('-PPPPM', '------', '------', '------', '-M----', '-M----', '------', '------'),
  },
  {
    id: 'claims', group: 'yours', name: 'Waivers (claims)',
    on: ['dial:extras.waivers.own=exclusive', 'dial:extras.waivers.own=shared'],
    // The user, 2026-12-19 ~11:55 PM (relayed): "the waiver schedule and process still is confusing for Grandma and frankly me ... Im not
    // confident if or when a waiver period is open and/or if I'm able to pickup players as they are eliminated and if the player pool is
    // shared or exclusive." Its cold-read test: three questions answered without opening anything (`test`).
    G: 'Open: "Waivers open · until Tue 8:00 PM"; owed: "Carter went home: pick a replacement"; claimed: "Claim: Ori · runs Thu"; closed: "Next waivers after Ep 6"',
    C: 'The window drawn on the episode timeline she already knows (open from the episode to its close); when owed, "Carter went home: pick a replacement · 1 owed · 2 claims left", said only when it is true; your claim and your place in the order',
    E: 'Who you can pick, shown not explained: exclusive, taken players greyed with their owner\'s face on them; shared, several faces on one player ("anyone can pick anyone"); everyone\'s claims after they run: who got whom',
    F: 'Waivers: the window, the order, the free players by the rule (exclusive or shared), every claim and result',
    grandma: 'Is it open and until when; can I replace who went home; is a player free or taken. Seen, not read.', lover: 'The order, every claim, what each bid, the window\'s every date.',
    s: V('--BBMM', '--MM--', '------', '------', '--PP--', '--BB--', '--PP--', '--MM--'),
    test: ['Is a window open, and until when?', 'Can I replace someone who went home (how many owed, how many claims left)?', 'Is the pool shared or exclusive (taken players greyed with their owner\'s face; shared: several faces on one player)?'],
    notes: ['Today\'s Tonight row ("Add/drop window open · Couch Cup · 1 add/drop you haven\'t used · optional · until Tue 8:00 PM") answers the first question in a sentence and leaves the other two unanswered. The rule comes from the game\'s spec (private claims; a replacement owed to every holder), never one game\'s words. The waiver pages go to L2 and L3.'],
  },
  {
    id: 'point-why', group: 'yours', name: 'Why it scored',
    on: ['dial:score.by=moments', 'dial:score.by=stats', 'dial:score.by=answers'],
    G: '"4.5 points · won immunity"', C: 'The points with their reason under a face', E: 'Each player\'s events or stat line with points ("2 TD · 84 yds")', F: 'Castaways / Players: the stat table',
    grandma: 'One reason in words.', lover: 'The full stat line, the scoring table.',
    s: V('--BBBP', '--PP--', '--PP--', '--PP--', '------', '------', '--PP--', '--PP--'),
  },

  {
    // The user, 2026-12-19 ~11:30 PM (relayed): "while I was setting a lineup, it would be nice to see what individual players scored and
    // separate there positive moments, neutrals, and negative as that will inform me on good game choices."
    id: 'player-scoring', group: 'yours', name: "A player's scoring (for, neutral, against)",
    on: ['dial:score.by=moments', 'dial:score.by=stats'],
    G: 'On the lineup editor’s row: the last episode’s points split, "+4 · −1"', C: 'A mini chart: one bar an episode, scored-for stacked above the line and scored-against below, so a run of minuses shows at a glance', E: 'Each episode’s points as a number, then its moments split three ways: scored for (+, each with its points), neutral (0), scored against (−)', F: 'The person’s sheet in a game that scores them: every episode as E, the season’s for and against totals; the sign of a moment comes from the game’s own scoring table, never from the moment’s name',
    grandma: 'The sign and the number first: green plus, red minus.', lover: 'Every moment and its points, by episode, one tap down; for and against over the season.',
    s: V('--BBBP', '--MM--', '------', '--MM--', '------', '------', '------', '--MM--'),
    notes: ['Today the person sheet lists each episode’s moments as a wall of words with no points ("Points an episode 1.8 · 3 of 16"); the lineup editor’s row shows only a total. Lane 2 builds it.'],
  },

  // ── What you answer ──────────────────────────────────────────────────────────────────────────────────────────────────────
  {
    id: 'answers', group: 'answers', name: 'Your answers against the results',
    on: ['base:questions', 'main:ballot', 'family:questions', 'dial:get.by=none', 'dial:score.hits=every', 'dial:score.hits=pick',
      'dial:ask.answer=person', 'dial:ask.answer=group', 'dial:ask.answer=yesNo', 'dial:ask.answer=choice', 'dial:ask.answer=pairs',
      'dial:ask.settle=results', 'dial:ask.settle=moment', 'dial:ask.settle=role', 'dial:ask.settle=phase', 'dial:ask.settle=points', 'dial:ask.settle=fact', 'dial:ask.settle=players', 'dial:ask.settle=couch', 'dial:ask.settle=outside', 'dial:ask.settle.source=tvmaze',
      'dial:ask.asked=each', 'dial:ask.asked=every', 'dial:ask.asked=phase', 'dial:ask.each=person', 'dial:ask.each=game', 'auxiliary:weeklyCard'],
    G: '"4 of 6 right · 2 waiting"', C: 'Your answers with ticks, crosses and what\'s waiting', E: 'Each question: your answer, the answer, the couch\'s split', F: 'My answers and Answers',
    grandma: 'Ticks and crosses.', lover: 'Hit rate, the couch\'s split, the hardest questions.',
    s: V('B-BBBP', 'M-PPP-', 'M-MMM-', 'M-PPM-', 'P-PPPP', 'B-BBM-', 'P-PPM-', '--PPM-'),
    notes: ['The watch along\'s row says "N playing" for a question sheet.'],
  },
  {
    id: 'live-calls', group: 'answers', name: 'Calls through the episode',
    on: ['base:calls', 'family:weekly-calls', 'dial:ask.answer=calls', 'dial:ask.settle=calls'],
    G: '"3 right tonight · 1 waiting"', C: 'Your calls ticked or faded; Answer leading while one waits', E: 'Every call tonight, everyone\'s answer', F: 'The season\'s calls',
    grandma: 'Answer, then a tick.', lover: 'Who calls best, each call\'s split.',
    s: V('--PPMM', '--PP--', '--BBM-', '--BBM-', '--PP--', '--PP--', '--PP--', '--PP--'),
  },
  {
    id: 'stakes', group: 'answers', name: 'Stakes (confidence, chips)',
    on: ['dial:ask.answer=confidence', 'dial:ask.answer=chips', 'dial:ask.answer=split', 'twist:spread', 'dial:ask.odds=even', 'dial:ask.odds=pool'],
    G: '"Won 12 of 21 confidence points"', C: 'The stake beside each answer', E: 'Stakes won and lost', F: 'The sheet ordered by stake',
    grandma: 'Big ones first.', lover: 'Points left on the table by stake.',
    s: V('M-PPMM', '--MM--', '--MM--', '--MM--', '--MM--', '--MM--', '--MM--', '--MM--'),
  },
  {
    id: 'bracket', group: 'answers', name: 'Bracket',
    on: ['dial:ask.answer=bracket'],
    G: '"Champion alive · 11 of 15"', C: 'Your champion\'s path', E: 'This round', F: 'The bracket tree, busted picks struck',
    grandma: 'Is your winner still in.', lover: 'Every round, points possible.',
    s: V('M-MMMM', '--MM--', '--MM--', '--MM--', '--MM--', '--MM--', '--MM--', '--MM--'),
    notes: ['Words only (league-moments.tsx:130, 580).'],
  },
  {
    id: 'live-line', group: 'answers', name: 'A line and where it stands',
    on: ['dial:ask.answer=overUnder', 'dial:ask.answer=number', 'dial:ask.answer=order', 'dial:ask.answer=side', 'dial:ask.settle=final', 'dial:ask.settle=stat', 'dial:ask.settle=legs'],
    G: '"Over 41.5 · 10 so far"', C: 'The answer chip with its standing at your moment', E: 'Progress toward the line', F: 'Each answer and its settle',
    grandma: 'Winning or not, so far.', lover: 'The number against the line, the pace.',
    s: V('--PPPM', '--MM--', '--BB--', '--MM--', '--MM--', '--MM--', '--MM--', '--MM--'),
    notes: ['Built on the sports watch along only (sports/watch-yours.tsx:84-168).'],
  },
  {
    id: 'slate', group: 'answers', name: 'A slate of games',
    on: ['main:slate', 'dial:closes=daily', 'dial:closes=weekly', 'dial:closes=game'],
    G: '"5 of 8 picked · next locks 1:00 PM"', C: 'Matchup heads with your pick', E: 'The week\'s slate, results as they land', F: 'Piece 2\'s slate: heads, the couch\'s picks, standings, what must happen',
    grandma: 'Tap who wins.', lover: 'Each game\'s split, projections, the week\'s math.',
    s: V('B-BBBM', '--DD--', '--PP--', '--MM--', 'P-PPMM', 'B-BBM-', 'P-PPM-', '--MM--'),
  },
  {
    id: 'bank', group: 'answers', name: 'Bets (a bank)',
    on: ['twist:bank', 'twist:parlay', 'twist:double-or-nothing', 'dial:ask.answer=ticket', 'dial:multiply.on=legs'],
    G: '"Bank 640 · 2 bets open"', C: 'Open bets with what each pays', E: 'Settled bets', F: 'My bets and Bets',
    grandma: 'Money now, bets waiting.', lover: 'Return on each kind of bet.',
    s: V('B-BBPM', '--PP--', '--MM--', '--MM--', '--PP--', '--PP--', '--MM--', '--BB--'),
  },
  {
    id: 'payoff', group: 'answers', name: 'Payoff rules',
    on: ['twist:split-pot', 'twist:only-right', 'twist:rollover', 'twist:majority', 'twist:beat-bot', 'dial:ask.share=split', 'dial:ask.share=only', 'dial:ask.beat.by=bot', 'dial:ask.beat.none=plays', 'dial:ask.beat.none=void', 'dial:ask.shrink.per=episode', 'dial:ask.shrink.per=change'],
    G: '"Only one right: 6 points" · "The pot rolls over: 3 points next week"', C: 'The payoff said beside the answer before and after', E: 'How the pot split', F: 'In each answer\'s row',
    grandma: 'What it pays, before you tap.', lover: 'The split math.',
    s: V('--PPMM', '--MM--', '--MM--', '--MM--', '------', '--MM--', '------', '--MM--'),
  },
  {
    id: 'season-calls', group: 'answers', name: 'Season calls',
    on: ['twist:finale-picks', 'twist:boot-call', 'dial:ask.asked=once', 'dial:ask.closes=finale'],
    G: '"Your winner: Jenna · still in"', C: 'The call, alive or busted', E: 'Everyone\'s calls', F: 'Season picks',
    grandma: 'Your winner, still in.', lover: 'Every call\'s odds as the season narrows.',
    s: V('B-BBPM', '--MP--', '--MM--', '--MM--', '--MM--', 'B-PB--', 'P-MP--', '--MB--'),
  },
  {
    id: 'trivia', group: 'answers', name: 'Trivia',
    on: ['twist:trivia-too', 'dial:ask.answer=trivia', 'dial:ask.settle=trivia'],
    G: '"3 of 5 trivia right"', C: 'The quiet expander in Last time', E: 'Each question, its answer, who got it', F: '—',
    grandma: 'A quiz, kept quiet.', lover: 'Who knows the show best.',
    s: V('--PP--', '--PP--', '------', '------', '------', '------', '------', '--MM--'),
  },

  // ── Cards, boards, events ────────────────────────────────────────────────────────────────────────────────────────────────
  {
    id: 'bingo', group: 'moments', name: 'Bingo card',
    on: ['base:bingo', 'main:card', 'family:weekly-bingo', 'dial:get.by=card', 'dial:score.by=lines', 'dial:card.from=moments', 'dial:card.from=bot', 'dial:card.from=host'],
    G: '"1 bingo · 2 squares from the next"', C: 'A mini card, the marked squares lit', E: 'The card with each marked moment', F: 'My card',
    grandma: 'A card you mark as it happens.', lover: 'Which moments hit, who got bingo first.',
    s: V('B-BBPM', '--PP--', '--MM--', '--PP--', '--PPPP', '--PP--', '--MM--', '--MM--'),
    notes: ['Tonight shows only a muted "+1"; the watch along says "N playing" though bingo is played during it.'],
  },
  {
    id: 'squares', group: 'moments', name: 'Squares board',
    on: ['main:board', 'family:squares', 'dial:get.by=squares', 'dial:score.by=squares'],
    G: '"Your square 7–3 · pays at halftime"', C: 'Your squares\' digits', E: 'The grid with the period\'s winner', F: 'The board: digits, owners, payouts a period',
    grandma: 'Your numbers, and when they pay.', lover: 'Every square\'s odds from the score.',
    s: V('M-MMMM', '--DD--', '--MM--', '--MM--', 'M-MMMM', '--MM--', '--MM--', '--MM--'),
  },
  {
    id: 'events', group: 'moments', name: 'What changed this season',
    on: ['twist:bounty', 'twist:roles', 'twist:top-twist', 'dial:score.bounty.on=votedOut', 'dial:score.roles.on=out', 'dial:score.roles.on=votedOut', 'dial:score.roles.deal=random', 'dial:score.roles.reveal=end',
      'dial:score.twist.who=top', 'dial:score.twist.who=bottom', 'dial:score.twist.by=episode', 'dial:score.twist.by=total', 'dial:score.twist.tie=total', 'dial:score.twist.tie=none',
      'dial:on.change=teams-formed', 'dial:on.change=pairs-formed', 'dial:on.change=split-into-individuals', 'dial:on.change=merge', 'dial:on.change=swap', 'dial:on.change=newcomer', 'dial:on.change=new-phase', 'dial:on.change=swap-all',
      'dial:extras.changes.ok=auto', 'dial:extras.changes.ok=maker', 'dial:extras.changes.ok=vote', 'dial:extras.changes.unanswered=start', 'dial:extras.changes.unanswered=carry-on'],
    G: '"Merge tonight: tribes dissolved" · "Bounty on Jenna"', C: 'A quiet tag on the episode', E: 'What changed and whom it touched', F: 'Marks on the line graph and the grid where the season turned; secret roles revealed at the end',
    grandma: 'One plain line when the game changes.', lover: 'The timeline of every change.',
    s: V('--PPPM', '--MM--', '--MM--', '--MM--', '--MM--', '--MM--', '--MM--', '--MM--'),
  },

  // ── Marks on others ──────────────────────────────────────────────────────────────────────────────────────────────────────
  {
    id: 'captain', group: 'marks', name: 'Captain',
    on: ['twist:captain', 'dial:multiply.on=captain'],
    G: '"Captain Jenna · double points"', C: 'A "×2" tag on the captain\'s face, "Captain" under the name', E: '"+9 (×2)" on the points', F: 'Set your captain in My team',
    grandma: 'One face marked double.', lover: 'Captain points over the season.',
    s: V('--BBBM', '--MM--', '--MM--', '--MM--', '--MM--', '--PP--', '--MM--', '--MM--'),
    notes: ['The CAPT badge is a white block (BACKLOG 575.3).'],
  },
  {
    id: 'multipliers', group: 'marks', name: 'Double points',
    on: ['twist:finale-double', 'twist:first-double', 'dial:score.times=episode', 'dial:score.times=from', 'dial:score.times=phase', 'dial:score.times=finale',
      'dial:multiply.on=when', 'dial:multiply.on=joined', 'dial:multiply.on=rank', 'dial:multiply.on=streak', 'dial:multiply.on=picked',
      'dial:score.multiply.joined=draft', 'dial:score.multiply.joined=pickup', 'dial:score.multiply.joined=replacement', 'dial:score.multiply.joined=swap',
      'dial:score.multiply.per=team', 'dial:score.multiply.per=slot', 'dial:score.multiply.then=repeat', 'dial:score.multiply.then=ratio'],
    G: '"Double points tonight"', C: 'A quiet "×2" tag on the episode', E: 'Points shown with their ×2', F: 'The header chip; the episode',
    grandma: 'Double points, said once.', lover: 'What the multiplier added.',
    s: V('--BBBM', '--MM--', '--MM--', '--MM--', '--MM--', '--MM--', '--MM--', '--MM--'),
  },
  {
    id: 'cut-line', group: 'marks', name: 'The cut and the playoffs',
    on: ['dial:rank.cut.at=every', 'dial:rank.cut.at=episode', 'dial:rank.cut.at=phase', 'dial:rank.cut.tie=keep', 'dial:rank.cut.tie=all', 'dial:rank.cut.quiet=cut', 'dial:rank.cut.quiet=skip'],
    G: '"Above the cut by 3"', C: 'The cut on the rail', E: 'The cut on the line graph', F: 'The ladder\'s cut and playoff lines',
    grandma: 'Safe or not.', lover: 'Who can still make it.',
    s: V('--BBBP', '--PPP-', '--MMM-', '--MMM-', '--PPPP', '--MMM-', '--MMM-', '--MMM-'),
  },
  {
    id: 'group-slots', group: 'marks', name: 'Group slots',
    on: ['twist:group-slot', 'dial:get.across.of=group', 'dial:get.across.of=gender', 'dial:get.across.then=keep', 'dial:get.groups.own=shared', 'dial:get.groups.own=exclusive', 'dial:get.groups.points=mean', 'dial:get.groups.points=sum', 'dial:get.groups.fallback=void', 'dial:get.groups.fallback=carry-on'],
    G: '—', C: 'Slot labels in the tribe\'s colour', E: 'The slot rule ("one from each tribe")', F: 'The lineup\'s slots',
    grandma: 'Each slot says who fits.', lover: 'Slot by slot points.',
    s: V('P-PPMM', '--MM--', '--MM--', '--MM--', '------', '--MM--', '------', '--MM--'),
  },
  {
    id: 'ownership', group: 'marks', name: 'Who else has them',
    on: ['dial:get.own=exclusive', 'dial:get.own=shared', 'twist:only'],
    G: '"Only you have Jenna"', C: '—', E: '"Also on Riley\'s and Sam\'s teams"', F: 'Castaways\' holders ("Everyone", "+2 more"); Scores\' "Only Sam started Jenna"',
    grandma: 'Said only when it matters.', lover: 'Ownership rates.',
    s: V('--BBMM', '--MM--', '--MM--', '--MM--', '------', '------', '------', '--MM--'),
  },
  {
    id: 'extras', group: 'marks', name: 'Extras left (mulligan, buyback)',
    on: ['twist:mulligan', 'twist:buyback', 'twist:second-pick', 'twist:replacements', 'dial:get.second.fallback=void', 'dial:get.second.fallback=counts'],
    G: '"1 mulligan left"', C: 'A tally beside the move', E: 'When each was used', F: 'The tally and its history',
    grandma: 'How many you have left.', lover: 'When each was spent and what it saved.',
    s: V('--BBMM', '--MM--', '--MM--', '--MM--', '--MM--', '--PP--', '--MM--', '--MM--'),
  },
  {
    id: 'used', group: 'marks', name: 'Used once already',
    on: ['twist:never-twice', 'dial:get.repeat=never'],
    G: '—', C: 'Used faces dimmed in place, "Used Ep 3"', E: 'Who you have left', F: 'My pick\'s faces',
    grandma: 'Greyed out, can\'t pick again.', lover: 'Who\'s left by projected safety.',
    s: V('B-BBMM', '--MM--', '--MM--', '--MM--', '------', '--BB--', '------', '------'),
  },

  // ── Lifecycle cards ──────────────────────────────────────────────────────────────────────────────────────────────────────
  {
    id: 'before-start', group: 'life', name: 'Before the start',
    on: [],
    G: '"Starts Ep 6 · 4 playing" · "Join from Ep 6"', C: 'The rule as pictures, who\'s in, Join', E: 'How it plays in three pictures', F: 'The page\'s first look: no places until it counts',
    grandma: 'What it is, who\'s in, one button.', lover: 'The scoring table one tap down.',
    s: V('B-----', 'B-----', 'B-----', 'B-----', 'B-----', 'P-----', 'P-----', '------'),
    notes: ["Lane 1: no places before the start for any kind; the page's plate folds the before-the-start card ('Starts with Ep 6 · Wed 8:00 PM', who's in as faces: BeforeLine) and How it plays leads Rules; Tonight's card says 'Starts Ep 6 · 4 playing' with who's in; the watch along's chip says 'New' on a game's first night.", "Home's plate leads with the move, so a game's start isn't on it; the bell has no frame. The before world's Outlast (Couch Cup, its start set to Ep 6 on a game played through Ep 5) still counts the earlier episodes on the watch along's chip ('2nd', 'Carter Out Ep 5'): L3 checks whether an Outlast started late does."],
  },
  {
    id: 'draft-card', group: 'life', name: 'The draft card',
    on: [],
    G: '"Your turn" · "Draft Sun 7:00 PM"', C: 'The clock, whose turn, your next pick', E: 'The last picks', F: 'The Draft and Board tabs',
    grandma: 'It\'s your turn.', lover: 'Who\'s left, by projection.',
    s: V('-B----', '-M----', '------', '------', '-B----', '-B----', '-P----', '------'),
    notes: ["The Games row and Home's plate say 'Your turn in the draft' (lane 1 part 4). Tonight's board isn't drawn while a season has no results (the draft world), so it has no frame there."],
  },
  {
    id: 'finale-card', group: 'life', name: 'The finale card',
    on: [],
    G: '"You win if Jenna wins"', C: 'What must happen for you to win, in one sentence with the faces it hangs on', E: 'Every scenario for everyone', F: 'The finale panel',
    grandma: 'One sentence: what you need.', lover: 'Every path to the win.',
    s: V('---B--', '---P--', '---P--', '---P--', '---P--', '---P--', '---B--', '---B--'),
    notes: ["The page's finale card says what it hangs on, no guess ('Still in for you: Ori, Sharonda, Mike': decisions.md, Lane 1 part 5). The glance views say 'Finale next · <the gap>'; 'you win if ...' at a glance waits on finale scenarios (BACKLOG 576 (i), (k)). Home's set plate shows only with no move due."],
  },
  {
    id: 'end-card', group: 'life', name: 'The win / end card',
    on: [],
    G: 'After your reveal only: "You won" · "You and Riley tied for 1st" · "Riley won · you were 2nd"', C: 'The podium (three faces), your finish, your season in one number', E: 'The season\'s line graph and its bests (best week, best pick, most left on the bench)', F: 'The Final tab',
    grandma: 'Who won and where you finished.', lover: 'The whole season\'s graph and records.',
    s: V('----B-', '----B-', '------', '------', '----B-', '----B-', '----M-', '----B-'),
    notes: ["Lane 1: the page's end card is a three-card track (who won with the podium; your season with the race graph; the season's best) and Final takes Standings in; Tonight's card says 'You won' or 'Jordan won' with the podium and opens to the season's line; Home's champion plate until the next game on the show (closable); the reveal's game slides, a winner's slide and Your season. A watcher's end lines in the bell and the champion plate's watcher form need the hub to read couch games you don't play (BACKLOG 576 (l)); Your season's picture goes to L2 ((m)). No watch along once the season is over."],
  },
  {
    id: 'archived', group: 'life', name: 'The archived look-in',
    on: [],
    G: '"Ended Ep 12 · Riley won · you were 2nd"', C: 'The podium and your finish', E: 'The season graph', F: 'The Final page read-only, with the record',
    grandma: 'Who won, back then.', lover: 'The record kept whole.',
    s: V('-----B', '------', '------', '------', '-----B', '------', '------', '------'),
    notes: ["Lane 1: the Final page read-only ('Ended Episode 13'), a watcher's look-in never Join; the Games sheet's Archive group; Tonight leaves archived games out by design."],
  },
];

// Dial values that don't change what a player sees (they say themselves in Rules and in the move's own control), so no module.
const RULES_ONLY = [
  'dial:get.fallback=miss', 'dial:get.fallback=skip', 'dial:card.fallback=spec', 'dial:card.fallback=void', 'dial:closes=start',
  'dial:pool.where=stillIn', 'dial:pool.where=teams', 'dial:pool.where=positions', 'dial:pool.where=group', 'dial:pool.where=props',
  'dial:ask.from=cast', 'dial:ask.from=team', 'dial:ask.fallback=void', 'dial:ask.fallback=carry-on', 'dial:ask.closes=start',
  'dial:ask.settle.tie=none', 'dial:ask.settle.tie=all', 'dial:rank.ties=all', 'dial:rank.ties=split', 'dial:rank.ties=none',
  'dial:score.means=scores',
];

// The rules every module obeys at every size (not modules: they change how a module draws, never which).
const RULES = [
  { id: 'ties', name: 'Ties', say: '"Tied 2nd" in words, "1st" on a chip; never "T2".' },
  { id: 'lock', name: 'The lock', say: 'Said once, where the move is ("locks Wed 8:00 PM"); a slate locks a game at a time.' },
  { id: 'held', name: 'Held results', say: 'Nothing past your own mark draws; a held number is the hatch, never a guess. Before your reveal the bell, the push and Home say only "Episode 6 results are ready · 3 games"; a game\'s result, "You won" and the champion plate wait for your reveal (a finale\'s "You won" would say who won the show).' },
  { id: 'one-move', name: 'One move a screen', say: 'The move when due comes first in every view; across games one yellow fill a screen, on the soonest lock, and other due games carry the needs-you dot.' },
  { id: 'units', name: 'Numbers and words', say: 'One number with its unit at the glance; "points", never "pts"; times as "8:00 PM"; no codes ("T2", "VS", letters for faces); "Ep 6" until the user chooses.' },
  { id: 'why', name: 'Every number opens its why', say: 'Every number at the card and expander sizes is a 44px target opening why it scored, for that person and that episode.' },
  { id: 'marks', name: 'One mark a card', say: 'At most one mark on a card, in this order: double points tonight, the cut, extras left, captain.' },
  { id: 'sealed', name: 'Sealed picks', say: "Others' picks show as made, at the lock or never, as the game says; secret roles at the end." },
  { id: 'watcher', name: 'Watchers', say: 'On the couch, playing none of it: who leads, the night\'s best, Join; nobody ringed.' },
  { id: 'span', name: 'Span', say: 'A game over some episodes says its end ("Ep 3 to 8 · 2 left") and leaves when it ends.' },
  { id: 'yours', name: 'Yours is white', say: 'One mark for yours at every size; yellow only for the one move.' },
];

// Real renders at 390 with real pictures that the grid shows (paths under .ui-atlas/stories; private, never committed).
const FRAMES = [
  { file: "games-after3/g-alex/12-lineup-standings.png", view: "page", state: "mid", module: "points-race", game: "Lineup League (Weekly Lineup)", say: "Standings: bars and the season grid, no line graph yet (L2)." },
  { file: "games-after3/g-alex/10-lineup-scores.png", view: "page", state: "mid", module: "bench-left", game: "Lineup League", say: "Scores: everyone's starters; only your bench (\"Ori +2 on your bench\")." },
  { file: "games-after3/g-alex/15-pool.png", view: "page", state: "mid", module: "pool-pick", game: "Pool Party (Survival Pool)", say: "The pick as faces by tribe, used ones dimmed." },
  { file: "game-types/after/before-alex/page-W1.png", view: "page", state: "before", module: "before-start", game: "Lineup League, as alex", say: "Before the start: the plate says \"Starts with Ep 6 · Wed 8:00 PM\" with who's in; the whole lineup in the first view." },
  { file: "game-types/after/before-alex/board.png", view: "tonight", state: "before", module: "before-start", game: "All three, as alex", say: "Tonight's cards before the start: \"Starts Ep 6 · 4 playing\", who's in, no place." },
  { file: "game-types/after/before-casey/board.png", view: "tonight", state: "before", module: "before-start", game: "All three, as casey (a watcher)", say: "A watcher's cards: Join where the place would be (Ask to join where the game asks)." },
  { file: "game-types/after/mid-alex/board.png", view: "tonight", state: "mid", module: "points-race", game: "Couch Cup, Lineup League, Pool Party, as alex", say: "Tonight's cards: the place chip, the gap in words, your people; the dot on the two that need a move (a replacement and a pick)." },
  { file: "game-types/after/mid-alex/open-W1.png", view: "tonight", state: "mid", module: "lineup", game: "Lineup League, opened", say: "Opened: who's set for Ep 6 (ticked faces), the standings after Ep 5, the episode's plays." },
  { file: "game-types/after/mid-alex/wa.png", view: "wa", state: "mid", module: "team-roster", game: "The watch along, as alex", say: "Chips with places; the row one fact and your people tonight." },
  { file: "game-types/after/mid-alex/door-W1.png", view: "door", state: "mid", module: "points-race", game: "Lineup League's door", say: "The door: the standings and compare, whole numbers (\"22\")." },
  { file: "game-types/after/mid-alex/games.png", view: "games", state: "mid", module: "points-race", game: "Home's Games sheet", say: "A row a game: the move or the gap in words, the place chip." },
  { file: "game-types/after/mid-alex/home.png", view: "home", state: "mid", module: "claims", game: "Couch Cup", say: "The plate: the move first (\"Replace Carter\")." },
  { file: "game-types/after/mid-held-alex/home.png", view: "home", state: "mid", module: "points-race", game: "Every game, held", say: "Results held: \"Reveal the results · 4 games · every game at once\", nothing more." },
  { file: "game-types/after/mid-held-alex/beats-4.png", view: "reveal", state: "mid", module: "points-race", game: "Lineup League's slide", say: "The reveal's slide a game: \"Still tied 2nd\", your starters, the ladder." },
  { file: "game-types/after/mid-held-alex/beats-5.png", view: "reveal", state: "mid", module: "streak", game: "Pool Party's slide", say: "\"Ori survived · 5 in a row\"." },
  { file: "game-types/after/final-alex/life-W1.png", view: "page", state: "final", module: "finale-card", game: "Lineup League", say: "The finale card: what it hangs on, no guess." },
  { file: "game-types/after/final-alex/board.png", view: "tonight", state: "final", module: "finale-card", game: "All three, as alex", say: "\"Finale next · 6 points ahead of Jordan\"." },
  { file: "game-types/after/end-alex/life-W1.png", view: "page", state: "end", module: "end-card", game: "Lineup League", say: "The end card: \"Jordan won\", the podium; Final's ladder in words." },
  { file: "game-types/after/end-alex/life-W1-2.png", view: "page", state: "end", module: "points-race", game: "Lineup League", say: "Your season: the race graph (RaceChart), yours the white line." },
  { file: "game-types/after/end-alex/board.png", view: "tonight", state: "end", module: "end-card", game: "All three, as alex", say: "\"You won\" with the podium." },
  { file: "game-types/after/end-casey/board.png", view: "tonight", state: "end", module: "end-card", game: "All three, as casey", say: "A watcher keeps the ended games until they're archived: \"Alex won\"." },
  { file: "game-types/after/end-alex/home.png", view: "home", state: "end", module: "end-card", game: "Couch Cup", say: "The champion plate: \"You won Couch Cup\", closable." },
  { file: "game-types/after/archived-alex/page-W1.png", view: "page", state: "archived", module: "archived", game: "Lineup League", say: "Archived: \"Ended Episode 13\", read only." },
  { file: "game-types/after/archived-alex/games.png", view: "games", state: "archived", module: "archived", game: "Home's Games sheet", say: "The Archive group: \"Archive · 3 games\"." },
  { file: "census/s-alex/19-matchup-final.png", view: "page", state: "end", module: "slate", game: "Bills at Chiefs (Call it)", say: "A sports game at its final." },
];

// The witness games the coverage plan shoots (docs/PLAN-game-types.md, "The coverage plan"): real games made through Start a game's
// bases or the sports defaults, played on the real engine, each shot on every view. Tier 1 gets every view in every state; tier 2
// the page in every state and every glance view at mid-season and the end; tier 3 every view at mid-season and the page in every
// state. Every module appears in at least one witness (the check says which don't), so every module meets every view.
const WITNESSES = [
  { id: 'W1', tier: 1, lane: 'L2', base: 'fantasy', name: 'Weekly Lineup', why: "The couch's Lineup League; the most played", modules: ['lineup', 'bench-left', 'points-race', 'point-why', 'ownership', 'player-scoring'] },
  { id: 'W2', tier: 1, lane: 'L4', base: 'pool', name: 'Survival Pool', why: "The couch's Pool Party", modules: ['pool-pick', 'streak', 'used'] },
  { id: 'W3', tier: 1, lane: 'L3', base: 'outlast', name: 'Outlast (snake draft)', why: "The couch's Couch Cup", modules: ['draft-board', 'team-roster', 'points-race', 'season-calls', 'events'] },
  { id: 'W4', tier: 1, lane: 'L2', base: 'h2h', name: 'Head to head, five of us (a bye), playoffs', why: "The user's first ask; the sports Season league's shape", modules: ['head-to-head', 'lineup', 'bench-left', 'cut-line'] },
  { id: 'S1', tier: 1, lane: 'L6', base: 'pickem', name: "NFL week Pick'em", why: 'Sports, shortest first: the week', modules: ['slate', 'answers'] },
  { id: 'S2', tier: 1, lane: 'L6', base: 'call it', name: 'Call it on one game (side, total, leaders)', why: 'Sports, shortest first: one game', modules: ['live-line', 'answers'] },
  { id: 'W5', tier: 2, lane: 'L3', base: 'bestball + auction', name: 'Best Ball, auction draft, waivers', why: "Start a game's third fantasy lead", modules: ['best-ball', 'budget', 'draft-board', 'claims'] },
  { id: 'W6', tier: 2, lane: 'L4', base: 'picks', name: 'Weekly Picks, first and finale double', why: "Start a game's second pools lead", modules: ['fresh-picks', 'multipliers'] },
  { id: 'W7', tier: 2, lane: 'L4', base: 'lives', name: 'Pool with 3 lives, buyback, mulligan, second pick', why: "Start a game's third pools lead", modules: ['still-in', 'extras', 'pool-pick'] },
  { id: 'W8', tier: 2, lane: 'L5', base: 'sheet', name: 'Prediction Sheet, only-right and majority', why: "Start a game's predict lead", modules: ['answers', 'payoff'] },
  { id: 'W9', tier: 2, lane: 'L5', base: 'seasonpred + bootorder', name: 'Season predictions, boot order', why: "Start a game's predict lead", modules: ['season-calls', 'live-line'] },
  { id: 'W10', tier: 2, lane: 'L5', base: 'calls', name: 'Weekly Calls', why: "The wizard's seventh base; the watch along's Calls", modules: ['live-calls'] },
  { id: 'W11', tier: 2, lane: 'L5', base: 'bingo', name: 'Weekly Bingo', why: "Start a game's quiz lead", modules: ['bingo'] },
  { id: 'W12', tier: 2, lane: 'L5', base: 'bank + parlay + double + pot', name: 'Bets: bank, parlay, double or nothing, rollover', why: "Start a game's bets lead", modules: ['bank', 'payoff'] },
  { id: 'S3', tier: 2, lane: 'L6', base: 'season', name: 'NFL Season league (snake, starters, head to head, waivers)', why: 'The sports default every sport offers', modules: ['head-to-head', 'lineup', 'claims', 'draft-board', 'point-why'] },
  { id: 'S4', tier: 2, lane: 'L6', base: 'categories, roto', name: 'NBA categories and MLB roto', why: 'Sports only', modules: ['categories'] },
  { id: 'S5', tier: 2, lane: 'L6', base: 'squares', name: 'NFL squares', why: 'Sports, one game', modules: ['squares'] },
  { id: 'W13', tier: 3, lane: 'L5', base: 'confidence', name: 'Confidence with a spread', why: 'Pairwise', modules: ['stakes'] },
  { id: 'W14', tier: 3, lane: 'L3', base: 'race + twist + traitors + bounty', name: 'Race to 100, top twist, secret roles, bounty', why: 'Pairwise', modules: ['race', 'events'] },
  { id: 'W15', tier: 3, lane: 'L2', base: 'objectives + teams + reverse', name: 'Weeks won, couch teams, objectives, lowest wins', why: 'Pairwise', modules: ['weeks-won', 'teams', 'objectives'] },
  { id: 'W16', tier: 3, lane: 'L4', base: 'coop', name: 'Together (co-op)', why: 'Pairwise', modules: ['co-op'] },
  { id: 'W17', tier: 3, lane: 'L3', base: 'guillotine + redraft', name: 'Guillotine with the cut, then a redraft stage', why: 'Pairwise', modules: ['cut-line', 'still-in', 'stages', 'draft-board'] },
  { id: 'W18', tier: 3, lane: 'L3', base: 'market', name: 'Market (worth)', why: 'Pairwise', modules: ['worth'] },
  { id: 'W19', tier: 3, lane: 'L5', base: 'bingotrivia', name: 'Bingo then trivia, in stages', why: 'Pairwise', modules: ['stages', 'trivia', 'bingo'] },
  { id: 'W20', tier: 3, lane: 'L2', base: 'fantasy + group-slot + captain', name: 'Lineup with tribe slots and a captain', why: 'Pairwise', modules: ['group-slots', 'captain', 'lineup'] },
  { id: 'S6', tier: 3, lane: 'L6', base: 'bestBall, short', name: 'NFL best ball and a game-night draft', why: 'Pairwise', modules: ['best-ball', 'draft-board'] },
  { id: 'S7', tier: 3, lane: 'L6', base: 'pickAFew', name: 'Pick a few (players by a stat)', why: 'Pairwise', modules: ['fresh-picks', 'live-line'] },
  { id: 'S8', tier: 3, lane: 'L6', base: 'bracket', name: 'Tennis bracket', why: 'Pairwise', modules: ['bracket'] },
  { id: 'S9', tier: 3, lane: 'L6', base: 'season (golf)', name: 'Golf season by place', why: 'Pairwise', modules: ['points-race', 'point-why'] },
];

// Sideways swiping, judged per place (the user, 2026-12-19 ~11:05 PM, relayed: "I'm open to horizontal swipe scrolling if it's clear
// that that ability is there. Only if you conclude it's a valuable option"). Only where the ability is plain to see: the next card
// peeking at the edge, a pager or dots, arrows; never a hidden gesture. verdict: 'yes' (worth building), 'try' (the lane builds it
// beside today's and the check picks), 'keep' (already sideways; keep its peek), 'no' (and why).
const SWIPE = [
  { view: 'wa', where: "The watch along's overview: one card a game", verdict: 'try', why: "The chips stay as its pager (each chip the lead's chip: \"2nd\", \"Up 3\", \"2 lives\"), tapped or swiped, and the card under them swipes between your games with the next one peeking; Calls stays pinned. A pager of dots would hide your other games' standing, which is the overview's whole job. Lane 1 builds it beside today's chips and row, and the user picks on real renders." },
  { view: 'wa', where: 'The cast rail and the field', verdict: 'keep', why: 'Already sideways; a cut-off face at the edge says there is more. Keep the peek at every count.' },
  { view: 'page', where: "Scores' episode and head to head's weeks", verdict: 'yes', why: "The ‹ Ep 5 › arrows make it plain; a swipe moving between episodes or weeks is what the arrows promise. The data lover pages a season quickly." },
  { view: 'page', where: 'The pill tabs', verdict: 'no', why: 'The season grid, the cast rail and the line graph scroll sideways inside the tabs; a page swipe would fight them, and fantasy apps keep tabs as taps.' },
  { view: 'end', where: 'The win or end card', verdict: 'yes', why: 'On the page and its sheet: three cards with dots (the podium, your season on the line graph, the season\'s bests), the first always naming the winner and your finish so the dots hide nothing; motion-rich (the user picks motion over calm when close). In the reveal they are three slides, never a carousel inside a deck that already swipes.' },
  { view: 'reveal', where: "The reveal's slides", verdict: 'keep', why: 'Already paged with its progress marks; a swipe is the same as a tap.' },
  { view: 'home', where: "Home's hero plate", verdict: 'no', why: 'A carousel hides the second move; the plate says the first and "Also Pool Party and 1 more" opens the rest.' },
  { view: 'home', where: "Home's score strip", verdict: 'keep', why: 'Already sideways with a game peeking.' },
  { view: 'games', where: "The Games sheet's rows and matchups", verdict: 'no', why: 'A list scans faster than pages when you have many games; the strip already pages matchups.' },
  { view: 'tonight', where: "Tonight's cards", verdict: 'no', why: 'Stacked so every game shows at once; opening in place is the expander.' },
  { view: 'door', where: "The watch along's door", verdict: 'no', why: "One game's card; swiping to the next game is the overview's job." },
  { view: 'bell', where: 'The bell', verdict: 'no', why: 'A list of lines.' },
];

module.exports = { STATES, VIEWS, GROUPS, MODULES, RULES_ONLY, RULES, FRAMES, WITNESSES, SWIPE };
