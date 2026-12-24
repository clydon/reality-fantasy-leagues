import type { HubNotes } from "@/lib/game/episode-notes";
import { hubNotes } from "./episode-notes";
import StateLogic from "@/lib/game/state-logic.js";
import { asItStands } from "./answer-points";
import { repeatedReveals, revealedThrough, type AirTime } from "@/lib/game/chat-fold";
import { accoladesOf, fieldOf, rankingsOf, wonAgain, yourNumbers, type Accolade, type GameStanding, type Person, type Rankings, type YourNumbers } from "@/lib/game/couch-standings";
import { wonOf, type Won } from "@/lib/game/whos-won";
import { talkOf, type CouchTalk } from "@/lib/game/couch-talk";
import type { SessionUser } from "./auth-helpers";
import { ALL, hubCards, madeOf } from "./cards";
import { withReactions } from "./chat";
import { couchPointCounts } from "./couch-points";
import { movesCounted } from "@/lib/game/couch-moves";
import { couchMembers, requireCouch } from "./couches";
import { stopwatch } from "./timing";
import { pool } from "./db";
import { couchGifs } from "./episode-gifs";
import { EVERYTHING, seenThrough, sharesSql, switchOn } from "./guard";
import { hiddenFromGroup } from "./late-join";
import { gameName } from "./league-season";
import { leagueStates } from "./league-states";
import { finalStandingAt, gameStanding, movesOf, standingAt } from "./hub-standing";
import { aloneEnd, andList, cardWords, countsWords, endHowOf, firstNightWords, leadOfFlags, leadWords, lifeOf, lifeWords, lineWords, seasonWinnerWords, togetherWords, type EndIn, type LifeState } from "@/lib/game/modules";
import { sportMatch } from "@/lib/game/match-words";
import { nextCut } from "@/lib/game/game-twists";
import { cutRule, cutSide } from "@/lib/game/cut-stand";
import { waitsOnWords } from "@/lib/game/still-to-watch";
import { seasonMarks } from "./marks";
import { seasonSchedules } from "./schedule";
import { couchLines, inChat, inNight, LINES_COUNTED, marksAt, quickOf, readerAt, SPORT_SEASONS } from "./said";
import { runItBack } from "./start-game";
import { followsOf, games, seasonHeaders, type Game, type SeasonHeader } from "./show-space";
import { plansLately, type PlanHow } from "./watch-plans";
import { momentsIn } from "./sports/places";
import type { SportsProvider } from "./sports/types";
import { watchingNow, type WatchingNow } from "./watching-now";
import { wonInOf } from "./whos-won";
import { seasonTail } from "@/lib/game/season-name.js";

// The hub's couch, for More on the couch, your profile's numbers and the feed (docs/PLAN-new-design.md step 8; GET
// /api/couches/[id]/hub): every game the couch plays, read as you may see it, turned into who's won and where everybody came
// (whos-won.ts), Commercial break's "You're playing", By the numbers' couch accolades and your numbers (couch-standings.ts); who
// joins in is Couch points since 2026-10-31, what everyone has done on the couch (couch-points.ts);
// and On the couch, what the couch has been up to and said lately. (Step 12 part 1's taste twin, agreeing with the couch and the
// rating accolades went with Rate it's stars on 2026-11-01: docs/PLAN-gif-reactions.md.)
//
// Spoiler-safe through guard.ts: each game's table is your copy of it at your mark on its season (GhostLogic.viewFor), so
// a place, a title or a streak is never past where you are, and a season only ends for you once you've seen it end. The
// feed's messages are read as the couch chat's are (said.ts): someone else's words since an episode you haven't seen
// aired never leave the server. Only what people share: follows watched privately aren't counted or shown.
//
// Read when the hub opens, never polled (docs/HOSTING.md): each league's state through league-states.ts (a hash each
// when nothing has moved), a few small queries, and the newest 40 messages of the couch's chats.

export interface PlayingGame {
  leagueId: string;
  seasonId: string;
  name: string;
  gameName: string;
  gameType: string;
  label: string;
  /** A sport's one game's when ("Week 12"; BACKLOG 305), else null. */
  when: string | null;
  /** A pick on one sports game or on one week of them, by its league ("football/nfl"): the league's own Games tab keeps those, so your record says
   *  how many and never lists them. Absent on a season's game, a show's or a sport's. */
  picks?: string;
  artUrl: string | null;
  /** Your place as far as you've seen ("T2"), and of how many; null before anything has scored, and in a game with nobody else in it. */
  rank: string | null;
  of: number;
  /** Your points in it, in a game won by points (your record's rows: settings/you-record.tsx); null in any other. */
  points?: number | null;
  /** How many you've won and lost in it, in a game won head to head: what decides it, in place of its points. */
  record?: { wins: number; losses: number; ties: number } | null;
  /** Your longest run of right picks in it, in a pool won by one. */
  run?: number;
  through: number;
  /** How many places you went up (down: under 0) with the last episode you've seen; absent where you held, or there was none before it. */
  moved?: number;
  /** Its season has ended, as far as you've seen: the place is where you finished. */
  ended: boolean;
  /** A game at your own pace (docs/PLAN-own-pace-games.md): its season stays watched at your own pace. */
  ownPace: boolean;
  /** Step A11 part 3: a co-op game's result and lives (everyone shares its place, `rank`); null for any other game. */
  coop?: GameStanding["coop"];
  /** Archived (step 10 part 2b): the Games sheet's Archive group. */
  archived?: boolean;
  /** Its words at a glance as Tonight's card says them (modules.ts cardWords; l1-views-shape.md §3, the Games sheet's row): where it is
   *  in its life as you've seen it, your place or finish (null: no place to say), the fact beside it, and the archived line. */
  life?: LifeState;
  chip?: string | null;
  fact?: string;
  won?: boolean;
  /** You can't score in it any more, as far as you've seen: its place goes quiet, and it asks nothing. */
  out?: boolean;
  line?: string;
  /** Once it's over, who won (Home's champion plate: their faces), and its show (the plate stays until the next game on it starts). */
  winners?: { userId: string | null; name: string }[];
  /** Won (or lost) together: the couch's game, or your team's (couch teams), so its winners are one win, never a tie. */
  together?: "couch" | "team";
  /** Over for you, but someone in it still has episodes to watch that can move it (Bingo, a game at your own pace): `winners` are who
   *  leads, and nobody has won yet (lane 7 part 13: the bell waits for the last of you, and Home named a winner). */
  waiting?: boolean;
  showId?: string;
  /** The episode to come when its points count more ("Ep 6 counts double"), for a line that says the move that's due (lane 7 part 17). */
  counts?: string;
}

