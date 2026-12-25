"use client";

import { useSyncExternalStore } from "react";
import { glanceOf } from "@/lib/game/glance";
import type { GameView } from "../data";
import type { ShowData } from "../screens/show-space";
import { toast } from "../ui/toast";
import { isRequired, onMovesClosed } from "./moves";

// The moves run (the user, 2026-12-19, a production report: "when I complete a pending game action from the tonight screen, I complete my
// picks, save, and then land on the game page rather than back on the tonight... sometimes I want to rapidly answer all pending games and
// if I'm left on the game page I may accidentally tap the reveal next episode button"; docs/design-round/l1-release-shape.md, part 1). A
// due move tapped on the show's screens (the strip, a card's chip, the moves list) opens only its own sheet; saving it says "Saved", the
// sheet goes down and the next due move's sheet rises; after the last, the screen it started on says "All set". Closing a sheet any other
// way (its X, a swipe, the scrim, Back) ends the run there. Between two sheets a layer over the page takes every tap, so nothing under the
// thumb (a Reveal, Watch along) can be hit mid-run. A move that's a page of its own (a draft room) isn't in a run.
// scripts/dev-test/check-moves-run.js is its release check (HANDOFF's release checklist). The run's state, its steps and its line in a
// sheet live here; its host (moves-run.tsx MovesRun) opens each sheet.

/** One move in a run: the sheet it opens. `key` is the moves list's row key, so a row starts the run at itself. */
export type RunStep = { key: string; kind: "lineup" | "pick" | "questions" | "calls" | "pickup" | "twist"; leagueId: string; game: string; finale?: boolean; /** The week's calls: the episode they're on. */ episode?: number | null };
export type Run = { steps: RunStep[]; at: number; saved: boolean; phase: "open" | "gap" | "end"; skipped: number; ep: number | null; /** "Have you started watching?" was answered Not yet in this run. */ notYet?: boolean };

let run: Run | null = null;
// The sheets' closes without their saves (moves.ts closeMoves, questions.tsx closeQuestions), handed in by the host (moves-run.tsx): this
// module imports no screen, so the screens that import it never meet themselves on the way (a cycle broke module order once).
const closers: { moves: () => void; questions: () => void; calls: () => void } = { moves: () => {}, questions: () => {}, calls: () => {} };
export function setRunClosers(c: typeof closers) {
  Object.assign(closers, c);
}
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
export const setRun = (r: Run | null) => {
  run = r;
  emit();
};

export function useRun(): Run | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => run,
    () => null
  );
}

/** Every due move of yours on the show that opens as a sheet, soonest first (the moves list's order: moves-list.tsx). */
export function runSteps(show: ShowData): RunStep[] {
  const next = show.upNext?.number ?? null;
  const games = (show.play ?? []).filter((g) => !g.over && g.yourRole && !g.blocked);
  const out: (RunStep & { at: number })[] = [];
  const named = new Set<string>();
  for (const g of games) {
    const gl = glanceOf(g, { next });
    if (!gl.now.editor || !["due", "set", "locked"].includes(gl.now.state)) continue;
    named.add(g.leagueId);
    if (gl.now.state !== "due") continue;
    const e = gl.now.editor;
    const kind = e === "lineup" ? "lineup" : e === "pick" ? (g.gameType === "pickem" ? "pick" : "lineup") : e === "answers" ? "questions" : null;
    if (!kind) continue;
    out.push({ key: g.leagueId, kind, leagueId: g.leagueId, game: g.name || g.gameName, finale: g.sheet?.finale, at: gl.now.locks ? Date.parse(gl.now.locks) : Infinity });
  }
  for (const m of show.moves.filter(isRequired)) {
    if (named.has(m.leagueId) && ["lineup", "pick", "questions"].includes(m.kind)) continue;
    const kind = m.kind === "pickup" || m.kind === "twist" || m.kind === "questions" || m.kind === "calls" ? m.kind : null;
    if (!kind) continue;
    out.push({ key: `${m.kind}:${m.leagueId}:${m.episode ?? ""}`, kind, leagueId: m.leagueId, game: m.leagueName, episode: m.episode ?? null, at: m.deadline ? Date.parse(m.deadline) : Infinity });
  }
  // Soonest first; a tie keeps the order Home and the strip name them in, so what a button says is next is what comes next.
  const listed = (s: RunStep) => {
    const i = show.moves.findIndex((m) => m.leagueId === s.leagueId && (m.kind === "pickup") === (s.kind === "pickup"));
    return i < 0 ? Infinity : i;
  };
  return out
    .sort((a, b) => (a.at === b.at ? (listed(a) === listed(b) ? 0 : listed(a) - listed(b)) : a.at - b.at))
    .map((s) => ({ key: s.key, kind: s.kind, leagueId: s.leagueId, game: s.game, finale: s.finale, episode: s.episode }));
}

/** Starts a run at `first` (a step's key or a game's id), or at the first due move. False when nothing due opens as a sheet. */
export function startRun(show: ShowData, first?: string | null): boolean {
  const steps = runSteps(show);
  if (!steps.length) return false;
  const k = first ? steps.findIndex((s) => s.key === first || s.leagueId === first) : 0;
  if (first && k < 0) return false;
  // The tapped one first, then the rest in their order.
  const ordered = k > 0 ? [steps[k], ...steps.filter((_, i) => i !== k)] : steps;
  setRun({ steps: ordered, at: 0, saved: false, phase: "open", skipped: 0, ep: show.upNext?.number ?? null });
  return true;
}

/**
 * A move made on its game's own page (a face tapped, a lineup filled, answers saved): what's due in the other games follows as a run's
 * sheets, this one its first step, done (BACKLOG 868: it was the one way in that left you to find the next). A beat first, so what you
 * chose is seen. False with nothing else due, or a run already on.
 */
