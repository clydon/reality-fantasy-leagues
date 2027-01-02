"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { RedditComment } from "@/lib/server/reddit";
import { refusal, talkFacesApi, type FacesOn, type TalkPlace } from "../data";
import type { TalkFaces } from "../ui/talk";
import { toast } from "../ui/toast";

// Whose face is on which of Reddit's in a watch along's talk, and the tap that puts yours there (lib/server/talk-faces.ts). Yours is on as you tap it; the couch's are read as it opens,
// and again every few seconds only while somebody's in it with you.

/** The line's own name: whose it is, and which. */
const key = (id: string) => `reddit:${id}`;
/** A double tap is one tap: the second of two this close is the same finger. */
const SAME_TAP_MS = 450;
const WITH_MS = 12_000;

/** `place` null: nobody to put it on for (by themselves, a lobby, a guest): no faces, and no sign that says there could be. */
export function useTalkFaces(place: TalkPlace | null, you: { id: string; name: string } | null, others: boolean): TalkFaces | null {
  const client = useQueryClient();
  const me = you?.id ?? null, name = you?.name ?? "";
  const on = !!place && !!me;
  const where = JSON.stringify(place);
  const queryKey = useMemo(() => ["new-design", "talk-faces", where], [where]);
  const { data } = useQuery({ queryKey, queryFn: () => talkFacesApi.read(place!), enabled: on, staleTime: 5000, refetchInterval: others ? WITH_MS : false });
  /** What's been tapped and isn't in what was read yet. */
  const [tapped, setTapped] = useState<ReadonlyMap<string, boolean>>(new Map());
  const last = useRef<{ id: string; at: number } | null>(null);
  /** One at a time, in the order they were tapped: on and off again ends off. */
  const line = useRef<Promise<unknown>>(Promise.resolve());
  const placeRef = useRef(place);
  useEffect(() => {
    placeRef.current = place;
  });
  const put = useMemo(
    () => (c: RedditComment, to: boolean) => {
      const at = performance.now(), was = last.current, p = placeRef.current;
      if (!p || (was?.id === c.id && at - was.at < SAME_TAP_MS)) return;
      last.current = { id: c.id, at };
      const what = key(c.id);
      setTapped((x) => new Map(x).set(what, to));
      const done = () => setTapped((x) => (x.get(what) === to ? new Map([...x].filter(([k]) => k !== what)) : x));
      line.current = line.current.then(() =>
        talkFacesApi.put(p, what, to).then(
          (r) => {
            client.setQueryData(queryKey, r);
            done();
          },
          (e: Error) => {
            done();
            toast.quiet(refusal(e) ?? "That didn't go through. Tap it again");
          }
        )
      );
    },
    [client, queryKey]
  );
  return useMemo(() => {
    if (!on || !me) return null;
    const read: FacesOn = data?.faces ?? {};
    const id = (what: string) => what.slice(what.indexOf(":") + 1);
    const of = new Map<string, { id: string; name: string }[]>();
    const mine = new Set<string>();
    for (const [what, who] of Object.entries(read)) {
      const theirs = who.filter((x) => x.id !== me);
      if (theirs.length) of.set(id(what), theirs);
      if (theirs.length !== who.length) mine.add(id(what));
    }
    for (const [what, is] of tapped) {
      if (is) mine.add(id(what));
      else mine.delete(id(what));
    }
    return { of, mine, you: { id: me, name }, put };
  }, [on, data, tapped, me, name, put]);
}
