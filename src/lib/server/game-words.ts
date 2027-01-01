import { castOrder } from "@/lib/game/cast-order.js";
import * as Words from "@/lib/game/game-words/index.js";
import type { AnswerResult, CheckResult, MomentRating, Pack, PackInput } from "@/lib/game/game-words/index.js";
import * as Small from "@/lib/game/game-words/order/index.js";
import type { PageFacts } from "@/lib/game/start-gallery/index.js";
import * as Capabilities from "@/lib/game/game-spec/capabilities.js";
import { beside, besideUnit } from "@/lib/game/game-spec/beside";
import { SCALE, scaledTable } from "@/lib/game/formats/scale";
import type { SpecContext } from "@/lib/game/game-spec/index.js";
import tracker from "../../../tests/fixtures/engine-capabilities.json";
import { askBot, askBotStatus } from "./ask-bot";
import { comersOf, SHOWN, teamThere, toCome } from "./came-in";
import { isSuperAdminUser, isUuid, type SessionUser } from "./auth-helpers";
import { couchMembers, requireCouch } from "./couches";
import { oftenOn } from "./show-often";
import { HttpError, pool } from "./db";
import { chancesSaid, nomineesIn, worksIn } from "./outside-numbers";
import { stageContext } from "./engine-lab";
import { seenThrough } from "./guard";
import { seasonSchedules } from "./schedule";
import { games, seasonHeaders } from "./show-space";
import { startFrom } from "./start-game";
import { groupsGoingInto } from "@db/format-timeline.js";
import { whoIsIn } from "@db/who-is-in.js";
import { groupOf, sportOf } from "@/lib/sports";
import { sportGames, sportPageContext, sportStandard, statWords } from "@/lib/sports/page";
import { toStartBy } from "@/lib/sports/week-count";
import { seasonTail } from "@/lib/game/season-name.js";
import { pluralWord, showWords } from "@/lib/game/show-words";

// The Start-a-game GPT's words to a game (docs/PLAN-start-a-game-gpt.md step G1; POST /api/seasons/[seasonId]/game-words): someone
// on a show's page types the game they want; our bot drafts it from the context pack (what the app knows about the page, gathered
// here) and the engine's manual (generated from the spec's VOCAB, its examples the capability tracker's requests), and our check
// (src/lib/game/game-words/check.js) decides what's a game: the spec, what the wizard asks, what it can't do yet. A moment the show
// doesn't have gets the reliability ask (a second, short question) and, rated at the bar, an offer to add it. A typed change goes
// back to the bot with the game so far. Nothing here makes a game: the wizard (U0/U1) shows the result and Start a game makes it.
//
// The bot is asked with search off and priority "now" (llm-browser-api's queue: it waits only for the question the bot is already
// answering). Every ask is a row of game_word_asks (0214): the daily cap's count and the record to measure the prompt on. The
// pack shows the cast as the asker has seen it (their mark: guard.ts seenThrough), so nothing the wizard says can spoil an exit.
// No UI in G1: the route answers JSON for the wizard to come.
//
// D3 live (docs/PLAN-describe-anything.md): a show's first ask goes to Describe's small ask first (src/lib/game/game-words/order:
// GPT picks from the Start-a-game gallery's menu, our catalog builds the game and our check judges it, or it offers "Did you want
// this, or that?"), and today's request is its fallback, only when our check refuses the small answer (Decided 4).

/** Asks one person can make in a day: a first ask or a typed change each (the desk aside). Make it a game's is 5 shows. */
export const GAME_ASKS_A_DAY = 10;
/** At most this many new moments rated for one ask: one rating ask for them all (U1: momentsPrompt), else one each. */
const MOMENT_ASKS = 3;
/** Words that ask for moments to be made up ("create 9 wacky moments"): how many (1 to 9, 3 unsaid), else null (BACKLOG 42). */
const COUNT: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
function inventAsked(words: string): number | null {
  const m = words.match(/\b(?:create|invent|make up|come up with|generate|think up)\b([^.]{0,60}?)\bmoments?\b/i);
  if (!m) return null;
  const k = (m[1].match(/\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\b/i) || [])[1];
  const n = k ? (/^\d+$/.test(k) ? Number(k) : COUNT[k.toLowerCase()]) : 3;
  return Math.max(1, Math.min(9, n));
}
/** What one request may spend on the bot: the route's 300 s, less room to save what came back. */
const BUDGET_MS = 270_000;
/** Don't start a reliability ask with less than this left. */
const MOMENT_NEEDS_MS = 60_000;

