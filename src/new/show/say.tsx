"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { epName, epTitle, inShowWords, isOneNight, showWords, type ShowWords } from "@/lib/game/show-words";
import { homeKept, type Home } from "../data";

// What to call an episode where there's no `show` to hand (the calls, bingo, polls, trivia, questions and story sheets are hosted outside the show: signed-in.tsx):
// the show's own word, so an award show's one night is "the show" and never "Episode 1". The season is the one said, else the sheet's (SaySeason), else
// the page's. Anything with `show.words` can go on using epName; it's the same rule.

const Season = createContext<string | null>(null);

/** Everything inside is about this season, whatever page it's opened from. */
export const SaySeason = ({ id, children }: { id: string | null | undefined; children: ReactNode }) => <Season.Provider value={id ?? null}>{children}</Season.Provider>;

type Terms = Home["shows"][number]["show"]["terms"];
type N = number | string | null | undefined;
export interface Say {
  words: ShowWords;
  /** An award show's one night. */
  one: boolean;
  /** "Episode 4", "Ep 4"; "the show". */
  ep: (n: N, form?: "short") => string;
  /** The same where it starts a line: "The show". */
  Ep: (n: N, form?: "short") => string;
  /** A sentence of ours that says episode ("No card for this episode yet"), in the show's words. Never somebody else's words. */
  as: (text: string) => string;
}

export function sayIn(words: ShowWords): Say {
  const one = isOneNight(words);
  const told = (n: N, form: "short" | undefined, start: boolean) =>
    // "Ep 4, 6", "Out Ep ?": not one number, said as it is.
    !one && n != null && n !== "" && !Number.isFinite(Number(n)) ? `${form && words.ep.length > 1 ? words.ep : words.episode} ${n}` : n == null || n === "" ? (one ? (start ? "The show" : "the show") : words.episode) : (start ? epTitle : epName)(words, one ? 1 : Number(n), form);
  return { words, one, ep: (n, form) => told(n, form, false), Ep: (n, form) => told(n, form, true), as: (text) => (one ? inShowWords(text, words) : text) };
}

/** When a game starts, on an award show: the same night as everything else on it, till it's begun; once it's over, and nothing of it seen, that it's been on. */
export const oneNightStarts = (show: { latestAired: number; upNext?: { airAt?: string | null; live?: unknown } | null }, now = Date.now()): string =>
  show.upNext?.live || (show.upNext?.airAt && Date.parse(show.upNext.airAt) <= now) ? "Under way" : show.latestAired >= 1 ? "It’s been on" : "Starts with the show";

export function useSay(seasonId?: string | null): Say {
  const around = useContext(Season);
  const path = usePathname();
  const id = seasonId ?? around ?? /^\/show\/([^/]+)/.exec(path ?? "")?.[1] ?? null;
  const client = useQueryClient();
  // Read, never asked for: whatever drew the page has asked already.
  const mine = useQuery<Home, Error, Terms | null>({
    ...homeKept,
    select: (h) => [...h.shows, ...h.couchShows].find((s) => s.seasonId === id)?.show.terms ?? null,
  }).data;
  const terms = mine ?? (id ? client.getQueriesData<{ show?: { terms?: Terms } }>({ queryKey: ["new-design", "space", id] }).find(([, d]) => d?.show?.terms)?.[1]?.show?.terms : null);
  return useMemo(() => sayIn(showWords(terms)), [terms]);
}