export interface FeedItem {
  id: string;
  /** started: someone started a game on the couch (step 10 part 2b; `text` is the game, "Weekly Lineup"). planned: someone
   *  planned a watch along (step 11 part 3; `episode`, `how`, `startsAt`, `going`). bingo: someone called BINGO on an episode
   *  (docs/PLAN-bingo-bank.md step 3; `episode`), opening their card. Never a sport's (the shield: feedFor). */
  kind: "said" | "revealed" | "joined" | "watching" | "started" | "planned" | "bingo";
  userId: string | null;
  name: string;
  at: string;
  /** What they said; the episode they revealed. */
  text?: string;
  /** A GIF they sent (0156): drawn instead of the text. */
  gif?: { id: string; url: string; w: number; h: number; title: string };
  episode?: number;
  /** The show it's about, and where it opens. */
  seasonId?: string;
  label?: string;
  reactions?: { emoji: string; n: number; mine: boolean }[];
  /** A planned night: the live airing or a shared start, when it starts, and how many are in so far. */
  how?: PlanHow;
  startsAt?: string;
  going?: number;
}

export interface CouchHub {
  couchId: string;
  rankings: Rankings | null;
  /** Who's won, and where everybody came in every game, as far as you've seen (whos-won.ts): every number of games won is counted from it. */
  won: Won;
  /** Every game of yours on the couch (Commercial break's "You're playing" is the ones still going; each poster's best). */
  games: PlayingGame[];
  accolades: Accolade[];
  you: YourNumbers;
  feed: FeedItem[];
  /** The same talk by show, for Channels (couch-talk.ts): words and GIFs up to where you are, and who has something waiting past it. */
  talk?: CouchTalk;
  /** Notes left at an episode, mine alone (episode-notes.ts): what waits for me, what I've reached, what I left. Absent with none, and to an admin
   *  looking as someone. */
  notes?: HubNotes;
  /** Who on the couch is watching something right now, a show or a game, live or at their own pace (watching-now.ts): the top of On
   *  the couch, and the one piece of sports activity it carries (docs/design-round/couch-quiet-journey.md). */
  watching: WatchingNow[];
  /** Play it again (step 10 part 2b): a finished game of yours, and the show's next season to play it again on. */
  again: { leagueId: string; seasonId: string; label: string }[];
}

/** What today's read reads of these games to make their standings and moves itself: their states, their seats (each seat's accounts,
 *  its first first: a team two people share, step A10 part 4b; a seat's face is its first's), when each was made, and your mark on
 *  each of these seasons (seenThrough's). */
async function today(ids: string[], userId: string, seasonIds: string[]) {
  const [states, seats, marks, made] = await Promise.all([
    leagueStates(ids),
    ids.length ? pool.query("SELECT league_id, user_id, player_id FROM league_memberships WHERE league_id = ANY($1::uuid[]) ORDER BY seat_slot, created_at", [ids]) : { rows: [] },
    Promise.all(seasonIds.map(async (id) => [id, await seenThrough(userId, id)] as const)).then((xs) => new Map(xs)),
    ids.length ? pool.query("SELECT id, created_at FROM leagues WHERE id = ANY($1::uuid[])", [ids]) : { rows: [] },
  ]);
  const usersOf = new Map<string, Map<string, string[]>>(ids.map((id) => [id, new Map()]));
  for (const r of seats.rows) {
    if (!r.player_id) continue;
    const on = usersOf.get(r.league_id);
    on?.set(r.player_id, [...(on.get(r.player_id) ?? []), r.user_id]);
  }
  const userOf = new Map<string, Map<string, string>>(ids.map((id) => [id, new Map([...(usersOf.get(id) ?? new Map<string, string[]>())].map(([p, us]) => [p, us[0]]))]));
  const madeAt = new Map(made.rows.map((r) => [r.id as string, new Date(r.created_at).getTime()]));
  return { states, seats: seats.rows as { league_id: string; user_id: string; player_id: string | null }[], usersOf, userOf, madeAt, marks };
}

/** A season mark as a card is keyed: everything as it comes is ALL. */
const cardMark = (seen: number) => (seen === EVERYTHING ? ALL : seen);

/** The hub read through cards (docs/PLAN-settle-once.md step 3, the hub's standings; CARDS_HUB): `readOnly` for an admin looking as
 *  someone (cards.ts Reading), and `where`, filled with each game's card as the shadow's log names it ("game=… seat=… mark=…"). */
export interface HubVia {
  readOnly?: boolean;
  where?: Map<string, string>;
}

type GameGlance = Pick<PlayingGame, "life" | "chip" | "fact" | "won" | "out" | "line" | "winners" | "showId" | "together" | "waiting" | "counts">;

/** A game's words for the one reading, from its standing at their mark, for its row, Who's won and the bell too (push-events.ts; lane 7 part 12), so a
 *  game's end and its finale's eve are never said two ways: `glance` (the Games sheet's row: the composer's lead over its seats, its lifecycle, and the
 *  card's chip and fact, as Tonight's card says them), `lead` (the lead's whole line, "2nd · 2 points behind Jordan"), whether your seat is out of it,
 *  and what the end notice says (modules.ts endNotice; null while it plays). */
