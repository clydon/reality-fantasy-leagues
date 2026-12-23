// A note left for a friend at an episode they haven't reached (docs/PLAN-hub.md, slice 5), as each person may know it: whoever it's for is told
// that one waits, from whom and where, and reads it once they're there; whoever wrote it reads it always; nobody else is told there is one.
// Pure (tests/episode-notes.test.js); lib/server/episode-notes.ts reads the rows.

export const NOTE_MOST = 500;

/** Something waiting for me: whose, at which episode it opens, how many. Never what. */
export interface NoteWaiting {
  userId: string;
  seasonId: string;
  episode: number;
  n: number;
}
/** One I've reached. */
export interface NoteFound {
  id: string;
  userId: string;
  seasonId: string;
  episode: number;
  text: string;
  /** When it was written, and first shown to me (null: not yet). */
  at: string;
  opened: string | null;
}
/** One I left: who it's for. */
export interface NoteLeft extends Omit<NoteFound, "opened"> {
  /** They've read it, as far as they let me know where they are. */
  opened: boolean;
}
export interface HubNotes {
  waiting: NoteWaiting[];
  found: NoteFound[];
  left: NoteLeft[];
}

export interface NoteRow {
  id: string;
  season_id: string;
  from_user: string;
  to_user: string;
  episode: number;
  text: string;
  created_at: string | Date;
  opened_at: string | Date | null;
  /** Each of the two follows the season openly and shares where they are, now. */
  from_open: boolean;
  to_open: boolean;
}

const iso = (t: string | Date) => new Date(t).toISOString();

/** `markOf`: how far `me` is on a season, now, as the server knows it: a mark moved back closes a note again. */
export function notesFor(rows: NoteRow[], me: string, markOf: (seasonId: string) => number): HubNotes {
  const waiting = new Map<string, NoteWaiting>();
  const found: NoteFound[] = [];
  const left: NoteLeft[] = [];
  for (const r of rows) {
    const it = { id: r.id, seasonId: r.season_id, episode: r.episode, text: r.text, at: iso(r.created_at) };
    if (r.from_user === me) left.push({ ...it, userId: r.to_user, opened: !!r.opened_at && r.to_open });
    else if (r.to_user !== me) continue;
    else if (markOf(r.season_id) >= r.episode) found.push({ ...it, userId: r.from_user, opened: r.opened_at ? iso(r.opened_at) : null });
    // Someone who hides where they are is at no episode: that they've seen this one isn't said.
    else if (r.from_open) {
      const k = `${r.from_user}|${r.season_id}|${r.episode}`;
      waiting.set(k, { userId: r.from_user, seasonId: r.season_id, episode: r.episode, n: (waiting.get(k)?.n ?? 0) + 1 });
    }
  }
  return { waiting: [...waiting.values()].sort((a, b) => a.episode - b.episode), found: found.sort((a, b) => (a.at < b.at ? 1 : -1)), left: left.sort((a, b) => (a.at < b.at ? 1 : -1)) };
}

/** Why a note can't be left there, in words for whoever's leaving it; null where it can. What the two hide from each other is never the reason
 *  given. `out`: the last one out. */
export function mayLeave(x: { episode: number; mine: number; theirs: number; iShare: boolean; theyShare: boolean; out: number }): string | null {
  if (!Number.isInteger(x.episode) || x.episode < 1) return "Which episode?";
  if (!x.iShare) return "A note says how far you are, and you don’t share that";
  if (!x.theyShare) return "They aren’t on this show with you";
  if (x.episode > Math.min(x.mine, x.out)) return "Leave it at one you’ve seen";
  if (x.episode <= x.theirs) return "They’ve already seen that one";
  return null;
}

export function cleanNote(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim() : "";
  return s && s.length <= NOTE_MOST ? s : null;
}
