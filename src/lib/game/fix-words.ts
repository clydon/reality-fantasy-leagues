// A settled fix, told (docs/PLAN-episodes-tab.md part 3): who hears of it, and in what words. Once, in words, and only to whoever sent it and
// the people whose points or place it moved; never to whoever settled it by hand, and never to someone behind that episode (the sender's
// guard, push-events.ts). Pure (tests/fix-words.test.js).
import { isExit, sameChange, type FixChange, type FixVerb } from "./result-fix";

/** What a fix moved in a game, as it's kept on the fix: each player's points, and whose place. */
export type FixMoved = Record<string, { points: Record<string, number>; places: Record<string, [number, number]> }>;
export interface FixSeat {
  userId: string;
  leagueId: string;
  playerId: string | null;
}

/** Who hears: `asked`, whoever sent it (or had flagged the same result); then anyone it moved. */
export function toldOf(o: { asked: string[]; seats: FixSeat[]; moved: FixMoved | null; settledBy: string | null }): { userId: string; asked: boolean }[] {
  const asked = new Set(o.asked);
  const moved = o.seats.filter((s) => s.playerId && (o.moved?.[s.leagueId]?.points[s.playerId] || o.moved?.[s.leagueId]?.places[s.playerId])).map((s) => s.userId);
  return [...new Set([...asked, ...moved])].filter((id) => id !== o.settledBy).map((userId) => ({ userId, asked: asked.has(userId) }));
}

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const signed = (n: number) => `${n > 0 ? "+" : "−"}${Math.abs(Math.round(n * 100) / 100)}`;
const nth = (n: number) => `${n}${["th", "st", "nd", "rd"][(n % 100 > 10 && n % 100 < 14) || n % 10 > 3 ? 0 : n % 10]}`;
const quoted = (s: string) => `“${s}”`;

export interface Names {
  /** What the show calls someone ("Kristin"). */
  call: (name: string) => string;
  /** A moment in the show's words ("Played an idol or advantage"). */
  label: (type: string) => string;
}
/** A type in the show's words: a new tribe is "Joined Toka", a way out the show's own for it. */
export const whatOf = (type: string, n: Names) => (type.startsWith("group:") ? `Joined ${type.slice(6)}` : isExit(type) ? (/^out:(other)?$/i.test(type) ? "Went home" : n.label(type.slice(4))) : n.label(type));

/** One side of a fix by its moments, each with its people (a tribe's win is the tribe's). */
function byType(changes: FixChange[], n: Names): { type: string; who: string }[] {
  const by = new Map<string, Set<string>>();
  for (const c of changes) by.set(c.type, (by.get(c.type) ?? new Set()).add(c.as ?? n.call(c.name)));
  return [...by].map(([type, who]) => ({ type, who: list([...who]) }));
}

/** What was changed, in a few words: “Won Reward”: Devin, not Jelly. */
export function changedWords(done: { takes: FixChange[]; puts: FixChange[] }, n: Names): string {
  const [out, into] = [byType(done.takes, n), byType(done.puts, n)];
  const one = out.length === 1 && into.length === 1;
  if (one && out[0].type === into[0].type) return `${quoted(whatOf(out[0].type, n))}: ${into[0].who}, not ${out[0].who}`;
  if (one && out[0].who === into[0].who) return `${out[0].who}: ${quoted(whatOf(into[0].type, n))}, not ${quoted(whatOf(out[0].type, n))}`;
  // Two of one person's (an idol, and what it did): said together.
  const said = (side: { type: string; who: string }[], how: string) => {
    const by = new Map<string, string[]>();
    for (const x of side) by.set(x.who, [...(by.get(x.who) ?? []), quoted(whatOf(x.type, n))]);
    return [...by].map(([who, what]) => `${list(what)} ${how} ${who}`);
  };
  return list([...said(into, "added for"), ...said(out, "taken off")]);
}

