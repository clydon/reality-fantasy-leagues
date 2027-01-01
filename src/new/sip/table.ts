"use client";

import { useSyncExternalStore } from "react";
import type { SipBank, SipRead } from "@/lib/server/sip";
import { ask } from "../outbox";

// Take a sip's list on this phone (docs/design-round/take-a-sip-list-spec.md): a night's, as the server last said it. Its page asks for it while it's up, and the watch along brings it with its own
// reads (`heardSip`), so a line somebody else changed is changed here too.

export type SipPlace = { couchId: string | null } & ({ seasonId: string; n: number } | { league: string; event: string });
export type { SipBank, SipRead };

const isShow = (p: SipPlace): p is SipPlace & { seasonId: string; n: number } => "seasonId" in p;
export const placeKey = (p: SipPlace) => `${isShow(p) ? `${p.seasonId}:${p.n}` : `${p.league}:${p.event}`}:${p.couchId ?? "me"}`;
function urlOf(p: SipPlace, q: Record<string, string> = {}) {
  const all = new URLSearchParams({ ...(isShow(p) ? {} : { league: p.league, event: p.event }), ...(p.couchId ? { couch: p.couchId } : {}), ...q });
  return `${isShow(p) ? `/api/seasons/${p.seasonId}/watch/${p.n}/sip` : "/api/sports/sip"}${all.size ? `?${all}` : ""}`;
}

async function said<T>(url: string, body?: unknown): Promise<T> {
  const res = await ask(url, body === undefined ? undefined : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(out.error || "That didn't go through"), { status: res.status });
  return out as T;
}

const lists = new Map<string, SipRead | null>();
const ears = new Set<() => void>();
const listen = (f: () => void) => {
  ears.add(f);
  return () => void ears.delete(f);
};
/** The server's word on it. One that left before a newer came is let go. */
export function heardSip(p: SipPlace, sip: SipRead | null | undefined) {
  if (sip === undefined) return;
  const key = placeKey(p);
  const had = lists.get(key);
  if (had && (!sip || (sip.id === had.id && sip.v <= had.v))) return;
  if (lists.has(key) && had === sip) return;
  lists.set(key, sip);
  ears.forEach((f) => f());
}
/** The night's list. `undefined`: nobody's said yet whether there's one. */
export function useSip(p: SipPlace) {
  const key = placeKey(p);
  return useSyncExternalStore(listen, () => lists.get(key), () => undefined);
}

type Said = { sip: SipRead | null };
const heard = (p: SipPlace, { sip }: Said) => (heardSip(p, sip), sip);
export const sipApi = {
  read: async (p: SipPlace) => heard(p, await said<Said>(urlOf(p))),
  bank: (p: SipPlace) => said<SipBank>(urlOf(p, { bank: "1" })),
  act: async (p: SipPlace, body: { list: "new"; round: number } | { undo: number } | { line: string; words: string }) => heard(p, await said<Said>(urlOf(p), body)),
};