/**
 * D3 live: on a show's first ask, the request that made its game, kept with its result (game_word_asks.result) to count: "small"
 * (the small ask's answer), or "fallback" (today's request, asked after our check refused the small ask's answer: `refused` says why
 * and keeps that answer, to tune the small ask on). Absent: today's request alone (a typed change, a held game, a sport's page, and
 * every ask from before D3 went live).
 */
export interface AskedBy {
  request?: "small" | "fallback";
  refused?: { why: string; answer: string };
}

export interface GameWordsResult {
  /** The ask's id: a typed change names it (`change.from`). */
  id: string;
  result: AnswerResult & AskedBy;
  /** How long the bot took, every ask together. */
  seconds: number;
  /** Asks left today (null: no cap, the desk). */
  left: number | null;
}

/** The asks someone has made in the last day, and how many they have left (null: no cap, the desk). An ask the bot never
 *  answered (its error kept) isn't counted: a bot that's down doesn't use up anyone's day; nor is a pick of games (G3 part 2: no bot). */
export async function asksToday(user: SessionUser): Promise<{ used: number; left: number | null }> {
  const { rows } = await pool.query("SELECT count(*)::int AS n FROM game_word_asks WHERE user_id = $1 AND created_at > now() - interval '1 day' AND error IS NULL AND picked IS NULL", [user.id]);
  const used = rows[0].n as number;
  return { used, left: isSuperAdminUser(user) ? null : GAME_ASKS_A_DAY - used };
}

/** G3: at most this many of a sport's players in the pack (a team's whole season casts every team it plays: its first teams'
 *  first), and this many games (the next to play, then the last few played). */
const SPORT_CAST = 150;
const SPORT_GAMES = 16;
const SPORT_PLAYED = 3;

/** A slate's cadences, each its episode's word (G3 part 2, part 1's Noticed): NFL week 9 is "Week 9", never "Game 9". */
const CADENCES = new Set(["day", "week", "round"]);

type SportPart = { input: Partial<PackInput>; ctx: SpecContext; games: Words.SportGameSpec[]; league: string; teams: { id: string; name: string }[] };

/**
 * G3: a sport's season's part of the pack, or null when none of its games is linked to a league a sport reads: its league (its linked
 * games' most common), its games (each episode's: when, its sides and which is home, whether it's started, ESPN's line on the total
 * while it's still to play; never a score, so nothing spoils a game someone hasn't watched), its teams, the stats a request can name
 * in their words and its standard game; the ctx a spec on it is checked against (the sport's: sports/page.ts sportPageContext, a
 * playoffs slate's with its bracket); and the sport's standard games for our check's tables.
 */