export function standingWords(g: GameStanding, userId: string, archived: boolean, seasonLast: number | null) {
  const lead = g.lead ?? { module: leadOfFlags(g), raceTo: null, unit: "points" as const };
  // A team two people share is one seat: one row stands for it, yours when you're on it (with both, you'd tied yourself).
  const me = g.rows.find((r) => r.userId === userId) ?? null;
  const seen = new Set<string>();
  const rows = g.rows.filter((r) => {
    const k = r.seat ?? `${r.userId}:${r.name}`;
    if (seen.has(k) || (me?.seat && r.seat === me.seat && r !== me)) return false;
    seen.add(k);
    return true;
  });
  // A cut to come (a guillotine): your side of it, as the page's plate says it ("At risk · 1 point from safe").
  const coming = lead.cut && me && !me.out ? nextCut(lead.cut, g.from ?? 1, g.through, g.span?.to ?? seasonLast ?? null) : null;
  const side = coming ? cutSide(g.cut, me?.seat) : null;
  // The cut's episode with it (lane 7 part 3: "1 point from safe · cut after Ep 6", as the reveal slide says it).
  const cut = side ? { ...side, after: coming?.after ?? null, rule: cutRule(g.cut, coming?.after, lead.cut!.out) } : null;
  const words0 = leadWords({
    lead: lead.module,
    cut,
    seats: rows.map((r) => ({ name: r.name, place: r.place, value: r.weeks ?? (r.record ? r.record.wins + r.record.ties / 2 : r.total), you: r.userId === userId, out: !!r.out, lives: r.lives ?? null, record: r.record ?? null, side: r.side && r.sidePoints != null ? { id: r.side, points: r.sidePoints } : null, split: r.split ?? null, ...(r.alone !== undefined ? { alone: r.alone } : {}) })),
    raceTo: lead.raceTo,
    coop: g.coop ? { lives: g.coop.lives, result: g.coop.result } : null,
    match: g.part ? sportMatch(g.match) : (g.match ?? null),
    unit: lead.unit,
    parts: g.part,
  });
  // A game in stages has a stage's places and its own: these are the overall's ("2nd overall · 4 points behind Jordan"; part 13).
  const words = lead.stages && me && words0.fact ? { ...words0, fact: `Overall · ${words0.fact.charAt(0).toLowerCase()}${words0.fact.slice(1)}` } : words0;
  const life0 = lifeOf({ archived, over: g.ended, from: g.from ?? null, through: g.through, last: g.span?.to ?? null }, seasonLast);
  // A turn-based draft on now (lane 7 part 6: riley's row said "Starts Ep 1 · 4 playing" while alex picked): its turn.
  const life = g.draft && life0 === "before" ? ("draft" as const) : life0;
  const top = rows.filter((r) => r.place === 1);
  // Before the start, what the game asks in its own terms (the watch along's first night): "first to 50 wins", "pick 2 a night".
  const mates = lead.module === "teams" && me?.side ? rows.filter((r) => r !== me && r.side === me.side).map((r) => r.name) : [];
  const firstCut = life === "before" && lead.cut ? nextCut(lead.cut, g.from ?? 1, Math.max(0, (g.from ?? 1) - 1), g.span?.to ?? seasonLast ?? null) : null;
  const first = life === "before" ? firstNightWords({ lead: lead.module, parts: g.part, match: g.match ?? null, mates, raceTo: lead.raceTo, cutAfter: firstCut?.after ?? null, cutOut: lead.cut?.out ?? null, coop: g.coop ? { lives: g.coop.lives } : null, asks: lead.asks ?? null, playing: fieldOf(g.rows) }) : null;
  // At the end, how it was won in the game's unit ("won by 6 points", "reached 50 first").
  const how = life === "end" || life === "archived" ? endHowOf({ lead: lead.module, seats: rows.map((r) => ({ place: r.place, value: r.weeks ?? r.total, lives: r.lives ?? null, out: !!r.out, side: r.side && r.sidePoints != null ? { id: r.side, points: r.sidePoints } : null, ...(r.record ? { wins: r.record.wins } : {}) })), coop: g.coop ?? null, unit: lead.unit, raceTo: lead.raceTo, cut: !!lead.cut, parts: g.part, final: g.match?.final ? (g.part ? "the championship" : true) : false }) : null;
  // Nobody else in the game (lane 7 part 19): its number and what it's measured against, never a place or a win.
  const alone = rows.length === 1 && me?.alone !== undefined ? aloneEnd({ lives: me.lives ?? null, out: !!me.out, alone: me.alone }, words) : null;
  const lw0 = lifeWords({
    alone,
    life,
    game: g.name,
    starts: g.from ?? null,
    playing: fieldOf(g.rows),
    first,
    how,
    draft: g.draft ? { yours: g.draft.yours, who: g.draft.turn, sealed: g.draft.sealed ?? null } : null,
    winners: top.map((r) => (r.userId === userId ? "You" : r.name)),
    you: me ? { place: me.place, tied: rows.some((r) => r !== me && r.place === me.place), won: me.place === 1 } : null,
    ended: g.span?.to ?? g.through,
  });
  // Lane 7 part 3 (Home's champion plate): a game won together says so ("The couch won", never "You and Jordan and 2 more tied for
  // 1st"), and couch teams by the team, as the reveal slide does ("Your team won", "Jordan and Sam won · your team was 2nd"; it said
  // "You and You tied for 1st").
  const over0 = life === "end" || life === "archived";
  const teams = lead.module === "teams" ? rows.map((r) => ({ name: r.name, place: r.place, side: r.side ?? null, you: r === me })) : null;
  const together = !over0 ? null : togetherWords({ how, alone: rows.length === 1, coop: g.coop ?? null, teams });
  // Only the line's own first words lower ("the couch won", "your team won"): a name keeps its case (it said "jordan and Sam won").
  const lw = together ? { ...lw0, line: life === "archived" ? `Ended Ep ${g.span?.to ?? g.through} · ${together.replace(/^(The|Your) /, (w) => w.toLowerCase())}` : together } : lw0;
  // Before anything's scored, nobody has a place (no "Best 1st"); nor before a point, where points are the measure (lane 5's end: Long
  // Game's row said "1st · Tied with Riley and 2 more" with every call still waiting on the finale).
  const scoreless = lead.module === "points-race" && rows.length > 1 && rows.every((r) => !r.total && r.lives == null && !r.record && !r.weeks) && !g.coop;
  const placed = me && g.from != null && g.through >= g.from && !scoreless ? { place: me.place, tied: rows.some((r) => r !== me && r.place === me.place && !me.side) } : null;
  const w1 = cardWords(words, { life, line: lw.line }, placed, lead.finaleTimes ?? null, g.counts ?? null);
  // (With nothing it's measured against and no move due, the row says how far the number goes: "Through Ep 5".)
  const w0 = !alone || !placed ? w1 : { chip: alone.chip, won: false, fact: (life === "end" || life === "archived" ? alone.fact : w1.fact || alone.fact) || (life === "end" || life === "archived" ? "Final" : `Through Ep ${g.through}`) };
  // A game that scores only at the finale says so (lane 7 part 6: Long Game's "No points yet" said nothing of when).
  const w = scoreless && (life === "mid" || life === "final") ? { ...w0, chip: null, fact: g.winner ? seasonWinnerWords(g.winner) : g.line ? lineWords(g.line) : lead.asks === "points at the finale" ? "Points at the finale" : life === "final" ? "Finale next" : "No points yet" } : w0;
  const over = life === "end" || life === "archived";
  const gone = !over && (!!me?.out || !!words.gone);
  // The couch's game has no places: it won or lost (the check: Together's green "1st" beside your own wins).
  const chip = over && g.coop ? (g.coop.result === "lost" ? "Lost" : "Won") : w.chip;
  // Someone still has episodes to watch that can move it: who leads, and whom it waits on; nobody has won.
  const waits = life === "end" && g.waiting?.length ? g.waiting : null;
  const leaders = top.map((r) => (r === me ? "You" : r.name.split(" ")[0])).sort((a, b) => Number(b === "You") - Number(a === "You"));
  const waitLine = waits ? `${andList(leaders)} ${leaders.length > 1 || leaders[0] === "You" ? "lead" : "leads"} · ${waitsOnWords(waits)}` : null;
  const glance: GameGlance = {
    life,
    chip,
    fact: waitLine ?? w.fact,
    // The couch's own game lost is no win of yours, though everyone shares its place (its "Lost" was the green of a win).
    won: !waits && (g.coop ? over && g.coop.result !== "lost" : w.won),
    ...(gone ? { out: true } : {}),
    line: waitLine ?? lw.line,
    showId: g.showId,
    // The episode to come counts more, on its own for a row whose line is the move that's due.
    ...((x) => (x && !over && !gone ? { counts: `${life === "final" ? "Finale" : `Ep ${g.counts!.episode}`} ${countsWords(x)}` } : {}))((life === "final" ? lead.finaleTimes : null) ?? g.counts?.times ?? null),
    ...(over ? { winners: top.map((r) => ({ userId: r.userId, name: r.name })) } : {}),
    ...(over && (g.coop || teams) ? { together: g.coop ? ("couch" as const) : ("team" as const) } : {}),
    ...(waits ? { waiting: true } : {}),
  };
  const second = rows.filter((r) => r.place === 2);
  const end: EndIn | null = !over ? null : { winners: top.map((r) => (r === me ? "You" : r.name)), you: me ? { place: me.place, tied: rows.some((r) => r !== me && r.place === me.place), won: me.place === 1 } : null, how, second: second.length === 1 ? second[0].name : null, ...(alone ? { alone: alone.line } : {}), coop: g.coop ?? null, teams };
  return { glance, lead: words.line, out: gone, end };
}