export function runOn(show: ShowData, leagueId: string): boolean {
  if (run) return false;
  const rest = runSteps(show).filter((s) => s.leagueId !== leagueId);
  if (!rest.length) return false;
  const here: RunStep = { key: `made:${leagueId}`, kind: "pick", leagueId, game: "" };
  const on: Run = { steps: [here, ...rest], at: 1, saved: false, phase: "gap", skipped: 0, ep: show.upNext?.number ?? null };
  setRun(on);
  setTimeout(() => run === on && setRun({ ...on, phase: "open" }), reduced() ? 500 : 900);
  return true;
}

/** The move just made on the page was taken back (its toast's Undo): what it brought goes too. */
export function runBack(leagueId: string) {
  if (run?.steps[0].key !== `made:${leagueId}`) return;
  const step = run.phase === "open" ? run.steps[run.at] : null;
  setRun(null);
  if (!step) return;
  if (sheetOf(step) === "moves") closers.moves();
  else if (step.kind === "questions") closers.questions();
  else if (step.kind === "calls") closers.calls();
}

/** Whether a move is still being made in `g`, as its own page sees it: due, or a pool's second pick not in yet. A bank's bets are placed one
 *  at a time, so their flow says when they're done (bet-flow.tsx `onDone`), not this. */
export const stillMaking = (show: ShowData, g: GameView): boolean => !g.sheet?.bank && (runSteps(show).some((s) => s.leagueId === g.leagueId) || (!!g.pick?.open && !!g.pick.second && !g.pick.second.id));

/** An editor's save went through: true when a run is on (it says "Saved" itself, so the editor's own toast stays quiet). */
export function runSaved(short = false): boolean {
  if (!run || run.phase !== "open") return false;
  // `short`: saved with a place still empty. It's in, and still to do, so the run doesn't end on "All set".
  run = { ...run, saved: true, skipped: run.skipped + (short ? 1 : 0) };
  return true;
}

/** Whether this run's "Have you started watching?" was answered Not yet, by the sheet before; `yes`: it just was. */
export function runNotYet(yes?: boolean): boolean {
  if (yes === true && run) run = { ...run, notYet: true };
  return !!run?.notYet;
}

/** A way out (the sheet's X, a swipe, Back): the run ends where it is. */
export function runStop() {
  if (run) setRun(null);
}

const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const sheetOf = (s: RunStep) => (s.kind === "lineup" || s.kind === "pick" ? "moves" : s.kind);

/** The step's sheet closed: saved, the next one (after the gap); else the run ends. `which`: the sheet that closed. */
export function runClosed(which: "moves" | "questions" | "calls" | "pickup" | "twist") {
  if (!run || run.phase !== "open") return;
  const step = run.steps[run.at];
  if (!step || sheetOf(step) !== which) return;
  if (!run.saved) return setRun(null);
  advance();
}
// A moves sheet closing is a step closing (moves.ts calls this; it can't import the store: tests load it with jiti).
onMovesClosed(runClosed);

function advance() {
  if (!run) return;
  const nextAt = run.at + 1;
  if (nextAt >= run.steps.length) return setRun({ ...run, phase: "end" });
  toast(`Saved · next: ${run.steps[nextAt].game}`);
  setRun({ ...run, at: nextAt, saved: false, phase: "gap" });
  setTimeout(() => run?.phase === "gap" && setRun({ ...run, phase: "open" }), reduced() ? 120 : 360);
}

/** Skip: this one stays to do, the next one rises. */
function skip() {
  if (!run || run.phase !== "open") return;
  const step = run.steps[run.at];
  run = { ...run, skipped: run.skipped + 1, saved: false };
  const nextAt = run.at + 1;
  const last = nextAt >= run.steps.length;
  setRun(last ? { ...run, phase: "end" } : { ...run, at: nextAt, phase: "gap" });
  // The skipped sheet goes down unsaved (moves.ts closeMoves is the close without the sheet's save-on-close).
  if (sheetOf(step) === "moves") closers.moves();
  else if (step.kind === "questions") closers.questions();
  else if (step.kind === "calls") closers.calls();
  if (!last) setTimeout(() => run?.phase === "gap" && setRun({ ...run, phase: "open" }), reduced() ? 120 : 360);
}

/** The run's line in a sheet, under its title: where you are and what's next. Nothing outside a run. */
export function RunBar({ sheet }: { sheet: "moves" | "questions" | "calls" | "pickup" | "twist" }) {
  const r = useRun();
  if (!r || r.phase === "end") return null;
  const step = r.steps[r.at];
  // One move is no run: "1 of 1 · Last one" over it said nothing.
  if (!step || sheetOf(step) !== sheet || r.steps.length < 2) return null;
  const next = r.steps[r.at + 1] ?? null;
  return (
    <div data-run-bar={`${r.at + 1}/${r.steps.length}`} className="flex min-h-9 items-center gap-2.5 px-4 pb-2">
      <span className="flex flex-none gap-1" aria-hidden>
        {r.steps.map((s, i) => (
          <i key={s.key} className={`h-[3px] w-[22px] rounded-[2px] ${i <= r.at ? "bg-foreground" : "bg-secondary"}`} />
        ))}
      </span>
      <span className="type-num flex-none text-detail">
        {r.at + 1} of {r.steps.length}
      </span>
      <span className="min-w-0 flex-1 truncate text-detail text-muted-foreground">{next ? `Next: ${next.game}` : "Last one"}</span>
      {next && (
        <button type="button" data-run-skip onClick={skip} className="-mr-2 flex h-11 flex-none items-center px-2 text-detail font-bold">
          Skip
        </button>
      )}
    </div>
  );
}

