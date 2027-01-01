// A show's own cards for Take a sip: its rulebook's moments, said as somebody'd say them ("An idol turns up"), with how often each has really come (the season's results so far). Only what's
// already been in the episodes counted, which are the ones before tonight's, so nobody's told of something still to come. tests/sip.test.js.
import { momentsFor } from "@/lib/game/formats/rulebook-moments.js";
import { kindOf } from "@/lib/game/formats/rulebook-schema.js";
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { phraseOf } from "@/lib/game/show-calls";
import { LISTS, WITH, type Has, type ListCard, type SipKind, type Sport } from "./lists";
import { bookKind } from "@/lib/game/listing";

/** What a list's made from. `own`: the show's, which goes first. */
export interface SipCard {
  words: string;
  n: number;
  about?: string;
  own?: true;
  /** About what this show has (its votes, its judges), so nearer to it than its kind's. */
  near?: true;
}

/** The longest that's still said in one breath. (A list takes shorter ones: list.ts LINE_MOST.) */
export const LONGEST = 42;
/** What a card never says: what's in the glass is nobody's business. */
export const NEVER = /\b(shots?|drinks?|drank|drunk|chugs?|booze|beers?|wine|dare[sd]?)\b/i;
/** Never a role, a secret, or how the night went: only something that's seen as it happens. */
const NOT = /^as an? |alone or|\btied\b|\bin secret\b|\bprivately\b|\bagainst them\b|\bthemsel(f|ves)\b|\b(eliminat|banish|murder|evict)|\b(voted out|sent home|went home|finale|final|finalist)\b/i;

/** "an idol or advantage" is said "an idol"; "a service or operational mistake", "a service mistake"; "as raw or undercooked", "as raw". */
const shorter = (s: string) => s.replace(/\b(an?|the) (\w+) or \w+ (?=\w)(?!at |in |to |from |with |on |for )/gi, "$1 $2 ").replace(/ or [\w-]+(?=$| (?:at|in|to|from|with|on|for) )/gi, "");
const curly = (s: string) => s.replace(/'/g, "’").replace(/"([^"]+)"/g, "“$1”");

/** A moment's label as a card's words, or null where it isn't something somebody does. */
export function momentWords(label: string, o: { twist?: boolean; question?: string | null } = {}): string | null {
  if (NOT.test(label) || NEVER.test(label)) return null;
  const short = shorter(label.trim());
  const found = o.twist ? /^(?:got|found|received) (an?) (.+)$/i.exec(short) : null;
  const phrase = found ? null : phraseOf(short, o.question);
  if (!found && !phrase) return null;
  const words = curly(found ? `${found[1][0].toUpperCase()}${found[1].slice(1)} ${found[2]} turns up` : `Somebody${phrase!.one.startsWith("'") ? "" : " "}${phrase!.one}`);
  return words.length <= LONGEST ? words : null;
}

/** How often one's come in the episodes before tonight's: how many of it in all, and in how many of them. */
export type Come = { n: number; in: number };
/** Fewer than this an episode, and it's a night with nothing to sip to. */
const SELDOM = 0.5;

export function ownCards(blocks: RulebookBlocks, o: { come: Record<string, Come>; episodes: number; aliases?: Record<string, string> | null }): SipCard[] {
  if (!o.episodes || kindOf(blocks) === "sport") return [];
  const out: SipCard[] = [];
  // Who's secretly what is never said by a card.
  const roles = (blocks.twists ?? []).flatMap((t) => ((t as { roles?: string[] }).roles ?? []).map((r) => r.toLowerCase()));
  for (const m of momentsFor(blocks)) {
    if (roles.some((r) => m.label.toLowerCase().includes(r))) continue;
    if (m.off || m.reliability === "patchy" || m.from.wayOut || m.from.finale || !(m.from.custom || m.from.twist)) continue;
    const come = o.come[o.aliases?.[m.id] ?? m.id];
    // One night's flood of it isn't how it usually goes.
    if (!come || come.in * 3 < o.episodes || come.n / o.episodes < SELDOM) continue;
    const words = momentWords(m.label, { twist: !!m.from.twist, question: m.ask?.question });
    if (!words || out.some((c) => c.words === words)) continue;
    out.push({ words, n: times(come.n / o.episodes), about: m.from.twist ?? m.id, own: true });
  }
  return out;
}

export const MOST = 8;
const times = (n: number) => Math.min(MOST, Math.max(1, Math.round(n)));

/** What sort of show it is, by the app's own data: its rulebook's word for it, else its listing's. */
export function kindOfShow(show: { kind: string | null; type?: string | null; blocks?: RulebookBlocks | null }): SipKind {
  const kind = show.blocks ? kindOf(show.blocks) : bookKind(show.kind ?? "");
  if (kind === "talk" || kind === "sport") return kind;
  if (kind !== "series") return "competition";
  const scripted = show.blocks?.start ? show.blocks.start === "scripted" : /^(scripted|animation)$/i.test(show.type ?? "");
  return scripted ? "story" : "reality";
}
/** A league's sport ("football/nfl"), or any sport. */
export const sportOfLeague = (league: string): SipKind => ((s) => (Object.hasOwn(LISTS, s) && !["competition", "reality", "story", "talk"].includes(s) ? (s as Sport) : "sport"))(league.split("/")[0]);

/** What a competition has that some of its cards are about. */
export function hasOf(blocks: RulebookBlocks | null | undefined): Has[] {
  if (!blocks) return [];
  const [segs, twists] = [blocks.segments ?? [], blocks.twists ?? []];
  const secret = twists.some((t) => (t as { type?: string }).type === "secretRole");
  const vote = segs.some((s) => s.decidedBy === "vote" && s.voters === "cast");
  return [
    ...(secret ? (["secret"] as const) : vote ? (["vote"] as const) : []),
    ...(segs.some((s) => s.decidedBy === "judges" || s.voters === "judges") ? (["judges"] as const) : []),
    ...(blocks.cast?.groups?.type === "sides" ? (["teams"] as const) : []),
    ...((blocks.waysOut ?? []).some((w) => w.means === "out") ? (["leaves"] as const) : []),
  ];
}

/** The lists are for an episode of about this long. */
const USUAL_MIN = 45;
/** Everything a list can have for a night of this: the show's own first. A half hour has fewer of each, and two hours a few more. */
export function bankOf(o: { kind: SipKind; has?: Has[]; own?: SipCard[]; runtimeMin?: number | null }): SipCard[] {
  const show = ["competition", "reality", "story", "talk"].includes(o.kind);
  const by = show && o.runtimeMin ? Math.min(1.5, Math.max(0.5, o.runtimeMin / USUAL_MIN)) : 1;
  const list = (l: readonly ListCard[], near = false) => l.map(([words, n, about]): SipCard => ({ words, n: times(n * by), ...(about ? { about } : {}), ...(near ? { near: true as const } : {}) }));
  const all = [...(o.own ?? []), ...(o.has ?? []).flatMap((h) => list(WITH[h], true)), ...list(LISTS[o.kind])];
  return all.filter((c, i) => all.findIndex((x) => x.words === c.words) === i);
}
