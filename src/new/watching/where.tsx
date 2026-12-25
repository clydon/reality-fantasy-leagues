import type { SeasonChoice } from "@/lib/game/listing";
import type { GameLabel } from "@/lib/game/show-words";
import type { CatalogSeason, StepEpisode } from "../data";

// A season as the watching sheets have it: where you are in one of yours (where-you-are.tsx, the ladder), and adding one (add-it.tsx).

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
  /** A season you play: the next episode of yours whose results are in, and the last. */
  reveal?: number | null;
  revealTo?: number | null;
  /** Who left in each episode you've seen (the show's own read, through your mark): the ledger's faces. */
  outs?: Record<number, { name: string; photo: string | null }[]>;
};
