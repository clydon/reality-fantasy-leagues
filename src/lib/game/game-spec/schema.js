// The game spec's schema (docs/PLAN-start-a-game-gpt.md, "The game spec", step A1): what a game *is*, as data. One schema
// for shows and sports. What can happen on the show (the rulebook's moments) or in the sport (the Sport classes of
// docs/PLAN-sports-live.md, on the `sports` branch) it only refers to, by id or stat key.
//
//   { spec: 1, preset, span, pool, get, count, score, rank, ask, closes, extras }
//
//   preset   the preset it started from (its name, Play it again), or null
//   span     { from, to }: episodes of the season; to null = the season's end. from is an episode number, or a phase of
//            the season's rulebook (A3): { phase } while the game waits for it to start, { phase, at } once data says
//            where it does (at: the episode it plays from). The phase stays: its words, Game settings, Play it again. A12 part 1:
//            to can be a phase too, the game ending before it starts ("before the merge"): { phase } while that's unknown (it
//            runs on), { phase, at } once data says where the phase starts (at: the episode before it, the game's last), settled
//            as a start at a phase is (state-logic.js RosterLogic.settleStart), so a game to a phase and one from it meet
//   pool     { of: 'cast', where }: who can be picked. where { stillIn: true } (today: nobody gone before the start);
//            G3 part 3b, a sport's: { teams: [ESPN team ids] } (one team's players, or a few teams'), { positions: [group keys] }
//            (the sport's position groups, ctx.positions: soccer's GK, DEF, MID, FWD), or both (a team's guards), stillIn beside
//            them or not (the same: nobody gone is offered anyway); only a draft or a pick picks from it (state-logic.js
//            PoolLogic, poolFilter); later: { group: id }
//   get      how you get yours. { by: 'draft', each, order: snake | blind, own: exclusive | shared, groups? } (the order follows
//            the ownership today: exclusive drafts snake, shared drafts blind. A10 part 1's groups: { slots: 1 | 2, own:
//            shared | exclusive, swap, fallback: void | carry-on, points: mean | sum }, group slots beside a draft scored by
//            moments: a slot holds a pair or a team the show forms, picked after the episode that showed it, riding with it
//            while it lasts and dropping when it changes, GroupSlotLogic in state-logic.js. A10 part 3: order 'draw', names out of
//            a hat: nobody picks, the engine deals each team `each` at random when the draft starts, seeded and recorded, exclusive
//            (nobody shares) or shared (each team drawn on its own), DrawLogic; across: { of: group | gender, then: keep }, a
//            draft spread across the cast's groups as the data has them when it drafts (one from each tribe: no more than
//            ceil(each / groups) from one, and at least floor(each / groups) from each while it has someone to take; a show not
//            divided then drafts plainly, and the spread never blocks a draft: SpreadLogic), each castaway yours wherever they
//            go after it (then: keep, the fallback for a swap or the merge). A10 part 4: keep { each, from, cost, fallback },
//            keepers across seasons: a game that continues `from` (the couch's game on an earlier season of the show, a league
//            id), each person keeping up to `each` of their team there who are on this season's cast as the data records it
//            (named before the draft; someone not back can't be kept, and their place goes to the draft), kept before the
//            draft and the draft filling the rest, whatever its kind; cost place (a place on the team, nothing else: a snake
//            passes over a full team, so your last rounds go) | round (a snake's earliest rounds: you sit out one for each)
//            | price (their price at the draft, from a budget the data prices: a salary cap or a stock market); fallback best
//            (someone who names nobody keeps their best who are back) | none: KeeperLogic). Step 2.4 (docs/PLAN-sports-ready.md):
//            ir { n, takes, healthy? }, injured reserve: n places (1 to MAX_IR) outside the roster's count, each for someone their
//            roster lists as one of `takes` (a sport's injury codes: the NFL's IR, O, PUP), who never starts or scores while there;
//            healthy blocks (the default: someone healthy left there blocks their seat's adds) | stays: IrLogic
//            | { by: 'pick', each: 1, repeat: 'cycle',
//            second? } (one an episode, nobody again until everyone still in is used, never twice running. A10 part 2's second:
//            { fallback: void | counts }, a second pick beside the first, open every episode, that counts on a night two or more
//            go home: nothing at a lock says a night is a double, only its results do; on a night only one goes, void (no
//            points either way) or counts (scored like the first). A11 part 2: repeat 'never', nobody picked twice in the game
//            (a second pick that counted included), and its fallback for a night you've picked everyone still in: miss (it's a
//            missed pick: the streak breaks and, with lives, it costs one) | skip (nothing counts that night for you: no
//            points, no life lost, the streak holds)) | { by: 'card' }
//            (bingo) | { by: 'none' }; sports: { by: 'squares', grid?, take?, each? } (L4 part 2: a grid of a team game's two
//            scores' last digits, the first side's down the rows and the second's across, 10 by 10 or 5 by 5 (grid: 10, the
//            default, or 5); everyone picks their squares before it starts (take 'pick', the default, up to `each`: first come,
//            a square one person's) or is dealt them at random (take 'deal': `each` each, else as many as go round evenly); the
//            digits drawn at random onto the rows and columns at the lock, after everyone has theirs; nothing counts but the
//            squares (count null): squaresProblems, sequence/squares.js)
//   count    what of yours counts each episode: { start: n } (your lineup) | { all: true } | { pick: true } | { best: n }
//            (A9 part 2: best ball, your best n each episode, no lineups; shows and sports) | null (nothing held)
//   score    { by: 'moments', points, captain?, times? } (points: moment id -> points over the rulebook's own; null = its
//            own. A9 part 2: captain { times, rest?, from? }, a lineup's captain (1186: or anyone's on best ball's team), your first pick
//            playing that episode until you name one, whose points
//            multiply; times [{ times, episode | from (to) | phase | finale }], an episode, a run of them, a phase of the
//            season or its finale whose points multiply: "double in the finale", "the first three count triple"; C3's
//            multiply [{ times, joined, then?, per? }], a draft's (a lineup, best ball or an Outlast) multiplier on how a holding
//            joined your team: drafted, a pickup, a replacement (for someone gone) or a swap (for someone still in), times a
//            number, or a list for the Nth (per team or per slot; past the list the last again, or on by its last step), on
//            what each one earns while it's yours: "replacements score half, the second a quarter")
//            | { by: 'place', reverse?, multiply? } (Outlast: 1, plus 1 for every boot outlasted; A9 part 2's reverse: true, the
//            earlier they go home the more, 1 plus 1 for everyone who outlasts them; C3's multiply as a lineup's, an Outlast's
//            lines then what each holding earns while it's yours: its place where it was let go, or now, less its place when
//            it joined) | { by: 'survive', means: staysIn | scores,
//            points, lives?, buyback?, mulligans? } (Survival Pool. A10 part 2: lives n, a wrong pick (or none) costs one and at
//            none you're out, no more picks; buyback { times, before: { phase } | { episode } | null, cost }, someone out in an
//            episode before then is back in from the next with one life, `cost` points off their total, `times` in a game;
//            mulligans n, your first n wrong picks forgiven: no life lost, the streak carries on. ways ['Banished'], a pool that stays
//            in counting only those exits (docs/PLAN-at-risk.md): someone who leaves any other way is still a right pick; left out,
//            anyone who leaves. The finale's is the same either way: only the winner survives it) | { by: 'lines', points? }
//            (bingo: each line `points`, 1 when it's left out: A9)
//            | { by: 'answers', parlays?, lives?, livesOn? } (only the ask's questions: Weekly Calls, a game of questions. A9's
//            parlays: [{ of: [question ids], times }], someone right on every one of them in the same window has their points
//            on them multiplied: "who goes home AND who wins immunity, triple if both". A11 part 2b, a game of questions': lives
//            n, a wrong answer, or none, to a question livesOn names (else every one asked each episode about it alone) costs
//            one on a night it's settled, and at none you're out: "guess every elimination winner; a wrong guess knocks you
//            out"); A11 part 3, co-op (rank.by 'coop'): the lives are the couch's together, a night on a question they ride
//            on costing one unless enough of you saw it coming (saves: one, a right answer among you | most, of those who
//            answered | all of them; COOP's default one); sports: { by: 'stats', points: { HR: 5 }, byPosition?, byPlace?,
//            byFormat? } (the Sport's stat keys: statScoreProblems) | { by: 'stats', categories: ['FG%', 'REB', ...] } (L4 part
//            1b: no points; each category's total over a window, compared: categoryProblems, sequence/categories.js)
//            | { by: 'squares', pays: [{ at, points }], empty?, unread? } (L4 part 2, squares': at each pay, the end of a period
//            (at: its number, a regulation one), halftime ('half': a sport with an even number of them) or the final score
//            ('final': overtime in it; a shootout as the sport's final has it, hockey's winner's goal and never soccer's kicks),
//            the square of the two scores' last digits wins `points` for whoever holds it; a square nobody holds pays nobody
//            (empty 'void', the default) or rolls its points on to the next pay ('next'); a period whose end was never read (a
//            game called before it) pays on the final score (unread 'final', the default) or nobody ('void'). Ranked by the
//            total, nothing beside it: squaresProblems, sequence/squares.js)
//   rank     { by: 'total' } | { by: 'streak' } (longest, ties to the total) | { by: 'standing' } (A10 part 2, a pool with lives:
//            last one standing, whoever's still in first, then whoever went out last; ties to the total, then lives left)
//            | { by: 'worth' } (A10 part 3c, a stock market: cash plus the team at today's prices; ties to the total);
//            sports: matchups | categories | roto (L4 part 1b, a categories score's: head to head by each category won,
//            lost or tied (categories, with head to head's playoffs, odd and quiet), by whoever wins more of them (matchups), or
//            each category ranking everyone over the game so far, points by rank (roto)). A11 part 1, beside a draft (Outlast, a lineup, best ball): race { to }, the
//            first to `to` points wins, and the game ends after the episode someone reached it (the most points then wins; a
//            season that ends first is won on the most points); cut [{ at, out, tie, quiet }], players knocked out, ranked last
//            one standing (by 'standing': whoever's still in by their points, then whoever went out last), the game ending once
//            one is left: at { every: n } (every n episodes of the game, the lowest by their points over those n: the
//            guillotine; ties to the total) | { episode: n } | { phase: id } (the bottom by their total, after that episode or
//            the episode before the phase starts); out n (how many go) | 'half' (the bottom half, rounded down); tie keep
//            (nobody tied at the line goes) | all (everyone tied at it goes, never everyone left); quiet cut (a night nobody
//            goes home is cut like any other) | skip (no cut that night). A knocked-out player scores nothing after their
//            last episode in, makes no more moves, and in an exclusive draft their castaways are back in the pool. Only final
//            results move either (an episode with its early results waits): KnockoutLogic in state-logic.js. A11 part 2, beside
//            last one standing (a pool with lives, or a draft that cuts): oneLeft ends (once one or none of you is left, the
//            game ends there: a draft's default) | plays (it runs to its end: a pool's default, as A10 part 2 built it); and a
//            pool's allOut, the night everyone left goes out together: points (they're all out, ranked by their points: the
//            default) | share (they're all out and share the win, whatever their points) | back (they're all back in for
//            the next episode, with the lives they had that night). A11 part 2b: a game of questions' race and cuts as a
//            draft's (on its answers' points), and its lives (score.lives) knock players out too, ranked last one standing,
//            its oneLeft and allOut as a pool's (their defaults ANSWERS_END). A11 part 3: { by: 'coop' }, a game of questions
//            the couch plays together against the show, on its lives (score.lives, everyone's): lost by all the episode the
//            last one goes, won by all at its end with one left; nobody is knocked out, so no race, cut, oneLeft or allOut.
//            A11 part 4: { by: 'matchups', playoffs?, odd?, quiet? }, head to head, a draft's (Outlast, a lineup, best ball):
//            each episode everyone plays someone on that episode's points by the game's own scoring, on a round robin of the
//            seats; more wins it, the same is a tie (half a win); the standings by wins, then the points. playoffs { teams,
//            from? }: the top `teams` (2 to MAX_PLAYOFF_TEAMS) seeded by the standings, a bracket of rounds, one an episode,
//            over the game's last episodes (its span's end, else the season's as its schedule says) or from `from`; the
//            game ends with its final. odd median (with an odd number of you, whoever the round robin leaves out plays the
//            median of everyone else's points that episode) | bye (sits it out); quiet skip (a night nobody scores counts
//            for nobody) | tie (everyone ties); tie half (a level game is half a win each) | season (it goes to whoever has more
//            points this season; a tie still when they're level on those too). MatchupLogic in state-logic.js; the defaults MATCHUPS. A11 part 4b: a game of
//            questions' too, each episode's points what its answers settled by then add (AnswerLogic.walk's series), nobody
//            racing, cut or losing a life beside it.
//            A11 part 5b: handicap { points, who?, newTo? }, `points` (1 to MAX_HANDICAP) each episode the game plays, from their
//            own start, added to what they score, for whoever `who` names: new (the default), newcomers by the couch's history,
//            worked out by the server (never a person's word) and kept once the game starts: no game on this couch on a season
//            that premiered before this game's (newTo couch, the default), or none of this show on it (newTo show). A draft's
//            or a game of questions', ranked any way but co-op or a stock market's worth (handicapProblems); its defaults
//            HANDICAP. HandicapLogic in state-logic.js.
//            The defaults are the user's (A11 part 2's, 2b's, 3's, 4's and 4b's Noticed)
//   ask      questions answered before their lock, each settled by data (A4: the question below). Beside a draft, its
//            finale predictions (finaleQuestions); a game scored by answers, its own (Weekly Calls': the show's calls,
//            CALLS)
//   closes   'start': moves lock at each episode's start (today's airtime lock); sports: 'daily' | 'weekly' | 'game' (L8 part 1's
//            engine items: a lineup scored by a sport's stats whose every holding locks at its own game's start, for the rest of
//            that day, the rest changing until theirs: each game counts for whoever was in the lineup when it started, so a
//            week's episode is set day by day, Yahoo's daily lineups; no captain: closesProblems)
//   extras   the details nobody asked about, recommended and out of sight (EXTRAS below). A12 part 1: the draft room's opens,
//            'any' (any time before the game starts: today's, and what leaving it out means) | 'start' (once the game's start is
//            known and the episode before it has results, so it drafts from who's still in then: a second draft at the merge;
//            an exclusive draft that no longer covers every pick then is played shared, the 9:10 PM decision's fallback:
//            RosterLogic.settleDraftShare)
//
// A12 part 1, a game in stages: { spec, preset: null, stages, overall, extras? }, nothing else of its own (its rules are its
// stages'). stages: 2 to MAX_STAGES, in order, each { id, name, game }: `game` a spec of its own (any game today's engine plays
// but bingo and Weekly Calls, which score outside the game), its span where it plays (a stage that doesn't say where it ends
// ends where the next starts: the episode before it, or the phase it starts at; a later stage's draft opens at its start unless
// it says: stageGames), each starting where the one before ends. Each stage is played as a league of its own, tied to this one
// (src/lib/server/stages.ts), and this one's table is the overall: { by: points (each stage's total added up) | places (points
// for where you finish each stage that's over: `places` [1st, 2nd, ...], else one for each of you below you, plus one) | wins
// (stages won, ties all win; then places, then points) }. OVERALL's default: points. StageLogic in state-logic.js.
// A12 part 2, a stage a format change starts: a later stage's `on` { change: the kinds of change that count (format-timeline.js
// TRIGGER_KINDS; MAJOR, F3's, when it's left out), again: true for a copy of it at every such change ("whenever"), else only the
// first }; its game says no start (`span.from` null in the whole form: each copy plays from where its change takes effect, the
// server writes the episode), and the stage before it no end (it ends where the change's stage starts). Only a change research is
// sure of moves the game (format-timeline.js stageTriggers' act; the unsure ones are held and flagged), from the episode it takes
// effect or the first still open, whichever is later. Every stage after one a change starts is one too (a stage at an episode or a
// phase after it comes with A12's later parts). The game's extras.changes { ok: 'auto' (the stage starts by itself, with an undo)
// | 'maker' (it waits for the maker's OK) | 'vote' (A14 part 1: it waits for the players' vote, decided once more than half of them
// say the same, else at the lock by the votes cast), unanswered: 'start' | 'carry-on' (what happens with 'maker' or 'vote' when
// nobody answers, or a vote ties, by the lock the stage would start with) }, CHANGES its defaults (the user's: Noticed).
// StageLogic.changePlan, change-stages.ts.
// A12 part 2b, the 'next-stage' fallback (a group question asked each episode's `fallback`, group slots' `get.groups.fallback`):
// only in a stage with a stage after it (alone, or in the last stage, it's refused: nothing to start; a stage's own league plays
// it as void, stageLeagueGame, the game in stages' plan saying where the stage ends). That stage ends where it
// can't be played as the groups stand, research sure that nobody is in a group going into an episode (format-timeline.js
// groupsGone; unsure, the episode is void and nothing moves), and the next starts then: it's a stage a change starts, its `on` (left
// out, { change: [] }: nothing else starts it; with kinds, whichever comes first), never at an episode or a phase of its own, and
// the stage with the fallback has no end of its own (nextStageAts, fallsTo; StageLogic.fallbackStarts, change-stages.ts).
// A12 part 3, a side stage (the user's "if we ever get teams forming or pairing up that lasts for multiple episode i want us to start a
// 'side draft' after that episode ends"): a stage's `side` { held: the episodes a grouping must hold, SIDE's when it's left out }
// plays beside the game's own stages, a copy of it for each spell of a grouping research is sure has held that long and goes on
// (format-timeline.js sideTriggers), from the episode after, until research is sure the grouping changed (its points kept), or its
// own end. Side stages come after the game's own (mainCount: never the first, never starting or ending another); its game says no
// start (each copy's is where its grouping opened it) and ends where the game's last stage does unless it says; its draft opens at
// its start (who's still in then, counted then). A side stage is taken as a format change is (extras.changes: by itself with an undo,
// or with the maker's OK). StageLogic.changePlan, change-stages.ts.
// A12 part 4a: a stage of bingo or Weekly Calls (scored outside the game: its table the server's own counts of each seat's lines or
// right calls, answer-points.ts stageWalk), and a stage `alongside: true` that plays at the same time as the game's own stages (two
// ways of scoring at once: bingo lines plus answers). It comes after the game's own (mainCount, with any side stage), never the
// first, never starting or ending another, never with `on` or `side`; its span the game's own unless it says (inside it: from the
// game's start on, ending by where the game ends), its draft opening at its start; the game's own stages one after another, never
// overlapping (refused: "make it alongside").
// A12 part 4b, one game across two shows: a later stage's `season` { show: the show's id, number: the season's number } plays it on
// another season (another show's, or another season of the same show), as a league of its own on that season (its rulebook, cast,
// schedule and results: the season sync reaches it there), checked with that season's ctx (ctx.seasons, keyed by seasonKey: the
// data-can-settle rule per stage). The first stage plays on the game's own season (where the game is made and listed). Episode
// numbers are each season's own, so nothing is compared across seasons: a stage before one on another season keeps the end it says
// (else its season's end), a stage on another season says its own start there (left out, the engine lab starts it with the next
// episode to air on its season), a stage alongside on another season plays its own span there, and the game's span is its own stages'
// on its own season. A game on more than one season has no stage a format change starts, no side stage and no 'next-stage' (they read
// the game's own season's format). Its end is its stages' (StageLogic: every own stage over), never its season's. And (4a's Noticed
// item 5) two stages of bingo, or of Weekly Calls, on one season that can play at the same time are refused, as is a side stage of
// either: a card and a call are each person's for the season's episode, so both would count the same lines or calls.
//
// Who builds each value is in VOCAB: 'now' the engine plays it today (after A2, through the spec; a phase start since A3;
// questions since A4), 'sports' the sports branch, 'later' no step yet. specProblems says what's wrong with a spec, specWaitsFor what
// it needs that isn't built. Pure, plain CommonJS like formats/, so state-logic.js can read it (A2).

const SPEC_VERSION = 1;
// A12 part 2: the kinds of format change a stage can start on (a twist or a role never), and "major" by default.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, as index.js
const { placeRange } = require('./place-range.js');
// A show's points are SCALE times what they were counted in; so is the most of whatever's paid beside them.
/* eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, like the rest here */
const { SCALE } = require('../formats/scale.js');
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, as index.js
const { TRIGGER_KINDS, MAJOR } = require('../formats/format-timeline.js');
// A13 part 2: the episode facts research answers (who says the title quote), and how reliably it does on a show.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, as index.js
const EpisodeFacts = require('../formats/episode-facts.js');
// L8 part 1's engine items, part 2: the draw a league's playoffs are (sports/playoffs.ts: each series a bout of it).
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, as index.js
const { PLAYOFFS } = require('../sequence/bracket.js');
// What a bet pays at the most, when it's by how likely it is (a ticket's own most is never more).
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, as index.js
const Likely = require('../likely.js');

/** Who builds each value. A value not listed isn't one. */
const VOCAB = {
  // L3 part 2e: squares on a team game's two scores (state-logic.js SquaresLogic on sequence/squares.js).
  'get.by': { draft: 'now', pick: 'now', card: 'now', none: 'now', squares: 'now' },
  'get.order': { snake: 'now', blind: 'now', draw: 'now', auction: 'now' },
  'get.own': { exclusive: 'now', shared: 'now' },
  // C5: a pick that repeats freely (anyone still in, every episode): a pick of several scored by what they do, or a pool.
  'get.repeat': { cycle: 'now', never: 'now', any: 'now' },
  // A11 part 2: a pick that never repeats, on a night you've picked everyone still in: a missed pick, or nothing that night.
  'get.fallback': { miss: 'now', skip: 'now' },
  count: { start: 'now', all: 'now', pick: 'now', best: 'now' },
  // A12 part 1: a game in stages scores by its stages (StageLogic).
  'score.by': { moments: 'now', place: 'now', survive: 'now', lines: 'now', answers: 'now', stages: 'now', stats: 'now', squares: 'now' },
  'score.means': { staysIn: 'now', scores: 'now' },
  // A11 part 3: co-op, the couch against the show (a game of questions whose lives are everyone's together: won or lost by all).
  // A11 part 4: head to head (matchups), a draft's on a show (each episode's points against someone's, with playoffs); L4 brings it
  // to sports (their stats score it).
  // C5: weeks won (each episode's most points wins it; the season by weeks won, then the points), wherever head to head plays.
  'rank.by': { total: 'now', streak: 'now', standing: 'now', worth: 'now', coop: 'now', matchups: 'now', weeks: 'now',
    // L3 part 2d: a sport's categories, head to head by each category (or by most categories: matchups) and roto (state-logic.js
    // MatchupLogic and RotoLogic on sequence/categories.js).
    categories: 'now', roto: 'now' },
  // C5: a week two or more top: each of them wins it, they share one, or nobody does.
  'rank.ties': { all: 'now', split: 'now', none: 'now' },
  // Two of you level at the end (2027-01-01): by what your picks made (a pool with lives), or whose picks for the end lasted longest (season guesses).
  'rank.level': { made: 'now', lasted: 'now' },
  // C5: a game scored by moments counting hits (each moment an objective, worth 1: momentWorth): every hit, each objective once
  // for each holding that hit it, or each objective once for you however many of yours hit it.
  'score.hits': { every: 'now', pick: 'now', objective: 'now' },
  // C7: a new card each week, drawn from the show's moments in turn, or (part 2) chosen by the bot from them before each episode;
  // A14 part 6, written by a host, a different one of the players each episode, from them.
  'card.from': { moments: 'now', bot: 'now', host: 'now' },
  // C7 part 2: a card the bot chooses, in an episode it hasn't chosen by the time the card's out: the spec's list in turn, or void.
  // A14 part 6: a card a host writes, the lines the host hasn't written by then: the list's next in turn, or none (only the host's).
  'card.fallback': { spec: 'now', void: 'now' },
  // L3 part 2b: a sport's day's or week's lock (each episode's own first start: the server's ep.locksAt), the engine's lock reading it.
  closes: { start: 'now', daily: 'now', weekly: 'now', game: 'now' },
  // G3 part 3b: a pool of one team's or one position's players, or both (poolFilter).
  'pool.where': { stillIn: 'now', teams: 'now', positions: 'now', group: 'later', props: 'now' },
  'ask.answer': {
    person: 'now', group: 'now', yesNo: 'now', number: 'now', overUnder: 'now', choice: 'now', calls: 'now',
    order: 'now', confidence: 'now', chips: 'now', split: 'now', pairs: 'now',
    // L3 part 2c: one of a team game's two sides (the server's faces: sports/score.ts sidesFor), settled by its final.
    side: 'now',
    // L4 part 2: a draw's winners, round by round (tennis's), before it starts: sequence/bracket.js. L3 part 2e: graded on the
    // server's facts.games (answers.js), checked against the draw as listed (server/answers.ts, sports/score.ts drawNow).
    bracket: 'now',
    // A13: the episode's trivia, settled by its key (the bot's trivia research).
    trivia: 'now',
    // docs/PLAN-story-games.md: "What happens next?", an episode's five questions, settled one by one by their own answers.
    see: 'now',
    // C6 part 2: a ticket a player builds from the game's other questions (its legs), settled by them.
    ticket: 'now',
  },
  // A14 part 1: the players' own answers (the answer most of you give, or fewest), as data: the couch never decides what happened.
  'ask.settle': { results: 'now', moment: 'now', role: 'now', phase: 'now', points: 'now', calls: 'now', trivia: 'now', see: 'now', fact: 'now', players: 'now', legs: 'now',
    // B0 (PLAN-create-a-game.md): the couch's word on the game's own question (couch-word.js: whoever runs the game, or two of the couch agreeing).
    couch: 'now',
    // A14 part 7: a number from a vetted outside source (an episode's TVmaze rating), built and checked but waiting: the user said no to
    // TVmaze's ratings as a source (2026-11-07), so nothing runs db/outside-numbers.js and nobody can make a rating game. A yes is this
    // flip, one step of the hourly job and "outside (a number from a vetted source)" back in settle's refusal (questionProblems).
    outside: 'later',
    // L3 part 2c: a sport's game, its final (who wins, the total, the margin) or a stat in it (answers.js sportsVerdict, on the server's
    // facts.games), its episode's results once it's final (StatsLogic.stamp's gameFinal).
    final: 'now', stat: 'now' },
  // A14 part 7: where an outside number comes from (one vetted source so far: TVmaze, its episode rating).
  'ask.settle.source': { tvmaze: 'now' },
  // A14 part 1: a question the players' own answers settle, on a tie for the most (or the fewest): nobody's right (void, no points
  // either way), or each of the tied answers is.
  'ask.settle.tie': { none: 'now', all: 'now' },
  // A14 part 2: a question played against the bot's own call ("beat the bot": you score when you're right and it isn't), and what
  // a window the bot made no call for does: it plays as usual (every right answer scores), or doesn't count either way.
  'ask.beat.by': { bot: 'now' },
  'ask.beat.none': { plays: 'now', void: 'now' },
  'ask.asked': { once: 'now', each: 'now', every: 'now', phase: 'now' },
  'ask.closes': { start: 'now', finale: 'now' },
  'ask.from': { cast: 'now', team: 'now' },
  // L3 part 2f part 2: or each game of the episode (a week's slate's pick'em), answered { [eventId]: answer }, each pick locking at its
  // own game's start (the server's), graded on each game's final.
  'ask.each': { person: 'now', game: 'now' },
  // A9: how a right answer's points are shared, and what makes them shrink.
  'ask.share': { split: 'now', only: 'now' },
  // C6, money: what a stake pays when it's right: even money (A8's wager: the stake), or the pool (the couch's own odds, a tote: the
  // wrong stakes split between the right ones by their stakes). Odds from data only: nobody writes a line. (Round e3b: or a number,
  // a fixed payout: not a word of the vocabulary, checked beside it in questionProblems.)
  'ask.odds': { even: 'now', pool: 'now', likely: 'now' },
  'ask.shrink.per': { episode: 'now', change: 'now' },
  // F3 part 2: what a group question asked each episode does when its groups (a season played in pairs, read from the format's
  // state over time) aren't sure at the lock or as played: void that episode's question, no points either way, or follow the
  // people (a group graded by who was in it as offered). A12 adds starting the game's next stage.
  'ask.fallback': { void: 'now', 'carry-on': 'now', 'next-stage': 'now' },
  // A9 part 2: when a draft's points multiply (score.times): an episode, a run of them, a phase of the season, its finale.
  'score.times': { episode: 'now', from: 'now', phase: 'now', finale: 'now' },
  // C3: one multiplier piece keyed by a condition (multipliersOf): a captain (score.captain), when (score.times), how a holding
  // joined (score.multiply), a parlay's legs (score.parlays), a confidence ranking's place (its answer's own weight). A streak
  // (a pool's points growing with it) and when a holding was picked (a draft's round) are later.
  'multiply.on': { captain: 'now', when: 'now', joined: 'now', legs: 'now', rank: 'now', streak: 'later', picked: 'later' },
  // C3: how a holding joined (score.multiply's joined): drafted (or kept), any pickup, a replacement (a pickup for someone gone)
  // or a swap (for someone still in); a list's Nth counted per team (your Nth such move) or per slot (the Nth along the roster
  // slot it fills); past the list, the last again or on by the list's last step.
  'score.multiply.joined': { draft: 'now', pickup: 'now', replacement: 'now', swap: 'now' },
  'score.multiply.per': { team: 'now', slot: 'now' },
  'score.multiply.then': { repeat: 'now', ratio: 'now' },
  // A14 part 3: a bounty (score.bounty), points that move between seats by what the results say: one of yours votes out one of
  // someone else's, and you take its points from them (votedOut: research's who voted for whom, at a vote that sent someone home).
  'score.bounty.on': { votedOut: 'now' },
  // A14 part 4: secret roles among the players (score.roles), some seats dealt a role at random once the game starts, hidden from
  // everyone else until the reveal, each scoring by what the results say: whenever someone a seat without the role holds goes home
  // (out), or is voted out (votedOut: a way out the format's votes cause). Revealed at the game's end, or after an episode (its
  // number), the role's points added then.
  'score.roles.on': { out: 'now', votedOut: 'now' },
  'score.roles.deal': { random: 'now' },
  'score.roles.reveal': { end: 'now' },
  // A14 part 5: the top scorer's twist (score.twist): each episode's top scorer (top), or bottom (bottom), by that episode's points
  // (episode) or the standings through it (total), chooses one of the spec's twists for the next episode; a tie broken by the
  // standings (total) or not at all (none: nobody chooses, the fallback plays).
  'score.twist.who': { top: 'now', bottom: 'now' },
  'score.twist.by': { episode: 'now', total: 'now' },
  'score.twist.tie': { total: 'now', none: 'now' },
  // A10 part 1: group slots (get.groups), a draft's +1 or +2 slot that holds a pair or a team the show forms, read from the
  // format's state over time: whether two people can hold the same group, what a slot does when the groups at its lock or as
  // the episode was played aren't sure (void that episode for the slot, or follow the people), and how a group's points are
  // its members' (their mean: the slot scores like one more person; or their sum).
  'get.groups.own': { shared: 'now', exclusive: 'now' },
  // C4: ownership per holding. Whom a waiver move brings in (extras.waivers.own: { replace, swap }, each left out the draft's
  // get.own): exclusive, only someone on nobody's team (a free agent); shared, anyone still in who isn't yours already.
  'extras.waivers.own': { exclusive: 'now', shared: 'now' },
  'get.groups.fallback': { void: 'now', 'carry-on': 'now', 'next-stage': 'now' },
  'get.groups.points': { mean: 'now', sum: 'now' },
  // A10 part 2: what a pool's second pick does on a night only one goes home (void: no points either way; counts: scored like
  // the first, so two picks every episode).
  'get.second.fallback': { void: 'now', counts: 'now' },
  // A10 part 3: a draft spread across the cast's groups (get.across): which groups (the tribes or teams the data has them on
  // when it drafts; a guy and a girl needs data that says who is which, and no show's records it: settleProblems refuses it),
  // and what a drafted castaway does when they change group or the groups end (a swap, the merge): keep, still yours.
  // Cast properties (docs/PLAN-cast-properties.md chunk 4): a draft can also spread across any property the season's cast has (its
  // key, checked against SpecContext.properties), gender among them since every show has it (the user, 2026-11-16).
  'get.across.of': { group: 'now', gender: 'now' },
  'get.across.then': { keep: 'now' },
  // A10 part 3b: a draft's prices (get.budget). What a castaway costs is what you bid (an auction: get.order 'auction'), or their
  // price from the data (a salary cap: any other draft), each castaway's points so far by the game's own rules. What someone gone
  // home counts for against a cap (nothing, or the price they went home at), and what an auction does for a team its bids didn't
  // fill (fill it from what's left at the lowest price, or leave it short).
  'get.budget.gone': { zero: 'now', last: 'now' },
  'get.budget.fallback': { fill: 'now', short: 'now' },
  // A10 part 3c: buying and selling each week (get.budget.trade: a stock market, on part 3b's prices). What a draft's money left
  // over does (an auction's, or a cap's): cash to trade with, lost (trading is a sale to buy), or a budget to bid on free agents
  // with on waivers (blind bidding: no step yet).
  'get.budget.left': { cash: 'now', lost: 'now', bids: 'later' },
  // What holds somebody's place in a budget that neither trades nor is bid: today's price, whoever's it is, so a team's cost moves with the prices (what a cap
  // has always done: left out); or what was paid, for as long as they're yours, and it comes back whole when they're changed or go home.
  'get.budget.holds': { now: 'now', paid: 'now' },
  // A10 part 4: keepers across seasons (get.keep: a game that continues last season's). What a keeper costs (a place on your
  // team and nothing else; one of a snake's earliest rounds; their price at the draft, from a budget priced by the data), and
  // what happens for someone who names nobody by the draft (they keep their best who are back, or nobody).
  'get.keep.cost': { place: 'now', round: 'now', price: 'now' },
  'get.keep.fallback': { best: 'now', none: 'now' },
  // A11 part 1: players knocked out of a draft (rank.cut): when (every n episodes, by the points over them: the guillotine; after
  // an episode, or before a phase of the season starts, by the total), what a tie at the line does (nobody at it goes, or all
  // of them, never everyone left), and what a night nobody goes home does (cut like any other, or skipped).
  'rank.cut.at': { every: 'now', episode: 'now', phase: 'now' },
  'rank.cut.tie': { keep: 'now', all: 'now' },
  'rank.cut.quiet': { cut: 'now', skip: 'now' },
  // A11 part 2: last one standing's end (a pool with lives, a draft that cuts): once one or none is left, the game ends there or
  // plays on; a pool's night everyone left goes out together: all out by their points, all out sharing the win, or all back in.
  'rank.oneLeft': { ends: 'now', plays: 'now' },
  'rank.allOut': { points: 'now', share: 'now', back: 'now' },
  // A11 part 3: a co-op game's night, on a question its lives ride on, costs the couch nothing when enough of it saw it coming:
  // one of you right, a third of those who answered (one of three, two of six), most of them, or all of them.
  'score.saves': { one: 'now', third: 'now', most: 'now', all: 'now' },
  // A11 part 4: head to head with an odd number of you: whoever the round robin leaves out plays the median of everyone else's
  // points that episode, or sits it out (a bye); and a night nobody in the game scores: it counts for nobody, or everyone ties.
  'rank.odd': { median: 'now', bye: 'now' },
  'rank.quiet': { skip: 'now', tie: 'now' },
  // A level game (head to head on points): half a win each, or to whoever has more points this season.
  'rank.tie': { half: 'now', season: 'now' },
  // A11 part 5: teams of players (rank.teams), the couch split into teams that score together. How they're made (drawn at the
  // game's start, seeded and recorded; each of you choosing before it), what a team's points are (its members' summed, or their
  // mean: fair however big each team is), and where someone on no team goes once they count (a late joiner, someone who didn't
  // choose by the start): onto the smallest team, or onto none (playing for nobody). Part 5c: teams that follow the show's own
  // groups are refused (teamProblems says why: a team of players lasts the game, the show's groups don't), so 'group' isn't one.
  'rank.teams.made': { draw: 'now', choose: 'now' },
  'rank.teams.score': { sum: 'now', mean: 'now' },
  'rank.teams.unplaced': { smallest: 'now', none: 'now' },
  // A11 part 5b: a handicap (rank.handicap), points each episode the game plays for whoever it names: newcomers, by the couch's
  // history (the server's, never a person's word): new to the couch (no game on it on an earlier season), or new to the show on it.
  'rank.handicap.who': { new: 'now' },
  'rank.handicap.newTo': { couch: 'now', show: 'now' },
  // A12 part 1: a game in stages' overall: each stage's total added up, points for each place, or stages won.
  'overall.by': { points: 'now', places: 'now', wins: 'now' },
  // A12 part 1: when a draft room opens: any time before its game starts (today's), or once the game's start is known and the
  // episode before it has results, so it drafts from who's still in (a second draft at the merge).
  'extras.draft.opens': { any: 'now', start: 'now' },
  // A12 part 2: a stage a format change starts (a stage's `on`): which kinds of change count (format-timeline.js TRIGGER_KINDS:
  // 'swap-all' a swap that left no group as it was), and how the game takes it: by itself with an undo, or once the maker says
  // so, or (A14 part 1) once the players vote for it, and with the maker's OK or the vote, what happens when nobody answers by the
  // stage's first lock.
  'on.change': Object.fromEntries(TRIGGER_KINDS.map((k) => [k, 'now'])),
  'extras.changes.ok': { auto: 'now', maker: 'now', vote: 'now' },
  'extras.changes.unanswered': { start: 'now', 'carry-on': 'now' },
};

/** What plays on a show and could wait on a sport for want of a sport's own screen: nothing now. An auction did, till it had a sheet for a
 *  whole league of players (new/show/auction-sport.tsx, lane 7 part 21; start-gallery/sports.json `held` for a sport it isn't offered on). */
const SPORT_WAITS = { 'get.order': { auction: 'now' } };

// A question in `ask` (A4; A6 added who a moment happened to, groups, roles and questions about each person):
//   { id, ask: 'Who goes home?', answer, points, settle, asked, closes, pick?, from?, line?, options?, each? }
//   id      its key, for its answers (game_answers.question): letters, digits, '.', '_' or '-', up to 40
//   answer  person (`pick` of them, each right one scores; `from` the cast still in, or a draft's own team) | group (a
//           tribe, a team: `pick` of them, from the groups someone still in is on) | yesNo | number (the closest wins,
//           ties all) | overUnder (with line: a number, or null for the wizard to ask) | choice (with options) | calls
//           (the show's two calls each episode, Call it's: CALLS); sports: side (C1: with `shown: 'picked'` (any short-list answer since 2026-12-19), everyone's
//           answer shown to the game as it's given, not only at the lock: a rivalry's public sides). A8:
//             order       `pick` people in order (the boot order, a leaderboard): its points for each in their right place, or
//                         within `within` places of it
//             confidence  `pick` people, most sure first: each right one scores its points times its weight (the first
//                         `pick`, the last 1: "you score your confidence on whoever goes")
//             chips       `chips` spread over people, { castawayId: chips }: each chip on a right one scores its points
//             split       a vote split, numbers ("5-2-1"): right when it's the split exactly
//             pairs       everybody who's in at the game's start in pairs drawn by luck (the same every time; an odd one out makes
//                         one of three), { "a|b" (the pair's ids, sorted): castawayId }: who outlasts whom, its points for each pair
//                         right. `pairs: 'all'`; a number is a game from before 2026-12-27, that many of them
//           A13:
//             trivia      the round before each episode, from the episode's trivia key (the bot's trivia research, db/trivia-
//                         research.js: a few questions about the episode before it and the season so far, written a day before
//                         this one airs and checked by a second ask; trivia_questions, those that passed, less any pulled by two
//                         flags or an admin's): answered { [trivia question id]: one of its options }, its points for each
//                         one right. Asked each episode, closing as it starts, its window's answers about the episode before
//                         it (the batch written after that one), so nobody answers what they haven't seen; graded once its
//                         episode has results, as every question asked each episode is. Its fallback is void, from the start:
//                         a round with no key (research wrote none: the premiere, a run that failed) doesn't count either way,
//                         and neither does a question pulled after it was asked, or an answer naming none of the key's
//                         questions (the batch was written again after it was answered). The server reads the key
//                         (answer-points.ts, facts.trivia), never the state
//           docs/PLAN-story-games.md:
//             see         "What happens next?": the episode's five questions (story_questions: one set a season and episode, the
//                         same for every game on it), asked before you watch it: answered { [question id]: 'yes' | 'no' }, its
//                         points for each one right. Settled a question at a time, by its own answer (ChatGPT's, the couch's word,
//                         or everybody's who saw it), never by the episode's results, and only for an episode you've seen; one
//                         still open counts for nobody yet, and one put right works the points out again. The server reads them
//                         (answer-points.ts, facts.see), never the state
//   wager   (A8) a yes or no, a choice, an over/under, or one person or group: stake up to `wager` of your points on it,
//           { answer, stake }: right, its points and the stake; wrong, the stake lost. A9: 'total', any of your points (the
//           game's, as they stand for you when you answer: "bet any of your points, double or nothing"). C6, money: the stake is
//           a line of its own, never shared, rolled over or shrunk (the question's points do what they'd do without it: a share,
//           a rollover or a shrink goes with a wager), multiplied by a parlay it's a leg of; beside a bank (score.bank) every
//           stake is drawn from it, held to what you have. Round e3b (score.bank's bonus and most): a stake asked each episode
//           is drawn from that episode's bonus bets first, then from the bank up to the episode's limit (answers.js stakeMost),
//           and the episode's bonus bets cover its losing stakes first (AnswerLogic.grade, BONUS_LINE's window)
//   odds    (C6) with a wager, what a right stake pays: even (the default, ODDS: the stake) | pool (the window's wrong stakes split
//           between its right ones by their stakes, each share to the cent; nobody right, every stake back) | (round e3b) a
//           number, what a right stake returns, times (3: the stake back and twice it won; even money is 2): more than 1, up to
//           MAX_TIMES, in halves. Fixed, the same for everyone and known before staking (oddsTimes reads all three) |
//           likely (the user, 2026-12-31: "what a bet pays follows how likely it is"), worked out for each episode and known before
//           staking (likely.js): somebody by name by how many it could be, a yes or no by how often it's happened on the show, a ticket
//           its parts multiplied (`legs.most` times at the most). `usual` is what it goes by, put in when the game's made: a yes or no's share of episodes (0 to 1),
//           a name's how many it usually is at once. `record: true` (2027-01-01; a new game's, so one going pays as it did): a name for something that happens to them pays
//           less once somebody keeps doing it, by how often the likeliest person has so far this season (likely.js likeliest); one number a question, whoever you name
//   teams   { moment, ask, points } (asked each, one person, settled by who a moment happened to): in an episode they go into in teams, so nobody
//           can win it alone, it's asked of the teams instead: `ask`, settled by `moment`, the show's own moment for a team's win, worth `points` (the question's own where it doesn't say).
//           askOf makes it two questions, `<id>` and `<id>.team`, and one of them is asked an episode (AnswerLogic.asksIn)
//   A9, how its points combine (C6: a wager's stake goes beside any of them):
//   share   split: its points are a pot for each window, split between everyone right (by what each would have earned: a
//           right pick each), so rarer right calls win more | only: a right answer scores only when nobody else's does
//   rollover  true (asked each, every N or by phase): a window nobody earns anything on (nobody right, or it didn't count)
//           carries its points, and whatever it carried, into the next
//   shrink  { points, per: episode | change } (asked once, closing at the finale: the only questions open once the game is on):
//           an answer's points shrink by `points` for each of the game's episodes that had started when it was made (the
//           earlier you call it, the more it's worth: A15's "a call pinned to when you made it", on the episode clock), or
//           for each change made once the game started, a first answer made then counting as one ("seal a winner pick
//           before the premiere; every change costs a point"); never below 0. The answers carry when (game_answers.late,
//           changes: migration 0201)
//   opens   { last } (asked once, closing at the finale): open only for the season's last `last` episodes, the finale among them,
//           once you've seen the one before them (last 1: "who wins?" once you've seen the episode before the finale; no spoiler mark,
//           once it's aired). Before then it isn't yours to answer and asks nothing of you (AnswerLogic.opensAfter, notOpenYet).
//           A finale nobody's listed yet leaves it open, as it leaves it unlocked. Never with shrink
//   early   N (asked once, closing at the finale: "Call the finale early"): its answers lock as the episode N before the finale
//           starts, not the finale itself; still settled by the finale (AnswerLogic.closesAt). 1 to MAX_WINDOW; with opens, its
//           last must be more than N (it opens before it locks). A finale nobody's listed yet leaves it open, as it leaves the
//           finale's lock
//   points  a right answer's (a right pick's; asked of each person, each right answer's), 0 to MAX_QUESTION_POINTS
//   asked   once (for the game) | each (every episode it plays, each its own answer) | every (A7: once for each run of
//           `every` episodes from the game's first, about that run) | phase (A7: once for each phase of the season the game
//           plays, about the phase: the game's first, then each later one from the first episode still open once data says
//           where it starts). An answer is for its window: the episode it opens at (game_answers.episode)
//   since   N (asked each, every or by phase): the first episode it's asked for, where it was put in while the game was on (the
//           settings page, game-safe.ts, writes it): before then the game never asked it, so nothing that's been played has it
//           (AnswerLogic.askedBy). Left out, the game's first
//   over    (A7) asked each, about that episode and the next over - 1: a rolling window ("within the next 3 episodes")
//   every   (A7) asked every: how many episodes each run is, 2 to MAX_WINDOW
//   closes  start: when its window's first episode starts (asked each, every or by phase), or the game's first does (asked
//           once) | finale: when the season's last episode starts (asked once). Never once data has settled it. The lock is
//           the engine's closedForPlay, so whoever runs the game can keep an episode open past its start or lock it early;
//           a game with a late lock (extras.lateLock) keeps it open for someone who hasn't seen the episode (A7)
//   fallback  (F3 part 2) a group answer asked each episode, on a season played in groups the league doesn't hold (pairs:
//           read from the format's state over time, format-timeline.js groupFacts): what it does when the groups at the lock,
//           or as the episode was played, aren't sure. void (the default, the safe one; the default is the user's to set):
//           that episode's question doesn't count, no points either way | carry-on: follow the people, a group graded by
//           who was in it as offered | next-stage (A12 part 2b, a stage's with a stage after it): as void, and once research is
//           sure nobody is in a group going into an episode (everyone on their own, the merge) the stage ends and the game's
//           next starts (nextStageAts). A group offered that didn't play the episode as offered (re-drawn at its start) is void
//           for whoever picked it, whatever the fallback but carry-on
//   each    'person': one question about each person still in when it closes, an answer for each ("each couple's
//           score"), still one question of the 12: a yes or no, a number, an over/under or a choice, settled for each
//           person by their own moment (happened, count) or whether they go home (out) or stay (stays)
//   settle  shows:
//             { by: 'results', take: winner | out | placed | top | stays, place? } out: who goes home in the episode (a
//               group answer: the groups they were on); asked once, the first to go in the game; over a window (A7),
//               anyone who went home in it; stays: who doesn't (an episode's: asked each); both can count only some ways out
//               (`ways`: ['Banished'], the exits' own names, docs/PLAN-at-risk.md): an episode nobody leaves that way is void for
//               who went home, and everyone stays; winner, placed and top are the
//               season's: asked once, in a game that runs to the season's end; placed: who finished `place`th, top: in
//               the top `place`
//             { by: 'moment', moment: id, take: happened | count | who | most | first } in the episode (asked once, over
//               the game; over a window, A7): whether it happened, how many times (a per-unit moment's units: a couple's
//               judges' points), who it happened to (a group answer: the groups they were on then), who it happened to
//               most (ties all), or first (A7: who it happened to in the first episode it did; a number, which episode)
//             { by: 'phase', phase: id, take: starts | happened } (A7) a phase of the season (not its first): the episode
//               it starts (a number, asked once), or whether it starts in the episode or window
//             { by: 'role', role: name, take: who | end | count } a secret role (The Traitors): who held it (in the
//               episode, or ever in the game), who held it among those still in at its end (after the episode; asked
//               once, those in at the game's last episode), and how many of them
//             B0 (PLAN-create-a-game.md): { by: 'results', take: 'votes', about?, who? } the votes cast at the episode's votes,
//               by research's vote record (formats/votes.js) when it's sure (a record that isn't voids it): everyone's added up, or
//               against one person (`who`: a castaway id), or against the next one voted out (`about: 'votedOut'`: the first voted
//               out in the episode, a way out the format's votes cause; nobody voted out voids it, the user's rule of 2026-12-07); a
//               number or an over/under, asked each episode. A moment's count or whether it happened can be about one person or the
//               next one voted out the same way, not everyone's
//             A8: { by: 'results', take: order | split | outlast } the order they went home (the boot order, over the
//               window), the season's jury vote split (the finalists' votes), who outlasted whom (pairs); { by: 'moment',
//               take: order } everyone by how many times it happened to them (a leaderboard: a couple's judges' points);
//               { by: 'points', take: most | order } each person's points in it by the game's rules (their moments at the
//               rulebook's points): who scored most, the leaderboard
//             { by: 'calls' } (Call it's)
//             { by: 'trivia' } (A13: the episode's trivia key; a trivia answer only)
//             { by: 'see' } (docs/PLAN-story-games.md: each of the episode's questions by its own answer; a see answer only)
//             { by: 'fact', fact: id, take: who } (A13 part 2) an episode fact research answers after each episode
//               (formats/episode-facts.js FACTS: titleQuote, who says its title quote): who it names (a group answer: the
//               group they were on); asked each episode, about that one. Void when research isn't sure, the title isn't a
//               line, or whoever said it couldn't be picked (the host, someone already out): no points either way. Our check
//               takes it only where research says it reliably on the show (ctx.facts, what it returned there: ratingOf, BAR)
//             { by: 'outside', take: 'rating', source?: 'tvmaze', after?: days } (A14 part 7) a number from a vetted outside
//               source: the episode's TVmaze rating (its rating.average, 0 to 10) as it stood `after` days after the episode aired
//               (OUTSIDE: 7 by default, 1 to MAX_OUTSIDE_DAYS), read once then and stored (outside_numbers, migration 0213), so every
//               league on the season reads the same number and a later rating never changes it. A number (the closest), an
//               over/under (its line) or a choice (its options ranges: "7-7.9", "8+"), asked each episode about that one. Its
//               fallback, from the start: the source had no rating by then (or the season isn't linked to it any more) voids it, no
//               points either way. Our check takes it only for a season linked to its TVmaze listing (ctx.tvmaze)
//             { by: 'players', take: majority | minority, of?, tie? } (A14 part 1) the players' own answers, as data (the
//               couch never decides what happened on the show: what's right is what you said, not what happened): the answer
//               most of you gave in its window (majority: "guess what most of us will pick; you score if you match the
//               majority"), or the one fewest did (minority), among the game's answers to it or, with `of`, to the game's
//               question it names (the same answer, asked the same way: "what will most of us say?"). One answer each: a
//               person or group (one of them), a yes or no, a choice or an over/under. Known once its window's first episode
//               has results as far as the viewer has seen (every answer is in by the lock; nobody sees another's before it:
//               answers.ts). Its fallbacks, from the start: fewer than two answers, or everyone saying the same on a
//               minority, void it (no points either way); a tie, `tie`: none (the default, void) or all (each tied one is
//               right). A game of questions only, with one lock for everyone (no late lock)
//           sports (L1 part 4b): { by: 'final', take: winner | total | margin, of? } a game's final (who wins, both sides'
//               points, the margin), a field's winner (whoever finishes first) or (G3 part 3) its top `place` (take: top, a
//               podium: { take: 'top', place: 3 }, a person answer picking up to 3, each who finishes in it right; ties at the
//               last place all in), a card's bout's (of: 'main', the main event,
//               the default, or the bout's id); | { by: 'stat', stat, take: most | least | value, of? } a stat in the game:
//               ({ by: 'stat', take: 'sum', points, byPosition? }: the people named, what each did at that table added up, nobody
//               right or wrong: Pick a few; its answer earns the sum, never a point each)
//               who has the most or least of it (of: a team, among its players; for the most, a list of players by their
//               provider's ids, ['espn:4240391', ...]: between them alone), or how many (of: a player's, a team's; left
//               out, the game's). A game an episode: asked each episode (once, on a game of one). Graded from the sports'
//               facts (answers.js sportsVerdict: facts.games, the game as of the viewer's moment)
//   beat    (A14 part 2) { by: 'bot', none? }: played against the bot's own call ("beat the bot: the AI makes its call too; you
//           score when you're right and it's wrong"). The bot makes its call before each window's first lock (asked once, before
//           the game's first episode), from only what anyone could know then, and it's kept apart from everyone's answers and
//           hidden until that lock (bot_calls, migration 0206; the server hands it to the grade as a fact: facts.bot); it's
//           graded by the same data as everyone's. A right answer scores only where the bot's call isn't right: a person or group
//           answer, each right pick the bot didn't name; a number, the closest only when it's closer than the bot's; a yes or no,
//           a choice or an over/under, only when the bot's call was wrong. It's never a seat on the couch nor a place on its table.
//           Its fallback, from the start: a window the bot made no call for (it was away, the game was made after it called) or
//           whose call is void (a group that didn't play as offered), `none`: plays (the default, BEAT: as if there were no bot,
//           every right answer scores) | void (that window doesn't count either way). One answer each: a person or group, a
//           yes or no, a number, an over/under or a choice (BEATS), settled by data (not by your own answers, the calls or
//           trivia), in a game of questions, never with a wager. Rightness is still your own call's (a life, co-op's saves, a
//           parlay's legs read whether you were right); only the points are the bot's to take
/** Step 5 (live calls): how a drive ends, as its call's choice says it (sports/window.ts windowCall's words). */
const DRIVE_ENDS = ['Touchdown', 'Field goal', 'Punt', 'Turnover'];
/** The answers a question may show as they're given (`shown: 'picked'`): each from a short list, so seeing one copies nothing a
 *  closest-number game turns on. */
const SHOWN_ANSWERS = ['side', 'person', 'group', 'yesNo', 'overUnder', 'choice'];

const TAKES = {
  results: ['winner', 'out', 'placed', 'top', 'stays', 'order', 'split', 'outlast', 'votes'],
  moment: ['happened', 'count', 'who', 'most', 'first', 'order'],
  role: ['who', 'end', 'count'],
  phase: ['starts', 'happened'],
  points: ['most', 'order'],
  calls: [],
  trivia: [],
  see: [],
  legs: [],
  fact: ['who'],
  players: ['majority', 'minority'],
  outside: ['rating'],
  final: ['winner', 'total', 'margin', 'bracket', 'top', 'wins', 'call'],
  stat: ['most', 'least', 'value', 'sum'],
  couch: [],
};
/** The settles that are the season's (known at its end): asked once, in a game that runs to the season's end. */
const SEASON_TAKES = ['results:winner', 'results:placed', 'results:top', 'results:split'];
/** The settles each kind of answer can be graded by ('by:take'). A choice is matched to whatever settles it: a count's (and
 *  an episode's) range, a yes or no, or names. */
const NUMBERS = ['moment:count', 'role:count', 'phase:starts', 'final:total', 'final:margin', 'final:wins', 'stat:value', 'outside:rating', 'results:votes'];
/** Who's right, as people (A8's confidence and chips are graded by any of them). */
const PEOPLE = ['results:winner', 'results:out', 'results:placed', 'results:top', 'results:stays', 'moment:who', 'moment:most', 'moment:first', 'role:who', 'role:end', 'points:most'];
/** A14 part 1: the players' own answers, as a settle ('by:take'). A choice takes them too (it takes anything). */
const PLAYERS_TAKES = ['players:majority', 'players:minority'];
const SETTLES_FOR = {
  person: [...PEOPLE, 'stat:most', 'stat:least', 'stat:sum', 'fact:who', 'final:winner', 'final:top', ...PLAYERS_TAKES, 'couch:'],
  group: ['results:out', 'moment:who', 'fact:who', ...PLAYERS_TAKES, 'couch:'],
  order: ['results:order', 'moment:order', 'points:order'],
  confidence: PEOPLE,
  chips: PEOPLE,
  split: ['results:split'],
  pairs: ['results:outlast'],
  side: ['final:winner', 'final:call'],
  // L4 part 2: a draw's winners, round by round.
  bracket: ['final:bracket'],
  yesNo: ['moment:happened', 'phase:happened', 'final:call', ...PLAYERS_TAKES, 'couch:'],
  // A number is a count, or an episode (which one a phase starts in, or a moment first happens in).
  number: [...NUMBERS, 'moment:first', 'couch:'],
  overUnder: [...NUMBERS, 'moment:first', ...PLAYERS_TAKES, 'couch:'],
  choice: null,
  calls: ['calls:'],
  trivia: ['trivia:'],
  see: ['see:'],
  ticket: ['legs:'],
};
/** A window's most episodes (asked every N; over N). */
const MAX_WINDOW = 10;
/** A late lock's hours past the air time (extras.lateLock, A7). */
const LATE_HOURS = [12, 24, 48, 72];
/** Whether a question is about a run of episodes (A7): asked every N, by phase, or each over N. */
const windowed = (q) => isObj(q) && (q.asked === 'every' || q.asked === 'phase' || (q.asked === 'each' && isInt(q.over, 2)));
/** A question about each person (A6), by its answer: what settles it for each of them, from their own moment (whether it
 *  happened to them, how many times) or whether they went home or stayed. */
const EACH_SETTLES_FOR = {
  yesNo: ['moment:happened', 'results:out', 'results:stays'],
  number: ['moment:count'],
  overUnder: ['moment:count'],
  choice: ['moment:happened', 'moment:count', 'results:out', 'results:stays'],
};
/** L3 part 2f part 2: a question asked of each game of the episode (each: 'game'), by its answer: who wins it, its total's or margin's
 *  range, or the closest to its total or margin. L3 part 3b: an over/under on each game's total, each game by its own line
 *  (`line: LINE_GAME`). */
const EACH_GAME_SETTLES_FOR = {
  side: ['final:winner'],
  choice: ['final:total', 'final:margin'],
  number: ['final:total', 'final:margin'],
  overUnder: ['final:total'],
};
/** L3 part 3b: an over/under's line that's the game's own (the provider's over/under on its total), the latest read when the
 *  question opens for answers in a league, kept then and never changed once anyone can answer (the server's: question_lines). */
const LINE_GAME = 'game';
/** The answers that name someone (a person) or something (a group), `pick` of them. */
const NAMES = ['person', 'group'];
/** The answers that rank people (A8), `pick` of them, up to MAX_ORDER (a whole cast's boot order). */
const RANKS = ['order', 'confidence'];
const MAX_ORDER = 24;
/** A8: an order's most places off that still score; most chips to spread; most pairs. */
const MAX_WITHIN = 5;
const MAX_CHIPS = 100;
const MAX_PAIRS = 12;
/** A8: the answers a wager goes on (one answer, right or wrong). */
const WAGERS = ['person', 'group', 'yesNo', 'choice', 'overUnder'];
/** A9: a wager of any of your points ('total'); how a right answer's points are shared; what a shrink counts. */
const WAGER_TOTAL = 'total';
/** C6, money: a stake's odds when the question leaves them out (A8's even money), and a bank's: its most at the start, and whether
 *  one at zero is out when the spec leaves it out (the lane's call, the user's to overrule: it plays on, its questions' own points
 *  able to bring it back). */
const ODDS = 'even';
const MAX_BANK = 10000;
const BANK = { out: false };
/** Round e3b (the user's rules, 2026-12-11): a bank's most bonus bets each episode; and the reserved window a seat's bonus bets'
 *  cover is graded under (AnswerLogic.grade's `earned`: "$bonus|episode"), which can never be a question's id (QUESTION_ID starts
 *  with a letter or a digit). */
const MAX_BONUS = 1000;
const BONUS_LINE = '$bonus';
/** Round e3b: what a right stake returns, times its stake (the stake back and its winnings): even money 2, a number as it is, null
 *  for the pool's (its share isn't known before the stakes are in) and for a question with no stake. */
const oddsTimes = (q) => (!isObj(q) || q.wager === undefined || q.odds === 'pool' || q.odds === 'likely' ? null : isNum(q.odds) ? q.odds : 2);
/**
 * A split bet (the user, 2026-12-12: "Can't decide? Pick two."): a stake on a person or group shared between up to `most` (a pile on each, or evenly where a bet was made without)
 * picks (2 to MAX_SPLIT), each share paying `odds` (what a right share returns, times: less than the single bet's, so one pick is
 * always worth more; the betting pool's 2.5, "wins 1½× each" beside a single's 3, "wins 2×"). Each share at least SPLIT_LEAST (a
 * win under 10 is never offered: the user's floor), in SPLIT_STEP's (10: at 1½× each a share wins a whole number). The question's `split`: { most, odds }.
 */
const MAX_SPLIT = 4;
const SPLIT_LEAST = 10;
const SPLIT_STEP = 10;
/** A question's split bet as read: { most, odds (a number, or 'likely': the name's own), least, step }, or null when it has none (or one that isn't). */
function splitBet(q) {
  if (!isObj(q) || !isObj(q.split) || q.wager === undefined || !NAMES.includes(q.answer) || q.odds === 'pool') return null;
  const t = oddsTimes(q);
  const { most, odds } = q.split;
  // Paying by how likely it is, each share pays what the name pays: no lower one of its own.
  if (q.odds === 'likely') return isInt(most, 2) && most <= MAX_SPLIT && odds === undefined ? { most, odds: 'likely', least: SPLIT_LEAST, step: SPLIT_STEP } : null;
  if (!(isInt(most, 2) && most <= MAX_SPLIT) || !(isNum(odds) && odds > 1 && t !== null && odds < t && Number.isInteger(odds * 2))) return null;
  return { most, odds, least: SPLIT_LEAST, step: SPLIT_STEP };
}
const SHARES = ['split', 'only'];
const SHRINK_PER = ['episode', 'change'];
/** A9: a parlay's legs (2 to MAX_LEGS, each one answer that's right or wrong) and its most multiplier; most parlays. */
const LEGS = ['person', 'group', 'yesNo', 'choice', 'number', 'overUnder'];
const MAX_LEGS = 4;
const MAX_TIMES = 10;
/** L4 part 1b: how many categories a game compares (Yahoo's baseball 5x5 is 10, its hockey 10; ESPN lets a league pick up to 20). */
const MAX_CATEGORIES = 20;
/** L4 part 1b: a categories game's ranks (rank.by): head to head by each category, by whoever wins more of them, or roto. */
const CATEGORY_RANKS = ['categories', 'matchups', 'roto'];
/** A spec scored by a sport's categories (score.by 'stats' with categories): their keys, else null. */
const categoriesOf = (s) => (isObj(s) && isObj(s.score) && s.score.by === 'stats' && Array.isArray(s.score.categories) ? s.score.categories : null);
/** L4 part 2: a squares grid's sizes (10 by 10, a digit a row; 5 by 5, two), how squares are taken (picked, or dealt at random), what
 *  a square nobody holds does (pays nobody, or rolls on to the next pay), and what a period whose end was never read does (pays on
 *  the final score, or nobody); a game's most pays (baseball's nine innings and the final) and a pay's latest period. */
const SQUARE_GRIDS = [10, 5];
const SQUARE_TAKES = ['pick', 'deal'];
const SQUARE_EMPTY = ['void', 'next'];
const SQUARE_UNREAD = ['final', 'void'];
const SQUARES = { grid: 10, take: 'pick', empty: 'void', unread: 'final' };
const MAX_SQUARE_PAYS = 10;
const MAX_PAY_PERIOD = 9;
/** L4 part 2: a bracket's right picks, worth doubling round by round from the first (ESPN's Tournament Challenge), or the same. */
const BRACKET_ROUNDS = ['double', 'same'];
const MAX_PARLAYS = 6;
/** A9 part 2: the most windows a draft's points multiply in (score.times), and what each one says when it is. */
const MAX_WHEN = 8;
const WHEN = ['episode', 'from', 'phase', 'finale'];
/** C3: a multiplier on how a holding joined (score.multiply): the most in a list for the Nth, and its defaults. */
const MAX_JOINED = 6;
const JOINED = { per: 'team', then: 'repeat' };
/** A14 part 3: a bounty's most points (in halves), and what it's on when the spec leaves it out. */
const MAX_BOUNTY = 10 * SCALE;
const BOUNTY = { on: 'votedOut' };
/** A14 part 4: secret roles' most seats, most points (in halves) and longest name, and what a spec leaves out. */
const MAX_ROLE_SEATS = 5;
const MAX_ROLE_POINTS = 10 * SCALE;
const MAX_ROLE_NAME = 20;
const ROLES = { count: 1, name: 'Traitor', on: 'out', deal: 'random', reveal: 'end', mates: true };
/** A14 part 5: the top scorer's twist: the most twists to choose from, a twist's longest name, the most hours before an episode airs
 *  the choice closes, and what a spec leaves out (tie: 'total' by the episode's points; by the standings, nothing breaks it). */
const MAX_TWISTS = 5;
const MAX_TWIST_NAME = 24;
const MAX_TWIST_HOURS = 48;
const TWIST = { who: 'top', by: 'episode', closes: 12, fallback: 'none' };
/** A10 part 1: a draft's most group slots (the user's "+1 or +2"), and a slot's defaults when the spec leaves them out (the
 *  user's to set: the plan's Noticed for A10). */
const MAX_GROUP_SLOTS = 2;
/** Step 2.4 (docs/PLAN-sports-ready.md): a draft's most IR places (MLB's default is Yahoo's 4), and what someone healthy left on IR
 *  does: blocks their seat's adds (Yahoo's and ESPN's rule, the default) or stays. */
const MAX_IR = 6;
const IR_HEALTHY = ['blocks', 'stays'];
const GROUP_SLOTS = { slots: 1, own: 'shared', swap: false, fallback: 'void', points: 'mean' };
/** A10 part 2: a pool's most lives, buybacks, mulligans and a buyback's most cost; a buyback's and a second pick's defaults when
 *  the spec leaves them out (the user's to set: the plan's Noticed for A10 part 2). A buyback's cost left out is one right
 *  pick's points (score.points, up to MAX_BUYBACK_COST): fullSpec fills it. */
const MAX_LIVES = 5;
/** And a couch's together (rank.by 'coop'): a season twice as long as most takes twice as many. */
const MAX_COOP_LIVES = 10;
const MAX_BUYBACKS = 3;
const MAX_MULLIGANS = 3;
const MAX_BUYBACK_COST = 20;
const BUYBACK = { times: 1, before: null };
const SECOND_PICK = { fallback: 'void' };
/** A11 part 2: a pick that never repeats, its fallback when the spec leaves it out (the user's to set: Noticed): a night you've
 *  picked everyone still in is a missed pick (the request's words, read strictly). */
const NEVER = { fallback: 'miss' };
/** A10 part 3: a spread draft's defaults when the spec leaves them out, and a draw's ownership (names out of a hat: each one
 *  different; the exclusive-or-shared count makes it shared where the pool doesn't cover it). The user's to set (Noticed). */
const DRAFT_ACROSS = { then: 'keep' };
const DRAW_OWN = 'exclusive';
/** A10 part 3b: a budget's most, and its defaults when the spec leaves them out (the user's to set: Noticed): everyone's 100 (the
 *  user's "everyone gets $100"), the lowest price or bid 1; a salary cap counts someone gone home as nothing; an auction fills a
 *  team its bids didn't from what's left at the lowest price. A cap's ceiling left out is ceilingFor's. A sealed bid sheet holds
 *  up to MAX_BIDS bids. */
const MAX_BUDGET = 1000;
const BUDGET = { total: 100, floor: 1 };
const CAP = { gone: 'zero' };
const AUCTION = { fallback: 'fill' };
/** A budget that holds what was paid (get.budget.holds 'paid'): how big a team can be. Its changes are its waivers' swaps (paidWaivers): one after each
 *  episode unless the game says another number, up to the whole team, or none; whoever goes home is always replaced, and is besides. */
const PAID_EACH = { min: 2, max: 5 };
const MAX_BIDS = 40;

/**
 * A salary cap's highest price when the spec leaves it out: the one that makes the middle price (what everyone costs before
 * anyone's scored: halfway between the lowest and the highest) the most a team of `each` can average within its budget, so an
 * average team fits and the cap bites once the data spreads the prices. Between the lowest price and the budget. Pure.
 */
function ceilingFor(total, each, floor) {
  if (!isInt(total, 1) || !isInt(each, 1) || !isInt(floor, 0)) return null;
  return Math.min(total, Math.max(floor, 2 * Math.floor(total / each) - floor));
}

/**
 * A draft's prices (A10 part 3b), as the engine plays them (state-logic.js PriceLogic, BudgetLogic, AuctionLogic, MarketLogic) and
 * the words say them, read the one way from a whole spec: { auction (true: what a castaway costs at the draft is a bid; false:
 * their price from the data, a salary cap), total (everyone's), floor (the lowest price or bid), ceiling and gone (a cap's, and a
 * market's after an auction: its prices from the data), fallback (an auction's), trade ({ fee }: part 3c's stock market, buying
 * and selling each week at the data's prices; absent without it), left (what the draft's money left over does: a market's, or one
 * said), holds ('paid': what was paid is what they cost while they're yours; absent, today's price is) }, or null for a draft without them.
 */
function budgetParts(s) {
  const g = isObj(s) && isObj(s.get) ? s.get : null;
  if (!g || g.by !== 'draft' || !isObj(g.budget)) return null;
  const b = g.budget;
  const auction = g.order === 'auction';
  const total = isInt(b.total, 1) ? b.total : BUDGET.total;
  const floor = isInt(b.floor, 0) ? b.floor : BUDGET.floor;
  const out = { auction, total, floor };
  const trade = isObj(b.trade) ? { fee: isInt(b.trade.fee, 0) ? b.trade.fee : TRADE.fee } : null;
  if (auction) out.fallback = own(VOCAB['get.budget.fallback'], b.fallback) ? b.fallback : AUCTION.fallback;
  if (!auction || trade) {
    out.ceiling = isInt(b.ceiling, 0) ? b.ceiling : ceilingFor(total, g.each, floor);
    out.gone = own(VOCAB['get.budget.gone'], b.gone) ? b.gone : CAP.gone;
  }
  if (trade) out.trade = trade;
  if (!auction && !trade && b.holds === 'paid') out.holds = 'paid';
  const left = own(VOCAB['get.budget.left'], b.left) ? b.left : trade ? MARKET_LEFT : null;
  if (left) out.left = left;
  return out;
}
/** A stock market (A10 part 3c): a draft with a budget that trades. */
const marketOf = (s) => !!(isObj(s) && isObj(s.get) && s.get.by === 'draft' && isObj(s.get.budget) && isObj(s.get.budget.trade));

/** A budget that holds what was paid: nobody's price moves while they're yours (state-logic.js PaidLogic). */
const paidOf = (s) => (budgetParts(s) || {}).holds === 'paid';

/** A10 part 4: keepers' defaults when the spec leaves them out (the user's to set: Noticed). One keeper each; someone who names
 *  nobody by the draft keeps their best who are back. What a keeper costs: their price where the draft is a stock market's (its
 *  cash), else a place on the team. */
const KEEP = { each: 1, fallback: 'best' };
const keepCostFor = (s) => (marketOf(s) ? 'price' : 'place');
/**
 * Keepers across seasons (A10 part 4: get.keep), as the engine plays them (state-logic.js KeeperLogic) and the words say them,
 * read the one way from a whole spec: { each, from, cost, fallback }, what it leaves out its defaults, or null for a game
 * without them.
 */
function keepParts(s) {
  const g = isObj(s) && isObj(s.get) ? s.get : null;
  if (!g || g.by !== 'draft' || !isObj(g.keep)) return null;
  const k = g.keep;
  return {
    each: isInt(k.each, 1) ? k.each : KEEP.each,
    from: typeof k.from === 'string' ? k.from : null,
    cost: own(VOCAB['get.keep.cost'], k.cost) ? k.cost : keepCostFor(s),
    fallback: own(VOCAB['get.keep.fallback'], k.fallback) ? k.fallback : KEEP.fallback,
  };
}

/**
 * A spread draft's bounds (A10 part 3: get.across) for a team of `each` over `groups` groups: no more than `most` from one,
 * at least `least` from each (while it has someone to take). Null when the show isn't divided (fewer than two groups): a
 * plain draft. Pure: SpreadLogic in state-logic.js plays it, the words and the count read it.
 */
function spreadBounds(each, groups) {
  if (!isInt(each, 1) || !isInt(groups, 2)) return null;
  return { least: Math.floor(each / groups), most: Math.ceil(each / groups) };
}

/**
 * Whether a pool covers every pick of an exclusive draft (the 9:10 PM decision, Decisions: "Exclusive or shared"): `people`
 * each taking `each` from `pool`, nobody sharing. Counted where the game drafts, and again wherever the pool shrinks (a later
 * stage's draft, a side draft, group slots among a handful of pairs: GroupSlotLogic counts each opening). Pure.
 */
function covers({ pool, people, each }) {
  return isInt(pool, 0) && isInt(people, 0) && isInt(each, 0) && people * each <= pool;
}

/**
 * The teams the exclusive count counts (A10 part 4b), from specProblems' ctx: `ctx.teams` when it's given (a team two people
 * share is one team: teams, not people), else `ctx.couch` (everyone their own team, the most there can be: fail closed). As
 * { n, said } ("7 of you", "6 teams"), or null when neither is a count.
 */
function teamsOf(ctx) {
  const c = isObj(ctx) ? ctx : {};
  if (isInt(c.teams, 1)) return { n: c.teams, said: c.teams === c.couch ? `${c.teams} of you` : `${c.teams} ${c.teams === 1 ? 'team' : 'teams'}` };
  return isInt(c.couch, 1) ? { n: c.couch, said: `${c.couch} of you` } : null;
}
const MAX_QUESTIONS = 12;
const MAX_PICK = 10;
const MAX_QUESTION_POINTS = 100 * SCALE;
// The most a square pays (a sport's: nothing of a show's is beside it).
const MAX_PAY = 100;
const MAX_OPTIONS = 12;
const QUESTION_ID = /^[A-Za-z0-9][\w.-]{0,39}$/;

// The settings' own vocabularies, as state-logic.js reads them (WaiverLogic, the draft timer, side bets).
const REPLACE_RULES = ['always', 'whenShort', 'windows', 'never'];
const WINDOW_SCHEDULES = ['everyEpisode', 'every', 'manual'];
const WAIVER_FEELS = ['casual', 'balanced', 'competitive'];
const WAIVER_ORDERS = ['rolling', 'leastPoints', 'mostPoints'];
const WAIVER_HOURS = [12, 24, 48];
const DRAFT_TIMERS = [0, 60, 120];
const MAX_BET_POINTS = 3 * SCALE;
const JOINS = ['open', 'ask', 'locked'];

// The extras: { waivers, bets, calls, draft, join, hideStarters, lockedDown }
//   waivers       a draft's mid-season moves, or null (no waivers: shared Outlast, no draft):
//                 { feel, replace, short, windows: { schedule, every, swaps }, order, hours, freeAgency, autoFill }
//                 and `from: { phase }` (or `{ episode }`: after that episode, halfway on a show with no later stage) when they start with a phase of the season (none before it; a window replacing
//                 everyone who's out after its first episode, then the usual schedule: WaiverLogic.startsAt)
//                 (replaceRule, replenishAt, waiverWindows, replenishOrderBy, waiverProcessHours, ...: WaiverLogic)
//   bets          side bets ("Predictions", graded by whoever runs the game): { points } (each new one's), or null. Only
//                 beside a draft, the games that score them (A4: a pool, Weekly Calls and Weekly Bingo never did)
//   calls         a Survival Pool's weekly Who goes home? call beside the pick (the public pool): counted, not ranked
//   draft         a draft's room: { at: ISO | null, timer: 0 | 60 | 120 (seconds a pick), away: wait | queue }
//   join          who can join: open (anyone on the couch) | ask | locked (nobody new) | null (recommended: open where
//                 castaways can be on several teams, else ask)
//   hideStarters  a lineup's starters stay hidden until the lock
//   lockedDown    Lock it down: nobody new joins and the rules don't change for the season
//   lateLock      RETIRED (BACKLOG 64, 2026-11-13): the game's pace decides who a move stays open for (GhostLogic.pace: how it's
//                 run, not part of the spec). A spec that carries one is still valid; nothing reads, describes or offers it.
//                 It was (A7) a game of questions' late lock: { hours: 12 | 24 | 48 | 72 }, or null. Someone who hasn't seen an
//                 episode can still answer its questions after it starts, until they've seen it, up to that many hours past
//                 its air time; everyone else's answers stay hidden from them until then
//   forgot        what goes in for somebody who leaves an episode: 'guess', drawn once it's closed for them by how likely each is from what they'd seen by then (bot-logic.js guesses),
//                 never for a question with a stake on it. Left out (or null): nothing, as every game before 2027
//   seats         (A10 part 4b) a team two people share: { people: 2 to MAX_SEAT_PEOPLE }, how many accounts can hold one seat
//                 (a second joins by an invite to that seat, while it has room). Left out (or null): one a seat, as every game
//                 today; fullSpec leaves it out then, so no stored spec changes. Not beside Weekly Calls or Weekly Bingo, or a
//                 pool's weekly call: those are each person's own (a call, a card), so a seat has nothing to share

/** Waivers off: a draft as Start a game makes one today (nothing replaced, windows only when opened). */
const NO_WAIVERS = {
  feel: 'balanced',
  replace: 'never',
  short: null,
  windows: { schedule: 'manual', every: 3, swaps: 0 },
  order: 'rolling',
  hours: 24,
  freeAgency: true,
  autoFill: true,
};
/** A10 part 3c: a stock market's defaults when the spec leaves them out (the user's to set: Noticed). A trade costs nothing; a
 *  draft's money left over is cash to trade with. Its trades are its waivers' moves, so a market whose spec leaves its waivers out
 *  gets marketWaivers: a window after every episode, its whole team tradeable in each (a swap sells one still in), and someone gone
 *  home sold and replaced whenever (replace 'always'); the rest as waivers off. */
const TRADE = { fee: 0 };
const MARKET_LEFT = 'cash';
const marketWaivers = (each) => ({ ...NO_WAIVERS, replace: 'always', windows: { schedule: 'everyEpisode', every: 3, swaps: isInt(each, 1) ? each : 1 } });
/** Whoever goes home replaced, and one change besides after every episode: a budget that holds what was paid, where its spec leaves its waivers out. */
const paidWaivers = () => ({ ...NO_WAIVERS, replace: 'always', windows: { schedule: 'everyEpisode', every: 3, swaps: 1 } });
const DRAFT_ROOM = { at: null, timer: 0, away: 'wait' };
const BETS = { points: 1 };
/** A10 part 4b: a seat two people share. Its default when the spec says `seats: {}` (the user's to set: Noticed), and the most
 *  accounts one seat holds. */
const SEATS = { people: 2 };
const MAX_SEAT_PEOPLE = 4;
// A11 part 1: a race's finish line (rank.race.to), and players knocked out (rank.cut): up to MAX_CUTS of them, each sending
// 1 to MAX_CUT_OUT (or half); what a cut leaves out are the defaults (CUT: one goes, a tie at the line keeps them all, a night
// nobody goes home cuts like any other). The defaults are the user's to set (A11 part 1's Noticed).
const MAX_RACE = 1000 * SCALE;
const MAX_CUTS = 4;
const MAX_CUT_OUT = 20;
const CUT = { out: 1, tie: 'keep', quiet: 'cut' };
const CUT_AT = ['every', 'episode', 'phase'];
// A11 part 2: last one standing's end when the spec leaves it out (the user's to set: Noticed), as each was built: a draft that
// cuts ends once one is left (part 1); a pool with lives plays to its end, and the night everyone left goes out they're all out,
// ranked by their points (A10 part 2). Read by knockoutParts and poolParts, never filled in (a stored spec reads the same).
const DRAFT_END = { oneLeft: 'ends' };
const POOL_END = { oneLeft: 'plays', allOut: 'points' };
// A11 part 2b: a game of questions that knocks players out ends once one is left, as a draft that cuts does; the night everyone
// left goes out (lives) they're all out, ranked by their points, as a pool's (the user's to set: Noticed).
const ANSWERS_END = { oneLeft: 'ends', allOut: 'points' };
// A11 part 3: a co-op game's night costs the couch a life unless one of you saw it coming (the user's to set: Noticed). Read by
// answerParts, never filled in.
const COOP = { saves: 'one' };
// A11 part 4: head to head's fallbacks when the spec leaves them out (the user's to set: Noticed): with an odd number of you,
// whoever the round robin leaves out plays the median of everyone else's points; a night nobody scores counts for nobody. Read by
// matchupParts, never filled in. The playoffs take 2 to MAX_PLAYOFF_TEAMS, a round an episode (playoffRounds).
const MATCHUPS = { odd: 'median', quiet: 'skip', tie: 'half' };
/** How a level game is settled in a league made from now on (rank.tie): 'season', to whoever has more points this season. A league that
 *  says nothing plays MATCHUPS.tie, as every one made before the dial does, so nothing anybody has seen moves. This is the one place to
 *  change it: newTies writes it into a game as it's made. */
const NEW_TIE = 'season';
const MAX_PLAYOFF_TEAMS = 8;
/** The rank keys that are head to head's (beside rank.by 'matchups'): a rank that says one is head to head, and the settings carry
 *  them (rankMatchups). */
const MATCHUP_KEYS = ['playoffs', 'odd', 'quiet', 'tie'];
/** How many rounds the playoffs take, one an episode: 2 teams 1 (the final), 3 or 4 two, 5 to 8 three (a bracket short of
 *  seeds gives the top seeds byes). */
const playoffRounds = (teams) => Math.ceil(Math.log2(teams));
/**
 * Head to head (A11 part 4: rank.by 'matchups'), read the one way from a whole spec: { odd: median | bye, quiet: skip | tie, playoffs:
 * { teams, rounds, from (its first round, when the spec says it; else null: the game's last `rounds` episodes) } | null }, the
 * defaults MATCHUPS; null for a game that isn't head to head, or one the engine doesn't play it on: a draft's (part 4), a game of
 * questions' (part 4b, its episodes' points from its answers' walk) and (C2 part 4b) a pool's, on what each episode's pick earned.
 */
function matchupParts(s) {
  if (!isObj(s) || !isObj(s.rank) || s.rank.by !== 'matchups' || !isObj(s.get) || !perEpisode(s)) return null;
  // L4 part 1b: head to head on categories isn't on points: categoryParts reads it.
  if (categoriesOf(s)) return null;
  return { ...h2hParts(s.rank), tie: own(VOCAB['rank.tie'], s.rank.tie) ? s.rank.tie : MATCHUPS.tie };
}
/** A game being made settles a level game as leagues do from now on (NEW_TIE), in it and each of its stages, unless it says. Only for a
 *  game being made: one that's there keeps what it has. */
function newTies(s) {
  if (!isObj(s)) return s;
  if (Array.isArray(s.stages)) for (const st of s.stages) if (isObj(st)) newTies(st.game);
  if (isObj(s.rank) && s.rank.by === 'matchups' && s.rank.tie === undefined && !(isObj(s.score) && Array.isArray(s.score.categories))) s.rank = { ...s.rank, tie: NEW_TIE };
  return s;
}
/** Head to head's parts from a rank (matchupParts', and categoryParts' head to head by categories): its odd one out and quiet week
 *  as said, else MATCHUPS', and its playoffs. */
function h2hParts(r) {
  const p = isObj(r.playoffs) && isInt(r.playoffs.teams, 2) && r.playoffs.teams <= MAX_PLAYOFF_TEAMS ? r.playoffs : null;
  return {
    odd: own(VOCAB['rank.odd'], r.odd) ? r.odd : MATCHUPS.odd,
    quiet: own(VOCAB['rank.quiet'], r.quiet) ? r.quiet : MATCHUPS.quiet,
    playoffs: p ? { teams: p.teams, rounds: playoffRounds(p.teams), from: isInt(p.from, 1) ? p.from : null } : null,
  };
}
/**
 * L4 part 1b: a game ranked by a sport's categories, read the one way from a whole spec: { by: categories (head to head, each
 * category won a win) | matchups (head to head, whoever wins more categories) | roto, categories: [keys], odd, quiet, playoffs }
 * (head to head's as matchupParts reads them, its defaults MATCHUPS; roto's null), or null for a game that isn't one.
 */
function categoryParts(s) {
  const cats = categoriesOf(s);
  if (!cats || !isObj(s.rank) || !CATEGORY_RANKS.includes(s.rank.by)) return null;
  const r = s.rank;
  return { by: r.by, categories: cats.slice(), ...(r.by === 'roto' ? { odd: null, quiet: null, playoffs: null } : h2hParts(r)) };
}
/**
 * L4 part 2: a squares game, read the one way from a whole spec: { grid, take, each (null: as many as anyone likes, or as go round
 * evenly), pays: [{ at, points }] (in the order they're paid: the check says so), empty, unread } with SQUARES' defaults, or null
 * for a game that isn't one.
 */
function squaresParts(s) {
  if (!isObj(s) || !isObj(s.get) || s.get.by !== 'squares' || !isObj(s.score) || s.score.by !== 'squares' || !Array.isArray(s.score.pays)) return null;
  const g = s.get;
  const sc = s.score;
  const pays = sc.pays.filter((p) => isObj(p)).map((p) => ({ at: p.at, points: p.points }));
  return {
    grid: SQUARE_GRIDS.includes(g.grid) ? g.grid : SQUARES.grid,
    take: SQUARE_TAKES.includes(g.take) ? g.take : SQUARES.take,
    each: isInt(g.each, 1) ? g.each : null,
    pays,
    empty: SQUARE_EMPTY.includes(sc.empty) ? sc.empty : SQUARES.empty,
    unread: SQUARE_UNREAD.includes(sc.unread) ? sc.unread : SQUARES.unread,
  };
}
// C5: a week's winner's fallback when the spec leaves it out (the user's to set: Noticed): a week two or more top, each of them wins
// it. Read by weekParts, never filled in. A pick of several each episode takes up to MAX_PICKS; `only` names up to MAX_ONLY moments.
const WEEKS = { ties: 'all' };
const MAX_PICKS = 8;
const MAX_ONLY = 40;
/** C5: a pick each episode scored by what they do (score.by 'moments'), one person or several: its series of totals is the draft's
 *  walk's (each episode its picks' moments), so it ranks as a lineup does: by its points, weeks won or head to head. */
const momentsPick = (s) => isObj(s) && isObj(s.get) && s.get.by === 'pick' && isObj(s.score) && s.score.by === 'moments';
/** C5: whether a game plays weeks won or head to head on its series of totals: a draft, a game of questions, a pool by its points,
 *  a pick scored by moments. */
const perEpisode = (s) => s.get.by === 'draft' || questionsGame(s) || poolByPoints(s) || momentsPick(s);
/**
 * C5: weeks won (rank.by 'weeks'), read the one way from a whole spec: { ties: all | split | none }, the default WEEKS; null for a
 * game that doesn't rank by weeks won, or one the engine doesn't play it on (perEpisode's, as head to head).
 */
function weekParts(s) {
  if (!isObj(s) || !isObj(s.rank) || s.rank.by !== 'weeks' || !isObj(s.get) || !perEpisode(s)) return null;
  return { ties: own(VOCAB['rank.ties'], s.rank.ties) ? s.rank.ties : WEEKS.ties };
}
/**
 * C5: what one moment counts in a game scored by moments: its points (the spec's, else the rulebook's own `dflt`), and nothing for
 * one score.only leaves out; with hits counted (score.hits), a hit is a hit, worth 1: every moment score.only names, or with no list
 * every one the game scores points for (more than 0: a penalty is no objective). Points never weight a hit, they only say which
 * moments count: a league read from its settings carries the rulebook's points filled in, so a weight couldn't be told from the
 * default. A game with neither reads exactly as before.
 */
function momentWorth(score, id, dflt, at) {
  // C7: `at`, the moments that count where only some do, worked out for the episode (onlyAt: the card's that week).
  const only = Array.isArray(at) ? at : Array.isArray(score.only) ? score.only : null;
  if (only && !only.includes(id)) return 0;
  const given = pointsMap(score.points) && Object.prototype.hasOwnProperty.call(score.points, id) && isNum(score.points[id]) ? score.points[id] : undefined;
  const points = given !== undefined ? given : dflt;
  if (score.hits !== undefined) return only || points > 0 ? 1 : 0;
  return points;
}
/** A rank's said end value, else the default. */
const endOf = (rank, key, dflt) => (isObj(rank) && own(VOCAB[`rank.${key}`], rank[key]) ? rank[key] : dflt[key]);
/** A draft's race and cuts (A11 part 1), read the one way from a whole spec: { race: { to } | null, cuts: [...], oneLeft (part 2:
 *  ends | plays, for a draft that cuts) }, or null for a game with neither (every game before it). */
function knockoutParts(s) {
  if (!isObj(s) || !isObj(s.get) || s.get.by !== 'draft' || !isObj(s.rank)) return null;
  const race = isObj(s.rank.race) && isInt(s.rank.race.to, 1) ? { to: s.rank.race.to } : null;
  const cuts = Array.isArray(s.rank.cut) ? s.rank.cut.filter((c) => isObj(c) && isObj(c.at)).map((c) => ({ ...CUT, ...c })) : [];
  return race || cuts.length ? { race, cuts, oneLeft: endOf(s.rank, 'oneLeft', DRAFT_END) } : null;
}
/** A game of questions: nothing held, scored by its own questions (not Weekly Calls' calls). */
const questionsGame = (s) => isObj(s) && isObj(s.get) && s.get.by === 'none' && isObj(s.score) && s.score.by === 'answers' && Array.isArray(s.ask) && s.ask.length > 0 && !callsAsk(s.ask);
/** A pool: a pick each episode, scored by whether it stays in (or scores). */
const isPool = (s) => isObj(s) && isObj(s.get) && s.get.by === 'pick' && isObj(s.score) && s.score.by === 'survive';
/** C2 part 4b: a pool ranked by its points (a right pick's: rank 'total') or head to head on them ('matchups'), with nobody knocked
 *  out: no lives (they knock players out, and rank by the streak or last one standing), no race, no cuts. Its series of totals is
 *  its picks' (state-logic.js PickEmLogic.series), so teams of players and a handicap play on it too. */
const lastedQuestion = (s) => (isObj(s) && Array.isArray(s.ask) ? s.ask.find((q) => isObj(q) && q.asked === 'once' && q.answer === 'person' && isInt(q.pick, 2) && isObj(q.settle) && q.settle.by === 'results' && q.settle.take === 'top') || null : null);
const poolByPoints = (s) => isPool(s) && isObj(s.rank) && (s.rank.by === 'total' || s.rank.by === 'matchups' || s.rank.by === 'weeks') && s.score.lives === undefined && s.rank.race === undefined && s.rank.cut === undefined;
/** Why a pool with lives can't rank by its points or head to head: the one sentence every check says it in. */
const POOL_LIVES = "A pool with lives knocks players out, so it ranks by its streak or last one standing: head to head plays everyone each week, and ranked by points someone out would just stop scoring";
/** A question a life can ride on (A11 part 2b): asked each episode, about that episode alone, so it's right or wrong once that
 *  episode's results are in. */
const livesQuestion = (q) => isObj(q) && q.asked === 'each' && !(Number.isInteger(q.over) && q.over > 1) && q.answer !== 'ticket';
/** C7: a question a life rides on unless the spec says which: one about its episode alone, never a card's (its lines are new each
 *  week: a life rides on the game's own questions). */
const lifeRides = (q) => livesQuestion(q) && !(isObj(q) && q.card !== undefined);
/**
 * A game of questions' race, cuts and lives (A11 part 2b: rank.race and rank.cut on its answers' points, score.lives), read the one
 * way from a whole spec: { race: { to } | null, cuts, lives (null: none), on (the questions a wrong answer, or none, costs a life
 * on: score.livesOn, else every one asked each episode about it alone), oneLeft (with lives or cuts), allOut (with lives), coop
 * (A11 part 3: rank.by 'coop' with lives, the couch's together: { saves }, its default COOP; else null) }, their defaults
 * ANSWERS_END; null for a game of questions with none of them (every one before it) or a game that isn't one. A co-op game knocks
 * nobody out (its lives are everyone's), so it has no oneLeft or allOut. A11 part 4b: head to head (matchups, matchupParts' or
 * null), whose episodes' points the walk hands over (its series), so a game of questions played head to head is walked too. A11
 * part 5: teams of players (teams, teamParts' or null), walked and handed over the same way. Part 5b: a handicap (handicap,
 * handicapParts' or null), its points added on the walk, episode by episode.
 */
function answerParts(s) {
  if (!questionsGame(s)) return null;
  const rank = isObj(s.rank) ? s.rank : {};
  const race = isObj(rank.race) && isInt(rank.race.to, 1) ? { to: rank.race.to } : null;
  const cuts = Array.isArray(rank.cut) ? rank.cut.filter((c) => isObj(c) && isObj(c.at)).map((c) => ({ ...CUT, ...c })) : [];
  const lives = isInt(s.score.lives, 1) ? s.score.lives : null;
  const matchups = matchupParts(s);
  // A11 part 5: teams of players, whose points the walk hands over episode by episode (its series), as head to head's.
  const teams = teamParts(s);
  // A11 part 5b: a handicap, whose points the walk adds episode by episode, so a game of questions with one is walked too.
  const handicap = handicapParts(s);
  // C5: weeks won, each episode's points what its answers settled by then add (the walk's series), as head to head's.
  const weeks = weekParts(s);
  // C6: a bank at zero that's out (bankOf's out), whoever's on nothing after a night going out as a life lost does.
  const bank = bankOf(s);
  const broke = !!(bank && bank.out);
  if (!race && !cuts.length && lives === null && !matchups && !teams && !handicap && !weeks && !broke) return null;
  const on = lives === null ? [] : Array.isArray(s.score.livesOn) ? s.score.livesOn.filter((id) => typeof id === 'string') : s.ask.filter(lifeRides).map((q) => q.id);
  const coop = lives !== null && rank.by === 'coop' ? { saves: own(VOCAB['score.saves'], s.score.saves) ? s.score.saves : COOP.saves } : null;
  return {
    race, cuts, lives, on,
    oneLeft: !coop && (lives !== null || cuts.length || broke) ? endOf(rank, 'oneLeft', ANSWERS_END) : null,
    allOut: !coop && lives !== null ? endOf(rank, 'allOut', ANSWERS_END) : null,
    coop,
    matchups,
    teams,
    handicap,
    weeks,
    // Only when it's on, so every game before C6 reads its parts as it did.
    ...(broke ? { broke } : {}),
  };
}
/**
 * C6, money: a game of questions' bank (score.bank), read the one way from a whole spec: { start, out, bonus, most } (out's default
 * BANK's; bonus 0 and most null when the spec leaves them out), or null for a game without one. Everyone starts with `start` (a line
 * of their own before the first episode: their points, as the table shows them, start there), every stake is drawn from it (held to
 * what's left of it, less what's on the line still to settle), and with `out` whoever's on nothing after a night is out
 * (answerParts' broke).
 * Round e3b (the user's rules, 2026-12-11), both off unless the spec says them, so every bank before them reads and plays as it did:
 *   bonus  bonus bets every seat gets each episode, that episode's only (used on its stakes or lost when it locks). A stake is drawn
 *          from them first; a right stake wins its winnings whichever it was drawn from, and an episode's bonus bets cover its
 *          losing stakes first (AnswerLogic.grade: the cover is a line of its own, BONUS_LINE's window). With them a bank may
 *          start at 0 (the pure use-or-lose game) and nobody's is ever out of play (`out` reads false).
 *   most   the most a seat may draw from its bank in one episode (stakes past its bonus bets): how big one night's swing can be.
 * The arithmetic is the wallet's (../wallet: terms, room, covered); the stake's limit is answers.js stakeMost's.
 */
function bankOf(s) {
  if (!isObj(s) || !isObj(s.score) || s.score.by !== 'answers' || !isObj(s.score.bank)) return null;
  const b = s.score.bank;
  const bonus = isInt(b.bonus, 1) && b.bonus <= MAX_BONUS ? b.bonus : 0;
  if (!(isInt(b.start, bonus ? 0 : 1) && b.start <= MAX_BANK)) return null;
  const most = isInt(b.most, 1) && b.most <= MAX_BANK ? b.most : null;
  // The most bonus bets on one bet (the user, 2026-12-12): only beside bonus bets, below them.
  const one = bonus && isInt(b.one, 1) && b.one < bonus ? b.one : null;
  return { start: b.start, out: bonus ? false : b.out === undefined ? BANK.out : b.out === true, bonus, most, one };
}
/** C6: whether a question's stake is drawn from your points as they stand (A9's wager of any of them, 'total') or, beside a bank
 *  (bankOf's), from the bank (any stake): what the server holds a new stake to, less what's on the line still to settle. */
const drawsOnBank = (q, bank) => isObj(q) && q.wager !== undefined && (q.wager === WAGER_TOTAL || !!bank);
/**
 * A bank's problems (C6), as [[at, problem]]: { start: 1 to MAX_BANK, out?: true | false }, on a game with a stake to draw from it
 * (a wager on one of its questions), ranked by its points (the total, last one standing, a race past the start, cuts, teams, a
 * handicap). Not head to head or weeks won: they read what each episode adds, and a bank's start is there before any (the first week
 * would carry it). Not co-op: its lives are the couch's together, with nothing for a bank to rank.
 * Round e3b: bonus?: 1 to MAX_BONUS (bonus bets each episode: with them the start may be 0, `out` is refused, since nobody's bank is
 * ever out of play, and a stake asked each episode has to be there to use them on); most?: 1 to MAX_BANK (the most from the bank
 * each episode); one?: 1 to fewer than the bonus (the most bonus bets one bet may use, the user's of 2026-12-12: the rest of a bet
 * is the bank's).
 */
function bankProblems(b, s) {
  const top = MAX_BANK.toLocaleString('en-US');
  if (!isObj(b)) return [['', `A bank is { start: 1 to ${top}, out?: true, bonus?: 1 to ${MAX_BONUS.toLocaleString('en-US')}, most?: 1 to ${top}, one?: fewer than the bonus }`]];
  const out = [];
  const bonus = b.bonus !== undefined;
  if (bonus && !(isInt(b.bonus, 1) && b.bonus <= MAX_BONUS)) out.push(['.bonus', `Free chips each episode are a whole number, 1 to ${MAX_BONUS.toLocaleString('en-US')} (leave it out for none)`]);
  if (b.most !== undefined && !(isInt(b.most, 1) && b.most <= MAX_BANK)) out.push(['.most', `The most from a bank each episode is a whole number, 1 to ${top} (leave it out for no limit)`]);
  if (b.one !== undefined) {
    if (!bonus) out.push(['.one', 'The most free chips on one bet needs free chips each episode']);
    else if (!(isInt(b.one, 1) && isInt(b.bonus, 1) && b.one < b.bonus)) out.push(['.one', `The most free chips on one bet is a whole number, 1 to ${isInt(b.bonus, 2) ? b.bonus - 1 : 1} (leave it out for any of them)`]);
  }
  // A bank of nothing is only a game with bonus bets to play (the pure use-or-lose game).
  if (!(isInt(b.start, bonus ? 0 : 1) && b.start <= MAX_BANK)) out.push(['.start', `A bank starts with ${bonus ? 0 : 1} to ${top}`]);
  if (b.out !== undefined && typeof b.out !== 'boolean') out.push(['.out', 'A bank at zero is out (true), or plays on (false)']);
  else if (bonus && b.out === true) out.push(['.out', "With free chips each episode nobody's bank is ever out of play"]);
  if (!(Array.isArray(s.ask) && s.ask.some((q) => isObj(q) && q.wager !== undefined))) out.push(['', 'A bank is for stakes: stake on at least one question (a wager)']);
  // Bonus bets are an episode's: a stake asked once has none (the wallet's: outside any period).
  else if (bonus && !s.ask.some((q) => isObj(q) && q.wager !== undefined && q.asked !== undefined && q.asked !== 'once')) out.push(['.bonus', 'Free chips are for each episode: stake on a question asked each episode']);
  const rank = isObj(s.rank) ? s.rank : {};
  if (rank.by === 'matchups' || rank.by === 'weeks') out.push(['', "Head to head and weeks won read what each episode adds, and a bank's start is there before any: rank by the total"]);
  if (rank.by === 'coop') out.push(['', "Co-op plays for lives together: a bank has nothing to rank there"]);
  if (isObj(rank.race) && isInt(rank.race.to, 1) && isInt(b.start, 1) && rank.race.to <= b.start) out.push(['', `A race with a bank runs past its start: to more than ${b.start}`]);
  return out;
}
// A11 part 5: teams of players' defaults when the spec leaves them out (the user's to set: Noticed): drawn at the game's start, a
// team's points its members' mean (fair however big each team is), someone on no team when they start counting put on the
// smallest. Read by teamParts, never filled in. Up to MAX_PLAYER_TEAMS teams, a name up to MAX_TEAM_NAME characters.
const TEAMS = { made: 'draw', score: 'mean', unplaced: 'smallest' };
const MAX_PLAYER_TEAMS = 6;
const MAX_TEAM_NAME = 24;
/**
 * Teams of players (A11 part 5: rank.teams), read the one way from a whole spec: { of, made, score, unplaced, names (one a team: the
 * spec's, else null) }, the defaults TEAMS; null for a game that isn't played in teams, or one the engine doesn't play them on
 * (teamsFit), made a way that plays now.
 */
function teamParts(s) {
  if (!isObj(s) || !isObj(s.rank) || !isObj(s.rank.teams) || !isObj(s.get)) return null;
  const t = s.rank.teams;
  if (!(isInt(t.of, 2) && t.of <= MAX_PLAYER_TEAMS)) return null;
  if (!teamsFit(s)) return null;
  // Made a way that isn't one (part 5c: the show's own groups, refused) plays no teams, never the default's draw.
  if (t.made !== undefined && own(VOCAB['rank.teams.made'], t.made) !== 'now') return null;
  const made = t.made === undefined ? TEAMS.made : t.made;
  const names = Array.from({ length: t.of }, (_, i) => (Array.isArray(t.names) && typeof t.names[i] === 'string' && t.names[i].trim() ? t.names[i].trim() : null));
  return {
    of: t.of,
    made,
    score: own(VOCAB['rank.teams.score'], t.score) ? t.score : TEAMS.score,
    unplaced: own(VOCAB['rank.teams.unplaced'], t.unplaced) ? t.unplaced : TEAMS.unplaced,
    names,
  };
}
/**
 * Whether the engine plays teams of players on a whole spec's game and rank: a draft ranked by the teams' points (C2 part 4b: a race
 * between them too), head to head between them with nobody racing, or last team standing (C2 part 4b: its cuts on the teams'
 * totals, a race beside them or not); a game of questions by their points or head to head, with no race (its walk works each
 * night's points out from who's out so far, seat by seat: teams knocked out or racing aren't built on it); a pool by its points or
 * head to head (C2 part 4b: poolByPoints). Weekly Calls, Weekly Bingo, co-op and a stock market's worth aren't (teamProblems says
 * why).
 */
function teamsFit(s) {
  const r = s.rank;
  // C5: weeks won between the teams wherever head to head between them plays.
  const h2h = r.by === 'matchups' || r.by === 'weeks';
  if (s.get.by === 'draft') return r.by === 'total' || (h2h && r.race === undefined) || (r.by === 'standing' && Array.isArray(r.cut) && r.cut.length > 0);
  if (questionsGame(s)) return (r.by === 'total' || h2h) && r.race === undefined;
  if (momentsPick(s)) return (r.by === 'total' || h2h) && r.race === undefined && r.cut === undefined;
  return poolByPoints(s);
}
// A11 part 5b: a handicap's defaults when the spec leaves them out (the user's to set: Noticed): for newcomers, new to the couch. Read
// by handicapParts, never filled in. Up to MAX_HANDICAP points an episode.
const HANDICAP = { who: 'new', newTo: 'couch' };
const MAX_HANDICAP = 50 * SCALE;
// A12 part 1: a game in stages: 2 to MAX_STAGES of them, a name up to MAX_STAGE_NAME; the overall's points for each place, 1 to
// MAX_PLACES of them; OVERALL its default; the games a stage can be (A12 part 4a: bingo and Weekly Calls too, their tables the
// server's counts).
const MAX_STAGES = 6;
const MAX_STAGE_NAME = 40;
const MAX_PLACES = 12;
const OVERALL = { by: 'points' };
const STAGE_KINDS = ['classic-draft', 'active-roster', 'pickem', 'questions', 'weekly-bingo', 'weekly-calls'];
// A12 part 2: a stage a format change starts: its `on` when it leaves parts out (the kinds that count "major", F3's MAJOR: F1's
// question 5, the user's to decide; once, not again), how the game takes a change by default (by itself, with an undo; with the
// maker's OK, the stage starting if nobody answers by its lock), and the most copies a stage that starts again makes (a change past
// them is held: the last copy plays on). The defaults are the user's (Noticed).
const ON_CHANGE = { change: MAJOR, again: false };
const CHANGES = { ok: 'auto', unanswered: 'start' };
const MAX_COPIES = 12;
// A12 part 3: a side stage's `side` when it leaves `held` out (2 episodes: F1 measured most groupings lasting one, so a side stage
// opens only for one that held; the user's to decide), and the most a grouping can be asked to hold.
const SIDE = { held: 2 };
const MAX_HELD = 6;
// A12 part 4b: a show's id (its slug, as a league's settings.showId), and the highest season number a stage can name.
const SHOW_ID = /^[a-z0-9][a-z0-9-]{0,79}$/;
const MAX_SEASON = 999;
/** A12 part 4b: the season a stage plays on when it isn't the game's own ({ show, number }), or null for the game's own. */
function stageSeason(st) {
  if (!isObj(st) || !isObj(st.season)) return null;
  return { show: st.season.show, number: st.season.number };
}
/** A12 part 4b: a season's key, "<show>/<number>" (ctx.seasons is keyed by it), or null when it isn't one. */
const seasonKey = (x) => (isObj(x) && typeof x.show === 'string' && x.show && Number.isInteger(x.number) ? `${x.show}/${x.number}` : null);
/** A12 part 4b: two stages on the same season (both the game's own, or both the same other one). */
const sameSeason = (a, b) => seasonKey(stageSeason(a)) === seasonKey(stageSeason(b));
/** A12 part 4b: a game in stages any of whose stages plays on another season. */
const onSeasons = (list) => Array.isArray(list) && list.some((st) => stageSeason(st) !== null);
/** A12 part 4b: a game in stages one of whose own stages plays on another season: its end is its stages' (StageLogic), never its
 *  season's, and its span its own stages' on its own season. */
const crosses = (list) => Array.isArray(list) && list.slice(0, mainCount(list)).some((st) => stageSeason(st) !== null);
/** A12 part 4b: the index of the stage before stage k on the same season (a stage on another season in between counts its own
 *  episodes), or -1: what the one-after-another rule compares it with. */
function prevOnSeason(list, k) {
  let i = k - 1;
  while (i >= 0 && !sameSeason(list[i], list[k])) i--;
  return i;
}
/** A12 part 3: a stage's `side` whole ({ held }), or null for one of the game's own stages. */
function stageSide(st) {
  if (!isObj(st) || !isObj(st.side)) return null;
  return { held: isInt(st.side.held, 1) ? st.side.held : SIDE.held };
}
/** A12 part 3: a stage that says it's a side stage (whatever its `side` is: one that isn't { held } is refused, never one of the
 *  game's own), the one test of where the game's own stages end. */
const isSide = (st) => isObj(st) && st.side !== undefined && st.side !== null;
/** A12 part 4a: a stage that says it plays alongside the game's own stages (whatever `alongside` says: anything but true is refused). */
const isAlongside = (st) => isObj(st) && st.alongside !== undefined && st.alongside !== null && st.alongside !== false;
/** A12 part 4a: a stage alongside the game's own (true; null for any other): the one test the engine reads, isAlongside's. */
const stageAlongside = (st) => (isAlongside(st) ? true : null);
/** A stage beside the game's own stages: a side stage (part 3) or one alongside them (part 4a). */
const isBeside = (st) => isSide(st) || isAlongside(st);
/** A12 part 3: how many of a game's stages are its own: the ones before its first side stage (side stages, and part 4a's stages
 *  alongside, come after them). */
function mainCount(list) {
  if (!Array.isArray(list)) return 0;
  const i = list.findIndex(isBeside);
  return i < 0 ? list.length : i;
}
/** A12 part 2b: where a game says 'next-stage' (its group slots' fallback, a group question's asked each episode), as paths: the
 *  stage it's in ends where it can't be played as the groups stand and the game's next stage starts. As written or whole (it's
 *  never a default, and a question left without `asked` is asked once). */
function nextStageAts(s) {
  if (!isObj(s)) return [];
  const out = [];
  if (isObj(s.get) && isObj(s.get.groups) && s.get.groups.fallback === 'next-stage') out.push('get.groups.fallback');
  (Array.isArray(s.ask) ? s.ask : []).forEach((q, i) => {
    if (isObj(q) && q.fallback === 'next-stage' && q.answer === 'group' && q.asked === 'each' && q.over === undefined) out.push(`ask[${i}].fallback`);
  });
  return out;
}
/** Whether stage i of a game's stages (as written or whole) is the one the stage before's 'next-stage' fallback starts. */
function fallsTo(list, i) {
  const prev = Array.isArray(list) && i > 0 ? list[i - 1] : null;
  // A12 part 3: a side stage never starts on it, nor carries it to one of the game's own (part 4a: nor a stage alongside them).
  if (isBeside(prev) || (Array.isArray(list) && isBeside(list[i]))) return false;
  return isObj(prev) && isObj(prev.game) && prev.game.stages === undefined && nextStageAts(prev.game).length > 0;
}
/** A stage given a start of its own (an episode or a phase), as written. */
const ownStart = (st) => isObj(st) && isObj(st.game) && isObj(st.game.span) && st.game.span.from !== undefined && st.game.span.from !== null;
/** A12 part 2b: the game a stage's own league plays (stageGame), its 'next-stage' fallbacks read as 'void' there: what its readers
 *  do, and where the stage ends is the game in stages' plan (changePlan), never the stage's own league. */
function stageLeagueGame(st, from) {
  const g = stageGame(st, from);
  const at = nextStageAts(g);
  if (!at.length) return g;
  const out = clone(g);
  if (at.includes('get.groups.fallback')) out.get.groups.fallback = 'void';
  (out.ask || []).forEach((q, i) => {
    if (at.includes(`ask[${i}].fallback`)) q.fallback = 'void';
  });
  return out;
}
/** A stage's `on` whole ({ change, again }), or null for a stage that starts at an episode or a phase. */
function stageOn(st) {
  if (!isObj(st) || !isObj(st.on)) return null;
  const o = st.on;
  return { change: Array.isArray(o.change) ? o.change.slice() : ON_CHANGE.change.slice(), again: o.again === true };
}
/** The league type a game is made as before its spec is written (makeLeague's type): a game of questions starts as a pool (nothing
 *  held, its results in its state), as Start a game's and the engine lab's do; any other as itself. */
const madeAs = (kind) => (kind === 'questions' ? 'pickem' : kind);
/** The game a copy of a stage plays, as its league does once it's made: a stage a change starts with its start at `from`
 *  (1 for checking its rules and for what it plays as: each copy's start is where its change takes effect). */
function stageGame(st, from = 1) {
  if (!isObj(st) || !isObj(st.game)) return isObj(st) ? st.game : undefined;
  if (!isObj(st.on) && !isSide(st)) return st.game;
  const span = isObj(st.game.span) ? st.game.span : {};
  return { ...st.game, span: { ...span, from } };
}
/**
 * A handicap (A11 part 5b: rank.handicap), read the one way from a whole spec: { points, who, newTo }, the defaults HANDICAP; null for
 * a game without one, or one the engine doesn't play it on: a draft (Outlast, a lineup, best ball, an auction) or a game of
 * questions, ranked by its total, last one standing, head to head or in teams, and (C2 part 4b) a pool ranked by its points or head
 * to head (poolByPoints: on its streak or who's still standing it would only break ties); Weekly Calls, Weekly Bingo, co-op and a
 * stock market ranked by worth aren't (handicapProblems says why).
 */
function handicapParts(s) {
  if (!isObj(s) || !isObj(s.rank) || !isObj(s.rank.handicap) || !isObj(s.get)) return null;
  const h = s.rank.handicap;
  if (!(isInt(h.points, 1) && h.points <= MAX_HANDICAP)) return null;
  if (!(s.get.by === 'draft' || questionsGame(s) || poolByPoints(s)) || s.rank.by === 'coop' || s.rank.by === 'worth') return null;
  const who = own(VOCAB['rank.handicap.who'], h.who) ? h.who : HANDICAP.who;
  const newTo = own(VOCAB['rank.handicap.newTo'], h.newTo) ? h.newTo : HANDICAP.newTo;
  return { points: h.points, who, newTo };
}
/** How many accounts can hold one of a whole spec's seats (extras.seats): 1 unless it shares them. */
const seatPeople = (s) => (isObj(s) && isObj(s.extras) && isObj(s.extras.seats) && isInt(s.extras.seats.people, 2) ? s.extras.seats.people : 1);

/** What's put in for somebody who leaves an episode (extras.forgot). */
const FORGOT = ['guess'];
/** The questions a guess can be put in for when somebody leaves one: each episode's own, answered with somebody, a team, an order of them, a yes or no or a choice. Never one with a stake
 *  on it (nobody's points are ever bet for them), one of somebody's own numbers, or one that reads the night's games. */
const guessable = (q) => isObj(q) && (q.asked === undefined || q.asked === 'each') && (q.closes === undefined || q.closes === 'start') && !q.each && !q.card && q.wager === undefined && !q.shrink && ['person', 'group', 'confidence', 'order', 'yesNo', 'choice'].includes(q.answer);
/** Whether a game can guess for whoever forgets: a pick an episode, or a question one can be put in for. */
const guessFits = (s) => isObj(s) && ((isObj(s.get) && s.get.by === 'pick') || (isObj(s.score) && s.score.by === 'answers' && Array.isArray(s.ask) && s.ask.some(guessable)));
/** Whether a whole spec guesses for whoever forgets. */
const guesses = (s) => isObj(s) && isObj(s.extras) && s.extras.forgot === 'guess' && guessFits(s);

const extrasOf = (o) => ({ waivers: null, bets: null, calls: false, draft: null, join: null, hideStarters: false, lockedDown: false, lateLock: null, ...o });

// The ask presets (A4: "Weekly Calls and finale predictions become presets of ask").
//
// CALLS, Weekly Calls' one question: the show's two calls each episode (calls.ts callQuestions: who goes home, where someone
// does every episode, and a yes or no on one of the show's moments, round its callable ones; a talk show's two moments). Its
// answers are Call it's, a person's whichever couch they're on (episode_calls), so a call is made once for every game that
// counts it; settled by the season's results, or a talk show's by the couch (its word: a league's own only, never the GPT's).
const CALLS = { id: 'calls', ask: 'Two calls before each episode', answer: 'calls', points: 1, settle: { by: 'calls' }, asked: 'each', closes: 'start' };
/**
 * A draft's finale predictions as two questions: name the final three (any order, each right one scores its points) and
 * the winner, from the cast still in or only your own team (`from`: any | own, as the settings say it). Asked once, until
 * the season's last episode starts; settled by the results (the winner's exit, the order everyone finished in). Their
 * answers stay in the league's state (state.finalePredictions), where classic's finale panel writes them.
 */
function finaleQuestions(f) {
  const from = f && f.from === 'own' ? 'team' : 'cast';
  const pts = (v) => (isNum(v) ? v : 0);
  return [
    { id: 'top3', ask: 'Who makes the final three?', answer: 'person', points: pts(f && f.top3), settle: { by: 'results', take: 'top', place: 3 }, asked: 'once', closes: 'finale', pick: 3, from },
    { id: 'winner', ask: 'Who wins?', answer: 'person', points: pts(f && f.winner), settle: { by: 'results', take: 'winner' }, asked: 'once', closes: 'finale', pick: 1, from },
  ];
}
/** The finale predictions an ask is ({ top3, winner, from: any | own }, their points), or null when it isn't exactly them. */
function finaleOf(ask) {
  if (!Array.isArray(ask) || ask.length !== 2) return null;
  const top3 = ask.find((q) => isObj(q) && q.id === 'top3');
  const winner = ask.find((q) => isObj(q) && q.id === 'winner');
  if (!top3 || !winner || !isNum(top3.points) || !isNum(winner.points)) return null;
  const f = { top3: top3.points, winner: winner.points, from: top3.from === 'team' ? 'own' : 'any' };
  const want = finaleQuestions(f);
  return sameValue(ask, want) ? f : null;
}
/** C2 part 4c: a draft's finale predictions at the head of its questions (its first two, exactly as finaleQuestions makes them), or
 *  null: the questions after them are its own (every id unique, so while its finale predictions are on, "top3" and "winner" are
 *  theirs, their answers kept in the league's state; with them off, any of its own can take those ids). */
function finaleIn(ask) {
  return Array.isArray(ask) && ask.length >= 2 ? finaleOf(ask.slice(0, 2)) : null;
}
/** C2 part 4c: a draft's own questions beyond its finale predictions (its ask less them), in their order; [] for any other game. */
function draftQuestions(s) {
  if (!isObj(s) || !isObj(s.get) || s.get.by !== 'draft' || !Array.isArray(s.ask) || !s.ask.length) return [];
  return finaleIn(s.ask) ? s.ask.slice(2) : s.ask.slice();
}
/** Weekly Calls' question (the show's calls). */
const isCalls = (q) => isObj(q) && q.answer === 'calls';
/** A13: a question answered from the episode's trivia key. */
const isTrivia = (q) => isObj(q) && q.answer === 'trivia';
/** docs/PLAN-story-games.md: "What happens next?", an episode's five questions. */
const isSee = (q) => isObj(q) && q.answer === 'see';
/** C6 part 2: a ticket a player builds from the game's other questions, settled by its legs. */
const isTicket = (q) => isObj(q) && q.answer === 'ticket';
/** C6 part 2: a ticket's most legs, its most payout (its stake's winnings, times), and its defaults when the spec leaves them out (the
 *  lane's, the user's to overrule: at least two legs, as many as it's built from up to MAX_TICKET_LEGS; each leg doubling what rides
 *  on it, even money on each: 2^n - 1 times the stake won). */
const MAX_TICKET_LEGS = 6;
const MAX_PAYS = 1000;
const TICKET = { min: 2 };
/**
 * A ticket's parts (C6 part 2), read the one way: { of (its legs' question ids), min, max (the legs it takes), pays (n -> its stake's
 * winnings, times, for n legs right), payouts (pays for min to max), likely (true: what its parts pay, multiplied, so no payouts), most (what that comes to at the most, times what's on it) }, or null for a question that isn't one.
 */
function ticketOf(q) {
  if (!isTicket(q) || !isObj(q.settle) || !Array.isArray(q.settle.of)) return null;
  const of = q.settle.of;
  const legs = isObj(q.legs) ? q.legs : {};
  const max = isInt(legs.max, 1) ? legs.max : Math.min(of.length, MAX_TICKET_LEGS);
  const min = isInt(legs.min, 1) ? legs.min : TICKET.min;
  const pays = (n) => (Array.isArray(q.pays) && isNum(q.pays[n - 2]) ? q.pays[n - 2] : 2 ** n - 1);
  // What it pays for each number of legs right from its least to its most (what its words and the read say).
  const payouts = [];
  if (q.odds !== 'likely') for (let n = min; n <= max; n++) payouts.push(pays(n));
  return { of, min, max, pays, payouts, ...(q.odds === 'likely' ? { likely: true, ...(isNum(legs.most) ? { most: legs.most } : {}) } : {}) };
}
/**
 * A ticket's problems (C6 part 2), as [[at, problem]]: answered as { legs: [the ids of its questions you put on it], stake }, built from
 * 2 to MAX_TICKET_LEGS... of the game's other questions (`settle: { by: 'legs', of: [ids] }`), each one answer that's right or wrong
 * (one person or group, a yes or no, a choice, a number, an over/under: as a parlay's legs), asked the same way as the ticket (so they
 * share its windows), never another ticket; `legs: { min, max }` the legs a ticket takes (2 to the most it's built from, up to
 * MAX_TICKET_LEGS); `pays`, its stake's winnings for each number of legs from 2 (times, more than 0 and up to MAX_PAYS, never less
 * for more legs); a stake (`wager`: up to a number, or any of your points or bank) at its own payout (no odds), no points of its own,
 * in a game of questions. Nothing shared, carried, shrunk or against the bot: it's your own stake on your own calls.
 */
function ticketProblems(q, s) {
  const out = [];
  const st = isObj(q.settle) ? q.settle : {};
  if (q.answer !== 'ticket') return [['settle', 'Only a ticket is settled by its legs']];
  if (st.by !== 'legs') return [['settle', "A ticket is settled by its legs: { by: 'legs', of: [question ids] }"]];
  const qs = new Map((Array.isArray(s.ask) ? s.ask : []).filter(isObj).map((x) => [x.id, x]));
  const of = st.of;
  // C7: a question on the card is as many legs as the card has lines.
  const legsIn = (list) => list.reduce((n, id) => n + questionLines(qs.get(id), s), 0);
  if (!(Array.isArray(of) && of.length && of.every((id) => typeof id === 'string' && id) && legsIn(of) >= 2)) out.push(['settle.of', "A ticket is built from 2 or more of the game's other questions: their ids"]);
  else if (new Set(of).size !== of.length) out.push(['settle.of', 'A ticket names each question once']);
  else {
    // Asked the same way and closing when it does (a ticket that closed after its legs settled could be built on known calls).
    const way = (x) => `${x.asked}|${x.every || ''}|${x.over || ''}|${x.closes || 'start'}`;
    for (const id of of) {
      const leg = qs.get(id);
      if (!leg || id === q.id) out.push(['settle.of', `"${id}" isn't one of the game's other questions`]);
      else if (isTicket(leg)) out.push(['settle.of', `"${id}" is a ticket: a ticket's legs are questions`]);
      else if (!LEGS.includes(leg.answer) || (NAMES.includes(leg.answer) && (leg.pick === undefined ? 1 : leg.pick) !== 1) || leg.each !== undefined) out.push(['settle.of', `"${id}" isn't one answer that's right or wrong: a ticket's legs are one person or group, a yes or no, a choice, a number or an over/under`]);
      else if (way(leg) !== way(q)) out.push(['settle.of', `"${id}" is asked another way: a ticket's legs are asked when it is, so they're answered together`]);
    }
  }
  const n = Array.isArray(of) ? Math.min(legsIn(of), MAX_TICKET_LEGS) : MAX_TICKET_LEGS;
  if (q.legs !== undefined) {
    const l = q.legs;
    if (!isObj(l)) out.push(['legs', `A ticket's legs are { min, max }: 2 to ${n}`]);
    else {
      if (l.min !== undefined && !(isInt(l.min, 2) && l.min <= n)) out.push(['legs.min', `A ticket takes at least 2 to ${n} legs`]);
      if (l.max !== undefined && !(isInt(l.max, 2) && l.max <= n && (!isInt(l.min, 2) || l.max >= l.min))) out.push(['legs.max', `A ticket takes at most ${isInt(l.min, 2) ? l.min : 2} to ${n} legs`]);
      if (l.most !== undefined && (q.odds !== 'likely' || !isInt(l.most, 2) || l.most > Likely.MOST)) out.push(['legs.most', `A ticket paying its parts multiplied pays 2 to ${Likely.MOST} times at the most`]);
    }
  }
  const t = ticketOf(askOf(s).find((x) => x.id === q.id) || q);
  if (q.pays !== undefined) {
    const p = q.pays;
    const want = t ? Math.max(1, t.max - 1) : 1;
    if (!(Array.isArray(p) && p.length === want && p.every((x) => isNum(x) && x > 0 && x <= MAX_PAYS))) out.push(['pays', `What a ticket pays for 2 to ${t ? t.max : 'its most'} legs right: ${want} ${want === 1 ? 'number' : 'numbers'}, each more than 0 and up to ${MAX_PAYS}, its stake's winnings times`]);
    else if (p.some((x, i) => i > 0 && x < p[i - 1])) out.push(['pays', 'More legs never pay less']);
  }
  if (q.wager === undefined) out.push(['wager', 'A ticket is a stake: up to a number, or any of your points ("total")']);
  if (q.odds !== undefined && q.odds !== 'likely') out.push(['odds', 'A ticket pays by its legs: what each pays multiplied (likely), or no odds of its own']);
  else if (q.odds === 'likely' && q.pays !== undefined) out.push(['pays', 'A ticket paying its parts multiplied has no payouts of its own']);
  if (isNum(q.points) && q.points !== 0) out.push(['points', 'A ticket pays its stake: no points of its own (0)']);
  for (const k of ['share', 'rollover', 'shrink', 'beat', 'each', 'fallback']) if (q[k] !== undefined) out.push([k, "A ticket is your own stake on your own calls: nothing shared, carried, shrunk or against the bot"]);
  if (!(isObj(s.score) && s.score.by === 'answers')) out.push(['answer', "A ticket is a game of questions'"]);
  return out;
}

// ---------- C7: a new card each week ----------
// One generator for each episode's set of questions or objectives: `card: { from, each, of }`, a game's card each episode, `each`
// of the show's moments `of` names, drawn in turn (Weekly Calls' rotation: calls.ts callQuestions draws its moments with
// drawInTurn), so it's new each week, the same for everyone, and settled by data (each one a moment research answers: the
// data-can-settle rule, settleProblems). Read by a question on the card (`card: true`: one question for each of its lines, the
// line's moment settling it that episode: askOf) and by the moments that count each week (`score.only: 'card'`: onlyAt). Pure: a
// card drawn from the spec's own list needs nothing stored.
// C7 part 2, a card the bot chooses (`from: 'bot'`): before each episode the bot ranks the moments the season's cards are drawn from
// (db/card-research.js: best first, and those that can't happen that episode), one ask for every game on the season, kept in a table
// of its own (card_choices); the server stamps the choice that stood when the card came out on each of a league's episodes
// (`episode.cardChoice`: src/lib/server/card-choices.ts, with the air times), and every card takes the first `each` of its own list
// in that order (rankedLines). The card's out CARD_OUT_HOURS before its episode: the bot's choice made by then, else its fallback
// (`{ fallback: true }` stamped: the spec's list in turn, or the week void); nothing stamped yet, it isn't out (its lines wait).
/** C7: a card's most lines an episode. */
const MAX_CARD = 12;
/** C7: what a card leaves out: drawn from the show's moments; part 2, one the bot chooses falls back to the spec's list in turn. */
const CARD = { from: 'moments', fallback: 'spec' };
/** C7 part 2: how many hours before its episode airs a card the bot chooses is out (its choice made by then, else its fallback). */
const CARD_OUT_HOURS = 12;
/** C7 part 2: an episode whose card came out without the bot's choice (its stamp, and an episode with results that has none). */
const CARD_FALLBACK = Object.freeze({ fallback: true });
/** A14 part 6: a card a host writes: the most hours before its episode airs the host has until, and what it leaves out (the host has
 *  until 12 hours before, the card's out time; the host answers their own questions too). The defaults are the user's (Noticed). */
const MAX_HOST_HOURS = 48;
const HOST_CARD = { closes: CARD_OUT_HOURS, hostAnswers: true };
/** C7: how a question on the card settles each line (its moment, that episode), and the answers it takes. */
const CARD_TAKES = ['happened', 'count', 'who', 'most'];
const CARD_ANSWERS = ['yesNo', 'number', 'person', 'group'];
/**
 * `each` of `list` for an episode, in turn (C7's one generator; Weekly Calls' rotation): episode 1 the first `each`, episode 2 the next
 * `each`, round and round the list; never more than the list has. The same for everyone, every time it's read.
 */
function drawInTurn(list, each, episode) {
  if (!Array.isArray(list) || !list.length || !isInt(each, 1)) return [];
  return turnOf(list, each, episode).slice(0, Math.min(each, list.length));
}
/** C7: the whole list from where an episode's draw starts, round to its end (drawInTurn's first `each`; part 2's rankedLines fills
 *  from it). */
function turnOf(list, each, episode) {
  const start = ((Math.max(1, isInt(episode, 1) ? episode : 1) - 1) * each) % list.length;
  return [...list.slice(start), ...list.slice(0, start)];
}
/** C7: a spec's card, read the one way ({ from, each, of, fallback (part 2: a card the bot chooses; A14 part 6: or a host writes),
 *  closes and hostAnswers (a card a host writes) }, its defaults in), or null for a game without one. */
function cardOf(s) {
  if (!isObj(s) || !isObj(s.card)) return null;
  const c = s.card;
  const from = c.from === undefined ? CARD.from : c.from;
  return {
    from, each: c.each, of: Array.isArray(c.of) ? c.of : [],
    ...(from === 'bot' || from === 'host' ? { fallback: c.fallback === undefined ? CARD.fallback : c.fallback } : {}),
    ...(from === 'host' ? { closes: c.closes === undefined ? HOST_CARD.closes : c.closes, hostAnswers: c.hostAnswers === undefined ? HOST_CARD.hostAnswers : c.hostAnswers } : {}),
  };
}
/** C7 part 2: a card the bot chooses. */
const botCard = (card) => isObj(card) && card.from === 'bot';
/** A14 part 6: a card a host writes (a different one of the players each episode). */
const hostCard = (card) => isObj(card) && card.from === 'host';
/** A14 part 6: a card chosen before each episode, by the bot or a host: its lines read the episode's stamp (`episode.cardChoice`). */
const chosenCard = (card) => botCard(card) || hostCard(card);
/** A14 part 6: a host's lines as written (`choice.moments`, in the host's order), those on the card's list, none twice, `each` at
 *  most: a card whose fallback is void plays only these. */
function hostLines(of, each, choice) {
  if (!Array.isArray(of) || !of.length || !isInt(each, 1)) return [];
  const mine = new Set(of);
  return [...new Set((Array.isArray(choice.moments) ? choice.moments : []).filter((id) => mine.has(id)))].slice(0, Math.min(each, of.length));
}
/**
 * C7 part 2: `each` of `of` for an episode as the bot ranked the season's moments (`choice`: { moments: best first, cannot: those
 * that can't happen then }): those of the list it ranked, in its order; then the rest of the list in turn from where the episode's
 * draw starts (drawInTurn's place); those it says can't happen last. Always `each` (never more than the list has), none twice.
 */
function rankedLines(of, each, episode, choice) {
  if (!Array.isArray(of) || !of.length || !isInt(each, 1)) return [];
  const mine = new Set(of);
  const cannot = new Set((Array.isArray(choice.cannot) ? choice.cannot : []).filter((id) => mine.has(id)));
  const best = [...new Set((Array.isArray(choice.moments) ? choice.moments : []).filter((id) => mine.has(id) && !cannot.has(id)))];
  const turn = turnOf(of, each, episode);
  const taken = new Set(best);
  const out = [...best, ...turn.filter((id) => !taken.has(id) && !cannot.has(id)), ...turn.filter((id) => cannot.has(id))];
  return out.slice(0, Math.min(each, of.length));
}
/**
 * C7: a card's lines for an episode, its moments' ids in order (drawInTurn). Part 2, a card the bot chooses: as its `choice` that
 * episode says (the episode's stamp, `episode.cardChoice`: rankedLines), its fallback once the card came out without one (the
 * spec's list in turn, or none: the week void), and null while it isn't out (nothing stamped: its lines wait).
 */
// A14 part 6, a card a host writes: as the host wrote it (`choice.moments`), the rest of it the list's next in turn (rankedLines, the
// host's lines first), or only the host's with fallback void; the host writing nothing, the fallback's (`{ fallback: true }`).
function cardLines(card, episode, choice) {
  if (!card) return [];
  if (!chosenCard(card)) return drawInTurn(card.of, card.each, episode);
  if (!isObj(choice)) return null;
  if (choice.fallback === true) return card.fallback === 'void' ? [] : drawInTurn(card.of, card.each, episode);
  if (hostCard(card) && card.fallback === 'void') return hostLines(card.of, card.each, choice);
  return rankedLines(card.of, card.each, episode, choice);
}
/** C7: a card's lines each episode as the spec says them, when that's 1 to MAX_CARD (else 0: nothing is drawn from it). */
const cardEach = (c) => (isObj(c) && isInt(c.each, 1) && c.each <= MAX_CARD && Array.isArray(c.of) ? c.each : 0);
/** C7: how many questions one question is an episode: a question on the card one for each of its lines (none drawn: one). */
const questionLines = (q, s) => (isCardQuestion(q) && isObj(s) && cardEach(s.card) ? s.card.each : 1);
/** C7: a question on the game's card (as the spec says it: one question for each of the card's lines). */
const isCardQuestion = (q) => isObj(q) && q.card === true;
/** C7: one line of the card, as askOf makes it: its card ({ of, each, by, fallback, hostAnswers }), its line (from 0) and the question
 *  it's from. */
const isCardLine = (q) => isObj(q) && isObj(q.card) && Number.isInteger(q.card.line);
/** C7 part 2: the card a line is on, as cardLines reads it (its `from` is the question it's from; `by`, how the card is drawn). */
const lineCard = (q) => ({ from: q.card.by === undefined ? CARD.from : q.card.by, fallback: q.card.fallback, of: q.card.of, each: q.card.each });
/** C7: the moment a line of the card is about at an episode (null for anything else, or an episode with no line there). Part 2:
 *  `choice`, the episode's stamp for a card the bot chooses (none: not out yet, so no moment). */
const cardMoment = (q, episode, choice) => {
  if (!isCardLine(q)) return null;
  const lines = cardLines(lineCard(q), episode, choice);
  return (lines && lines[q.card.line]) || null;
};
/** C7 part 2: whether a line's card isn't out yet at an episode (a card the bot chooses, nothing stamped for it). */
const cardWaiting = (q, episode, choice) => isCardLine(q) && cardLines(lineCard(q), episode, choice) === null;
/** C7: a line's id, the question's own then its line's number from 1 ("sheet.2"). */
const lineId = (id, k) => `${id}.${k}`;
/** C7: whether only the card's moments count each week (score.only 'card'). */
const onlyCard = (score) => isObj(score) && score.only === 'card';
/**
 * C7: the moments that count in an episode where only some do (score.only): the card's that episode with 'card' (no episode: every
 * moment its list names), else the spec's own list; undefined where every moment counts. Part 2: `choice`, the episode's stamp for
 * a card the bot chooses (none: not out, so nothing counts yet).
 */
function onlyAt(s, episode, choice) {
  const score = isObj(s) ? s.score : null;
  if (onlyCard(score)) {
    const card = cardOf(s);
    if (!card) return [];
    if (!isInt(episode, 1)) return card.of;
    // Worked out once for each episode of a card and choice (every moment of every seat asks it).
    let byChoice = drawn.get(s.card);
    if (!byChoice) drawn.set(s.card, (byChoice = new WeakMap()));
    const key = isObj(choice) ? choice : NO_CHOICE;
    let byEp = byChoice.get(key);
    if (!byEp) byChoice.set(key, (byEp = new Map()));
    if (!byEp.has(episode)) byEp.set(episode, cardLines(card, episode, choice) || []);
    return byEp.get(episode);
  }
  return isObj(score) && Array.isArray(score.only) ? score.only : undefined;
}
/** A question's own list while they're in teams: `<id>.team`, and the question itself only once they aren't (`when`, this file's: never in a spec). */
const teamId = (id) => `${id}.team`;
function byTeams(ask) {
  if (!ask.some((q) => isObj(q) && isObj(q.teams))) return ask;
  const memo = teamed.get(ask);
  if (memo) return memo;
  const two = new Set();
  const flat = ask.flatMap((q) => {
    if (!isObj(q) || !isObj(q.teams)) return [q];
    two.add(q.id);
    // (A bet on a team is never split: it's one of two or three.)
    const { teams, split, usual, record, ...rest } = q;
    return [{ ...rest, ...(split ? { split } : {}), ...(usual === undefined ? {} : { usual }), ...(record ? { record } : {}), when: 'alone' }, { ...rest, ...(isNum(teams.points) ? { points: teams.points } : {}), id: teamId(q.id), ask: teams.ask, answer: 'group', settle: { ...q.settle, moment: teams.moment }, when: 'teams' }];
  });
  // A ticket takes whichever of the two is asked: no more parts than it had.
  const out = flat.map((q) => (isTicket(q) && isObj(q.settle) && Array.isArray(q.settle.of) && q.settle.of.some((id) => two.has(id))
    ? { ...q, legs: { min: TICKET.min, max: Math.min(q.settle.of.length, MAX_TICKET_LEGS), ...q.legs }, settle: { ...q.settle, of: q.settle.of.flatMap((id) => (two.has(id) ? [id, teamId(id)] : [id])) } }
    : q));
  teamed.set(ask, out);
  return out;
}
const teamed = new WeakMap();
const asked = new WeakMap();
const drawn = new WeakMap();
const NO_CHOICE = {};
/**
 * C7: a game's questions as they're answered and graded: each question on the card one for each of its lines (`<id>.1` to
 * `<id>.<each>`, each knowing its card and line: cardMoment), and a ticket built from one of them its lines, as legs; every other
 * question as the spec says it, one asked of the teams while they're in teams two (byTeams). A spec without a card, or none of its questions on it: its own ask, the same list. Worked out once
 * for each list (a league's reads ask it often).
 */
function askOf(s) {
  const ask = isObj(s) && Array.isArray(s.ask) ? s.ask : [];
  const card = cardOf(s);
  if (!card || !cardEach(s.card) || !ask.some(isCardQuestion)) return byTeams(ask);
  const memo = asked.get(ask);
  if (memo && memo.card === s.card) return memo.out;
  const lines = new Map();
  const flat = [];
  for (const q of ask) {
    if (!isCardQuestion(q)) { flat.push(q); continue; }
    const ids = [];
    for (let k = 1; k <= card.each; k++) {
      ids.push(lineId(q.id, k));
      flat.push({ ...q, id: lineId(q.id, k), card: { of: card.of, each: card.each, line: k - 1, from: q.id, ...(chosenCard(card) ? { by: card.from, fallback: card.fallback } : {}), ...(hostCard(card) ? { hostAnswers: card.hostAnswers } : {}) } });
    }
    lines.set(q.id, ids);
  }
  const out = flat.map((q) => (isTicket(q) && isObj(q.settle) && Array.isArray(q.settle.of) && q.settle.of.some((id) => lines.has(id))
    ? { ...q, settle: { ...q.settle, of: q.settle.of.flatMap((id) => lines.get(id) || [id]) } }
    : q));
  const both = byTeams(out);
  asked.set(ask, { card: s.card, out: both });
  return both;
}
/** C7: how many questions a game asks an episode, each line of its card one. */
function linesAsked(s) {
  const ask = isObj(s) && Array.isArray(s.ask) ? s.ask : [];
  return ask.reduce((n, q) => n + questionLines(q, s), 0);
}
/**
 * C7: a card's problems, as [[at, problem]]: { from: 'moments', each: 1 to MAX_CARD, of: 1 to MAX_ONLY of the show's moments (with
 * ctx, each one research answers: settleProblems), at least `each` of them, none twice }, read by a question on it or by the moments
 * that count each week; and a question on the card, or score.only 'card', only with one.
 */
function cardProblems(s) {
  const out = [];
  const ask = Array.isArray(s.ask) ? s.ask : [];
  const readers = ask.some(isCardQuestion) || onlyCard(s.score);
  if (s.card === undefined) return out;
  const c = s.card;
  if (!isObj(c)) return [['card', "A card is { from: 'moments', each, of: [the show's moments] }"]];
  const from = c.from === undefined ? CARD.from : c.from;
  if (own(VOCAB['card.from'], from) === undefined) out.push(['card.from', "A card is drawn from the show's moments in turn (from 'moments'), chosen from them by the bot before each episode (from 'bot'), or chosen from them by a host, a different one of you each episode (from 'host')"]);
  // C7 part 2: what a card the bot chooses does in an episode it hasn't chosen by the time the card's out (A14 part 6: or the lines a
  // host hasn't written by then).
  if (c.fallback !== undefined) {
    if (from !== 'bot' && from !== 'host') out.push(['card.fallback', "Only a card the bot or a host chooses falls back: leave fallback out"]);
    else if (own(VOCAB['card.fallback'], c.fallback) === undefined) out.push(['card.fallback', from === 'host'
      ? "When the host hasn't written every line in time, the rest are the list's next lines in turn ('spec'), or only the host's lines count ('void')"
      : "When the bot hasn't chosen in time, the card is the list's next lines in turn ('spec') or that episode's card is void ('void')"]);
  }
  // A14 part 6: a card a host writes: how long the host has, whether they answer their own questions, and only questions on it.
  if (c.closes !== undefined) {
    if (from !== 'host') out.push(['card.closes', "Only a card a host chooses has a deadline: leave closes out"]);
    else if (!(isInt(c.closes, 1) && c.closes <= MAX_HOST_HOURS)) out.push(['card.closes', `The host has until 1 to ${MAX_HOST_HOURS} hours before the episode airs to choose the card`]);
  }
  if (c.hostAnswers !== undefined) {
    if (from !== 'host') out.push(['card.hostAnswers', "Only a card a host chooses has a host: leave hostAnswers out"]);
    else if (typeof c.hostAnswers !== 'boolean') out.push(['card.hostAnswers', 'hostAnswers is true (the host answers their own questions too) or false (the host sits them out)']);
  }
  if (from === 'host' && onlyCard(s.score)) out.push(['score.only', "A host would choose the moments their own team scores by: a card a host chooses is for questions everyone answers (card: true)"]);
  if (!(isInt(c.each, 1) && c.each <= MAX_CARD)) out.push(['card.each', `A card has 1 to ${MAX_CARD} lines each episode`]);
  const list = c.of;
  if (!(Array.isArray(list) && list.length && list.length <= MAX_ONLY && list.every((id) => typeof id === 'string' && id))) out.push(['card.of', `A card is drawn from a list of 1 to ${MAX_ONLY} of the show's moments`]);
  else if (new Set(list).size !== list.length) out.push(['card.of', 'A moment is named twice']);
  else if (isInt(c.each, 1) && c.each <= MAX_CARD && c.each > list.length) out.push(['card.each', `A card of ${c.each} each episode is drawn from at least ${c.each} moments: name more, or draw fewer`]);
  if (!readers) out.push(['card', "A card is for questions on it (card: true) or the moments that count each week (score.only: 'card')"]);
  return out;
}
/**
 * L3 part 2f part 2: a question asked of each game of the episode (each: 'game': a week's slate's pick'em), one answer for each game
 * ({ [eventId]: answer }), each graded on its own game's final, each pick locking at its own game's start (the server's: a pick for a
 * game that's started is kept as it was). Asked each episode, about the one episode, closing as each game starts. With `confidence`
 * (true), who wins each game ranked: each pick { answer, confidence }, the confidences each used once from 1 to the episode's games, a
 * right pick worth its confidence times the question's points.
 */
function eachGameProblems(q, settled, how) {
  const out = [];
  const takes = own(EACH_GAME_SETTLES_FOR, q.answer);
  if (!takes) out.push(['answer', "Each game gets who wins it (a side), its total's or margin's range (a choice), or the closest to its total or margin (a number)"]);
  else if (settled && !takes.includes(how)) out.push(['settle', `Each game's ${q.answer} is settled by ${takes.map((x) => x.replace(':', ' ')).join(', ')}`]);
  if (q.asked !== 'each' || windowed(q)) out.push(['asked', "Each game is the episode's: ask it each episode"]);
  if (q.closes !== 'start') out.push(['closes', 'Each game closes as it starts']);
  if (q.answer === 'overUnder' && q.line !== LINE_GAME) out.push(['line', "Each game's over/under plays by its own line: line 'game'"]);
  if (isObj(q.settle) && q.settle.of !== undefined) out.push(['settle.of', 'Each game is its own: no of']);
  for (const k of ['share', 'rollover', 'shrink']) if (q[k] !== undefined) out.push([k, `A question about each game is a pick for each game, worth its own points: no ${k}`]);
  if (q.confidence !== undefined) {
    if (q.confidence !== true) out.push(['confidence', 'Ranked by confidence (confidence: true), or leave it out']);
    else if (q.answer !== 'side') out.push(['confidence', 'Confidence ranks who wins each game: answer side']);
  }
  return out;
}

/**
 * C7: a question on the card's problems, as [[where, problem]]: asked each episode (the card is each episode's), settled by the line's
 * moment (`{ by: 'moment', take: happened | count | who | most }`, no moment of its own), a yes or no, a count, or who (a person or a
 * group), in a game of questions with a card; nothing rolled over, played against the bot or about each person (each line is a new
 * moment each week).
 */
function cardQuestionProblems(q, s) {
  const out = [];
  if (q.card !== true) return [['card', 'card is true (a question asked for each line of the card), or leave it out']];
  const st = isObj(q.settle) ? q.settle : {};
  // Its lines' ids are its own and a number ("sheet.12"), which an answer is stored by: 40 characters at most.
  const room = 40 - 1 - String(cardEach(s.card) || 1).length;
  if (typeof q.id === 'string' && q.id.length > room) out.push(['id', `A question on the card leaves room for its lines' numbers: an id of ${room} characters at most`]);
  if (s.card === undefined) out.push(['card', "A question on the card needs the game's card: { from: 'moments', each, of }"]);
  if (!(isObj(s.score) && s.score.by === 'answers')) out.push(['card', "A card's questions are a game of questions' own"]);
  if (q.asked !== 'each' || q.over !== undefined) out.push(['asked', "The card is each episode's: ask it each episode"]);
  if (st.by !== 'moment' || !CARD_TAKES.includes(st.take)) out.push(['settle', `Each line of the card is settled by its moment that episode: { by: 'moment', take: ${CARD_TAKES.join(' | ')} }`]);
  else if (st.moment !== undefined) out.push(['settle.moment', "The card's line says which moment: leave settle.moment out"]);
  if (!CARD_ANSWERS.includes(q.answer)) out.push(['answer', 'A line of the card is a yes or no, a count, or who: yesNo, number, person or group']);
  for (const k of ['rollover', 'beat', 'each']) if (q[k] !== undefined) out.push([k, "Each line of the card is a new moment each week: nothing carried, against the bot or about each person"]);
  return out;
}
/** A13 part 2: a question an episode fact settles (who says the title quote). */
const isFact = (q) => isObj(q) && isObj(q.settle) && q.settle.by === 'fact';
/** A14 part 7: a question a number from a vetted outside source settles (an episode's TVmaze rating). */
const isOutside = (q) => isObj(q) && isObj(q.settle) && q.settle.by === 'outside';
/** A14 part 7: an outside number's source and when it's read, by default: TVmaze, seven days after the episode airs (the Decisions
 *  table's "a rating seven days after airing"; the default is the user's to change: Noticed). Up to MAX_OUTSIDE_DAYS. */
const OUTSIDE = { source: 'tvmaze', after: 7 };
const MAX_OUTSIDE_DAYS = 30;
/** The stored number an outside settle reads ('tvmaze:rating:7'): every league on the season asking it the same way reads one row. */
const outsideKey = (st) => `${(isObj(st) && st.source) || OUTSIDE.source}:${(isObj(st) && st.take) || 'rating'}:${isObj(st) && isInt(st.after, 1) ? st.after : OUTSIDE.after}`;
/** A14 part 1: a question the players' own answers settle (the answer most of you give, or fewest). */
const isPlayers = (q) => isObj(q) && isObj(q.settle) && q.settle.by === 'players';
/** A14 part 1: a question the players settle, on a tie: nobody's right by default (void). The default is the user's (Noticed). */
const PLAYERS = { tie: 'none' };
/** A14 part 2: a question played against the bot's own call. */
const isBeat = (q) => isObj(q) && isObj(q.beat) && q.beat.by === 'bot';
/** A14 part 2: a window the bot made no call for plays as usual by default (every right answer scores). The default is the
 *  user's (Noticed). */
const BEAT = { none: 'plays' };
/** A14 part 2: the answers the bot makes its call on (one call, right or wrong; a number the closest). */
const BEATS = ['person', 'group', 'yesNo', 'number', 'overUnder', 'choice'];
/** The settles that settle themselves, with no take: the show's calls, the episode's trivia key (A13), an episode's questions their own answers. */
const NO_TAKE = ['calls', 'trivia', 'see', 'legs', 'couch'];
/** B0: what your own over/under or number counts in (show-calls.ts OWN_UNITS's, less none). */
const OWN_UNITS = ['minutes', 'votes', 'times'];
/** An ask that's exactly the show's calls (Weekly Calls). */
const callsAsk = (ask) => Array.isArray(ask) && ask.length === 1 && sameValue(ask[0], CALLS);

/** A question with what it leaves out filled in: asked once, closing at the start; a person answer one pick from the cast, a
 *  group answer one group. */
function fullQuestion(q) {
  if (!isObj(q)) return q;
  const out = { ...q };
  if (out.asked === undefined) out.asked = 'once';
  if (out.closes === undefined) out.closes = 'start';
  if (NAMES.includes(out.answer) && out.pick === undefined) out.pick = 1;
  if (out.answer === 'person' && out.from === undefined) out.from = 'cast';
  if (isPlayers(out) && out.settle.tie === undefined) out.settle = { ...out.settle, tie: PLAYERS.tie };
  if (isBeat(out) && out.beat.none === undefined) out.beat = { ...out.beat, none: BEAT.none };
  if (isOutside(out)) out.settle = { ...out.settle, source: out.settle.source === undefined ? OUTSIDE.source : out.settle.source, after: out.settle.after === undefined ? OUTSIDE.after : out.settle.after };
  return out;
}

/** optionRange's patterns: a number alone, "n+" and "a-b", in whole numbers or (A14 part 7) to a tenth. */
const rangePatterns = (n) => [new RegExp(`^${n}$`), new RegExp(`^${n}\\s*\\+$`), new RegExp(`^${n}\\s*[-\\u2013]\\s*${n}$`)];
const RANGE_WHOLE = rangePatterns('(\\d+)');
const RANGE_TENTHS = rangePatterns('(\\d+(?:\\.\\d)?)');
/** A choice option as a range a count falls in: "2" (exactly), "3+" (3 or more), "0-1" (0 to 1); else null. A14 part 7: with
 *  `decimals`, an outside number's too, to a tenth ("7.5", "7-7.9", "8.5+": a rating). */
function optionRange(o, decimals = false) {
  const t = String(o).trim();
  const [one, plus, span] = decimals ? RANGE_TENTHS : RANGE_WHOLE;
  let m = one.exec(t);
  if (m) return { min: +m[1], max: +m[1] };
  m = plus.exec(t);
  if (m) return { min: +m[1], max: Infinity };
  m = span.exec(t);
  if (m && +m[1] <= +m[2]) return { min: +m[1], max: +m[2] };
  return null;
}
/** A yes-or-no answer, as it's stored. */
const YES_NO = ['yes', 'no'];

/**
 * Today's five games, as Start a game makes them (StateLogic.defaultState, then makeLeague's type): each a spec with
 * defaults. Outlast = draft, all count, place, total. Weekly Lineup = draft, start n, moments, total. Survival Pool = pick,
 * the pick counts, survive, streak. Weekly Calls = no draft, calls. Weekly Bingo = a card, lines.
 */
const PRESETS = {
  outlast: {
    spec: SPEC_VERSION, preset: 'outlast', span: { from: 1, to: null }, pool: { of: 'cast', where: { stillIn: true } },
    get: { by: 'draft', each: 3, order: 'snake', own: 'exclusive' }, count: { all: true }, score: { by: 'place' },
    rank: { by: 'total' }, ask: [], closes: 'start',
    extras: extrasOf({ waivers: NO_WAIVERS, bets: BETS, draft: DRAFT_ROOM }),
  },
  'weekly-lineup': {
    spec: SPEC_VERSION, preset: 'weekly-lineup', span: { from: 1, to: null }, pool: { of: 'cast', where: { stillIn: true } },
    get: { by: 'draft', each: 5, order: 'blind', own: 'shared' }, count: { start: 3 }, score: { by: 'moments', points: null },
    rank: { by: 'total' }, ask: [], closes: 'start',
    extras: extrasOf({ waivers: NO_WAIVERS, bets: BETS, draft: DRAFT_ROOM }),
  },
  'survival-pool': {
    spec: SPEC_VERSION, preset: 'survival-pool', span: { from: 1, to: null }, pool: { of: 'cast', where: { stillIn: true } },
    get: { by: 'pick', each: 1, repeat: 'cycle' }, count: { pick: true }, score: { by: 'survive', means: 'staysIn', points: 1 },
    rank: { by: 'streak' }, ask: [], closes: 'start',
    extras: extrasOf({}),
  },
  'weekly-calls': {
    spec: SPEC_VERSION, preset: 'weekly-calls', span: { from: 1, to: null }, pool: { of: 'cast', where: { stillIn: true } },
    get: { by: 'none' }, count: null, score: { by: 'answers' }, rank: { by: 'total' }, ask: [CALLS], closes: 'start',
    extras: extrasOf({}),
  },
  'weekly-bingo': {
    spec: SPEC_VERSION, preset: 'weekly-bingo', span: { from: 1, to: null }, pool: { of: 'cast', where: { stillIn: true } },
    get: { by: 'card' }, count: null, score: { by: 'lines' }, rank: { by: 'total' }, ask: [], closes: 'start',
    extras: extrasOf({}),
  },
};

// Shared by every caller (and NO_WAIVERS and DRAFT_ROOM by every preset), so nobody can change them in place: fullSpec
// hands out copies.
const deepFreeze = (o) => {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    Object.values(o).forEach(deepFreeze);
  }
  return o;
};
deepFreeze(PRESETS);

/** The league type (settings.leagueTypeId) each preset plays as, and back. */
const PRESET_TYPES = { outlast: 'classic-draft', 'weekly-lineup': 'active-roster', 'survival-pool': 'pickem', 'weekly-calls': 'weekly-calls', 'weekly-bingo': 'weekly-bingo' };
const TYPE_PRESETS = Object.fromEntries(Object.entries(PRESET_TYPES).map(([p, t]) => [t, p]));
/** What people call each one (rulebook-schema.js GAME_LABELS). */
const PRESET_LABELS = { outlast: 'Outlast', 'weekly-lineup': 'Weekly Lineup', 'survival-pool': 'Survival Pool', 'weekly-calls': 'Weekly Calls', 'weekly-bingo': 'Weekly Bingo' };

const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isInt = (v, min) => Number.isInteger(v) && v >= (min === undefined ? 0 : min);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
/** obj[key] when it's obj's own (never Object.prototype's: a preset called "constructor" is no preset). */
const own = (obj, key) => (typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : undefined);
/** The preset a spec names, or null. */
const presetOf = (s) => (isObj(s) && own(PRESETS, s.preset)) || null;
/** The one key of a `count` ({ start: 3 } -> 'start'), or null. */
const countKind = (c) => (isObj(c) ? Object.keys(c).find((k) => own(VOCAB.count, k)) || null : null);
/** Two values the same, whatever order their keys are in. */
function sameValue(a, b) {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => sameValue(x, b[i]));
  if (!isObj(a) || !isObj(b)) return false;
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && sameValue(a[k], b[k]));
}

// The one set of size limits, for every write (Game settings, classic's setup, Start a game, the GPT): an Outlast team of 1
// to 10; a lineup of 1 to 8 starters and a bench of up to 6, so a team of up to 14 (once it's drafted, starters can move to
// the bench). A league's own that's already bigger keeps its size, and can come down (specProblems' opts.was).
const MAX_TEAM = 10;
const MAX_STARTERS = 8;
const MAX_BENCH = 6;
const MAX_LINEUP_TEAM = MAX_STARTERS + MAX_BENCH;

/** The order a draft's ownership makes today, and back: exclusive drafts snake, shared drafts blind. */
const ORDER_OF = { exclusive: 'snake', shared: 'blind' };
const OWN_OF = { snake: 'exclusive', blind: 'shared' };

/** The defaults of a spec with no preset, for the parts that don't depend on its mechanics (fullSpec fills those). */
const DEFAULTS = {
  span: { from: 1, to: null },
  pool: { of: 'cast', where: { stillIn: true } },
  get: { by: 'none' },
  ask: [],
  closes: 'start',
};

/** Waivers fit a draft whose castaways can come free: not a shared Outlast (WaiverLogic.supported). */
function waiversFit(spec) {
  const get = (spec && spec.get) || {};
  return get.by === 'draft' && !(spec.score && spec.score.by === 'place' && get.own === 'shared');
}
/** Whether a game's leavers are replaced as you go (state-logic.js AsYouGoLogic.kind, read on the spec): any show's. When somebody's out, you pick someone new:
 *  no claim, no week, no free agency. A sport keeps its waivers. */
function asYouGo(spec) {
  return waiversFit(spec) && !(spec.score && spec.score.by === 'stats');
}
/** The phase of the season it waits for, its id, when everybody fills their team up (AsYouGoLogic.fills), or the number of the episode they do after; null where nothing waits. */
function fillsAt(spec) {
  const w = asYouGo(spec) && spec.extras && spec.extras.waivers;
  if (w && isObj(w.from) && isInt(w.from.episode, 1)) return w.from.episode;
  return w && isObj(w.from) && typeof w.from.phase === 'string' && w.from.phase ? w.from.phase : null;
}
/** The episode everybody's team is filled up after, halfway through a game of `nights` from episode `from`: null for one too short to have a halfway worth it. */
const halfwayAt = (from, nights) => (isInt(from, 1) && isInt(nights, 6) ? from + Math.round(nights / 2) - 1 : null);
/** Whether two of them can want the same person there, so somebody goes first (AsYouGoLogic.inTurn: live): whoever comes in is one team's alone. */
function picksInTurn(spec) {
  const w = asYouGo(spec) && spec.extras && spec.extras.waivers;
  return !!w && (((w.replace !== 'never' || !!fillsAt(spec)) && waiverOwnOf(spec, 'replace') === 'exclusive') || (!!swapsAsYouGo(spec) && waiverOwnOf(spec, 'swap') === 'exclusive'));
}
/** Its swaps, { of, every }: how many each and how often (1: every episode), or null with none (AsYouGoLogic.swaps). `once`: only as everybody fills up. */
function swapsAsYouGo(spec) {
  const w = spec && spec.extras && spec.extras.waivers && spec.extras.waivers.windows;
  if (!w || !(w.swaps > 0)) return null;
  if (w.schedule === 'manual') return fillsAt(spec) ? { of: w.swaps, every: 1, once: true } : null;
  return { of: w.swaps, every: w.schedule === 'everyEpisode' ? 1 : w.every || 3 };
}
/** Finale predictions go with a draft (supportsFinalePredictions: Outlast and Weekly Lineup). */
const finaleFits = (spec) => !!(spec && spec.get && spec.get.by === 'draft');
/** Side bets go with a draft: Outlast's and Weekly Lineup's scoring are the only ones that count them (state-logic.js
 *  addSideLayers). */
const betsFit = (spec) => !!(spec && spec.get && spec.get.by === 'draft');

/**
 * The spec with everything it leaves out filled in: the preset's (when it fits what the spec says) or the defaults for its
 * mechanics. Required parts with no default (score, a draft's size) stay as they are, for specProblems to report. Never
 * changes what the spec does say, and never mutates it.
 */
function fullSpec(spec) {
  const s = isObj(spec) ? clone(spec) : {};
  const p = presetOf(s);
  if (s.spec === undefined) s.spec = SPEC_VERSION;
  if (s.preset === undefined) s.preset = null;
  // A12 part 1: a game in stages is its stages, each whole (fullStaged).
  if (s.stages !== undefined) return fullStaged(s);
  // The preset's parts while the spec still gets its castaways the preset's way; a spec that changed that (a pick on a
  // Weekly Lineup) has its own game, so only the parts that don't depend on it (span, pool, ...) come from the preset.
  if (s.get === undefined) s.get = p ? clone(p.get) : clone(DEFAULTS.get);
  const fits = !!p && isObj(s.get) && s.get.by === p.get.by;
  for (const k of ['span', 'pool', 'ask', 'closes']) if (s[k] === undefined) s[k] = clone(p ? p[k] : DEFAULTS[k]);
  for (const k of ['count', 'score', 'rank']) if (s[k] === undefined && fits) s[k] = clone(p[k]);
  // A part that says some of itself takes the rest from the preset's, when it's the same kind ("draft 6 each" on a Weekly
  // Lineup is still its shared, blind draft).
  if (p) {
    for (const k of ['span', 'pool', 'get', 'score']) {
      const mine = s[k];
      const theirs = p[k];
      if (!isObj(mine) || !isObj(theirs) || mine.by !== theirs.by) continue;
      // A draft's order and ownership go together: one said is the pair, so only take both.
      const skip = k === 'get' && (mine.own !== undefined || mine.order !== undefined) ? ['own', 'order'] : [];
      for (const f of Object.keys(theirs)) if (mine[f] === undefined && !skip.includes(f)) mine[f] = clone(theirs[f]);
    }
  }
  if (isObj(s.span)) {
    if (s.span.from === undefined) s.span.from = 1;
    if (s.span.to === undefined) s.span.to = null;
  }
  if (isObj(s.pool) && s.pool.where === undefined) s.pool.where = null;
  if (Array.isArray(s.ask)) s.ask = s.ask.map(fullQuestion);
  // C7: a card says what it leaves out as the defaults (CARD); part 2, one the bot chooses its fallback.
  if (isObj(s.card) && s.card.from === undefined) s.card.from = CARD.from;
  if (isObj(s.card) && (s.card.from === 'bot' || s.card.from === 'host') && s.card.fallback === undefined) s.card.fallback = CARD.fallback;
  // A14 part 6: one a host chooses, the host's deadline and whether they answer it too.
  if (isObj(s.card) && s.card.from === 'host') {
    if (s.card.closes === undefined) s.card.closes = HOST_CARD.closes;
    if (s.card.hostAnswers === undefined) s.card.hostAnswers = HOST_CARD.hostAnswers;
  }
  const by = isObj(s.get) ? s.get.by : undefined;
  if (by === 'draft') {
    // A10 part 3: a draw is either ownership; said alone, nobody shares (DRAW_OWN). Part 3b: an auction is for castaways nobody
    // else can have.
    if (!s.get.own && s.get.order === 'draw') s.get.own = DRAW_OWN;
    if (!s.get.own && s.get.order === 'auction') s.get.own = 'exclusive';
    if (!s.get.own && s.get.order) s.get.own = own(OWN_OF, s.get.order);
    if (!s.get.order && s.get.own) s.get.order = own(ORDER_OF, s.get.own);
    if (!s.get.own && !s.get.order) Object.assign(s.get, { order: 'snake', own: 'exclusive' });
    // A10 part 1: group slots say what they leave out as the defaults (GROUP_SLOTS).
    if (isObj(s.get.groups)) for (const [k, v] of Object.entries(GROUP_SLOTS)) if (s.get.groups[k] === undefined) s.get.groups[k] = v;
    // A10 part 3: a spread draft says what it leaves out as the defaults (DRAFT_ACROSS).
    if (isObj(s.get.across)) for (const [k, v] of Object.entries(DRAFT_ACROSS)) if (s.get.across[k] === undefined) s.get.across[k] = v;
    // A10 part 3b: an auction always has a budget; a budget says what it leaves out as the defaults (BUDGET, and an auction's
    // AUCTION or a salary cap's CAP and ceiling).
    if (s.get.order === 'auction' && s.get.budget === undefined) s.get.budget = {};
    if (isObj(s.get.budget)) {
      const b = s.get.budget;
      const auction = s.get.order === 'auction';
      // Part 3c: a market's trading says what it leaves out as the defaults (TRADE), and its money left over is cash; after an
      // auction its prices come from the data, as a cap's do (CAP and the ceiling).
      const trade = isObj(b.trade);
      if (trade) {
        for (const [k, v] of Object.entries(TRADE)) if (b.trade[k] === undefined) b.trade[k] = v;
        if (b.left === undefined) b.left = MARKET_LEFT;
      }
      for (const [k, v] of Object.entries({ ...BUDGET, ...(auction ? AUCTION : {}), ...(!auction || trade ? CAP : {}) })) if (b[k] === undefined) b[k] = v;
      if ((!auction || trade) && b.ceiling === undefined) {
        const c = ceilingFor(b.total, s.get.each, b.floor);
        if (c !== null) b.ceiling = c;
      }
    }
    // A10 part 4: keepers say what they leave out as the defaults (KEEP, and what a keeper costs: keepCostFor).
    if (isObj(s.get.keep)) {
      const k = s.get.keep;
      for (const [f, v] of Object.entries(KEEP)) if (k[f] === undefined) k[f] = v;
      if (k.cost === undefined) k.cost = keepCostFor(s);
    }
  }
  if (by === 'pick') {
    if (s.get.each === undefined) s.get.each = 1;
    // C5: a pick scored by what they do repeats freely (the same star every week is the game); a pool's cycles.
    if (s.get.repeat === undefined) s.get.repeat = isObj(s.score) && s.score.by === 'moments' ? 'any' : 'cycle';
    // A10 part 2: a second pick says what it leaves out as the defaults (SECOND_PICK).
    if (isObj(s.get.second)) for (const [k, v] of Object.entries(SECOND_PICK)) if (s.get.second[k] === undefined) s.get.second[k] = v;
    // A11 part 2: a pick that never repeats says its fallback, else the default (NEVER).
    if (s.get.repeat === 'never' && s.get.fallback === undefined) s.get.fallback = NEVER.fallback;
  }
  // The mechanics' own: a pick counts the pick; nothing held counts nothing; a draft says what counts (no default).
  if (s.count === undefined) s.count = by === 'pick' ? { pick: true } : null;
  if (isObj(s.score) && s.score.by === 'moments' && s.score.points === undefined) s.score.points = null;
  if (isObj(s.score) && s.score.by === 'survive') {
    if (s.score.means === undefined) s.score.means = 'staysIn';
    if (s.score.points === undefined) s.score.points = 1;
    // A10 part 2: a buyback's defaults (BUYBACK), its cost one right pick's points.
    const b = s.score.buyback;
    if (isObj(b)) {
      for (const [k, v] of Object.entries(BUYBACK)) if (b[k] === undefined) b[k] = v;
      if (b.cost === undefined) b.cost = isNum(s.score.points) ? Math.min(Math.max(s.score.points, 0), MAX_BUYBACK_COST) : 1;
    }
  }
  // A11 part 2b: a game of questions with lives ranks last one standing, as one that cuts does.
  const answerLives = isObj(s.score) && s.score.by === 'answers' && s.score.lives !== undefined;
  if (s.rank === undefined) s.rank = { by: isObj(s.score) && s.score.by === 'survive' ? 'streak' : answerLives ? 'standing' : categoriesOf(s) ? 'categories' : 'total' };
  // A11 part 1: a rank that says only its race or its cuts takes its order from them (cuts rank last one standing) or from the
  // game's; each cut says what it leaves out as the defaults (CUT).
  if (isObj(s.rank)) {
    if (s.rank.by === undefined) {
      // A11 part 4: a rank that says only its playoffs (or head to head's other parts) is head to head.
      const h2h = MATCHUP_KEYS.some((k) => s.rank[k] !== undefined);
      // C2 part 4b: a pool's that says only its teams or a handicap (and has no lives) ranks by its points: the only way they play.
      const byPoints = isObj(s.score) && s.score.by === 'survive' && s.score.lives === undefined && (s.rank.teams !== undefined || s.rank.handicap !== undefined);
      s.rank.by = (Array.isArray(s.rank.cut) && s.rank.cut.length) || answerLives ? 'standing' : categoriesOf(s) ? 'categories' : h2h ? 'matchups' : byPoints ? 'total' : fits ? p.rank.by : isObj(s.score) && s.score.by === 'survive' ? 'streak' : 'total';
    }
    if (Array.isArray(s.rank.cut)) s.rank.cut.forEach((c) => { if (isObj(c)) for (const [k, v] of Object.entries(CUT)) if (c[k] === undefined) c[k] = v; });
  }
  const e = isObj(s.extras) ? s.extras : {};
  // Waivers and the draft room follow the mechanics (a preset's are the same where they fit). The rest are the preset's
  // while the spec still gets its castaways the preset's way, else off: a game with no preset starts with no side bets.
  const pe = fits ? p.extras : null;
  const dflt = {
    // A10 part 3c: a stock market trades on its waivers (marketWaivers).
    waivers: waiversFit(s) ? (marketOf(s) ? marketWaivers(s.get.each) : paidOf(s) ? paidWaivers() : NO_WAIVERS) : null,
    bets: pe ? pe.bets : null,
    calls: pe ? pe.calls : false,
    draft: isObj(s.get) && s.get.by === 'draft' ? DRAFT_ROOM : null,
    join: pe ? pe.join : null,
    hideStarters: pe ? pe.hideStarters : false,
    lockedDown: pe ? pe.lockedDown : false,
    lateLock: pe ? pe.lateLock : null,
  };
  s.extras = {};
  for (const k of Object.keys(dflt)) s.extras[k] = e[k] !== undefined ? e[k] : clone(dflt[k]);
  for (const k of Object.keys(e)) if (!(k in s.extras)) s.extras[k] = e[k];
  // A10 part 4b: a shared seat says what it leaves out as the default (SEATS); null is one a seat, said by leaving it out.
  // (Nor does one say it where there's nothing a guess can go in for: every question staked, or a draft.)
  if (s.extras.forgot === null || (FORGOT.includes(s.extras.forgot) && !guessFits(s))) delete s.extras.forgot;
  if (s.extras.seats === null) delete s.extras.seats;
  else if (isObj(s.extras.seats)) for (const [k, v] of Object.entries(SEATS)) if (s.extras.seats[k] === undefined) s.extras.seats[k] = v;
  return s;
}

/**
 * A game in stages, whole (A12 part 1): each stage's game whole (stageGames), the overall's default (OVERALL), and its own parts
 * what a game in stages is: nothing held, scored by its stages (score.by 'stages'), its span from its first stage's start to its
 * last's end, who can join and locked down as said. Never changes what it says.
 */
function fullStaged(s) {
  if (Array.isArray(s.stages)) s.stages = stageGames(s.stages);
  // Its span is its own stages' (A12 part 3: a side stage plays inside it; part 4b: those on its own season, episode numbers being each
  // season's own).
  const games = Array.isArray(s.stages) ? s.stages.slice(0, mainCount(s.stages)).filter((x) => isObj(x) && isObj(x.game) && isObj(x.game.span) && !stageSeason(x)).map((x) => x.game) : [];
  if (s.span === undefined) s.span = games.length ? { from: clone(games[0].span.from), to: clone(games[games.length - 1].span.to) } : clone(DEFAULTS.span);
  for (const k of ['pool', 'ask', 'closes']) if (s[k] === undefined) s[k] = clone(DEFAULTS[k]);
  if (isObj(s.span)) {
    if (s.span.from === undefined) s.span.from = 1;
    if (s.span.to === undefined) s.span.to = null;
  }
  if (isObj(s.pool) && s.pool.where === undefined) s.pool.where = null;
  if (s.get === undefined) s.get = { by: 'none' };
  if (s.count === undefined) s.count = null;
  if (s.score === undefined) s.score = { by: 'stages' };
  if (s.rank === undefined) s.rank = { by: 'total' };
  if (s.overall === undefined) s.overall = clone(OVERALL);
  else if (isObj(s.overall) && s.overall.by === undefined) s.overall.by = OVERALL.by;
  const e = isObj(s.extras) ? s.extras : {};
  s.extras = extrasOf({});
  for (const k of Object.keys(e)) s.extras[k] = e[k];
  // A12 part 2: how a game a format change moves takes the change (CHANGES where it leaves a part out), only on such a game.
  const moved = Array.isArray(s.stages) && s.stages.some((x) => isObj(x) && (isObj(x.on) || isObj(x.side)));
  if (moved && (s.extras.changes === undefined || isObj(s.extras.changes))) s.extras.changes = { ...CHANGES, ...(isObj(s.extras.changes) ? s.extras.changes : {}) };
  return s;
}
/**
 * A game in stages' stages, each one's game whole (fullSpec): a stage that doesn't say where it ends ends where the next starts
 * (the episode before it, or the phase it starts at), and a later stage's draft opens at its start unless it says (it drafts
 * from who's still in then: a second draft at the merge). Never changes what a stage says.
 */
function stageGames(list) {
  const falls = list.map((_, i) => fallsTo(list, i));
  // A12 part 3: the game's own stages run one after another; a side stage plays beside them, ending where the last of them does
  // unless it says.
  const mains = mainCount(list);
  let lastTo;
  let firstFrom;
  return list.map((st, i) => {
    if (!isObj(st)) return st;
    const out = { ...st };
    if (out.name === undefined) out.name = null;
    if (!isObj(st.game) || st.game.stages !== undefined) return out;
    const g = clone(st.game);
    const side = isSide(st) && i >= mains;
    if (side) {
      if (isObj(st.side)) out.side = { ...SIDE, ...st.side };
      if (g.span === undefined) g.span = {};
      if (isObj(g.span) && g.span.from === undefined) g.span.from = null;
      if (isObj(g.span) && g.span.to === undefined && lastTo !== undefined) g.span.to = clone(lastTo);
    }
    // A12 part 4a: a stage alongside the game's own plays its span unless it says: from the game's start to where the game ends (part
    // 4b: on the game's own season; one on another season plays its own span there).
    if (!side && isAlongside(st) && i >= mains && !stageSeason(st)) {
      if (g.span === undefined) g.span = {};
      if (isObj(g.span) && g.span.from === undefined && firstFrom !== undefined) g.span.from = clone(firstFrom);
      if (isObj(g.span) && g.span.to === undefined && lastTo !== undefined) g.span.to = clone(lastTo);
    }
    // A12 part 4b: a stage ends where the next starts only on the same season (episode numbers are each season's own).
    const next = i + 1 < mains && sameSeason(st, list[i + 1]) ? list[i + 1] : undefined;
    const nextFrom = isObj(next) && isObj(next.game) && isObj(next.game.span) ? next.game.span.from : undefined;
    if (g.span === undefined) g.span = {};
    // A12 part 2b: a stage the one before's 'next-stage' fallback starts, with no start of its own, starts on that alone.
    const on = isObj(st.on) ? st.on : falls[i] && !ownStart(st) ? { change: [] } : null;
    const nextOn = isObj(next) && (isObj(next.on) || (falls[i + 1] && !ownStart(next)));
    // A12 part 2: a stage a change starts plays from where each change takes effect (null: the server writes it in each copy);
    // the stage before it runs on until then (no end of its own).
    if (on && isObj(g.span) && g.span.from === undefined) g.span.from = null;
    if (isObj(g.span) && g.span.to === undefined && !nextOn) {
      if (isInt(nextFrom, 2)) g.span.to = nextFrom - 1;
      else if (phaseFrom(nextFrom)) g.span.to = { phase: nextFrom.phase };
    }
    if (on) out.on = { ...ON_CHANGE, ...on, change: Array.isArray(on.change) ? on.change.slice() : ON_CHANGE.change.slice() };
    const said = isObj(st.game.extras) && isObj(st.game.extras.draft) && st.game.extras.draft.opens !== undefined;
    const full = fullSpec(g);
    if (i > 0 && !said && isObj(full.get) && full.get.by === 'draft' && isObj(full.extras) && isObj(full.extras.draft)) full.extras.draft = { ...full.extras.draft, opens: 'start' };
    out.game = full;
    // Where the game ends: its last own stage's end (A12 part 4b: its last own stage on its own season).
    if (i < mains && !stageSeason(st) && isObj(full.span)) lastTo = full.span.to;
    if (i === 0 && isObj(full.span)) firstFrom = full.span.from;
    return out;
  });
}
/** Two stages in a row that play at the same time: the later one starts on or before the episode the earlier one ends with,
 *  both said as episodes (A12 part 4a: refused among the game's own stages; one that plays at the same time is alongside them). */
const stagesOverlap = (a, b) => isObj(a) && isObj(b) && isObj(a.game) && isObj(b.game) && isObj(a.game.span) && isObj(b.game.span)
  && isInt(a.game.span.to, 1) && isInt(b.game.span.from, 1) && b.game.span.from <= a.game.span.to;

/**
 * The league type today's engine plays this spec as (settings.leagueTypeId), or null when no game plays it yet. Only the
 * mechanics decide, never the preset's name: a spec the GPT writes plays the game its parts make.
 */
function typeOf(spec) {
  return playsAs(fullSpec(spec));
}
/** typeOf on a spec that's already whole (fullSpec's, specOf's, a stored settings.game), without copying it: the engine's
 *  getLeagueType asks this on nearly every read. C2 part 4: it plays when every piece it names has its place in the scoring
 *  sequence (noPlace), and plays as the shape its lines make (shapeOf). */
function playsAs(s) {
  if (!isObj(s) || noPlace(s).length) return null;
  return shapeOf(s);
}

// ---------- Playing by placement (docs/PLAN-start-a-game-gpt.md track C, C2 part 4) ----------
// A spec plays when each piece it names has its place in the scoring sequence (src/lib/game/sequence/; GAME-PIECES.md "How a game
// is scored: the sequence"), not when it matches one of seven shapes. Each step's pieces, and what each needs from the steps before
// it (the multipliers and the combiners, steps 3 and 4, are checked where they're said: specProblems):
//   1. Hold: a draft (its order going with its ownership, or a draw, or an auction for castaways nobody else can have: A10 part 3)
//      counting its whole team, a lineup or its best few; a pick each episode (one, cycling or never repeating) counting the pick;
//      nothing; a card. (holdOf)
//   2. Lines: a place (an Outlast's), the whole team held; moments (a lineup's, best ball's), a lineup or its best few held; a pick
//      staying in (or scoring), a pick held; answers, nothing held, every question one a game of questions plays (or the show's
//      calls alone); bingo lines, a card held. Beside them: a draft's finale predictions and (C2 part 4c) its own questions, their
//      answers' lines joining the draft's. (LINES, askPlace, draftAskPlace)
//   5 and 6. The week's result and the rank, on what the lines make: a running total, on any game's (but a pool's, ranked by its
//      streak or who's still standing); last one standing on a draft's or a game of questions' cuts (A11 part 1, 2b), or a pool's or
//      a game of questions' lives (A10 part 2, A11 part 2b); head to head on a draft's or a game of questions' series of totals, with
//      nobody racing, cut or losing a life (A11 part 4, 4b); a streak, a pool's; worth, a stock market's on a lineup (A10 part 3c);
//      co-op, a game of questions' lives together (A11 part 3). The show's calls and bingo lines are counted outside the state:
//      a running total only. (rankPlace)
// The shape it plays as (shapeOf) is what the screens still read (typeOf, getLeagueType's words and flags, until R3), from its lines.

/** C2 part 4: what a whole spec holds (step 1): 'draft', 'pick', 'none' or 'card'; null when it isn't a holding a game has, or
 *  'count' when it is and what counts of it doesn't fit (a draft counts its whole team, a lineup or its best few; a pick the pick;
 *  nothing held or a card, nothing). */
function holdOf(s) {
  const get = isObj(s.get) ? s.get : {};
  const count = countKind(s.count);
  if (get.by === 'draft') {
    const drafted = own(ORDER_OF, get.own) === get.order || (get.order === 'draw' && own(ORDER_OF, get.own) !== undefined) || (get.order === 'auction' && get.own === 'exclusive');
    if (!drafted) return null;
    return count === 'all' || count === 'start' || count === 'best' ? 'draft' : 'count';
  }
  if (get.by === 'pick') {
    if (!(isInt(get.each, 1) && get.each <= MAX_PICKS && own(VOCAB['get.repeat'], get.repeat) === 'now')) return null;
    return count === 'pick' ? 'pick' : 'count';
  }
  if (get.by === 'none' || get.by === 'card') return !count ? get.by : 'count';
  // L3 part 2e: squares on a grid of a team game's two scores (nothing else counts).
  if (get.by === 'squares') return !count ? 'squares' : 'count';
  return null;
}
/** C2 part 4: step 2's lines (score.by), each with what it needs held: [at, why] when it has no place, else null. `s` whole, `held`
 *  holdOf's. */
const LINES = {
  place: (s, held) => (held === 'draft' && countKind(s.count) === 'all' ? null : ['score.by', 'an Outlast scores places, counting the whole team drafted']),
  moments: (s, held) => {
    if (held === 'draft' && (countKind(s.count) === 'start' || countKind(s.count) === 'best')) return null;
    if (held === 'draft') return ['count', 'scoring by moments counts a lineup ({ start: n }) or your best few ({ best: n }): to count the whole team, best ball with all of it'];
    // C5: a pick each episode (one or several) scored by what they do in it.
    if (held === 'pick') return null;
    return ['score.by', 'scoring by moments needs someone of yours: a draft, or a pick each episode'];
  },
  // C5: a pool's pick is one each episode (and a second on a night two go home); several are scored by what they do.
  survive: (s, held) => (held !== 'pick' ? ['score.by', 'surviving scores a pick each episode'] : s.get.each === 1 ? null : ['get.each', "a pool's pick is one each episode: several each episode are scored by what they do (score.by moments)"]),
  answers: (s, held) => (held === 'none' ? null : ['score.by', 'a game of questions holds nothing']),
  lines: (s, held) => (held === 'card' ? null : ['score.by', "bingo lines are a card's"]),
  // L3 part 2e: squares' lines are their pays, each episode's (sequence/squares.js squaresPays' totals), for whoever holds the square.
  squares: (s, held) => (held === 'squares' ? null : ['score.by', 'squares pay whoever holds them: get squares']),
  // L3 part 2: a sport's stats, each holding's stat line at the game's table as its moments (sequence/stats.js statMoments), so a
  // lineup's or best ball's steps take it from there (a whole team counting as best ball with all of it). A pick each episode by
  // its stats has no place yet. L3 part 2d: categories (each stat's total compared, not points) have no line of points: their place
  // is the week's result and the rank's (rankPlace), on a draft's lineup or everyone drafted (categoryProblems refuses the rest).
  stats: (s, held) => {
    // A draft's lineup, its best few, or (a sport's own: tonight's three) everyone drafted.
    if (held === 'draft') return null;
    if (held === 'pick') return ['get', "a pick each episode scored by its stats has no place yet: a draft's lineup or best ball does"];
    return ['score.by', 'scoring by stats needs someone of yours: a draft'];
  },
};
/** C2 part 4: the questions beside a game's lines, [at, why] when they have no place (null when they do). */
function askPlace(s) {
  const none = s.ask.length === 0;
  const by = s.score.by;
  // C5: a pick each episode scored by what they do: its picks are its game, as a pool's are.
  if (by === 'moments' && isObj(s.get) && s.get.by === 'pick') return none ? null : ['ask', "a pick's picks are its game: questions beside them play in a stage alongside it"];
  if (by === 'place' || by === 'moments' || by === 'stats') return draftAskPlace(s);
  if (by === 'survive') return none ? null : ['ask', "a pool's picks are its game: questions beside them play in a stage alongside it"];
  if (by === 'lines') return none ? null : ['ask', 'a bingo card is its game: questions beside it play in a stage alongside it'];
  if (by === 'squares') return none ? null : ['ask', 'squares are their game: questions beside them play in a stage alongside it'];
  if (by === 'answers') {
    if (none) return ['ask', 'a game of questions asks at least one'];
    if (callsAsk(s.ask)) return null;
    return s.ask.length <= MAX_QUESTIONS && s.ask.every(playable) ? null : ['ask', 'every one of its questions has to be one a game of questions plays'];
  }
  return null;
}
/**
 * C2 part 4c: a draft's own questions (beyond its finale predictions), [at, why] when they have no place (null when they do). Their
 * answers' lines join the draft's at step 2 (the server grades them as a game of questions' and hands the draft's walk their points
 * through each episode), so each is one a draft plays (draftPlayable), up to the game's limit with its finale predictions. Not beside
 * its cuts or a race: who's out, and where the game ends, decide which moves the league's own writes take (lineups, captains, group
 * slots, waivers, an exclusive draft's castaways back in the pool), and those read the league as it's stored, which holds no answers'
 * points (only the server's copies do). Not beside a stock market ranked by its worth (its rank is cash plus the team, so they'd only
 * break ties); not a stake of any of your points (a draft's points are its team's and its questions' together: a bank is a game of
 * questions', C6); not the
 * answer most of you give to a finale prediction (those answers are the state's, apart from its own questions').
 */
function draftAskPlace(s) {
  const own = draftQuestions(s);
  if (!own.length) return null;
  const off = s.ask.length - own.length;
  if (s.ask.length > MAX_QUESTIONS) return ['ask', `a game asks at most ${MAX_QUESTIONS} questions, a draft's finale predictions among them`];
  if (!own.every(draftPlayable)) return ['ask', "every one of a draft's own questions has to be one a draft plays: a show's question (a person from the cast or your own team), its line set"];
  const rank = isObj(s.rank) ? s.rank : {};
  if ((Array.isArray(rank.cut) && rank.cut.length > 0) || rank.race !== undefined) {
    return ['ask', "a draft's own questions can't go beside its cuts or a race yet: who's out decides the moves you can make, and those are checked without the questions' points"];
  }
  if (rank.by === 'worth') return ['ask', "a stock market ranks by its worth (cash plus the team at today's prices): questions beside it would only break ties"];
  const finale = off > 0 ? FINALE_IDS : [];
  for (let j = 0; j < own.length; j++) {
    const q = own[j];
    if (q.wager === WAGER_TOTAL) return [`ask[${off + j}].wager`, "staking any of your points is a game of questions' (its points are its answers'): a draft's are its team's and its questions' together"];
    if (isPlayers(q) && finale.includes(q.settle.of)) return [`ask[${off + j}].settle.of`, "what most of you answer to a finale prediction can't settle a draft's own question yet: those answers are kept apart, in the league itself"];
  }
  return null;
}
/** C2 part 4c: the ids of a draft's finale predictions (their answers kept in the league's state). */
const FINALE_IDS = ['top3', 'winner'];
/** C2 part 4c: a question a draft plays beside its team: one a game of questions plays, or a person from your own team (a draft has
 *  teams). */
const draftPlayable = (q) => !isTicket(q) && (playable(q) || (isObj(q) && q.answer === 'person' && q.from === 'team' && playable({ ...q, from: 'cast' })));
/** C2 part 4: steps 5 and 6, how the table ranks on what the lines make, [at, why] when it has no place (null when it does). */
function rankPlace(s) {
  const rank = isObj(s.rank) ? s.rank : {};
  const by = rank.by;
  const lines = s.score.by;
  const cuts = Array.isArray(rank.cut) && rank.cut.length > 0;
  // C5: weeks won wherever head to head plays, on the same series of totals.
  const h2h = by === 'matchups' || by === 'weeks';
  // C5: a pick each episode scored by what they do: its points, weeks won or head to head (knocking players out reads a draft's
  // moves or a game of questions' walk: not a pick's yet).
  if (lines === 'moments' && isObj(s.get) && s.get.by === 'pick') {
    if ((by === 'total' || h2h) && rank.race === undefined && rank.cut === undefined) return null;
    return ['rank.by', "a pick each episode scored by what they do ranks by its points, weeks won or head to head: knocking players out, or a race, is a draft's or a game of questions' for now"];
  }
  // L3 part 2d: a sport's categories, head to head (by each category or by most of them) or roto over the game so far, nobody
  // racing or cut (categoryProblems refuses the rest).
  if (lines === 'stats' && categoryParts(s)) return rank.race === undefined && rank.cut === undefined ? null : ['rank.by', 'categories rank head to head or roto, with nobody racing or cut'];
  // L3 part 2: a sport's stats as a lineup's moments (never priced: a market's prices are moments').
  if (lines === 'place' || lines === 'moments' || lines === 'stats') {
    if (by === 'total' || (by === 'standing' && cuts) || (h2h && rank.race === undefined && rank.cut === undefined)) return null;
    if (by === 'worth') return lines === 'moments' && marketOf(s) ? null : ['rank.by', "ranking by worth is a stock market's on a lineup (a draft scored by moments): an Outlast's places aren't priced each week"];
    return ['rank.by', "a draft ranks by its points, last one standing when it cuts, or head to head (or weeks won) with nobody racing or cut"];
  }
  // C2 part 4b: a pool by its points or head to head too (its series of totals, from its picks), with nobody knocked out.
  if (lines === 'survive') {
    if (by === 'streak' || by === 'standing') return null;
    if (by === 'total' || h2h) {
      if (s.score.lives !== undefined) return ['rank.by', `${POOL_LIVES[0].toLowerCase()}${POOL_LIVES.slice(1)}`];
      return rank.race === undefined && rank.cut === undefined ? null : ['rank.by', 'a pool ranks by its points or head to head with nobody racing or cut: it knocks players out with its lives'];
    }
    return ['rank.by', 'a pool ranks by its streak, its points, last one standing, head to head or weeks won'];
  }
  if (lines === 'answers' && callsAsk(s.ask)) return by === 'total' ? null : ['rank.by', "the show's calls are counted outside the game: most right wins"];
  if (lines === 'answers') {
    // C6: a bank at zero that's out knocks players out too.
    const bank = bankOf(s);
    const knocks = isInt(s.score.lives, 1) || cuts || !!(bank && bank.out);
    if (by === 'total' || (by === 'standing' && knocks) || (by === 'coop' && isInt(s.score.lives, 1)) || (h2h && !knocks && rank.race === undefined)) return null;
    return ['rank.by', 'a game of questions ranks by its points, last one standing when it knocks players out, co-op on its lives, or head to head (or weeks won) with nobody racing, cut or losing a life'];
  }
  if (lines === 'lines') return by === 'total' ? null : ['rank.by', 'bingo lines are counted outside the game: most lines wins'];
  // L3 part 2e: squares rank by what they've won, nobody racing or cut, no teams or handicap (squaresProblems refuses the rest).
  if (lines === 'squares') {
    const plain = rank.race === undefined && !cuts && rank.teams === undefined && rank.handicap === undefined;
    return by === 'total' && plain ? null : ['rank.by', "squares rank by the points they've won, nobody racing or cut, in no teams and with no handicap"];
  }
  return null;
}
/**
 * C2 part 4: the pieces of a whole spec with no place in the scoring sequence, as [{ at, why }] in the sequence's order (empty: each
 * piece has its place, and it plays). The places are above (holdOf, LINES, askPlace, rankPlace); a game in stages' are each stage's
 * own game's. On getLeagueType's path (playsAs): a whole spec that plays allocates nothing but its empty list.
 */
function noPlace(s) {
  if (!isObj(s)) return [{ at: '', why: 'a game spec is an object' }];
  if (s.stages !== undefined) return noPlaceStages(s);
  // What every game shares: a span, the cast still in, a list of questions, moves locking at the start.
  if (!plainParts(s)) return [{ at: '', why: 'every game plays a span of episodes, from the cast still in, its moves locking as each starts' }];
  const held = holdOf(s);
  if (!held) return [{ at: 'get', why: 'a game holds a draft (its whole team, a lineup or its best few counting), a pick each episode, nothing, a bingo card or squares' }];
  if (held === 'count') return [{ at: 'count', why: 'a draft counts its whole team, a lineup or its best few; a pick, the pick; nothing held, a card or squares, nothing' }];
  const by = isObj(s.score) ? s.score.by : undefined;
  const line = Object.prototype.hasOwnProperty.call(LINES, by) ? LINES[by](s, held) : ['score.by', 'what it scores by has no lines yet'];
  if (line) return [{ at: line[0], why: line[1] }];
  const out = [];
  const a = askPlace(s);
  if (a) out.push({ at: a[0], why: a[1] });
  const r = rankPlace(s);
  if (r) out.push({ at: r[0], why: r[1] });
  return out;
}
/** C2 part 4: a game in stages' pieces with no place: 2 to MAX_STAGES of them, nothing of its own beyond its stages and the overall,
 *  each stage's game a game that plays (never a game in stages), the game's own one after another (A12 part 4a: the stages beside
 *  them at the same time). */
function noPlaceStages(s) {
  const list = s.stages;
  if (!(Array.isArray(list) && list.length >= 2 && list.length <= MAX_STAGES && isObj(s.get) && s.get.by === 'none' && isObj(s.score) && s.score.by === 'stages')) {
    return [{ at: 'stages', why: `a game in stages is 2 to ${MAX_STAGES} games, with its rules in each` }];
  }
  const out = [];
  const mains = mainCount(list);
  list.forEach((st, i) => {
    const at = `stages[${i}]`;
    if (!(isObj(st) && isObj(st.game))) return out.push({ at, why: 'each stage is a game' });
    const g = stageGame(st);
    if (isObj(g) && g.stages !== undefined) return out.push({ at: `${at}.game.stages`, why: "a stage is one game: stages don't nest" });
    noPlace(g).forEach((x) => out.push({ at: `${at}.game${x.at ? `.${x.at}` : ''}`, why: x.why }));
    const k = i === 0 || i >= mains ? -1 : prevOnSeason(list, i);
    if (k >= 0 && stagesOverlap(list[k], st)) out.push({ at: `${at}.game.span.from`, why: "the game's own stages play one after another" });
  });
  return out;
}
/** C2 part 4: the shape a spec that plays plays as, for the screens (typeOf; getLeagueType's words and flags until R3): its lines'. */
function shapeOf(s) {
  if (s.stages !== undefined) return 'stages';
  const by = isObj(s.score) ? s.score.by : undefined;
  if (by === 'answers') return callsAsk(s.ask) ? 'weekly-calls' : 'questions';
  // C5: a pick each episode scored by what they do is a pick's game, as a pool is (its picks, made each episode).
  if (momentsPick(s)) return 'pickem';
  return { place: 'classic-draft', moments: 'active-roster', stats: 'active-roster', survive: 'pickem', lines: 'weekly-bingo', squares: 'squares' }[by] || null;
}
/** The parts every game today shares: a span (from an episode, or a phase), the cast still in, a list of questions (each
 *  game says which it plays), moves locking at the start. */
function plainParts(s) {
  return (
    isObj(s.span) && (isInt(s.span.from, 1) || phaseFrom(s.span.from)) &&
    isObj(s.pool) && s.pool.of === 'cast' && poolWhereOk(s.pool.where) &&
    Array.isArray(s.ask) &&
    (s.closes === 'start' || s.closes === 'daily' || s.closes === 'weekly' || s.closes === 'game')
  );
}
/** A question a game of questions plays today: a show's (graded from its results or its moments), its line set when it's an
 *  over/under, nobody's own team to pick from (there are no teams). Its shape is specProblems'. */
function playable(q) {
  if (!isObj(q) || isCalls(q) || !isObj(q.settle)) return false;
  if (own(VOCAB['ask.answer'], q.answer) !== 'now' || own(VOCAB['ask.settle'], q.settle.by) !== 'now') return false;
  if (q.answer === 'overUnder' && !isNum(q.line) && q.line !== LINE_GAME) return false;
  if (q.fallback !== undefined && own(VOCAB['ask.fallback'], q.fallback) !== 'now') return false;
  return !(q.answer === 'person' && q.from === 'team');
}

/** The keys a pool's `where` plays today (G3 part 3b): stillIn, and a sport's teams and positions, together or not; and (cast
 *  properties, chunk 4) the cast's properties: { props: { department: ['Interior'] } }, "Interior only". */
const POOL_WHERE = ['stillIn', 'teams', 'positions', 'props'];
const propsWhereOk = (v) => isObj(v) && Object.keys(v).length > 0 && Object.entries(v).every(([k, vals]) => /^[a-z][A-Za-z0-9]{0,40}$/.test(k) && idList(vals));
const idList = (v) => Array.isArray(v) && v.length > 0 && v.every((t) => typeof t === 'string' && !!t) && new Set(v).size === v.length;
/** Whether a pool's `where` plays: null, or some of stillIn (true), teams and positions (lists of ids, none twice). */
function poolWhereOk(where) {
  if (where === null) return true;
  if (!isObj(where)) return false;
  const keys = Object.keys(where);
  return keys.length > 0 && keys.every((k) => POOL_WHERE.includes(k)) && (where.stillIn === undefined || where.stillIn === true) &&
    (where.teams === undefined || idList(where.teams)) && (where.positions === undefined || idList(where.positions)) &&
    (where.props === undefined || propsWhereOk(where.props));
}
/**
 * G3 part 3b: who a game picks from beyond everyone still in, as { teams?, positions? } (ESPN team ids, the sport's position group
 * keys), or null when it's everyone (a show's game, every game before). Read by state-logic.js's PoolLogic at every place a draft,
 * a pickup or a pick offers someone, by the settings (poolWhere) and by the exclusive-or-shared count (a filtered pool counts
 * smaller: poolCount).
 */
function poolFilter(spec) {
  const w = isObj(spec) && isObj(spec.pool) ? spec.pool.where : null;
  if (!isObj(w) || !poolWhereOk(w)) return null;
  const out = {};
  if (w.teams) out.teams = w.teams.slice();
  if (w.positions) out.positions = w.positions.slice();
  if (w.props) out.props = Object.fromEntries(Object.entries(w.props).map(([k, v]) => [k, v.slice()]));
  return Object.keys(out).length ? out : null;
}
/**
 * Whether a game needs its season's people at all (docs/PLAN-settle-once.md step 1): false only when nothing is held, counted or
 * filtered and every question is settled by a sport's game itself (who won it, a call in it, its total, its margin, its wins), the
 * answers being sides, numbers, over/unders, choices among the game's outcomes and tickets of them. Such a game, a Pick'em or an
 * over/under, kept the whole league's roster all the same: 2,673 NFL players, 1.2 MB a game (2026-12-17). Anything else, a new kind
 * of question included, needs them: the safe way round.
 */
const SETTLED_BY_THE_GAME = new Set(['final:winner', 'final:call', 'final:total', 'final:margin', 'final:wins']);
const ANSWERS_WITHOUT_PEOPLE = new Set(['side', 'number', 'overUnder', 'choice', 'yesNo']);
function needsPeople(spec) {
  if (!isObj(spec)) return true;
  const g = fullSpec(spec);
  if (!isObj(g) || !isObj(g.get) || !['none', 'card', 'squares'].includes(g.get.by)) return true;
  if (g.count !== undefined && g.count !== null) return true;
  if (poolFilter(g) || cardOf(g) || g.stages || g.stage) return true;
  const ask = askOf(g);
  if (!ask.length && !(isObj(g.score) && g.score.by === 'squares')) return true;
  return !ask.every((q) => {
    if (!isObj(q)) return false;
    if (isTicket(q)) return true;
    if (!ANSWERS_WITHOUT_PEOPLE.has(q.answer)) return false;
    if (q.each !== undefined && q.each !== 'game') return false;
    if (q.from !== undefined || q.pick !== undefined && q.pick !== 1) return false;
    const st = q.settle;
    return isObj(st) && SETTLED_BY_THE_GAME.has(`${st.by}:${st.take}`) && st.who === undefined && st.of === undefined;
  });
}

/** Whether one person ({ team, position, props }: an ESPN team id, a position group key, and each property's values they count as,
 *  their own and any its flex adds: { gender: ['Nonbinary', 'Man', 'Woman'] }) is in a filter's pool. */
const inFilter = (f, p) =>
  (!f.teams || (isObj(p) && f.teams.includes(p.team))) && (!f.positions || (isObj(p) && f.positions.includes(p.position))) &&
  (!f.props || (isObj(p) && isObj(p.props) && Object.entries(f.props).every(([k, vals]) => Array.isArray(p.props[k]) && vals.some((v) => p.props[k].includes(v)))));
/**
 * How many can be drafted where the game drafts, as the exclusive count counts them (the 9:10 PM decision: a filtered pool counts
 * smaller): ctx.pool, or with a filter those of ctx.poolOf (each one still in as { team, position }) in it; a filter with no
 * poolOf isn't counted (null).
 */
function poolCount(s, ctx) {
  const f = poolFilter(s);
  if (!f) return isInt(ctx.pool, 0) ? ctx.pool : null;
  return Array.isArray(ctx.poolOf) ? ctx.poolOf.filter((p) => inFilter(f, p)).length : null;
}

/** A start at a phase, well formed: { phase: an id, at?: the episode it plays from }. */
const phaseFrom = (f) => isObj(f) && typeof f.phase === 'string' && !!f.phase && (f.at === undefined || isInt(f.at, 1));
/**
 * The episode a span plays from: its number, a phase start's `at` once it's settled, or null while it waits for its phase
 * (or isn't a span).
 */
function spanStart(span) {
  const f = isObj(span) ? span.from : undefined;
  if (isInt(f, 1)) return f;
  return isObj(f) && isInt(f.at, 1) ? f.at : null;
}
/** The phase a span starts at (its id), or null for one that starts at an episode. */
const spanPhase = (span) => (isObj(span) && isObj(span.from) && typeof span.from.phase === 'string' && span.from.phase ? span.from.phase : null);
/** An end at a phase, well formed (A12 part 1): { phase: an id, at?: the game's last episode, the one before the phase starts }. */
const phaseTo = (t) => isObj(t) && typeof t.phase === 'string' && !!t.phase && (t.at === undefined || isInt(t.at, 1));
/**
 * The episode a span plays through: its number, an end at a phase's `at` once it's settled, or null (the season's end, or an end
 * at a phase still unknown: it runs on until data says where the phase starts).
 */
function spanEnd(span) {
  const t = isObj(span) ? span.to : undefined;
  if (isInt(t, 1)) return t;
  return isObj(t) && isInt(t.at, 1) ? t.at : null;
}
/** The phase a span ends before (its id), or null. */
const spanEndPhase = (span) => (isObj(span) && isObj(span.to) && typeof span.to.phase === 'string' && span.to.phase ? span.to.phase : null);

/**
 * A pool's lives, buyback, mulligans and second pick (A10 part 2), as the engine plays them (state-logic.js PickEmLogic.parts)
 * and the words say them (describe.js), read the one way from a spec: { lives (null: none, nobody's out), mulligans (0: none),
 * buyback ({ times, before, cost }, only with lives; what it leaves out its defaults), second ({ fallback }), standing (last
 * one standing), never (A11 part 2: a pick that never repeats, { fallback }, else null), oneLeft and allOut (A11 part 2: last
 * one standing's end, with lives ranked standing, their defaults POOL_END; null otherwise) }, or null for a pool with none of
 * them (today's) or a game that isn't a pool.
 */
function poolParts(s) {
  if (!isObj(s) || !isObj(s.get) || !isObj(s.score) || s.get.by !== 'pick' || s.score.by !== 'survive') return null;
  const sc = s.score;
  const lives = isInt(sc.lives, 1) ? sc.lives : null;
  const mulligans = isInt(sc.mulligans, 1) ? sc.mulligans : 0;
  const second = isObj(s.get.second) ? { fallback: own(VOCAB['get.second.fallback'], s.get.second.fallback) ? s.get.second.fallback : SECOND_PICK.fallback } : null;
  const never = s.get.repeat === 'never' ? { fallback: own(VOCAB['get.fallback'], s.get.fallback) ? s.get.fallback : NEVER.fallback } : null;
  if (lives === null && !mulligans && !second && !never) return null;
  let buyback = null;
  if (lives !== null && isObj(sc.buyback)) {
    const b = sc.buyback;
    const points = isNum(sc.points) ? Math.min(Math.max(sc.points, 0), MAX_BUYBACK_COST) : 1;
    buyback = { times: isInt(b.times, 1) ? b.times : BUYBACK.times, before: isObj(b.before) ? b.before : null, cost: isNum(b.cost) && b.cost >= 0 ? b.cost : points };
  }
  const standing = isObj(s.rank) && s.rank.by === 'standing';
  const ends = lives !== null && standing;
  return {
    lives, mulligans, buyback, second, standing, never,
    oneLeft: ends ? endOf(s.rank, 'oneLeft', POOL_END) : null,
    allOut: ends ? endOf(s.rank, 'allOut', POOL_END) : null,
  };
}

/**
 * The flags state-logic.js's league types carry (hasRoster, supportsReplenish, ...), worked out from a whole spec: a team
 * is a draft, a lineup a draft that starts some of it, a weekly pick a pick; calls and bingo by how it scores; waivers
 * where a draft's castaways can come free (not a shared Outlast), finale predictions with a draft.
 */
function flagsOf(s) {
  const get = isObj(s && s.get) ? s.get : {};
  const score = isObj(s && s.score) ? s.score : {};
  const waivers = waiversFit(s);
  // A11: a draft's race and cuts, or a game of questions' with its lives and co-op, read once.
  const asks = answerParts(s);
  const knocks = knockoutParts(s) || asks;
  return {
    hasRoster: get.by === 'draft',
    hasActiveRoster: get.by === 'draft' && countKind(s.count) === 'start',
    // A9 part 2: best ball, a draft whose best n count each episode (no lineups to set).
    hasBestBall: get.by === 'draft' && countKind(s.count) === 'best',
    // A10 part 1: group slots beside the draft.
    hasGroupSlots: get.by === 'draft' && isObj(get.groups),
    // A10 part 4: keepers from last season's game.
    hasKeepers: get.by === 'draft' && isObj(get.keep),
    // A11 part 1: a draft's race (first to N ends it) and players knocked out; part 2b, a game of questions' too, and its lives.
    hasRace: !!(knocks && knocks.race),
    hasCuts: !!(knocks && knocks.cuts.length),
    hasAnswerLives: !!(asks && asks.lives),
    // A11 part 3: co-op, the couch against the show (its lives everyone's together).
    hasCoop: !!(asks && asks.coop),
    // A11 part 4: head to head, with playoffs.
    // L3 part 2d: head to head on a sport's categories too (by each, or by most of them); hasCategories, any game ranked by them.
    hasMatchups: !!matchupParts(s) || !!(categoryParts(s) && categoryParts(s).by !== 'roto'),
    hasCategories: !!categoryParts(s),
    // C5: weeks won (each episode's most points wins it).
    hasWeeks: !!weekParts(s),
    // A11 part 5: teams of players.
    hasTeams: !!teamParts(s),
    // A11 part 5b: a handicap.
    hasHandicap: !!handicapParts(s),
    // A12 part 1: a game in stages (its table the overall).
    hasStages: score.by === 'stages',
    hasWeeklyPicks: get.by === 'pick',
    hasCalls: score.by === 'answers' && callsAsk(s && s.ask),
    // A game of questions (A4): scored by its answers, not the show's calls.
    hasQuestions: score.by === 'answers' && !callsAsk(s && s.ask),
    // C2 part 4c: a draft's own questions beyond its finale predictions (their answers kept as a game of questions' are).
    hasDraftQuestions: get.by === 'draft' && draftQuestions(s).length > 0,
    hasBingo: score.by === 'lines',
    // L3 part 2e: squares on a team game's scores.
    hasSquares: get.by === 'squares',
    supportsReplenish: waivers,
    supportsTrade: waivers,
    supportsFinalePredictions: finaleFits(s),
  };
}

/** A whole spec's sizes: the team, the starters and the bench, and how many of a best ball's count (0 where there are none). */
function sizesOf(s) {
  const each = isObj(s && s.get) && s.get.by === 'draft' && isInt(s.get.each, 1) ? s.get.each : 0;
  const start = countKind(s && s.count) === 'start' && isInt(s.count.start, 1) ? s.count.start : 0;
  const best = countKind(s && s.count) === 'best' && isInt(s.count.best, 1) ? s.count.best : 0;
  return { each, start, bench: start ? Math.max(0, each - start) : 0, best };
}

/**
 * What's wrong with a spec, as [{ at, problem }] (empty: nothing). Always its shape; with `ctx`, the data-can-settle rule
 * too: everything it scores or asks has to be something our data settles.
 *
 *   ctx.moments  the show's moments ({ id, defaultPoints, answeredBy, auto }, rulebook-moments.js momentsFor): every
 *                moment that scores (the spec's points for it, else the rulebook's) must be one research answers
 *                (answeredBy 'research', or auto: known from other answers), never the couch's word; and a moment the
 *                spec gives points must be the show's. A moment at 0 scores nothing, so nothing needs to settle it.
 *   ctx.stats    the sport's stat keys ({ key }, the Sport's: the sports branch): a stat the spec scores or asks about
 *                must be one. Absent: there are none, so nothing settles a stat.
 *   ctx.results  false when the show's results don't say who goes home or wins (a series, a talk show)
 *   ctx.phases   the season's rulebook's phases, in order ([{ id }], its blocks' season.phases): a start at a phase must
 *                be one of them, and not the first (that's Episode 1)
 *   ctx.roles    the show's secret roles (its secretRole twists' roles: ['Traitor', 'Faithful']): a role settles only if
 *                it's one. Absent: there are none
 *   ctx.grouped  false when nobody on the show is in a group (its cast has no groups): no group answers
 *   ctx.jury     false when no jury decides the finale: no jury vote split (A8)
 *   ctx.votes    (A14 part 3) false when nobody on the show is voted out by the others' votes (a cast's vote that sends someone
 *                home): no bounty
 *   ctx.ways     the ways the show sends someone home, where it has two or more ([{ id, word, exits }]: ways-out.ts waysHome), for a
 *                game that counts only some (score.ways, settle.ways). Left out: not checked
 *   ctx.games    (A10 part 4) the couch's games on the show's earlier seasons (ids, or { id }): keepers come from one of them
 *   ctx.pool     (A10 part 1) how many can be drafted where the game drafts (the cast still in then), and ctx.couch how many
 *                people are on its couch: an exclusive draft has to cover every pick (covers: the 9:10 PM decision), else it's
 *                shared, and the problem says why ("12 of you × 3 picks is more than 18 castaways"). Either left out: not
 *                counted. A pool that shrinks later (a stage's or a side draft, group slots) is counted where it drafts again
 *                (GroupSlotLogic counts each opening)
 *   ctx.poolOf   (G3 part 3b) everyone still in where the game drafts, each { team, position } (an ESPN team id and a position
 *                group key, null where unknown): a pool of some teams or positions is counted as those of them in it. Left out:
 *                a filtered pool isn't counted
 *   ctx.teamList (G3 part 3b) the page's teams, [{ id, name }]: a pool's teams are ids among them (and named by them in its words)
 *   ctx.teams    (A10 part 4b) how many teams the couch makes when some share one (extras.seats): counted in place of
 *                ctx.couch, a shared team once (teamsOf). Left out: ctx.couch, everyone their own
 *
 * opts.league: the spec is a league's own (every write to a league: RosterLogic.setGame), so what it already plays stays
 * as it is: a couch-answered moment of its rules (Make it ours) and points for moments its rules don't have
 * (defaultState's copy of the default format's points, on a league for another show, or a rulebook that changed its ids:
 * they score nothing). opts.was, with it: the spec it's changing from, so the size limits hold for what grows (a league
 * already bigger keeps its size); without it a league's own has no size limits. The GPT never passes opts.league. Without
 * ctx only the shape is checked.
 */
/**
 * A part of a game (docs/PLAN-make-a-game.md step 1; src/lib/sports/window.ts): the plays a one-game game counts, from a boundary
 * to a boundary. Of one game (a span of one episode); its boundaries well made; and, in a sport, only what its plays carry as
 * they're played (ctx.stats' `live: false`: known only at the final, or only partly live), since a part is decided from its plays
 * the moment it's over.
 */
function partProblems(s, ctx, add) {
  const p = s.part;
  if (!isObj(p)) return add('part', 'A part of a game says where it starts and ends');
  const half = (h) => h === undefined || h === 'top' || h === 'bottom';
  const f = p.from;
  if (!isObj(f)) add('part.from', 'A part starts somewhere: the start, a period, the next drive or a moment');
  else if (f.kind === 'period') {
    if (!isInt(f.period, 1)) add('part.from.period', 'A part starting at a period names it: 1 or later');
    if (!half(f.half)) add('part.from.half', "A half inning is the top or the bottom");
  } else if (f.kind === 'next-unit') {
    if (typeof f.after !== 'string' || !f.after) add('part.from.after', 'The next drive is the next after a play: its id');
    if (f.team !== undefined && (typeof f.team !== 'string' || !f.team)) add('part.from.team', "A team's next drive names the team");
  } else if (f.kind === 'moment') {
    if (!Number.isFinite(f.at)) add('part.from.at', 'A part starting at a moment names it (ms)');
    if (f.after !== undefined && (typeof f.after !== 'string' || !f.after)) add('part.from.after', "A moment's play is its id");
  } else if (f.kind !== 'start') add('part.from.kind', 'A part starts at the start, a period, the next drive or a moment');
  const t = p.to;
  if (!isObj(t)) add('part.to', "A part ends at the game's end or a period's");
  else if (t.kind === 'period') {
    if (!isInt(t.period, 1)) add('part.to.period', 'A part ending at a period names it: 1 or later');
    if (!half(t.half)) add('part.to.half', 'A half inning is the top or the bottom');
    if (isObj(f) && f.kind === 'period' && isInt(f.period, 1) && isInt(t.period, 1) && t.period < f.period) add('part.to.period', "A part can't end before it starts");
  } else if (t.kind === 'unit') {
    if (!isObj(f) || f.kind !== 'next-unit') add('part.to', "A part that ends with its drive starts at the next drive");
  } else if (t.kind === 'reach') {
    if (!isInt(t.points, 1)) add('part.to.points', 'First to how many: 1 or more');
  } else if (t.kind !== 'end' && t.kind !== 'score') add('part.to.kind', "A part ends at the game's end, a period's, its drive's, the next score or a side reaching a number");
  // The calls that come up during a game (window.ts PlayAsk): what the part waits for, and so its question's answers.
  const w = p.asks;
  if (w !== undefined) {
    const id = (x) => typeof x === 'string' && x.length > 0;
    if (!isObj(w) || !['scores', 'total', 'more', 'outscores'].includes(w.kind)) add('part.asks', 'A part waits for a side to score, a number to be reached, who has more of a stat, or which side outscores the other');
    else if (w.kind === 'scores' && !((w.team === undefined || id(w.team)) && (w.least === undefined || isInt(w.least, 1)))) add('part.asks', 'A score names its side, and how many points at least');
    else if (w.kind === 'total' && !(isInt(w.to, 1) && (w.of === undefined) === (w.stat === undefined) && (w.of === undefined || (id(w.of) && id(w.stat))))) add('part.asks', 'A number to reach is 1 or more, of a stat a player has, or of the points of the two sides together');
    else if (w.kind === 'more' && !(id(w.stat) && Array.isArray(w.of) && w.of.length === 2 && w.of.every((x) => isObj(x) && id(x.id) && id(x.name)) && w.of[0].id !== w.of[1].id && w.of[0].name !== w.of[1].name)) add('part.asks', 'Who has more is between two players, each named their own way');
  }
  // Step 5 (live calls): a call is settled by what its part says happened, so its part is a call's (a drive, the next score, a
  // side reaching a number, or whatever it waits for), and a call's part is only a call's. A drive's end is one of its four; the
  // others are a side.
  const callEnd = isObj(w) || (isObj(t) && (t.kind === 'unit' || t.kind === 'score' || t.kind === 'reach'));
  for (const q of Array.isArray(s.ask) ? s.ask : []) {
    if (!isObj(q) || !isObj(q.settle)) continue;
    const isCall = q.settle.by === 'final' && q.settle.take === 'call';
    if (isCall && !callEnd) add('part.to', "A call is settled by what its part says happened: a drive, the next score, or a side reaching a number");
    if (!isCall && callEnd) add('part.to', "A drive, the next score or a side reaching a number is a call's part: settle it by the call");
    if (isCall && isObj(w)) {
      const want = w.kind === 'more' ? 'choice' : w.kind === 'outscores' ? 'side' : 'yesNo';
      if (q.answer !== want) add('answer', want === 'yesNo' ? 'Whether it happens is a yes or no' : want === 'side' ? 'Which side outscores the other is a side' : 'Who has more is one of the two');
      else if (want === 'choice' && !(Array.isArray(q.options) && Array.isArray(w.of) && q.options.length === 2 && w.of.every((x) => isObj(x) && q.options.includes(x.name)))) add('options', 'Who has more is one of the two players it names');
      continue;
    }
    if (isCall && q.answer === 'yesNo') add('answer', 'A yes or no call says what it waits for (part.asks)');
    if (isCall && callEnd && t.kind === 'unit' && !(q.answer === 'choice' && Array.isArray(q.options) && q.options.length === DRIVE_ENDS.length && q.options.every((o) => DRIVE_ENDS.includes(o)))) add('options', `A drive ends one of ${DRIVE_ENDS.length} ways: ${DRIVE_ENDS.join(', ')}`);
    if (isCall && callEnd && t.kind !== 'unit' && q.answer !== 'side') add('answer', 'Who scores next, or gets there first, is a side');
  }
  if (callEnd && isObj(s.score) && s.score.by !== 'answers') add('part.to', 'A call is a question: everyone answers it');
  const from = isObj(s.span) ? s.span.from : undefined;
  const to = isObj(s.span) ? s.span.to : undefined;
  if (!(isInt(from, 1) && to === from)) add('part', 'A part of a game is of one game: its span is one episode');
  // Only what the plays carry live.
  const notLive = new Map((Array.isArray(ctx && ctx.stats) ? ctx.stats : []).filter((x) => isObj(x) && x.live === false).map((x) => [x.key, x.label || x.key]));
  if (!notLive.size) return;
  const used = new Set(isObj(w) && typeof w.stat === 'string' ? [w.stat] : []);
  if (isObj(s.score) && isObj(s.score.points)) Object.keys(s.score.points).forEach((k) => used.add(k));
  for (const q of Array.isArray(s.ask) ? s.ask : []) if (isObj(q) && isObj(q.settle) && typeof q.settle.stat === 'string') used.add(q.settle.stat);
  const bad = [...used].filter((k) => notLive.has(k));
  if (bad.length) add('part', `A part of a game counts only what's tracked as it's played, and ${bad.map((k) => `a ${notLive.get(k)}`).join(', ')} ${bad.length === 1 ? "isn't" : "aren't"} always (settled at the final)`);
}

function specProblems(spec, ctx, opts) {
  const out = [];
  const add = (at, problem) => out.push({ at, problem });
  if (!isObj(spec)) return [{ at: '', problem: 'A game spec is an object' }];
  const s = fullSpec(spec);
  const one = (key, v) => own(VOCAB[key], v) !== undefined;
  if (s.spec !== SPEC_VERSION) add('spec', `Spec version ${SPEC_VERSION} is the only one`);
  if (s.preset !== null && !presetOf(s)) add('preset', `No preset is called "${s.preset}"`);
  // A12 part 1: a game in stages is checked as its stages and its overall.
  if (spec.stages !== undefined) {
    stagedProblems(spec, s, ctx, opts, add);
    return out;
  }
  if (spec.overall !== undefined) add('overall', "The overall is a game in stages': how its stages' tables add up");

  // part (docs/PLAN-make-a-game.md step 1)
  if (spec.part !== undefined) partProblems(s, ctx, add);
  // span
  if (!isObj(s.span)) add('span', 'The span says which episodes it plays');
  else {
    const from = s.span.from;
    if (isObj(from)) {
      if (typeof from.phase !== 'string' || !from.phase) add('span.from.phase', 'A start at a phase names the phase');
      if (from.at !== undefined && !isInt(from.at, 1)) add('span.from.at', "Where a phase start plays from is an episode number, 1 or later (left out while it's unknown)");
    } else if (!isInt(from, 1)) add('span.from', 'It starts at an episode number, 1 or later');
    const first = spanStart(s.span);
    const to = s.span.to;
    if (isObj(to)) {
      // A12 part 1: an end at a phase (the game's last episode the one before it starts), settled as a start at a phase is; one
      // whose phase starts before the game does never plays (at: the episode before its start).
      if (typeof to.phase !== 'string' || !to.phase) add('span.to.phase', 'An end at a phase names the phase it ends before');
      else if (spanPhase(s.span) === to.phase) add('span.to.phase', "It can't end where it starts: the phase it ends before comes after the one it starts at");
      if (to.at !== undefined && !(isInt(to.at, 1) && (first === null || to.at >= first - 1))) add('span.to.at', "Where an end at a phase stops is an episode number, the one before the phase starts (left out while that's unknown)");
    } else if (to !== null && !(isInt(to, 1) && (first === null || to >= first))) add('span.to', "It ends at an episode from its start on, before a phase of the season ({ phase }), or null for the season's end");
  }

  // pool
  if (!isObj(s.pool) || s.pool.of !== 'cast') add('pool.of', 'The pool is the cast');
  else if (s.pool.where !== null) {
    const w = s.pool.where;
    const keys = isObj(w) ? Object.keys(w) : [];
    // G3 part 3b: stillIn, teams and positions together or not; a group (later) on its own.
    if (!keys.length || !keys.every((k) => one('pool.where', k)) || (keys.includes('group') && keys.length > 1)) add('pool.where', "Who can be picked: { stillIn: true }, a sport's { teams: [...] } and { positions: [...] }, the cast's { props: { key: [values] } }, or { group: id }");
    else {
      if (w.stillIn !== undefined && w.stillIn !== true) add('pool.where.stillIn', 'stillIn is true, or leave it out');
      if (w.teams !== undefined && !idList(w.teams)) add('pool.where.teams', 'The teams are a list of team ids, each once');
      if (w.positions !== undefined && !idList(w.positions)) add('pool.where.positions', "The positions are a list of the sport's position groups, each once");
      if (w.group !== undefined && !(typeof w.group === 'string' && w.group)) add('pool.where.group', 'The group is an id');
      if (w.props !== undefined && !propsWhereOk(w.props)) add('pool.where.props', "Picking from some of a property's values: { props: { department: ['Interior'] } }");
    }
  }

  // get and count
  const get = isObj(s.get) ? s.get : {};
  const count = countKind(s.count);
  if (!one('get.by', get.by)) add('get.by', 'How you get yours: draft, pick, card, none or squares');
  const league = !!(opts && opts.league);
  // The size limits: always for a new game; for a league's own, only a size that grows past them (opts.was: the spec it's
  // changing from), so one already bigger keeps its size and can come down. Without opts.was a league's own has none.
  const before = league && isObj(opts.was) ? sizesOf(fullSpec(opts.was)) : null;
  const over = (v, max, was) => v > max && (!league || (before !== null && v > was));
  // L1 part 4a: a sport's standard roster (ctx.sizes: its lineup's starters and its bench) is bigger than a show's.
  const sized = (max, k) => (isObj(ctx) && isObj(ctx.sizes) && isInt(ctx.sizes[k], 1) ? Math.max(max, ctx.sizes[k]) : max);
  const starters = sized(MAX_STARTERS, 'starters');
  const bench = sized(MAX_BENCH, 'bench');
  if (get.by === 'draft') {
    const most = isObj(s.score) && s.score.by === 'place' ? MAX_TEAM : Math.max(MAX_LINEUP_TEAM, starters + bench);
    const capped = !league || before !== null;
    if (!isInt(get.each, 1) || over(get.each, most, before && before.each)) add('get.each', capped ? `A draft is 1 to ${most} each` : 'A draft is 1 or more each');
    else if (count === 'start' && isInt(s.count.start, 1) && s.count.start <= get.each) {
      if (over(s.count.start, starters, before && before.start)) add('count.start', `A lineup starts 1 to ${starters}`);
      if (over(get.each - s.count.start, bench, before && before.bench)) add('get.each', `A lineup's bench is 0 to ${bench}`);
    } else if (count === 'best' && isInt(s.count.best, 1) && s.count.best <= get.each && over(s.count.best, starters, before && before.best)) {
      add('count.best', `Best ball counts 1 to ${starters}`);
    }
    if (!one('get.own', get.own)) add('get.own', 'A draft is exclusive or shared');
    if (!one('get.order', get.order)) add('get.order', 'A draft is snake, blind, a draw or an auction');
    // A draw (A10 part 3) goes with either ownership; an auction (part 3b) is for castaways nobody else can have; a draft people
    // pick in goes with its own.
    else if (get.order === 'auction' && one('get.own', get.own) && get.own !== 'exclusive') add('get.own', "An auction is for castaways nobody else can have: shared, what they cost comes from the data instead (a salary cap: a budget beside a blind draft)");
    else if (get.order !== 'draw' && get.order !== 'auction' && one('get.own', get.own) && ORDER_OF[get.own] !== get.order) add('get.order', `${get.own === 'exclusive' ? 'An exclusive' : 'A shared'} draft is ${ORDER_OF[get.own]}: ${get.own === 'exclusive' ? 'everyone takes turns for castaways nobody else can have' : 'everyone picks in private, revealed at once'}`);
    if (!count) add('count', 'A draft says what counts: { start: n }, { all: true } or { best: n }');
    if (get.groups !== undefined) groupSlotProblems(get.groups, s).forEach(([at, p]) => add(`get.groups${at}`, p));
    if (get.across !== undefined) acrossProblems(get.across).forEach(([at, p]) => add(`get.across${at}`, p));
    if (get.needs !== undefined) needsProblems(get.needs, s).forEach(([at, p]) => add(`get.needs${at}`, p));
    if (get.ir !== undefined) irProblems(get.ir, s).forEach(([at, p]) => add(`get.ir${at}`, p));
    if (get.budget !== undefined) budgetProblems(get.budget, s).forEach(([at, p]) => add(`get.budget${at}`, p));
    if (get.keep !== undefined) keepProblems(get.keep, s).forEach(([at, p]) => add(`get.keep${at}`, p));
  }
  if (get.by === 'pick') {
    // C5: several each episode, scored by what they do; a pool's pick is one.
    const byMoments = isObj(s.score) && s.score.by === 'moments';
    if (byMoments && !(isInt(get.each, 1) && get.each <= MAX_PICKS)) add('get.each', `Pick 1 to ${MAX_PICKS} each episode`);
    else if (!byMoments && get.each !== 1) add('get.each', "A pool's pick is one an episode: several each episode are scored by what they do (score.by moments)");
    if (!one('get.repeat', get.repeat)) add('get.repeat', "A pick's repeats: cycle (nobody again until you've picked everyone still in), never (nobody twice) or any (anyone still in, every episode)");
    // A11 part 2: only a pick that never repeats can run out of people to pick.
    if (get.fallback !== undefined) {
      if (get.repeat !== 'never') add('get.fallback', "Only a pick that never repeats runs out of people to pick: repeat 'never'");
      else if (!one('get.fallback', get.fallback)) add('get.fallback', "A night you've picked everyone still in: miss (a missed pick) or skip (nothing counts that night)");
    }
    if (count !== 'pick') add('count', 'A pick counts the pick: { pick: true }');
    if (get.second !== undefined) secondPickProblems(get.second, s).forEach(([at, p]) => add(`get.second${at}`, p));
  }
  if ((get.by === 'none' || get.by === 'card') && s.count !== null) add('count', 'Nothing is held, so nothing counts: count is null');
  if (s.count !== null) {
    const drafted = count === 'start' || count === 'all' || count === 'best';
    // Cast properties (chunk 5): a lineup's or best ball's slots (count.slots) beside its count.
    const keysBut = Object.keys(s.count).filter((k) => k !== 'slots' && k !== 'upTo');
    if (!count || keysBut.length !== 1) add('count', 'count is one of { start: n }, { all: true }, { pick: true }, { best: n }');
    else if (s.count.slots !== undefined && count !== 'start' && count !== 'best') add('count.slots', 'Slots go with a lineup ({ start: n }) or best ball ({ best: n })');
    else if (drafted && get.by !== 'draft') add('count', `{ ${count} } counts a draft's`);
    else if (count === 'pick' && get.by !== 'pick') add('count', '{ pick } counts a pick');
    else if ((count === 'start' || count === 'best') && !(isInt(s.count[count], 1) && (!isInt(get.each, 1) || s.count[count] <= get.each))) add(`count.${count}`, `It counts 1 to the ${get.each || 'number'} drafted`);
    else if ((count === 'all' || count === 'pick') && s.count[count] !== true) add(`count.${count}`, `${count} is true`);
    else if (s.count.slots !== undefined) slotsProblems(s.count.slots, s.count[count]).forEach(([at, p]) => add(`count.slots${at}`, p));
    if (s.count.upTo !== undefined && !(s.count.upTo === 'half' && count === 'start' && s.count.slots === undefined)) add('count.upTo', "No more start than half of who's left: half, for a lineup you set with no places in it");
  }

  // score and rank
  const score = isObj(s.score) ? s.score : {};
  if (!one('score.by', score.by)) add('score.by', 'How it scores: moments, place, survive, lines, answers or stats');
  else if (score.by === 'stages') add('score.by', "Scoring by stages is a game in stages': give it its stages");
  if (score.by === 'moments' && score.points !== null && !pointsMap(score.points)) add('score.points', 'Points are moment id to a number, or null for the rulebook\'s own');
  // A9 part 2: a lineup's captain, points that multiply by when, Outlast in reverse.
  // L3 part 2: and a lineup scored by a sport's stats (its moments are its stat lines' points).
  const lineup = score.by === 'moments' || score.by === 'stats';
  if (lineup && score.captain !== undefined) {
    const c = score.captain;
    if (!(isObj(c) && isNum(c.times) && c.times > 1 && c.times <= MAX_TIMES)) add('score.captain', `A captain's points multiply by more than 1, up to ${MAX_TIMES}: { times: 2 }`);
    // BACKLOG 471 (13): or anyone on a team with no lineup: a sport's that all counts (DraftKings' Showdown captain), and (1186) best ball's.
    else if (!captainHolds(s)) add('score.captain', 'A captain is one of a drafted team scored by points: a lineup ({ start: n }), your best few ({ best: n }), or a sport\'s team that all counts ({ all: true })');
    // 1186: nobody captain two episodes in a row; and the first episode there's a captain in, for one put in a game that's going.
    if (isObj(c) && c.rest !== undefined && c.rest !== true) add('score.captain.rest', 'Nobody twice in a row: rest is true, or leave it out');
    if (isObj(c) && c.from !== undefined && !isInt(c.from, 1)) add('score.captain.from', 'from is the first episode with a captain: 1 or more, or leave it out');
  }
  if (lineup && score.times !== undefined) timesProblems(score.times, s, league).forEach(([at, p]) => add(`score.times${at}`, p));
  // C5: only these moments count, and hits counted.
  if (score.by === 'moments' && (score.only !== undefined || score.hits !== undefined)) countProblems(score, s).forEach(([at, p]) => add(`score${at}`, p));
  if (score.by === 'place' && score.reverse !== undefined && score.reverse !== true) add('score.reverse', 'reverse is true, or leave it out');
  if (score.by === 'stats') statScoreProblems(score).forEach(([at, p]) => add(`score.${at}`, p));
  // C3: a multiplier on how a holding joined, a draft's.
  if ((score.by === 'moments' || score.by === 'place') && score.multiply !== undefined) multiplyProblems(score.multiply, s).forEach(([at, p]) => add(`score.multiply${at}`, p));
  // A14 part 3: a bounty, a draft's.
  if ((score.by === 'moments' || score.by === 'place') && score.bounty !== undefined) bountyProblems(score.bounty, s).forEach(([at, p]) => add(`score.bounty${at}`, p));
  // A14 part 4: secret roles, a draft's.
  if ((score.by === 'moments' || score.by === 'place') && score.roles !== undefined) rolesProblems(score.roles, s).forEach(([at, p]) => add(`score.roles${at}`, p));
  // A14 part 5: the top scorer's twist, a game scored by moments'.
  if (score.by === 'moments' && score.twist !== undefined) twistProblems(score.twist, s).forEach(([at, p]) => add(`score.twist${at}`, p));
  if (score.by === 'survive') {
    if (!one('score.means', score.means)) add('score.means', 'A pick survives by staying in (staysIn) or by scoring (scores)');
    if (!(isNum(score.points) && score.points >= 0)) add('score.points', 'A right pick is worth 0 or more');
    poolProblems(score, s, league).forEach(([at, p]) => add(`score${at}`, p));
  }
  // A9: points per bingo line (1 when it's left out).
  if (score.by === 'lines' && score.points !== undefined && !(isInt(score.points, 1) && score.points <= MAX_QUESTION_POINTS)) add('score.points', `A line is worth 1 to ${MAX_QUESTION_POINTS} points`);
  if (score.by === 'answers' && score.parlays !== undefined) parlayProblems(score.parlays, s).forEach(([at, p]) => add(`score.parlays${at}`, p));
  // C6: a bank, its stakes drawn from it.
  if (score.by === 'answers' && score.bank !== undefined) bankProblems(score.bank, s).forEach(([at, p]) => add(`score.bank${at}`, p));
  // A11 part 2b: lives on a game of questions' answers.
  if (score.by === 'answers' && (score.lives !== undefined || score.livesOn !== undefined)) answerLivesProblems(score, s).forEach(([at, p]) => add(`score${at}`, p));
  if ((score.by === 'moments' || score.by === 'stats') && !['draft', 'pick'].includes(get.by)) add('score.by', `Scoring ${score.by} needs someone of yours: a draft or a pick`);
  // L4 part 2: squares.
  if (get.by === 'squares' || score.by === 'squares') squaresProblems(s, count).forEach(([at, p]) => add(at, p));
  if (score.by === 'place' && !(get.by === 'draft' && count === 'all')) add('score.by', 'Scoring by place counts everyone drafted: a draft, { all: true }');
  if (score.by === 'survive' && get.by !== 'pick') add('score.by', 'Surviving scores a pick');
  if (score.by === 'answers' && get.by !== 'none') add('score.by', 'A game scored by its answers has nothing to hold: get none');
  if (score.by === 'lines' && get.by !== 'card') add('score.by', 'Lines are a bingo card\'s: get card');
  if (score.by === 'answers' && !(Array.isArray(s.ask) && s.ask.length)) add('ask', 'A game scored by answers asks at least one question');
  const rank = isObj(s.rank) ? s.rank : {};
  if (!one('rank.by', rank.by)) add('rank.by', 'How it ranks: total, streak, standing, worth, coop, matchups, weeks, categories or roto');
  if (rank.by === 'streak' && score.by !== 'survive') add('rank.by', 'A streak is a Survival Pool\'s');
  // A11 part 1: last one standing is also a draft's that knocks players out (rank.cut); part 2b, a game of questions' that does
  // (its cuts, or its lives).
  const cutsSaid = Array.isArray(rank.cut) && rank.cut.length > 0;
  // C6: a bank at zero that's out knocks players out too.
  const bankOut = bankOf(s);
  const askKnocks = questionsGame(s) && (score.lives !== undefined || cutsSaid || !!(bankOut && bankOut.out));
  if (rank.by === 'standing' && !(score.by === 'survive' && score.lives !== undefined) && !(get.by === 'draft' && cutsSaid) && !askKnocks) {
    add('rank.by', "Last one standing is a pool with lives (a wrong pick costs one, and at none you're out), or a draft or a game of questions that knocks players out");
  }
  if (questionsGame(s) && score.lives !== undefined && rank.by !== 'standing' && rank.by !== 'coop') {
    add('rank.by', "A game that knocks players out ranks last one standing: whoever's still in, then whoever went out last (or it's co-op: the lives are everyone's)");
  }
  // A11 part 3: co-op, the couch against the show.
  if (rank.by === 'coop' || (score.by === 'answers' && score.saves !== undefined)) coopProblems(score, rank, s).forEach(([at, p]) => add(at, p));
  if (rank.race !== undefined || rank.cut !== undefined) knockoutProblems(rank, s, league).forEach(([at, p]) => add(`rank${at}`, p));
  if (rank.oneLeft !== undefined || rank.allOut !== undefined) endProblems(rank, s).forEach(([at, p]) => add(`rank${at}`, p));
  // A11 part 4: head to head, with playoffs (L4 part 1b: by categories too).
  if (rank.by === 'matchups' || rank.by === 'categories' || MATCHUP_KEYS.some((k) => rank[k] !== undefined)) matchupProblems(rank, s, league).forEach(([at, p]) => add(at, p));
  // L4 part 1b: a game ranked by a sport's categories.
  if (score.categories !== undefined || rank.by === 'categories' || rank.by === 'roto') categoryProblems(s, count).forEach(([at, p]) => add(at, p));
  // C5: weeks won.
  if (rank.by === 'weeks' || rank.ties !== undefined) weekProblems(rank, s).forEach(([at, p]) => add(at, p));
  if (rank.level !== undefined) {
    if (own(VOCAB['rank.level'], rank.level) === undefined) add('rank.level', "Level at the end: what your picks made ('made'), or whose picks for the end lasted longest ('lasted')");
    else if (rank.level === 'made' && !(isPool(s) && rank.by === 'standing')) add('rank.level', "What your picks made settles it in a pool with lives: rank.by 'standing'");
    else if (rank.level === 'lasted' && !(rank.by === 'total' && questionsGame(s))) add('rank.level', 'Whose picks lasted longest settles a game of questions, the most points winning');
  }
  // A11 part 5: teams of players.
  if (rank.teams !== undefined) teamProblems(rank, s).forEach(([at, p]) => add(at, p));
  // A11 part 5b: a handicap.
  if (rank.handicap !== undefined) handicapProblems(rank, s).forEach(([at, p]) => add(at, p));
  // A10 part 3c: worth is a stock market's: cash plus the team at today's prices.
  if (rank.by === 'worth' && !marketOf(s)) add('rank.by', "Ranking by worth is a stock market's (cash plus your team at today's prices): a budget that trades");
  if (!one('closes', s.closes)) add('closes', "Moves close at the start, daily, weekly or at each game's start");
  else if (s.closes === 'game') closesProblems(s, count).forEach(([at, p]) => add(at, p));

  // ask
  if (!Array.isArray(s.ask)) add('ask', 'ask is a list of questions');
  else {
    if (s.ask.length > MAX_QUESTIONS) add('ask', `A game asks at most ${MAX_QUESTIONS} questions`);
    // C7: each line of its card one.
    else if (linesAsked(s) > MAX_QUESTIONS) add('card.each', `A game asks at most ${MAX_QUESTIONS} questions an episode, each line of its card one`);
    const ids = new Set();
    s.ask.forEach((q, i) => questionProblems(q, `ask[${i}]`, s, ids, league).forEach(([at, p]) => add(at, p)));
    // C7: a line's id ("sheet.2") is no other question's.
    const each = cardEach(s.card);
    if (each) {
      s.ask.forEach((q, i) => {
        if (!isCardQuestion(q)) return;
        for (let k = 1; k <= each; k++) if (ids.has(lineId(q.id, k))) add(`ask[${i}].id`, `"${lineId(q.id, k)}" is a line of the card "${q.id}": name the other question something else`);
      });
    }
  }
  // C7: a new card each week.
  cardProblems(s).forEach(([at, p]) => add(at, p));

  // extras
  const e = s.extras;
  if (!isObj(e)) add('extras', 'extras is an object');
  else {
    if (e.waivers !== null) {
      if (!waiversFit(s)) add('extras.waivers', 'Waivers need a draft whose castaways can come free');
      else waiverProblems(e.waivers, s).forEach(([at, p]) => add(`extras.waivers${at}`, p));
    } else if (waiversFit(s)) {
      // null is "no waivers can happen here"; a draft with free agents says what it does, even if that's nothing.
      add('extras.waivers', "A draft whose castaways can come free has waivers: replace 'never' and manual windows with no add/drops (swaps) for none");
    }
    if (e.bets !== null) {
      if (!(isObj(e.bets) && isInt(e.bets.points, 1) && e.bets.points <= MAX_BET_POINTS)) add('extras.bets', `Side bets are { points: 1 to ${MAX_BET_POINTS} }, or null`);
      else if (!betsFit(s)) add('extras.bets', "Side bets go beside a draft: nothing else scores them");
    }
    if (typeof e.calls !== 'boolean') add('extras.calls', 'calls is true or false');
    else if (e.calls && get.by !== 'pick') add('extras.calls', 'The weekly call goes beside a pick');
    if (e.draft !== null) {
      if (get.by !== 'draft') add('extras.draft', 'Only a draft has a draft room');
      else if (!(isObj(e.draft) && (e.draft.at === null || isInstant(e.draft.at)) && DRAFT_TIMERS.includes(e.draft.timer) && (e.draft.away === 'wait' || e.draft.away === 'queue'))) {
        add('extras.draft', 'The draft room is { at: an ISO time with its zone, or null; timer: 0, 60 or 120; away: wait | queue; opens?: any | start }');
      } else if (e.draft.opens !== undefined && own(VOCAB['extras.draft.opens'], e.draft.opens) === undefined) {
        add('extras.draft.opens', "When the draft opens: any (any time before the game starts) or start (once its start is known and the episode before it has results)");
      }
    } else if (get.by === 'draft') add('extras.draft', 'A draft has a draft room');
    if (e.join !== null && !JOINS.includes(e.join)) add('extras.join', 'Who can join: open, ask, locked or null');
    else if (e.join === 'open' && get.by === 'draft' && get.own === 'exclusive') add('extras.join', "An exclusive draft can't be open: its castaways are one team's each, so newcomers ask");
    if (typeof e.hideStarters !== 'boolean') add('extras.hideStarters', 'hideStarters is true or false');
    else if (e.hideStarters && count !== 'start') add('extras.hideStarters', 'Only a lineup has starters to hide');
    if (typeof e.lockedDown !== 'boolean') add('extras.lockedDown', 'lockedDown is true or false');
    if (e.lateLock !== null) {
      if (!(isObj(e.lateLock) && LATE_HOURS.includes(e.lateLock.hours))) add('extras.lateLock', `A late lock is { hours: ${LATE_HOURS.join(', ')} }, or null`);
      else if (!(score.by === 'answers' && !callsAsk(s.ask))) add('extras.lateLock', "A late lock is a game of questions' (a draft's moves lock as each episode starts; Weekly Calls' calls are Call it's)");
    }
    if (e.forgot !== undefined && !FORGOT.includes(e.forgot)) add('extras.forgot', "What's put in for somebody who forgets: guess, or left out for nothing");
    // A10 part 4b: a team two people share. A call and a bingo card are each person's own (Call it's calls, made once for every
    // game that counts them; a card dealt to a person), so a seat in those games has nothing to share.
    if (e.seats !== undefined) {
      if (!(isObj(e.seats) && isInt(e.seats.people, 2) && e.seats.people <= MAX_SEAT_PEOPLE)) add('extras.seats', `A shared team is { people: 2 to ${MAX_SEAT_PEOPLE} }, or left out for one a team`);
      else if (score.by === 'lines' || callsAsk(s.ask) || e.calls === true) add('extras.seats', `${score.by === 'lines' ? 'A bingo card' : 'A call'} is each person's own, so two people can't share one: each plays their own`);
    }
  }

  // A12 part 2b: 'next-stage' starts the game's next stage, so it's a stage's with a stage after it (stagedProblems: opts.nextStage).
  // A stage's own league plays it as void (stageLeagueGame): where the stage ends is the game in stages' plan.
  if (!(opts && opts.nextStage)) nextStageAts(s).forEach((at) => add(at, "'next-stage' starts the game's next stage: it's for a stage with another after it in a game in stages (else void, or carry-on)"));
  unknownKeys(s).forEach((at) => add(at, `"${at.split('.').pop()}" isn't part of a game spec`));
  if (ctx) settleProblems(s, ctx, opts || {}).forEach(([at, p]) => add(at, p));
  return out;
}

/**
 * One question's problems, as [[at, problem]]: its shape, and what it says that the game it's in can't be (`s`, whole).
 * `ids` collects the ids seen, so two questions can't share one. `league`: it's a league's own (specProblems' opts.league),
 * which keeps what it already plays: finale predictions on a game with an end of its own (classic always let them be on;
 * they never settle there) and points past a new question's most. The data-can-settle rule is settleProblems'.
 */
function questionProblems(q, at, s, ids, league) {
  const out = [];
  const add = (where, p) => out.push([where ? `${at}.${where}` : at, p]);
  const one = (key, v) => own(VOCAB[key], v) !== undefined;
  if (!isObj(q)) return [[at, 'A question is an object']];
  if (typeof q.id !== 'string' || !q.id) add('id', 'A question has an id');
  else if (!QUESTION_ID.test(q.id)) add('id', "A question's id is letters, digits, '.', '_' or '-', up to 40");
  else if (ids.has(q.id)) add('id', `Two questions are "${q.id}"`);
  else ids.add(q.id);
  if (typeof q.ask !== 'string' || !q.ask.trim()) add('ask', 'A question asks something');
  else if (q.ask.length > 200) add('ask', 'A question is 200 characters at most');
  if (!one('ask.answer', q.answer)) add('answer', 'The answer is a person, group, side, yesNo, number, overUnder, choice, calls, order, confidence, chips, split, pairs, trivia, see, bracket or ticket');
  if (!(isNum(q.points) && q.points >= 0 && (league || q.points <= MAX_QUESTION_POINTS))) add('points', `A right answer is worth 0 to ${MAX_QUESTION_POINTS}`);
  if (!one('ask.asked', q.asked)) add('asked', 'A question is asked once, each episode, every few episodes, or once a phase');
  // A7's windows: every N episodes (asked every), over the next N (asked each).
  if (q.asked === 'every') {
    if (!(isInt(q.every, 2) && q.every <= MAX_WINDOW)) add('every', `Every 2 to ${MAX_WINDOW} episodes`);
  } else if (q.every !== undefined) add('every', 'Only a question asked every few episodes says how many');
  if (q.over !== undefined) {
    if (q.asked !== 'each') add('over', 'Only a question asked each episode looks over the next few');
    else if (!(isInt(q.over, 2) && q.over <= MAX_WINDOW)) add('over', `Over 2 to ${MAX_WINDOW} episodes`);
  }
  if (!one('ask.closes', q.closes)) add('closes', 'Its answers close at the start, or the finale');
  else if (q.closes === 'finale' && q.asked !== 'once') add('closes', 'Only a question asked once waits for the finale: one asked each episode closes as it starts');
  const st = isObj(q.settle) ? q.settle : {};
  let settled = false;
  if (!one('ask.settle', st.by)) add('settle', 'Data settles every question: results, moment, role, phase, points, calls, trivia, see, fact, players (your own answers), legs (a ticket\'s), final, stat or couch (the couch\'s word)');
  else if (NO_TAKE.includes(st.by)) {
    if (st.take !== undefined) add('settle.take', st.by === 'calls' ? 'The calls settle themselves: no take' : st.by === 'legs' ? 'Its legs settle it: no take' : st.by === 'see' ? 'Their own answers settle them: no take' : 'The trivia key settles it: no take');
    else settled = true;
  } else if (!TAKES[st.by].includes(st.take)) add('settle.take', `${st.by} takes ${TAKES[st.by].join(', ')}`);
  else settled = true;
  const how = `${st.by}:${NO_TAKE.includes(st.by) ? '' : st.take}`;
  // A question about each person is graded for each of them: their own answer kind and settle (below).
  const each = q.each !== undefined;
  if (settled && !each && one('ask.answer', q.answer) && SETTLES_FOR[q.answer] && !SETTLES_FOR[q.answer].includes(how)) {
    add('settle', `A ${q.answer} answer isn't graded by ${st.by}${NO_TAKE.includes(st.by) ? '' : ` ${st.take}`}`);
  }
  if (q.answer !== 'calls' && st.by === 'calls') add('answer', "Only the show's calls are settled as calls");
  if (q.answer !== 'trivia' && st.by === 'trivia') add('answer', "Only trivia is settled by the episode's trivia key");
  if (q.answer !== 'see' && st.by === 'see') add('answer', "Only the episode's questions are settled by their own answers");
  // C7: a question on the card is settled by its line's moment each episode.
  if (q.card !== undefined) cardQuestionProblems(q, s).forEach(([where, p]) => add(where, p));
  else if (st.by === 'moment' && (typeof st.moment !== 'string' || !st.moment)) add('settle.moment', 'Which moment settles it');
  if (st.moment !== undefined && st.by !== 'moment') add('settle.moment', 'Only a moment settles by a moment');
  if (st.by === 'role' && (typeof st.role !== 'string' || !st.role)) add('settle.role', 'Which role settles it');
  if (st.role !== undefined && st.by !== 'role') add('settle.role', 'Only a role settles by a role');
  if (st.by === 'phase' && (typeof st.phase !== 'string' || !st.phase)) add('settle.phase', 'Which phase settles it');
  if (st.phase !== undefined && st.by !== 'phase') add('settle.phase', 'Only a phase settles by a phase');
  // A13 part 2: an episode fact research answers (who says its title quote), about one episode: asked each episode, closing as it
  // starts (its answer is in the episode, so nobody answers what they've seen).
  if (st.by === 'fact') {
    if (!EpisodeFacts.FACT_IDS.includes(st.fact)) add('settle.fact', `Which episode fact settles it: ${EpisodeFacts.FACT_IDS.join(', ')}`);
    if (q.asked !== 'each' || q.over !== undefined) add('asked', "An episode fact is that episode's: ask it each episode");
  }
  if (st.fact !== undefined && st.by !== 'fact') add('settle.fact', 'Only an episode fact settles by a fact');
  // A14 part 7: a number from a vetted outside source (an episode's TVmaze rating), about one episode: asked each episode, closing as
  // it starts, read once a few days after it airs.
  if (st.by === 'outside') {
    if (st.source !== undefined && !one('ask.settle.source', st.source)) add('settle.source', 'Where the rating comes from: tvmaze');
    if (st.after !== undefined && !(isInt(st.after, 1) && st.after <= MAX_OUTSIDE_DAYS)) add('settle.after', `The rating is read 1 to ${MAX_OUTSIDE_DAYS} days after the episode airs`);
    if (q.asked !== 'each' || q.over !== undefined) add('asked', "An episode's rating is that episode's: ask it each episode");
  }
  for (const k of ['source', 'after']) if (st[k] !== undefined && st.by !== 'outside') add(`settle.${k}`, 'Only a rating from an outside source says where it comes from and when');
  // A14 part 1: the players' own answers, one each, in a game of questions with one lock for everyone (each answer is hidden until
  // it; a late lock would show some of you the answers while others can still give theirs).
  if (st.by === 'players') {
    if (NAMES.includes(q.answer) && q.pick !== undefined && q.pick !== 1) add('pick', 'The answer most of you give is one: name one');
    // C2 part 4c: or a draft's own questions.
    if (!(isObj(s.score) && (s.score.by === 'answers' || s.score.by === 'place' || s.score.by === 'moments'))) add('settle', "Your own answers settle a question in a game of questions, or a draft's own");
    if (isObj(s.extras) && s.extras.lateLock !== undefined && s.extras.lateLock !== null && s.extras.lateLock !== false) add('settle', 'Your own answers lock at one time for everyone: no late lock with it');
    if (st.tie !== undefined && !one('ask.settle.tie', st.tie)) add('settle.tie', "On a tie, nobody's right or each of them is: none or all");
    if (st.of !== undefined) {
      const of = Array.isArray(s.ask) ? s.ask.find((x) => isObj(x) && x.id === st.of) : undefined;
      // Compared with their defaults in (a person picks from the cast unless it says otherwise; a question is asked once).
      const [a, b] = of ? [fullQuestion(of), fullQuestion(q)] : [];
      const same = (k) => JSON.stringify(a[k] === undefined ? null : a[k]) === JSON.stringify(b[k] === undefined ? null : b[k]);
      if (typeof st.of !== 'string' || !st.of || st.of === q.id) add('settle.of', "Which of the game's other questions: its id");
      else if (!of) add('settle.of', `The game has no question "${st.of}"`);
      else if (isPlayers(of) || isCalls(of) || isTrivia(of) || isSee(of) || of.each !== undefined || isCardQuestion(of)) add('settle.of', "It's what most of you answer to a question of the game's own, one answer each");
      else if (of.answer !== q.answer || !['options', 'line', 'from'].every(same)) add('settle.of', "It's answered the same way as the question it's about: the same kind of answer, options, line and from");
      else if (!['asked', 'every', 'over'].every(same)) add('settle.of', 'It is asked when the question it\'s about is: the same asked, every and over');
      else if (NAMES.includes(of.answer) && (of.pick === undefined ? 1 : of.pick) !== 1) add('settle.of', 'The question it\'s about names one');
    }
  }
  // A14 part 2: a question played against the bot's own call: one call it can make, settled by data, a game of questions' own.
  if (q.beat !== undefined) {
    const b = q.beat;
    if (!(isObj(b) && one('ask.beat.by', b.by))) add('beat', "It's played against the bot's own call: { by: 'bot' }");
    else if (b.none !== undefined && !one('ask.beat.none', b.none)) add('beat.none', "A window the bot made no call for plays as usual, or doesn't count either way: plays or void");
    if (!BEATS.includes(q.answer) || each) add('beat', 'The bot makes one call: a person or group, a yes or no, a number, an over/under or a choice');
    else if (st.by === 'players' || NO_TAKE.includes(st.by)) add('beat', "The bot's call is graded by what happened: not by your own answers, the calls, trivia or the couch's word");
    // C2 part 4c: or a draft's own.
    if (!(isObj(s.score) && (s.score.by === 'answers' || s.score.by === 'place' || s.score.by === 'moments'))) add('beat', "The bot plays a game of questions' own questions, or a draft's own");
    if (q.wager !== undefined) add('beat', "A wager is on your own call: not with the bot's");
    if (q.from === 'team') add('beat', 'The bot has no team: it names from the cast, so ask from the cast');
    if (st.by === 'outside') add('beat', "The bot doesn't call an episode's rating yet: play it without the bot");
  }
  // L1 part 4b: a sport's stat or bout says whose with `of` too (below).
  if (st.of !== undefined && st.by !== 'players' && st.by !== 'legs' && st.by !== 'stat' && st.by !== 'final') add('settle.of', "Only your own answers settle by another question's, or a sport's stat or bout says whose");
  // C6 part 2: a ticket, and only a ticket, is settled by its legs, and has legs and pays.
  if (q.answer === 'ticket' || st.by === 'legs') ticketProblems(q, s).forEach(([where, p]) => add(where, p));
  else for (const k of ['legs', 'pays']) if (q[k] !== undefined) add(k, "Only a ticket has legs and pays");
  if (st.tie !== undefined && st.by !== 'players') add('settle.tie', 'Only your own answers settle on a tie');
  // Where a phase starts is one episode for the whole game.
  if (how === 'phase:starts' && q.asked !== 'once') add('asked', 'Which episode a phase starts in is the game\'s: ask it once');
  // The user, 2026-12-25 ("Pick a few" adds up): several people named, what each did at the question's own table of stats added up.
  const sum = how === 'stat:sum';
  if (sum) {
    if (!isObj(st.points) || !Object.keys(st.points).length || !Object.values(st.points).every(isNum) || !Object.values(st.points).some((p) => p !== 0)) add('settle.points', "What they do adds up by a table: each stat's points");
    if (st.byPosition !== undefined && !(isObj(st.byPosition) && Object.values(st.byPosition).every((t) => isObj(t) && Object.values(t).every(isNum)))) add('settle.byPosition', "A stat's points by position: { stat: { position: points } }");
    for (const k of ['stat', 'of']) if (st[k] !== undefined) add(`settle.${k}`, 'What they do adds up by its table alone');
    if (each) add('each', 'What the people you name do adds up over the game: it is asked of the whole game');
    for (const k of ['share', 'rollover', 'shrink', 'wager', 'odds', 'split', 'beat', 'within']) if (q[k] !== undefined) add(k, "What the people you name do adds up: nobody's right or wrong, so nothing rides on it");
  } else for (const k of ['points', 'byPosition']) if (st[k] !== undefined) add(`settle.${k}`, 'Only people whose stats add up settle by a table');
  if (st.by === 'stat' && !sum && (typeof st.stat !== 'string' || !st.stat)) add('settle.stat', 'Which stat settles it');
  if (st.stat !== undefined && st.by !== 'stat') add('settle.stat', 'Only a stat settles by a stat');
  // L1 part 4b: a sport's game settles a question about it, a game an episode: that game's (asked each episode), or asked once,
  // the game's span's (a stat added up over its games: a series' home runs; a final, a game of just one: settleProblems). `of`
  // says whose: a stat's player or team, a card's bout.
  if ((st.by === 'final' || st.by === 'stat') && windowed(q)) add('asked', `A game's ${st.by === 'final' ? 'final is' : 'stats are'} that game's or the whole game's: ask it each episode, or once`);
  if (st.of !== undefined && (st.by === 'stat' || st.by === 'final')) {
    if (!(st.by === 'stat' || st.take === 'winner' || st.take === 'bracket' || st.take === 'wins')) add('settle.of', "Only a stat, who wins a card's bout, a draw's bracket or a team's wins says whose");
    // Between players it names, by their provider's ids (never names, which nothing would settle by): who has the most among them.
    else if (Array.isArray(st.of)) {
      const ids = st.of.filter((x) => typeof x === 'string' && /^[a-z]+:[\w.-]{1,40}$/.test(x));
      if (st.by !== 'stat' || st.take !== 'most' || q.answer !== 'person' || ids.length < 2 || ids.length !== st.of.length || ids.length > MAX_OPTIONS || new Set(ids).size !== ids.length) add('settle.of', "Between whom: who has the most of a stat among two or more players, by their provider's ids");
    } else if (typeof st.of !== 'string' || !st.of) add('settle.of', "Whose: a player's or a team's id (a card's bout: 'main' or its id)");
  }
  // C4 (docs/PLAN-sports-couch.md, the season call): how many of the game's games a team wins, the span's, asked once.
  if (st.by === 'final' && st.take === 'wins') {
    if (typeof st.of !== 'string' || !st.of) add('settle.of', "Whose wins: a team's id");
    if (q.asked !== 'once') add('asked', "A team's wins are the whole game's: ask it once");
  }
  // G3 part 3: or a field's top few in a sport's game (a podium: { by: 'final', take: 'top', place: 3 }).
  const placedBy = (st.by === 'results' && (st.take === 'placed' || st.take === 'top')) || (st.by === 'final' && st.take === 'top');
  if (placedBy && !isInt(st.place, 1)) add('settle.place', 'Which place: 1 or more');
  // A field's top few: name no more than there are places in it (naming 10 for a podium would nearly always get all 3).
  else if (st.by === 'final' && st.take === 'top' && isInt(q.pick, 1) && q.pick > st.place) add('pick', `Name ${st.place} at most: the top ${st.place}`);
  if (st.place !== undefined && !placedBy) add('settle.place', 'Only a place or a top settles by a place');
  // What the season's results say only at its end: asked once, in a game that runs to it.
  if (SEASON_TAKES.includes(how)) {
    const what = st.take === 'winner' ? 'Who wins' : st.take === 'split' ? "The jury's vote split" : 'Where they finish';
    if (q.asked !== 'once') add('asked', `${what} is the season's: ask it once`);
    if (!league && isObj(s.span) && s.span.to !== null) add('settle', "It's known at the season's end, so the game runs to it: no end of its own");
  }
  // B0: the votes against the next one voted out, and a moment about the next one voted out, are an episode's; a moment's count
  // or whether it happened can be about one person (`who`) or the next one voted out (`about`), never both, never each person.
  if (how === 'results:votes' && (q.asked !== 'each' || windowed(q))) add('asked', "The votes against the next one voted out are an episode's: ask it each episode");
  if (st.who !== undefined || st.about !== undefined) {
    if (how !== 'results:votes' && !(st.by === 'moment' && ['count', 'happened'].includes(st.take))) add('settle', 'Only the votes against, how many times a moment happens, or whether it does, is about one person or the next one voted out');
    if (st.who !== undefined && (typeof st.who !== 'string' || !st.who)) add('settle.who', "About whom: a castaway's id");
    if (st.about !== undefined && st.about !== 'votedOut') add('settle.about', "About the next one voted out: 'votedOut'");
    if (st.who !== undefined && st.about !== undefined) add('settle.about', 'About one person or the next one voted out, not both');
    if (each) add('each', 'A question about each person is about each of them: not one, nor the next one voted out');
    if (st.about === 'votedOut' && (q.asked !== 'each' || windowed(q))) add('asked', "The next one voted out is an episode's: ask it each episode");
  }
  // docs/PLAN-at-risk.md: only some ways out, for who goes home or who stays.
  if (st.ways !== undefined) {
    if (how !== 'results:out' && how !== 'results:stays') add('settle.ways', 'Only who goes home, or who stays, counts some ways out');
    else if (!waysList(st.ways)) add('settle.ways', WAYS_SHAPE);
  }
  // B0: a question in your own words (own) settled by the couch's word: one answer for it, never asked of each one, against the bot
  // or as a leg of your own answers; a unit says what an over/under or a number counts in.
  if (q.own !== undefined && typeof q.own !== 'boolean') add('own', 'own is true or false');
  if (q.unit !== undefined && (!OWN_UNITS.includes(q.unit) || !['overUnder', 'number'].includes(q.answer))) add('unit', `An over/under or a number counts in ${OWN_UNITS.join(', ')}`);
  if (st.by === 'couch') {
    if (each) add('each', "The couch's word is one answer: not one for each person");
    if (NAMES.includes(q.answer) && q.pick !== undefined && q.pick !== 1) add('pick', "The couch says one: name one");
  }
  // Who stays is one episode's (over a game, everyone but the winner leaves by its end).
  if (how === 'results:stays' && (q.asked !== 'each' || windowed(q))) add('asked', 'Who stays is an episode\'s: ask it each episode');
  // One question about each person still in, an answer for each, settled for each by their own moment or exit.
  if (each && q.each === 'game') eachGameProblems(q, settled, how).forEach(([where, p]) => add(where, p));
  else if (each) {
    const takes = own(EACH_SETTLES_FOR, q.answer);
    if (!one('ask.each', q.each)) add('each', "A question about each one is about each person ('person') or each game of the episode ('game')");
    else if (!takes) add('answer', 'Each person gets a yes or no, a number, an over/under or a choice');
    else if (settled && !takes.includes(how)) add('settle', `Each person's ${q.answer} is settled by ${takes.map((x) => x.replace(':', ' ')).join(', ')}`);
    if (q.closes !== 'start') add('closes', 'A question about each person closes as it starts');
  }
  if (q.confidence !== undefined && q.each !== 'game') add('confidence', "Only a question about each game ranks its picks by confidence");
  // C1 (docs/PLAN-sports-couch.md, rivalries): answers shown to the game as they're given, not only at the lock. First a rivalry's
  // public sides; since 2026-12-19 every sports pick game's (the user: "Don't hide picks until kickoff"), so any answer from a short
  // list: a side, people, a group, yes or no, over or under, a choice. Never a closest number (shown early, the last to answer edges
  // past someone), a bracket (copied whole before its lock) or an answer of many parts (an order, chips, a ticket).
  if (q.shown !== undefined) {
    if (q.shown !== 'picked') add('shown', "Shown as they're picked (shown: 'picked'), or leave it out");
    else if (!SHOWN_ANSWERS.includes(q.answer)) add('shown', `Only an answer from a short list is shown before the lock (${SHOWN_ANSWERS.join(', ')})`);
  }
  // Only what the finale decides waits for it: anything else could be settled before then (an idol played this season, who
  // finished fifth), and answered once it's known.
  if (q.closes === 'finale' && q.asked === 'once') {
    if (!(how === 'results:winner' || how === 'results:top')) add('closes', 'Only who wins, or who makes the final few, waits for the finale');
    else if (!league && isObj(s.span) && s.span.to !== null) add('closes', 'Waiting for the finale needs a game that runs to it');
  }
  // The answer's own parts.
  if (NAMES.includes(q.answer)) {
    if (!(isInt(q.pick, 1) && q.pick <= MAX_PICK)) add('pick', `Name 1 to ${MAX_PICK}`);
  } else if (RANKS.includes(q.answer)) {
    if (!(isInt(q.pick, 2) && q.pick <= MAX_ORDER)) add('pick', `Rank 2 to ${MAX_ORDER}`);
  } else if (q.pick !== undefined) add('pick', 'Only a person or group answer, an order or a confidence ranking names a number of them');
  // A8's: an order's places off, chips to spread, pairs, a wager.
  // C4 (docs/PLAN-sports-couch.md): a number too, right within `within` of it (0: exactly), each answer on its own, not the closest.
  if (q.within !== undefined) {
    if (q.answer !== 'order' && q.answer !== 'number') add('within', 'Only an order or a number scores within a few of it');
    else if (!(isInt(q.within, 0) && q.within <= MAX_WITHIN)) add('within', q.answer === 'number' ? `Within 0 to ${MAX_WITHIN} of it` : `Within 0 to ${MAX_WITHIN} places`);
  }
  if (q.answer === 'chips') {
    if (!(isInt(q.chips, 2) && q.chips <= MAX_CHIPS)) add('chips', `Spread 2 to ${MAX_CHIPS} chips`);
  } else if (q.chips !== undefined) add('chips', 'Only a chips answer spreads chips');
  if (q.answer === 'pairs') {
    if (q.pairs !== 'all' && !(isInt(q.pairs, 1) && q.pairs <= MAX_PAIRS)) add('pairs', `Everybody in pairs ("all"), or 1 to ${MAX_PAIRS} pairs`);
    if (q.asked !== 'once') add('asked', 'Who outlasts whom is over the game: ask it once');
  } else if (q.pairs !== undefined) add('pairs', 'Only a pairs answer has pairs');
  if (q.wager !== undefined) {
    if ((!WAGERS.includes(q.answer) && q.answer !== 'ticket') || each || (NAMES.includes(q.answer) && q.pick !== 1)) add('wager', 'A wager goes on one answer: a yes or no, a choice, an over/under, or one person or group (or a ticket of them)');
    else if (!(q.wager === WAGER_TOTAL || (isInt(q.wager, 1) && q.wager <= MAX_QUESTION_POINTS))) add('wager', `Stake up to 1 to ${MAX_QUESTION_POINTS} points, or 'total': any of your points`);
    // C6: a stake is the answer's own line, beside its points' share, rollover or shrink (the scoring sequence's order: the stake, then
    // the multipliers, then the share; nothing shares, carries or shrinks a stake).
  }
  // A split bet: a stake on a person or group shared between picks, each paying less than the single bet.
  if (q.split !== undefined) {
    if (q.wager === undefined || !NAMES.includes(q.answer) || q.odds === 'pool') add('split', 'A split bet is a stake on one person or group at a fixed payout, shared between picks');
    else if (!isObj(q.split) || !(isInt(q.split.most, 2) && q.split.most <= MAX_SPLIT)) add('split', `A split is { most: 2 to ${MAX_SPLIT} picks, odds }`);
    else if (!splitBet(q) && q.odds === 'likely') add('split.odds', 'Paying by how likely it is, each pick pays what the name pays: leave its odds out');
    else if (!splitBet(q)) add('split.odds', `A split's picks each pay less than the bet on one: more than 1, under ${oddsTimes(q)}, in halves`);
  }
  // C6: what a right stake pays.
  if (q.odds !== undefined) {
    if (q.wager === undefined) add('odds', 'Only a stake has odds: give it a wager');
    // Round e3b: or a fixed payout, what a right stake returns, times (even money is 2).
    else if (typeof q.odds === 'number' ? !(isNum(q.odds) && q.odds > 1 && q.odds <= MAX_TIMES && Number.isInteger(q.odds * 2)) : !one('ask.odds', q.odds)) add('odds', `A right stake pays even money, a share of the pool, or a fixed number of times its stake back, or by how likely it is: even, pool, likely, or more than 1 up to ${MAX_TIMES} in halves (3 is the stake back and twice it won)`);
  }
  if (q.usual !== undefined) {
    if (q.odds !== 'likely' || q.answer === 'ticket') add('usual', 'Only a bet paying by how likely it is goes by what usually happens');
    else if (!isNum(q.usual) || q.usual < 0 || q.usual > (q.answer === 'yesNo' ? 1 : MAX_PICK)) add('usual', q.answer === 'yesNo' ? 'How often it happens: 0 to 1, a share of episodes' : `How many it usually is at once: 0 to ${MAX_PICK}`);
  }
  if (q.record !== undefined && !(q.record === true && q.odds === 'likely' && q.answer === 'person' && isObj(q.settle) && q.settle.by === 'moment' && q.settle.take === 'who')) {
    add('record', "Only a bet on who something happens to, paying by how likely it is, goes by who keeps doing it: true, or left out");
  }
  // Asked of the teams while they're in teams.
  if (q.teams !== undefined) {
    const t = q.teams;
    if (!isObj(t) || typeof t.moment !== 'string' || !t.moment || typeof t.ask !== 'string' || !t.ask.trim()) add('teams', "While they're in teams it's asked of them: { moment, ask }");
    else if (t.points !== undefined && !(isNum(t.points) && t.points >= 0 && (league || t.points <= MAX_QUESTION_POINTS))) add('teams.points', `A right answer is worth 0 to ${MAX_QUESTION_POINTS}`);
    else if (!(q.answer === 'person' && q.pick === 1 && q.asked === 'each' && !each && q.over === undefined && how === 'moment:who') || q.card) add('teams', 'Only who a moment happens to, one person each episode, is asked of the teams while they play in them');
  }
  // A9: how its points combine.
  if (q.share !== undefined) {
    if (!SHARES.includes(q.share)) add('share', `Its points are shared: ${SHARES.join(' or ')}`);
    else if (q.answer === 'calls') add('share', "The show's calls are a point each");
  }
  if (q.rollover !== undefined) {
    if (q.rollover !== true) add('rollover', 'rollover is true, or leave it out');
    else if (q.asked === 'once') add('rollover', 'Rolling over needs a next one: ask it each episode, every few or once a phase');
    else if (q.answer === 'calls') add('rollover', "The show's calls are a point each");
  }
  if (q.shrink !== undefined) {
    const sh = q.shrink;
    if (!(isObj(sh) && SHRINK_PER.includes(sh.per) && isInt(sh.points, 1) && sh.points <= MAX_QUESTION_POINTS)) add('shrink', `Points shrink by 1 to ${MAX_QUESTION_POINTS} per episode or per change: { points, per: episode | change }`);
    else if (!(q.asked === 'once' && q.closes === 'finale')) add('shrink', "Only a call that stays open once the game is on shrinks: asked once, closing at the finale");
    // C2 part 4: a shrinking call that's shared is each right call at what it's worth when it was made, then shared (the scoring
    // sequence's order: a line's worth, then the share).
  }
  // A call open only for the last episodes before the finale ("who wins?" once the episode before it has been seen).
  if (q.opens !== undefined) {
    if (!(isObj(q.opens) && isInt(q.opens.last, 1) && q.opens.last <= MAX_WINDOW)) add('opens', `Open for the season's last 1 to ${MAX_WINDOW} episodes, the finale among them: { last }`);
    else if (!(q.asked === 'once' && q.closes === 'finale')) add('opens', 'Only a call that closes at the finale opens late: asked once, closing at the finale');
    else if (q.shrink !== undefined) add('opens', 'A call that opens late can\'t shrink: nobody can make it early');
  }
  // Call the finale early (the gallery pass, 2026-12-21; the user, 2026-12-20: "a game that results only come from the finale but
  // locks 2-3 episodes before the finale"): a finale call that locks `early` episodes before the finale starts, settled by it.
  if (q.early !== undefined) {
    if (!(isInt(q.early, 1) && q.early <= MAX_WINDOW)) add('early', `Lock 1 to ${MAX_WINDOW} episodes before the finale`);
    else if (!(q.asked === 'once' && q.closes === 'finale')) add('early', 'Only a call that waits for the finale can lock before it: asked once, closing at the finale');
    else if (isObj(q.opens) && isInt(q.opens.last, 1) && q.opens.last <= q.early) add('early', 'It has to open before it locks: open for more of the last episodes than it locks before the finale');
  }
  // One put in while the game was on: asked from an episode of the game's own.
  if (q.since !== undefined) {
    if (!isInt(q.since, 1)) add('since', "The first episode it's asked for, by its number");
    else if (q.asked === 'once') add('since', "Asked once, it's about the whole game: only one asked again and again is asked from an episode on");
    else if (isObj(s) && isObj(s.span) && isInt(s.span.to, 1) && q.since > s.span.to) add('since', `The game's last is Episode ${s.span.to}: it would never be asked`);
  }
  // F3 part 2: a group question asked each episode about one episode reads its groups from the format's state over time on a
  // season played in groups the league doesn't hold (pairs); `fallback` says what it does when they aren't sure.
  if (q.fallback !== undefined) {
    if (!one('ask.fallback', q.fallback)) add('fallback', "When its groups aren't sure, it is void, follows the people or (a stage's) starts the next stage once they're gone: void, carry-on or next-stage");
    else if (q.answer !== 'group' || q.asked !== 'each' || q.over !== undefined) add('fallback', 'Only a group question asked about each episode has a fallback');
  }
  // Who outlasts whom and the boot order come from who went home; an order of the boot order asked each episode is one boot.
  if (how === 'results:order' && q.asked === 'each' && !windowed(q)) add('asked', 'The order they go home is over a run of episodes or the game');
  if (q.answer === 'person') {
    if (!one('ask.from', q.from)) add('from', 'Pick from the cast still in, or your own team');
    else if (q.from === 'team' && !(isObj(s.get) && s.get.by === 'draft')) add('from', 'Only a draft has teams to pick from');
  } else if (q.from !== undefined) add('from', 'Only a person answer picks from someone');
  if (q.answer === 'overUnder') {
    // L3 part 3b: the game's own line is its total's (the provider's over/under), one game's or each game's.
    if (q.line === LINE_GAME) {
      if (how !== 'final:total') add('line', "The game's own line is on its total: settle it by the game's final total");
    } else if (q.line !== null && q.line !== undefined && !isNum(q.line)) add('line', "The line is a number, the game's own (game), or null (or left out) for the wizard to ask");
  } else if (q.line !== undefined) add('line', "Only an over/under has a line");
  // L4 part 2: a bracket, a draw's winners round by round (its draw named: `of`, the sport's key for it), its right picks worth the
  // same each round or doubling (rounds); one answer for the whole draw, its points each right pick's.
  if (how === 'final:bracket' && q.answer !== 'bracket') add('answer', "Only a bracket answer is graded by a draw's bracket");
  if (q.answer === 'bracket') {
    if (typeof st.of !== 'string' || !st.of) add('settle.of', "Which draw it's the bracket of: its key (tennis's MS, WS...)");
    if (q.share !== undefined || q.rollover !== undefined || q.shrink !== undefined || each) add('', "A bracket's points are each right pick's: no share, rollover, shrink or each");
    // L8 part 1's engine items, part 2: a league's playoffs are one draw across the whole game (a playoffs slate's every
    // episode), picked once before they start.
    if (st.of === PLAYOFFS && q.asked !== 'once') add('asked', "A bracket of the playoffs is picked once, before they start: ask it once");
  }
  if (q.rounds !== undefined) {
    if (q.answer !== 'bracket') add('rounds', "Only a bracket's rounds are worth more as they go");
    else if (!BRACKET_ROUNDS.includes(q.rounds)) add('rounds', 'A right pick is worth double each round (double) or the same (same)');
  }
  // L4 part 1a: a draw is an answer too (a soccer match's three ways: either side or a draw), on who wins a team game.
  if (q.draw !== undefined) {
    if (q.draw !== true) add('draw', 'A draw is one of the answers (draw: true), or leave it out');
    else if (!(q.answer === 'side' && st.by === 'final' && (st.take === 'winner' || st.take === 'call'))) add('draw', 'Only who wins a game, or who scores next (a side answer), takes a draw as an answer');
  }
  if (q.answer === 'choice') {
    const opts = q.options;
    // Matched to a yes or no (whether it happened; each person's going home or staying), a count's range, or names.
    const yesNo = how === 'moment:happened' || (each && (how === 'results:out' || how === 'results:stays'));
    if (!(Array.isArray(opts) && opts.length >= 2 && opts.length <= MAX_OPTIONS && opts.every((o) => typeof o === 'string' && o.trim() && o.length <= 80))) {
      add('options', `A choice has 2 to ${MAX_OPTIONS} options, each a few words`);
    } else if (new Set(opts.map((o) => o.trim().toLowerCase())).size !== opts.length) add('options', 'Two of its options are the same');
    else if (yesNo && !opts.every((o) => YES_NO.includes(o.trim().toLowerCase()))) add('options', 'Whether it happened is Yes or No');
    else if ((how === 'moment:count' || how === 'role:count') && !opts.every((o) => optionRange(o))) add('options', 'A count\'s options are numbers or ranges: "0", "1-2", "3+"');
    else if (how === 'outside:rating' && !opts.every((o) => optionRange(o, true))) add('options', 'A rating\'s options are numbers or ranges, to a tenth: "7-7.9", "8+"');
  } else if (q.options !== undefined) add('options', 'Only a choice has options');
  // A13: the episode's trivia, a round before every episode about the one before it, its answers' window that episode's (the batch
  // written after the one before), closing as it starts: so nobody answers what they haven't seen, and it's graded with the rest.
  if (q.answer === 'trivia') {
    if (q.asked !== 'each' || q.over !== undefined) add('asked', 'Trivia is a round before each episode, about the one before it: ask it each episode');
    if (q.wager !== undefined) add('wager', 'Trivia is a few questions: nothing to stake on one answer');
  }
  // docs/PLAN-story-games.md: an episode's questions are about that episode, answered before you watch it, a few of them at once.
  if (q.answer === 'see') {
    if (q.asked !== 'each' || q.over !== undefined) add('asked', "They're about one episode, before you watch it: ask them each episode");
    if (q.wager !== undefined) add('wager', "They're a few questions: nothing to stake on one answer");
    if (q.book !== undefined && q.book !== true) add('book', 'book is true, or leave it out');
    // docs/PLAN-award-shows.md, section 6: the questions are a ceremony's awards, each answered by who won it.
    if (q.awards !== undefined && q.awards !== true) add('awards', 'awards is true, or leave it out');
    if (q.awards && q.book) add('awards', "An award show's awards don't come out of a book");
    if (q.awards && q.closes !== undefined && q.closes !== 'start') add('closes', 'A ballot closes as the show starts');
    // How a ballot goes (awards/ballot.js wayOf): a point each, or long shots worth more; and what an award somebody leaves goes to, a guess by the chances (left out) or its favorite.
    if (q.longShots !== undefined && (q.longShots !== true || !q.awards)) add('longShots', q.awards ? 'longShots is true, or leave it out' : "Only a ballot's long shots pay more");
    if (q.left !== undefined && (!q.awards || !['guess', 'favorite'].includes(q.left))) add('left', q.awards ? 'left is guess or favorite' : 'Only a ballot fills in what you leave');
    // Played with films and not with picks (awards/works.js): how each of you comes by yours. A film of yours wins an award, and it's the question's points.
    if (q.films !== undefined && (!q.awards || q.films !== 'hat')) add('films', q.awards ? 'films is hat: dealt out, nobody chooses' : "Only an award show's awards can be played with films");
    if (q.films && (q.longShots || q.left)) add('films', "Nobody picks in it, so there's no long shot and nothing left");
  } else {
    if (q.films !== undefined) add('films', "Only an award show's awards can be played with films");
    if (q.book !== undefined) add('book', "Only an episode's questions can come out of the book");
    if (q.awards !== undefined) add('awards', "Only an episode's questions can be its awards");
    if (q.longShots !== undefined) add('longShots', "Only a ballot's long shots pay more");
    if (q.left !== undefined) add('left', 'Only a ballot fills in what you leave');
  }
  // The show's calls: Weekly Calls' one question.
  if (q.answer === 'calls') {
    if (!(isObj(s.get) && s.get.by === 'none' && isObj(s.score) && s.score.by === 'answers' && s.ask.length === 1)) add('', "The show's calls are a game of their own: nothing held, scored by them alone");
    if (q.asked !== 'each') add('asked', 'The calls are made each episode');
    if (q.points !== 1) add('points', 'A right call is a point');
  }
  return out;
}

/** An instant with its time zone, as a draft's time is stored (toISOString): "2026-10-28T23:00:00.000Z". */
const isInstant = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(v) && !Number.isNaN(Date.parse(v));

// Every key a spec can have, so a misspelled one ("scoring", "sideBets") is reported, not quietly played as the default.
const KEYS = {
  top: ['spec', 'preset', 'span', 'pool', 'get', 'count', 'score', 'rank', 'ask', 'closes', 'extras', 'stages', 'overall', 'card', 'part'],
  // C7: a new card each week.
  card: ['from', 'each', 'of', 'fallback', 'closes', 'hostAnswers'],
  // A12 part 1: a stage of a game in stages, and its overall.
  stage: ['id', 'name', 'game', 'on', 'side', 'alongside', 'season'],
  overall: ['by', 'places'],
  // A12 part 4b: the season a stage plays on, when it isn't the game's own.
  season: ['show', 'number'],
  // A12 part 2: a stage a format change starts, and how the game takes a change.
  on: ['change', 'again'],
  changes: ['ok', 'unanswered'],
  // A12 part 3: a side stage.
  side: ['held'],
  span: ['from', 'to'],
  from: ['phase', 'at'],
  pool: ['of', 'where'],
  get: { draft: ['by', 'each', 'order', 'own', 'groups', 'across', 'budget', 'keep', 'needs', 'ir'], pick: ['by', 'each', 'repeat', 'second', 'fallback'], card: ['by'], none: ['by'], squares: ['by', 'grid', 'take', 'each'] },
  groups: ['slots', 'own', 'swap', 'fallback', 'points'],
  keep: ['each', 'from', 'cost', 'fallback'],
  across: ['of', 'then'],
  budget: ['total', 'floor', 'ceiling', 'gone', 'fallback', 'trade', 'left', 'holds'],
  trade: ['fee'],
  second: ['fallback'],
  score: { moments: ['by', 'points', 'captain', 'times', 'multiply', 'only', 'hits', 'bounty', 'roles', 'twist'], place: ['by', 'reverse', 'multiply', 'bounty', 'roles'], survive: ['by', 'means', 'points', 'lives', 'buyback', 'mulligans', 'ways'], lines: ['by', 'points'], answers: ['by', 'parlays', 'lives', 'livesOn', 'saves', 'bank'], stages: ['by'], stats: ['by', 'points', 'byPosition', 'byPlace', 'byFormat', 'categories', 'captain', 'times'], squares: ['by', 'pays', 'empty', 'unread'] },
  pay: ['at', 'points'],
  buyback: ['times', 'before', 'cost'],
  before: ['phase', 'episode'],
  parlay: ['of', 'times'],
  bank: ['start', 'out', 'bonus', 'most', 'one'],
  ticketLegs: ['min', 'max', 'most'],
  captain: ['times', 'rest', 'from'],
  when: ['times', 'episode', 'from', 'to', 'phase', 'finale'],
  multiply: ['times', 'joined', 'then', 'per'],
  bounty: ['points', 'on'],
  roles: ['count', 'name', 'points', 'on', 'deal', 'reveal', 'mates'],
  twist: ['of', 'who', 'by', 'tie', 'closes', 'fallback'],
  twistOf: ['id', 'name', 'times', 'moment'],
  shrink: ['points', 'per'],
  opens: ['last'],
  rank: ['by', 'race', 'cut', 'oneLeft', 'allOut', ...MATCHUP_KEYS, 'ties', 'level', 'teams', 'handicap'],
  race: ['to'],
  teams: ['of', 'made', 'score', 'unplaced', 'names'],
  handicap: ['points', 'who', 'newTo'],
  playoffs: ['teams', 'from'],
  cut: ['at', 'out', 'tie', 'quiet'],
  cutAt: CUT_AT,
  extras: ['waivers', 'bets', 'calls', 'draft', 'join', 'hideStarters', 'lockedDown', 'lateLock', 'seats', 'forgot'],
  lateLock: ['hours'],
  seats: ['people'],
  waivers: ['feel', 'replace', 'short', 'windows', 'order', 'hours', 'freeAgency', 'autoFill', 'from', 'own', 'daily'],
  waiverOwn: ['replace', 'swap'],
  windows: ['schedule', 'every', 'swaps'],
  draft: ['at', 'timer', 'away', 'opens'],
  bets: ['points'],
  question: ['id', 'ask', 'answer', 'points', 'settle', 'asked', 'closes', 'pick', 'from', 'line', 'options', 'each', 'every', 'over', 'within', 'chips', 'pairs', 'wager', 'odds', 'usual', 'record', 'teams', 'split', 'share', 'rollover', 'shrink', 'book', 'awards', 'longShots', 'left', 'films', 'opens', 'early', 'since', 'fallback', 'beat', 'legs', 'pays', 'card', 'draw', 'rounds', 'confidence', 'shown', 'own', 'unit'],
  settle: ['by', 'take', 'moment', 'role', 'phase', 'stat', 'place', 'fact', 'of', 'tie', 'source', 'after', 'who', 'about', 'ways', 'points', 'byPosition'],
  beat: ['by', 'none'],
};
/** The paths of keys a spec has that no game spec does. */
function unknownKeys(s) {
  const out = [];
  const check = (o, allowed, at) => {
    if (!isObj(o) || !allowed) return;
    for (const k of Object.keys(o)) if (!allowed.includes(k)) out.push(at ? `${at}.${k}` : k);
  };
  check(s, KEYS.top, '');
  check(s.span, KEYS.span, 'span');
  if (isObj(s.span)) check(s.span.from, KEYS.from, 'span.from');
  // A12 part 1: an end at a phase.
  if (isObj(s.span)) check(s.span.to, KEYS.from, 'span.to');
  check(s.pool, KEYS.pool, 'pool');
  check(s.card, KEYS.card, 'card');
  if (isObj(s.get)) {
    check(s.get, own(KEYS.get, s.get.by), 'get');
    if (s.get.by === 'draft') {
      check(s.get.groups, KEYS.groups, 'get.groups');
      check(s.get.across, KEYS.across, 'get.across');
      check(s.get.budget, KEYS.budget, 'get.budget');
      if (isObj(s.get.budget)) check(s.get.budget.trade, KEYS.trade, 'get.budget.trade');
      check(s.get.keep, KEYS.keep, 'get.keep');
    }
    if (s.get.by === 'pick') check(s.get.second, KEYS.second, 'get.second');
  }
  if (isObj(s.score)) {
    check(s.score, own(KEYS.score, s.score.by), 'score');
    if (Array.isArray(s.score.parlays)) s.score.parlays.forEach((p, i) => check(p, KEYS.parlay, `score.parlays[${i}]`));
    if (s.score.by === 'squares' && Array.isArray(s.score.pays)) s.score.pays.forEach((p, i) => check(p, KEYS.pay, `score.pays[${i}]`));
    if (isObj(s.score.bank)) check(s.score.bank, KEYS.bank, 'score.bank');
    if ((s.score.by === 'moments' || s.score.by === 'place') && Array.isArray(s.score.multiply)) s.score.multiply.forEach((m, i) => check(m, KEYS.multiply, `score.multiply[${i}]`));
    if (s.score.by === 'moments' || s.score.by === 'place') check(s.score.bounty, KEYS.bounty, 'score.bounty');
    if (s.score.by === 'moments' || s.score.by === 'place') check(s.score.roles, KEYS.roles, 'score.roles');
    if (s.score.by === 'moments' || s.score.by === 'stats') {
      check(s.score.captain, KEYS.captain, 'score.captain');
      // A14 part 5: the top scorer's twist, and each twist it offers.
      check(s.score.twist, KEYS.twist, 'score.twist');
      if (isObj(s.score.twist) && Array.isArray(s.score.twist.of)) s.score.twist.of.forEach((t, i) => check(t, KEYS.twistOf, `score.twist.of[${i}]`));
      if (Array.isArray(s.score.times)) s.score.times.forEach((t, i) => check(t, KEYS.when, `score.times[${i}]`));
    }
    if (s.score.by === 'survive' && isObj(s.score.buyback)) {
      check(s.score.buyback, KEYS.buyback, 'score.buyback');
      check(s.score.buyback.before, KEYS.before, 'score.buyback.before');
    }
  }
  check(s.rank, KEYS.rank, 'rank');
  if (isObj(s.rank)) {
    check(s.rank.race, KEYS.race, 'rank.race');
    check(s.rank.playoffs, KEYS.playoffs, 'rank.playoffs');
    check(s.rank.teams, KEYS.teams, 'rank.teams');
    check(s.rank.handicap, KEYS.handicap, 'rank.handicap');
    if (Array.isArray(s.rank.cut)) s.rank.cut.forEach((c, i) => {
      check(c, KEYS.cut, `rank.cut[${i}]`);
      if (isObj(c)) check(c.at, KEYS.cutAt, `rank.cut[${i}].at`);
    });
  }
  (Array.isArray(s.ask) ? s.ask : []).forEach((q, i) => {
    check(q, KEYS.question, `ask[${i}]`);
    if (isObj(q)) {
      check(q.settle, KEYS.settle, `ask[${i}].settle`);
      check(q.shrink, KEYS.shrink, `ask[${i}].shrink`);
      check(q.opens, KEYS.opens, `ask[${i}].opens`);
      check(q.beat, KEYS.beat, `ask[${i}].beat`);
      check(q.legs, KEYS.ticketLegs, `ask[${i}].legs`);
    }
  });
  const e = s.extras;
  check(e, KEYS.extras, 'extras');
  if (isObj(e)) {
    for (const k of ['waivers', 'draft', 'bets', 'lateLock', 'seats']) check(e[k], KEYS[k], `extras.${k}`);
    if (isObj(e.waivers)) check(e.waivers.windows, KEYS.windows, 'extras.waivers.windows');
    if (isObj(e.waivers)) check(e.waivers.from, ['phase', 'episode'], 'extras.waivers.from');
    if (isObj(e.waivers)) check(e.waivers.own, KEYS.waiverOwn, 'extras.waivers.own');
  }
  return out;
}

const pointsMap = (p) => isObj(p) && Object.values(p).every(isNum);

/**
 * L1 part 4a: a game scored by a sport's stats (score.by 'stats'), its shape, as [[at, problem]]. `points`: stat key to points
 * for each one (5 a home run, 0.04 a passing yard). Three more ways a sport's standard table scores, each optional and kept as
 * the sport's defaults keep them (src/lib/sports/defaults/*.json): `byPosition`, a stat's points by the player's position group
 * ({ G: { GK: 10, DEF: 6, MID: 5, FWD: 4 } }, FPL's goal; a group it leaves out scores the stat at `points`'); `byPlace`, a place
 * stat's points by place or range ({ POS: { '1': 25, '4-10': 8 } }: a place it leaves out scores nothing, the tied each the
 * place's); `byFormat`, a bout's stats by the rounds or sets it's scheduled for ({ '5': { GW: 2 } }, tennis's best of five; a stat
 * it leaves out at `points`'). Something has to score. Whether the keys are the sport's is settleProblems' (ctx.stats).
 */
function statScoreProblems(score) {
  const out = [];
  const tables = (v) => isObj(v) && Object.values(v).every(pointsMap);
  const size = (v) => (isObj(v) ? Object.keys(v).length : 0);
  if (score.points !== undefined && !pointsMap(score.points)) out.push(['points', 'Stats score as stat key to points']);
  if (score.byPosition !== undefined && !tables(score.byPosition)) out.push(['byPosition', "A stat's points by position are stat key to { position group: points }"]);
  if (score.byPlace !== undefined) {
    if (!tables(score.byPlace)) out.push(['byPlace', "A place's points are stat key to { place or range ('4-10'): points }"]);
    else for (const [k, t] of Object.entries(score.byPlace)) {
      const ranges = Object.keys(t).map((r) => [r, placeRange(r)]);
      const bad = ranges.find(([, r]) => !r);
      if (bad) out.push([`byPlace.${k}`, `"${bad[0]}" isn't a place or a range of them ('1', '4-10')`]);
      else {
        const sorted = ranges.map(([, r]) => r).sort((a, b) => a.min - b.min);
        if (sorted.some((r, i) => i > 0 && r.min <= sorted[i - 1].max)) out.push([`byPlace.${k}`, 'Each place scores once: the ranges overlap']);
      }
      if (isObj(score.points) && Object.prototype.hasOwnProperty.call(score.points, k)) out.push([`points.${k}`, `${k} scores by its place: leave it out of points`]);
    }
  }
  if (score.byFormat !== undefined) {
    if (!tables(score.byFormat)) out.push(['byFormat', "A bout's points by its format are its rounds or sets to { stat key: points }"]);
    else for (const f of Object.keys(score.byFormat)) if (!/^[1-9]\d*$/.test(f)) out.push([`byFormat.${f}`, "A bout's format is how many rounds or sets it's scheduled for ('3', '5')"]);
  }
  // L4 part 1b: categories, each stat's total compared, not points.
  if (score.categories !== undefined) {
    const cats = score.categories;
    if (!(Array.isArray(cats) && cats.length >= 1 && cats.length <= MAX_CATEGORIES && cats.every((k) => typeof k === 'string' && k))) out.push(['categories', `Categories are 1 to ${MAX_CATEGORIES} of the sport's stat keys: ['FG%', 'REB']`]);
    else if (new Set(cats).size !== cats.length) out.push(['categories', 'Each category once']);
    if (size(score.points) || size(score.byPlace) || size(score.byPosition) || size(score.byFormat)) out.push(['categories', "A categories game compares each stat's total, not points: leave the points out"]);
    return out;
  }
  if (!out.length && !size(score.points) && !size(score.byPlace) && !size(score.byPosition) && !size(score.byFormat)) out.push(['points', 'Stats score as stat key to points: name one']);
  return out;
}

/**
 * L4 part 2: a squares game, as [[at, problem]]: its grid (10 or 5), how squares are taken (pick or deal) and how many each, nothing
 * counting but them, scored by them alone (1 to MAX_SQUARE_PAYS pays, each { at: a period's number, 'half' or 'final', points }, each
 * moment once; empty, unread), ranked by the total with nothing beside it, its squares taken before it starts. Whether the sport
 * has two scores and those periods is settleProblems' (ctx.shape, ctx.periods).
 */
function squaresProblems(s, count) {
  const out = [];
  const get = isObj(s.get) ? s.get : {};
  const score = isObj(s.score) ? s.score : {};
  const rank = isObj(s.rank) ? s.rank : {};
  if (get.by !== 'squares') return [['get.by', 'Squares pay whoever holds them: get squares']];
  if (score.by !== 'squares') out.push(['score.by', 'Squares pay on their squares alone: score by squares']);
  if (get.grid !== undefined && !SQUARE_GRIDS.includes(get.grid)) out.push(['get.grid', 'The grid is 10 by 10 (10) or 5 by 5 (5)']);
  if (get.take !== undefined && !SQUARE_TAKES.includes(get.take)) out.push(['get.take', "Squares are picked (pick: first come, first served) or dealt at random (deal)"]);
  const cells = (SQUARE_GRIDS.includes(get.grid) ? get.grid : SQUARES.grid) ** 2;
  if (get.each !== undefined && !(isInt(get.each, 1) && get.each <= cells)) out.push(['get.each', `Each takes 1 to ${cells} squares`]);
  if (count !== null) out.push(['count', 'Nothing counts but your squares: count null']);
  if (score.by === 'squares') {
    const pays = score.pays;
    if (!(Array.isArray(pays) && pays.length >= 1 && pays.length <= MAX_SQUARE_PAYS)) out.push(['score.pays', `Squares pay 1 to ${MAX_SQUARE_PAYS} times: [{ at, points }], at a period's end (its number), halftime ('half') or the final ('final')`]);
    else {
      const seen = new Set();
      pays.forEach((p, i) => {
        if (!isObj(p)) return out.push([`score.pays[${i}]`, 'A pay is { at, points }']);
        const ok = p.at === 'half' || p.at === 'final' || (isInt(p.at, 1) && p.at <= MAX_PAY_PERIOD);
        if (!ok) out.push([`score.pays[${i}].at`, `A pay is at a period's end (1 to ${MAX_PAY_PERIOD}), halftime ('half') or the final ('final')`]);
        else if (seen.has(p.at)) out.push([`score.pays[${i}].at`, 'Each moment pays once']);
        else {
          // In the order they're paid: each period's end, the final last (halftime among the periods: settleProblems, with the sport).
          const before = pays.slice(0, i).filter((x) => isObj(x));
          if (before.some((x) => x.at === 'final') || (isInt(p.at, 1) && before.some((x) => isInt(x.at, 1) && x.at > p.at))) out.push([`score.pays[${i}].at`, "Pays come in the order they're paid: each period's end, then the final"]);
          seen.add(p.at);
        }
        if (!(isInt(p.points, 1) && p.points <= MAX_PAY)) out.push([`score.pays[${i}].points`, `A pay is worth 1 to ${MAX_PAY} points`]);
      });
    }
    if (score.empty !== undefined && !SQUARE_EMPTY.includes(score.empty)) out.push(['score.empty', 'A square nobody holds pays nobody (void) or rolls on to the next pay (next)']);
    if (score.unread !== undefined && !SQUARE_UNREAD.includes(score.unread)) out.push(['score.unread', "A period whose end was never read pays on the final score (final) or nobody (void)"]);
  }
  if (rank.by !== 'total') out.push(['rank.by', 'Squares rank by what they win: most points wins (total)']);
  for (const k of ['race', 'cut', 'oneLeft', 'allOut', 'teams', 'handicap', ...MATCHUP_KEYS]) if (rank[k] !== undefined) out.push([`rank.${k}`, 'Squares rank by what they win, nothing else: most points wins']);
  if (Array.isArray(s.ask) && s.ask.length) out.push(['ask', 'Squares are their own game: questions beside them play in a stage alongside it']);
  if (s.closes !== undefined && s.closes !== 'start') out.push(['closes', 'Squares are taken before the game starts: closes start']);
  return out;
}

/**
 * L8 part 1's engine items: a lineup locking at each game's start (closes 'game'), as [[at, problem]]. Each holding locks at its own
 * game's start for the rest of that day, each game counting for whoever was in the lineup when it started (the server's game
 * starts: ep.gameStarts), so it's a lineup's (count.start) scored by a sport's stats (points or categories). A captain is named for
 * the whole episode, so it isn't built with one.
 */
function closesProblems(s, count) {
  const out = [];
  const score = isObj(s.score) ? s.score : {};
  if (!(isObj(s.get) && s.get.by === 'draft' && count === 'start')) out.push(['closes', "Locking at each game's start is a lineup's: draft a team and start a lineup ({ start: n })"]);
  else if (score.by !== 'stats') out.push(['closes', "Locking at each game's start is a sport's: score the lineup by its stats"]);
  else if (score.captain !== undefined) out.push(['score.captain', "A captain is named for the whole episode: lock at the start, daily or weekly to have one"]);
  return out;
}

/**
 * L4 part 1b: a game ranked by a sport's categories, as [[at, problem]]. A categories score (score.categories) ranks head to head
 * by each category (rank.by 'categories', with head to head's playoffs, odd and quiet), by whoever wins more of them ('matchups')
 * or roto; a categories rank needs a categories score. Each seat's categories are its drafted team's counted holdings' totals, so
 * a lineup or everyone drafted, never best ball's best few (best by what: there are no points); nothing races, cuts or knocks
 * anyone out on them, and teams of players, a handicap and questions beside them (points) aren't built with them.
 */
function categoryProblems(s, count) {
  const out = [];
  const rank = isObj(s.rank) ? s.rank : {};
  const cats = categoriesOf(s);
  if ((rank.by === 'categories' || rank.by === 'roto') && !cats) {
    out.push(['rank.by', `Ranking by ${rank.by === 'roto' ? 'roto' : 'categories'} compares each stat's total: score by stats with its categories (score.categories)`]);
  }
  if (!cats) return out;
  if (!CATEGORY_RANKS.includes(rank.by)) out.push(['rank.by', 'A categories game ranks head to head by each category (categories), by whoever wins more of them (matchups) or roto']);
  if (!(isObj(s.get) && s.get.by === 'draft')) out.push(['get.by', "A categories game adds up a drafted team's stats: a draft"]);
  if (Array.isArray(s.ask) && s.ask.length) out.push(['ask', "A categories game has no points for questions to add to: leave them out"]);
  if (count === 'best') out.push(['count.best', "Best ball counts your best few by their points, and a categories game has none: start a lineup, or count everyone"]);
  for (const k of ['race', 'cut', 'oneLeft', 'allOut', 'teams', 'handicap']) {
    if (rank[k] !== undefined) out.push([`rank.${k}`, k === 'teams' || k === 'handicap' ? `${k === 'teams' ? 'Teams of players' : 'A handicap'} isn't built with categories: they add points, and a categories game has none` : "Nothing races, cuts or knocks anyone out on categories: they're compared, not added up"]);
  }
  return out;
}

/**
 * A draft's group slots (A10 part 1: get.groups), as [[at, problem]]: { slots: 1 to MAX_GROUP_SLOTS, own: shared |
 * exclusive, swap: true | false (whether a slot's group can be changed while it lasts), fallback: void | carry-on (what a slot
 * does in an episode whose groups at the lock, or as played, aren't sure), points: mean | sum (a group's points: its members'
 * averaged, a slot scoring like one more person, or added up) }, beside a draft scored by moments (a lineup or best ball:
 * the moments its members earn are what a group scores). The groups themselves are the show's, read from the format's state
 * over time, so nothing here names one.
 */
function groupSlotProblems(g, s) {
  if (!isObj(g)) return [['', 'Group slots are { slots, own, swap, fallback, points }']];
  const out = [];
  const one = (key, v) => own(VOCAB[key], v) !== undefined;
  if (!(isInt(g.slots, 1) && g.slots <= MAX_GROUP_SLOTS)) out.push(['.slots', `A team has 1 to ${MAX_GROUP_SLOTS} group slots`]);
  if (!one('get.groups.own', g.own)) out.push(['.own', 'A group slot is shared (anyone can hold the same group) or exclusive']);
  if (typeof g.swap !== 'boolean') out.push(['.swap', 'swap is true or false: whether a slot can change its group while it lasts']);
  if (!one('get.groups.fallback', g.fallback)) out.push(['.fallback', "When its groups aren't sure, a slot is void for that episode, follows the people or (a stage's) starts the next stage once they're gone: void, carry-on or next-stage"]);
  if (!one('get.groups.points', g.points)) out.push(['.points', "A group's points are its members': their mean, or their sum"]);
  if (!(isObj(s.score) && s.score.by === 'moments')) out.push(['', 'A group scores what its members do: group slots go with a draft scored by moments']);
  return out;
}

/**
 * A draft spread across the cast's groups (A10 part 3: get.across), as [[at, problem]]: { of: group | gender (which groups:
 * the tribes or teams the data has people on when it drafts, or a guy and a girl), then: keep (a drafted castaway stays yours
 * when they change group, and when the groups end at the merge) }. Any draft: a snake, a blind draft or a draw, scored any way.
 * Which groups a show has is the data rule's (settleProblems).
 */
function acrossProblems(a) {
  if (!isObj(a)) return [['', 'A spread draft is { of, then }']];
  const out = [];
  // The show's groups, gender, or another of the season's cast properties by its key (the data rule checks the season has it).
  if (own(VOCAB['get.across.of'], a.of) === undefined && !(typeof a.of === 'string' && /^[a-z][A-Za-z0-9]{0,40}$/.test(a.of))) out.push(['.of', "Spread across what: the show's groups (group), gender, or another of its cast's properties by its key"]);
  if (own(VOCAB['get.across.then'], a.then) === undefined) out.push(['.then', 'After the draft a castaway stays yours wherever they go: keep']);
  return out;
}

/**
 * Cast properties (docs/PLAN-cast-properties.md chunk 5): a lineup's slots, [{ label?, of, values, n }]: "1 QB, 2 RB, 2 WR, 1 TE and a
 * W/R/T of RB, WR or TE", "start one Interior". Each slot takes anyone whose `of` property counts as one of its values (a FLEX is a
 * slot of several values); together they're the whole count (every starter has a slot). Which properties the season has is the
 * data rule's; a sport's position (`of: "position"`) is its roster's.
 */
function slotsProblems(slots, total) {
  if (!Array.isArray(slots) || !slots.length) return [['', 'A lineup\'s slots are a list: [{ label, of, values, n }]']];
  const out = [];
  let sum = 0;
  slots.forEach((x, i) => {
    if (!isObj(x)) return out.push([`[${i}]`, 'Each slot is { label, of, values, n }']);
    for (const k of Object.keys(x)) if (!['label', 'of', 'values', 'n'].includes(k)) out.push([`[${i}].${k}`, `A slot takes label, of, values and n, not ${k}`]);
    if (!(typeof x.of === 'string' && /^[a-z][A-Za-z0-9]{0,40}$/.test(x.of))) out.push([`[${i}].of`, "A slot is of one of the cast's properties, by its key (position, department)"]);
    if (!(Array.isArray(x.values) && x.values.length && x.values.every((v) => typeof v === 'string' && v.trim()) && new Set(x.values).size === x.values.length)) out.push([`[${i}].values`, 'A slot takes one or more of its values, each once']);
    if (x.label !== undefined && !(typeof x.label === 'string' && x.label.trim() && x.label.length <= 12)) out.push([`[${i}].label`, "A slot's label is a short word (QB, W/R/T)"]);
    if (!isInt(x.n, 1)) out.push([`[${i}].n`, 'How many of a slot is a whole number from 1']);
    else sum += x.n;
  });
  if (!out.length && isInt(total, 1) && sum !== total) out.push(['', `The slots add up to ${sum}, and the lineup counts ${total}: every starter has a slot`]);
  return out;
}

/**
 * Cast properties (docs/PLAN-cast-properties.md chunk 4): what a team needs, [{ of: a property's key, value, n }], "one Interior and
 * one Deck", "two men and two women". Each need at least one, together no more than the team: which properties and values the
 * season has is the data rule's (settleProblems). A need nobody left can fill drops; it never blocks a draft (CompositionLogic).
 */
function needsProblems(needs, s) {
  if (!Array.isArray(needs) || !needs.length) return [['', 'What a team needs is a list: [{ of, value, n }]']];
  const out = [];
  const each = isObj(s.get) && isInt(s.get.each, 1) ? s.get.each : null;
  const seen = new Set();
  let total = 0;
  needs.forEach((n, i) => {
    if (!isObj(n)) return out.push([`[${i}]`, 'Each need is { of, value, n }']);
    for (const k of Object.keys(n)) if (!['of', 'value', 'values', 'label', 'n'].includes(k)) out.push([`[${i}].${k}`, `A need takes of, value (or values and a label) and n, not ${k}`]);
    if (!(typeof n.of === 'string' && /^[a-z][A-Za-z0-9]{0,40}$/.test(n.of))) out.push([`[${i}].of`, "A need is of one of the cast's properties, by its key (department, gender)"]);
    // Round e3x: or any of several values, named by a label (a sport's flex: { label: 'W/R', values: ['WR', 'RB', 'FB'] }).
    const many = n.values !== undefined;
    if (many) {
      if (!(Array.isArray(n.values) && n.values.length >= 2 && n.values.every((v) => typeof v === 'string' && v.trim()))) out.push([`[${i}].values`, 'A need of several values lists two or more of them']);
      if (!(typeof n.label === 'string' && n.label.trim())) out.push([`[${i}].label`, 'A need of several values has a label (W/R)']);
      if (n.value !== undefined) out.push([`[${i}].value`, 'A need names one value or several, not both']);
    } else if (!(typeof n.value === 'string' && n.value.trim())) out.push([`[${i}].value`, 'A need names one of its values (Interior, Woman)']);
    if (!isInt(n.n, 1)) out.push([`[${i}].n`, 'How many a team needs is a whole number from 1']);
    else total += n.n;
    const key = `${n.of}:${many ? n.label : n.value}`;
    if (seen.has(key)) out.push([`[${i}]`, `${many ? n.label : n.value} is needed twice: say it once, with how many`]);
    seen.add(key);
  });
  if (each && total > each) out.push(['', `The needs add up to ${total}, more than a team of ${each}`]);
  return out;
}

/**
 * Step 2.4 (docs/PLAN-sports-ready.md): a draft's injured reserve (get.ir), as [[at, problem]]: { n: 1 to MAX_IR places, takes: the
 * injury codes a roster lists that can sit there (each once: IR, O, PUP, IL10), healthy?: blocks | stays }. A team scored by a
 * lineup, best ball or its whole team: someone there counts nowhere.
 */
function irProblems(ir, s) {
  if (!isObj(ir)) return [['', 'IR is { n, takes, healthy }']];
  const out = [];
  for (const k of Object.keys(ir)) if (!['n', 'takes', 'healthy'].includes(k)) out.push([`.${k}`, `IR takes n, takes and healthy, not ${k}`]);
  if (!(isInt(ir.n, 1) && ir.n <= MAX_IR)) out.push(['.n', `IR holds 1 to ${MAX_IR}`]);
  if (!(Array.isArray(ir.takes) && ir.takes.length && ir.takes.every((v) => typeof v === 'string' && /^[A-Z][A-Z0-9-]{0,9}$/.test(v)) && new Set(ir.takes).size === ir.takes.length)) out.push(['.takes', 'IR takes one or more injury codes, each once (IR, O, PUP)']);
  if (ir.healthy !== undefined && !IR_HEALTHY.includes(ir.healthy)) out.push(['.healthy', 'Someone healthy on IR blocks their seat’s adds, or stays']);
  if (!['start', 'best', 'all'].includes(countKind(s.count))) out.push(['', 'IR goes with a team that counts: a lineup, best ball or the whole team']);
  return out;
}

/**
 * A draft's prices (A10 part 3b: get.budget), as [[at, problem]]: { total: 1 to MAX_BUDGET (everyone's), floor: 0 or more (the
 * lowest price, or bid), and an auction's fallback: fill | short, or a salary cap's ceiling (the highest price: from the lowest
 * to the budget) and gone: zero | last }. Everyone can afford a team at the lowest price (total at least floor × each). A salary
 * cap's prices are each castaway's points so far by the game's own rules, so it goes with a draft scored by moments (scored by
 * place, everyone still in has the same points, and nothing would cost more). Any draft order but an auction is a cap.
 * A10 part 3c: trade { fee: 0 to the budget } makes it a stock market (buying and selling each week at the data's prices, a cap's
 * or, after an auction, the same prices: so an auction that trades has a ceiling and gone too), scored by moments; left (what the
 * draft's money left over does): cash (to trade with) or lost, only where it trades, or bids (a budget to bid on waivers with:
 * no step yet, specWaitsFor).
 */
function budgetProblems(b, s) {
  if (!isObj(b)) return [['', 'A budget is { total, floor, ceiling, gone } (a salary cap) or { total, floor, fallback } (an auction), with trade to buy and sell each week']];
  const out = [];
  const auction = s.get.order === 'auction';
  const trade = b.trade !== undefined;
  const each = isInt(s.get.each, 1) ? s.get.each : null;
  if (!(isInt(b.total, 1) && b.total <= MAX_BUDGET)) out.push(['.total', `Everyone's budget is 1 to ${MAX_BUDGET}`]);
  if (!isInt(b.floor, 0)) out.push(['.floor', 'The lowest price is 0 or more']);
  else if (isInt(b.total, 1) && each !== null && b.floor * each > b.total) out.push(['.floor', `${each} at the lowest price, ${b.floor} each, is more than the budget: nobody could fill a team`]);
  if (auction) {
    if (!trade && b.ceiling !== undefined) out.push(['.ceiling', "An auction's prices are its bids: no highest price (a bid is up to what you can spend)"]);
    if (!trade && b.gone !== undefined) out.push(['.gone', "What someone gone home counts for is a salary cap's (an auction's prices are what was paid)"]);
    if (own(VOCAB['get.budget.fallback'], b.fallback) === undefined) out.push(['.fallback', "A team the bids didn't fill is filled from what's left at the lowest price, or left short: fill, or short"]);
  } else if (b.fallback !== undefined) out.push(['.fallback', "Filling a team the bids didn't is an auction's (a salary cap's draft picks every place)"]);
  if (!auction || trade) {
    if (!(isInt(b.ceiling, 0) && (!isInt(b.floor, 0) || b.ceiling >= b.floor) && (!isInt(b.total, 1) || b.ceiling <= b.total)) && (b.ceiling !== undefined || each !== null)) {
      out.push(['.ceiling', 'The highest price is from the lowest to the budget']);
    }
    if (own(VOCAB['get.budget.gone'], b.gone) === undefined) out.push(['.gone', trade ? 'Someone gone home sells for nothing, or the price they went home at: zero, or last' : 'Someone gone home counts against the cap as nothing, or the price they went home at: zero, or last']);
    if (!(isObj(s.score) && s.score.by === 'moments')) out.push(['', trade ? "A stock market's prices are each castaway's points so far by the game's rules: a draft scored by moments (scored by place, everyone still in has the same points, so nothing would cost more)" : "A salary cap's prices are each castaway's points so far by the game's rules: a draft scored by moments (scored by place, everyone still in has the same points, so nothing would cost more)"]);
  }
  if (trade) {
    if (!isObj(b.trade)) out.push(['.trade', 'Trading is { fee }: what each trade costs, 0 for nothing']);
    else if (!(isInt(b.trade.fee, 0) && (!isInt(b.total, 1) || b.trade.fee <= b.total))) out.push(['.trade.fee', 'A trade costs 0 to the budget']);
    // Before anyone's scored everyone costs the middle price, so a team drafted then (every game made before its premiere) costs
    // that many times it: within the budget, or everyone would start with less than nothing to trade with (an auction's bids
    // are its own).
    if (!auction && isInt(b.total, 1) && isInt(b.floor, 0) && isInt(b.ceiling, 0) && each !== null) {
      const middle = Math.round((b.floor + b.ceiling) / 2);
      if (middle * each > b.total) out.push(['.ceiling', `Before anyone's scored everyone costs ${middle}, so a team of ${each} would cost ${middle * each}, more than the ${b.total} everyone has: a highest price of at most ${ceilingFor(b.total, each, b.floor)} fits`]);
    }
  }
  if (b.holds !== undefined) out.push(...holdsProblems(b, s));
  if (b.left !== undefined) {
    if (own(VOCAB['get.budget.left'], b.left) === undefined) out.push(['.left', "The draft's money left over is cash to trade with, lost, or a budget to bid on waivers with: cash, lost or bids"]);
    else if (b.left === 'cash' && !trade) out.push(['.left', "The draft's money left over is cash to trade with only where the game trades: without trading it's worth nothing after the draft (lost)"]);
  }
  return out;
}

/**
 * What holds in a budget (get.budget.holds), as [[at, problem]]. Paid: three people for $100, and what you paid is what they cost for as long as they're yours.
 * It's one plain rule, so it goes with a team anybody can pick for themselves (shared, picked in private), of two to five, everybody priced so that a team
 * costs what there is before anybody's scored, and whoever goes home always replaced.
 */
function holdsProblems(b, s) {
  if (own(VOCAB['get.budget.holds'], b.holds) === undefined) return [['.holds', "What counts against the budget is today's price, or what was paid for as long as they're yours: now, or paid"]];
  if (b.holds !== 'paid') return [];
  if (isObj(s.score) && s.score.by !== 'moments') return [['.holds', "What was paid holds in a game scored by what happens on a show: a sport's has its own budget"]];
  if (s.get.order === 'auction' || b.trade !== undefined) return [['.holds', 'What was paid holds in a budget that neither trades nor is bid: leave it out']];
  const out = [], g = s.get, each = isInt(g.each, 1) ? g.each : null;
  if (g.own !== 'shared' || g.order !== 'blind') out.push(['.holds', 'Where what you paid holds, everybody picks their own team, and two of you can have the same person: shared, in private (blind)']);
  if (each !== null && !(each >= PAID_EACH.min && each <= PAID_EACH.max)) out.push(['.holds', `Where what you paid holds, a team is ${PAID_EACH.min} to ${PAID_EACH.max}`]);
  if (b.gone !== undefined && b.gone !== CAP.gone) out.push(['.gone', 'What you paid comes back whole when somebody goes home: zero, or leave it out']);
  if (b.left !== undefined && b.left !== 'lost') out.push(['.left', "What you don't spend is still yours to spend after any episode, and is never points: leave it out"]);
  for (const [k, what] of [['keep', 'keepers'], ['across', 'a team spread across groups'], ['needs', 'what a team needs'], ['groups', 'group slots'], ['ir', 'IR']]) if (g[k] !== undefined && g[k] !== null) out.push(['.holds', `Where what you paid holds, there's no room for ${what}: anybody can have anybody they can pay for`]);
  if (isInt(b.total, 1) && isInt(b.floor, 0) && isInt(b.ceiling, 0) && each !== null) {
    const middle = Math.round((b.floor + b.ceiling) / 2);
    if (middle * each > b.total) out.push(['.ceiling', `Before anyone's scored everyone costs ${middle}, so a team of ${each} would cost ${middle * each}, more than the ${b.total} everyone has: a highest price of at most ${ceilingFor(b.total, each, b.floor)} fits`]);
  }
  const w = isObj(s.extras) && isObj(s.extras.waivers) ? s.extras.waivers : null;
  if (w && (w.replace !== 'always' || w.from !== undefined)) out.push(['.holds', "Where what you paid holds, whoever goes home is always replaced, from the start"]);
  return out;
}

/**
 * Keepers across seasons (A10 part 4: get.keep), as [[at, problem]]: { each: 1 to the team's size, from: the game it continues
 * (a league id: which ones are the couch's is the data rule's, settleProblems with ctx.games), cost: place | round (a snake's
 * only: the draft taken in turns has rounds) | price (a budget the data prices: a salary cap or a stock market; an auction's
 * prices are its bids), fallback: best | none }. Who is back is the data's (the new season's cast), never a name typed here.
 */
function keepProblems(k, s) {
  if (!isObj(k)) return [['', 'Keepers are { each, from, cost, fallback }']];
  const out = [];
  const each = isInt(s.get.each, 1) ? s.get.each : null;
  if (!(isInt(k.each, 1) && (each === null || k.each <= each))) out.push(['.each', each === null ? 'Keep 1 or more each' : `Keep 1 to ${each} each: a keeper takes a place on a team of ${each}`]);
  if (!(typeof k.from === 'string' && k.from.trim() && k.from.length <= 100)) out.push(['.from', "Keepers come from last season's game: from names it"]);
  if (own(VOCAB['get.keep.cost'], k.cost) === undefined) out.push(['.cost', 'A keeper costs a place on your team, one of your earliest rounds, or their price: place, round or price']);
  else if (k.cost === 'round' && s.get.order !== 'snake') out.push(['.cost', 'A keeper costs a round only in a draft taken in turns (a snake): elsewhere it costs a place']);
  else if (k.cost === 'price') {
    const b = budgetParts(s);
    if (!b || b.ceiling === undefined) out.push(['.cost', "A keeper's price comes from the data's prices: a salary cap or a stock market (an auction's prices are its bids)"]);
  }
  if (own(VOCAB['get.keep.fallback'], k.fallback) === undefined) out.push(['.fallback', 'Someone who names no keepers by the draft keeps their best who are back, or nobody: best, or none']);
  return out;
}

/** Which ways out a game counts (score.ways, settle.ways): the exits' own names, each once; the words when it isn't that. */
const waysList = (v) => Array.isArray(v) && v.length > 0 && v.length <= 12 && v.every((x) => typeof x === 'string' && x.length > 0 && x.length <= 60) && new Set(v).size === v.length;
const WAYS_SHAPE = "Which ways out count: the show's own names for them";
/** Ways out this show can't settle a game by (ctx.ways, where the reader said them): each its own words. */
function wayProblem(ways, ctx) {
  if (!waysList(ways) || !Array.isArray(ctx.ways)) return [];
  const known = new Set(ctx.ways.flatMap((w) => (isObj(w) && Array.isArray(w.exits) ? w.exits : [])));
  const odd = ways.filter((x) => !known.has(x));
  return odd.length ? [known.size ? `"${odd[0]}" isn't one of the ways this show sends someone home: ${[...known].join(', ')}` : 'This show sends people home one way, so there are no ways out to choose'] : [];
}
/** A pool's ways out (score.ways), or null: anyone who leaves. */
const poolWays = (s) => (isObj(s) && isObj(s.score) && s.score.by === 'survive' && s.score.means !== 'scores' && waysList(s.score.ways) ? s.score.ways : null);

/**
 * A pool's lives, buyback and mulligans (A10 part 2: score.lives, .buyback, .mulligans), as [[at, problem]]: lives 1 to
 * MAX_LIVES; mulligans 1 to MAX_MULLIGANS; a buyback { times: 1 to MAX_BUYBACKS, before: { phase: id } | { episode: n } | null
 * (any time), cost: 0 to MAX_BUYBACK_COST points } only with lives (nobody's out without them). A new game's buyback before an
 * episode is after its first, or nobody could ever use it (a league's own keeps what it plays). Which phases there are is the
 * data rule's (settleProblems).
 */
function poolProblems(score, s, league) {
  const out = [];
  // docs/PLAN-at-risk.md: only some ways out, a pool that stays in's.
  if (score.ways !== undefined) {
    if (score.means === 'scores') out.push(['.ways', 'A pick that survives by scoring counts no ways out']);
    else if (!waysList(score.ways)) out.push(['.ways', WAYS_SHAPE]);
  }
  if (score.lives !== undefined && !(isInt(score.lives, 1) && score.lives <= MAX_LIVES)) out.push(['.lives', `A pool has 1 to ${MAX_LIVES} lives`]);
  if (score.mulligans !== undefined && !(isInt(score.mulligans, 1) && score.mulligans <= MAX_MULLIGANS)) out.push(['.mulligans', `A pool forgives 1 to ${MAX_MULLIGANS} wrong picks`]);
  // C2 part 4b: ranked by its points (or head to head on them), a wrong pick costs nothing a mulligan could forgive (no streak
  // counts, no life is lost), and a right pick worth nothing would score nobody anything.
  if (isObj(s.rank) && (s.rank.by === 'total' || s.rank.by === 'matchups' || s.rank.by === 'weeks')) {
    if (score.mulligans !== undefined) out.push(['.mulligans', 'Ranked by its points, a wrong pick costs nothing to forgive: mulligans are for a pool ranked by its streak or last one standing']);
    if (isNum(score.points) && score.points === 0) out.push(['.points', 'Ranked by its points, a right pick is worth more than 0']);
  }
  const b = score.buyback;
  if (b === undefined) return out;
  if (!isObj(b)) return [...out, ['.buyback', 'A buyback is { times, before, cost }']];
  if (score.lives === undefined) out.push(['.buyback', "A buyback brings someone back who's out: a pool with lives"]);
  if (!(isInt(b.times, 1) && b.times <= MAX_BUYBACKS)) out.push(['.buyback.times', `Someone can buy back 1 to ${MAX_BUYBACKS} times`]);
  if (!(isNum(b.cost) && b.cost >= 0 && b.cost <= MAX_BUYBACK_COST)) out.push(['.buyback.cost', `A buyback costs 0 to ${MAX_BUYBACK_COST} points`]);
  const before = b.before;
  if (before !== null) {
    const keys = isObj(before) ? Object.keys(before) : [];
    if (keys.length !== 1 || !['phase', 'episode'].includes(keys[0])) out.push(['.buyback.before', 'Until when: { phase: id } or { episode: n } (someone out before it can buy back), or null for any time']);
    else if (keys[0] === 'phase' && !(typeof before.phase === 'string' && before.phase)) out.push(['.buyback.before.phase', 'Which phase of the season']);
    else if (keys[0] === 'episode' && !isInt(before.episode, 2)) out.push(['.buyback.before.episode', 'Before an episode number, 2 or later']);
    else if (keys[0] === 'episode' && !league && isObj(s.span)) {
      const first = spanStart(s.span);
      if (first !== null && before.episode <= first) out.push(['.buyback.before.episode', "It's before the game's first episode, so nobody could buy back"]);
    }
  }
  return out;
}

/**
 * A draft's race and cuts (A11 part 1: rank.race, rank.cut), as [[at, problem]]. A race { to: 1 to MAX_RACE points }; cuts a list
 * of 1 to MAX_CUTS, each { at: { every: 1 to MAX_WINDOW } | { episode: n } | { phase: id }, out: 1 to MAX_CUT_OUT | 'half', tie:
 * keep | all, quiet: cut | skip }, ranked last one standing. Both beside a draft (Outlast, a lineup, best ball): a game of
 * questions' come with A11 part 2b; a pool knocks players out with its lives (A10 part 2). A new game's cut at an episode is one
 * it plays, before its last (a league's own
 * keeps what it plays, as a span changes); a cut at the phase the game starts at has nobody to cut. Which phases there are is
 * the data rule's (settleProblems).
 */
function knockoutProblems(rank, s, league) {
  const out = [];
  // A11 part 2b: a game of questions' too, on its answers' points.
  const draft = (isObj(s.get) && s.get.by === 'draft') || questionsGame(s);
  if (rank.race !== undefined) {
    if (!(isObj(rank.race) && isInt(rank.race.to, 1) && rank.race.to <= MAX_RACE)) out.push(['.race', `A race is { to: 1 to ${MAX_RACE} points }: the first there wins`]);
    else if (!draft) out.push(['.race', "A race is a draft's or a game of questions': whoever's points get there first"]);
    else if (rank.by !== 'total' && rank.by !== 'standing') out.push(['.race', 'A race is won on points: it ranks by the total, or last one standing']);
  }
  if (rank.cut === undefined) return out;
  const list = rank.cut;
  if (!Array.isArray(list) || !list.length || list.length > MAX_CUTS) return [...out, ['.cut', `Players knocked out is a list of 1 to ${MAX_CUTS} cuts`]];
  if (!draft) out.push(['.cut', isPool(s) ? "A pool knocks players out with its lives (a wrong pick costs one, and at none you're out): score.lives" : "Knocking players out by their points is a draft's or a game of questions'"]);
  else if (rank.by !== 'standing') out.push(['.by', "A game that knocks players out ranks last one standing: whoever's still in, then whoever went out last"]);
  const first = isObj(s.span) ? spanStart(s.span) : null;
  const last = isObj(s.span) ? spanEnd(s.span) : null;
  list.forEach((c, i) => {
    const at = `.cut[${i}]`;
    if (!isObj(c)) return out.push([at, 'Each cut is { at, out, tie, quiet }']);
    const keys = isObj(c.at) ? Object.keys(c.at) : [];
    if (keys.length !== 1 || !CUT_AT.includes(keys[0])) out.push([`${at}.at`, 'When: { every: n } (every n episodes, by the points over them), { episode: n } or { phase: id } (by the total)']);
    else if (keys[0] === 'every' && !(isInt(c.at.every, 1) && c.at.every <= MAX_WINDOW)) out.push([`${at}.at.every`, `Every 1 to ${MAX_WINDOW} episodes`]);
    else if (keys[0] === 'episode' && !isInt(c.at.episode, 1)) out.push([`${at}.at.episode`, 'After an episode number, 1 or later']);
    else if (keys[0] === 'phase' && !(typeof c.at.phase === 'string' && c.at.phase)) out.push([`${at}.at.phase`, 'Before which phase of the season']);
    else if (keys[0] === 'phase' && spanPhase(s.span) === c.at.phase) out.push([`${at}.at.phase`, 'The game starts at that phase, so nobody has played yet to cut']);
    else if (keys[0] === 'episode' && !league && ((first !== null && c.at.episode < first) || (last !== null && c.at.episode >= last))) {
      out.push([`${at}.at.episode`, "It's not one of the game's episodes before its last, so the cut would never matter"]);
    }
    if (!(c.out === 'half' || (isInt(c.out, 1) && c.out <= MAX_CUT_OUT))) out.push([`${at}.out`, `How many go: 1 to ${MAX_CUT_OUT}, or 'half' (the bottom half)`]);
    if (own(VOCAB['rank.cut.tie'], c.tie) === undefined) out.push([`${at}.tie`, 'A tie at the line: keep (nobody tied there goes) or all (they all go, never everyone left)']);
    if (own(VOCAB['rank.cut.quiet'], c.quiet) === undefined) out.push([`${at}.quiet`, 'A night nobody goes home: cut (like any other) or skip (no cut that night)']);
  });
  return out;
}

/**
 * Last one standing's end (A11 part 2: rank.oneLeft, rank.allOut), as [[at, problem]]. oneLeft ends | plays, beside last one
 * standing: a pool with lives or a draft that cuts. allOut points | share | back, a pool's with lives ranked last one standing:
 * a wrong pick can send everyone left at once, where a draft's cut never takes everyone.
 */
function endProblems(rank, s) {
  const out = [];
  // A11 part 2b: a game of questions with lives is like a pool with them (a wrong answer can send everyone left at once); one
  // that cuts, like a draft that does.
  const pool = (isObj(s.get) && s.get.by === 'pick' && isObj(s.score) && s.score.by === 'survive' && s.score.lives !== undefined) || (questionsGame(s) && s.score.lives !== undefined);
  const cuts = ((isObj(s.get) && s.get.by === 'draft') || questionsGame(s)) && Array.isArray(rank.cut) && rank.cut.length > 0;
  const standing = rank.by === 'standing' && (pool || cuts);
  if (rank.oneLeft !== undefined) {
    if (own(VOCAB['rank.oneLeft'], rank.oneLeft) === undefined) out.push(['.oneLeft', 'Once one of you is left: ends (the game ends there) or plays (it runs to its end)']);
    else if (!standing) out.push(['.oneLeft', 'One left is last one standing\'s: a pool with lives, or a draft or a game of questions that knocks players out, ranked by who\'s still standing']);
  }
  if (rank.allOut !== undefined) {
    if (own(VOCAB['rank.allOut'], rank.allOut) === undefined) out.push(['.allOut', 'The night everyone left goes out: points (all out, ranked by their points), share (all out, sharing the win) or back (all back in)']);
    else if (!(pool && rank.by === 'standing')) out.push(['.allOut', cuts ? "A cut never sends everyone left, so its night can't empty the game" : 'Everyone left going out at once is a pool\'s, or a game of questions\', with lives, ranked by who\'s still standing']);
  }
  return out;
}

/**
 * Lives on a game of questions' answers (A11 part 2b: score.lives, score.livesOn), as [[at, problem]]: lives 1 to MAX_LIVES (a
 * wrong answer, or none, to a question it counts costs one on a night that question is settled, and at none you're out);
 * livesOn, the questions that count (1 to MAX_QUESTIONS of the game's own, each asked each episode about it alone, so it's right or
 * wrong once that episode's results are in), else every one asked so. Weekly Calls' calls are the couch's to settle: none there.
 */
function answerLivesProblems(score, s) {
  const out = [];
  if (!questionsGame(s)) return [['.lives', "Lives ride on a game of questions' answers (Weekly Calls' calls are the couch's to settle)"]];
  const top = isObj(s.rank) && s.rank.by === 'coop' ? MAX_COOP_LIVES : MAX_LIVES;
  if (score.lives !== undefined && !(isInt(score.lives, 1) && score.lives <= top)) out.push(['.lives', `A game of questions has 1 to ${top} lives`]);
  const on = score.livesOn;
  if (on !== undefined) {
    if (score.lives === undefined) return [...out, ['.livesOn', 'Which questions cost a life is for a game with lives: score.lives']];
    if (!Array.isArray(on) || !on.length || on.length > MAX_QUESTIONS) return [...out, ['.livesOn', `The questions a wrong answer costs a life on: a list of 1 to ${MAX_QUESTIONS} of the game's question ids`]];
    on.forEach((id, i) => {
      const q = s.ask.find((x) => isObj(x) && x.id === id);
      if (!q) out.push([`.livesOn[${i}]`, `"${id}" isn't one of the game's questions`]);
      else if (on.indexOf(id) !== i) out.push([`.livesOn[${i}]`, `"${id}" is named twice`]);
      else if (!livesQuestion(q)) out.push([`.livesOn[${i}]`, "A life rides on a question asked each episode, about that episode alone: it's right or wrong once that episode's results are in"]);
      // C7: a card's lines are new each week.
      else if (!lifeRides(q)) out.push([`.livesOn[${i}]`, "A card's lines are new each week: a life rides on the game's own questions"]);
    });
  } else if (!s.ask.some(lifeRides)) {
    out.push(['.lives', 'A life rides on a question asked each episode, about that episode alone: this game asks none']);
  }
  return out;
}

/**
 * Co-op (A11 part 3: rank.by 'coop', score.saves), as [[at, problem]]: a game of questions whose lives (score.lives, as part 2b's:
 * 1 to MAX_LIVES, riding on score.livesOn or every question asked each episode about it alone) are the couch's together, a night
 * costing them one unless enough of the couch saw it coming (score.saves: one | most | all, else COOP); won by all with a life left
 * at its end, lost by all at none. Only a game of questions plays it for now (a pool's or a draft's co-op isn't built). It knocks
 * nobody out, so a race, a cut, oneLeft and allOut are refused where they're checked (knockoutProblems, endProblems).
 */
function coopProblems(score, rank, s) {
  const out = [];
  if (rank.by === 'coop') {
    if (!questionsGame(s)) out.push(['rank.by', 'Co-op is a game of questions for now: the couch answers, together against the show']);
    else if (score.lives === undefined) out.push(['score.lives', "Co-op needs lives: they're the couch's together, and at none you've all lost"]);
  }
  if (score.saves !== undefined) {
    if (rank.by !== 'coop') out.push(['score.saves', "Who saves a night is co-op's: rank.by 'coop'"]);
    else if (own(VOCAB['score.saves'], score.saves) === undefined) out.push(['score.saves', 'A night costs the couch nothing when one of you saw it coming (one), a third (third), most of those who answered (most) or all of them (all)']);
  }
  return out;
}

/**
 * L1 part 4a: a stats score's keys against the sport (the data-can-settle rule), as [[at, problem]]: every stat one of the sport's
 * (ctx.stats: { key, place? }, the Sport's specStats), a place one only by place, a position group one of the sport's (ctx.positions:
 * [{ key }]), a bout's format one its bouts are scheduled for (ctx.formats: [{ key: '5' }]; a sport without bouts has none).
 */
function statScoreSettles(score, ctx, stats) {
  const out = [];
  const places = new Set((Array.isArray(ctx.stats) ? ctx.stats : []).filter((x) => isObj(x) && x.place).map((x) => x.key));
  const keysOf = (list) => new Set((Array.isArray(list) ? list : []).map((x) => String(isObj(x) ? x.key : x)));
  const groups = keysOf(ctx.positions);
  const formats = keysOf(ctx.formats);
  const none = (at, key) => out.push([at, `Nothing counts "${key}": it isn't one of the sport's stats`]);
  const counts = (at, table) => {
    for (const key of Object.keys(table)) {
      if (!stats.has(key)) none(`${at}.${key}`, key);
      else if (places.has(key)) out.push([`${at}.${key}`, `${key} is a place: score it by place (byPlace)`]);
    }
  };
  if (pointsMap(score.points)) counts('score.points', score.points);
  if (isObj(score.byPosition)) for (const [key, by] of Object.entries(score.byPosition)) {
    if (!stats.has(key)) none(`score.byPosition.${key}`, key);
    else if (places.has(key)) out.push([`score.byPosition.${key}`, `${key} is a place: score it by place (byPlace)`]);
    if (isObj(by)) for (const g of Object.keys(by)) if (!groups.has(g)) out.push([`score.byPosition.${key}.${g}`, groups.size ? `"${g}" isn't one of the sport's positions: ${[...groups].join(', ')}` : "The sport's players have no positions to score by"]);
  }
  if (isObj(score.byPlace)) for (const key of Object.keys(score.byPlace)) {
    if (!stats.has(key)) none(`score.byPlace.${key}`, key);
    else if (!places.has(key)) out.push([`score.byPlace.${key}`, `${key} isn't a place: score it in points`]);
  }
  if (isObj(score.byFormat)) for (const [f, table] of Object.entries(score.byFormat)) {
    if (!formats.has(f)) out.push([`score.byFormat.${f}`, formats.size ? `A bout here is scheduled for ${[...formats].join(' or ')}` : 'Only a bout has a format to score by']);
    if (pointsMap(table)) counts(`score.byFormat.${f}`, table);
  }
  // L4 part 1b: a category is one of the stats a categories game can name (ctx.categories: a rate's too), never a place.
  if (Array.isArray(score.categories)) {
    const named = keysOf(ctx.categories);
    score.categories.forEach((key, i) => {
      if (typeof key !== 'string') return;
      if (places.has(key)) out.push([`score.categories[${i}]`, `${key} is a place: a place is scored by place, never added up or compared over a window`]);
      else if (!named.has(key)) none(`score.categories[${i}]`, key);
    });
  }
  return out;
}

/**
 * Head to head (A11 part 4: rank.by 'matchups', rank.playoffs, rank.odd, rank.quiet), as [[at, problem]]. A draft's (Outlast, a
 * lineup, best ball: each episode's points by its own scoring) and a game of questions' (part 4b: each episode's points what its
 * answers settled by then add); a pool's picks don't score an episode against someone, and Weekly Calls' calls are counted outside
 * the game. Nobody races, is cut or loses a life beside it (knockoutProblems, endProblems and the lives' rank refuse a race, cuts,
 * oneLeft, allOut and lives, which rank by the total or last one standing; co-op is a rank of its own). The playoffs: null (none),
 * or { teams: 2 to MAX_PLAYOFF_TEAMS,
 * from? }, a round an episode over the game's last episodes (or from `from`), leaving at least one episode of matchups before them.
 * `league`: a league's own keeps what it plays (a span changed under its playoffs moves them, as the engine reads it).
 */
const PLAYOFFS_AT_PHASE = 'Playoffs need a set last episode: this ends when a phase starts, so a week already played could become its final. End it at an episode, or put the playoffs in the last stage';
function matchupProblems(rank, s, league) {
  const out = [];
  // L4 part 1b: head to head by categories is head to head too (its playoffs, odd one out and quiet week).
  const on = rank.by === 'matchups' || rank.by === 'categories';
  // C2 part 4b: a pool's too, on what each episode's pick earned, with no lives (they knock players out).
  if (on && !(isObj(s.get) && s.get.by === 'draft') && !questionsGame(s) && !(isPool(s) && s.score.lives === undefined) && !momentsPick(s)) {
    const why = isPool(s)
      ? POOL_LIVES
      : Array.isArray(s.ask) && callsAsk(s.ask)
        ? "Weekly Calls' calls are counted outside the game: head to head is a draft's, a game of questions' or a pool's"
        : "Head to head plays each episode's points against someone's: a draft's (Outlast, a lineup, best ball), a game of questions' or a pool's";
    out.push(['rank.by', why]);
  }
  const p = rank.playoffs;
  if (p !== undefined && p !== null) {
    if (!on) out.push(['rank.playoffs', "Playoffs are head to head's: rank.by 'matchups' (or 'categories')"]);
    else if (!isObj(p) || !(isInt(p.teams, 2) && p.teams <= MAX_PLAYOFF_TEAMS)) out.push(['rank.playoffs.teams', `The playoffs take the top 2 to ${MAX_PLAYOFF_TEAMS} of you`]);
    else if (spanEndPhase(s.span)) {
      // BACKLOG 82 (the user's decision, 2026-11-14): a game that ends when a phase starts doesn't know its last episode until that
      // episode's results confirm it, so a week everyone played as an ordinary matchup would become its final after the fact. A
      // matchup is never rewritten into a final: playoffs need an end known ahead (an episode, or the season's end).
      out.push(['rank.playoffs', PLAYOFFS_AT_PHASE]);
    } else {
      const rounds = playoffRounds(p.teams);
      const first = isObj(s.span) ? spanStart(s.span) : null;
      const last = isObj(s.span) ? spanEnd(s.span) : null;
      const word = `${rounds} ${rounds === 1 ? 'round' : 'rounds'}`;
      if (p.from !== undefined) {
        if (!isInt(p.from, 1)) out.push(['rank.playoffs.from', 'The playoffs start at an episode number, 1 or later (left out: the game\'s last episodes)']);
        else if (!league && first !== null && p.from <= first) out.push(['rank.playoffs.from', "The playoffs come after at least one episode of matchups: from the one after the game's first"]);
        else if (!league && last !== null && p.from + rounds - 1 !== last) {
          // The game ends with its final: a span's end says where that is, so `from` has to agree with it.
          out.push(['rank.playoffs.from', `The playoffs' ${word}, one an episode, ${p.from + rounds - 1 > last ? 'run past' : 'end before'} the game's last episode (${last}): from ${last - rounds + 1}, or leave it out`]);
        }
      } else if (!league && first !== null && last !== null && last - rounds + 1 <= first) {
        out.push(['rank.playoffs', `The game is too short for ${word} of playoffs, one an episode, after at least one episode of matchups`]);
      }
    }
  }
  if (rank.odd !== undefined) {
    if (!on) out.push(['rank.odd', "An odd one out is head to head's: rank.by 'matchups' (or 'categories')"]);
    else if (own(VOCAB['rank.odd'], rank.odd) === undefined) out.push(['rank.odd', 'With an odd number of you, whoever has no opponent plays the median of everyone else (median) or sits it out (bye)']);
  }
  if (rank.quiet !== undefined) {
    if (!on) out.push(['rank.quiet', "A night nobody scores is head to head's: rank.by 'matchups' (or 'categories')"]);
    else if (own(VOCAB['rank.quiet'], rank.quiet) === undefined) out.push(['rank.quiet', 'A night nobody scores counts for nobody (skip) or ties everyone (tie)']);
  }
  if (rank.tie !== undefined) {
    // By categories, a level week is its own (most of them each, or a category tied): nobody's points settle it.
    if (rank.by !== 'matchups' || categoriesOf(s)) out.push(['rank.tie', "How a tie is settled is head to head's on points: rank.by 'matchups'"]);
    else if (own(VOCAB['rank.tie'], rank.tie) === undefined) out.push(['rank.tie', 'A tie is half a win each (half) or goes to whoever has more points this season (season)']);
  }
  return out;
}

/**
 * C5: weeks won (rank.by 'weeks', rank.ties), as [[at, problem]]: each episode whoever scored the most wins the week, the season by
 * weeks won, then the points. Wherever head to head plays (perEpisode: a draft's, a game of questions', a pool's by its points, a
 * pick scored by what they do), with nobody racing, cut or losing a life beside it (the same refusals as head to head's: the knockouts,
 * the end and the lives check their own). ties: all | split | none, only beside it.
 */
function weekProblems(rank, s) {
  const out = [];
  const on = rank.by === 'weeks';
  if (on && isObj(s.get) && !perEpisode(s)) {
    const why = isPool(s)
      ? POOL_LIVES
      : Array.isArray(s.ask) && callsAsk(s.ask)
        ? "Weekly Calls' calls are counted outside the game: weeks won is a draft's, a game of questions', a pool's or a pick's"
        : s.get.by === 'card'
          ? "Bingo lines are counted outside the game: weeks won is a draft's, a game of questions', a pool's or a pick's"
          : "Weeks won plays each episode's points against everyone's: a draft's, a game of questions', a pool's or a pick's";
    out.push(['rank.by', why]);
  }
  if (on && isObj(s.rank) && (s.rank.race !== undefined || (Array.isArray(s.rank.cut) && s.rank.cut.length > 0))) {
    out.push(['rank.by', "Weeks won ranks by the weeks each of you won: a race, or players knocked out, rank by the points or last one standing"]);
  }
  if (rank.ties !== undefined) {
    if (!on) out.push(['rank.ties', "A week two of you top is weeks won's: rank.by 'weeks'"]);
    else if (own(VOCAB['rank.ties'], rank.ties) === undefined) out.push(['rank.ties', 'A week two or more of you top: all (each of you wins it), split (you share one) or none (nobody does)']);
  }
  return out;
}

/**
 * C5: only these moments count (score.only) and hits counted (score.hits), a game scored by moments', as [[at, problem]]. only: a
 * list of 1 to MAX_ONLY moment ids, none twice (with ctx, each one the show's: settleProblems); every other moment scores nothing.
 * hits: every | pick | objective, each moment that counts an objective hit, worth 1. Counting each
 * objective once for you however many of yours hit it ('objective') sums across your holdings, so it can't go beside what scores a
 * holding on its own: a captain, best ball's best few, a multiplier on how a holding joined. Neither it nor 'pick' goes beside group
 * slots (a slot's group scores its members' moments every time they happen: Seq.groupRaw).
 */
function countProblems(score, s) {
  const out = [];
  // C7: only the card's moments each week ('card'), the card's own list checked as a card (cardProblems).
  if (onlyCard(score)) {
    if (!isObj(s.card)) out.push(['.only', "Only the card's moments count each week: give the game a card, { from: 'moments', each, of }"]);
  } else if (score.only !== undefined) {
    const list = Array.isArray(score.only) ? score.only : null;
    if (!list || !list.length || list.length > MAX_ONLY || !list.every((id) => typeof id === 'string' && id)) out.push(['.only', `Only these moments count: a list of 1 to ${MAX_ONLY} of the show's moments`]);
    else if (new Set(list).size !== list.length) out.push(['.only', 'A moment is named twice']);
  }
  if (score.hits !== undefined) {
    if (own(VOCAB['score.hits'], score.hits) === undefined) out.push(['.hits', 'Hits count every time (every), each objective once for each of yours that hit it (pick), or each objective once for you (objective)']);
    else if (score.hits !== 'every' && isObj(s.get) && isObj(s.get.groups)) out.push(['.hits', "A group slot's group scores its members' moments every time they happen: count every hit beside group slots"]);
    else if (score.hits === 'objective') {
      if (score.captain !== undefined) out.push(['.hits', "Each objective once for you counts across your team, so a captain's points can't multiply one of them: count hits per pick"]);
      else if (countKind(s.count) === 'best') out.push(['.hits', "Each objective once for you counts across your team, not each of your best few: count hits per pick"]);
      else if (score.multiply !== undefined) out.push(['.hits', 'Each objective once for you counts across your team, so how one of them joined it can\'t multiply it: count hits per pick']);
    }
  }
  return out;
}

/**
 * Teams of players (A11 part 5: rank.teams), as [[at, problem]]: { of: 2 to MAX_PLAYER_TEAMS, made: draw | choose, score: sum |
 * mean, unplaced: smallest | none, names?: one a team at most, each 1 to MAX_TEAM_NAME characters, none twice }. Part 5c: teams that
 * follow the show's own groups (made 'group') are refused: a team of players is the couch's own and lasts the game, while the show's
 * groups end at a swap, a merge or a re-pairing (F1: on The Challenge 41's rotating pairs and all of 39, every episode), so a team
 * tied to one would end with it; what rides the show's groups is a group slot (A10), a group question each episode (A6) and A12's
 * stages.
 * Each of you still plays your own game (your own draft, your own answers) and your points go to your team: a draft's (Outlast, a
 * lineup, best ball) or a game of questions', ranked by the teams' points or head to head between the teams (its playoffs take
 * teams). A pool's longest streak is one person's; Weekly Calls' and Weekly Bingo's points are counted outside the game; last one
 * standing, a race and co-op aren't built with teams; a stock market's worth isn't. With ctx, the couch needs someone for each
 * team (settleProblems).
 */
function teamProblems(rank, s) {
  const t = rank.teams;
  if (!isObj(t)) return [['rank.teams', 'Teams of players are { of, made, score, unplaced, names }']];
  const out = [];
  const one = (key, v) => own(VOCAB[key], v) !== undefined;
  if (!(isInt(t.of, 2) && t.of <= MAX_PLAYER_TEAMS)) out.push(['rank.teams.of', `The couch splits into 2 to ${MAX_PLAYER_TEAMS} teams`]);
  if (t.made === 'group') out.push(['rank.teams.made', "Teams of players are the couch's own and last the game, while the show's groups end at a swap, a merge or a re-pairing: to ride the show's groups, give each of you a group slot (a pair or team you ride while it lasts), or ask which group wins each episode"]);
  else if (t.made !== undefined && !one('rank.teams.made', t.made)) out.push(['rank.teams.made', "How the teams are made: draw (at random at the game's start) or choose (each of you picks one before it)"]);
  if (t.score !== undefined && !one('rank.teams.score', t.score)) out.push(['rank.teams.score', "A team's points are its members': their sum, or their mean (fair however big each team is)"]);
  if (t.unplaced !== undefined && !one('rank.teams.unplaced', t.unplaced)) out.push(['rank.teams.unplaced', 'Someone on no team when they start counting (a late joiner, someone who didn\'t choose): onto the smallest team, or onto none']);
  if (t.names !== undefined) {
    const n = isInt(t.of, 2) ? t.of : MAX_PLAYER_TEAMS;
    const names = Array.isArray(t.names) ? t.names : null;
    if (!names || names.length > n || !names.every((x) => typeof x === 'string' && x.trim() && x.trim().length <= MAX_TEAM_NAME)) out.push(['rank.teams.names', `The teams' names: a list of up to ${n}, each 1 to ${MAX_TEAM_NAME} characters`]);
    else if (new Set(names.map((x) => x.trim().toLowerCase())).size !== names.length) out.push(['rank.teams.names', 'Two teams have the same name']);
  }
  const get = isObj(s.get) ? s.get : {};
  const draft = get.by === 'draft';
  const cuts = Array.isArray(rank.cut) && rank.cut.length > 0;
  // C5: weeks won between the teams, wherever head to head between them plays.
  const h2h = rank.by === 'matchups' || rank.by === 'weeks';
  if (isPool(s)) {
    // C2 part 4b: a pool's teams, on its points or head to head (its series of totals, from its picks).
    if (s.score.lives !== undefined && (rank.by === 'total' || h2h)) out.push(['rank.teams', POOL_LIVES]);
    else if (rank.by !== 'total' && !h2h) out.push(['rank.teams', "A pool's streak, and who's still standing, are each of you's own: teams of players rank a pool by its points (total), head to head (matchups) or weeks won"]);
  } else if (momentsPick(s)) {
    // C5: a pick each episode scored by what they do, its teams on its points, head to head or weeks won.
    if (rank.by !== 'total' && !h2h) out.push(['rank.teams', 'Teams of players rank a pick scored by what they do by their points (total), head to head (matchups) or weeks won']);
  } else if (!(draft || questionsGame(s))) {
    const why = Array.isArray(s.ask) && callsAsk(s.ask)
      ? "Weekly Calls' calls are counted outside the game: teams of players play a draft, a game of questions or a pool"
      : get.by === 'card'
        ? "Bingo lines are counted outside the game: teams of players play a draft, a game of questions or a pool"
        : 'Teams of players score what each of you scores: a draft, a game of questions or a pool';
    out.push(['rank.teams', why]);
  } else if (rank.by === 'coop') {
    out.push(['rank.teams', 'Co-op is the whole couch on one side already: teams of players play against each other']);
  } else if (rank.by === 'standing' && !draft) {
    out.push(['rank.teams', "Teams knocked out are a draft's for now: a game of questions works each night's points out from who's out so far, seat by seat, so its teams rank by their points (total) or head to head (matchups)"]);
  } else if (rank.by === 'standing' && !cuts) {
    out.push(['rank.teams', 'Last team standing is knocked out by its cuts: rank.cut, on the teams\' points']);
  } else if (rank.by !== 'total' && !h2h && rank.by !== 'standing') {
    out.push(['rank.teams', 'Teams of players rank by their points (total), head to head between the teams (matchups), weeks won or last team standing (a draft\'s cuts)']);
  } else if (rank.race !== undefined && !draft) {
    out.push(['rank.teams', "A race between teams is a draft's for now: a game of questions works each night's points out from who's out so far, seat by seat"]);
  }
  // The playoffs take teams of players, not seats.
  const po = rank.by === 'matchups' && isObj(rank.playoffs) && isInt(rank.playoffs.teams, 2) ? rank.playoffs.teams : null;
  if (po !== null && isInt(t.of, 2) && po > t.of) out.push(['rank.playoffs.teams', `The playoffs take the top ${po}, and there are ${t.of} teams of players`]);
  return out;
}

/**
 * A handicap (A11 part 5b: rank.handicap), as [[at, problem]]: { points: 1 to MAX_HANDICAP, who?: new, newTo?: couch | show }: points
 * each episode the game plays for whoever it names, added to what they score: a draft's (Outlast, a lineup, best ball, an auction)
 * or a game of questions'. A pool ranks by its streak (or who's still standing), not its points; Weekly Calls' and Weekly Bingo's
 * points are counted outside the game; co-op's lives are everyone's (nobody's ahead to even out); a stock market ranked by worth
 * counts cash and the team, not points.
 */
function handicapProblems(rank, s) {
  const h = rank.handicap;
  if (!isObj(h)) return [['rank.handicap', 'A handicap is { points, who, newTo }']];
  const out = [];
  const one = (key, v) => own(VOCAB[key], v) !== undefined;
  if (!(isInt(h.points, 1) && h.points <= MAX_HANDICAP)) out.push(['rank.handicap.points', `A handicap is 1 to ${MAX_HANDICAP} points an episode`]);
  if (h.who !== undefined && !one('rank.handicap.who', h.who)) out.push(['rank.handicap.who', "Who it's for: new (newcomers, by the couch's history)"]);
  if (h.newTo !== undefined && !one('rank.handicap.newTo', h.newTo)) out.push(['rank.handicap.newTo', 'New to what: the couch (no game on it before this season) or the show (no game of it on the couch before this season)']);
  const get = isObj(s.get) ? s.get : {};
  if (isPool(s)) {
    // C2 part 4b: a pool's, ranked by its points or head to head (its series of totals); C5, weeks won too.
    if (rank.by !== 'total' && rank.by !== 'matchups' && rank.by !== 'weeks') out.push(['rank.handicap', "A pool ranked by its streak (or who's still standing) isn't ranked by points: a handicap would only break ties. Rank it by its points (total) or head to head (matchups)"]);
    else if (s.score.lives !== undefined) out.push(['rank.handicap', POOL_LIVES]);
  } else if (!(get.by === 'draft' || questionsGame(s) || momentsPick(s))) {
    const why = Array.isArray(s.ask) && callsAsk(s.ask)
      ? "Weekly Calls' calls are counted outside the game: a handicap plays a draft, a game of questions or a pool ranked by its points"
      : get.by === 'card'
        ? 'Bingo lines are counted outside the game: a handicap plays a draft, a game of questions or a pool ranked by its points'
        : 'A handicap adds to what each of you scores: a draft, a game of questions or a pool ranked by its points';
    out.push(['rank.handicap', why]);
  } else if (rank.by === 'coop') out.push(['rank.handicap', "Co-op's lives are everyone's together: nobody's ahead to even out"]);
  else if (rank.by === 'worth') out.push(['rank.handicap', "A stock market ranked by worth counts cash and your team, not points: a handicap's points wouldn't count"]);
  return out;
}

/** A pool's second pick (A10 part 2: get.second), as [[at, problem]]: { fallback: void | counts }, beside a pool whose picks
 *  stay in (a night two go home is one where two people leave; nobody goes home in a pool that scores). */
function secondPickProblems(g, s) {
  if (!isObj(g)) return [['', 'A second pick is { fallback }']];
  const out = [];
  if (own(VOCAB['get.second.fallback'], g.fallback) === undefined) out.push(['.fallback', 'On a night only one goes home, a second pick is void (no points either way) or counts like the first: void, or counts']);
  if (!(isObj(s.score) && s.score.by === 'survive' && s.score.means === 'staysIn')) out.push(['', 'A second pick counts on a night two go home: a pool whose picks stay in']);
  return out;
}

/** A draft's waivers, as WaiverLogic plays them: nothing it would quietly read as something else. */
function waiverProblems(w, s) {
  if (!isObj(w)) return [['', 'Waivers are an object']];
  const out = [];
  const roster = isInt(s.get.each, 1) ? s.get.each : null;
  const lineup = countKind(s.count) === 'start';
  if (!WAIVER_FEELS.includes(w.feel)) out.push(['.feel', `The feel is ${WAIVER_FEELS.join(', ')}`]);
  if (!REPLACE_RULES.includes(w.replace)) out.push(['.replace', `Replacements are ${REPLACE_RULES.join(', ')}`]);
  else if (w.replace === 'whenShort' && !lineup) out.push(['.replace', "Only a lineup is short: with everyone counting, a loss is replaced right away ('always')"]);
  if (w.short !== null && !(isInt(w.short, 0) && (roster === null || w.short <= roster - 1))) out.push(['.short', `Short at 0 to ${roster === null ? 'the team less one' : roster - 1} still in, or null for the recommended`]);
  const win = w.windows;
  if (!(isObj(win) && WINDOW_SCHEDULES.includes(win.schedule) && isInt(win.every, 2) && isInt(win.swaps, 0))) out.push(['.windows', 'Windows are { schedule: everyEpisode | every | manual, every: 2 or more, swaps: 0 or more }']);
  else if (roster !== null && win.swaps > roster) out.push(['.windows.swaps', `A window swaps at most the team: ${roster}`]);
  // A10 part 3c: a stock market's trades are its windows' swaps.
  else if (marketOf(s) && win.swaps === 0) out.push(['.windows.swaps', 'A stock market needs at least one trade each time (a swap)']);
  if (!WAIVER_ORDERS.includes(w.order)) out.push(['.order', `The order is ${WAIVER_ORDERS.join(', ')}`]);
  if (!WAIVER_HOURS.includes(w.hours)) out.push(['.hours', `They run ${WAIVER_HOURS.join(', ')} hours before`]);
  if (typeof w.freeAgency !== 'boolean') out.push(['.freeAgency', 'freeAgency is true or false']);
  if (typeof w.autoFill !== 'boolean') out.push(['.autoFill', 'autoFill is true or false']);
  // Waivers that start when a phase of the season does: which phase is the data rule's (settleProblems).
  if (w.from !== undefined && !(isObj(w.from) && (w.from.episode === undefined ? typeof w.from.phase === 'string' && w.from.phase : w.from.phase === undefined && isInt(w.from.episode, 1)))) out.push(['.from', 'Waivers start { phase }, when which phase of the season starts, or { episode }, after which one: or leave it out for from the start']);
  else if (isObj(w.from) && isInt(w.from.episode, 1) && isObj(s.span) && ((isInt(s.span.from, 1) && w.from.episode < s.span.from) || (isInt(s.span.to, 1) && w.from.episode >= s.span.to))) out.push(['.from.episode', `Episode ${w.from.episode} isn't one of this game's with one still to come after it`]);
  if (w.own !== undefined) waiverOwnProblems(w.own, s).forEach(([at, p]) => out.push([`.own${at}`, p]));
  // Step 2.5 (docs/PLAN-sports-ready.md, BACKLOG 219): a period every game day (claims clear that morning, free agents until its last
  // game starts), for a sport's lineup that locks at each game (its games' starts say the days), on a window every episode.
  if (w.daily !== undefined) {
    if (typeof w.daily !== 'boolean') out.push(['.daily', 'daily is true or false']);
    else if (w.daily && s.closes !== 'game') out.push(['.daily', 'Waivers every game day go with a lineup that locks at each game (closes: game)']);
    else if (w.daily && !(isObj(win) && win.schedule === 'everyEpisode')) out.push(['.daily', 'Waivers every game day run on a window every episode (its add/drops the week’s)']);
  }
  return out;
}

/**
 * C4: ownership per holding. Whom a waiver move brings in, { replace?, swap? } (a replacement for someone gone home, a swap for
 * someone still in), each exclusive (only someone on nobody's team) or shared (anyone still in who isn't yours already), each left
 * out the draft's own. A move can be shared where the draft is exclusive (the user's second game: an exclusive draft whose
 * replacements are picked as if the cast was open), never exclusive where the draft is shared (most of a shared draft's cast is on
 * someone's team), and a stock market buys at its draft's own.
 */
function waiverOwnProblems(o, s) {
  if (!isObj(o) || !Object.keys(o).length) return [['', "Where a pickup comes from is { replace, swap }, each exclusive (only someone on nobody's team) or shared (anyone still in who isn't yours already): leave it out for the draft's own"]];
  const out = [];
  for (const k of KEYS.waiverOwn) {
    if (o[k] === undefined) continue;
    if (own(VOCAB['extras.waivers.own'], o[k]) !== 'now') out.push([`.${k}`, `A ${k === 'replace' ? 'replacement' : 'swap'} brings in someone exclusive (on nobody's team) or shared (anyone still in who isn't yours already)`]);
    else if (o[k] === 'exclusive' && s.get.own === 'shared') out.push([`.${k}`, `In a shared draft anyone can be on more than one team, so ${k === 'replace' ? 'a replacement' : 'an add/drop'} can be too: only someone on nobody's team goes with an exclusive draft`]);
  }
  if (marketOf(s)) out.push(['', "A stock market buys at its draft's own: make the draft shared for buying someone another team holds"]);
  return out;
}

/**
 * C4: an exclusive draft's waivers that replace someone gone home only with someone on nobody's team, where nothing ever frees
 * anyone: no swaps (a swap lets someone still in go) and nobody knocked out (a cut frees an exclusive draft's castaways:
 * KnockoutLogic.frees). With a draft that takes everyone, nobody is ever free to come in.
 */
function freeNeverComes(s) {
  const moves = waiverMoves(s);
  if (!moves || waiverOwnOf(s, 'replace') !== 'exclusive') return false;
  const cuts = isObj(s.rank) && Array.isArray(s.rank.cut) && s.rank.cut.length > 0;
  return moves.replaces && !moves.swaps && !cuts;
}

/**
 * C4: the moves a draft's waivers make on their own, { replaces, swaps }, or null with no waivers: replacements unless they never
 * replace (or a window at a phase's start replaces everyone out: `from`), swaps when their windows have any. (Whoever runs the game
 * can still open a window that does either: WaiverLogic.openWindow.)
 */
function waiverMoves(spec) {
  const w = isObj(spec) && isObj(spec.extras) && isObj(spec.extras.waivers) ? spec.extras.waivers : null;
  if (!w) return null;
  return { replaces: w.replace !== 'never' || isObj(w.from), swaps: isObj(w.windows) && isInt(w.windows.swaps, 1) };
}

/** C4: how a waiver move of `kind` ('replace' | 'swap') holds whom it brings in: the waivers' own for it, else the draft's. */
function waiverOwnOf(spec, kind) {
  const w = isObj(spec) && isObj(spec.extras) && isObj(spec.extras.waivers) ? spec.extras.waivers : null;
  const said = w && isObj(w.own) ? w.own[kind] : undefined;
  if (said === 'shared' || said === 'exclusive') return said;
  // The draft's own (state-logic.js ownershipModeOf's rule: a game with no draft holds nobody, so exclusive).
  return isObj(spec) && isObj(spec.get) && spec.get.by === 'draft' && spec.get.own === 'shared' ? 'shared' : 'exclusive';
}

/**
 * A game of questions' parlays (A9), as [[at, problem]]: each { of: 2 to MAX_LEGS of its question ids, times: more than 1,
 * up to MAX_TIMES }. A leg is one answer that's right or wrong (one person or group, a yes or no, a choice, a number, an
 * over/under; C2 part 4, C6 and E3: one that rolls over, shrinks, pays only the only one right, splits a pot or is staked is
 * multiplied as it stands, a split pot's share after the split), and every leg is asked the same way, so they share their windows;
 * a question is in one parlay at most.
 */
function parlayProblems(list, s) {
  if (!Array.isArray(list) || !list.length || list.length > MAX_PARLAYS) return [['', `Parlays are a list of 1 to ${MAX_PARLAYS}`]];
  const out = [];
  const qs = new Map((Array.isArray(s.ask) ? s.ask : []).filter(isObj).map((q) => [q.id, q]));
  const used = new Set();
  list.forEach((p, i) => {
    const at = `[${i}]`;
    if (!isObj(p)) return out.push([at, 'A parlay is { of: [question ids], times }']);
    if (!(isNum(p.times) && p.times > 1 && p.times <= MAX_TIMES)) out.push([`${at}.times`, `A parlay multiplies by more than 1, up to ${MAX_TIMES}`]);
    const of = p.of;
    if (!(Array.isArray(of) && of.length >= 2 && of.length <= MAX_LEGS && of.every((id) => typeof id === 'string' && id))) return out.push([`${at}.of`, `A parlay is 2 to ${MAX_LEGS} questions`]);
    if (new Set(of).size !== of.length) return out.push([`${at}.of`, 'A parlay names each question once']);
    const legs = [];
    for (const id of of) {
      const q = qs.get(id);
      if (!q) out.push([`${at}.of`, `"${id}" isn't one of its questions`]);
      // C7: a card's lines are new each week; a ticket a player builds is how they're combined.
      else if (isCardQuestion(q)) out.push([`${at}.of`, `"${id}" is the card's: its lines are new each week, so build a ticket from them`]);
      else if (used.has(id)) out.push([`${at}.of`, `"${id}" is in two parlays`]);
      else {
        used.add(id);
        legs.push(q);
      }
    }
    for (const q of legs) {
      const single = LEGS.includes(q.answer) && !(NAMES.includes(q.answer) && q.pick !== 1) && q.each === undefined;
      if (!single) out.push([`${at}.of`, `"${q.id}" isn't one answer that's right or wrong: a parlay's legs are one person or group, a yes or no, a choice, a number or an over/under`]);
      // C2 part 4: a leg that rolls over, shrinks or pays only the only one right is multiplied as it stands (its window's worth and
      // its share, then the parlay: the scoring sequence's order). C6: a staked leg too, its stake's winnings with its points (a
      // parlay pays only when every leg is right, so a stake it multiplies is one won). E3, p25 (the user's call, 2026-11-19): a
      // split pot too, by the same order: the pot is split first and the parlay multiplies your share, never the others'.
    }
    const way = (q) => `${q.asked}|${q.every || ''}|${q.over || ''}`;
    if (legs.length > 1 && legs.some((q) => way(q) !== way(legs[0]))) out.push([`${at}.of`, "A parlay's questions are asked the same way, so they're answered together"]);
  });
  return out;
}

/**
 * When a draft's points multiply (A9 part 2: score.times), as [[at, problem]]: 1 to MAX_WHEN windows, each { times, and one of
 * episode: n | from: n (to: m, or null or left out for the season's end) | phase: id | finale: true }. times is more than 0
 * (half points are 0.5) and not 1, up to MAX_TIMES; an episode in two windows multiplies by both. A new game's windows are
 * inside its episodes, and its finale needs a game that runs to it (a league's own keeps what it plays, as a span changes).
 * Which phases there are, and whether a show has a finale results can place, is the data rule's (settleProblems).
 */
function timesProblems(list, s, league) {
  if (!Array.isArray(list) || !list.length || list.length > MAX_WHEN) return [['', `When points multiply is a list of 1 to ${MAX_WHEN}`]];
  const out = [];
  const first = isObj(s.span) ? spanStart(s.span) : null;
  const last = isObj(s.span) ? spanEnd(s.span) : null;
  list.forEach((t, i) => {
    const at = `[${i}]`;
    if (!isObj(t)) return out.push([at, 'Each is { times, and one of episode, from (and to), phase or finale }']);
    if (!(isNum(t.times) && t.times > 0 && t.times !== 1 && t.times <= MAX_TIMES)) out.push([`${at}.times`, `Points multiply by more than 0 (half is 0.5), up to ${MAX_TIMES}, and not 1`]);
    const kinds = WHEN.filter((k) => t[k] !== undefined);
    if (kinds.length !== 1) return out.push([at, 'Say when, once: an episode, a run of them (from, to), a phase or the finale']);
    const k = kinds[0];
    if (k !== 'from' && t.to !== undefined) out.push([`${at}.to`, 'Only a run of episodes (from) has an end']);
    if (k === 'episode' && !isInt(t.episode, 1)) out.push([`${at}.episode`, 'An episode number, 1 or later']);
    if (k === 'from') {
      if (!isInt(t.from, 1)) out.push([`${at}.from`, 'A run starts at an episode number, 1 or later']);
      else if (t.to !== undefined && t.to !== null && !(isInt(t.to, 1) && t.to >= t.from)) out.push([`${at}.to`, 'A run ends at an episode from its start on, or null for the season\'s end']);
    }
    if (k === 'phase' && !(typeof t.phase === 'string' && t.phase)) out.push([`${at}.phase`, 'Which phase of the season']);
    if (k === 'finale' && t.finale !== true) out.push([`${at}.finale`, 'finale is true']);
    if (league || out.some(([where]) => where.startsWith(at))) return;
    // A new game's: inside the episodes it plays.
    const lo = k === 'episode' ? t.episode : k === 'from' ? t.from : null;
    const hi = k === 'episode' ? t.episode : k === 'from' && isInt(t.to, 1) ? t.to : null;
    if (lo !== null && ((first !== null && hi !== null && hi < first) || (last !== null && lo > last))) out.push([at, "It's outside the game's episodes, so it would never count"]);
    if (k === 'finale' && last !== null) out.push([`${at}.finale`, 'The finale counts only in a game that runs to it: no end of its own']);
  });
  return out;
}

/**
 * C3: a multiplier on how a holding joined (score.multiply), as [[at, problem]]: 1 to 3 of { joined, times, per?, then? }, each kind
 * once (a pickup is a replacement or a swap, so not beside them); times more than 0, up to MAX_TIMES and not 1, or (a pickup, a
 * replacement or a swap) a list of 1 to MAX_JOINED for the first, second and so on (1 allowed in it, not every one), whose per and
 * then say how it counts the Nth and what comes after it (then 'ratio' on a list that never grows). On a draft only (a lineup, best
 * ball or an Outlast, not in reverse, not a stock market), and a pickup's needs waivers that make that move.
 */
function multiplyProblems(list, s) {
  const one = (key, v) => own(VOCAB[key], v) !== undefined;
  if (!Array.isArray(list) || !list.length || list.length > 3) return [['', 'A multiplier on how a holding joined is a list of 1 to 3: { joined, times }']];
  const out = [];
  if (!(isObj(s.get) && s.get.by === 'draft')) return [['', 'A multiplier on how a holding joined is a draft\'s: who you drafted, and who joined your team after']];
  if (s.score.by === 'place' && s.score.reverse === true) return [['', "In reverse, a place is 1 plus everyone who outlasts them, which nobody earns while they're yours: a multiplier on how they joined needs Outlast's own order"]];
  if (marketOf(s) || (isObj(s.rank) && s.rank.by === 'worth')) return [['', "A stock market's worth is its prices, not its points: nothing it holds earns points to multiply"]];
  const w = isObj(s.extras) && isObj(s.extras.waivers) ? s.extras.waivers : null;
  const replaces = !!w && w.replace !== 'never';
  const swaps = !!w && isObj(w.windows) && isInt(w.windows.swaps, 1);
  const kinds = new Set();
  list.forEach((m, i) => {
    const at = `[${i}]`;
    if (!isObj(m)) return out.push([at, 'Each is { joined, times }']);
    if (!one('score.multiply.joined', m.joined)) return out.push([`${at}.joined`, 'How they joined: draft, pickup, replacement (for someone gone) or swap (an add/drop, for someone still in)']);
    if (kinds.has(m.joined) || (m.joined === 'pickup' && (kinds.has('replacement') || kinds.has('swap'))) || (m.joined !== 'pickup' && m.joined !== 'draft' && kinds.has('pickup'))) out.push([`${at}.joined`, 'Say each way of joining once (a pickup is a replacement or a swap: pickups, or each of them)']);
    kinds.add(m.joined);
    const many = Array.isArray(m.times);
    if (many) {
      if (m.joined === 'draft') out.push([`${at}.times`, 'Everyone drafted joined the same way: one number for them']);
      else if (!(m.times.length >= 1 && m.times.length <= MAX_JOINED && m.times.every((t) => isNum(t) && t > 0 && t <= MAX_TIMES))) out.push([`${at}.times`, `A list for the first, the second and so on: 1 to ${MAX_JOINED} of them, each more than 0 (half is 0.5), up to ${MAX_TIMES}`]);
      else if (m.times.every((t) => t === 1)) out.push([`${at}.times`, 'Every one is 1, so nothing multiplies: leave it out']);
      else if (m.then === 'ratio' && (m.times.some((t, j) => j > 0 && t > m.times[j - 1]) || (m.times.length === 1 ? m.times[0] >= 1 : m.times[m.times.length - 1] === m.times[m.times.length - 2]))) out.push([`${at}.then`, 'Going on by its last step needs a list that shrinks at the end, never grows (0.5, 0.25: then 0.125)']);
    } else if (!(isNum(m.times) && m.times > 0 && m.times !== 1 && m.times <= MAX_TIMES)) out.push([`${at}.times`, `Points multiply by more than 0 (half is 0.5), up to ${MAX_TIMES}, and not 1: or a list for the first, the second and so on`]);
    if (m.per !== undefined && !(many && one('score.multiply.per', m.per))) out.push([`${at}.per`, many ? 'Counted per team (your Nth) or per slot (the Nth on that roster spot)' : 'Only a list counts the Nth (per team or per slot)']);
    if (m.then !== undefined && !(many && one('score.multiply.then', m.then))) out.push([`${at}.then`, many ? 'Past the list: repeat (the last again) or ratio (on by its last step)' : 'Only a list has an after (then)']);
    // What the game's waivers can make.
    if (m.joined === 'replacement' && !replaces) out.push([`${at}.joined`, 'This game never replaces anyone: its waivers make no replacements']);
    if (m.joined === 'swap' && !swaps) out.push([`${at}.joined`, "This game's waivers make no swaps"]);
    if ((m.joined === 'pickup' || m.joined === 'draft') && !replaces && !swaps) out.push([`${at}.joined`, "Nobody joins a team after the draft in this game: give it waivers that replace or add/drop"]);
  });
  return out;
}
/**
 * A14 part 3: a bounty (score.bounty), as [[at, problem]]: { points, on? }, points 0.5 to MAX_BOUNTY in halves, on what the results
 * say (votedOut, the only one: one of yours voted for someone of someone else's who went home by that vote). A draft's (a lineup,
 * best ball or an Outlast): the people you hold are who vote and who go home. Not a stock market's (its worth is prices, not
 * points), and not beside cuts yet (someone knocked out still holds their people, so it would take points from a team that's
 * out). Whether the show votes anyone out is the data-can-settle rule's (ctx.votes).
 */
function bountyProblems(b, s) {
  if (!isObj(b)) return [['', 'A bounty is { points }: what you take from someone when one of your castaways votes out one of theirs']];
  const out = [];
  if (!(isNum(b.points) && b.points >= 0.5 && b.points <= MAX_BOUNTY && Number.isInteger(b.points * 2))) out.push(['.points', `A bounty is 0.5 to ${MAX_BOUNTY} points, in halves`]);
  if (b.on !== undefined && own(VOCAB['score.bounty.on'], b.on) === undefined) out.push(['.on', 'A bounty is on a vote: votedOut, one of yours voting out one of theirs']);
  if (!(isObj(s.get) && s.get.by === 'draft')) out.push(['', 'A bounty moves points between teams, so it needs a draft: each of you holds castaways who vote and get voted out']);
  else if (marketOf(s) || (isObj(s.rank) && s.rank.by === 'worth')) out.push(['', 'A stock market scores by prices, not points, so a bounty has no points to move']);
  else if (isObj(s.rank) && Array.isArray(s.rank.cut) && s.rank.cut.length) out.push(['', "A bounty can't go beside cuts yet: a team knocked out still holds its castaways, so it would keep losing points. Take out the cuts, or the bounty"]);
  return out;
}
/**
 * A14 part 4: secret roles among the players (score.roles), as [[at, problem]]: { count?, name?, points, on?, deal?, reveal?, mates? }.
 * `count` seats (1 to MAX_ROLE_SEATS; fewer at the deal when the game has fewer seats, always leaving one without) are dealt the role
 * at random once the game starts; each scores `points` (0.5 to MAX_ROLE_POINTS, in halves) whenever someone a seat without the role
 * holds goes home (`on` 'out') or is voted out ('votedOut'), whatever the seat itself holds. Who holds it stays secret, and so do its
 * points, until the reveal (`reveal`: 'end', the game's last episode's results, or an episode's number in the game), when they're
 * added; `mates` (true) says whether the seats with it know each other. A draft's (the people you hold are who go home), not a
 * stock market's; not beside cuts, a race, head to head or weeks won (the points land all at once at the reveal, so they'd be
 * missing from a cut or a race before it, and would decide its week's matchup). Whether the show sends anyone home, or votes
 * anyone out, is the data-can-settle rule's (ctx.results, ctx.votes).
 */
function rolesProblems(r, s) {
  if (!isObj(r)) return [['', 'Secret roles are { count, points }: how many of you get the role, and what it scores']];
  const out = [];
  if (r.count !== undefined && !(Number.isInteger(r.count) && r.count >= 1 && r.count <= MAX_ROLE_SEATS)) out.push(['.count', `1 to ${MAX_ROLE_SEATS} of you can get a secret role`]);
  if (r.name !== undefined && !(typeof r.name === 'string' && r.name.trim().length >= 1 && r.name.length <= MAX_ROLE_NAME && /^[A-Za-z][A-Za-z '\-]*$/.test(r.name))) out.push(['.name', `A role's name is a word or two, up to ${MAX_ROLE_NAME} letters: Traitor`]);
  if (!(isNum(r.points) && r.points >= 0.5 && r.points <= MAX_ROLE_POINTS && Number.isInteger(r.points * 2))) out.push(['.points', `A secret role scores 0.5 to ${MAX_ROLE_POINTS} points, in halves`]);
  if (r.on !== undefined && own(VOCAB['score.roles.on'], r.on) === undefined) out.push(['.on', "A secret role scores when someone another player drafted goes home (out) or is voted out (votedOut)"]);
  if (r.deal !== undefined && own(VOCAB['score.roles.deal'], r.deal) === undefined) out.push(['.deal', 'Secret roles are dealt at random (random)']);
  if (r.reveal !== undefined && own(VOCAB['score.roles.reveal'], r.reveal) === undefined && !(Number.isInteger(r.reveal) && r.reveal >= 1)) out.push(['.reveal', "Secret roles are revealed at the game's end (end), or after an episode: its number"]);
  else if (Number.isInteger(r.reveal)) {
    const from = spanStart(s.span) === null ? 1 : spanStart(s.span);
    const to = spanEnd(s.span);
    if (r.reveal < from) out.push(['.reveal', `The reveal is after an episode the game plays: ${from} or later`]);
    else if (to !== null && r.reveal > to) out.push(['.reveal', `The reveal is after an episode the game plays: ${to} or earlier`]);
  }
  if (r.mates !== undefined && typeof r.mates !== 'boolean') out.push(['.mates', 'mates is true (everyone with the role knows who else has it) or false']);
  if (!(isObj(s.get) && s.get.by === 'draft')) out.push(['', "A secret role scores when another player's castaway goes home, so it needs a draft"]);
  else if (marketOf(s) || (isObj(s.rank) && s.rank.by === 'worth')) out.push(['', 'A stock market scores by prices, not points, so a secret role has no points to add']);
  else if (isObj(s.rank) && ((Array.isArray(s.rank.cut) && s.rank.cut.length) || s.rank.race !== undefined)) out.push(['', "A secret role's points are added at the reveal, so a cut or a race before it would leave them out. Take out the cuts or the race, or the roles"]);
  else if (isObj(s.rank) && (s.rank.by === 'matchups' || s.rank.by === 'weeks')) out.push(['', "A secret role's points are added all at once at the reveal, so they'd decide that week's matchup. Rank by points, or take out the roles"]);
  return out;
}
/**
 * A14 part 5: the top scorer's twist (score.twist), as [[at, problem]]: { of, who?, by?, tie?, closes?, fallback? }. After each
 * episode's final results, its top scorer (`who` 'top', or 'bottom' its lowest; `by` 'episode', its points that episode, or 'total',
 * the standings through it: the game's own walk), among the seats still playing, chooses one of `of` (2 to MAX_TWISTS twists, each
 * { id, name, times, moment? }) for the next episode only: every point it scores times `times` (more than 0, half is 0.5, not 1, up
 * to MAX_TIMES), or with `moment` only that moment's. A tie is broken by the standings (`tie` 'total', the default by the episode's
 * points) or not at all ('none'); still tied, nobody chooses. The choice closes `closes` hours (0 to MAX_TWIST_HOURS) before the
 * episode airs (or when it locks); nobody chose by then, the `fallback` plays ('none', no twist: the default; or one of the twists'
 * ids). A game's first episode has none (nobody's scored). A lineup's, best ball's or a pick's scored by moments; not a stock
 * market's (it ranks by prices), not beside cuts or a race (someone knocked out would still choose), not in a stage (the choosing is
 * the game's). Whether a twist's moment is the show's, and one data
 * settles, is the data-can-settle rule's (settleProblems). The guardrail: a player's choice changes the next episode's rules for
 * everyone, never anyone's points directly; data still settles every one.
 */
function twistProblems(t, s) {
  if (!isObj(t)) return [['', 'A twist is { of }: the twists the top scorer chooses from']];
  const out = [];
  const ids = new Set();
  const said = new Set();
  if (!(Array.isArray(t.of) && t.of.length >= 2 && t.of.length <= MAX_TWISTS)) out.push(['.of', `The top scorer chooses one of 2 to ${MAX_TWISTS} twists`]);
  else t.of.forEach((x, i) => {
    const at = `.of[${i}]`;
    if (!isObj(x)) return out.push([at, 'Each twist is { id, name, times }, and a moment if it multiplies only that moment']);
    if (typeof x.id !== 'string' || !QUESTION_ID.test(x.id) || x.id === 'none') out.push([`${at}.id`, "A twist's id is letters, digits, '.', '_' or '-', up to 40 (not none)"]);
    else if (ids.has(x.id)) out.push([`${at}.id`, `Two twists can't both be "${x.id}"`]);
    else ids.add(x.id);
    if (!(typeof x.name === 'string' && x.name.trim().length >= 1 && x.name.length <= MAX_TWIST_NAME)) out.push([`${at}.name`, `A twist's name is a few words, up to ${MAX_TWIST_NAME} characters: Double points`]);
    if (!(isNum(x.times) && x.times > 0 && x.times !== 1 && x.times <= MAX_TIMES)) out.push([`${at}.times`, `A twist multiplies points by more than 0 (half is 0.5), up to ${MAX_TIMES}, and not 1`]);
    if (x.moment !== undefined && !(typeof x.moment === 'string' && x.moment)) out.push([`${at}.moment`, 'Which moment it multiplies: its id, or leave it out for every point']);
    const key = `${x.moment || ''}|${x.times}`;
    if (said.has(key)) out.push([at, 'Two twists do the same thing: make each one different']);
    said.add(key);
  });
  if (t.who !== undefined && own(VOCAB['score.twist.who'], t.who) === undefined) out.push(['.who', "Who chooses: the episode's top scorer (top) or its bottom one (bottom)"]);
  if (t.by !== undefined && own(VOCAB['score.twist.by'], t.by) === undefined) out.push(['.by', "Top by that episode's points (episode) or by the standings (total)"]);
  if (t.tie !== undefined && own(VOCAB['score.twist.tie'], t.tie) === undefined) out.push(['.tie', 'A tie is broken by the standings (total), or nobody chooses (none)']);
  else if (t.tie === 'total' && t.by === 'total') out.push(['.tie', 'Chosen by the standings, a tie there has nothing left to break it: leave tie out']);
  if (t.closes !== undefined && !(Number.isInteger(t.closes) && t.closes >= 0 && t.closes <= MAX_TWIST_HOURS)) out.push(['.closes', `The choice closes 0 to ${MAX_TWIST_HOURS} hours before the episode airs`]);
  if (t.fallback !== undefined && t.fallback !== 'none' && !(typeof t.fallback === 'string' && ids.has(t.fallback))) out.push(['.fallback', "When nobody chooses: no twist (none), or one of the twists' ids"]);
  if (!(isObj(s.get) && (s.get.by === 'draft' || s.get.by === 'pick'))) out.push(['', 'A twist changes how the next episode scores, so it needs a draft or a pick scored by what they do']);
  else if (marketOf(s) || (isObj(s.rank) && s.rank.by === 'worth')) out.push(['', 'A stock market ranks by prices, not points, so a twist on points changes nothing']);
  else if (isObj(s.rank) && ((Array.isArray(s.rank.cut) && s.rank.cut.length) || s.rank.race !== undefined)) out.push(['', "A twist can't go beside cuts or a race yet: someone knocked out would still choose it. Take out the cuts or the race, or the twist"]);
  return out;
}
/** A14 part 5: a spec's top scorer's twist with what it leaves out filled in ({ of, who, by, tie, closes, fallback }), or null. */
function twistOf(spec) {
  const sc = isObj(spec) && isObj(spec.score) ? spec.score : {};
  if (sc.by !== 'moments' || !isObj(sc.twist) || !Array.isArray(sc.twist.of)) return null;
  const by = sc.twist.by || TWIST.by;
  return { ...TWIST, tie: by === 'total' ? 'none' : 'total', ...sc.twist };
}
/** A14 part 4: a spec's secret roles with what it leaves out filled in ({ count, name, points, on, deal, reveal, mates }), or null. */
function rolesOf(spec) {
  const sc = isObj(spec) && isObj(spec.score) ? spec.score : {};
  if (!(sc.by === 'moments' || sc.by === 'place') || !isObj(sc.roles) || !isNum(sc.roles.points)) return null;
  return { ...ROLES, ...sc.roles };
}
/** A14 part 3: a spec's bounty with what it's on filled in ({ points, on }), or null for none. */
function bountyOf(spec) {
  const sc = isObj(spec) && isObj(spec.score) ? spec.score : {};
  if (!(sc.by === 'moments' || sc.by === 'place') || !isObj(sc.bounty) || !isNum(sc.bounty.points)) return null;
  return { ...BOUNTY, ...sc.bounty };
}
// ---- a captain: one of yours counts twice (the user, 2026-12-31, BACKLOG 1186) ----
/** Whether what a game holds has a captain in it: a drafted team scored by points (a lineup, best ball's best few, a sport's team that all counts). */
function captainHolds(s) {
  const score = isObj(s.score) ? s.score : {}, count = countKind(s.count);
  if (!(isObj(s.get) && s.get.by === 'draft')) return false;
  return (score.by === 'moments' || score.by === 'stats') && (count === 'start' || count === 'best' || (count === 'all' && score.by === 'stats'));
}
/** Whether a captain can go on this game: what it holds has one, points are what it's won on (not what a team's worth, nor categories), and nothing else it plays by can't (a lineup locked a
 *  game at a time, each objective counted once for you). */
function canCaptain(s) {
  const by = isObj(s) && isObj(s.rank) ? s.rank.by : null;
  return isObj(s) && captainHolds(s) && s.closes !== 'game' && s.score.hits !== 'objective' && !Array.isArray(s.score.categories) && !['worth', 'categories', 'roto'].includes(by);
}
/** What a captain's points are times when one's switched on. */
const CAPTAIN_TIMES = 2;
/**
 * A game with its captain's multiplier set, or (0) with none. No game comes with one: it's something to switch on (the user, 2026-12-31). Switched on, nobody's captain twice in a row (`rest`) until
 * that's taken off: without it the same one is the obvious captain most nights, and it hardly matters who it is. One that's on keeps what else it had.
 */
function withCaptain(s, times) {
  const { captain, ...score } = isObj(s.score) ? s.score : {};
  return { ...s, score: times ? { ...score, captain: { ...(isObj(captain) ? captain : { rest: true }), times } } : score };
}
/** A game as it's changed, less a captain it can't have any more. A game in stages, each of its own. */
function captainFits(s) {
  if (isObj(s) && Array.isArray(s.stages)) {
    const stages = s.stages.map((x) => {
      const game = isObj(x) && isObj(x.game) ? captainFits(x.game) : null;
      return game && game !== x.game ? { ...x, game } : x;
    });
    return stages.some((x, i) => x !== s.stages[i]) ? { ...s, stages } : s;
  }
  return isObj(s) && isObj(s.score) && s.score.captain !== undefined && !canCaptain(fullSpec(s)) ? withCaptain(s, 0) : s;
}

/**
 * C3: every multiplier a spec has, as one piece keyed by a condition (the sequence's factorOf): [{ on, times, ...condition }]. A
 * lineup's captain (score.captain, on 'captain'), each of score.times ('when', its window), each of score.multiply ('joined', with
 * its per and then filled in) and each parlay ('legs', its questions). A confidence ranking's weights are its answer's own ('rank',
 * graded with the answer). The fields stay where each was said: a stored spec reads exactly as before.
 */
function multipliersOf(spec) {
  const sc = isObj(spec) && isObj(spec.score) ? spec.score : {};
  const out = [];
  // L3 part 2: a lineup scored by a sport's stats has a captain and windows too.
  const lineup = sc.by === 'moments' || sc.by === 'stats';
  if (lineup && isObj(sc.captain) && isNum(sc.captain.times)) out.push({ on: 'captain', times: sc.captain.times });
  if (lineup && Array.isArray(sc.times)) sc.times.forEach((t) => { if (isObj(t)) out.push({ on: 'when', ...t }); });
  if ((sc.by === 'moments' || sc.by === 'place') && Array.isArray(sc.multiply)) {
    sc.multiply.forEach((m) => {
      if (!isObj(m)) return;
      const f = { on: 'joined', joined: m.joined, times: m.times };
      if (Array.isArray(m.times)) Object.assign(f, { per: m.per || JOINED.per, then: m.then || JOINED.then });
      out.push(f);
    });
  }
  if (sc.by === 'answers' && Array.isArray(sc.parlays)) sc.parlays.forEach((p) => { if (isObj(p)) out.push({ on: 'legs', of: p.of, times: p.times }); });
  return out;
}

// The data-can-settle rule (the user's decision, 2026-10-27): only what data can settle. Sports: box scores and
// scoreboards (the Sport's stat keys, finals). Shows: the results research, which counts as data.
function settleProblems(s, ctx, opts) {
  const out = [];
  // A start at a phase: one of the season's, never its first (that one starts with Episode 1).
  const phase = spanPhase(s.span);
  if (phase && Array.isArray(ctx.phases)) {
    const at = ctx.phases.findIndex((p) => (isObj(p) ? p.id : p) === phase);
    if (at < 0) out.push(['span.from.phase', `"${phase}" isn't one of the season's phases`]);
    else if (at === 0) out.push(['span.from.phase', 'The first phase starts with Episode 1: start it there']);
  }
  // A12 part 1: an end at a phase: one of the season's, never its first (nothing comes before it), after the phase it starts at.
  const endPhase = spanEndPhase(s.span);
  if (endPhase && Array.isArray(ctx.phases)) {
    const ids = ctx.phases.map((p) => (isObj(p) ? p.id : p));
    const at = ids.indexOf(endPhase);
    if (at < 0) out.push(['span.to.phase', `"${endPhase}" isn't one of the season's phases`]);
    else if (at === 0) out.push(['span.to.phase', 'The first phase starts with Episode 1: nothing comes before it']);
    else if (phase && phase !== endPhase && ids.indexOf(phase) >= at) out.push(['span.to.phase', `It starts with ${phase}, so it can only end before a phase after it`]);
  }
  const moments = Array.isArray(ctx.moments) ? ctx.moments : [];
  const momentById = new Map(moments.map((m) => [m.id, m]));
  const stats = new Set((Array.isArray(ctx.stats) ? ctx.stats : []).map((x) => (isObj(x) ? x.key : x)));
  const places = new Set((Array.isArray(ctx.stats) ? ctx.stats : []).filter((x) => isObj(x) && x.place).map((x) => x.key));
  const roles = new Set(Array.isArray(ctx.roles) ? ctx.roles : []);
  const byData = (m) => m.answeredBy === 'research' || (!!m.auto && m.answeredBy !== 'league');
  const couchWord = (m) => `${m.label || m.id} is the couch's word: research doesn't answer it, so data can't settle it`;
  // `strict`: the couch's word never settles it, even in a league's own rules (a question: only Weekly Calls' calls on a talk
  // show keep the couch's word, below).
  const momentProblem = (id, strict) => {
    const m = momentById.get(id);
    if (!m) return `"${id}" isn't one of the show's moments`;
    if ((strict || !opts.league) && !byData(m)) return couchWord(m);
    return null;
  };
  // An exclusive draft only when the pool covers every pick (the 9:10 PM decision): a new game's, where it drafts. A league's own
  // keeps the draft it made (its couch grows by people joining, who ask: extras.join).
  const get = isObj(s.get) ? s.get : {};
  // A10 part 4b: teams, not people (teamsOf: ctx.teams, else ctx.couch).
  const teams = teamsOf(ctx);
  // G3 part 3b: a filtered pool counts smaller (poolCount: those of ctx.poolOf in it).
  const pooled = poolCount(s, ctx);
  if (!opts.league && get.by === 'draft' && get.own === 'exclusive' && isInt(get.each, 1) && pooled !== null && teams && !covers({ pool: pooled, people: teams.n, each: get.each })) {
    const more = `${teams.said} × ${get.each} ${get.each === 1 ? 'pick' : 'picks'} is more than the ${pooled} who can be drafted`;
    // A10 part 3b: an auction can't be shared; its shared version is a salary cap (prices from the data, no bidding).
    out.push(['get.own', get.order === 'auction' ? `${more}: an auction needs castaways nobody else can have, so make it a salary cap (prices from the data, no bidding), where two of you can have the same one` : `${more}: make it shared, so two of you can have the same one`]);
  } else if (!opts.league && marketOf(s) && get.own === 'exclusive' && isInt(get.each, 1) && pooled !== null && teams && teams.n * get.each >= pooled) {
    // A10 part 3c: an exclusive stock market needs someone left over to buy, or nobody can ever trade (the count where it drafts;
    // as people go home a replacement waits for someone free, as an exclusive draft's waivers do).
    out.push(['get.own', `${teams.said} × ${get.each} ${get.each === 1 ? 'pick' : 'picks'} takes all ${pooled} who can be drafted, so nobody's left to buy: make it shared, so two of you can hold the same one${get.order === 'auction' ? ' (a salary cap: prices from the data, no bidding)' : ''}`]);
  } else if (!opts.league && get.by === 'draft' && get.own === 'exclusive' && !marketOf(s) && isInt(get.each, 1) && pooled !== null && teams && teams.n * get.each >= pooled && freeNeverComes(s)) {
    // C4: the count per holding. An exclusive draft that takes everyone, whose waivers replace someone gone home with only someone
    // on nobody's team and nothing else ever frees anyone (no swaps, nobody knocked out), never has anyone to replace them with.
    out.push(['extras.waivers.own', `${teams.said} × ${get.each} ${get.each === 1 ? 'pick' : 'picks'} takes all ${pooled} who can be drafted, so nobody's ever free to replace someone gone home with: make the replacements shared ({ "replace": "shared" }), so one can be someone on another team`]);
  }
  // G3 part 3b: a pool of some positions' or teams' players is a sport's: each position one of the sport's position groups
  // (ctx.positions), each team one of a team sport's (ctx.shape), and one of the page's when it lists them (ctx.teamList).
  const filter = poolFilter(s);
  if (filter && filter.positions) {
    const groups = new Set((Array.isArray(ctx.positions) ? ctx.positions : []).map((x) => String(isObj(x) ? x.key : x)));
    for (const g of filter.positions) if (!groups.has(g)) out.push(['pool.where.positions', groups.size ? `"${g}" isn't one of the sport's positions: ${[...groups].join(', ')}` : "Only a sport's players have positions to pick from"]);
  }
  if (filter && filter.teams) {
    const listed = Array.isArray(ctx.teamList) ? new Set(ctx.teamList.map((t) => String(isObj(t) ? t.id : t))) : null;
    if (ctx.shape !== 'team') out.push(['pool.where.teams', "Only a team sport's players have teams to pick from"]);
    else if (listed && listed.size) for (const t of filter.teams) if (!listed.has(t)) out.push(['pool.where.teams', `"${t}" isn't one of the page's teams`]);
  }
  // A11 part 4: the playoffs take no more than the couch has teams (a bracket short of seeds gives the top ones byes, so fewer is
  // fine: the engine's fallback for a couch that shrinks).
  const po = isObj(s.rank) && s.rank.by === 'matchups' && isObj(s.rank.playoffs) && isInt(s.rank.playoffs.teams, 2) ? s.rank.playoffs.teams : null;
  // A11 part 5: played in teams of players, the playoffs take those teams (teamProblems counts them against the spec's own).
  const players = teamParts(s);
  if (!opts.league && po !== null && teams && !players && po > teams.n) out.push(['rank.playoffs.teams', `The playoffs take the top ${po}, and there are ${teams.said}`]);
  // A11 part 5: each team of players needs someone on it (the couch's seats, a shared one once: teamsOf). A league's own keeps the
  // teams it plays (a couch that shrinks leaves a team empty: it scores nothing and plays nobody).
  const split = isObj(s.rank) && isObj(s.rank.teams) && isInt(s.rank.teams.of, 2) ? s.rank.teams.of : null;
  if (!opts.league && split !== null && teams && split > teams.n) out.push(['rank.teams.of', `${teams.said.replace(/^./, (c) => c.toUpperCase())} can't fill ${split} teams: each team needs someone on it`]);
  // A10 part 4: keepers come from one of the couch's games on an earlier season of the show (ctx.games, the context pack's: ids,
  // or { id }), never a game typed in. Left out: not checked. The exclusive count above needs nothing more for keepers: each
  // keeper takes one castaway out of the pool and one pick out of the draft, so a pool that covers every pick still does.
  if (get.by === 'draft' && isObj(get.keep) && Array.isArray(ctx.games) && typeof get.keep.from === 'string') {
    const ids = new Set(ctx.games.map((g) => (isObj(g) ? g.id : g)));
    if (!ids.has(get.keep.from)) out.push(['get.keep.from', "Keepers come from one of the couch's games on an earlier season of this show"]);
  }
  // A10 part 3: a draft spread across the cast's groups needs a show whose cast has groups, and a guy and a girl needs data
  // that says who is which: no show's cast or research records it, so nothing settles it. Exclusive, each group where it
  // drafts covers its share of every team (ctx.poolGroups: how many can be drafted in each; the pool shrinking per group).
  if (get.by === 'draft' && isObj(get.across)) {
    if (get.across.of === 'group' && ctx.grouped === false) out.push(['get.across.of', "Nobody on the show is in a group (a tribe, a team): there's nothing to spread across"]);
    // Cast properties (chunk 4): another property than the groups is the season's own, by its key; gender every season has.
    if (get.across.of !== 'group' && Array.isArray(ctx.properties) && !ctx.properties.some((p) => isObj(p) && p.key === get.across.of)) {
      out.push(['get.across.of', `This season's cast isn't sorted by ${get.across.of}: it's sorted by ${ctx.properties.map((p) => p.name.toLowerCase()).join(', ') || 'nothing besides its groups'}`]);
    }
    // Groups with someone in them, as the spread reads them (SpreadLogic.groupsNow).
    const sizes = Array.isArray(ctx.poolGroups) ? ctx.poolGroups.filter((n) => isInt(n, 1)) : [];
    const b = spreadBounds(get.each, sizes.length);
    if (!opts.league && get.across.of === 'group' && get.own === 'exclusive' && b && b.least && teams) {
      const short = Math.min(...sizes);
      if (!covers({ pool: short, people: teams.n, each: b.least })) out.push(['get.own', `${teams.said} each need ${b.least} from every group, and one has only ${short}: make it shared, so two of you can have the same one`]);
    }
  }
  // A lineup's slots (chunk 5): each of one of the season's properties (a sport's position is its roster's, never in properties).
  if (isObj(s.count) && Array.isArray(s.count.slots) && Array.isArray(ctx.properties)) {
    s.count.slots.forEach((x, i) => {
      if (!isObj(x) || x.of === 'position') return;
      const p = ctx.properties.find((y) => isObj(y) && y.key === x.of);
      if (!p) out.push([`count.slots[${i}].of`, `This season's cast isn't sorted by ${x.of}`]);
      else if (Array.isArray(p.values) && Array.isArray(x.values)) {
        const bad = x.values.filter((v) => !p.values.includes(v));
        if (bad.length) out.push([`count.slots[${i}].values`, `${p.name} is one of ${p.values.join(', ')}`]);
      }
    });
  }
  // What a team needs: each of one of the season's properties with listed values, and one of them (a need of a value a property's
  // flex covers counts those people too: CompositionLogic).
  // A sport's position is its roster's, never in properties (as a lineup's slots: round e3x's "a receiver and a running back each").
  if (get.by === 'draft' && Array.isArray(get.needs) && Array.isArray(ctx.properties)) {
    get.needs.forEach((n, i) => {
      if (!isObj(n) || n.of === 'position') return;
      const p = ctx.properties.find((x) => isObj(x) && x.key === n.of);
      if (!p) out.push([`get.needs[${i}].of`, `This season's cast isn't sorted by ${n.of}`]);
      else if (!Array.isArray(p.values)) out.push([`get.needs[${i}].of`, `${p.name} is anything in the show's words, so a team can't need one of its values`]);
      else if (!p.values.includes(n.value)) out.push([`get.needs[${i}].value`, `${p.name} is one of ${p.values.join(', ')}`]);
    });
  }
  const score = isObj(s.score) ? s.score : {};
  if (score.by === 'moments') {
    const given = pointsMap(score.points) ? score.points : {};
    const shared = isObj(s.get) && s.get.own === 'shared';
    if (!opts.league) {
      // Every moment that scores, by the spec's points for it or else the rulebook's own (ActiveRosterLogic.pointsFor); one
      // the rulebook switched off scores nothing whatever the points say (it isn't among the rules' events).
      for (const m of moments) {
        // C5: a moment score.only leaves out counts nothing; with hits counted, each counts its worth (momentWorth).
        // C7: with only the card's moments counting, every one its list names (each checked as the card's, below).
        const pts = m.off ? 0 : momentWorth(score, m.id, Object.prototype.hasOwnProperty.call(given, m.id) ? given[m.id] : defaultOf(m.defaultPoints, shared), onlyAt(s));
        if (onlyCard(score) && cardOf(s) && cardOf(s).of.includes(m.id)) continue;
        // One score.only names counts whatever its points say: take it out of the list.
        const listed = Array.isArray(score.only) ? score.only.indexOf(m.id) : -1;
        if (pts !== 0 && !byData(m)) out.push(listed >= 0 ? [`score.only[${listed}]`, `${couchWord(m)}. Take it out of the moments that count`] : [`score.points.${m.id}`, `${couchWord(m)}. Score it 0`]);
      }
      // ...and every moment the spec gives points is the show's.
      for (const [id, pts] of Object.entries(given)) {
        if (pts !== 0 && !momentById.has(id)) out.push([`score.points.${id}`, `"${id}" isn't one of the show's moments`]);
      }
      // C5: ...and so is every moment the game counts only.
      if (Array.isArray(score.only)) score.only.forEach((id, i) => { if (typeof id === 'string' && !momentById.has(id)) out.push([`score.only[${i}]`, `"${id}" isn't one of the show's moments`]); });
    }
  }
  if (score.by === 'stats') statScoreSettles(score, ctx, stats).forEach((x) => out.push(x));
  // L4 part 2: squares are a team game's two scores (ctx.shape), paid at its periods (ctx.periods: the sport's regulation ones).
  if (get.by === 'squares' && (ctx.shape === 'field' || ctx.shape === 'card')) out.push(['get.by', `Squares need a game's two scores: a ${ctx.shape} has none`]);
  // BACKLOG 108 (docs/PLAN-sports-ready.md step 1.6): on a league's slate an episode is several games (ctx.slate), and the server
  // keeps no one game for it, so a game's final asked of the episode never settles and squares never pay: ask it of each game
  // (each: 'game'), or once, and put squares on one game.
  if (ctx.slate) {
    const part = isObj(ctx.part) && typeof ctx.part.singular === 'string' ? ctx.part.singular : 'episode';
    if (get.by === 'squares') out.push(['get.by', `A ${part} here is several games and squares are one game's score: start squares on a single game`]);
    (Array.isArray(s.ask) ? s.ask : []).forEach((q, i) => {
      const st = isObj(q) && isObj(q.settle) ? q.settle : {};
      if (st.by === 'final' && st.take !== 'bracket' && q.asked !== 'once' && q.each !== 'game') out.push([`ask[${i}].each`, `A ${part} here is several games: ask it of each game`]);
    });
  }
  if (score.by === 'squares' && Array.isArray(score.pays) && isObj(ctx.periods) && isInt(ctx.periods.regulation, 1)) {
    const per = ctx.periods;
    const n = per.regulation;
    score.pays.forEach((p, i) => {
      if (!isObj(p)) return;
      if (isInt(p.at, 1) && p.at > n) out.push([`score.pays[${i}].at`, `A game has ${n} ${n === 1 ? per.word : per.plural || per.word}: pay at the end of one of them, halftime or the final`]);
      if (p.at === 'half' && n % 2) out.push([`score.pays[${i}].at`, `${n} ${per.plural || per.word} have no halftime: pay at the end of one of them, or the final`]);
      if (p.at === 'half' && score.pays.some((x) => isObj(x) && x.at === n / 2)) out.push([`score.pays[${i}].at`, `Halftime is the end of the ${ordinalWord(n / 2)} ${per.word}: it pays once`]);
      else if (p.at === 'half' && score.pays.some((x, j) => isObj(x) && isInt(x.at, 1) && (j < i ? x.at > n / 2 : x.at < n / 2))) out.push([`score.pays[${i}].at`, `Pays come in the order they're paid: halftime after the ${ordinalWord(n / 2)} ${per.word}'s end and before the ${ordinalWord(n / 2 + 1)}'s`]);
    });
  }
  // A10 part 2: a pool's buyback until a phase is one of the season's, never its first (where it starts is data: the desk
  // confirms it); a second pick needs results that say who goes home (a night two go is known only from them).
  if (score.by === 'survive' && isObj(score.buyback) && isObj(score.buyback.before) && typeof score.buyback.before.phase === 'string' && score.buyback.before.phase && Array.isArray(ctx.phases)) {
    const at = ctx.phases.findIndex((p) => (isObj(p) ? p.id : p) === score.buyback.before.phase);
    if (at < 0) out.push(['score.buyback.before.phase', `"${score.buyback.before.phase}" isn't one of the season's phases`]);
    else if (at === 0) out.push(['score.buyback.before.phase', 'The first phase starts with Episode 1: nobody is out before it']);
  }
  if (!opts.league && score.by === 'survive' && score.ways !== undefined) wayProblem(score.ways, ctx).forEach((p) => out.push(['score.ways', p]));
  if (get.by === 'pick' && get.second !== undefined && ctx.results === false) out.push(['get.second', "The show's results don't say who goes home, so nothing says a night sent two"]);
  // A14 part 3: a bounty needs a vote that sends someone home, with who voted for whom (research's, at Survivor's Tribal Council or
  // The Traitors' Round Table).
  if ((score.by === 'moments' || score.by === 'place') && score.bounty !== undefined) {
    if (ctx.results === false) out.push(['score.bounty', "The show's results don't say who goes home, so nothing says who voted someone out"]);
    else if (ctx.votes === false) out.push(['score.bounty', "Nobody on this show is voted out by the others, so there's no vote for a bounty"]);
  }
  // A14 part 4: a secret role scores on who goes home (out), or on who's voted out (votedOut).
  if ((score.by === 'moments' || score.by === 'place') && isObj(score.roles)) {
    if (ctx.results === false) out.push(['score.roles', "The show's results don't say who goes home, so nothing says when a secret role scores"]);
    else if (score.roles.on === 'votedOut' && ctx.votes === false) out.push(['score.roles.on', "Nobody on this show is voted out by the others: a secret role here scores when someone goes home (out)"]);
  }
  // A11 part 1: a cut before a phase is one of the season's, never its first (that starts with Episode 1: nobody has played); where
  // it starts is data (the desk confirms it). A night nobody goes home skipped needs results that say who goes home.
  if (isObj(s.rank) && Array.isArray(s.rank.cut)) {
    const ids = Array.isArray(ctx.phases) ? ctx.phases.map((p) => (isObj(p) ? p.id : p)) : null;
    s.rank.cut.forEach((c, i) => {
      if (!isObj(c) || !isObj(c.at)) return;
      if (ids && typeof c.at.phase === 'string' && c.at.phase) {
        const at = ids.indexOf(c.at.phase);
        if (at < 0) out.push([`rank.cut[${i}].at.phase`, `"${c.at.phase}" isn't one of the season's phases`]);
        else if (at === 0) out.push([`rank.cut[${i}].at.phase`, 'The first phase starts with Episode 1: nobody has played yet to cut']);
      }
      if (c.quiet === 'skip' && ctx.results === false) out.push([`rank.cut[${i}].quiet`, "The show's results don't say who goes home, so nothing says a night was quiet"]);
    });
  }
  // Waivers that start when a phase does: one of the season's, never its first (that starts with Episode 1: leave it out).
  const wFrom = isObj(s.extras) && isObj(s.extras.waivers) && isObj(s.extras.waivers.from) ? s.extras.waivers.from.phase : null;
  if (typeof wFrom === 'string' && wFrom && Array.isArray(ctx.phases)) {
    const at = ctx.phases.findIndex((p) => (isObj(p) ? p.id : p) === wFrom);
    if (at < 0) out.push(['extras.waivers.from.phase', `"${wFrom}" isn't one of the season's phases`]);
    else if (at === 0) out.push(['extras.waivers.from.phase', 'The first phase starts with Episode 1: leave it out, and waivers run from the start']);
  }
  // A14 part 5: a twist on one moment multiplies one of the show's, one data settles and one the game counts.
  if (score.by === 'moments' && isObj(score.twist) && Array.isArray(score.twist.of) && Array.isArray(ctx.moments)) {
    score.twist.of.forEach((x, i) => {
      if (!isObj(x) || typeof x.moment !== 'string' || !x.moment) return;
      const bad = momentProblem(x.moment);
      const m = momentById.get(x.moment);
      const counts = !Array.isArray(score.only) || score.only.includes(x.moment);
      const onCard = !onlyCard(score) || !cardOf(s) || cardOf(s).of.includes(x.moment);
      if (bad) out.push([`score.twist.of[${i}].moment`, bad]);
      else if ((m && m.off) || !counts || !onCard) out.push([`score.twist.of[${i}].moment`, `${m.label || m.id} counts nothing in this game, so a twist on it changes nothing`]);
    });
  }
  // A9 part 2: a phase whose points multiply is one of the season's (where it starts is data: the desk confirms it); the finale
  // is the episode that ends the season, which only a show whose results say who goes home or wins places.
  if (score.by === 'moments' && Array.isArray(score.times)) {
    const ids = Array.isArray(ctx.phases) ? ctx.phases.map((p) => (isObj(p) ? p.id : p)) : null;
    score.times.forEach((t, i) => {
      if (!isObj(t)) return;
      if (ids && typeof t.phase === 'string' && t.phase && !ids.includes(t.phase)) out.push([`score.times[${i}].phase`, `"${t.phase}" isn't one of the season's phases`]);
      if (t.finale === true && ctx.results === false) out.push([`score.times[${i}].finale`, "The show's results don't say who goes home or wins, so nothing says which episode is its finale"]);
    });
  }
  (Array.isArray(s.ask) ? s.ask : []).forEach((q, i) => {
    const st = (q && q.settle) || {};
    if (st.by === 'moment' && typeof st.moment === 'string') {
      const p = momentProblem(st.moment, true);
      if (p) out.push([`ask[${i}].settle.moment`, p]);
    }
    if (q && isObj(q.teams) && typeof q.teams.moment === 'string') {
      const p = ctx.grouped === false ? "Nobody on the show is in a group (a tribe, a team): it's only asked of a person" : momentProblem(q.teams.moment, true);
      if (p) out.push([`ask[${i}].teams`, p]);
    }
    // A secret role is one of the show's, recorded by research (the cast's starting roles, recruits).
    if (st.by === 'role' && typeof st.role === 'string' && !roles.has(st.role)) {
      out.push([`ask[${i}].settle.role`, roles.size ? `"${st.role}" isn't one of the show's roles: ${[...roles].join(', ')}` : "The show has no secret roles to settle it"]);
    }
    // A phase (A7): one of the season's, never its first (that starts with Episode 1); asked by phase, a season that has more
    // than one (where each starts is data: the desk confirms it, from research and the results).
    if (Array.isArray(ctx.phases)) {
      const ids = ctx.phases.map((p) => (isObj(p) ? p.id : p));
      if (st.by === 'phase' && typeof st.phase === 'string') {
        const at = ids.indexOf(st.phase);
        if (at < 0) out.push([`ask[${i}].settle.phase`, `"${st.phase}" isn't one of the season's phases`]);
        else if (at === 0) out.push([`ask[${i}].settle.phase`, 'The first phase starts with Episode 1: nothing to settle']);
      }
      if (q && q.asked === 'phase' && ids.length < 2) out.push([`ask[${i}].asked`, 'The season has one phase: ask it once, or each episode']);
    }
    // A group answer names a group someone's on, as research records them after each swap: a show whose cast has none can't.
    if (q && q.answer === 'group' && ctx.grouped === false) out.push([`ask[${i}].answer`, "Nobody on the show is in a group (a tribe, a team): name a person instead"]);
    if (st.by === 'stat' && st.take === 'sum' && isObj(st.points)) for (const k of [...Object.keys(st.points), ...Object.keys(isObj(st.byPosition) ? st.byPosition : {})]) if (!stats.has(k)) out.push([`ask[${i}].settle.points.${k}`, `Nothing counts "${k}": it isn't one of the sport's stats`]);
    if (st.by === 'stat' && typeof st.stat === 'string' && !stats.has(st.stat)) out.push([`ask[${i}].settle.stat`, `Nothing counts "${st.stat}": it isn't one of the sport's stats`]);
    // L1 part 4b: a place's best is its least (1st), so the most of it is the last place, and places don't add up over games.
    else if (st.by === 'stat' && st.take === 'most' && places.has(st.stat)) out.push([`ask[${i}].settle.take`, `${st.stat} is a place: the most of it is the last place, so who places best is the least`]);
    const oneGame = isObj(s.span) && isInt(s.span.from, 1) && s.span.to === s.span.from;
    if (st.by === 'stat' && places.has(st.stat) && q && q.asked === 'once' && !oneGame) out.push([`ask[${i}].asked`, `${st.stat} is a place, which doesn't add up over games: ask it each episode`]);
    // What a sport's final says (ctx.shape, the sports' specContextOf): a team game's, who wins (a side), the total and the margin;
    // a field's and a card's, who wins (a person: a card's bout by `of`). A final asked once is one game's: a game of just one.
    const shape = ctx.shape;
    // L4 part 2: a bracket is a card's draw's (tennis's: ctx.draws), named by its key. L8 part 1's engine items, part 2: or a
    // team sport's playoffs, on a season made of a league's playoffs (its ctx's draws are them: specContextOf's `playoffs`).
    if (st.by === 'final' && st.take === 'bracket' && (shape === 'team' || shape === 'field' || shape === 'card')) {
      const draws = (Array.isArray(ctx.draws) ? ctx.draws : []).map((d) => (isObj(d) ? d.key : d));
      if (shape === 'field' || !draws.length) out.push([`ask[${i}].settle`, shape === 'card' ? "A bracket is a draw's, and this card's bouts aren't in one" : shape === 'team' ? "A team game's bracket is its league's playoffs: this season isn't them" : "A bracket is a draw's (tennis's) or a league's playoffs: a field has none"]);
      else if (typeof st.of === 'string' && st.of && !draws.includes(st.of)) out.push([`ask[${i}].settle.of`, `"${st.of}" isn't one of the draws: ${draws.join(', ')}`]);
    } else if (st.by === 'final' && (shape === 'team' || shape === 'field' || shape === 'card')) {
      // G3 part 3: a field's final has its top few (a podium) too; a team game's and a card's bout have only a winner on top.
      // C4: a team's wins over the game's games is a team game's (asked once over its span: the season call).
      if (st.take === 'wins' && shape !== 'team') out.push([`ask[${i}].settle.take`, "Only a team game's teams win games: a field or a card has no team's wins"]);
      if (st.take === 'top' && shape !== 'field') out.push([`ask[${i}].settle.take`, shape === 'team' ? "A team game has two sides: who wins, the total or the margin, no top few" : "A card's bout has a winner: no top few"]);
      else if (shape !== 'team' && st.take !== 'winner' && st.take !== 'wins' && !(shape === 'field' && st.take === 'top')) out.push([`ask[${i}].settle.take`, `A ${shape}'s final says who wins${shape === 'field' ? ' and its top few' : ''}: no total or margin`]);
      if (st.take === 'top' && q && q.answer !== 'person') out.push([`ask[${i}].answer`, "A field's top few are people: answer person"]);
      if (st.take === 'winner' && q && (q.answer === 'side' || q.answer === 'person') && q.answer !== (shape === 'team' ? 'side' : 'person')) out.push([`ask[${i}].answer`, shape === 'team' ? 'A team game is won by a side: answer side' : `A ${shape} is won by someone: answer person`]);
      if (st.of !== undefined && shape !== 'card' && st.take !== 'wins') out.push([`ask[${i}].settle.of`, "Only a card's bout says whose win: a game has one winner"]);
      if (q && q.draw === true && shape !== 'team') out.push([`ask[${i}].draw`, `A ${shape}'s winner is someone: no draw to pick`]);
      if (q && q.asked === 'once' && !oneGame && st.take !== 'wins') out.push([`ask[${i}].asked`, "A final is one game's: ask it each episode, or once in a game of just one"]);
    } else if (st.by === 'final' && shape === undefined) {
      // G3 part 3b (blind.js): a show's page (no sport's shape) has no game's final to settle it (a podium, a margin: never settled).
      out.push([`ask[${i}].settle`, "A show's episodes have no final score: only a sport's games settle a final"]);
    }
    if (st.by === 'results' && ctx.results === false) out.push([`ask[${i}].settle`, "The show's results don't say who goes home or wins"]);
    else if (st.by === 'results' && ['winner', 'placed', 'top', 'split'].includes(st.take) && ctx.winner === false) out.push([`ask[${i}].settle`, "Nobody wins this show: its results don't crown a winner"]);
    else if (st.by === 'results' && st.take === 'split' && ctx.jury === false) out.push([`ask[${i}].settle`, 'A jury vote split needs a finale a jury decides']);
    if (!opts.league && st.ways !== undefined) wayProblem(st.ways, ctx).forEach((p) => out.push([`ask[${i}].settle.ways`, p]));
    // B0: the next one voted out needs a show that votes people out (ctx.votes).
    if (((st.by === 'results' && st.take === 'votes') || st.about === 'votedOut') && ctx.votes === false) out.push([`ask[${i}].settle`, "Nobody on this show is voted out by the others' votes"]);
    // Each person's points by the game's rules (A8): every moment that scores in them is one research answers.
    if (st.by === 'points') {
      const scoring = moments.filter((m) => !m.off && defaultOf(m.defaultPoints, false) !== 0);
      if (!scoring.length) out.push([`ask[${i}].settle`, "The show's rules score nothing to rank by"]);
      for (const m of scoring) if (!byData(m)) out.push([`ask[${i}].settle`, `${couchWord(m)}, and it scores in a points leaderboard`]);
    }
    // A talk show's calls are what the couch says happened: its word, which only a league's own keeps (Weekly Calls).
    if (st.by === 'calls' && ctx.calls === 'couch' && !opts.league) out.push([`ask[${i}].settle`, "The show's calls are settled by the couch's word here, not its results"]);
    // A13: the trivia key is the season's research's (its trivia run, on in our usual): a season whose research writes none
    // (ctx.trivia false: the desk switched its trivia run off) has nothing to settle it. Unsaid, it's written.
    if (st.by === 'trivia' && ctx.trivia === false) out.push([`ask[${i}].settle`, "This season's research writes no trivia, so nothing settles it"]);
    // docs/PLAN-story-games.md: any show with episodes. A sport's are games, asked about their own way (ctx.stats: what its players are counted by).
    if (st.by === 'see' && Array.isArray(ctx.stats) && ctx.stats.length) out.push([`ask[${i}].settle`, "A sport's games are asked about their own way: who wins, a stat, the total"]);
    if (q.book && ctx.book === false) out.push([`ask[${i}].book`, "This show isn't from a book"]);
    // What a long shot pays, and who the favorite is, come from how likely each of them is. (A guess needs neither: with nobody saying, it's any of them.)
    if ((q.longShots || q.left === 'favorite') && ctx.chances === false) out.push([`ask[${i}].${q.longShots ? 'longShots' : 'left'}`, "Nobody's said how likely any of the nominees is, so there are no long shots and no favorites yet"]);
    // Films are dealt so that nobody's hand is worth much more than another's, which goes by how likely each is; and there have to be films.
    if (q.films && ctx.works === false) out.push([`ask[${i}].films`, "What's nominated isn't films or shows"]);
    else if (q.films && ctx.chances === false) out.push([`ask[${i}].films`, "Nobody's said how likely any of the nominees is yet, so the films can't be dealt evenly"]);
    // A13 part 2: an episode fact only where research says it reliably on the show (ctx.facts: what it returned there, the season
    // tapes' measure and the show's stored episodes: episode-facts.js ratingOf); at the bar (BAR, reliable only until the user says
    // usually too). Left out (a reader that didn't say), not checked, as ctx.trivia.
    if (st.by === 'fact' && isObj(ctx.facts)) {
      const p = EpisodeFacts.factProblem(st.fact, ctx.facts[st.fact]);
      if (p) out.push([`ask[${i}].settle.fact`, p]);
    }
    // A14 part 7: an outside number only for a season linked to its listing there (ctx.tvmaze: the season's TVmaze listing).
    // Left out, not checked, as ctx.trivia.
    if (st.by === 'outside' && ctx.tvmaze === false) out.push([`ask[${i}].settle`, "This season isn't linked to TVmaze, so nothing can settle its episodes' ratings"]);
  });
  // C7: every moment a card is drawn from is the show's, one research answers: its lines are questions and objectives data settles.
  const card = cardOf(s);
  if (card) card.of.forEach((id, i) => {
    const p = typeof id === 'string' && id ? momentProblem(id, true) : null;
    if (p) out.push([`card.of[${i}]`, p]);
  });
  return out;
}
/** L4 part 2: "first", "second"... for a period's end in words (squares' pays: the check's and How it works'), "10th" past ninth. */
const ordinalWord = (n) => ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'][n - 1] || `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
/** A moment's own points for the draft's ownership (a format may give { exclusive, shared }). */
const defaultOf = (d, shared) => (isObj(d) ? d[shared ? 'shared' : 'exclusive'] || 0 : d || 0);

/** "sports", "later" in the order a spec waits for them. */
const STEP_ORDER = ['sports', 'later'];
const STEP_NAMES = {
  sports: 'the sports branch',
  later: 'no step yet',
};

/**
 * What a well-formed spec needs that isn't built, as [{ at, step, problem }]: a value only a later step builds ('sports',
 * 'later'), or, with every value built, what's still to say (an over/under's line: step null) or a combination no game
 * plays yet (step null). Empty: today's engine plays it (typeOf gives its league type). For the wizard to say what isn't
 * there yet, and G2's sports requests.
 */
function specWaitsFor(spec) {
  const s = fullSpec(spec);
  // A12 part 1: a game in stages waits for whatever its stages do, and for what a stage can't be yet.
  if (s.stages !== undefined) return stagedWaits(s);
  const out = [];
  const need = (at, step, what) => out.push({ at, step, problem: `${what} comes with ${STEP_NAMES[step]}` });
  const val = (key, at, v, what) => {
    const step = own(VOCAB[key], v);
    if (step && step !== 'now') need(at, step, what);
  };
  // G3 part 3b: a pool's teams and positions play; a group waits.
  for (const where of isObj(s.pool) && isObj(s.pool.where) ? Object.keys(s.pool.where) : []) val('pool.where', 'pool.where', where, where === 'group' ? 'Picking from a group' : 'Picking from ' + where);
  if (isObj(s.get)) val('get.by', 'get.by', s.get.by, 'Squares');
  // A sport's draft (scored by its stats), by whatever way in: a tile, a typed game, one that's sent.
  const sports = isObj(s.get) && s.get.by === 'draft' && isObj(s.score) && s.score.by === 'stats' ? own(SPORT_WAITS['get.order'], s.get.order) : null;
  if (sports && sports !== 'now') need('get.order', sports, 'Bidding on a whole league of players');
  if (isObj(s.get) && isObj(s.get.across)) val('get.across.of', 'get.across.of', s.get.across.of, 'A draft of a guy and a girl each');
  if (isObj(s.get) && isObj(s.get.budget)) val('get.budget.left', 'get.budget.left', s.get.budget.left, "Bidding on waivers with the draft's money left over");
  const count = countKind(s.count);
  if (count) val('count', 'count', count, 'Best ball');
  if (isObj(s.score)) val('score.by', 'score.by', s.score.by, s.score.by === 'squares' ? 'Paying squares' : 'Scoring by stats');
  if (isObj(s.rank)) val('rank.by', 'rank.by', s.rank.by, `Ranking by ${s.rank.by}`);
  val('closes', 'closes', s.closes, `Locking ${s.closes}`);
  (Array.isArray(s.ask) ? s.ask : []).forEach((q, i) => {
    const steps = [own(VOCAB['ask.answer'], q && q.answer), own(VOCAB['ask.settle'], q && q.settle && q.settle.by), own(VOCAB['ask.fallback'], q && q.fallback)].filter(Boolean);
    const step = STEP_ORDER.slice().reverse().find((x) => steps.includes(x));
    if (step) need(`ask[${i}]`, step, `"${(q && q.ask) || q.id}"`);
  });
  // Said, but not all of it yet: an over/under with no line (ESPN's, or the wizard asks).
  const lines = (Array.isArray(s.ask) ? s.ask : []).map((q, i) => [q, i]).filter(([q]) => isObj(q) && q.answer === 'overUnder' && !isNum(q.line) && q.line !== LINE_GAME);
  const seen = new Set();
  const steps = out.filter((x) => !seen.has(`${x.at}|${x.step}`) && seen.add(`${x.at}|${x.step}`));
  steps.sort((a, b) => STEP_ORDER.indexOf(a.step) - STEP_ORDER.indexOf(b.step));
  if (!steps.length) for (const [q, i] of lines) steps.push({ at: `ask[${i}].line`, step: null, problem: `"${q.ask || q.id}" needs its line` });
  // C2 part 4: a piece with no place in the scoring sequence, saying which and why.
  if (!steps.length) for (const x of noPlace(s)) steps.push({ at: x.at, step: null, problem: `No game plays this way yet: ${x.why}` });
  return steps;
}

/**
 * A game in stages' problems (A12 part 1), each through `add`: 2 to MAX_STAGES stages, each { id, name, game }, its game a spec of
 * its own checked as one (with ctx; the exclusive count only for the first stage, which drafts where the game starts: a later
 * stage's is counted when its draft opens, from who's still in then, RosterLogic.settleDraftShare), never a game in stages itself;
 * in order, each starting where the one before ends (an episode after the one it ends with, or the phase it ends before); the
 * overall; and nothing of its own beyond its stages, the overall, who can join and locked down. `spec` as written (what a stage
 * says), `s` whole.
 */
function stagedProblems(spec, s, ctx, opts, add) {
  const list = s.stages;
  if (!Array.isArray(list) || list.length < 2 || list.length > MAX_STAGES) return add('stages', `A game in stages has 2 to ${MAX_STAGES} of them (one stage is just a game)`);
  // Its own parts are what a game in stages fills (fullStaged): anything else is a stage's to say.
  const fill = { get: { by: 'none' }, count: null, score: { by: 'stages' }, rank: { by: 'total' }, pool: { of: 'cast', where: { stillIn: true } }, ask: [], closes: 'start' };
  for (const k of Object.keys(fill)) if (spec[k] !== undefined && !sameValue(spec[k], fill[k])) add(k, 'A game in stages has its rules in each stage: say them there');
  // Its span runs from its first stage's start to its last's end (settled as any game's is).
  const span = s.span;
  if (!(isObj(span) && (isInt(span.from, 1) || phaseFrom(span.from)) && (span.to === null || isInt(span.to, 1) || phaseTo(span.to)))) add('span', "A game in stages plays from its first stage's start to its last's end");
  for (const k of Object.keys(s)) if (!KEYS.top.includes(k)) add(k, `"${k}" isn't part of a game spec`);
  const e = isObj(s.extras) ? s.extras : {};
  const plain = extrasOf({});
  for (const k of Object.keys(e)) {
    if (k === 'join') {
      if (e.join !== null && !JOINS.includes(e.join)) add('extras.join', 'Who can join: open, ask, locked or null');
    } else if (k === 'lockedDown') {
      if (typeof e.lockedDown !== 'boolean') add('extras.lockedDown', 'lockedDown is true or false');
    } else if (k === 'changes') {
      // A12 part 2: how the game takes a format change, only where one starts a stage.
      const c = e.changes;
      if (!list.some((x) => isObj(x) && (isObj(x.on) || isObj(x.side)))) add('extras.changes', 'How a format change is taken is a game whose stage a change starts (or a side stage)');
      else if (!isObj(c)) add('extras.changes', "How a format change is taken: { ok: 'auto' | 'maker' | 'vote', unanswered: 'start' | 'carry-on' }");
      else {
        for (const x of Object.keys(c)) if (!KEYS.changes.includes(x)) add(`extras.changes.${x}`, `"${x}" isn't part of how a format change is taken`);
        if (own(VOCAB['extras.changes.ok'], c.ok) === undefined) add('extras.changes.ok', "Who starts a stage on a format change: 'auto' (it starts by itself, with an undo), 'maker' (once the maker says so) or 'vote' (once the players vote for it)");
        if (own(VOCAB['extras.changes.unanswered'], c.unanswered) === undefined) add('extras.changes.unanswered', "What happens when the maker hasn't answered by the stage's first lock: 'start' or 'carry-on'");
      }
    } else if (!(k in plain) || !sameValue(e[k], plain[k])) add(`extras.${k}`, `A game in stages' ${k} is each stage's`);
  }
  const ids = new Set();
  const stageOpts = { league: !!(opts && opts.league) };
  const raws = Array.isArray(spec.stages) ? spec.stages : [];
  // A12 part 3: the game's own stages first, its side stages after them.
  const mains = mainCount(raws);
  // A12 part 4b: a game on more than one season (a stage's `season`).
  const multi = onSeasons(raws);
  list.forEach((st, i) => {
    const at = `stages[${i}]`;
    if (!isObj(st)) return add(at, 'Each stage is { id, name, game }');
    for (const k of Object.keys(st)) if (!KEYS.stage.includes(k)) add(`${at}.${k}`, `"${k}" isn't part of a stage`);
    if (typeof st.id !== 'string' || !QUESTION_ID.test(st.id)) add(`${at}.id`, "A stage's id is letters, digits, '.', '_' or '-', up to 40");
    else if (ids.has(st.id)) add(`${at}.id`, `Two stages can't both be "${st.id}"`);
    else ids.add(st.id);
    if (st.name !== null && !(typeof st.name === 'string' && st.name.trim() && st.name.length <= MAX_STAGE_NAME)) add(`${at}.name`, `A stage's name is up to ${MAX_STAGE_NAME} letters, or null`);
    const raw = Array.isArray(spec.stages) && isObj(spec.stages[i]) ? spec.stages[i].game : undefined;
    if (!isObj(raw)) return add(`${at}.game`, 'Each stage is a game: its own spec');
    if (raw.stages !== undefined) return add(`${at}.game.stages`, "A stage is one game: stages don't nest");
    // A14 part 4: secret roles are dealt once for a game, among its seats (the server's deal is the game's, not a stage's).
    if (isObj(raw.score) && raw.score.roles !== undefined) add(`${at}.game.score.roles`, "Secret roles are dealt once for the whole game, so they can't go in a stage yet: make it one game, or take out the roles");
    // A14 part 5: the top scorer's twist is chosen for the whole game, from its own standings.
    if (isObj(raw.score) && raw.score.twist !== undefined) add(`${at}.game.score.twist`, "The top scorer's twist is chosen from the whole game's scores, so it can't go in a stage yet: make it one game, or take out the twist");
    // A14 part 6: a host's turn goes round the whole game's players.
    if (hostCard(raw.card)) add(`${at}.game.card.from`, "The host's turn goes round the whole game's players, so a card a host chooses can't go in a stage yet: make it one game, or draw the card in turn");
    // A12 part 2: a stage a format change starts.
    const rawOn = Array.isArray(spec.stages) && isObj(spec.stages[i]) ? spec.stages[i].on : undefined;
    // A12 part 3: a side stage, beside the game's own.
    const rawSide = Array.isArray(spec.stages) && isObj(spec.stages[i]) ? spec.stages[i].side : undefined;
    // A12 part 4a: a stage alongside the game's own, at the same time.
    const rawWith = Array.isArray(spec.stages) && isObj(spec.stages[i]) ? spec.stages[i].alongside : undefined;
    // A12 part 4b: a stage on another season, checked with that season's ctx (ctx.seasons); a later stage drafts where it starts, from
    // who's still in then: its exclusive count waits for its draft to open.
    const rawSeason = Array.isArray(spec.stages) && isObj(spec.stages[i]) ? spec.stages[i].season : undefined;
    let c = ctx && i > 0 ? { ...ctx, pool: undefined } : ctx;
    if (rawSeason !== undefined) {
      const key = seasonKey(rawSeason);
      if (!isObj(rawSeason) || Object.keys(rawSeason).some((k) => !KEYS.season.includes(k)) || typeof rawSeason.show !== 'string' || !SHOW_ID.test(rawSeason.show) || !isInt(rawSeason.number, 1) || rawSeason.number > MAX_SEASON) {
        add(`${at}.season`, "The season a stage plays on: { show: the show's id, number: the season's number } (left out: the game's own)");
        c = null;
      } else if (i === 0) add(`${at}.season`, "The first stage plays on the game's own season (where the game is made): a later stage can play on another");
      else if (isObj(ctx) && ctx.season === key) add(`${at}.season`, "That's the game's own season: leave season out");
      else if (isObj(ctx)) {
        const other = isObj(ctx.seasons) ? ctx.seasons[key] : undefined;
        if (isObj(other)) c = { ...other, pool: undefined };
        else {
          // A league's own spec was checked on its seasons when it was made: its stage on another season stays as it is.
          if (!(opts && opts.league)) add(`${at}.season`, `${rawSeason.show} ${rawSeason.number} isn't a season set up as a game here`);
          c = null;
        }
      }
    }
    // A12 part 4b: a format change, a grouping that lasts and 'next-stage' read the game's own season's format: one season only.
    if (multi && rawOn !== undefined) add(`${at}.on`, "A stage a format change starts reads the game's own season's format: a game on more than one season gives each stage its start");
    if (multi && rawSide !== undefined) add(`${at}.side`, "A side stage reads the game's own season's groupings: a game on more than one season doesn't have one");
    if (multi && isObj(raw) && nextStageAts(raw).length) add(`${at}.game`, "'next-stage' reads the game's own season's groups: a game on more than one season gives each stage its end (void, or carry-on)");
    let lateStart = false;
    if (rawSide === undefined && rawWith === undefined && i >= mains) add(at, "The game's own stages come first, the stages beside them (side or alongside) after them");
    if (rawWith !== undefined) {
      if (rawWith !== true) add(`${at}.alongside`, 'alongside is true: it plays at the same time as the game\'s own stages (leave it out for one after another)');
      if (i === 0) add(`${at}.alongside`, "The first stage is the game's own: a stage alongside plays at the same time as the game's own stages");
      if (rawSide !== undefined) add(`${at}.alongside`, "A side stage opens when a grouping lasts: it isn't alongside the game too");
      if (rawOn !== undefined) add(`${at}.on`, "A stage alongside plays at the same time as the game's own: it doesn't start on a format change");
      // A12 part 4b: one on another season plays its own span there (episode numbers are each season's own).
      lateStart = rawSeason === undefined ? alongsideSpan(raws, i, list, add) : false;
    } else if (rawSide !== undefined) {
      if (i === 0) add(`${at}.side`, "The first stage is the game's own: a side stage plays beside the game's own stages");
      if (!isObj(rawSide)) add(`${at}.side`, 'A side stage: { held: the episodes a grouping holds before it opens }');
      else {
        for (const k of Object.keys(rawSide)) if (!KEYS.side.includes(k)) add(`${at}.side.${k}`, `"${k}" isn't part of a side stage`);
        if (rawSide.held !== undefined && !(isInt(rawSide.held, 1) && rawSide.held <= MAX_HELD)) add(`${at}.side.held`, `A grouping holds 1 to ${MAX_HELD} episodes before a side stage opens (left out: ${SIDE.held})`);
      }
      if (rawOn !== undefined) add(`${at}.on`, "A side stage opens when a grouping lasts: it doesn't start on a format change too");
      if (isObj(raw.span) && raw.span.from !== undefined && raw.span.from !== null) add(`${at}.game.span.from`, 'It opens where a grouping has lasted: leave its start out');
    } else if (rawOn !== undefined) {
      if (i === 0) add(`${at}.on`, 'The first stage starts where the game does: a later stage can start on a format change');
      if (!isObj(rawOn)) add(`${at}.on`, 'A stage a format change starts: { change: [the kinds that count], again: true for every such change }');
      else {
        for (const k of Object.keys(rawOn)) if (!KEYS.on.includes(k)) add(`${at}.on.${k}`, `"${k}" isn't part of a stage a format change starts`);
        const kinds = rawOn.change;
        // A12 part 2b: an empty list after a stage whose 'next-stage' fallback starts it: nothing else does.
        if (kinds !== undefined && !(Array.isArray(kinds) && (kinds.length || fallsTo(raws, i)) && kinds.every((x) => own(VOCAB['on.change'], x) !== undefined) && new Set(kinds).size === kinds.length)) {
          add(`${at}.on.change`, `The kinds of change that start it, each once: ${TRIGGER_KINDS.join(', ')} (left out: a major one, ${MAJOR.join(', ')})`);
        }
        if (rawOn.again !== undefined && typeof rawOn.again !== 'boolean') add(`${at}.on.again`, 'again is true (a new copy at every such change) or false (the first only)');
      }
      if (isObj(raw.span) && raw.span.from !== undefined && raw.span.from !== null) add(`${at}.game.span.from`, 'It starts where its format change takes effect: leave its start out');
    } else if (fallsTo(raws, i)) {
      // A12 part 2b: the stage before's 'next-stage' fallback starts it.
      if (ownStart(raws[i])) add(`${at}.game.span.from`, "It starts when the stage before can't be played as the groups stand (its 'next-stage' fallback): leave its start out");
    } else if (i > 0 && rawSeason === undefined && !(isObj(raw.span) && raw.span.from !== undefined)) add(`${at}.game.span.from`, 'A stage after the first says where it starts: an episode, a phase of the season, or a format change (on); or plays alongside the game\'s own (alongside: true)');
    const nextRaw = i + 1 < mains ? raws[i + 1] : undefined;
    // BACKLOG 82: a stage the next one's format change (or its 'next-stage' fallback) ends doesn't know its last episode ahead either,
    // nor does a copy made at every such change (on.again: the next copy ends it).
    const changeEnds = (isObj(nextRaw) && (nextRaw.on !== undefined || fallsTo(raws, i + 1))) || (isObj(st.on) && st.on.again === true);
    if (changeEnds && isObj(raw) && isObj(raw.rank) && raw.rank.playoffs !== undefined && raw.rank.playoffs !== null) add(`${at}.game.rank.playoffs`, PLAYOFFS_AT_PHASE);
    if (isObj(nextRaw) && (nextRaw.on !== undefined || fallsTo(raws, i + 1)) && isObj(raw.span) && raw.span.to !== undefined && raw.span.to !== null) {
      add(`${at}.game.span.to`, nextRaw.on !== undefined ? 'It ends where the next stage starts, on its format change: leave its end out' : "It ends where it can't be played as the groups stand and the next stage starts (its 'next-stage' fallback): leave its end out");
    }
    // A later stage drafts where it starts, from who's still in then: its exclusive count waits for its draft to open. A12 part
    // 2b: 'next-stage' is a stage's with a stage after it.
    // A12 part 4a: a stage alongside that starts after the game ends is said once, at its start (its end, the game's, is before it).
    // A12 part 4b: 'next-stage' on a game on more than one season is said once, above.
    specProblems(stageGame(st), c, { ...stageOpts, nextStage: multi || i + 1 < mains })
      .filter((p) => !(lateStart && /^span/.test(p.at)))
      .forEach((p) => add(`${at}.game${p.at ? `.${p.at}` : ''}`, p.problem));
  });
  // One after another: each of the game's own starts where the one before ends (a side stage plays beside them). A12 part 4b: on its
  // own season, the one before on the same season (a stage on another season in between counts its own episodes).
  for (let k = 1; k < Math.min(mains, list.length); k++) {
    const i = prevOnSeason(list, k);
    if (i < 0) continue;
    const a = list[i];
    const b = list[k];
    if (!isObj(a) || !isObj(b) || !isObj(a.game) || !isObj(b.game) || !isObj(a.game.span) || !isObj(b.game.span)) continue;
    // A12 part 2: a stage a format change starts begins where it takes effect, and the one before runs on until then.
    if (isObj(b.on) || isObj(a.on)) continue;
    const end = a.game.span.to;
    const from = b.game.span.from;
    const at = `stages[${k}].game.span.from`;
    if (end === null) add(`stages[${i}].game.span.to`, 'A stage before another ends where the next starts: give it an end (an episode, or the phase the next starts at)');
    else if (phaseTo(end)) {
      if (!(phaseFrom(from) && from.phase === end.phase)) add(at, `It starts where the stage before ends: when ${end.phase} starts`);
    } else if (isInt(end, 1) && phaseFrom(from)) add(at, `It starts where the stage before ends, after its last episode (${end}): or end that one before ${from.phase}`);
    else if (isInt(end, 1) && isInt(from, 1) && from > end + 1) add(at, `It starts where the stage before ends: ${end + 1}, the episode after its last (nothing plays between them)`);
    // A12 part 4a: the game's own stages never overlap; one that plays at the same time is alongside them.
    else if (stagesOverlap(a, b) && ownStart(raws[k])) add(at, `It starts where the stage before ends: ${end + 1}, the episode after its last; to play at the same time, put it after the game's own stages with alongside: true`);
  }
  outsideOverlaps(list, mains, add);
  const o = s.overall;
  if (!isObj(o)) return add('overall', 'The overall is { by: points | places | wins, places? }');
  for (const k of Object.keys(o)) if (!KEYS.overall.includes(k)) add(`overall.${k}`, `"${k}" isn't part of the overall`);
  if (own(VOCAB['overall.by'], o.by) === undefined) add('overall.by', "How the stages add up: points (each stage's total added up), places (points for where you finish each) or wins (stages won)");
  if (o.places !== undefined) {
    const p = o.places;
    if (o.by !== 'places') add('overall.places', "Points for each place are the overall by places'");
    else if (!(Array.isArray(p) && p.length >= 1 && p.length <= MAX_PLACES && p.every((x) => isNum(x) && x >= 0 && x <= MAX_QUESTION_POINTS) && p.every((x, j) => j === 0 || x <= p[j - 1]))) {
      add('overall.places', `Points for 1st, 2nd and on: 1 to ${MAX_PLACES} numbers, 0 to ${MAX_QUESTION_POINTS}, none more than the place before`);
    }
  }
}
/**
 * A12 part 4b (4a's Noticed item 5): a bingo card and a call are each person's for the season's episode, not a stage's, so two stages
 * of bingo (or of Weekly Calls) on one season that can play at the same time would both count the same lines (or calls), and a side
 * stage of either would count them in every copy. Refused, with why: stages beside the game's own (alongside) against any other of
 * the same kind on the same season, unless both spans are episodes that don't meet (the game's own stages one after another never
 * do; a phase can't be told until it's known). `list` whole.
 */
function outsideOverlaps(list, mains, add) {
  const kindOf = (st) => {
    const k = isObj(st) && isObj(st.game) && st.game.stages === undefined ? playsAs(stageGame(st)) : null;
    return k === 'weekly-bingo' || k === 'weekly-calls' ? k : null;
  };
  const words = (k) => (k === 'weekly-bingo' ? { game: 'bingo', one: 'card', many: 'lines' } : { game: 'Weekly Calls', one: 'call', many: 'calls' });
  const span = (st) => (isObj(st.game.span) ? st.game.span : {});
  const apart = (a, b) => {
    const [x, y] = [span(a), span(b)];
    const end = (v) => (v === null || v === undefined ? Infinity : isInt(v, 1) ? v : null);
    if (!isInt(x.from, 1) || !isInt(y.from, 1) || end(x.to) === null || end(y.to) === null) return false;
    return end(x.to) < y.from || end(y.to) < x.from;
  };
  list.forEach((st, i) => {
    const k = kindOf(st);
    if (!k) return;
    const w = words(k);
    // (One that says alongside too is refused for that already.)
    if (isSide(st)) return isAlongside(st) ? undefined : add(`stages[${i}].side`, `A side stage makes a copy for each grouping that lasts, and a ${w.one} is each person's for the episode, not a grouping's: every copy would count the same ${w.many}. Make it another kind`);
    for (let j = 0; j < i; j++) {
      if (kindOf(list[j]) !== k || isSide(list[j]) || !sameSeason(list[j], st) || (j < mains && i < mains) || apart(list[j], st)) continue;
      add(`stages[${i}]`, `Two stages of ${w.game} on one season can't play at the same time: a ${w.one} is each person's for the episode, so both would count the same ${w.many}. Play them one after another, or make one another kind`);
      return;
    }
  });
}
/**
 * A12 part 4a: a stage alongside the game's own plays inside the game: from its start on, ending by where it ends (both as episodes,
 * or the same phase it ends before; an episode end against a phase end can't be told until the phase is known). `raws` as written,
 * `list` whole. Whether it starts after the game ends (said here: its own span's problems then aren't said again).
 */
function alongsideSpan(raws, i, list, add) {
  const raw = isObj(raws[i]) ? raws[i].game : undefined;
  const span = isObj(raw) && isObj(raw.span) ? raw.span : {};
  const mains = mainCount(raws);
  const spanOf = (st) => (isObj(st) && isObj(st.game) && isObj(st.game.span) ? st.game.span : {});
  const gFrom = spanOf(list[0]).from;
  // A12 part 4b: where the game ends on its own season: its last own stage there.
  const homes = list.slice(0, mains).filter((x) => !stageSeason(x));
  const gTo = homes.length ? spanOf(homes[homes.length - 1]).to : undefined;
  const at = `stages[${i}].game.span`;
  if (isInt(span.from, 1) && isInt(gFrom, 1) && span.from < gFrom) add(`${at}.from`, `It plays inside the game: from Episode ${gFrom} on`);
  if (isInt(span.from, 1) && isInt(gTo, 1) && span.from > gTo) {
    add(`${at}.from`, `It plays inside the game: start it by Episode ${gTo}, where the game ends`);
    return true;
  }
  if (span.to === undefined) return false;
  if (isInt(gTo, 1) && !(isInt(span.to, 1) && span.to <= gTo)) add(`${at}.to`, `It plays inside the game: end it by Episode ${gTo}, where the game ends`);
  else if (phaseTo(gTo) && !(isInt(span.to, 1) || (phaseTo(span.to) && span.to.phase === gTo.phase))) add(`${at}.to`, `It plays inside the game: end it by where the game ends, before ${gTo.phase}`);
  return false;
}
/** What a game in stages waits for (A12 part 1): each stage's waits, and a stage at an episode or a phase after one a format change
 *  starts (A12's later parts). A stage of bingo or Weekly Calls and stages at the same time play since part 4a. */
function stagedWaits(s) {
  const out = [];
  const list = Array.isArray(s.stages) ? s.stages : [];
  list.forEach((st, i) => {
    if (!isObj(st) || !isObj(st.game)) return;
    specWaitsFor(stageGame(st)).forEach((x) => out.push({ ...x, at: `stages[${i}].game${x.at ? `.${x.at}` : ''}` }));
    // A12 part 2: after a stage a format change starts, every stage starts on one too (one at an episode or a phase: later parts; a
    // stage beside the game's own isn't one of them).
    if (!isObj(st.on) && !isBeside(st) && list.slice(0, i).some((x) => isObj(x) && isObj(x.on))) out.push({ at: `stages[${i}].game.span.from`, step: 'later', problem: "A stage at an episode or a phase after one a format change starts comes with A12's later parts" });
  });
  if (!out.length) for (const x of noPlace(s)) out.push({ at: x.at, step: null, problem: `No game plays this way yet: ${x.why}` });
  return out;
}

module.exports = {
  canCaptain, withCaptain, captainFits, CAPTAIN_TIMES,
  KEYS, SPEC_VERSION, VOCAB, SPORT_WAITS, TAKES, SETTLES_FOR, SEASON_TAKES, EACH_SETTLES_FOR, NAMES, NUMBERS, MAX_WINDOW, LATE_HOURS, windowed,
  RANKS, MAX_ORDER, MAX_WITHIN, MAX_CHIPS, MAX_PAIRS, WAGERS, WAGER_TOTAL, ODDS, oddsTimes, MAX_SPLIT, SPLIT_LEAST, SPLIT_STEP, splitBet, MAX_BANK, BANK, MAX_BONUS, BONUS_LINE, bankOf, drawsOnBank, isTicket, ticketOf, MAX_TICKET_LEGS, MAX_PAYS, TICKET, SHARES, SHRINK_PER, LEGS, MAX_LEGS, MAX_TIMES, MAX_WHEN, WHEN, MAX_JOINED, JOINED, multipliersOf, MAX_BOUNTY, BOUNTY, bountyOf, MAX_ROLE_SEATS, MAX_ROLE_POINTS, MAX_ROLE_NAME, ROLES, rolesOf, MAX_TWISTS, MAX_TWIST_NAME, MAX_TWIST_HOURS, TWIST, twistOf, PRESETS, PRESET_TYPES, TYPE_PRESETS, PRESET_LABELS, NO_WAIVERS, DRAFT_ROOM,
  MAX_GROUP_SLOTS, GROUP_SLOTS, MAX_IR, covers, poolFilter, needsPeople, poolCount, inFilter, MAX_LIVES, MAX_COOP_LIVES, MAX_BUYBACKS, MAX_MULLIGANS, MAX_BUYBACK_COST, BUYBACK, SECOND_PICK, NEVER, poolParts, poolWays,
  DRAFT_ACROSS, DRAW_OWN, spreadBounds, needsProblems, slotsProblems, MAX_BUDGET, BUDGET, CAP, AUCTION, MAX_BIDS, ceilingFor, budgetParts, PAID_EACH, paidOf, paidWaivers, TRADE, MARKET_LEFT,
  marketWaivers, marketOf, waiverOwnOf, waiverMoves, KEEP, keepParts, SEATS, MAX_SEAT_PEOPLE, seatPeople, FORGOT, guessable, guessFits, guesses, teamsOf,
  MAX_RACE, MAX_CUTS, MAX_CUT_OUT, CUT, CUT_AT, knockoutParts, DRAFT_END, POOL_END, ANSWERS_END, COOP, answerParts, livesQuestion, questionsGame, isPool, poolByPoints, lastedQuestion,
  MATCHUPS, MATCHUP_KEYS, NEW_TIE, newTies, MAX_PLAYOFF_TEAMS, playoffRounds, matchupParts, TEAMS, MAX_PLAYER_TEAMS, MAX_TEAM_NAME, teamParts,
  MAX_CATEGORIES, CATEGORY_RANKS, categoriesOf, categoryParts,
  LINE_GAME, SQUARE_GRIDS, SQUARE_TAKES, SQUARE_EMPTY, SQUARE_UNREAD, SQUARES, MAX_SQUARE_PAYS, BRACKET_ROUNDS, squaresParts, ordinalWord,
  HANDICAP, MAX_HANDICAP, handicapParts,
  WEEKS, MAX_PICKS, MAX_ONLY, momentsPick, weekParts, momentWorth,
  MAX_CARD, CARD, CARD_OUT_HOURS, CARD_FALLBACK, CARD_TAKES, CARD_ANSWERS, MAX_HOST_HOURS, HOST_CARD, drawInTurn, cardOf, botCard, hostCard, chosenCard, hostLines, rankedLines, cardLines, cardWaiting, cardEach, questionLines, isCardQuestion, isCardLine, cardMoment, onlyCard, onlyAt, askOf, linesAsked, lifeRides,
  REPLACE_RULES, WINDOW_SCHEDULES, WAIVER_FEELS, WAIVER_ORDERS, WAIVER_HOURS, DRAFT_TIMERS, MAX_BET_POINTS, JOINS, ORDER_OF,
  MAX_TEAM, MAX_STARTERS, MAX_BENCH, MAX_LINEUP_TEAM, MAX_QUESTIONS, MAX_PICK, MAX_QUESTION_POINTS, MAX_OPTIONS, YES_NO,
  CALLS, finaleQuestions, finaleOf, finaleIn, draftQuestions, draftPlayable, isCalls, isTrivia, isSee, isFact, isOutside, OUTSIDE, MAX_OUTSIDE_DAYS, outsideKey, isPlayers, PLAYERS, isBeat, BEAT, BEATS, callsAsk, fullQuestion, optionRange, playable,
  fullSpec, typeOf, playsAs, flagsOf, sizesOf, specProblems, placeRange, specWaitsFor, waiversFit, asYouGo, fillsAt, halfwayAt, picksInTurn, swapsAsYouGo, finaleFits, betsFit, countKind, presetOf, sameValue, own,
  spanStart, spanPhase, spanEnd, spanEndPhase, phaseTo,
  MAX_STAGES, MAX_STAGE_NAME, MAX_PLACES, OVERALL, STAGE_KINDS, stageGames, stagesOverlap,
  ON_CHANGE, CHANGES, MAX_COPIES, stageOn, stageGame, stageLeagueGame, madeAs, nextStageAts, fallsTo,
  SIDE, MAX_HELD, stageSide, mainCount, stageAlongside, isBeside,
  SHOW_ID, MAX_SEASON, stageSeason, seasonKey, sameSeason, onSeasons, crosses,
};