/** One game of `userId`'s as they see it at `seen`, read the way the couch's hub reads it (standingAt, a game in stages as it stands),
 *  in words: what the bell says of its end and its finale (push-events.ts). Null with no seat in it, or no season. */
export async function gameWordsAt(userId: string, leagueId: string, seen: number): Promise<ReturnType<typeof standingWords> & { standing: GameStanding; name: string } | null> {
  const g = (await games(userId, { leagueId }))[0];
  if (!g?.seasonId) return null;
  const on = g as Game & { seasonId: string };
  const [read, headers, schedules] = await Promise.all([today([leagueId], userId, []), seasonHeaders([on.seasonId]), seasonSchedules([on.seasonId])]);
  const header = headers.get(on.seasonId);
  const stored = read.states.get(leagueId);
  const seat = read.seats.find((r) => r.user_id === userId)?.player_id ?? null;
  if (!header || !stored || !seat) return null;
  const state = StateLogic.StageLogic.on(stored) ? (await asItStands(leagueId, stored, undefined, { userId })).state : stored;
  const s = await standingAt(leagueId, state, seat, seen, {
    who: (p) => read.userOf.get(leagueId)?.get(p) ?? null,
    onSeat: (p) => read.usersOf.get(leagueId)?.get(p) ?? [],
    seasonId: on.seasonId,
    couchId: on.couchId,
    schedule: schedules.get(on.seasonId),
  });
  const standing = gameStanding(on, header, s);
  // An archived game is over where it stood on Home; the bell says an end only when the game itself has one.
  return { ...standingWords({ ...standing, ended: s.ended }, userId, false, schedules.get(on.seasonId)?.episodeCount ?? null), standing, name: g.name };
}

