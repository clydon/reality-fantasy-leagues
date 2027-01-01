"use client";

import { useCallback, useRef, useSyncExternalStore } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { HOME_KEY, useAfterWatching, watching, type Home, type Space } from "./data";
import { episodeOf, setJustMe } from "./just-me";
import { toast } from "./ui/toast";

// Whether your couch can see that you watch a show: one switch, wherever it stands (a show's options, Who sees what I watch, a watch along of it), because it's
// about who can see you (note 1143: it was saved, and the switch stood where it was till the page had read everything again).
//
//   - It shows what you've just said at once, everywhere at once, and what the server has once it's answered. Refused, it goes back to what's true.
//   - The last thing said is what's kept: one write goes at a time, so two taps can't land the other way round and leave you seen with the switch off.

export interface Sees {
  following: boolean;
  private: boolean;
}

/** What's been said and isn't yet answered, by season. */
const said = new Map<string, Sees>();
const going = new Map<string, Promise<unknown>>();
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());
const sub = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));

/** What you've just said of a show, till the server's answer is on the page; else undefined. */
export const useSaidSees = (seasonId: string): Sees | undefined => useSyncExternalStore(sub, () => said.get(seasonId), () => undefined);
const all = () => [...said].map(([id, s]) => `${id}${s.private}`).join();
/** The same for a list of them: `private` as it stands for each. */
export function useSeesOf(): (s: { seasonId: string; private: boolean }) => boolean {
  useSyncExternalStore(sub, all, () => "");
  return (s) => said.get(s.seasonId)?.private ?? s.private;
}

/** What the server has, on what's been read already: so it's there whatever becomes of the reads that follow. */
async function keep(qc: QueryClient, seasonIds: string[], is: Partial<Sees>) {
  const spaces = seasonIds.map((id) => ["new-design", "space", id]);
  // (A read on its way says how it was before.)
  await Promise.all([HOME_KEY, ...spaces].map((queryKey) => qc.cancelQueries({ queryKey })));
  for (const queryKey of spaces) qc.setQueriesData<Space>({ queryKey }, (x) => (x?.you ? { ...x, you: { ...x.you, ...is } } : x));
  qc.setQueryData<Home>(HOME_KEY, (h) => (h ? { ...h, shows: h.shows.map((s) => (seasonIds.includes(s.seasonId) ? { ...s, ...is } : s)) } : h));
}

/** Says it, of a show, or of every season of a league you're on in one write (`private` alone). Answers once it's kept, or throws (and what's on the page is
 *  what was). */
export function useSaySees() {
  const qc = useQueryClient();
  const after = useAfterWatching();
  return useCallback(
    (of: string | string[], to: Sees): Promise<void> => {
      const ids = typeof of === "string" ? [of] : of;
      for (const id of ids) said.set(id, to);
      tell();
      const mine = Promise.allSettled(ids.map((id) => going.get(id))).then(async () => {
        // Something else said since: that's what's kept.
        const still = ids.filter((id) => said.get(id) === to);
        if (!still.length) return;
        try {
          if (typeof of === "string") {
            const { following, private: priv } = await watching.follow(of, { following: to.following, private: to.private });
            await keep(qc, still, { following, private: priv });
          } else {
            await watching.hide(still, to.private);
            await keep(qc, still, { private: to.private });
          }
        } finally {
          for (const id of still) if (said.get(id) === to) said.delete(id);
          tell();
          void after();
        }
      });
      for (const id of ids) going.set(id, mine);
      return mine;
    },
    [qc, after]
  );
}

/** How the couch stood with a show before it was let in from a watch along: off again there, that's what it goes back to. */
const before = new Map<string, Sees>();

/**
 * An episode's switch, turned where you are. On, whatever kept them out is out of the way: this episode's own (just-me.ts), and the show's, kept to yourself or not on
 * your shows. Off is off at once, by this phone alone, whatever becomes of the write; and a show that was yours alone before is so again.
 */
export function useEpisodeSwitch(seasonId: string, n: number, show: { name: string; following: boolean; watchingPrivately: boolean }): (on: boolean) => void {
  const say = useSaySees();
  const { name, following, watchingPrivately } = show;
  return useCallback(
    (on: boolean) => {
      const of = episodeOf(seasonId, n);
      setJustMe(of, !on);
      if (on && (!following || watchingPrivately)) {
        before.set(seasonId, { following, private: watchingPrivately });
        say(seasonId, { following: true, private: false }).then(
          () => toast(`Your friends can see that you watch ${name} now`),
          () => (before.delete(seasonId), toast.quiet("That didn’t save. You’re still watching alone"))
        );
      }
      const was = before.get(seasonId);
      if (!on && was) {
        before.delete(seasonId);
        say(seasonId, was).catch(() => toast.quiet(`You’re watching this one alone. Your friends can still see that you watch ${name}`));
      }
    },
    [say, seasonId, n, name, following, watchingPrivately]
  );
}

/** Two taps in a moment are one: a switch about who can see you never goes there and back under one thumb. */
export function useOneTap(): () => boolean {
  const last = useRef(-Infinity);
  return useCallback(() => {
    const now = performance.now();
    const first = now - last.current > 450;
    if (first) last.current = now;
    return first;
  }, []);
}
