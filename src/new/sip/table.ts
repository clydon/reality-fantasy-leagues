"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { SAME_MS, type Put } from "@/lib/game/sip/deal";
import type { SipBank, SipRead } from "@/lib/server/sip";
import type { Errand } from "@/lib/outbox";
import { ask, outbox, takenOut, useOutbox } from "../outbox";
import { copyQuery, myCopy } from "../show/my-copy";
import { useMe } from "../session";
import { toast } from "../ui/toast";

// Take a sip on this phone (docs/PLAN-show-calls.md, "Take a sip"): a night's table as the server last said it, with what's been tapped here and hasn't been answered yet on it already, so a tile answers
// under the thumb whatever the signal's doing. The watch along brings it with its own reads (`heard`); what's tapped goes by the outbox (src/new/outbox.ts), which sends it again till it's in, once.

export type SipPlace = { couchId: string | null } & ({ seasonId: string; n: number } | { league: string; event: string });
export type { SipBank, SipRead };

const isShow = (p: SipPlace): p is SipPlace & { seasonId: string; n: number } => "seasonId" in p;
export const placeKey = (p: SipPlace) => `${isShow(p) ? `${p.seasonId}:${p.n}` : `${p.league}:${p.event}`}:${p.couchId ?? "me"}`;
/** Its address, `more` on the end of it. */
/** What this phone says of its copy of the episode. */
const mine = (p: SipPlace) => (isShow(p) ? myCopy(p.seasonId, p.n) : {});
const place = (p: SipPlace, at: number | null): Record<string, string> => (at === null ? {} : { at: String(Math.floor(at)), ...(isShow(p) ? copyQuery(p.seasonId, p.n) : {}) });

function urlOf(p: SipPlace, more = "", q: Record<string, string> = {}) {
  const all = new URLSearchParams({ ...(isShow(p) ? {} : { league: p.league, event: p.event }), ...(p.couchId ? { couch: p.couchId } : {}), ...q });
  return `${isShow(p) ? `/api/seasons/${p.seasonId}/watch/${p.n}/sip` : "/api/sports/sip"}${more}${all.size ? `?${all}` : ""}`;
}

async function said<T>(url: string, body?: unknown): Promise<T> {
  const res = await ask(url, body === undefined ? undefined : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(out.error || "That didn't go through"), { status: res.status });
  return out as T;
}

// ---------- what's been said of each ----------

const tables = new Map<string, SipRead | null>();
const ears = new Set<() => void>();
const listen = (f: () => void) => {
  ears.add(f);
  return () => void ears.delete(f);
};
/** The server's word on it. One that left before a newer came is let go. */
export function heardSip(p: SipPlace, sip: SipRead | null | undefined) {
  if (sip === undefined) return;
  const key = placeKey(p);
  const had = tables.get(key);
  if (had && (!sip || (sip.id === had.id && sip.v < had.v))) return;
  if (tables.has(key) && had === sip) return;
  tables.set(key, sip);
  ears.forEach((f) => f());
}
/** The table as last heard, for what's laid over it. */
export const latestSip = (p: SipPlace) => tables.get(placeKey(p)) ?? null;
const word = (b: unknown) => (b as { sip?: SipRead | null } | null)?.sip;

export const sipApi = {
  read: async (p: SipPlace, at: number | null) => heardSip(p, word(await said(urlOf(p, "", place(p, at))))),
  bank: (p: SipPlace) => said<SipBank>(urlOf(p, "", { bank: "1" })),
  act: async (p: SipPlace, body: { put: Put[]; round: number } | { in: true } | { out: true } | { again: boolean }, at: number | null) => {
    const sip = word(await said(urlOf(p), { ...body, at: at === null ? null : Math.floor(at), ...mine(p) }));
    heardSip(p, sip);
    return sip ?? null;
  },
};

// ---------- with what's still to send ----------

type TapNote = { place: string; card: string; at: number };
/** The table with this phone's own taps on it, those that aren't in yet too. */
export function withTaps(sip: SipRead, waiting: readonly Errand[], place: string, me: string): SipRead {
  let out = sip;
  for (const e of waiting) {
    if (e.note.place !== place) continue;
    if (e.kind === "unsip") {
      const mine = out.yours.find((y) => y.key === e.note.key);
      if (!mine) continue;
      const left = (out.counts[mine.card] ?? 0) - 1;
      out = { ...out, yours: out.yours.filter((y) => y !== mine), counts: { ...out.counts, [mine.card]: Math.max(0, left) }, sips: out.sips.filter((s) => s.id !== mine.sip || s.who !== me) };
    } else if (e.kind === "sip") {
      const { card, at } = e.note as unknown as TapNote;
      if (out.yours.some((y) => y.key === e.key)) continue;
      // Somebody's seen it already: that's the one sip (deal.ts sipOf; the server has the last word).
      const theirs = out.sips.find((s) => s.card === card && s.who !== me && Math.abs(s.at - at) <= SAME_MS && !out.yours.some((y) => y.sip === s.id));
      out = {
        ...out,
        yours: [...out.yours, { key: e.key, card, sip: theirs?.id ?? e.key, wall: e.tapped }],
        ...(theirs ? {} : { counts: { ...out.counts, [card]: (out.counts[card] ?? 0) + 1 }, sips: [...out.sips, { id: e.key, card, at, who: me }] }),
      };
    }
  }
  return out;
}

/** The night's table, and what can be done to it. `undefined`: nobody's said yet whether there's one. */
export function useSip(p: SipPlace) {
  const key = placeKey(p);
  const me = useMe().id;
  const raw = useSyncExternalStore(listen, () => tables.get(key), () => undefined);
  const { all } = useOutbox();
  const sip = useMemo(() => raw && withTaps(raw, all, key, me), [raw, all, key, me]);
  /** `at`: where you are in it (ms); live in a real game, nothing: it's when the thumb came down. */
  const tap = useCallback(
    (card: string, at: number | null) => {
      const sent = outbox.put({
        kind: "sip",
        url: urlOf(p),
        body: { tap: card, at: at === null ? null : Math.floor(at), ...mine(p) },
        undo: urlOf(p, "/:key"),
        note: { place: key, card, at: at ?? Date.now() },
      });
      sent.done.then(
        (b) => heardSip(p, word(b)),
        (e: Error) => takenOut(e) || toast.quiet(e.message || "That didn't go through")
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- its key is all of the place
    [key]
  );
  const undo = useCallback(
    (tapKey: string, at: number | null) => {
      if (outbox.takeOut(tapKey)) return;
      const sent = outbox.put({ kind: "unsip", url: urlOf(p, `/${tapKey}`, place(p, at)), method: "DELETE", note: { place: key, key: tapKey } });
      sent.done.then(
        (b) => heardSip(p, word(b)),
        () => {}
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- its key is all of the place
    [key]
  );
  return { sip, tap, undo };
}
