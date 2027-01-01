import type * as GalleryModule from "@/lib/game/start-gallery/index.js";
import type { Base, Spec } from "@/lib/game/start-gallery/index.js";
import { making, type Making, type StartBoard } from "@/lib/game/start-board";
import { locksByGame } from "@/lib/game/spans";
import { wayName } from "@/lib/game/start-gallery/menu.js";
import type { WizardOptions } from "../data";
import { sharedDraft } from "../couch/ready/ready";
import { tells } from "@/lib/who-hears";
import { askedRun, earlyFits, epOf, howLongOf, lockOf, lockWords, regularTo, say, withSpan, type Input, type Pace, type Span } from "../couch/gallery-bold/model";
import type { SportView } from "../couch/gallery-bold/sport";
import { scoped, tooSmall, whoseOf, whosePossessive } from "../couch/gallery-bold/whose";

// A game being set up at Start a game (start/one.tsx): the kind that was picked, what it is now, and what's said of it that the block doesn't say. How a kind opens on a season for a length
// is here, the same whichever door it came by. Pure.

type GM = typeof GalleryModule;

/** What it's being started on: the season's own page, the couch, and the sport's catalogue where it's a sport. */
export interface On {
  gm: GM;
  o: WizardOptions;
  input: Input;
  sport: SportView | null;
}
export interface Setting {
  base: Base;
  /** As it was picked: what Advanced says has been changed, and what Reset goes back to. */
  came: Spec;
  g: Making;
  /** What it's drawn as, where that isn't its base: your own question. */
  kind?: "own";
  /** What it goes by: its kind's own name till somebody's given it one. */
  name: string;
  /** Somebody's given it one: it's kept as they wrote it. */
  named?: true;
  /** How it came to be here. */
  from: "base" | "community" | "describe" | "saved" | "again";
  /** The moment it's about, where a kind leaves that open. */
  moment: string | null;
  /** The words of theirs it was made from. */
  said?: string | null;
  /** Of what they said: what can't be played yet, and why. */
  cant?: { what: string; why: string }[];
}
export type Door = "next" | "few" | "season" | null;
type Bots = Making["bots"];

export const boardOf = (o: WizardOptions): StartBoard => o.wizard!.board;
export const spanOf = (s: Spec): Span => (s.span as Span | undefined) ?? { from: 1, to: null };
/** Whether it's over in the one it starts with. */
export const isOne = (s: Spec): boolean => ((r) => typeof r.from === "number" && r.from === r.to)(spanOf(s));
/** Nobody here but you. */
export const alone = (on: Pick<On, "input">): boolean => on.input.couch.members <= 1;

/** A draft in turns needs somebody to take one with: on your own, everybody's anybody's, so you can start it and pick tonight (the main session, 2026-12-25). Null: it isn't one, or can't be. */
export function openToAll(on: On, spec: Spec, base: Base): Spec | null {
  if (!alone(on)) return null;
  const s = sharedDraft(on.gm, spec, base);
  return s !== spec && on.gm.check(s, on.input.pg).ok ? s : null;
}