async function sportPart(seasonId: string, label: string, terms: { castaway?: string | null; people?: string | null; episode?: string | null }, now: Date): Promise<SportPart | null> {
  const [{ rows }, { rows: slate }] = await Promise.all([
    pool.query(
      `SELECT e.episode, e.event_id, e.league, COALESCE(f.name, e.name) AS name, COALESCE(f.starts_at, e.starts_at) AS starts_at, COALESCE(f.teams, e.teams) AS teams,
              f.state, f.called, CASE WHEN jsonb_typeof(f.odds->'overUnder') = 'number' THEN (f.odds->>'overUnder')::float8 END AS line
         FROM season_events e LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
        WHERE e.season_id = $1 ORDER BY e.episode, starts_at NULLS LAST`,
      [seasonId]
    ),
    pool.query("SELECT stage, cadence, league FROM sports_slates WHERE season_id = $1", [seasonId]),
  ]);
  const counts = new Map<string, number>();
  for (const r of rows) if (sportOf(r.league)) counts.set(r.league, (counts.get(r.league) ?? 0) + 1);
  // BACKLOG 469 (f): a slate made in the preseason has no game linked yet (they're linked as they near: slate.ts AHEAD_DAYS): its
  // league is the slate's own.
  const league = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ((slate[0]?.league as string | undefined) || undefined);
  const sport = league ? sportOf(league) : null;
  if (!league || !sport) return null;
  const playoffs = slate[0]?.stage === "post";
  const one = terms.castaway?.trim() || "player";
  // A slate's episode is its cadence's (a week of games, a day's), else the show's word for one (a matchup's: a game).
  const cadence = slate[0]?.cadence as string | undefined;
  const part = cadence && CADENCES.has(cadence) ? cadence : terms.episode?.toLowerCase();
  const ctx = sportPageContext(league, { show: label, person: { one: one.toLowerCase(), many: (terms.people?.trim() || `${one}s`).toLowerCase() }, ...(part ? { part: { singular: part, plural: `${part}s` } } : {}), playoffs, slate: slate.length > 0 });
  if (!ctx) return null;
  const at = (v: unknown) => (v ? new Date(v as string).toISOString() : null);
  const all = rows
    .filter((r) => r.league === league)
    .map((r) => {
      const start = at(r.starts_at);
      const started = r.state === "in" || r.state === "post" || (!!start && Date.parse(start) <= now.getTime());
      const sides = (Array.isArray(r.teams) ? (r.teams as { id?: unknown; name?: unknown; home?: unknown }[]) : [])
        .filter((t) => typeof t.id === "string" && typeof t.name === "string")
        .map((t) => ({ id: t.id as string, name: t.name as string, ...(t.home === true ? { home: true as const } : {}) }));
      return { episode: r.episode as number, id: r.event_id as string, ...(r.name ? { name: r.name as string } : {}), ...(start ? { at: start } : {}), sides, started, ...(typeof r.line === "number" && !started ? { line: r.line } : {}), ...(r.called ? { called: r.called as string } : {}) };
    });
  // The games to come first (the next SPORT_GAMES), and the last few played, in the order they're played.
  const ahead = all.filter((g) => !g.started).slice(0, SPORT_GAMES);
  const played = all.filter((g) => g.started).slice(-SPORT_PLAYED);
  const games = [...played, ...ahead];
  const teams = new Map<string, { id: string; name: string }>();
  for (const g of all) for (const t of g.sides) if (!teams.has(t.id)) teams.set(t.id, { id: t.id, name: t.name });
  const standard = sportStandard(league);
  const standardGames = sportGames(league, { playoffs });
  return {
    league,
    teams: [...teams.values()],
    input: {
      sport: { id: sport.id, name: sport.name, league },
      teams: [...teams.values()],
      games,
      ...(all.length > games.length ? { gamesMore: all.length - games.length } : {}),
      // Each episode's games still to start, counted whole (the pack lists only the next SPORT_GAMES: a week's Pick'em setup read
      // "all 15" of the NBA's 53, release 1.1).
      ...(all.length > games.length ? { toStart: toStartBy(all) } : {}),
      stats: statWords(sport),
      ...(standard ? { standard: { ...standard, games: standardGames.map((g) => ({ id: g.id, about: g.about })) } } : {}),
    },
    ctx: ctx as unknown as SpecContext,
    games: standardGames,
  };
}

/**
 * The context pack's input for a season, as `user` has seen it on `couchId`: the show and season, its episodes and the next, its
 * phases, its cast (who's gone and how, through their mark; each one's group now as far as they've seen it, G1 part 4: F3's timeline, else their starting one), the moments research answers (the rules
 * the couch plays by: its own copy, else the season's), and the couch (how many, its games here). And the ctx our check reads, sized
 * by the couch and who's still in as they've seen it.
 */
