import { calledOf } from "@/lib/game/cast-name.js";
import type { BoardFace, BoardSeat } from "@/lib/game/game-board";
import type { Edge } from "@/lib/game/game-taps";
import { arePairs } from "@/lib/game/pairs";
import { seasonWorth } from "@/lib/game/points-glance";
import { publicMediaSrc } from "@/lib/game/selectors";
import type { StartBoard } from "@/lib/game/start-board";
import { suggestionsFor } from "@/lib/game/suggested-moments.js";
import { finalName } from "@/lib/sports";
import { startWord } from "@/lib/sports/make-game";
import { fantasySeasonEnd, regularEnd } from "./air-times";
import { questionBook } from "./answers";
import type { SessionUser } from "./auth-helpers";
import { pool } from "./db";
import { stageSays, usualWaivers, weekOf } from "./game-board";
import { seenThrough } from "./guard";
import { copyOf } from "./ours";
import { personName } from "./person-name";
import { savedSets } from "./point-sets";
import { seasonHeaders } from "./show-space";
import { couchGamesOn, type StartOptions } from "./start-game";
import type { WizardPage } from "./start-spec";

// The block for a game nobody's made yet, on a season and a couch (lib/game/start-board.ts `StartBoard`): what a running game's page is told by server/game-board.ts, as far as there is any of
// it before there's a game. It goes with Start a game's own read (start-spec.ts wizardOptions), beside the page the catalogue reads, and it's as far as whoever's starting it has watched.

/** `told`: who hears of it once it's started (start-spec.ts audience): whoever'd be asked in. */
export async function startBoard(user: SessionUser, seasonId: string, o: { opts: StartOptions; page: WizardPage["page"]; told: { userId: string; name: string }[] }): Promise<StartBoard> {
  const { opts, page } = o;
  const { pack, ctx } = page;
  const league = opts.sport?.league ?? null;
  const known = new Set((ctx.moments ?? []).map((m) => m.id));
  const [headers, cast, book, week] = await Promise.all([
    seasonHeaders([seasonId]),
    league ? [] : castOf(seasonId, pack.cast),
    // The rules a game here would play by: the couch's own copy where it has one (as start-spec.ts makes it), else the season's.
    league ? null : Promise.all([opts.couch.id ? couchGamesOn(user, opts.couch.id, seasonId).then((here) => copyOf(here.map((g) => g.leagueId))) : null, seenThrough(user.id, seasonId)]).then(([copy, seen]) => questionBook(seasonId, copy, seen)),
    league ? weekOf(seasonId, league) : null,
  ]);
  const header = headers.get(seasonId);
  const saved = !league && header ? await savedSets({ showId: header.show.id, couchId: opts.couch.id }, user.id) : [];
  const listed = Math.max(opts.from, ...opts.starts.map((e) => e.number), ...opts.ends.map((e) => e.number));
  const total = pack.episodes.total ?? header?.episodeCount ?? null;
  const last = Math.max(total ?? 0, league || total === null ? listed : 0, opts.from);
  // The show's own groups as they stand: whether it has its people in pairs, for a place on a team that holds one.
  const groups = new Map<string, string[]>();
  for (const c of pack.cast) if (c.in && c.group) groups.set(c.group, [...(groups.get(c.group) ?? []), c.name]);
  // How long before its league's regular season is over one won by players' stats is (the NFL's: a week). Only on a league's own weeks: a team's season has none.
  const [reg, fantasy] = league ? await Promise.all([regularEnd(pool, seasonId), fantasySeasonEnd(pool, seasonId)]) : [null, null];
  const rest = reg ? reg.through - reg.fantasy : fantasy ? last - fantasy : 0;
  const you: BoardSeat = { id: user.id, userId: user.id, name: personName(user), you: true, role: "runs" };
  const stages: Edge[] = opts.phases.map((p) => ({ phase: p.id }));
  return {
    season: { part: opts.part.singular.toLowerCase(), parts: opts.part.plural.toLowerCase(), total: last, next: opts.from, end: league ? null : "finale", ...(league || total ? {} : { open: true as const }), ...(league && opts.sport?.playoffs ? { regular: opts.sport.playoffs.through } : {}), ...(rest ? { rest } : {}) },
    facts: {
      sport: league,
      starts: league ? startWord(league) : null,
      phases: Object.fromEntries((ctx.phases ?? []).map((p) => [p.id, stageSays(p.name ?? p.id)])),
      at: Object.fromEntries(opts.phases.flatMap((p) => (p.at !== null ? [[p.id, p.at] as const] : []))),
      runs: league && opts.sport?.playoffs ? { regular: opts.sport.playoffs.through, final: finalName(league) } : null,
      games: week?.games ?? null,
      group: header?.show.terms.tribe || null,
      pairs: groups.size ? arePairs([...groups.values()].map((people) => ({ people }))) : null,
    },
    people: [you, ...o.told.filter((m) => m.userId !== user.id).map((m): BoardSeat => ({ id: m.userId, userId: m.userId, name: m.name, asked: true }))],
    cast: cast.filter((c) => !c.out),
    gone: cast.filter((c) => c.out).at(-1) ?? null,
    ...(week?.match ? { match: week.match } : {}),
    // At your own pace a season's been and gone: it starts where they are, or at the top.
    starts: [...opts.starts.map((e) => e.number), ...(opts.ownPace ? [] : stages)],
    ends: [...Array.from({ length: Math.max(0, last - opts.from + (league ? 1 : 0)) }, (_, i) => opts.from + i), ...stages, null],
    runs: opts.runs,
    worth: book ? seasonWorth(book, known) : [],
    saved: saved.map(({ id, name, base, points }) => ({ id, name, base, points })),
    hints: opts.couch.id && !league ? suggestionsFor(header?.show.kind ?? "competition") : null,
    usual: league ? usualWaivers(league) : {},
    airsAt: opts.starts.find((e) => e.number === opts.from)?.airAt ?? null,
  };
}

/** A show's people with their pictures, in or out as whoever's starting it has seen: those with a picture first, so the first few faces are faces. */
async function castOf(seasonId: string, cast: WizardPage["page"]["pack"]["cast"]): Promise<BoardFace[]> {
  const { rows } = await pool.query<{ id: string; photo_url: string | null }>("SELECT id, photo_url FROM season_cast WHERE season_id = $1", [seasonId]);
  const photo = new Map(rows.map((r) => [r.id, publicMediaSrc(r.photo_url)]));
  return cast
    .map((c): BoardFace => ({ id: c.id ?? c.name, name: calledOf({ name: c.name, goesBy: c.called }) || c.name, photo: photo.get(c.id ?? "") ?? null, ...(c.in ? {} : { out: true as const }) }))
    .sort((a, b) => Number(!!b.photo) - Number(!!a.photo));
}