export async function couchHub(user: SessionUser, couchId: string, opts:{ providers?: SportsProvider[]; cards?: HubVia; quiet?: boolean; /** Theirs to read: not an admin looking as them. */ notes?: boolean } = {}): Promise<CouchHub> {
  const sw = opts.quiet ? stopwatch("hub-shadow", Infinity) : stopwatch("hub");
  // What waits on nothing, all asked at once (docs/PLAN-speed.md: a read is its trips in a row), the door first to be waited for: a refusal
  // is the answer whatever the rest say.
  const door = requireCouch(user, couchId);
  const membersRead = couchMembers([couchId]);
  const gamesRead = games(user.id, { couchIds: [couchId] });
  const behindRead = momentsIn(user.id);
  const watchingRead = sw.time(
    "watching",
    door.then(() => watchingNow(user, couchId, opts.providers)).catch((e) => {
      console.error("[couch-hub] watching now:", e);
      return [] as WatchingNow[];
    })
  );
  // Your bingos (the gallery pass, part 3): every line you've called, on any show's card (bingo comes with every episode, not a game).
  const linedRead = pool.query<{ n: string | null }>("SELECT sum(jsonb_array_length(called_lines))::text AS n FROM bingo_cards WHERE user_id = $1", [user.id]);
  const notesRead = opts.notes
    ? sw.time("notes", door.then(() => hubNotes(user, couchId))).catch((e) => {
        console.error("[couch-hub] notes:", (e as Error).message);
        return null;
      })
    : null;
  for (const p of [door, membersRead, gamesRead, behindRead, watchingRead, linedRead]) p.catch(() => {}); // each awaited below
  await door;
  const [members, everything] = await Promise.all([membersRead, gamesRead]);
  sw.mark("games");
  // A call (BACKLOG 308) is a moment of its game's watch along, not one of the couch's games.
  const all = everything.filter((g) => !g.liveCall);
  const people: Person[] = (members.get(couchId) ?? []).map((m) => ({ userId: m.userId, name: m.name }));
  const list = all.filter((g): g is Game & { seasonId: string } => !!g.seasonId);
  const seasonIds = [...new Set(list.map((g) => g.seasonId))];
  const ids = list.map((g) => g.leagueId);
  const via = opts.cards;
  // Through cards (cards.ts), each game's standing and moves are its card's, served while nothing it was made from has moved: the
  // games aren't read in full, nor their seats, answers or calls. Your marks are kept marks (marks.ts) in place of seenThrough's, and
  // your seat in each game is the card's. Games in stages, Weekly Calls and Weekly Bingo are read today's way (a card's `hub.today`).
  const headersRead = seasonHeaders(seasonIds);
  const schedulesRead = seasonSchedules(seasonIds);
  // Through cards your marks are kept ones, asked now (seasonMarks reads a season's schedule only for one worked out again).
  const keptRead = via ? seasonMarks(user.id, seasonIds, schedulesRead, { readOnly: via.readOnly }) : null;
  // Behind live on one of a sport's games on your own clock (lane 6 part 64), its week waits for you here too: who won a game on it moves
  // the couch's standings.
  const markedBy = (of: Iterable<readonly [string, number]>, on: Awaited<typeof behindRead>) => new Map([...of].map(([id, m]) => [id, Math.min(m, on.get(id)?.before ?? EVERYTHING)] as const));
  const feedRead = keptRead ? sw.time("feed", feedFor(user, couchId, people, list, Promise.all([keptRead, behindRead]).then(([m, on]) => markedBy(m, on)), schedulesRead, headersRead)) : null;
  const coldRead = via ? null : today(ids, user.id, seasonIds);
  // How far you are on each, for what's counted: only what you may read (said.ts LINES_COUNTED).
  const youAt = keptRead ?? coldRead!.then((c) => c.marks);
  const accoladesRead = sw.time("accolades", accoladesFor(user, couchId, people, youAt));
  const pointsRead = youAt.then((m) => couchPointCounts(couchId, people.map((p) => p.userId), user.id, m));
  for (const p of [headersRead, schedulesRead, keptRead, feedRead, accoladesRead, coldRead, pointsRead]) p?.catch(() => {}); // each awaited below
  const [headers, cold, seated, schedules, points, behind] = await Promise.all([
    headersRead,
    coldRead,
    via && ids.length
      ? pool.query("SELECT league_id, user_id, player_id FROM league_memberships WHERE league_id = ANY($1::uuid[]) AND user_id = $2 ORDER BY seat_slot, created_at", [ids, user.id])
      : null,
    schedulesRead,
    pointsRead,
    behindRead,
  ]);
  const mine = new Map<string, string>();
  for (const r of cold ? cold.seats : (seated?.rows ?? [])) if (r.user_id === user.id && r.player_id) mine.set(r.league_id, r.player_id);
  const marks = markedBy(cold ? cold.marks : await keptRead!, behind);
  const cards = via
    ? await hubCards(
        list.filter((g) => !g.stageOf).map((g) => ({ leagueId: g.leagueId, seat: mine.get(g.leagueId) ?? "", markOf: () => cardMark(marks.get(g.seasonId) ?? 0) })),
        { readOnly: via.readOnly }
      )
    : null;
  const cardOf = (g: Game) => cards?.get(`${g.leagueId}|${mine.get(g.leagueId) ?? ""}`);
  // Read today's way through cards: a game whose card says so (its `hub.today`), and one with no card or no hub's part (making it failed,
  // logged: the hub's review, finding 1, a part only Home reads costs the hub nothing). Each other game's standing is its card's.
  const todays = (g: Game) => {
    const part = cardOf(g)?.list.hub;
    return !part || !!part.today;
  };
  if (cards && via?.where) for (const g of list) {
    const c = cardOf(g);
    if (c && !todays(g)) via.where.set(g.leagueId, `game=${g.leagueId} seat=${mine.get(g.leagueId) ?? "-"} mark=${c.mark === ALL ? "all" : c.mark}`);
  }
  const warm = cold ?? (await today(list.filter((g) => !g.stageOf && todays(g)).map((g) => g.leagueId), user.id, []));
  sw.mark(cards ? `states(${cards.size} cards, ${madeOf(cards)})` : "states");

  // Each game as you may see it: now, and one episode back (who moved). The games read side by side, in their order (the hub's speed
  // pass, 2026-12-13: one after another, each game's answers and calls were several database round trips in a row, a dozen games'
  // worth before the hub could answer).
  // A sport's game stood up from its finals, which its stored state hasn't, for Who's won alone (hub-standing.ts finalStandingAt).
  const finals = new Map<string, GameStanding>();
  const standingOf1 = async (g: (typeof list)[number]): Promise<GameStanding | null> => {
    // Step A12 part 1: a stage counts inside its game in stages, whose table (the overall, its stages' tables read as they stand) is
    // the one the couch's standings read.
    if (g.stageOf) return null;
    const part = cards ? cardOf(g)?.list.hub : undefined;
    // Its card's standing, unless it's one read today's way.
    if (part && !part.today) {
      const header = headers.get(g.seasonId);
      if (!header || !part.standing) return null;
      if (part.won) finals.set(g.leagueId, gameStanding(g, header, part.won));
      return gameStanding(g, header, part.standing);
    }
    const stored = warm.states.get(g.leagueId);
    // Step A12 part 4b: a stage on another season at your mark there.
    const state = stored && StateLogic.StageLogic.on(stored) ? (await asItStands(g.leagueId, stored, undefined, { userId: user.id })).state : stored;
    const header = headers.get(g.seasonId);
    if (!state || !header) return null;
    try {
      const at = {
        who: (p: string) => warm.userOf.get(g.leagueId)?.get(p) ?? null,
        onSeat: (p: string) => warm.usersOf.get(g.leagueId)?.get(p) ?? [],
        seasonId: g.seasonId,
        couchId: g.couchId,
        schedule: schedules.get(g.seasonId),
      };
      const [me, seen] = [mine.get(g.leagueId) ?? null, marks.get(g.seasonId) ?? 0];
      const [s, won] = [await standingAt(g.leagueId, state, me, seen, at), await finalStandingAt(g.leagueId, state, me, seen, at)];
      if (won) finals.set(g.leagueId, gameStanding(g, header, won));
      return gameStanding(g, header, s);
    } catch (e) {
      // One unreadable league costs its game, not the hub.
      console.error(`[couch-hub] league ${g.leagueId}:`, e);
      return null;
    }
  };
  const standings: GameStanding[] = await stillWatching((await Promise.all(list.map(standingOf1))).filter((x): x is GameStanding => !!x), new Set(list.filter((g) => g.archived).map((g) => g.leagueId)));
  sw.mark(`standings(${list.length})`);

  // Couch points' moves kept in the games' states (hub-standing.ts movesOf), each credited to everyone on its seat who's on the couch.
  const member = new Set(people.map((p) => p.userId));
  const moves = list
    .filter((g) => !g.stageOf)
    .flatMap((g) => {
      let by: [string, number[]][];
      // A card's moves, a game in stages' and Weekly Calls' too; today's for a game with no card or whose hub's part failed.
      const part = cards ? cardOf(g)?.list.hub : undefined;
      if (part && part.today !== "failed") by = part.moves;
      else {
        const state = warm.states.get(g.leagueId);
        if (!state) return [];
        by = movesOf(state, schedules.get(g.seasonId), warm.madeAt.get(g.leagueId) ?? points.yearStart, (p) => warm.usersOf.get(g.leagueId)?.get(p) ?? []);
      }
      return by.flatMap(([userId, ats]) => (member.has(userId) ? ats.map((at) => ({ userId, at })) : []));
    });
  const rankings = rankingsOf(people, [...points.counts, ...movesCounted(moves, points.yearStart)], points.weekInYear);
  const listed = new Map(list.map((g) => [g.leagueId, g]));
  const wordsOf = (g: GameStanding) => standingWords(g, user.id, !!listed.get(g.leagueId)?.archived, schedules.get(g.seasonId)?.episodeCount ?? null);
  const said = new Map(standings.filter((g) => mine.has(g.leagueId)).map((g) => [g.leagueId, wordsOf(g)]));
  const stood = standings.map((g) => finals.get(g.leagueId) ?? g);
  const twice = wonAgain(stood.filter((g) => g.ended));
  const won = wonOf(
    stood.flatMap((g) => {
      const airAt = schedules.get(g.seasonId)?.episodes.find((e) => e.number === g.through)?.airAt ?? null;
      const how = !g.ended ? null : ((finals.has(g.leagueId) ? null : said.get(g.leagueId)) ?? wordsOf(g)).end?.how;
      return wonInOf(g, headers.get(g.seasonId)!, { airAt, madeAt: listed.get(g.leagueId)?.madeAt, how: how ?? null, twice: twice.has(g.leagueId) }) ?? [];
    }),
    people
  );
  const yours = standings
    .filter((g) => mine.has(g.leagueId))
    .map((g) => {
      const me = g.rows.find((r) => r.userId === user.id);
      const { glance } = said.get(g.leagueId)!;
      // From the second episode it counts: before the first everyone's level.
      const was = me && g.from != null && g.through > g.from ? g.before?.find((r) => r.userId === user.id) : undefined;
      const moved = was ? was.place - me!.place : 0;
      const league = headers.get(g.seasonId)?.sportsLeague;
      const picks = league && (g.when || (g.span && g.span.from === g.span.to)) ? league : null;
      return {
        leagueId: g.leagueId,
        seasonId: g.seasonId,
        name: g.name,
        gameName: g.gameName,
        gameType: g.gameType,
        label: g.label,
        when: g.when ?? null,
        ...(picks ? { picks } : {}),
        artUrl: g.artUrl,
        // A place only once the game has counted an episode you've seen: before its start everyone's level (no "Best 1st").
        // Nor before anyone has a point, where points are the measure (part 15: "1ST" on the show's poster for everyone in an over or under).
        // Nor for somebody playing alone: nobody to be ahead of (part 19), so no "1st" on either Home.
        rank: me && g.rows.length > 1 && g.from != null && g.through >= g.from && !((glance.life === "mid" || glance.life === "final") && !glance.chip) ? me.rank : null,
        // Teams, not rows: a team two people share is one (step A10 part 4b).
        of: fieldOf(g.rows),
        points: me && !me.record && g.from != null && g.through >= g.from && !g.pool && !g.coop && (g.lead?.unit ?? "points") === "points" ? Math.round(me.total * 10) / 10 : null,
        ...(me?.record && g.from != null && g.through >= g.from ? { record: me.record } : {}),
        ...(g.pool && me?.best && (g.lead?.module ?? "streak") === "streak" && g.from != null && g.through >= g.from ? { run: me.best } : {}),
        through: g.through,
        ...(moved ? { moved } : {}),
        ended: g.ended,
        ownPace: g.ownPace,
        coop: g.coop ?? null,
        archived: !!listed.get(g.leagueId)?.archived,
        ...glance,
      };
    });

  const finished = standings.filter((g) => g.ended && yours.some((y) => y.leagueId === g.leagueId));
  sw.mark("rank");
  const [accolades, { feed, talk }, again, watching, lined, notes] = await Promise.all([
    accoladesRead.then((of) => of(standings)),
    feedRead ?? sw.time("feed", feedFor(user, couchId, people, list, Promise.resolve(marks), schedulesRead, headersRead)),
    sw.time("again", runItBack(user, couchId, finished.map((g) => ({ leagueId: g.leagueId, seasonId: g.seasonId, gameType: g.gameType, span: g.span ?? null })))),
    watchingRead,
    linedRead,
    notesRead,
  ]);
  sw.done();
  return {
    couchId,
    rankings,
    won,
    games: yours,
    accolades,
    you: { ...yourNumbers(standings, rankings, user.id), bingos: Number(lined.rows[0]?.n ?? 0) },
    feed,
    talk,
    ...(notes ? { notes } : {}),
    watching,
    again,
  };
}