export async function packFor(user: SessionUser, seasonId: string, couchId: string | null, now = new Date(), /** A game at your own pace: where it starts, so who's in is as it was then (a rewatch's cast is everybody, not who won). */ startsAt: number | null = null, /** Its rules as somebody this far is told them, whoever asks (made-games.ts); absent: as far as they have got. */ told?: number): Promise<{ pack: Pack; ctx: SpecContext; kind: "show" | "sport"; show: string; games: Words.SportGameSpec[] }> {
  // A show's rules beside the rest (a show not yet a game is a 404, thrown only for a show's page: a sport's needn't be one).
  const [headers, schedules, seen, showRules] = await Promise.all([
    seasonHeaders([seasonId]),
    seasonSchedules([seasonId], now),
    seenThrough(user.id, seasonId),
    seenThrough(user.id, seasonId)
      .then((far) => stageContext(seasonId, couchId, told ?? far))
      .catch((e: unknown) => e),
  ]);
  // Everything (results straight away; a sport's season, live) as the largest episode SQL's integer holds.
  const h = headers.get(seasonId);
  if (!h) throw new HttpError(404, "Season not found");
  const mark = Math.min(Number.isFinite(seen) ? seen : 2_147_483_646, startsAt !== null && h.show.kind !== "sport" ? startsAt - 1 : 2_147_483_646);
  const schedule = schedules.get(seasonId);
  const label = `${h.show.name}${seasonTail(h)}`;
  // G3: a sport's page is its linked games' sport (a show of kind sport whose games aren't linked to one ESPN reads is a show's).
  const sport = h.show.kind === "sport" ? await sportPart(seasonId, label, h.show.terms, now) : null;
  const kind = sport ? "sport" : "show";
  // A show's rules (the couch's copy, else the season's); a sport's are the sport's own, and its league's show needn't be a game yet
  // (a matchup's is "Not a game yet" until someone plays one).
  if (!sport && showRules instanceof Error) throw showRules;
  const rules: SpecContext = sport ? sport.ctx : (showRules as SpecContext);
  const [{ rows: cast }, at, members, here, now_, comers, often] = await Promise.all([
    // A sport's people are shown from the game whose box score brought them in (season_cast.shown_from), a show's from the episode they come in at (came-in.ts): through their mark only.
    pool.query(`SELECT id, name, goes_by, tribe_name, role, shown_from, provider_ids IS NOT NULL AS linked FROM season_cast c WHERE season_id = $1 AND ${sport ? "(shown_from IS NULL OR shown_from <= $2)" : SHOWN("c", "$2")} ORDER BY ${castOrder()}`, [seasonId, mark]),
    // Who's gone, and who's with whom: a show's (nobody goes home in a sport, and its groups are its teams).
    sport
      ? Promise.resolve(null)
      : whoIsIn(pool, seasonId, { through: mark }),
    couchId ? couchMembers([couchId]) : Promise.resolve(new Map()),
    couchId ? games(user.id, { couchIds: [couchId], seasonId }) : Promise.resolve([]),
    // G1 part 4: who is with whom now, as far as they've seen (F3's timeline from the season's research): the starting groups until then.
    sport ? Promise.resolve(null) : groupsGoingInto(pool, seasonId, mark + 1),
    // Whoever comes in after that, for a starting team named after one.
    sport ? Promise.resolve([]) : comersOf(seasonId).then((all) => toCome(all, mark)),
    // How often things happen on the show. (A game starts without it: then it goes by the rules alone.)
    sport ? Promise.resolve(null) : oftenOn(seasonId, mark).catch(() => null),
  ]);
  const eps = schedule?.episodes ?? [];
  const next = startFrom(schedule, now);
  const nextEp = eps.find((e) => e.number === next);
  const people = couchId ? (members.get(couchId) ?? []).length : null;
  const input: PackInput = {
    label,
    show: h.show.name,
    ...(h.seasonNumber ? { season: h.seasonNumber } : {}),
    kind,
    // An aired season's game plays at your own pace (docs/PLAN-own-pace-games.md): never "it's over" to the drafter.
    status: h.status === "completed" ? "aired: a game plays at your own pace" : h.status,
    today: now.toISOString().slice(0, 10),
    episodes: {
      aired: eps.filter((e) => e.airAt && Date.parse(e.airAt) <= now.getTime()).length,
      ...(h.episodeCount ? { total: h.episodeCount } : {}),
      next: nextEp ? { number: nextEp.number, ...(nextEp.airAt ? { airs: nextEp.airAt } : {}) } : null,
    },
    phases: sport ? [] : (rules.phases ?? []).map((p) => ({ id: p.id, name: p.name ?? p.id })),
    cast: (sport ? cast.slice(0, SPORT_CAST) : cast).map((c) => {
      // A sport's players: each with their team and position, nobody gone.
      if (sport) return { id: c.id as string, name: c.name as string, in: true, group: (c.tribe_name as string | null) ?? null, role: (c.role as string | null) ?? null };
      const exit = at?.exit(String(c.name));
      const gone = exit ? { episode: exit.episode, how: exit.method ?? undefined } : undefined;
      const key = String(c.name).toLowerCase();
      const began = teamThere((c.tribe_name as string | null) ?? null, comers);
      const group = now_ && now_.has(key) ? now_.get(key)! : began;
      return { id: c.id as string, name: c.name as string, called: (c.goes_by as string | null) ?? null, in: !gone, out: gone ?? null, group: gone ? began : group };
    }),
    ...(sport && cast.length > SPORT_CAST ? { castMore: cast.length - SPORT_CAST } : {}),
    // The show's own word for its people (a baker, a queen): Start a game said "cast members" of every show but Survivor.
    ...(sport ? {} : { castWord: ((one) => ({ one, many: pluralWord(one) }))(showWords(h.show.terms).person.toLowerCase()) }),
    ctx: rules,
    ...(sport ? sport.input : {}),
    couch: couchId ? { people, games: here.filter((g) => !g.archived).map((g) => ({ name: g.name, says: g.gameName })) } : null,
  };
  const pack = Words.packOf(input);
  // G3 part 3b: on a sport's page, everyone as a pool of some teams' or positions' players counts them (their team's ESPN id by its
  // name, their position group from their role), so an exclusive draft from one is counted where it's made.
  const sportIs = sport ? sportOf(sport.league) : null;
  const teamIdOf = new Map((sport?.teams ?? []).map((t) => [t.name.toLowerCase(), t.id]));
  // Only those a league on it has (a sport's league is made of its players with provider ids: make-game.ts).
  // None yet (a team's season made just now, its players still filling): not counted, as a pool with nobody listed isn't.
  // (Round e3x: with each one's roster position as a property, so a pool held to the positions a lineup takes counts right.)
  const poolOf = sportIs ? cast.filter((c) => c.linked).map((c) => ({ team: teamIdOf.get(String(c.tribe_name ?? "").toLowerCase()) ?? null, position: groupOf(sportIs, c.role as string | null), ...(typeof c.role === "string" && c.role.trim() ? { props: { position: [c.role.trim()] } } : {}) })) : null;
  const ctx: SpecContext = { ...rules, ...(h.show.kind === "awards" ? { awards: true as const, chances: await chancesSaid(seasonId), nominees: await nomineesIn(seasonId), works: await worksIn(seasonId) } : {}), ...(often ? { often } : {}), show: label, ...(h.episodeCount ? { total: h.episodeCount } : {}), ...(people ? { couch: people } : {}), ...(pack.cast.length ? { pool: pack.stillIn } : {}), ...(poolOf?.length ? { poolOf } : {}), ...(sport?.teams.length ? { teamList: sport.teams } : {}) };
  return { pack, ctx, kind, show: h.show.name, games: sport?.games ?? [] };
}

