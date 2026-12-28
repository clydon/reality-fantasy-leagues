"use client";

import { useEffect, useLayoutEffect, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Outbox, TakenOut, unheard, type Errand, type Heard, type NewErrand, type OutboxState, type Told } from "@/lib/outbox";
import { ClockWatch } from "@/lib/late-clock";
import { steady } from "@/lib/steady";
import { winBack } from "@/lib/late-words";
import { toast } from "./ui/toast";
import { away as awayNow } from "./kept-app/away";

// The page's side of what's been tapped and not answered yet (docs/PLAN-lost-signal.md; the rules: src/lib/outbox.ts): kept in localStorage
// under the account's id, sent by fetch, one tab at a time. Started once, by the signed-in layout (OutboxHost), so what was tapped before the
// app was closed goes as it opens, on any page. A write that's a tap somebody shouldn't have to notice was lost goes through `outbox.put`.

const NOTHING: OutboxState = { lost: false, since: null, waiting: [], all: [], back: null, sent: null };
let box: Outbox | null = null;
let whose: string | null = null;
let stop: () => void = () => {};
const looks = new Set<() => void>();
const ears = new Set<(t: Told) => void>();

/** This phone, by a made-up name it keeps, and its own clock as each request goes: a pick that comes late is held to what the server had seen of it
 *  (src/lib/late-clock.ts). */
let phone: string | null = null;
const here = (): Record<string, string> => {
  if (typeof window === "undefined") return {};
  try {
    phone ??= localStorage.getItem("gys-phone");
    if (!phone) localStorage.setItem("gys-phone", (phone = crypto.randomUUID()));
  } catch {
    phone ??= crypto.randomUUID();
  }
  return { "x-gys-phone": `${phone}.${Date.now()}` };
};
/** Whether the phone's clock has been set back since the server last said the time. */
const watch = new ClockWatch(() => Date.now(), () => (typeof performance === "undefined" ? 0 : performance.now()));

/** Whose it is, said with it: another account signed in on this browser since, in another tab, isn't who tapped it (auth-helpers.ts: a 401). */
const as = (who: string) => ({ "x-gys-as": who });

