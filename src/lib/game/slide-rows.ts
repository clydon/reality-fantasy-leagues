import type { Castaway, Episode, LeagueState } from "./types";
import { calledOf } from "./cast-name.js";
import StateLogic from "./state-logic.js";
import { momentNamer } from "./moment-names";
import { telling } from "./episode-view";
import { TOLD_LATER } from "./told-later";
import { finishOf, placeOf, publicMediaSrc } from "./selectors";
import { andList, ordinal } from "./modules";

// The reveal's game slide, every kind of game (lane 8, part 1; docs/design-round/l8-p1-slide-shape.md): what a slide says beside the
// team's own night (episode-view.ts): the points a rule moved (a bounty, a secret role) as rows, the one line a rule earns (a twist,
// extra points, the extras left), a pool's night beside each name, a game in stages' track, a card's goals and who of yours hit them.
// Read from the viewer's own copy at the episode (GhostLogic.viewFor), so nothing past their mark is in it. Pure, for the tests.

const S = StateLogic;
const first = (name: string | null | undefined) => String(name ?? "").split(" ")[0];
const nameOf = (view: LeagueState, playerId: string, me: string) => (playerId === me ? "you" : first((view.players ?? []).find((p) => p.id === playerId)?.name) || "someone");
const castOf = (view: LeagueState, id: string) => view.castaways.find((c) => c.id === id) ?? null;
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Points a rule moved on the night, as a row beside your own: whom it was about, how, and what it did to you. */
export interface MovedRow {
  label: string;
  line: string;
  points: number;
  photo: string | null;
  /** The face's name (the tile), and whether they left tonight (greyed). */
  face: string | null;
  out?: boolean;
}

/** A bounty's rows for one seat (score.bounty): each person voted out who moved points of yours, who of yours did it, or who it was
 *  paid to. Adds up to BountyLogic.episodeLines' points for the seat. */
export function bountyRows(view: LeagueState, ep: Episode, me: string): MovedRow[] {
  const cfg = S.BountyLogic.of(view);
  if (!cfg) return [];
  const holders = new Map<string, string[]>();
  for (const p of view.players ?? []) for (const id of new Set(S.BountyLogic.heldFor(view, ep, p.id))) holders.set(id, [...(holders.get(id) ?? []), p.id]);
  const by = new Map<string, { voters: Set<string>; to: Set<string>; got: number; paid: number }>();
  for (const [voter, target] of S.BountyLogic.votesAt(view, ep)) {
    const hunters = holders.get(voter) ?? [];
    const marks = holders.get(target) ?? [];
    const at = by.get(target) ?? { voters: new Set<string>(), to: new Set<string>(), got: 0, paid: 0 };
    if (hunters.includes(me)) {
      const others = marks.filter((x) => x !== me).length;
      if (others) at.voters.add(voter);
      at.got += others * cfg.points;
    }
    if (marks.includes(me))
      for (const h of hunters)
        if (h !== me) {
          at.to.add(h);
          at.paid += cfg.points;
        }
    by.set(target, at);
  }
  return [...by].flatMap(([target, x]) => {
    const c = castOf(view, target);
    if (!c || (!x.got && !x.paid)) return [];
    // Both ways on one night (a shared cast): each half with its number, so a bounty of 0 still says why.
    const both = x.got > 0 && x.paid > 0;
    const got = x.got ? `Voted out by your ${andList([...x.voters].map((v) => calledOf(castOf(view, v))))}${both ? ` +${r1(x.got)}` : ""}` : null;
    const paid = x.paid ? `${got ? "yours too, paid" : "Paid"} to ${andList([...x.to].map((p) => nameOf(view, p, me)))}${both ? ` −${r1(x.paid)}` : ""}` : null;
    return [{ label: `Bounty on ${x.paid && !x.got ? "your " : ""}${calledOf(c)}`, line: [got, paid].filter(Boolean).join(" · "), points: r1(x.got - x.paid), photo: publicMediaSrc(c.photoUrl), face: c.name, out: true }];
  });
}

