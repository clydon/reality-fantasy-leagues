// What the couch has said and sent about each show, for Channels' fifth line and On the couch (docs/PLAN-hub.md, slice 2), as one reader may
// know it: words and GIFs up to where they are, each with its episode; past it, who has something waiting, at which episode and how many
// things, never what. Pure (tests/couch-talk.test.js): couch-hub.ts reads the rows it's made from.
//
// Whether something's past the reader is the chat's own answer (chat-fold.ts isFolded), never a second one made here. Someone who hides
// where they are is never put at an episode: their words come without one, their episode's GIF and anything waiting not at all.
import { byAuthorMark, isFolded, type AirTime, type Fold, type FoldableMessage } from "./chat-fold";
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
}
/** What's waiting further on: whose, at which episode it opens, how many things. */
export interface TalkWaiting {
  userId: string;
  seasonId: string;
  episode: number;
  n: number;
}
export interface CouchTalk {
  /** The newest first; each person's newest words and newest GIF on each show. */
  bits: TalkBit[];
  waiting: TalkWaiting[];
}

export interface SaidRow extends FoldableMessage {
  text: string | null;
  gif?: Gif | null;
  seasonId: string;
  /** How far its author is on that show, where they share it; null where they don't. */
  authorAt: number | null;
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
  /** Who's on the couch: nobody else's words are the couch's. */
  members: ReadonlySet<string>;
  markOf: (seasonId: string) => number;
  foldOf: (seasonId: string) => Fold | null;
  airsOf: (seasonId: string) => AirTime[];
}

/** Longer than anyone reads on a line. */
const WORDS = 280;
const cut = (s: string) => (s.length <= WORDS ? s : `${s.slice(0, WORDS).replace(/\s+\S*$/, "")}…`);

/** The last one out when something was said. */
const outAt = (airs: AirTime[], at: number) => airs.reduce((n, e) => (e.airAt && Date.parse(e.airAt) <= at ? Math.max(n, e.number) : n), 0);

/** `said`: the couch's newest messages on its shows, newest first, none from a chat closed to the reader. */
export function talkOf(said: SaidRow[], gifs: GifRow[], r: TalkReader): CouchTalk {
  const bits: TalkBit[] = [];
  const waiting = new Map<string, TalkWaiting>();
  const wait = (userId: string, seasonId: string, episode: number) => {
    const k = `${userId}|${seasonId}|${episode}`;
    waiting.set(k, { userId, seasonId, episode, n: (waiting.get(k)?.n ?? 0) + 1 });
  };
  for (const m of said) {
    if (m.type !== "message" || !m.user_id || m.user_id === r.me || !r.members.has(m.user_id)) continue;
    const at = new Date(m.created_at);
    const marked = byAuthorMark(m) ? (m.author_seen as number) : null;
    const out = outAt(r.airsOf(m.seasonId), at.getTime());
    if (isFolded(m, r.foldOf(m.seasonId), r.me)) {
      // The episode the fold lifts at: it's what the reader watches to get to it.
      if (m.authorAt != null && (marked ?? out) > r.markOf(m.seasonId)) wait(m.user_id, m.seasonId, marked ?? out);
      continue;
    }
    const episode = m.authorAt == null ? null : Math.min(marked ?? m.authorAt, out || Infinity, r.markOf(m.seasonId));
    bits.push({ userId: m.user_id, seasonId: m.seasonId, episode: episode && Number.isFinite(episode) ? episode : null, at: at.toISOString(), ...(m.gif ? { gif: m.gif } : { text: cut(m.text ?? "") }) });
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
  return {
    bits: bits.filter((b) => {
      const k = `${b.userId}|${b.seasonId}|${b.gif ? `gif ${b.episode}` : "words"}`;
      return !have.has(k) && have.add(k);
    }),
    waiting: [...waiting.values()],
  };
}
