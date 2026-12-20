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
// Statuses as of 2026-12-19 (commit 8c5dd892), from the planning session's inventory of the code; a lane changes a letter only with
// a frame that shows it (the `frames` list), never from the code alone.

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
    s: V('B-PPBP', 'M-PPP-', 'M-PPM-', 'M-BPM-', 'P-PPPP', 'M-PPM-', 'M-PMM-', '--PPP-'),
    notes: ['Tonight\'s board says ties as "T2" and "T1" and rings you in yellow (the old mark), so its cells are partly built for every kind.', 'The line graph exists only on the Final tab (league-moments.tsx:541); Standings during the season has bars and the grid (BACKLOG 575 designs the line).', "The watch along's chip ranks a lineup game by tonight's points, not the season's (live-games.ts:104-113)."],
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
    s: V('B-PPBP', 'M-PPP-', 'M-BPM-', 'M-PPM-', 'P-PPPP', 'M-PPM-', 'M-PMM-', '--BBB-'),
    notes: ['No streak chart anywhere; the ladder and the pick grid are built (piece 6).'],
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
    s: V('M-PPPP', 'M-PPP-', 'M-MMM-', 'M-PMM-', 'M-PPPP', 'M-PMM-', 'M-MMM-', '--MMM-'),
    notes: ['Lane 6 part 16 (S3): the bell\'s week result witnessed on the taped season (sports-push-check.js --run=nfl-couch-own): held "Week 17\'s result is ready", shown "Week 17 · You won the championship" over "Fantasy football · beat Forgetter · 156.6 to 116.3"; a playoff round "playoffs round 1", never the seed\'s place (results\' h2h.final). Own pace: a seat behind the week is never told it (BACKLOG 590\'s part 16 note).', 'Built: this week\'s opponent, W–L, the Matchup tab (league-page.tsx:869, 1738). Missing: the season schedule, a bracket, the watch along\'s opponent line (BACKLOG 572.2), W/L in the reveal.'],
  },
  {
    id: 'categories', group: 'lead', name: 'Categories and roto',
    on: ['main:categories', 'rank:categories', 'rank:roto', 'dial:rank.by=categories', 'dial:rank.by=roto'],
    G: '"2nd · beat Cy · took 8 of 9" (live, once a live week is scored: "Winning 5 of 9 against Riley") · roto "3rd · 4 roto points behind Cy"',
    chip: '"2nd" (the place; the fact beside it "Beat Cy · took 8 of 9") · roto "3rd"', watcher: '"Ann leads · 21 categories won, 15 lost" · roto "Ann leads · 1 roto point ahead of Cy"',
    C: 'A strip of the categories, a cell each: won, lost or tied, yours white',
    E: 'A two-sided bar a category (the shared split bar), each side\'s number at its end',
    F: 'The categories table (units, which way is better, rates), roto\'s ranks a category and their sum',
    grandma: '"You\'re winning 5 of 9."',
    lover: 'Every category\'s value, unit and margin; roto points by category.',
    s: V('B-BMMM', 'M-DMM-', 'M-MMM-', 'M-MMM-', 'B-BMMM', 'M-BMM-', 'M-BBB-', '--MMM-'),
    notes: [`Lane 6 part 15 (S3, S4): the bell's week result (game-push.ts weekResultPush, game-pushes.ts tellWeek from the hourly job): "Week 4 · You beat Cy" over "Couch Cup · you took 8 of 9 categories · you're 2nd", roto "Week 4 · You're 3rd", the last week "Couch Cup is over", held "Week 4's result is ready"; witnessed on S4's world, the end unit-tested; S3's by points unit-tested (the redesign world's season league never drafts).`, `Lane 6 part 13 (S4): the glance views (game-glance.ts catsWords; results.ts catsOf): Home's Games sheet row and sports row, the league's Games tab card say "2nd · beat Cy · took 8 of 9" and roto "3rd · 4 roto points behind Cy"; the page before anything's played (no record, no empty rows). The bell's week-result line for a season game is designed (l6-p13-s4-glance-shape.md), not built (S3's too); the end and archived aren't reachable in the bench world (unit-tested).`, `Lane 6 part 12 (S4): the page's categories card (sports/categories.tsx): head to head's "You took 8 of 9 against Cy" over the strip, Every category's two-sided bars; roto's place and roto points over your points by category, Every category's table. The glance views (G "Winning 5 of 9") are next.`],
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
    s: V('M-PMPP', 'M-PPP-', 'M-MMM-', 'M-PMM-', 'M-PPPP', 'M-MMM-', 'M-MMM-', '--MMM-'),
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
    s: V('P-MMMM', 'M-MMM-', 'M-MMM-', 'M-MMM-', 'M-MMMM', 'M-MMM-', 'M-MMM-', '--MMM-'),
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
    s: V('B-BBPP', 'M-PPP-', 'M-BBM-', 'M-PPM-', 'P-PPPP', 'B-BBM-', 'P-PPM-', '--PPM-'),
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
    s: V('--DDPM', '--MMM-', '--PPM-', '--MMM-', '--MMMM', '--MMM-', '--MMM-', '--MMM-'),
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
    s: V('P-BBBP', 'M-PPP-', 'M-BBM-', 'M-PPM-', 'P-PPPP', 'M-PPM-', 'M-PPM-', '--BBB-'),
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
    s: V('B-BBBP', 'M-PPP-', 'M-BBM-', 'M-PPM-', 'P-PPPP', 'B-BBM-', 'P-PPM-', '--BBB-'),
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
    s: V('--PPPM', '--MM--', '------', '--MM--', '------', '------', '------', '--MM--'),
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
    s: V('--PPPM', '--BM--', '--BB--', '--MM--', '--BM--', '--BM--', '--MM--', '--MM--'),
    notes: ['Built on the sports watch along only (sports/watch-yours.tsx:84-168).'],
  },
  {
    id: 'slate', group: 'answers', name: 'A slate of games',
    on: ['main:slate', 'dial:closes=daily', 'dial:closes=weekly', 'dial:closes=game'],
    G: '"5 of 8 picked · next locks 1:00 PM"', C: 'Matchup heads with your pick', E: 'The week\'s slate, results as they land', F: 'Piece 2\'s slate: heads, the couch\'s picks, standings, what must happen',
    grandma: 'Tap who wins.', lover: 'Each game\'s split, projections, the week\'s math.',
    s: V('B-BBBM', '--BD--', '--PP--', '--MM--', 'P-BPMM', 'B-BBM-', 'P-PPM-', '--MM--'),
    notes: [`Lane 6: a sport's Tonight is its league's Games tab (a sport has no Tonight: night.tsx leaves one-game games out); its rows, Home's Games sheet and Home's sports rows say a week in lib/sports/game-glance.ts's words ("3 results hidden", "Tied 2nd · 1 point behind Jordan", "You won · 5 of 7 right").`],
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
    s: V('B-BMBM', '--DD--', '--MM--', '--MM--', 'B-BMMM', '--MM--', '--BB--', '--MM--'),
    notes: [`Lane 6 part 15 (S5): the live glance "On your square · 7–3" (beside a matchup's picks "· on your square"; never counted as a pick); the bell: the final to everyone ("Bills at Chiefs · You won 3 points", held "Bills at Chiefs is over"), a pay to its winner who sees the score ("Bills at Chiefs · Your square won the half", within the hour: unwitnessed mid-game); the plate "Take squares · the score's last digits win" with faces in one row.`, `Lane 6 part 14 (S5, sports): the page's board (sports/squares.tsx): taking squares before kickoff, the digits, the pays as tiles, the live square, who has what; held, the board and no points. The Games row's move "Take your squares" and "6 squares · digits at kickoff". The live glance ("Your square 7–3 · pays at halftime") and the bell are left (BACKLOG 590).`],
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
    s: V('--PPPM', '--MM--', '--MM--', '--MM--', '--MM--', '--PP--', '--MM--', '--MM--'),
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
    s: V('--PPPM', '--MM--', '--MM--', '--MM--', '--MM--', '--MM--', '--MM--', '--MM--'),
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
    s: V('P-----', 'M-----', 'M-----', 'M-----', 'P-----', 'P-----', 'P-----', '------'),
    notes: ['Only pools and lineup games hide places before the start; Tonight shows a place (and "0 of 0 still in") for a game not started.'],
  },
  {
    id: 'draft-card', group: 'life', name: 'The draft card',
    on: [],
    G: '"Your turn" · "Draft Sun 7:00 PM"', C: 'The clock, whose turn, your next pick', E: 'The last picks', F: 'The Draft and Board tabs',
    grandma: 'It\'s your turn.', lover: 'Who\'s left, by projection.',
    s: V('-B----', '-M----', '------', '------', '-P----', '-B----', '-P----', '------'),
  },
  {
    id: 'finale-card', group: 'life', name: 'The finale card',
    on: [],
    G: '"You win if Jenna wins"', C: 'What must happen for you to win, in one sentence with the faces it hangs on', E: 'Every scenario for everyone', F: 'The finale panel',
    grandma: 'One sentence: what you need.', lover: 'Every path to the win.',
    s: V('---P--', '---M--', '---M--', '---M--', '---M--', '---P--', '---M--', '---B--'),
    notes: ['FinalePanel (league-moments.tsx:63) on the page; no finale state on the plate, header, Tonight or the glance views.'],
  },
  {
    id: 'end-card', group: 'life', name: 'The win / end card',
    on: [],
    G: 'After your reveal only: "You won" · "You and Riley tied for 1st" · "Riley won · you were 2nd"', C: 'The podium (three faces), your finish, your season in one number', E: 'The season\'s line graph and its bests (best week, best pick, most left on the bench)', F: 'The Final tab',
    grandma: 'Who won and where you finished.', lover: 'The whole season\'s graph and records.',
    s: V('----B-', '----P-', '----M-', '----M-', '----P-', '----M-', '----M-', '----P-'),
    notes: ['No push, bell line or Home plate says a game ended or that you won; the reveal\'s "You won" shows only inside its table slide (reveal.tsx:474).'],
  },
  {
    id: 'archived', group: 'life', name: 'The archived look-in',
    on: [],
    G: '"Ended Ep 12 · Riley won · you were 2nd"', C: 'The podium and your finish', E: 'The season graph', F: 'The Final page read-only, with the record',
    grandma: 'Who won, back then.', lover: 'The record kept whole.',
    s: V('-----P', '------', '------', '------', '-----P', '------', '------', '------'),
    notes: ['The same Final page; a watcher on an ended game gets Join (league-page.tsx:106, 171). Tonight doesn\'t filter archived games out.'],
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
  { file: 'games-after3/g-alex/12-lineup-standings.png', view: 'page', state: 'mid', module: 'points-race', game: 'Lineup League (Weekly Lineup)', say: 'Standings: bars and the season grid, no line graph yet.' },
  { file: 'games-after3/g-alex/10-lineup-scores.png', view: 'page', state: 'mid', module: 'bench-left', game: 'Lineup League', say: 'Scores: everyone\'s starters; only your bench ("Ori +2 on your bench").' },
  { file: 'games-after3/g-alex/15-pool.png', view: 'page', state: 'mid', module: 'pool-pick', game: 'Pool Party (Survival Pool)', say: 'The pick as faces by tribe, used ones dimmed.' },
  { file: 'games-after3/g-alex/04-lineup.png', view: 'page', state: 'mid', module: 'lineup', game: 'Lineup League', say: 'My team: Swap and Start in place.' },
  { file: 'home-after/h-alex/10-show-down.png', view: 'tonight', state: 'mid', module: 'points-race', game: 'Couch Cup, Lineup League, Pool Party', say: 'Your games after Ep 5: a rail each and your place, but ties still read "T2" and "T1" and you are ringed in yellow (the old mark); the pool\'s row is the only one saying its kind ("Stayed").' },
  { file: 'games-after3/g-alex/03-games-tab.png', view: 'games', state: 'mid', module: 'points-race', game: "Couch Cup (Outlast), the show's Games tab", say: 'The card\'s rail and "1st · 2 pts ahead of Jordan"; its kind still the old two words ("draft · how far yours go").' },
  { file: 'wa-overview-after/l-alex/03-show3.png', view: 'wa', state: 'mid', module: 'team-roster', game: 'Couch Cup, Lineup League, Pool Party', say: 'Chips with places; the row "2 of 4 still in".' },
  { file: 'wa-overview-after/l-alex/07-lineup-door.png', view: 'door', state: 'mid', module: 'points-race', game: 'Lineup League', say: 'The door: tonight\'s card ("1st of 4" still there).' },
  { file: 'home-after/h-alex/04-games.png', view: 'games', state: 'mid', module: 'points-race', game: 'Your games', say: 'Rows: the move or faces and "Tied 2nd"; nothing says the kind.' },
  { file: 'home-after/h-alex/01-home.png', view: 'home', state: 'mid', module: 'pool-pick', game: 'Couch Cup', say: 'The plate: the move first ("Replace Carter").' },
  { file: 'home-after/h-alex/07-bell.png', view: 'bell', state: 'mid', module: 'before-start', game: 'Pick\'em', say: 'The bell: one generic line a notice.' },
  { file: 'census/s-alex/07-reveal.png', view: 'reveal', state: 'mid', module: 'points-race', game: 'Every game', say: "The reveal's opener; each game's slide follows." },
  { file: 'census/s-alex/19-matchup-final.png', view: 'page', state: 'end', module: 'slate', game: 'Bills at Chiefs (Call it)', say: 'A sports game at its final.' },
  // Lane 6 (sports), 2026-12-20: redesign-map-world.js's football week, sports-types-shots.js --label=after.
  { file: 'game-types-sports/after/alex/league-whole.png', view: 'tonight', state: 'mid', module: 'live-line', game: `S2 Call it, Eagles at Jets (the league's Games tab)`, say: `Each pick says itself and stands held: "Your pick: Eagles · score hidden", "Your pick: Over 41.5 · score hidden"; "Live now" gone.` },
  { file: 'game-types-sports/after/alex/league-whole.png', view: 'tonight', state: 'mid', module: 'slate', game: `S1 Pick'em · Week 12`, say: `The week's line: "2 results hidden" (no tally or place while one is held).` },
  { file: 'game-types-sports/after/alex/games.png', view: 'games', state: 'mid', module: 'slate', game: `S1 This week's picks, Bills at Chiefs`, say: `Logos for the stadium photo; "3 results hidden"; a matchup's picks as "5 picks · results hidden"; a due row its move.` },
  { file: 'game-types-sports/after/alex/games.png', view: 'games', state: 'mid', module: 'live-line', game: `S2 Bills at Chiefs`, say: `The matchup's picks in one line.` },
  { file: 'game-types-sports/after/alex/home-whole.png', view: 'home', state: 'mid', module: 'live-line', game: `S2 Eagles at Jets, Bills at Chiefs`, say: `Home's sports rows: one a matchup ("5 picks · score hidden"), the week a row.` },
  // Lane 6 part 12 (S4): sports-cats-world.js (the explorer's runtime on the real routes), sports-types-shots.js --label=s4-after.
  { file: 'game-types-sports/s4-after/h2h-bo/page-S4-open.png', view: 'page', state: 'mid', module: 'categories', game: 'S4 NBA head to head by categories (bo, caught up)', say: `"You took 8 of 9 against Cy" over the strip (a white rule over yours); Every category as two-sided bars, "lower wins" on TO.` },
  { file: 'game-types-sports/s4-after/roto-bo/page-S4-open.png', view: 'page', state: 'mid', module: 'categories', game: 'S4 MLB roto (bo)', say: `"3rd · 17 roto points · 4 behind Cy" over your points by category; Every category as everyone's table with the points each value earned.` },
  // Lane 6 part 13 (S4's glances): sports-cats-world.js (--shown=bo, a world before anything's played with --completed=0 --link=...).
  { file: 'game-types-sports/p13-batch/h2h-bo/games.png', view: 'games', state: 'mid', module: 'categories', game: 'S4 NBA head to head by categories (bo, scores shown)', say: `"2nd" set big beside "Beat Cy · took 8 of 9".` },
  { file: 'game-types-sports/p13-batch/roto-bo/games.png', view: 'games', state: 'mid', module: 'categories', game: 'S4 MLB roto (bo, scores shown)', say: `"3rd" beside "4 roto points behind Cy".` },
  { file: 'game-types-sports/p13-batch/h2h-bo/home.png', view: 'home', state: 'mid', module: 'categories', game: 'S4 NBA head to head by categories (bo)', say: `Home's sports row: "2nd · beat Cy · took 8 of 9".` },
  { file: 'game-types-sports/p13-batch-before/h2h-bo/games.png', view: 'games', state: 'before', module: 'categories', game: 'S4 NBA head to head, nothing played (bo)', say: `"Set your lineup · locks Mon 9:12 AM".` },
  { file: 'game-types-sports/p13-batch-before/h2h-bo/page-S4.png', view: 'page', state: 'before', module: 'categories', game: 'S4 NBA head to head, nothing played (bo)', say: `The head without a record, the lineup move; no empty lineup rows.` },
  // Lane 6 part 14 (S5): redesign-map-world.js --squares, sports-types-shots.js --label=p14-batch.
  { file: 'game-types-sports/p14-batch/alex/page-S5-before.png', view: 'page', state: 'before', module: 'squares', game: 'S5 NFL squares, Cowboys at Giants to come (alex, none yet)', say: `"Take your squares · Locks at kickoff", the pays, the board to tap.` },
  { file: 'game-types-sports/p14-batch/riley/page-S5-live-whole.png', view: 'page', state: 'mid', module: 'squares', game: 'S5 NFL squares, Eagles at Jets live (riley, shown)', say: `"On Sam's square · 7–3", the live square filled red.` },
  { file: 'game-types-sports/p14-batch/alex/page-S5-final-whole.png', view: 'page', state: 'mid', module: 'squares', game: 'S5 NFL squares, Bills at Chiefs final (alex, held)', say: `"Your 22 squares · The points show with the score", the board and digits.` },
  { file: 'game-types-sports/p14-batch-shown/alex/page-S5-final-whole.png', view: 'page', state: 'end', module: 'squares', game: 'S5 NFL squares, Bills at Chiefs final (alex, shown)', say: `"You won the half · 1 point", the Half tile under the white rule.` },
  { file: 'game-types-sports/p14-batch/alex/games.png', view: 'games', state: 'before', module: 'squares', game: 'S5 NFL squares (alex, none yet)', say: `"Take your squares · locks Wed 1:00 PM" with the needs-you dot.` },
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
