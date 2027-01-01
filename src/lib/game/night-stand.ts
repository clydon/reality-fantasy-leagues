// How you stand tonight across all your games, and who to root for (docs/design-round/watch-along-one-spec.md, "Your night", "Your games"). Never one number across games: points from a league and a
// bingo card don't add, so what's true of all of them is how many you're winning. Worked out from the watch along's own read, which has only what you've called or opened in it, so it never knows
// more than you. Pure: the watch along draws it, tests/night-stand.test.js reads it.
import type { LiveGame } from "../server/live-games";
import { nextUp } from "./next-up";

type Row = LiveGame["rows"][number];
const num = (x: number) => (Math.round(x * 10) / 10).toLocaleString("en-US");
const signed = (x: number) => (x > 0 ? `+${num(x)}` : x < 0 ? `−${num(-x)}` : "0");
const first = (name: string) => name.split(" ")[0];
export const th = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;

export const isOver = (g: LiveGame) => g.life?.state === "end" || g.life?.state === "archived";
const notYet = (g: LiveGame) => g.life?.state === "before";
/** Everybody's places over the season: a lineup's `rows` are tonight's. */
const standing = (g: LiveGame): Row[] => (g.season.length ? g.season : g.rows);
const meIn = (rows: Row[]) => rows.find((r) => r.you) ?? null;
/** The two of you in a head to head, so far tonight; null where who they start isn't yours to see yet, or nobody plays you. */
export function pairOf(g: LiveGame): { name: string; userId: string | null; id: string; you: number; them: number } | null {
  const t = g.door?.tonight;
  if (!t?.vs || !t.score) return null;
  const them = g.rows.find((r) => r.name === t.vs) ?? standing(g).find((r) => r.name === t.vs);
  return { name: t.vs, userId: them?.userId ?? null, id: them?.playerId ?? t.vs, ...t.score };
}
/** In front of somebody: everybody level is nobody winning. */
const leads = (place: number | null | undefined, others: number[]) => place === 1 && others.some((x) => x > 1);

/** Whether you're winning it, and whether you were as tonight began; null where nobody can be (it's over, it hasn't started, it's the couch's together, or you're the only one in it). */
export function winning(g: LiveGame): { now: boolean; was: boolean } | null {
  const rows = standing(g), me = meIn(rows);
  if (isOver(g) || notYet(g) || !me || rows.length < 2 || (g.picture?.kind === "picks" && g.picture.coop)) return null;
  const pair = pairOf(g);
  if (pair) return { now: pair.you > pair.them, was: false };
  const now = !me.out && leads(me.place, rows.map((r) => r.place));
  return { now, was: g.began ? g.began.leads : now };
}

export interface YourNight {
  /** "Winning", or how you stand where that's all there is to say. */
  lead: string;
  /** How many of them; or your points, with one game. */
  n: number | null;
  /** "of 10", or "points". */
  of: string;
  /** A word more where the phone's wide enough for it. */
  more?: string;
  under: string | null;
}
/** The one row: every game you have on this, in a glance. Null with none. */
export function yourNight(games: LiveGame[]): YourNight | null {
  const on = games.filter((g) => !isOver(g));
  if (!on.length) return games.length ? { lead: "Your games", n: null, of: "", under: games.length === 1 ? (games[0].life?.line ?? null) : `${games.length} finished` } : null;
  if (on.length === 1) return alone(on[0]);
  const all = on.flatMap((g) => winning(g) ?? []);
  if (!all.length) return { lead: "Your games", n: null, of: "", under: `${on.length} of them` };
  const now = all.filter((x) => x.now).length, was = all.filter((x) => x.was).length;
  return { lead: "Winning", n: now, of: `of ${all.length}`, more: all.length === 1 ? "game" : "games", under: now > was ? `Up from ${was} tonight` : now < was ? `Down from ${was} tonight` : null };
}
/** One game: its place, its points and the gap. */
function alone(g: LiveGame): YourNight {
  const pair = pairOf(g), rows = standing(g), me = meIn(rows);
  if (pair) return { lead: pair.you > pair.them ? "Up" : pair.you < pair.them ? "Down" : "Level", n: null, of: `${num(pair.you)} to ${num(pair.them)}`, under: `Against ${first(pair.name)}` };
  if (!me || notYet(g) || me.out || rows.length < 2 || (g.picture?.kind === "picks" && g.picture.coop)) return { lead: g.name, n: null, of: "", under: g.life?.line ?? g.lead.fact ?? null };
  const level = rows.every((r) => r.place === me.place);
  const points = g.measure === "pts" || g.measure === "tonight";
  return { lead: level ? "All level" : th(me.place), n: level || !points ? null : me.total, of: level || !points ? "" : me.total === 1 ? "point" : "points", under: gapOf(g) };
}

