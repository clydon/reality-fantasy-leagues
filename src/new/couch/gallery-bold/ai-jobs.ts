"use client";

import { useSyncExternalStore } from "react";
import type { GameWordsResult } from "@/lib/server/game-words";
import { wizardApi } from "../../data";
import { keepAwake } from "../../ui/keep-awake";
import { toast } from "../../ui/toast";

// Our AI's waits, kept past the sheet (moved from today's wizard, start-wizard.tsx, with B1 of docs/PLAN-start-a-game-redo.md):
// Describe your game asks our bot (about 40 seconds); leaving the sheet keeps the ask going, and a See it toast reopens the sheet on
// Describe when the game is in. One job a season at a time; a new ask replaces the last.
//
// A wait outlives a dropped connection (2026-12-05: the user's phone slept through a 3-minute wait and showed "Failed to fetch",
// while the server went on to build the game). Each ask goes with an id made here, which the server keeps the ask under. When the
// request dies with no answer (no status: a phone asleep, a network change), or the page comes back from the background, the job
// asks for its game by that id (game-words.ts askState) until it's in. A waiting job is in the tab's session storage too, so a tab
// the phone reloaded picks it up (resumeJobs). The screen stays on while a job waits (ui/keep-awake.ts) and a minute after.

export type Job = {
  seasonId: string;
  couchId: string | null;
  words: string;
  started: number;
  /** The ask's id, made before it's sent: the server keeps the ask under it. */
  ask: string;
  state: "wait" | "done" | "error";
  result?: GameWordsResult;
  error?: { status: number; message: string };
  /** D4: which of an answer's games is chosen (its choices' index), kept with the answer so Back comes to it as it was. */
  pick?: number;
};

/** How often a job whose request died asks after its game, while the page shows. */
const POLL_MS = 3000;
/** An ask the server has no row for this long after it was sent never got there (its row is written a few seconds in). */
const NEVER_ARRIVED_MS = 25_000;
/** The route stops at 300 s; past this a job stops asking (the server says so first, with a 504). */
const GIVE_UP_MS = 340_000;
/** The screen stays on this long after the game comes, so a phone left to wait doesn't go dark as it lands. */
const SEE_IT_MS = 60_000;
/** A reloaded tab picks up a wait this recent (its game may have been in for a while: the server keeps it). */
const RESUME_MS = 30 * 60_000;

/** Ended without the game: the ask never reached us, or the phone can't reach us to fetch it. */
export const NO_CONNECTION = "Lost the connection. Your words are kept: try again.";
/** Ended without the game: the server stopped before our AI answered. */
export const TOOK_TOO_LONG = "Our AI ran out of time, so it didn't count. Your words are kept: try again.";

let jobs: Record<string, Job> = {};
const listeners = new Set<() => void>();
const NONE: Record<string, Job> = {};

export const jobKey = (seasonId: string) => `${seasonId}|ask`;

const STORE = "gys_ai_jobs";
type Kept = Pick<Job, "seasonId" | "couchId" | "words" | "started" | "ask">;

function kept(): Record<string, Kept> {
  try {
    const all = JSON.parse(sessionStorage.getItem(STORE) || "{}");
    return all && typeof all === "object" ? all : {};
  } catch {
    return {};
  }
}

function keep(k: string, j: Job | null) {
  try {
    const all = kept();
    if (j?.state === "wait") all[k] = { seasonId: j.seasonId, couchId: j.couchId, words: j.words, started: j.started, ask: j.ask };
    else delete all[k];
    if (Object.keys(all).length) sessionStorage.setItem(STORE, JSON.stringify(all));
    else sessionStorage.removeItem(STORE);
  } catch {
    /* private browsing: a reloaded tab just won't pick it up */
  }
}

export function setJob(k: string, j: Job | null) {
  jobs = { ...jobs };
  if (j) jobs[k] = j;
  else delete jobs[k];
  keep(k, j);
  listeners.forEach((l) => l());
}

/** An answer's game chosen (D4), kept on its job. */
export function pickIn(k: string, pick: number) {
  const j = jobs[k];
  if (j && j.pick !== pick) setJob(k, { ...j, pick });
}

/** The words a season's was last asked with. */
export const askedFor = (seasonId: string): Job | null => jobs[jobKey(seasonId)] ?? null;

export function useJobs(): Record<string, Job> {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => jobs,
    () => NONE
  );
}