/** A kind on its length here: the one it was tapped for (`span`), what its door asked for (`door`), else its own. Null: it can't be had at all. */
export function settingOf(on: On, base: Base, x: { spec?: Spec | null; span?: Span | null; door?: Door; from?: Setting["from"]; name?: string; bots?: Bots; moment?: string | null } = {}): Setting | null {
  const { gm, input, sport, o } = on;
  const pg = x.bots ? { ...input.pg, bots: x.bots.n } : input.pg;
  const on1 = (span: Span) => (x.spec ? withSpan(x.spec, span) : gm.baseSpec(base, span, pg, x.moment ?? undefined));
  const plays = (span: Span | null, page = pg) => {
    const s = span && on1(span);
    return s && gm.check(scoped(s, whoseOf(o, span)), page).ok ? span : null;
  };
  const kind = (x.from ?? "base") === "base";
  const next = kind && x.door === "next" ? plays(askedRun({ door: "next", howLong: "next" }, input)) : kind && x.door === "few" && !sport ? plays(howLongOf(input).options.find((y) => y.id === "few")?.span ?? null) : null;
  const season = kind && x.door === "season" ? plays({ from: input.from, to: null }) : null;
  let span: Span = next ?? season ?? x.span ?? (base.len === "1 episode" ? { from: input.from, to: input.from } : { from: input.from, to: null });
  const spec = x.spec ?? on1(span);
  if (!spec) return null;
  // A season that goes on into its playoffs: its regular season, till somebody says to the end of it; as far as it takes to be a game at all, where that's too short for one.
  const reg = !next && span.to === null ? regularTo(input, spec) : null;
  const to = reg === null ? undefined : [reg, input.playoffs?.through ?? reg].find((n) => gm.check(scoped(withSpan(spec, { from: input.from, to: n }), whoseOf(o, { from: input.from, to: n })), pg).ok);
  if (to !== undefined) span = { from: input.from, to };
  const fit = earlyFits(withSpan(spec, span), span, input.total);
  const open = kind ? openToAll(on, fit, base) : null;
  const came = open ?? fit;
  return { base, came, g: making(came, boardOf(o), open ? null : (x.bots ?? null)), name: x.name ?? wayName(base.id) ?? base.name, from: x.from ?? "base", moment: x.moment ?? null };
}
/** The same game from another start (the one that's on now counted in; where you are, or the next to air): `was`, where it started. */
export function movedTo(gm: GM, x: Setting, input: Input, was: number): Setting {
  const move = (s: Spec): Spec => {
    const span = spanOf(s);
    if (span.from !== was) return s;
    return withSpan(s, { from: input.from, to: span.to === span.from ? input.from : typeof span.to === "number" && span.to < input.from ? null : span.to });
  };
  // (One episode fewer, or more: what was worked out from how long it is, again.)
  const then = { ...input.pg, from: was, ...(typeof input.pg.left === "number" ? { left: input.pg.left + input.pg.from - was } : {}) };
  const fit = (s: Spec, bots: number): Spec => gm.refit(move(s), s, { ...then, bots }, { ...input.pg, bots });
  const bots = x.g.bots?.n ?? 0;
  return { ...x, came: fit(x.came, bots), g: { ...x.g, spec: fit(x.g.spec, bots) } };
}

// ---------- what's said of it ----------