/** Who's next to you, and how far: "5 ahead of Max", "3 behind Rose", "Level with Max". */
export function gapOf(g: LiveGame): string | null {
  const rows = standing(g), me = meIn(rows);
  if (!me || me.out || rows.length < 2 || isOver(g) || notYet(g)) return null;
  const level = rows.filter((r) => !r.you && r.total === me.total && r.place === me.place);
  if (level.length === rows.length - 1 && level.length > 1) return "All level";
  if (level.length) return `Level with ${first(level[0].name)}${level.length > 1 ? ` and ${level.length - 1} more` : ""}`;
  const up = nextUp(rows, me.total, (r) => r.total, (r) => first(r.name));
  if (up) return `${num(up.by)} behind ${up.who}`;
  const below = rows.filter((r) => r.total < me.total).sort((a, b) => b.total - a.total)[0];
  return below ? `${num(me.total - below.total)} ahead of ${first(below.name)}` : null;
}

/** Who you hold in it, and what they do for you: score, or only stay. */
export function heldIn(g: LiveGame): { names: string[]; scores: boolean; twice: string[] } {
  const me = meIn(g.rows)?.playerId, pic = isOver(g) || notYet(g) ? null : g.picture;
  const none = { names: [] as string[], scores: false, twice: [] as string[] };
  const own = ((): typeof none => {
    if (!me || !pic) return none;
    if (pic.kind === "lineup") {
      const mine = pic.players.find((p) => p.playerId === me)?.faces ?? [];
      return { names: mine.map((f) => f.name), scores: true, twice: mine.filter((f) => f.captain).map((f) => f.name) };
    }
    if (pic.kind === "team") {
      const mine = pic.players.find((p) => p.playerId === me);
      return { names: (mine?.team ?? []).filter((f) => f.outEp === null).map((f) => f.name), scores: !!mine?.best, twice: [] };
    }
    if (pic.kind !== "picks" || pic.coop) return none;
    const mine = pic.picks.find((p) => p.playerId === me);
    return mine && !mine.out ? { names: [mine.castaway, mine.second, ...(mine.more ?? [])].filter((x): x is string => !!x), scores: !!pic.scored, twice: [] } : none;
  })();
  // (Who you said wins it all has to stay, whatever else is in it.)
  return g.call && !g.call.out && !isOver(g) && !own.names.includes(g.call.name) ? { ...own, names: [...own.names, g.call.name] } : own;
}

/**
 * Whoever helps you in the most of your games: a lineup, a pick to stay, a team still whole. Of two the same, whoever's scored for you already tonight, then whoever has the most riding, then yours in your own order.
 * `out`: gone tonight; `safe`: they can't go tonight, so a game that only needs them to stay is done with them.
 */
export function rootFor(games: LiveGame[], at: { out?: ReadonlySet<string>; safe?: ReadonlySet<string>; tonight?: ReadonlyMap<string, number> } = {}): { who: string; games: string[] } | null {
  const all = new Map<string, { games: string[]; riding: number }>();
  for (const g of games) {
    const held = heldIn(g);
    for (const who of new Set(held.names)) {
      if (at.out?.has(who) || (at.safe?.has(who) && !held.scores)) continue;
      const x = all.get(who) ?? { games: [], riding: 0 };
      all.set(who, { games: [...x.games, g.leagueId], riding: x.riding + (held.scores ? (held.twice.includes(who) ? 2 : 1) : 0) });
    }
  }
  const up = (who: string) => Number((at.tonight?.get(who) ?? 0) > 0);
  const [best] = [...all].sort(([a, x], [b, y]) => y.games.length - x.games.length || up(b) - up(a) || y.riding - x.riding);
  return best ? { who: best[0], games: best[1].games } : null;
}