/** What a secret role paid this seat in the episode (score.roles), once the roles are out: everything it earned on the night they're
 *  revealed, each night's own after. */
export function roleRow(view: LeagueState, ep: Episode, me: string): MovedRow | null {
  const cfg = S.SecretRoleLogic.of(view);
  const known = cfg ? S.SecretRoleLogic.known(view) : null;
  if (!cfg || !known || !known.holders.includes(me) || ep.number < known.at) return null;
  const exits = cfg.on === "votedOut" ? S.BountyLogic.exitsOf(view) : null;
  const points = ep.number === known.at ? S.SecretRoleLogic.pointsOf(view, me, known.holders) : (S.SecretRoleLogic.episodeLines(view, ep, cfg, known.holders, exits)?.get(me) ?? 0);
  return points ? { label: `You were the ${cfg.name}`, line: `${ep.number === known.at ? "All season, each" : "Each"} of theirs ${cfg.on === "votedOut" ? "voted out" : "who went home"} paid you ${cfg.points}`, points: r1(points), photo: null, face: null } : null;
}

/** The one line a game's own rule earns on the night (the shape's A8), the first that applies: who held the secret role, the top
 *  scorer's twist, an episode that counts more. Null when no rule did anything. */
export function ruleLine(view: LeagueState, ep: Episode, me: string): string | null {
  const roles = S.SecretRoleLogic.of(view);
  const known = roles ? S.SecretRoleLogic.known(view) : null;
  if (roles && known && known.at === ep.number) {
    const others = known.holders.filter((x) => x !== me).map((x) => nameOf(view, x, me));
    if (others.length) return `${andList(others)} ${others.length > 1 ? "were" : "was"} the ${roles.name}${others.length > 1 ? "s" : ""}`;
  }
  const t = S.TwistLogic.at(view, ep.number);
  if (t) {
    const by = (ep as { twist?: { by?: string | null } }).twist?.by;
    return `${t.name || `Points ×${t.times}`} tonight${by ? `, chosen by ${nameOf(view, by, me)}` : ""}`;
  }
  const times = S.ActiveRosterLogic.timesFor(view, ep.number);
  if (times !== 1) return times === 2 ? "Double points tonight" : times === 0.5 ? "Half points tonight" : `Points ×${times} tonight`;
  return null;
}

/** What a game's own rules did this season, newest first (lane 8 part 3, the door's "What changed this season"): a double night and who
 *  chose it, each bounty and whom it moved, the secret role once it's out. From the viewer's own copy, so never past their mark. */
export function seasonChanges(view: LeagueState, me: string): { episodes: number[]; line: string }[] {
  const cfg = S.BountyLogic.of(view);
  const out: { episode: number; line: string }[] = [];
  for (const ep of [...(view.episodes ?? [])].sort((a, b) => b.number - a.number)) {
    if (!S.inPlay(view, ep.number) || !S.episodeHasResults(ep)) continue;
    const rule = ruleLine(view, ep, me);
    if (rule) out.push({ episode: ep.number, line: rule.replace(" tonight", "") });
    const moved = cfg ? S.BountyLogic.episodeLines(view, ep, cfg) : null;
    const seats = moved ? [...moved].filter(([, v]) => v).sort((a, b) => b[1] - a[1]) : [];
    if (!moved) continue;
    const who = [...new Set(S.BountyLogic.votesAt(view, ep).map(([, t]) => t))].map((id) => calledOf(castOf(view, id))).filter(Boolean);
    out.push({ episode: ep.number, line: !seats.length ? `Bounty on ${andList(who)}: nobody gained` : `Bounty on ${andList(who)}: ${(seats.length > 4 ? [...seats.filter(([pid]) => pid === me), ...seats.filter(([pid]) => pid !== me)].slice(0, 3) : seats).map(([pid, v]) => `${nameOf(view, pid, me)} ${v > 0 ? "+" : "\−"}${Math.abs(r1(v))}`).join(", ")}${seats.length > 4 ? ` and ${seats.length - 3} more` : ""}` });
  }
  // The same thing on several nights is one line ("Ep 5, 6 and 12").
  const by = new Map<string, number[]>();
  for (const x of out) by.set(x.line, [x.episode, ...(by.get(x.line) ?? [])]);
  return [...by].map(([line, episodes]) => ({ episodes, line }));
}

