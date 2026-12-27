// What the couch has said and sent about each show, for Channels' fifth line and On the couch (docs/PLAN-hub.md, slice 2), as one reader may
// know it: words and GIFs up to where they are, each with its episode; past it, who has something waiting and at which episode, never what,
// nor how much. Pure (tests/couch-talk.test.js): couch-hub.ts reads the rows it's made from.
//
// Whether something's past the reader is said.ts's answer (`held`), never a second one made here. Someone who hides
// where they are is never put at an episode: their words come without one, their episode's GIF and anything waiting not at all.
import { byAuthorMark, talkedFrom, type AirTime, type FoldableMessage } from "./chat-fold";
import type { Gif } from "./watch-along";

/** Something said (`text`) or sent (`gif`) that the reader may see. */
export interface TalkBit {
  userId: string;
  seasonId: string;
  /** The episode it's about, near enough: the last one out when it was said, never past its author's own; null when they don't share it. */
  episode: number | null;
  at: string;
  text?: string;
  gif?: Gif;
  /** Their GIF for the episode itself (React with a GIF), not one sent in the chat. */
  react?: true;
  /** The episode it was said on, in its watch along or on its page: where it's read. Not a place its writer's said to be at. */
  on?: number;
}
/** What's waiting further on: whose, and at which episode it opens. One thing or ten, it reads the same. */
export interface TalkWaiting {
  userId: string;
  seasonId: string;
  episode: number;
}
export interface CouchTalk {
  /** The newest first; each person's newest words and newest GIF on each show. */
  bits: TalkBit[];
  waiting: TalkWaiting[];
}

export interface SaidRow extends FoldableMessage {
  /** The reader may not read it yet: it's here without its words. */
  held: boolean;
  text: string | null;
  gif?: Gif | null;
  seasonId: string;
  /** How far its author is on that show, where they share it; null where they don't. */
  authorAt: number | null;
  /** The episode it says it's on. */
  on?: number | null;
}
export interface GifRow {
  userId: string;
  seasonId: string;
  episode: number;
  at: string | Date;
  /** Null: the read already knew it's past the reader. */
  gif: Gif | null;
}

export interface TalkReader {
  me: string;
  /** Who's on the couch, in its own order: nobody else's words are the couch's. */
  members: ReadonlySet<string>;
  markOf: (seasonId: string) => number;
  airsOf: (seasonId: string) => AirTime[];
}

/** Longer than anyone reads on a line. */
const WORDS = 280;
const cut = (s: string) => (s.length <= WORDS ? s : `${s.slice(0, WORDS).replace(/\s+\S*$/, "")}…`);

/** The last one anybody could have seen when something was said. */
const outAt = (airs: AirTime[], at: number) => airs.reduce((n, e) => ((talkedFrom(e) ?? Infinity) <= at ? Math.max(n, e.number) : n), 0);

/** `said`: the couch's newest messages on its shows, newest first, none from a chat closed to the reader. */
export function talkOf(said: SaidRow[], gifs: GifRow[], r: TalkReader): CouchTalk {
  const bits: TalkBit[] = [];
  const waiting = new Map<string, TalkWaiting>();
  const wait = (userId: string, seasonId: string, episode: number) => {
    const k = `${userId}|${seasonId}|${episode}`;
    waiting.set(k, { userId, seasonId, episode });
  };
  for (const m of said) {
    if (m.type !== "message" || !m.user_id || m.user_id === r.me || !r.members.has(m.user_id)) continue;
    const at = new Date(m.created_at);
    const marked = byAuthorMark(m) ? (m.author_seen as number) : null;
    const out = m.on ?? outAt(r.airsOf(m.seasonId), at.getTime());
    if (m.held) {
      // The episode the fold lifts at: it's what the reader watches to get to it.
      if (m.authorAt != null && (marked ?? out) > r.markOf(m.seasonId)) wait(m.user_id, m.seasonId, marked ?? out);
      continue;
    }
    const episode = m.authorAt == null ? null : Math.min(marked ?? m.authorAt, out || Infinity, r.markOf(m.seasonId));
    bits.push({ userId: m.user_id, seasonId: m.seasonId, episode: episode && Number.isFinite(episode) ? episode : null, at: at.toISOString(), ...(m.gif ? { gif: m.gif } : { text: cut(m.text ?? "") }), ...(m.on ? { on: m.on } : {}) });
  }
  for (const g of gifs) {
    if (!r.members.has(g.userId)) continue;
    if (g.episode > r.markOf(g.seasonId)) {
      if (g.userId !== r.me) wait(g.userId, g.seasonId, g.episode);
    } else if (g.gif) bits.push({ userId: g.userId, seasonId: g.seasonId, episode: g.episode, at: new Date(g.at).toISOString(), gif: g.gif, react: true });
  }
  bits.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  // An episode's GIF and one sent in the chat are both theirs; a GIF is kept for each episode, since two people's stand together by it.
  const have = new Set<string>();
  const order = [...r.members];
  return {
    bits: bits.filter((b) => {
      const k = `${b.userId}|${b.seasonId}|${b.gif ? `gif ${b.episode}` : "words"}`;
      return !have.has(k) && have.add(k);
    }),
    // By the couch's own order, then the episode: the newest first would say who spoke last.
    waiting: [...waiting.values()].sort((a, b) => order.indexOf(a.userId) - order.indexOf(b.userId) || a.seasonId.localeCompare(b.seasonId) || a.episode - b.episode),
  };
}