/** The games over for you that aren't over for everyone: those of `open` (still-to-watch.ts: a game at your own pace, a late joiner, Bingo)
 *  who haven't watched as far as they could still play (GameStanding.waiting, their names in the table's order). The game's page, the
 *  reveal and the bell wait by the same rule. One small query, and a person's own mark read only where their follow is short of the end,
 *  side by side. Someone who doesn't share where they are is counted unnamed (waitsOnWords), as the chat's reveal line leaves them out. An
 *  archived game waits on nobody. */
export async function stillWatching(standings: GameStanding[], archived: ReadonlySet<string>): Promise<GameStanding[]> {
  const open = standings.filter((g) => g.ended && !archived.has(g.leagueId) && g.open);
  if (!open.length) return standings;
  const { rows } = await pool.query<{ league_id: string; user_id: string; player_id: string; seen: number | null; shares: boolean }>(
    `SELECT m.league_id, m.user_id, m.player_id, f.seen_through AS seen, ${switchOn("where", "m.user_id")} AS shares
       FROM unnest($1::uuid[], $2::uuid[]) AS g(league_id, season_id)
       JOIN league_memberships m ON m.league_id = g.league_id AND m.user_id IS NOT NULL AND m.player_id IS NOT NULL
       LEFT JOIN show_follows f ON f.user_id = m.user_id AND f.season_id = g.season_id`,
    [open.map((g) => g.leagueId), open.map((g) => g.seasonId)]
  );
  const waiting = new Map<string, string[]>();
  await Promise.all(
    open.map(async (g) => {
      const short = rows.filter((r) => ((s) => s && (s.at ?? r.seen ?? 0) < s.to)(r.league_id === g.leagueId ? g.open![r.player_id] : undefined) && g.rows.some((x) => x.seat === r.player_id));
      const behind = (await Promise.all(short.map(async (r) => ((s) => (s.at !== undefined ? r : seenThrough(r.user_id, g.seasonId).then((m) => (m < s.to ? r : null))))(g.open![r.player_id])))).filter((r) => !!r);
      const on = (seat: string | undefined) => behind.filter((r) => r.player_id === seat);
      const names = [...new Map(g.rows.filter((x) => on(x.seat).length).map((x) => [x.seat, on(x.seat).every((r) => r.shares) ? x.name : ""])).values()];
      if (names.length) waiting.set(g.leagueId, names);
    })
  );
  return waiting.size ? standings.map((g) => (waiting.has(g.leagueId) ? { ...g, waiting: waiting.get(g.leagueId) } : g)) : standings;
}

/**
 * By the numbers' couch accolades: what people share (open follows, of those who share Where I am), how much they've said this
 * month, the games; and the watch along's (step 13 part 3): reactions said to the couch and episodes watched along on it this
 * month, only on shows each follows openly and only from those who share them (My watch along reactions, When I'm watching: step
 * 15 part 3's What your couch sees, as their reactions and who's on now are heard), counted, never which. First to finish (step 14
 * part 2): each streaming season's earliest on the couch to reach its last episode (show_follows.finished_at), among you and those
 * who follow it openly and share Where I am, only on seasons you've finished yourself (so it says nothing your finale's verdict
 * doesn't) and two or more of them watch. Read beside the games' standings, and made of both once those are in.
 */
async function accoladesFor(user: SessionUser, couchId: string, people: Person[], youAt: Promise<ReadonlyMap<string, number>>): Promise<(standings: GameStanding[]) => Accolade[]> {
  const [{ follows, headers }, { rows }, { rows: reacted }, { rows: along }, { rows: finishes }] = await Promise.all([
    followsOf(user.id, people.map((p) => p.userId)).then(async (all) => {
      const follows = all.filter((f) => f.following && !f.private);
      return { follows, headers: await seasonHeaders(follows.map((f) => f.seasonId)) };
    }),
    youAt.then((m) =>
      pool.query(
        `SELECT c.user_id, count(*)::int AS n FROM ${LINES_COUNTED("$1", "$2::uuid", ["$3", "$4"])} c
          WHERE ${inChat("c")} AND c.created_at > now() - interval '30 days' GROUP BY c.user_id`,
        [user.id, couchId, ...marksAt(m)]
      )
    ),
    youAt.then((m) =>
      pool.query(
        `SELECT r.user_id, count(*)::int AS n
           FROM (SELECT c.user_id, c.season_id, c.created_at FROM ${LINES_COUNTED("$2", "$1::uuid", ["$3", "$4"])} c WHERE ${inNight("c")}
                 UNION ALL SELECT w.user_id, w.season_id, w.created_at FROM watch_reactions w WHERE w.couch_id = $1 AND ${quickOf("w")}) r
          WHERE r.created_at > now() - interval '30 days' AND ${sharesSql("reactions", "r.user_id", "r.season_id")}
          GROUP BY r.user_id`,
        [couchId, user.id, ...marksAt(m)]
      )
    ),
    // A watch along counts once its clock has run a minute (opening one and closing it isn't watching along).
    pool.query(
      `SELECT p.user_id, count(DISTINCT (s.season_id, s.episode))::int AS n
         FROM watch_session_people p JOIN watch_sessions s ON s.id = p.session_id
        WHERE s.couch_id = $1 AND p.joined_at > now() - interval '30 days' AND ${sharesSql("now", "p.user_id", "s.season_id")}
          AND s.clock_ms + CASE WHEN s.running_since IS NULL OR s.running_since > now() THEN 0
                ELSE EXTRACT(EPOCH FROM (now() - s.running_since)) * 1000 END >= 60000
        GROUP BY p.user_id`,
      [couchId]
    ),
    pool.query(
      `WITH counted AS (
         SELECT f.season_id, f.user_id, f.finished_at FROM show_follows f
          WHERE f.user_id = ANY($1::text[]) AND (f.user_id = $2 OR (f.following AND NOT f.private AND ${switchOn("where", "f.user_id")})))
       SELECT DISTINCT ON (c.season_id) c.user_id, c.finished_at, ss.drop_at, s.name AS show_name
         FROM counted c JOIN show_seasons ss ON ss.id = c.season_id JOIN shows s ON s.id = ss.show_id
        WHERE ss.release = 'binge' AND c.finished_at IS NOT NULL AND ss.episode_count > 0
          AND EXISTS (SELECT 1 FROM show_follows me WHERE me.user_id = $2 AND me.season_id = c.season_id AND me.seen_through >= ss.episode_count)
          AND (SELECT count(*) FROM counted o WHERE o.season_id = c.season_id) >= 2
        ORDER BY c.season_id, c.finished_at`,
      [[...new Set([user.id, ...people.map((p) => p.userId)])], user.id]
    ),
  ]);
  return (standings) => accoladesOf({
    firstFinishes: finishes.map((r) => ({
      userId: r.user_id as string,
      showName: (r.show_name as string).replace(/^The /, ""),
      at: new Date(r.finished_at).getTime(),
      dropAt: r.drop_at ? new Date(r.drop_at).getTime() : null,
    })),
    reactions: new Map(reacted.map((r) => [r.user_id as string, r.n as number])),
    watchAlongs: new Map(along.map((r) => [r.user_id as string, r.n as number])),
    people,
    follows: follows.flatMap((f) => {
      const h = headers.get(f.seasonId);
      // Shows alone: a sport's season is nobody's "show on your list", nor what most of you watch (one match between two teams is a season each).
      return h && !h.sportsLeague ? [{ userId: f.userId, showId: h.show.id, showName: h.show.name.replace(/^The /, "") }] : [];
    }),
    messages: new Map(rows.map((r) => [r.user_id as string, r.n as number])),
    games: standings,
  });
}