interface PoolRow {
  episode: number;
  castawayId: string | null;
  correct: boolean | null;
  forgiven?: boolean;
  /** Left, so it's the guess put in for them (extras.forgot). */
  guessed?: boolean;
  boughtBack?: number;
  second?: { castawayId: string; correct: boolean | null; lifeLost?: boolean; forgiven?: boolean; void?: boolean } | null;
}

/** The night's picks that counted, first then second, each kept or gone. */
export function poolPicks(view: LeagueState, r: PoolRow): { c: Castaway; kept: boolean }[] {
  const one = (id: string | null | undefined, correct: boolean | null) => {
    const c = id && correct !== null ? castOf(view, id) : null;
    return c ? [{ c, kept: !!correct }] : [];
  };
  return [...one(r.castawayId, r.correct), ...(r.second && !r.second.void ? one(r.second.castawayId, r.second.correct) : [])];
}

/** People leaving, in words: "Linnea went home", "Alexis and Linnea went home"; a finalist by their place, never "went home"
 *  (lib/game/exits.ts): "Eric finished 2nd"; and whoever was there when a season nobody wins ended finished it. */
export function leftWords(view: LeagueState, cs: Castaway[]): string {
  const uniq = [...new Map(cs.map((c) => [c.id, c])).values()];
  const as = new Map(uniq.map((c) => [c, finishOf(view, c)]));
  const home = uniq.filter((c) => as.get(c) !== "end" && !(as.get(c) && placeOf(view, c)));
  const said = uniq.filter((c) => !home.includes(c)).map((c) => (as.get(c) === "end" ? `${calledOf(c)} finished the season` : `${calledOf(c)} finished ${ordinal(placeOf(view, c)!)}`));
  return [home.length ? `${andList(home.map((c) => calledOf(c)))} went home` : null, ...said].filter(Boolean).join(", ");
}

/** A seat's night in a pool, beside its name on the ladder: "Linnea went home", "Used a mulligan", "Bought back in", else who it
 *  kept ("Picked Thien"; two picks a night, "Thien and Jelly"). Null for a night with nothing to say (out already, not decided). */
export function poolDid(view: LeagueState, playerId: string, n: number): string | null {
  const r = (S.pickEmHistory(view, playerId).rows as PoolRow[]).find((x) => x.episode === n);
  if (!r || r.correct === null) return null;
  if (typeof r.boughtBack === "number") return "Bought back in";
  if (r.forgiven || r.second?.forgiven) return "Used a mulligan";
  const picks = poolPicks(view, r);
  if (!picks.length) return "No pick";
  const gone = picks.filter((x) => !x.kept).map((x) => x.c);
  return gone.length ? leftWords(view, gone) : `${r.guessed ? "We guessed " : picks.length > 1 ? "" : "Picked "}${andList([...new Set(picks.map((x) => calledOf(x.c)))])}`;
}

/** What can still save a seat after the night, as what it can do: "You can still use a mulligan and buy back in once". A buyback past its
 *  deadline can't, so it isn't said. Null with none, or out of the pool. */