/** The manual for a page: generated from VOCAB, its examples the tracker's requests that play there (a sport's: its standard games;
 *  G3 part 2, `team`: a team's page, how to name its games). */
export const manualFor = (ctx: SpecContext, kind: "show" | "sport", show: string, games: Words.SportGameSpec[], team = false) =>
  Words.manualFor(ctx, { kind, examples: Capabilities.rowsOf(tracker as never), show, games, team });

/**
 * A new ask's row (G3 part 2: a season's, or a team's page's: `league` and `team`), counted against the day's cap with itself in it, so
 * asks sent at once can't all slip under it; one over it is taken back with a 429. Its id, and the asks left.
 */
export async function openAsk(user: SessionUser, row: { id?: string | null; seasonId: string | null; league?: string; team?: string; couchId: string | null; from: string | null; words: string; change: string | null }): Promise<{ id: string; left: number | null }> {
  let id: string;
  try {
    const { rows } = await pool.query(
      "INSERT INTO game_word_asks (id, user_id, season_id, league, team, couch_id, change_of, words, change) VALUES (COALESCE($9::uuid, gen_random_uuid()), $1, $2, $3, $4, $5, $6, $7, $8) RETURNING id",
      [user.id, row.seasonId, row.league ?? null, row.team ?? null, row.couchId, row.from, row.words, row.change, row.id ?? null]
    );
    id = rows[0].id as string;
  } catch (e) {
    // The id Describe gave this ask (askState finds it by it) taken already: the same ask sent twice.
    if ((e as { code?: string }).code === "23505") throw new HttpError(409, "That ask is already in");
    throw e;
  }
  const { left } = await asksToday(user);
  if (left !== null && left < 0) {
    await pool.query("DELETE FROM game_word_asks WHERE id = $1", [id]);
    throw new HttpError(429, `You've asked our bot for ${GAME_ASKS_A_DAY} games today. Try again tomorrow, or start one with the taps.`);
  }
  return { id, left };
}

/** Who may start a game on a couch: a member (a viewer can't); none, null. */
export async function couchFor(user: SessionUser, couch: unknown): Promise<string | null> {
  const couchId = typeof couch === "string" && couch ? couch : null;
  if (!couchId) return null;
  if (!isUuid(couchId)) throw new HttpError(400, "couch");
  if ((await requireCouch(user, couchId)) === "viewer") throw new HttpError(403, "Join the couch to start a game on it");
  return couchId;
}

