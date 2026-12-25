import type { BoardPoints } from "./game-board";
import type { PointGroup } from "./formats/rulebook-describe";
import { momentsFor, type Moment } from "./formats/rulebook-moments.js";
import type { RulebookBlocks } from "./formats/rulebook-schema";
import { markOf, markWords } from "./moment-mark";
import { pts } from "./scoring-words";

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

/** `points`: what this game gives a moment; `show`: what the show does. Null where nothing in it scores. */
export function momentPoints(groups: PointGroup[], blocks: RulebookBlocks, points: (id: string) => number, show: (id: string) => number = points): Pick<BoardPoints, "things" | "all"> | null {
  const byId = new Map(momentsFor(blocks).map((m) => [m.id, m]));
  const often = new Map((blocks.segments ?? []).map((s) => [s.id, s.often]));
  const all = groups
    .flatMap((g) => g.items)
    .flatMap((i) => {
      const m = byId.get(i.momentId);
      const n = points(i.id);
      const theirs = show(i.id);
      // (One the show has cost, and this game doesn't, is still what the show's points would take: it's there at nothing.)
      if (!n && !(theirs < 0)) return [];
      const from = m?.from ?? {};
      return [
        {
          id: i.id,
          n,
          show: theirs,
          says: m ? glanceName({ ...m, label: i.label }, blocks) : markWords(i.label, ROOM),
          // One from each part of the show says more than three from one of them.
          of: from.segment ?? from.twist ?? (from.wayOut ? "way out" : i.id),
          out: !!from.wayOut,
          // What happens once a season (the finale's, a last stage's), or has no short name of its own, waits behind what a week is made of.
          last: !!i.end || often.get(from.segment ?? "") === "onePhase" || (!!from.custom && i.label !== m?.short && i.label.startsWith(m?.short ?? "")),
        },
      ];
    });
  const scores = all.filter((x) => x.n);
  if (!scores.length) return null;
  const pays = scores.filter((x) => x.n > 0).sort((a, b) => Number(a.last) - Number(b.last) || b.n - a.n);
  const costs = all.filter((x) => x.n < 0 || (!x.n && x.show < 0)).sort((a, b) => Number(b.out) - Number(a.out) || (a.out ? 0 : a.n - b.n));
  const seen = new Set<string>();
  const each = [...pays.filter((x) => !seen.has(x.of) && !!seen.add(x.of)), ...pays].filter((x, i, xs) => xs.findIndex((y) => y.says === x.says) === i);
  const once = costs.filter((x, i, xs) => xs.findIndex((y) => y.says === x.says) === i && !each.some((y) => y.says === x.says));
  return { things: [...each.slice(0, 6), ...once.slice(0, 2)].map((x) => ({ id: x.id, v: x.n, n: pts(x.n), says: x.says, show: x.show })), all: scores.length };
}
