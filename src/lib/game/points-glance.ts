import { inOrder } from "./board-points";
import type { BoardPoints, BoardWorth } from "./game-board";
import { pointGroups, type PointGroup, type PointItem } from "./formats/rulebook-describe.js";
import { momentsFor, type Moment } from "./formats/rulebook-moments.js";
import type { RulebookAliases, RulebookBlocks } from "./formats/rulebook-schema";
import { markOf, markWords } from "./moment-mark";
import { pts } from "./scoring-words";
import type { StartWorth } from "./start-board";

// What a show's game pays for, at a glance (game-board.ts, the points on a game's settings): the three things worth the most and the one that costs, as the Scoring page has them, each in a
// word or two as a fan says it ("Immunity win", "Idol", "Voted out"). A sport's are src/lib/sports/points-glance.ts.

/** How long one can be: two short lines under its number on the narrowest phone. */
const ROOM = 18;
/** Never cut off on a word that was leading somewhere ("Lip Sync for Your"). */
const whole = (t: string) => t.replace(/([,\s]+(as|for|your|of|the|and|or|in|at|to|with))+$/i, "");
/** What a part of the show is called by itself: "Immunity challenge" is immunity, "Power of Veto competition" the Power of Veto. */
const bare = (segment: string) => segment.replace(/\s+(challenge|competition|comp|ceremony|vote)$/i, "").trim() || segment;

/** A moment in a word or two. Its own short name says what happened, and leans on where it did: "Won" at the Immunity challenge is an immunity win, "2nd" is 2nd at immunity. */
export function glanceName(m: Pick<Moment, "label" | "short" | "from">, blocks: Pick<RulebookBlocks, "segments" | "twists">): string {
  const seg = m.from.segment ? bare((blocks.segments ?? []).find((s) => s.id === m.from.segment)?.name ?? "") : "";
  const short = m.short.trim();
  const at = seg && /^\d+(st|nd|rd|th)$/i.test(short) ? `${short} at ${seg.toLowerCase()}` : seg && /^won$/i.test(short) ? `${seg} win` : /^\w+ won$/i.test(short) ? short.replace(/ won$/i, " win") : null;
  if (at) return at.length <= ROOM ? at : whole(markWords(seg, ROOM));
  return whole(markWords(markOf(m, blocks.twists ?? []), ROOM));
}

/** How the block says each thing a show's rules have, and where it stands among them. */
function sayer(blocks: RulebookBlocks): (i: PointItem) => Pick<BoardWorth, "says" | "of" | "last"> {
  const byId = new Map(momentsFor(blocks).map((m) => [m.id, m]));
  const often = new Map((blocks.segments ?? []).map((s) => [s.id, s.often]));
  return (i) => {
    const m = byId.get(i.momentId);
    const from = m?.from ?? {};
    // What happens once a season (the finale's, a last stage's), or has no short name of its own, waits behind what a week is made of.
    const last = !!i.end || often.get(from.segment ?? "") === "onePhase" || (!!from.custom && i.label !== m?.short && i.label.startsWith(m?.short ?? ""));
    return { says: m ? glanceName({ ...m, label: i.label }, blocks) : markWords(i.label, ROOM), of: from.segment ?? from.twist ?? (from.wayOut ? "out" : i.id), ...(last ? { last: true as const } : {}) };
  };
}
/** Everything it pays for, the most telling first. `points`: what this game gives a moment; `show`: what the show does. Null where nothing in it scores. */
export function momentPoints(groups: PointGroup[], blocks: RulebookBlocks, points: (id: string) => number, show: (id: string) => number = points): Pick<BoardPoints, "things" | "all"> | null {
  const say = sayer(blocks);
  const things = groups
    .flatMap((g) => g.items)
    .flatMap((i): BoardWorth[] => {
      const [v, theirs] = [points(i.id), show(i.id)];
      return v || theirs ? [{ id: i.id, v, n: pts(v), show: theirs, ...say(i) }] : [];
    });
  const all = things.filter((x) => x.v).length;
  return all ? { things: inOrder(things), all } : null;
}
/** What scores on a show before there's a game on it (start-board.ts): each thing its rules give points for, by the id a game's own points have (a built-in's alias), and what they give it,
 *  one number or one for each way a team can be had. `known`: the ones whoever's starting it can know of. */
export function seasonWorth(book: { blocks: RulebookBlocks; aliases?: Partial<RulebookAliases> | null }, known: ReadonlySet<string>): StartWorth[] {
  const say = sayer(book.blocks);
  const each = new Map(momentsFor(book.blocks).map((m) => [m.id, m.defaultPoints]));
  const isOne = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
  return pointGroups(book.blocks, { ...(book.aliases ? { aliases: { events: {}, exits: {}, ...book.aliases } } : {}), names: true })
    .flatMap((g) => g.items)
    .flatMap((i): StartWorth[] => {
      const id = book.aliases?.events?.[i.momentId] ?? i.momentId;
      const d = each.get(i.momentId) as number | { exclusive?: number; shared?: number } | null | undefined;
      const show = isOne(d) ? d : d ? { exclusive: isOne(d.exclusive) ? d.exclusive : 0, shared: isOne(d.shared) ? d.shared : 0 } : 0;
      return known.has(id) && (typeof show === "number" ? show : show.exclusive || show.shared) ? [{ id, show, ...say(i) }] : [];
    });
}