/** Each new moment the check found, rated by the reliability ask while there's time (at most MOMENT_ASKS). */
export async function rateMoments(result: CheckResult, pack: Pack, o: { bot?: string; deadline: number; limit?: number }): Promise<{ result: CheckResult; seconds: number }> {
  const ratings: Record<string, MomentRating> = {};
  let seconds = 0;
  const asked = result.newMoments.slice(0, Math.max(MOMENT_ASKS, o.limit ?? 0));
  // Several at once in one ask (U1: one after another is about two minutes on the slow bot); one alone, its own ask as before.
  if (asked.length > 1 && o.deadline - Date.now() >= MOMENT_NEEDS_MS) {
    try {
      const a = await askBot(Words.momentsPrompt({ pack, moments: asked.map((m) => m.label) }), { bot: o.bot, budgetMs: o.deadline - Date.now(), search: false, priority: "now", use: { feature: "rate-moments" } });
      seconds += a.seconds;
      Words.readMoments(a.answer, asked.length).forEach((r, i) => (ratings[asked[i].label] = r));
    } catch {
      // Unrated: they stay can't-yets, as unreliable ones would.
    }
    return { result: Object.keys(ratings).length ? Words.withMoments(result, ratings, { pack }) : result, seconds };
  }
  for (const m of asked) {
    const left = o.deadline - Date.now();
    if (left < MOMENT_NEEDS_MS) break;
    try {
      const a = await askBot(Words.momentPrompt({ pack, moment: m.label }), { bot: o.bot, budgetMs: left, search: false, priority: "now", use: { feature: "rate-moments" } });
      seconds += a.seconds;
      ratings[m.label] = Words.readMoment(a.answer);
    } catch {
      // Unrated: it stays a can't-yet, as an unreliable one would.
    }
  }
  return { result: Object.keys(ratings).length ? Words.withMoments(result, ratings, { pack }) : result, seconds };
}

/** The small ask's page and its prompt for their words (D3 live), or null when our catalog can't lay its menu out (a bug: logged, and
 *  the ask goes to today's request, as before D3). */
function smallAsk(words: string, ctx: SpecContext, pack: Pack): { pg: PageFacts; prompt: string } | null {
  try {
    const pg = Small.pageFor({ ctx, pack });
    return { pg, prompt: Small.prompt(words, pg) };
  } catch (e) {
    console.error("[game-words] the small ask's prompt, so today's request instead:", e);
    return null;
  }
}

/**
 * Their words to a game (`body`: { words, couch?, change?: { from: an ask's id, words } }): the pack, the manual and the prompt to our
 * bot, then our check, then the reliability ask for each new moment. Capped per person a day; the bot must be answering. U1: a change
 * can be to a game the wizard holds instead of an ask (`change: { spec, game: its name and line, words, button? }`), the quick
 * changes' Creative moments among them (`button: 'creative'`, BUTTONS' words).
 */
