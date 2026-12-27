import type { SeasonChoice } from "@/lib/game/listing";
import type { GameLabel } from "@/lib/game/show-words";
import type { ReactNode } from "react";
import type { CatalogSeason, SeasonEpisodes, StepEpisode } from "../data";

// A season as the watching sheets have it: where everyone is on one (where-you-are.tsx), and adding one (add-it.tsx).

/** Somebody on it. */
export interface At {
  userId: string;
  name: string;
  /** The last episode they've seen; 0: not started. */
  seen: number;
  /** What they're doing now, in words ("Watching Episode 9 now"), where `now`. */
  line?: string;
  now?: boolean;
  /** Not on the app since the last one came out: they may have seen it. */
  away?: boolean;
  /** When they last moved on in it ("Watched 2 h ago"). */
  news?: string;
  /** What there is to do about them, beside them. */
  aside?: ReactNode;
}

export const dayOf = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) : null);

/** Of a season's own episodes as you may see them: on one you play, the next whose results you haven't seen and the last (every one after it whose results
 *  are in: "hidden" is an episode out with results you haven't seen); and who left in each you have. */
export function resultsOf(e: SeasonEpisodes | null | undefined, plays: boolean): Pick<WhereSeason, "reveal" | "revealTo" | "outs"> {
  const reveal = plays ? (e?.reveal?.episode ?? null) : null;
  return {
    reveal,
    revealTo: reveal != null ? Math.max(reveal, ...e!.episodes.filter((x) => x.status === "hidden").map((x) => x.number)) : null,
    outs: Object.fromEntries((e?.episodes ?? []).filter((x) => x.status === "seen" && x.out?.length).map((x) => [x.number, x.out!.map((c) => ({ name: c.name, photo: c.photo }))])),
  };
}

/** Which of a show's seasons, where its listing has more than one (the user, 2026-11-05: Below Deck came up as its 13th, with no way to an earlier
 *  one). `mine`: which of them, by number, are on your list already (there, and not to be picked). */
export type SeasonPick = { seasons: SeasonChoice[]; number: number; onPick: (n: number) => void; reading?: boolean; mine?: (n: number) => boolean };

export type WhereSeason = Pick<CatalogSeason, "seasonId" | "label" | "show" | "artUrl" | "artPosition" | "aired" | "status" | "premiere"> & {
  /** Its show's wide picture, as Home has it. */
  wideUrl?: string | null;
  /** Its show's TV listing, when it has one (Add a show adds from it if the season's gone since the list was read). */
  tvmazeId?: number | null;
  /** Its number, for the season picker (Add a show's) to start from. */
  seasonNumber?: number | null;
  seasonCalled?: string | null;
  /** Its aired episodes, when the caller has them (a TV listing's); else read for a season that's here. */
  episodes?: StepEpisode[];
  /** What the show calls an episode ("Game": lib/game/show-words.ts); Episode when not known. */
  episodeWord?: string;
  /** Its short word ("Ep"), for the ledger's lines. */
  epWord?: string;
  /** A team's season: each game's name (show-words.ts epName), said in place of "Game 4". */
  names?: Record<number, GameLabel> | null;
  /** How many episodes it has, when known, the next to air, and when the latest came out. */
  total?: number | null;
  next?: { number: number; airAt: string | null } | null;
  lastAt?: string | null;
  /** One you may say you've seen though nobody can say it's out yet: its day has begun, and nobody has said its hour. */
  begun?: number | null;
  /** A season you play: the next episode of yours whose results are in, and the last. */
  reveal?: number | null;
  revealTo?: number | null;
  /** Who left in each episode you've seen (the show's own read, through your mark): the ledger's faces. */
  outs?: Record<number, { name: string; photo: string | null }[]>;
};