/** Your points in it tonight; null where it isn't people's points that count. */
export function tonightIn(g: LiveGame): number | null {
  const me = meIn(g.rows)?.playerId, pic = g.picture;
  if (!me || !pic || isOver(g) || notYet(g) || pairOf(g)) return null;
  if (pic.kind === "lineup") return pic.players.find((p) => p.playerId === me)?.total ?? null;
  if (pic.kind === "team") return pic.players.find((p) => p.playerId === me)?.best?.tonight ?? null;
  if (pic.kind === "picks" && pic.scored) return (pic.picks.find((p) => p.playerId === me)?.points ?? []).reduce((x, y) => x + y, 0);
  return null;
}

/** What you need in it, or how it stands, in words: the fullest first, and shorter ones for where that doesn't fit its line. Empty where its night is told elsewhere (a card, a sheet of questions, the show's calls).
 *  `called`: what somebody goes by. */
export function needOf(g: LiveGame, called: (name: string) => string): string[] {
  const me = meIn(g.rows)?.playerId, pic = g.picture;
  if (isOver(g) || notYet(g)) return [g.life!.line];
  const list = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? ""));
  const scored = (xs: { name: string; points: number }[]) => {
    const did = xs.filter((x) => x.points), say = (ys: typeof xs) => ys.map((x) => `${called(x.name)} ${signed(x.points)}`).join(" · ");
    return did.length ? [say(xs), did.length < xs.length ? `${say(did)} · ${xs.length - did.length} to come` : "", `${did.length} of ${xs.length} have scored`] : [list(xs.map((x) => called(x.name))), `${xs.length} of yours`];
  };
  const own = ((): string[] => {
    if (!me || !pic) return [g.lead.fact];
    if (pic.kind === "lineup") return ((x) => (x.length ? scored(x) : ["Nobody starting"]))(pic.players.find((p) => p.playerId === me)?.faces ?? []);
    if (pic.kind === "team") {
      const mine = pic.players.find((p) => p.playerId === me), team = mine?.team ?? [], left = team.filter((f) => f.outEp === null);
      // (Three people for $100: each of them counts, so it's what they've made.)
      if (mine?.best?.all && team.length) return scored(team);
      if (mine?.best) return [`Your best ${mine.best.of} count`];
      if (!team.length) return [g.lead.fact];
      if (!left.length) return [team.length === 1 ? "Yours is out" : `All ${team.length} out`];
      if (left.length === team.length) return team.length === 1 ? [`${called(team[0].name)} is still in`] : [`All ${team.length} of yours still in`];
      return [`${left.length} of ${team.length} still in: ${list(left.map((f) => called(f.name)))}`, `${left.length} of ${team.length} still in`];
    }
    if (pic.kind !== "picks") return [];
    const mine = pic.picks.find((p) => p.playerId === me), names = [mine?.castaway, mine?.second, ...(mine?.more ?? [])].filter((x): x is string => !!x);
    if (pic.coop) return [names.length ? `You said ${list(names.map(called))}` : "Not answered"];
    if (!names.length) return ["No pick tonight"];
    if (pic.scored) return scored(names.map((name, i) => ({ name, points: mine?.points?.[i] ?? 0 })));
    return [mine!.out ? `${list(names.map(called))} went home` : `${list(names.map(called))} ${names.length > 1 ? "have" : "has"} to stay`];
  })();
  const more = g.call ? [`${called(g.call.name)} to win it${g.call.out ? ", out" : ""}`] : [];
  // (A finale's own sum, a rule that's on tonight: what somebody would want said before who they hold.)
  const news = [g.door?.need, g.door?.news].filter((x): x is string => !!x);
  return [...news, ...own, ...more].filter(Boolean);
}

/** The games in the order they're listed: the most riding on tonight first, over last. */
export function inOrder(games: LiveGame[]): LiveGame[] {
  const weight = (g: LiveGame) => {
    if (isOver(g)) return 9;
    if (notYet(g)) return 8;
    const held = heldIn(g);
    return pairOf(g) || g.door?.tonight?.vs ? 1 : held.scores ? 0 : held.names.length ? 2 : g.picture ? 3 : 4;
  };
  return games.map((g, i) => ({ g, i })).sort((a, b) => weight(a.g) - weight(b.g) || a.i - b.i).map((x) => x.g);
}