/** When it starts, for beside Start it: "From Episode 7", "Episode 7", "8:15 PM tonight". */
export function whenSaid({ input, o }: On, s: Spec): string {
  const { from } = spanOf(s);
  if (typeof from === "object") return `From ${input.stages.find((x) => x.id === from.phase)?.start ?? "the next stage"}`;
  const at = input.listed.find((e) => e.number === from)?.airAt ?? null;
  // One real game is a time, not a number.
  if (o.sport && input.total === 1) return lockWords(at) ?? "Tonight";
  const name = epOf(input, from, "long");
  return isOne(s) ? name : `From ${name}`;
}
/** Who's told, once it's started (lib/who-hears.ts): "Tells Riley and 3 more"; nobody, nothing. */
export function hears(on: On, s: Spec): string | null {
  if ((s.extras as { join?: string } | undefined)?.join === "locked") return null;
  return tells(boardOf(on.o).people.filter((p) => p.asked).map((p) => p.name));
}
export const nameSaid = (x: Setting, input: Input): string => say(x.name, input.nouns, true).replace(/'/g, "’");

// ---------- what stands in its way ----------

/** Why it can't start as it stands, or null. */
export function offOf(on: On, x: Setting, waiting: boolean): string | null {
  const { gm, input, o } = on;
  if (waiting) return "One moment";
  const { spec, bots } = x.g;
  const v = gm.check(scoped(spec, whoseOf(o, spanOf(spec))), { ...input.pg, bots: bots?.n ?? 0 });
  if (!v.ok) return v.problems[0] ?? v.waits[0] ?? "This can’t be played here yet";
  return input.ownPace && Array.isArray(spec.stages) ? "A game in stages can’t wait for each of you" : null;
}
/** More players wanted than the teams have: whose, and the same game with nobody's their own. */
export function shortOf(on: On, x: Setting): { title: string; line: string; share: Setting } | null {
  const { spec, bots } = x.g;
  const whose = whoseOf(on.o, spanOf(spec));
  const small = whose && tooSmall(spec, whose, on.input.couch.members + (bots?.n ?? 0));
  if (!small) return null;
  const { budget: _none, ...get } = (spec.get ?? {}) as Record<string, unknown>;
  void _none;
  return {
    title: "Not enough players",
    line: `${small.seats} of you × ${small.each}, and ${whosePossessive(whose!)} ${small.pool}`,
    share: { ...x, g: { ...x.g, spec: on.gm.shareOut({ ...spec, get } as Spec) } },
  };
}
/** Somebody behind, who'd miss a move the way it's played now: who, and whether it can wait for them. */
export function behindOf(on: On, x: Setting): { userId: string; name: string; behind: number; waits: boolean } | null {
  const { spec, run } = x.g;
  // (A team picked once asks nothing of anybody each time, so there's no turn to miss.)
  const once = spec.get?.by === "draft" && typeof (spec.count as { start?: number } | null | undefined)?.start !== "number";
  if (on.input.ownPace || run.pace === "own" || on.sport || once) return null;
  const lock = lockOf(spec, spanOf(spec), on.input, "live" as Pace);
  const who = lock.costs && on.input.marks.find((m) => m.name === lock.costs!.name);
  return who ? { userId: who.userId, name: who.name, behind: lock.costs!.behind, waits: !lock.phased } : null;
}

// ---------- where it starts, where that's a choice ----------

export interface StartAt {
  id: string;
  says: string;
  under: string;
  on: boolean;
  /** What's asked of the season for it: the one that's on now counted in, or an episode to catch up from (null: the next to air). */
  ask: { late: boolean; catchUp: number | "here" | null };
}
/** The one on now or the next; the rest of a week that's begun, where each of its games locks by itself; or, on a show that's out, where you are, the top, or the next to air. */
export function startsOf(on: On, s: Spec, at: { late: boolean }): StartAt[] {
  const { o, input } = on;
  if (typeof spanOf(s).from !== "number" || Array.isArray(s.stages)) return [];
  const name = (n: number) => epOf(input, n, "long");
  if (!input.ownPace && o.onAir) return [{ id: "late", says: name(o.onAir.number), under: "On now", on: at.late, ask: { late: true, catchUp: null } }, { id: "next", says: name(o.onAir.number + 1), under: "Next", on: !at.late, ask: { late: false, catchUp: null } }];
  if (!input.ownPace && o.underway && locksByGame(s)) {
    const { number, left } = o.underway;
    return [{ id: "rest", says: name(number), under: `${left} ${left === 1 ? "game" : "games"} left`, on: at.late, ask: { late: true, catchUp: null } }, { id: "next", says: name(number + 1), under: "Next", on: !at.late, ask: { late: false, catchUp: null } }];
  }
  const { pace } = o;
  if (!pace || pace.here === null || at.late || on.sport) return [];
  const over = !o.starts.length;
  const from = (n: number | null) => (n === null ? !input.ownPace : input.ownPace && input.from === n);
  return [
    { id: "here", says: name(pace.here), under: "Where you are", on: from(pace.here), ask: { late: false, catchUp: pace.here } },
    ...(over ? (pace.here !== pace.top ? [{ id: "top", says: name(pace.top), under: "From the top", on: from(pace.top), ask: { late: false, catchUp: pace.top } }] : []) : [{ id: "next", says: name(o.nextEpisode), under: "Next to air", on: from(null), ask: { late: false, catchUp: null } }]),
  ].filter((x, i, all) => all.length > 1 && all.findIndex((y) => y.says === x.says) === i);
}
