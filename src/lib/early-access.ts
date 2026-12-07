// Early access's two questions (db/migrations/0471_early_access_answers.sql): asked of an account still waiting to get in,
// before it's told it's on the list (first run's last step, src/new/welcome/first-run.tsx). Shared by the step, the route
// (src/lib/server/early-access.ts) and the desk, so a key always reads the same words.

/** Where they heard about us: the key stored, and the words shown. "other" asks where, in their own words. */
export const HEARD = [
  { key: "friend", label: "A friend" },
  { key: "reddit", label: "Reddit" },
  { key: "tiktok", label: "TikTok" },
  { key: "instagram", label: "Instagram" },
  { key: "search", label: "Searching online" },
  { key: "other", label: "Somewhere else" },
] as const;

export type HeardKey = (typeof HEARD)[number]["key"];

export const heardLabel = (key: string, other?: string | null) =>
  key === "other" && other ? other : (HEARD.find((h) => h.key === key)?.label ?? key);

/** At most this many shows in one answer, each at most SHOW_MAX characters. */
export const SHOWS_MAX = 8;
export const SHOW_MAX = 60;
export const OTHER_MAX = 80;

export interface EarlyAccessAnswers {
  /** The shows (or sports) they'd make a game of, in their words or the catalog's. */
  shows: string[];
  heard: HeardKey;
  /** "Somewhere else", said where (or null). */
  heardOther: string | null;
}