export async function gameWords(user: SessionUser, seasonId: string, body: { words?: unknown; couch?: unknown; change?: unknown; ask?: unknown }, bot?: string, now = new Date()): Promise<GameWordsResult> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  if (body.ask != null && !(typeof body.ask === "string" && isUuid(body.ask))) throw new HttpError(400, "ask");
  const couchId = await couchFor(user, body.couch);
  const change = body.change && typeof body.change === "object" ? (body.change as { from?: unknown; words?: unknown }) : null;
  let words = typeof body.words === "string" ? body.words.trim() : "";
  let changeWords: string | null = null;
  let spec: unknown = null;
  let from: string | null = null;
  let carry: { said: unknown[]; assumed: unknown[] } | null = null;
  const button = change && typeof (change as { button?: unknown }).button === "string" && Words.BUTTONS[(change as { button: string }).button] ? (change as { button: string }).button : undefined;
  const held = change && !(change as { from?: unknown }).from && (change as { spec?: unknown }).spec;
  if (held) {
    // A game the wizard holds (a rail game, a shuffle, a typed one changed since): its spec and the words that name it.
    const c = change as { spec?: unknown; game?: unknown; words?: unknown };
    if (!c.spec || typeof c.spec !== "object" || Array.isArray(c.spec)) throw new HttpError(400, "A change says what game it changes");
    spec = c.spec;
    changeWords = typeof c.words === "string" ? c.words.trim() : "";
    words = typeof c.game === "string" && c.game.trim() ? c.game.trim().slice(0, 300) : "A game on this season";
    if (!changeWords) throw new HttpError(400, "Say what to change");
  } else if (change) {
    from = typeof change.from === "string" && isUuid(change.from) ? change.from : null;
    changeWords = typeof change.words === "string" ? change.words.trim() : "";
    if (!from || !changeWords) throw new HttpError(400, "A change says which ask it changes and what to change");
    const { rows } = await pool.query("SELECT words, result, points_scale FROM game_word_asks WHERE id = $1 AND user_id = $2 AND season_id = $3", [from, user.id, seasonId]);
    if (!rows[0]) throw new HttpError(404, "That ask isn't yours");
    const before = inPoints(rows[0].result, rows[0].points_scale) as { spec?: unknown; said?: unknown[]; assumed?: unknown[] } | null;
    spec = before?.spec ?? null;
    if (!spec) throw new HttpError(409, "That ask has no game to change: type it again instead");
    words = rows[0].words as string;
    // What the first ask said and assumed stays backed through the change (the bot quotes only the change's words).
    carry = { said: before?.said ?? [], assumed: before?.assumed ?? [] };
  }
  if (!words) throw new HttpError(400, "Say what game you want");
  if (words.length > 2000 || (changeWords?.length ?? 0) > 2000) throw new HttpError(400, "That's longer than a game needs: 2,000 characters at most");
  // The season (a 404) before the bot (a 503) before the cap (a 429, counted once this ask is a row).
  const { pack, ctx, kind, show, games: standard } = await packFor(user, seasonId, couchId, now);
  if (!(await askBotStatus({ bot })).available) throw new HttpError(503, "Our bot isn't answering right now. Start a game's taps work.");
  // Today's request: the pack and the engine's manual, for a typed change and a held game, and the small ask's fallback.
  const todays = () => {
    const manual = manualFor(ctx, kind, show, standard);
    return change ? Words.changePrompt({ pack, manual, words, spec, change: changeWords!, button }) : Words.gamePrompt({ pack, manual, words });
  };
  // D3 live: a first ask goes to the small ask (a show's about 31,900 characters against today's 50,000; a sport's about 15,000, its
  // page's own games: PLAN-describe-anything D1b), on the page Start a game reads.
  const first = !change ? smallAsk(words, ctx, pack) : null;
  const prompt = first ? first.prompt : todays();
  const { id, left } = await openAsk(user, { id: (body.ask as string | undefined) ?? null, seasonId, couchId, from, words, change: changeWords });
  const deadline = Date.now() + BUDGET_MS;
  let request: AskedBy = {};
  try {
    let asked = await askBot(prompt, { bot, budgetMs: BUDGET_MS, search: false, priority: "now", use: { feature: "game-words", seasonId, couchId } });
    let seconds = asked.seconds;
    let result: AnswerResult;
    // The small answer kept: a game that plays, a choice of games that play, or the game they mean said not built yet (checkOrder).
    const small = first ? Small.checkOrder(asked.answer, first.pg, words) : null;
    if (small?.result && !small.refused) {
      result = small.result;
      request = { request: "small" };
    } else {
      if (small) {
        // Decided 4: our check refused it (it can't be read, or no game in it plays here), so today's request, in what's left of the
        // same budget: still one ask against their day. A bot that fails either ask is the error below, as before.
        request = { request: "fallback", refused: { why: small.refused ?? "it can't be read", answer: String(asked.answer).slice(0, 4000) } };
        asked = await askBot(todays(), { bot, budgetMs: deadline - Date.now(), search: false, priority: "now", use: { feature: "game-words", seasonId, couchId } });
        seconds += asked.seconds;
      }
      // A change's quotes come from what they typed now or first; what the first ask said and assumed comes with it (carry).
      result = Words.checkAnswer(asked.answer, { ctx, pack, words: change ? `${words}\n${changeWords}` : words, kind, carry: carry as never, games: standard });
    }
    // Moments they asked to be made up (BACKLOG 42): one short ask of the creative quick change's kind, rated with the rest.
    // How many they asked to be made up: the drafter's count (it reads their words against the show's moments), else the phrase check.
    const told = /"invent"\s*:\s*(\d{1,2})/.exec(String(asked.answer));
    // Its 0 is never invent; above 0, an explicit count in their words wins over its own (it counts their examples: the 3 of "create 9").
    const phrase = inventAsked(words);
    // The small ask's game takes them as today's does; its choice or its "not built yet" has no game to add them to yet.
    const invent = change || result.state === "unreadable" || (request.request === "small" && !result.spec) ? null : !told ? phrase : Number(told[1]) > 0 ? Math.min(9, Math.max(Number(told[1]), phrase ?? 0)) : null;
    if (invent && result.state !== "unreadable" && result.newMoments.length < Math.min(18, 2 * invent)) {
      try {
        const made = await askBot(Words.inventPrompt({ pack, words, n: Math.min(18, 2 * invent) - result.newMoments.length }), { bot, budgetMs: deadline - Date.now(), search: false, priority: "now", use: { feature: "game-words-invent", seasonId, couchId } });
        seconds += made.seconds;
        const list: unknown = JSON.parse(String(made.answer).match(/\[[\s\S]*\]/)?.[0] ?? "[]");
        const have = new Set(result.newMoments.map((m) => m.label.toLowerCase()));
        for (const q of Array.isArray(list) ? list : []) {
          const label = typeof q === "string" ? q.trim().slice(0, 140) : "";
          if (!label || have.has(label.toLowerCase())) continue;
          have.add(label.toLowerCase());
          result.newMoments.push({ label, what: label });
          result.cantYet.push({ what: label, why: "A moment made up for your game: add it and research answers it after each episode.", nearest: null, newMoment: label });
        }
      } catch {
        // The game stands without them.
      }
    }
    if (result.state !== "unreadable" && result.newMoments.length) {
      const rated = await rateMoments(result, pack, { bot, deadline, limit: invent ? Math.min(18, 2 * invent) : undefined });
      result = rated.result as AnswerResult;
      seconds += rated.seconds;
    }
    // The answer that made the game (the small ask's, or today's request's), and which request it was (AskedBy).
    const kept = { ...result, ...request };
    await pool.query("UPDATE game_word_asks SET answer = $2, result = $3, seconds = $4 WHERE id = $1", [id, asked.answer, JSON.stringify(kept), seconds]);
    return { id, result: kept, seconds, left };
  } catch (e) {
    const why = e instanceof Error ? e.message : "failed";
    // Today's request failing after the small answer was refused says so, for the record (it doesn't count against their day).
    const error = request.refused ? `${why.slice(0, 300)} (today's request, after the small ask's answer was refused: ${request.refused.why})` : why;
    await pool.query("UPDATE game_word_asks SET error = $2 WHERE id = $1", [id, error.slice(0, 500)]);
    throw e;
  }
}