/** What became of your place: "move up to 1st", "drop to 2nd". */
export const placeStep = ([from, to]: [number, number]) => `${to < from ? "move up" : "drop"} to ${nth(to)}`;
/** "You move up to 1st in Cup and Bash.": the same step in two games said once. */
function placed(games: { name: string; place: [number, number] | null }[]): string {
  const by = new Map<string, string[]>();
  for (const g of games) {
    const step = placeStep(g.place!);
    by.set(step, [...(by.get(step) ?? []), g.name]);
  }
  return [...by].map(([step, names]) => `You ${step} in ${list(names)}.`).join(" ");
}
/** What a reader's points and places did, in their games: "Your points: −1 in Best Ball Bash. You drop to 2nd in Lineup League." `null`
 *  games: they play none here, and nothing's said. */
export function yoursWords(games: { name: string; points: number; place: [number, number] | null }[] | null): string {
  if (!games?.length) return "";
  const by = games.filter((g) => g.points).sort((a, b) => Math.abs(b.points) - Math.abs(a.points));
  const shown = by.slice(0, by.length > 3 ? 2 : 3).map((g) => `${signed(g.points)} in ${g.name}`);
  const points = by.length ? `Your points: ${shown.join(", ")}${by.length > shown.length ? ` and ${by.length - shown.length} more games` : ""}.` : "Your points didn’t change.";
  const places = games.filter((g) => g.place);
  const moved = places.length > 2 ? `Your place changes in ${places.length} games.` : placed(places);
  return [points, moved].filter(Boolean).join(" ");
}

export interface SettledFix {
  verb: FixVerb;
  state: "fixed" | "kept" | "back";
  takes: FixChange[];
  puts: FixChange[];
  done: { takes: FixChange[]; puts: FixChange[] } | null;
  /** False: the check couldn't tell either way. */
  sure: boolean | null;
  why: string | null;
}

const short = (s: string, max = 140) => (s.length <= max ? s : `${s.slice(0, max - 1).replace(/\s+\S*$/, "")}…`);

/** The notice: its title ("Ep 8" first: a phone cuts a title after a dozen letters or so) and what follows the show's name. */
export function fixNotice(f: SettledFix, o: { ep: string; asked: boolean; yours: string } & Names): { title: string; body: string } {
  const all = { takes: f.takes, puts: f.puts };
  const line = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" ");
  if (f.state === "back") return { title: `${o.ep}: a fix was undone`, body: line(`${changedWords(f.done ?? all, o)}: undone, so it’s as it was.`, o.yours) };
  if (f.state === "kept") {
    const about = list([...new Set([...all.takes, ...all.puts].map((c) => quoted(whatOf(c.type, o))))].slice(0, 2));
    if (!f.sure) return { title: `${o.ep}: couldn’t tell`, body: line(`${about} stays as it was.`, f.why ? short(f.why) : "No page said either way.") };
    const stays = byType(all.takes, o).map((x) => `${quoted(whatOf(x.type, o))} stays with ${x.who}`);
    const not = byType(all.puts, o).map((x) => `${quoted(whatOf(x.type, o))} wasn’t added for ${x.who}`);
    return { title: f.verb === "check" ? `${o.ep}: it checks out` : `${o.ep}: no change`, body: line(`${list(stays.length ? stays : not)}.`, f.why && short(f.why)) };
  }
  const done = f.done ?? all;
  const part = done.takes.length < all.takes.length || all.puts.some((p) => !done.puts.some((x) => sameChange(x, p)));
  const title = !o.asked || f.verb === "check" ? `${o.ep} was fixed` : part ? `${o.ep}: partly fixed` : `${o.ep}: you were right`;
  return { title, body: line(`${changedWords(done, o)}.`, part && o.asked && f.verb !== "check" ? "The rest stays." : null, o.yours) };
}

/** A second opinion, asked and answered. */
export const opinionAsked = (o: { from: string; ep: string; show: string; who: string; what: string }) => ({
  title: `${o.from} asks about ${o.ep}`,
  body: `${o.show} · ${o.who}: ${quoted(o.what)}? Say what you saw.`,
});
export const opinionAnswered = (o: { from: string; ep: string; show: string; who: string; what: string; answer: "yes" | "no" | "unsure"; words: string | null }) => ({
  title: o.answer === "unsure" ? `${o.from} isn’t sure` : `${o.from} says ${o.answer}`,
  body: `${o.show} · ${o.ep} · ${o.who}: ${quoted(o.what)}${o.words ? `. ${quoted(short(o.words))}` : ""}`,
});