/** Where a See it toast opens the sheet: set by the host (start-game.tsx). */
let reopen: ((seasonId: string, couchId: string | null) => void) | null = null;
export function setReopen(f: typeof reopen) {
  reopen = f;
}
/** The season whose Describe is on screen now (null: none), so a job that lands while you look doesn't toast. */
let looking: string | null = null;
export function setLooking(seasonId: string | null) {
  looking = seasonId;
}

/** A new ask's id: a v4 UUID (crypto.randomUUID only exists on https and localhost; a phone on the dev server's LAN address isn't). */
function newAsk(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function runJob(asked: Omit<Job, "started" | "state" | "ask">, call: (ask: string) => Promise<GameWordsResult>) {
  const job: Job = { ...asked, ask: newAsk(), started: Date.now(), state: "wait" };
  setJob(jobKey(job.seasonId), job);
  follow(job, call(job.ask));
}

/** Picks up the waits this tab had going before it was reloaded (the phone dropped it in the background). The host calls it once. */
export function resumeJobs() {
  for (const [k, s] of Object.entries(kept())) {
    if (jobs[k]) continue;
    if (!s?.ask || !(Date.now() - s.started < RESUME_MS)) {
      keep(k, null);
      continue;
    }
    const job: Job = { ...s, state: "wait" };
    setJob(k, job);
    follow(job, null);
  }
}

/** Sees one ask through: its request's answer, else (the request died, the page came back, a reloaded tab) its game fetched by id. */
function follow(job: Job, request: Promise<GameWordsResult> | null) {
  const k = jobKey(job.seasonId);
  const release = keepAwake();
  let over = false;
  let polling = false;
  let checking = false;
  let offline = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const mine = () => jobs[k]?.started === job.started;

  const stop = (lingerMs = 0) => {
    over = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onShow);
    release(lingerMs);
  };
  const end = (next: Pick<Job, "state" | "result" | "error">) => {
    if (over) return;
    stop(next.state === "done" ? SEE_IT_MS : 0);
    if (!mine()) return;
    setJob(k, { ...job, ...next });
    if (looking === job.seasonId) return;
    // D4: a choice is a question waiting, not a game ready.
    const said = next.result?.result as { state?: string; meant?: unknown } | undefined;
    const ready = said?.state === "choice" ? "Your words fit a few games: pick yours" : said?.meant ? "Your answer is in" : "Your game is ready";
    if (next.state === "done") toast(ready, { label: "See it", undo: () => reopen?.(job.seasonId, job.couchId), ms: 10_000 });
    else toast.quiet(next.error?.status === 503 || next.error?.status === 502 ? "Our AI isn't answering: that one didn't count" : (next.error?.message ?? "That one didn't build"));
  };
  const check = async () => {
    if (over || checking) return;
    // A newer ask took this one's place: nothing more to wait for.
    if (!mine()) return stop();
    if (document.visibilityState !== "visible") return;
    checking = true;
    try {
      const r = await wizardApi.asked(job.seasonId, job.ask);
      offline = false;
      if ("result" in r) return end({ state: "done", result: r });
    } catch (e) {
      const status = (e as { status?: number }).status ?? 0;
      offline = !status;
      if (status === 404 && Date.now() - job.started > NEVER_ARRIVED_MS) return end({ state: "error", error: { status: 0, message: NO_CONNECTION } });
      if (status && status !== 404) return end({ state: "error", error: { status, message: status === 504 ? TOOK_TOO_LONG : (e as Error).message } });
      // No status (still offline), or a row not written yet: ask again.
    } finally {
      checking = false;
    }
    if (Date.now() - job.started > GIVE_UP_MS) return end({ state: "error", error: offline ? { status: 0, message: NO_CONNECTION } : { status: 504, message: TOOK_TOO_LONG } });
    clearTimeout(timer);
    if (polling && !over) timer = setTimeout(() => void check(), POLL_MS);
  };
  const poll = () => {
    polling = true;
    void check();
  };
  // Back from the background (the screen woke, the app was switched back to): the request may have died without a word.
  const onShow = () => {
    if (document.visibilityState === "visible") poll();
  };
  document.addEventListener("visibilitychange", onShow);

  if (!request) return poll();
  request.then(
    (result) => end({ state: "done", result }),
    (e: Error & { status?: number }) => {
      if (over) return;
      // An answer with a status is the server's: as it says. None is the connection (a phone asleep, a network change).
      if (e.status) end({ state: "error", error: { status: e.status, message: e.message } });
      else poll();
    }
  );
}