const FEED_SIZE = 6;

/**
 * On the couch: the newest of what's been said in the couch's chats (folded past where you are, as the chat folds:
 * someone's words since an episode you haven't seen aired are left out), who revealed what, who joined, who
 * started watching a show they don't play (openly), and who planned a watch along (step 11 part 3). Who revealed what and who
 * started watching what only from those who share Where I am (step 15 part 3).
 *
 * Shielded from sports (docs/design-round/couch-quiet-journey.md; the user, 2026-12-06: "I almost want the couch to be shielded from
 * the majority of sports activity"): nothing said in a sport's season or its games, no sports game started, no victory lap, no league
 * followed. A league's talk stays in its own Chat; the one sports line the couch gets is who's watching now (watching-now.ts).
 */
async function feedFor(
  user: SessionUser,
  couchId: string,
  people: Person[],
  list: (Game & { seasonId: string })[],
  marksRead: Promise<Map<string, number>>,
  schedulesRead: ReturnType<typeof seasonSchedules>,
  headersRead: ReturnType<typeof seasonHeaders>
): Promise<{ feed: FeedItem[]; talk: CouchTalk }> {
  // A sport's seasons (a team's, a league's slate, a matchup's) and their games are left out from the start (the shield, above).
  const heads = await headersRead;
  const shows = list.filter((g) => heads.get(g.seasonId)?.show.kind !== "sport");
  const seasonOf = new Map(shows.map((g) => [g.leagueId, g.seasonId]));
  const ids = shows.map((g) => g.leagueId);
  // Who joined the couch lately, who started a game, and who started watching something openly that they don't play: a show, or a
  // sport's league; never a season made for a game (a team's season, a matchup: sports_matchups), which is a game's scope, not
  // something anyone set out to watch (the user, 2026-11-29: "noise the couch doesn't need to know about").
  const member = new Map(people.map((p) => [p.userId, p.name]));
  const newsRead = Promise.all([
    // Someone joining a couch that was already going: not its founders (on it from the start), and not you.
    pool.query(
      `SELECT m.user_id, m.joined_at FROM couch_members m JOIN couches c ON c.id = m.couch_id
        WHERE m.couch_id = $1 AND m.user_id <> $2 AND m.joined_at > now() - interval '60 days' AND m.joined_at > c.created_at + interval '1 minute'`,
      [couchId, user.id]
    ),
    pool.query(
      `SELECT f.user_id, f.season_id, f.created_at FROM show_follows f
        WHERE f.user_id = ANY($1::text[]) AND f.following AND NOT f.private AND ${switchOn("where", "f.user_id")} AND f.created_at > now() - interval '60 days'
          AND NOT EXISTS (SELECT 1 FROM sports_matchups sm WHERE sm.season_id = f.season_id)
          AND f.season_id NOT IN (${SPORT_SEASONS})
          AND NOT EXISTS (SELECT 1 FROM league_memberships m JOIN leagues l ON l.id = m.league_id
                           JOIN shows s ON s.slug = l.settings->>'showId'
                           JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
                          WHERE m.user_id = f.user_id AND ss.id = f.season_id)`,
      [people.map((p) => p.userId)]
    ),
    // Games started in the new design (step 10 part 2b): their first line in Recent changes.
    pool.query(
      `SELECT c.league_id, c.user_id, c.created_at, l.name, l.settings->>'leagueTypeId' AS type FROM league_changes c JOIN leagues l ON l.id = c.league_id
        WHERE c.league_id = ANY($1::uuid[]) AND c.kind = 'game.start' AND c.created_at > now() - interval '60 days'`,
      [ids]
    ),
    // Planned nights (step 11 part 3): never a title, only when and who's in.
    plansLately(couchId),
    // A line called (bingo step 3), as the call's notice goes: on a show you follow, an episode you've seen (lane 5, C24: held until
    // then, a card of your own no exception), by someone who shares their games on it. Their card is spoiler-guarded.
    pool.query(
      `SELECT c.user_id, c.season_id, c.episode, (SELECT min((x->>'at')::timestamptz) FROM jsonb_array_elements(c.called_lines) x) AS at
         FROM bingo_cards c
        WHERE c.user_id = ANY($1::text[]) AND c.user_id <> $2 AND jsonb_array_length(c.called_lines) > 0 AND ${sharesSql("play", "c.user_id", "c.season_id")}
          AND EXISTS (SELECT 1 FROM show_follows f WHERE f.user_id = $2 AND f.season_id = c.season_id AND f.following
                        AND f.seen_through >= c.episode)`,
      [people.map((p) => p.userId), user.id]
    ),
  ]);
  newsRead.catch(() => {}); // awaited below

  // Where I am on each show, and what it's called, asked once a show: a chat may be about one the couch has no game on (it only watches it).
  const asked = new Map<string, Promise<{ mark: number; airs: AirTime[]; header: SeasonHeader | undefined }>>();
  const mineOn = (id: string) => {
    if (!asked.has(id))
      asked.set(
        id,
        Promise.all([
          marksRead.then((m) => m.get(id) ?? seenThrough(user.id, id)),
          schedulesRead.then((m) => m.get(id) ?? seasonSchedules([id]).then((x) => x.get(id))),
          heads.get(id) ?? seasonHeaders([id]).then((x) => x.get(id)),
        ]).then(([mark, s, header]) => ({ mark, airs: (s?.episodes ?? []).map((e) => ({ number: e.number, airAt: e.airAt })), header }))
      );
    return asked.get(id)!;
  };
  // Per season, as its chat decides (couch-chat.ts chatScope): out of the conversation of the couch's games there.
  const outOf = Promise.all(
    [...new Set(shows.map((g) => g.seasonId))].map(async (id) => [id, (await hiddenFromGroup(shows.filter((g) => g.seasonId === id).map((g) => g.leagueId))).has(user.id)] as const)
  ).then((xs) => new Set(xs.filter(([, o]) => o).map(([id]) => id)));
  outOf.catch(() => {}); // awaited by whoever a line needs it for
  const seasonOfLine = (m: { league_id: string | null; season_id: string | null }) => (m.league_id ? seasonOf.get(m.league_id) : m.season_id) ?? undefined;
  // How far each author is on it, where they share that (couch-talk.ts: the episode their words are said with), never sent as it is. A late joiner
  // catching up has no chat in the couch's games yet (Chat opens later), and what waits comes without its words.
  const [open, gifs] = await Promise.all([
    couchLines(user.id, couchId, shows, async (m) => {
      const id = seasonOfLine(m);
      if (!id || (await outOf).has(id)) return null;
      const { mark, airs } = await mineOn(id);
      return readerAt(user.id, mark, airs);
    }),
    couchGifs(user.id, couchId),
  ]);
  const told = [...new Set([...open.map((m) => seasonOfLine(m)!), ...gifs.map((g) => g.seasonId)])];
  const on = new Map(await Promise.all(told.map(async (id) => [id, await mineOn(id)] as const)));
  const headers = new Map([...heads, ...[...on].flatMap(([id, x]) => (x.header ? [[id, x.header] as const] : []))]);
  const label = (seasonId: string) => {
    const h = headers.get(seasonId);
    return h ? `${h.show.name.replace(/^The /, "")}${seasonTail(h)}` : "";
  };
  const items: FeedItem[] = [];
  const shown = open.filter((m) => !m.held);
  const talk = talkOf(
    open.map((m) => ({ user_id: m.user_id, type: m.type, created_at: m.created_at, author_seen: m.author_seen, held: m.held, text: m.text, gif: m.gif, seasonId: seasonOfLine(m)!, authorAt: m.author_at })),
    gifs,
    { me: user.id, members: new Set(people.map((p) => p.userId)), markOf: (id) => on.get(id)?.mark ?? 0, airsOf: (id) => on.get(id)?.airs ?? [] }
  );
  // An episode someone revealed in two of the couch's games is one thing to say (a person and a show together, oldest first).
  const again = repeatedReveals(
    [...shown].reverse().map((m) => ({ id: m.id, userId: m.user_id && `${m.user_id}|${m.league_id ? seasonOf.get(m.league_id) : m.season_id}`, type: m.type, text: m.text }))
  );
  const reacted = new Map((await withReactions(shown.filter((m) => m.type === "message"))).map((m) => [m.id, m.reactions]));
  for (const m of shown) {
    const seasonId = (m.league_id ? seasonOf.get(m.league_id) : m.season_id) as string;
    const base = { id: m.id, userId: m.user_id, name: m.author_name, at: new Date(m.created_at).toISOString(), seasonId, label: label(seasonId) };
    if (m.type === "reveal") {
      const n = revealedThrough(m.text ?? "");
      if (n !== null && m.user_id !== user.id && !again.has(m.id)) items.push({ ...base, kind: "revealed", episode: n });
    } else {
      const r = reacted.get(m.id) ?? {};
      items.push({
        ...base,
        kind: "said",
        text: m.text ?? "",
        ...(m.gif ? { gif: m.gif } : {}),
        reactions: Object.entries(r).map(([emoji, x]) => ({ emoji, n: x.count, mine: x.userIds.includes(user.id) })),
      });
    }
  }

  const [{ rows: joined }, { rows: watching }, { rows: started }, planned, { rows: called }] = await newsRead;
  for (const s of started) {
    const seasonId = seasonOf.get(s.league_id) as string;
    items.push({
      id: `start-${s.league_id}`,
      kind: "started",
      userId: s.user_id,
      name: member.get(s.user_id) ?? "",
      at: new Date(s.created_at).toISOString(),
      // One name a game (the census's first answer): its own, the kind only for one with none.
      text: (s.name as string | null)?.trim() || gameName(s.type),
      seasonId,
      label: label(seasonId),
    });
  }
  const planLabels = await seasonHeaders(planned.map((p) => p.seasonId).filter((id) => !headers.has(id)));
  for (const p of planned) {
    const h = headers.get(p.seasonId) ?? planLabels.get(p.seasonId);
    if (!h || h.show.kind === "sport") continue;
    items.push({
      id: `plan-${p.id}`,
      kind: "planned",
      userId: p.userId,
      name: (p.userId && member.get(p.userId)) || "",
      at: p.at,
      seasonId: p.seasonId,
      label: `${h.show.name.replace(/^The /, "").replace(/\s*\([^)]*\)\s*$/, "")}${seasonTail(h)}`,
      episode: p.episode,
      how: p.how,
      startsAt: p.startsAt,
      going: p.going,
    });
  }
  for (const j of joined) items.push({ id: `join-${j.user_id}`, kind: "joined", userId: j.user_id, name: member.get(j.user_id) ?? "", at: new Date(j.joined_at).toISOString() });
  const calledLabels = await seasonHeaders(called.map((c) => c.season_id as string).filter((id) => !headers.has(id)));
  for (const c of called) {
    const h = headers.get(c.season_id) ?? calledLabels.get(c.season_id);
    if (!h || !c.at || Date.now() - new Date(c.at).getTime() > 60 * 24 * 60 * 60 * 1000) continue;
    items.push({
      id: `bingo-${c.user_id}-${c.season_id}-${c.episode}`,
      kind: "bingo",
      userId: c.user_id,
      name: member.get(c.user_id) ?? "",
      at: new Date(c.at).toISOString(),
      seasonId: c.season_id,
      label: `${h.show.name.replace(/^The /, "")}${seasonTail(h)}`,
      episode: c.episode,
    });
  }
  const watchLabels = await seasonHeaders(watching.map((w) => w.season_id));
  for (const w of watching) {
    const h = watchLabels.get(w.season_id);
    if (!h || h.show.kind === "sport") continue;
    items.push({
      id: `watch-${w.user_id}-${w.season_id}`,
      kind: "watching",
      userId: w.user_id,
      name: member.get(w.user_id) ?? "",
      at: new Date(w.created_at).toISOString(),
      seasonId: w.season_id,
      label: `${h.show.name.replace(/^The /, "")}${seasonTail(h)}`,
    });
  }
  return { feed: items.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, FEED_SIZE), talk };
}