/** An ask that has neither its game nor an error by now never will: the route stops at 300 s (its maxDuration). */
const ASK_GIVES_UP_MS = 330_000;

/** What an ask came to, its game's numbers in points: one answered before a show's points were scaled (migration 0559) says them in steps. (A sport's is as it was.) */
function inPoints<T>(result: T, scale: number): T {
  const r = result as { spec?: { score?: { points?: Record<string, number> } } } | null;
  if (scale === SCALE || !r?.spec) return result;
  const spec = beside(r.spec, false) as typeof r.spec;
  return { ...r, spec: spec.score?.points && besideUnit(r.spec, false) > 1 ? { ...spec, score: { ...spec.score, points: scaledTable(spec.score.points) } } : spec } as T;
}

/**
 * An ask by the id the phone gave it (GET /api/seasons/[seasonId]/game-words?ask=): the way back to a game someone was waiting for
 * when the phone's connection dropped (it slept, a network change). On 2026-12-05 two of the user's asks finished on the server
 * after the phone had given up with "Failed to fetch". The game once it's in (as the POST answers), `{ asking: true }` while the
 * bot is still at it, the ask's error (502, as the bot's failures are), 504 once it can't still be asking, 404 when no ask of
 * theirs has that id (it never got here).
 */
export async function askState(user: SessionUser, seasonId: string, id: string, now = Date.now()): Promise<GameWordsResult | { id: string; asking: true }> {
  if (!isUuid(seasonId) || !isUuid(id)) throw new HttpError(404, "That ask isn't here");
  const { rows } = await pool.query("SELECT result, seconds, error, created_at, points_scale FROM game_word_asks WHERE id = $1 AND user_id = $2 AND season_id = $3", [id, user.id, seasonId]);
  const row = rows[0] as { result: AnswerResult | null; seconds: number | null; error: string | null; created_at: Date; points_scale: number } | undefined;
  if (!row) throw new HttpError(404, "That ask isn't here");
  if (row.result) return { id, result: inPoints(row.result, row.points_scale)!, seconds: row.seconds ?? 0, left: (await asksToday(user)).left };
  if (row.error) throw new HttpError(502, row.error);
  if (now - new Date(row.created_at).getTime() > ASK_GIVES_UP_MS) {
    // The route was stopped mid-ask (nothing saved): kept as an error, so it doesn't count against their day (asksToday).
    await pool.query("UPDATE game_word_asks SET error = $2 WHERE id = $1 AND result IS NULL AND error IS NULL", [id, "stopped at the route's time limit"]);
    throw new HttpError(504, "Our AI ran out of time, so it didn't count. Your words are kept: try again.");
  }
  return { id, asking: true };
}