export function extrasLeft(view: LeagueState, me: string, next: number): string | null {
  const parts = S.PickEmLogic.parts(view);
  if (!parts || (!parts.mulligans && !parts.buyback)) return null;
  const h = S.pickEmHistory(view, me) as { mulligans?: number; buybacks?: number; out?: number | null };
  if (h.out != null) return null;
  const ml = parts.mulligans ? Math.max(0, h.mulligans ?? parts.mulligans) : 0;
  const bb = parts.buyback && S.PickEmLogic.canBuyBack(view, parts.buyback, next) ? Math.max(0, h.buybacks ?? parts.buyback.times) : 0;
  const xs = [ml ? `use ${ml === 1 ? "a mulligan" : `${ml} mulligans`}` : null, bb ? `buy back in ${bb === 1 ? "once" : bb === 2 ? "twice" : `${bb} times`}` : null].filter(Boolean);
  return xs.length ? `You can still ${xs.join(" and ")}` : null;
}

/** What a seat in a pool on lives has left, in the bell's words: "2 lives, a mulligan and a buyback left". The same reading as
 *  extrasLeft's: a buyback past its deadline isn't said. */
export function extrasHeld(view: LeagueState, me: string, next: number, lives: number): string {
  const parts = S.PickEmLogic.parts(view);
  const h = S.pickEmHistory(view, me) as { mulligans?: number; buybacks?: number };
  const ml = parts?.mulligans ? Math.max(0, h.mulligans ?? parts.mulligans) : 0;
  const bb = parts?.buyback && S.PickEmLogic.canBuyBack(view, parts.buyback, next) ? Math.max(0, h.buybacks ?? parts.buyback.times) : 0;
  const some = (n: number, one: string) => (n ? [n === 1 ? `a ${one}` : `${n} ${one}s`] : []);
  const xs = [`${lives} ${lives === 1 ? "life" : "lives"}`, ...some(ml, "mulligan"), ...some(bb, "buyback")];
  return `${xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : xs[0]} left`;
}

export interface StageStep {
  key: string;
  name: string;
  state: "done" | "now" | "next";
  /** The watch along's door (lane 8 part 3): its episodes ("Ep 1 to 4", "From Ep 5"), and once it's over who won it ("Jordan won"). */
  when?: string;
  won?: string;
}

/** A game in stages' track at an episode: each of its own stages, done, on tonight, or still to come; its episodes where they're known,
 *  and who won one that's over. */
export function stageTrack(view: LeagueState, n: number): StageStep[] {
  if (!S.StageLogic.on(view)) return [];
  return S.StageLogic.standings(view)
    .filter((s) => !s.side && !s.alongside)
    .map((s, i) => {
      const won = s.over ? (view.players ?? []).filter((p) => (s.rows as { playerId: string; place: number }[]).some((r) => r.playerId === p.id && r.place === 1)) : [];
      return {
        key: s.key,
        name: s.name || `Stage ${i + 1}`,
        state: s.from != null && s.from <= n && (s.to == null || s.to >= n) ? ("now" as const) : s.over || (s.to != null && s.to < n) ? ("done" as const) : ("next" as const),
        ...(s.from != null ? { when: s.to == null ? `From Ep ${s.from}` : s.to > s.from ? `Ep ${s.from} to ${s.to}` : `Ep ${s.from}` } : {}),
        ...(won.length ? { won: won.length > 1 ? `${andList(won.map((p) => first(p.name)))} tied` : `${first(won[0].name)} won` } : {}),
      };
    });
}

/** One of an episode's goals (a card of moments, score.only 'card'): who of yours hit it, who else on the couch did, what it paid. */
export interface GoalRow {
  label: string;
  hit: { name: string; photo: string | null }[];
  /** The other seats who hit it, by player id. */
  also: string[];
  /** What it paid you; on a row nobody hit, what the goals told later did (TOLD_LATER). */
  points: number;
}

/** Who a seat has on an episode's goals: its picks, else its lineup. */
const goalPicks = (view: LeagueState, ep: Episode, pid: string): string[] => {
  const p = S.pickEmPickFor(view, ep.id, pid) as { castawayId: string; more?: string[] } | null;
  return p?.castawayId ? [p.castawayId, ...(p.more ?? [])] : S.activeRosterLineupFor(view, ep.id, pid);
};