/** Our server's answer, or nothing: a hotel's sign-in page answers everything with a page of its own, which isn't one. */
async function trying(who: string, url: string, method: Errand["method"], body: Record<string, unknown> | null, ms: number): Promise<Heard> {
  const nothing: Heard = { status: 0, body: {}, date: null };
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    // keepalive: a page that goes meanwhile doesn't take it along.
    const res = await fetch(url, { method, signal: c.signal, keepalive: true, headers: { ...here(), ...as(who), ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const said = (await res.json().catch(() => null)) as Heard["body"] | null;
    if (res.redirected || (!said && res.status !== 204 && res.status < 500)) return nothing;
    watch.heard();
    return { status: res.status, body: said ?? {}, date: dateOf(res) };
  } catch {
    return nothing;
  } finally {
    clearTimeout(t);
  }
}
const dateOf = (res: Response) => Date.parse(res.headers.get("date") ?? "") || null;

function start(who: string) {
  if (whose === who) return;
  stop();
  whose = who;
  const name = `gys-outbox:${who}`;
  // With storage off it's kept for as long as the page is open.
  let kept: string | null = null;
  let off = false;
  const b = new Outbox({
    load: () => {
      if (off) return kept;
      try {
        return localStorage.getItem(name);
      } catch {
        return kept;
      }
    },
    save: (list) => {
      kept = list;
      try {
        if (list) localStorage.setItem(name, list);
        else localStorage.removeItem(name);
        off = false;
      } catch {
        off = true;
      }
    },
    send: (url, method, body, ms) => trying(who, url, method, body, ms),
    steady,
    later: (run, ms) => {
      const t = setTimeout(run, ms);
      return () => clearTimeout(t);
    },
    turn: async (run) => {
      // (A browser without it: two tabs may both send one, and the server takes it once.)
      if (navigator.locks) await navigator.locks.request(name, run);
      else await run();
    },
    online: () => navigator.onLine !== false,
    key: () => crypto.randomUUID(),
  });
  box = b;
  const away = new AbortController();
  const { signal } = away;
  const back = () => (watch.look(), document.visibilityState === "visible" && b.back());
  window.addEventListener("online", () => b.back(), { signal });
  window.addEventListener("offline", () => b.noSignal(), { signal });
  window.addEventListener("pageshow", back, { signal });
  document.addEventListener("visibilitychange", back, { signal });
  window.addEventListener("storage", (e) => e.key === name && b.changedElsewhere(), { signal });
  window.addEventListener("pagehide", () => b.leaving(), { signal });
  const told = b.onTold((t) => ears.forEach((f) => f(t)));
  const seen = b.subscribe(() => looks.forEach((f) => f()));
  stop = () => {
    away.abort();
    told();
    seen();
    box = null;
  };
  looks.forEach((f) => f());
  // The kept app (kept-app/away.ts) is there for want of a signal, whatever the phone says of itself.
  if (awayNow().lost) b.noSignal();
  b.now();
}

/** What answers a call: said before anything's heard of how it went. */
const CALLS = ["mid", "call"] as const;
/** The watch alongs' own reads and heartbeats. */
const WATCHING = /^\/api\/(night\/|seasons\/[^/]+\/watch\b|sports\/(midgame|sip|league\/chat)\b|screen\?.*%2Fwatch\b)/;
/** One of those that never comes back is given up, so the next can ask; a shared clock's sooner, since a pause minutes late would stop everybody. */
const READ_MS = 20_000;
const SHARED_MS = 8_000;

export const outbox = {
  /** To send, from now till it's answered (src/lib/outbox.ts put). */
  put: (e: NewErrand) => (box ? box.put(e) : { key: "", done: Promise.reject(new Error("That didn't go through")) }),
  /** Undone on the phone. False: it may have got in. */
  takeOut: (key: string) => box?.takeOut(key) ?? false,
  /** The signal came back just now: what's come meanwhile isn't news, one after another. */
  justBack: () => {
    const b = box?.state().back;
    return !!b && steady() - b.to < 5_000;
  },
  /** Whether there's no signal, for what can't be done without one. */
  lost: () => box?.state().lost ?? false,
  /** The page is going with one just put in. */
  leaving: () => box?.leaving(),
  /** Our server's been reached again: what's waiting goes now. Done once it all has, or can't, or in `ms`. */
  reached: async (date: number | null, ms: number): Promise<void> => {
    const b = box;
    if (!b) return;
    b.answered(date, steady());
    b.back();
    const end = steady() + ms;
    // (A no is as good: it's said, and what's behind it goes.)
    while (box === b && b.state().all.length && !b.state().lost && steady() < end) await new Promise((r) => setTimeout(r, 50));
  },
};

/** fetch for the app's own reads and writes: it's how a signal's known, and in a watch along nothing's read before what's been tapped is said,
 *  nor is the phone heard from while an answer to a call is still to send (unheard). */
export async function ask(url: string, init?: RequestInit): Promise<Response> {
  const mine = WATCHING.test(url);
  if (mine && box) await box.saidFirst(CALLS);
  const path = mine && box?.waits(CALLS) ? unheard(url, init?.method) : url;
  if (path === null) throw new Error(NO_SIGNAL);
  const heard = mine ? box?.asked() : undefined;
  try {
    const headers = new Headers(init?.headers);
    for (const [k, v] of Object.entries(here())) headers.set(k, v);
    const res = await fetch(path, { ...init, headers, ...(mine && !init?.signal && typeof AbortSignal.timeout === "function" ? { signal: AbortSignal.timeout(path.includes("/together") ? SHARED_MS : READ_MS) } : {}) });
    watch.heard();
    if (heard) heard({ ok: true, date: dateOf(res) });
    else box?.answered(dateOf(res));
    return res;
  } catch (e) {
    heard?.((e as Error).name === "AbortError" ? null : { ok: false });
    // With no signal it's said as that, wherever what went wrong is said in the error's own words ("Failed to fetch").
    if (e instanceof TypeError && awayNow().lost) throw new Error(NO_SIGNAL);
    throw e;
  }
}

const subscribe = (f: () => void) => {
  looks.add(f);
  return () => void looks.delete(f);
};
/** What's waiting to send, and whether there's a signal. */
export const useOutbox = (): OutboxState => useSyncExternalStore(subscribe, () => box?.state() ?? NOTHING, () => NOTHING);

/** What came back for one just put in, or "waiting" as soon as it can't just go. */
export function orWaiting<T>(sent: { key: string; done: Promise<unknown> }): Promise<{ body: T } | "waiting"> {
  return new Promise((yes, no) => {
    let left: () => void = () => {};
    const look = () => box?.state().waiting.some((x) => x.key === sent.key) && (left(), yes("waiting"));
    left = subscribe(look);
    sent.done.then(
      (body) => (left(), yes({ body: body as T })),
      (e) => (left(), no(e))
    );
    look();
  });
}
/** A pick, a lineup, a captain (docs: late-pick.ts): kept on the phone and sent when the signal's back, by when it was tapped. What the server said, or
 *  "waiting" as soon as it can't just go; what comes of it then is said by OutboxHost, and the picks' line says it's still to send (ui/sending.tsx). */
export async function keepPick<T>(slot: string, method: Errand["method"], url: string, body: Record<string, unknown>): Promise<{ body: T } | "waiting"> {
  if (!box) throw new Error(NO_SIGNAL);
  const sent = outbox.put({ kind: "pick", slot: `pick:${slot}`, method, url, body: method === "DELETE" ? null : { ...body, wall: Date.now(), ...(watch.look() ? { moved: true } : {}) } });
  const got = await orWaiting<T>(sent);
  if (got === "waiting") picksLeft.add(sent.key);
  return got;
}
/** The picks still to send, first to last: they're drawn as yours meanwhile (kept-app/tapped.ts). */
export const waitingPicks = (): Errand[] => (box?.state().all ?? []).filter((e) => e.kind === "pick");
/** Picks whoever tapped them has stopped waiting on: what comes of one is said here, as if they'd left. */
const picksLeft = new Set<string>();

/** Nothing came back, rather than a no: what can't be done says so in words of its own, or this. */
export const noSignal = (e: unknown) => !(e as { status?: number } | null)?.status;
export const NO_SIGNAL = "No signal. Try when you’re back";
/** Changed or undone before it went: nothing to say. */
export const takenOut = (e: unknown): boolean => e instanceof TakenOut;

/** Mounted once for whoever's signed in, before anything that taps. */
export function OutboxHost({ who }: { who: string }) {
  const client = useQueryClient();
  useLayoutEffect(() => start(who), [who]);
  useEffect(() => {
    const told = ({ errand, ok, why, heard }: Told) => {
      if (!picksLeft.delete(errand.key) && heard) return;
      // Whoever tapped it isn't there any more (the page was closed, or left): what it changes is read again, and a no is said here.
      void client.invalidateQueries({ queryKey: ["new-design"] });
      if (!ok) toast.quiet(refusalOf(errand, why));
    };
    ears.add(told);
    return () => void ears.delete(told);
  }, [client]);
  return null;
}
const refusalOf = (e: Errand, why: string | null) => (e.kind === "mid" || e.kind === "call" ? winBack(why, true, (e.note.bet as number | null) ?? null, e.stands) : why || "Something you tapped didn't go through");