/** How many of the episode's goals each seat has hit, as the game counts them (`once`: a goal once a night; else each of its people's hits
 *  counts), and each of its people (lane 8 part 3, the watch along's row and ladder); null for a game with no card, or none chosen yet. */
export function goalCounts(view: LeagueState, ep: Episode): { of: number; once: boolean; seats: Map<string, { hit: number; people: { name: string; goesBy?: string; hit: number }[] }> } | null {
  const card = S.ActiveRosterLogic.cardAt(view, ep.number);
  if (!card?.length) return null;
  const evs = S.ActiveRosterLogic.episodeEvents(view, ep) as { castawayId?: string; type: string }[];
  const did = new Map(card.map((g) => [g.id, new Set(evs.filter((e) => e.type === g.id && e.castawayId).map((e) => e.castawayId!))]));
  const once = S.ActiveRosterLogic.hits(view) === "objective";
  const seats = new Map(
    (view.players ?? []).map((p) => {
      const ids = goalPicks(view, ep, p.id);
      const people = ids.flatMap((id) => {
        const c = castOf(view, id);
        return c ? [{ name: c.name, ...(c.goesBy ? { goesBy: c.goesBy } : {}), hit: card.filter((g) => did.get(g.id)!.has(id)).length }] : [];
      });
      return [p.id, { hit: once ? card.filter((g) => ids.some((id) => did.get(g.id)!.has(id))).length : people.reduce((t, x) => t + x.hit, 0), people }];
    })
  );
  return { of: card.length, once, seats };
}

/** The episode's goals, the ones you hit first, in the card's order; null for a game with no card, or none chosen yet. One that tells the
 *  secret role of someone still in names nobody till they've left, and never says nobody hit it: what those paid you is one line of its own,
 *  as on a game's other sheets (episode-view.ts toldItems). */
export function goalsOf(view: LeagueState, ep: Episode, me: string): GoalRow[] | null {
  const card = S.ActiveRosterLogic.cardAt(view, ep.number);
  if (!card?.length) return null;
  const say = momentNamer(view);
  const evs = S.ActiveRosterLogic.episodeEvents(view, ep) as { castawayId?: string; type: string }[];
  const picks = (pid: string): string[] => goalPicks(view, ep, pid);
  const mine = picks(me);
  const others = (view.players ?? []).filter((p) => p.id !== me && !p.ghost && p.active !== false).map((p) => ({ id: p.id, ids: picks(p.id) }));
  const once = S.ActiveRosterLogic.hits(view) === "objective";
  const tells = telling(view);
  let later = 0;
  const rows = card.flatMap((g) => {
    const did = new Set(evs.filter((e) => e.type === g.id && e.castawayId).map((e) => e.castawayId!));
    const told = new Set([...did].filter((id) => ((c) => !c || !tells(c, g.id))(castOf(view, id))));
    const worth = (n: number) => g.worth * (once ? Math.min(1, n) : n);
    const hit = mine.filter((id) => told.has(id)).map((id) => castOf(view, id)).filter((c): c is Castaway => !!c);
    const also = others.filter((o) => o.ids.some((id) => told.has(id))).map((o) => o.id);
    later += worth(mine.filter((id) => did.has(id)).length) - worth(hit.length);
    if (told.size < did.size && !hit.length && !also.length) return [];
    return [{ label: say(g.id), hit: hit.map((c) => ({ name: c.name, photo: publicMediaSrc(c.photoUrl) })), also, points: r1(worth(hit.length)) }];
  });
  return [...rows.filter((r) => r.hit.length), ...(r1(later) ? [{ label: TOLD_LATER, hit: [], also: [], points: r1(later) }] : []), ...rows.filter((r) => !r.hit.length)];
}
