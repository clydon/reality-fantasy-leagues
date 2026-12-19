"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronRight } from "lucide-react";
import type { Entry } from "@/lib/game/formats/rulebook-entry.js";
import { voteOfSlot } from "@/lib/game/live-results";
import { landmarks, otherMoments, stageMark, stagesOf, votesSeen, type Stage } from "@/lib/game/score-stages";
import { runtimeText } from "@/lib/game/watch-along";
import type { LiveSeen, ScoreAdd, ScoreIt, StageRead } from "../data";
import { HoldToSee } from "../ui/hold";
import { Sheet } from "../ui/sheet";
import { useSheetHistory } from "../ui/sheet-history";
import { CastFace, firstOf, groupOf, whoCan } from "./live-view";

// Score it by stage (docs/PLAN-watch-along-split.md W4; the mock's Score it by stage, ph3 to ph12). The bar's pill opens the
// episode's stages above it (StagesRow); a stage opens its sheet (StageSheet), which asks one thing by what's known at your moment
// (the server's stage read, src/lib/server/score-stage.ts): nothing yet (pick who, Score it), a result someone scored or research
// has (a covered name tag, hold to see, then That's it or Not quite), or yours (Not quite changes it). Other moments are listed
// whole, never covered. Every save says its time, the moment you started scoring, and Change moves it on a slider in place.
// Spoilers: a stage shows a time only once you've seen it; a covered tag names nothing and never says how many.

export interface StageActions {
  /** What's known of a stage's outcome at a moment (null: it couldn't be read; the sheet says so). */
  read: (entry: string, at: number) => Promise<StageRead | null>;
  /** Score something at a moment (the save time); the result's id, or null when it didn't save (the toast says why). */
  add: (body: Omit<ScoreAdd, "at"> & { at: number }) => Promise<string | null>;
  /** That's it, on the couch's: your mark on it at the save time. */
  confirm: (id: string, at: number) => Promise<boolean>;
  /** Open a covered one (held to see). */
  reveal: (id: string) => Promise<boolean>;
  /** The full Score it, on a stage's own moments (a stage this doesn't ask by itself), or Something else. */
  full: (segment: string | null) => void;
  /** A quiet word after a save (told the results differ). */
  say: (words: string) => void;
}

export type StageOpen = { k: "stage"; stage: Stage } | { k: "other" };

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

// ---- the stages, above the bar ----

/**
 * The pill's stages (the mock's ph3): each stage's tile with ✓ and the time once you've seen something in it (never for a result
 * still covered), "next" outlined on the first you've seen nothing in, Other moments last; and the calls waiting to be scored.
 * Closes on a tap outside, Escape or Back.
 */
export function StagesRow({ stages, results, next, waiting, onPick, onOther, onWaiting, onClose }: {
  stages: Stage[];
  results: LiveSeen[];
  next: Stage | null;
  waiting: number;
  onPick: (s: Stage) => void;
  onOther: () => void;
  onWaiting: () => void;
  onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  useSheetHistory(true, onClose);
  useEffect(() => {
    const out = (e: PointerEvent) => {
      const t = e.target as Node;
      if (box.current?.contains(t) || (t instanceof Element && t.closest("[data-score-it]"))) return;
      onClose();
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("keydown", esc);
    };
  }, [onClose]);
  return (
    <div ref={box} data-stages role="dialog" aria-label="Score it: which part?" className="chat-in absolute inset-x-2.5 bottom-full z-30 mb-2 rounded-[12px] bg-secondary px-1.5 pb-1.5 pt-2.5 shadow-sheet [--rise:8px]">
      <p className="px-2 text-[12.5px] font-bold text-muted-foreground">Score it: which part?</p>
      <StageChips stages={stages} results={results} next={next} waiting={waiting} onPick={onPick} onOther={onOther} onWaiting={onWaiting} />
    </div>
  );
}

/** The stages as chips (the next one outlined, a seen one ticked with its time), then Other moments; a call waiting under them. The
 *  stages row's, and Score it, typed's before anything's typed. */
export function StageChips({ stages, results, next, waiting, onPick, onOther, onWaiting }: { stages: Stage[]; results: LiveSeen[]; next: Stage | null; waiting: number; onPick: (s: Stage) => void; onOther: () => void; onWaiting: () => void }) {
  const tile = "nd-press flex min-h-[48px] flex-col justify-center rounded-[3px] bg-card px-2 text-left";
  return (
    <>
      <div className="mt-2 grid grid-cols-4 gap-1.5 px-0.5">
        {stages.map((s) => {
          const mark = stageMark(s, results);
          const isNext = !mark && next?.id === s.id;
          return (
            <button
              key={s.id}
              type="button"
              data-stage={s.id}
              data-seen={mark ? "1" : undefined}
              data-next={isNext ? "1" : undefined}
              onClick={() => onPick(s)}
              className={`${tile} ${isNext ? "outline-[1.5px] -outline-offset-[1.5px] outline-chyron-line" : ""}`}
            >
              <b className="text-[13.5px] font-extrabold leading-[1.15]">{s.name}</b>
              <small className={`text-[11px] font-bold leading-[1.2] ${mark ? "text-good" : isNext ? "text-chyron-line" : "text-muted-foreground"}`}>
                {mark ? (
                  <span className="inline-flex items-center gap-0.5 tabular-nums">
                    <Check className="size-3" strokeWidth={3} aria-label="Seen" />
                    {runtimeText(mark.at)}
                  </span>
                ) : isNext ? (
                  "next"
                ) : (
                  " "
                )}
              </small>
            </button>
          );
        })}
        <button type="button" data-stage="other" onClick={onOther} className={tile}>
          <b className="text-[13.5px] font-extrabold leading-[1.15]">Other</b>
          <small className="text-[11px] font-bold leading-[1.2] text-muted-foreground">moments</small>
        </button>
      </div>
      {waiting > 0 && (
        <button type="button" data-stages-calls onClick={onWaiting} className="mt-1.5 flex h-11 w-full items-center justify-between rounded-[6px] px-2.5 text-[14px] font-bold">
          <span>
            {waiting} {waiting === 1 ? "call" : "calls"} to score
          </span>
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </button>
      )}
    </>
  );
}

// ---- the save's time ----

/**
 * "Saves at 41:12 when you started", with Change: a slider in place through the episode up to the moment you started scoring,
 * −10 s and +10 s either side, and under the track only the stages you've seen (never one you haven't).
 */
function SaveTime({ at, max, marks, onSet }: { at: number; max: number; marks: { name: string; at: number }[]; onSet: (ms: number) => void }) {
  const [open, setOpen] = useState(false);
  const step = (by: number) => onSet(Math.max(0, Math.min(max, at + by)));
  // A label too close to the next one keeps only its tick.
  const shown = marks.map((m, i) => ({ ...m, label: !marks.slice(i + 1).some((x) => Math.abs(x.at - m.at) / Math.max(1, max) < 0.16) }));
  return (
    <div data-save-time>
      <div className="flex min-h-10 items-center gap-2 text-[13.5px] text-muted-foreground">
        <span>Saves at</span>
        <b data-save-at className="type-num text-[20px] text-foreground">{runtimeText(at)}</b>
        <span>{at === max ? "when you started" : "as you set it"}</span>
        <button type="button" data-save-change aria-expanded={open} onClick={() => setOpen((o) => !o)} className="nd-press relative ml-auto h-8 flex-none rounded-full bg-secondary px-3 text-[13.5px] font-bold text-foreground before:absolute before:-inset-1.5 before:content-['']">
          {open ? "Done" : "Change"}
        </button>
      </div>
      {open && (
        <div data-scrub className="chat-in mt-1.5 grid grid-cols-[58px_1fr_58px] items-start gap-2 [--rise:6px]">
          <button type="button" data-step="-10" onClick={() => step(-10_000)} disabled={at <= 0} className="nd-press h-10 rounded-[6px] bg-secondary text-[13px] font-extrabold disabled:opacity-40">
            −10 s
          </button>
          <div className="relative pb-5">
            <input
              type="range"
              min={0}
              max={max}
              step={1000}
              value={at}
              onChange={(e) => onSet(Number(e.target.value))}
              aria-label="When it happened"
              aria-valuetext={runtimeText(at)}
              className="save-scrub block h-10 w-full"
              style={{ "--p": `${(at / Math.max(1, max)) * 100}%` } as React.CSSProperties}
            />
            {shown.map((m) => {
              // A mark near either end keeps its label inside the track.
              const pct = (m.at / Math.max(1, max)) * 100;
              const edge = pct > 85 ? "-translate-x-full text-right" : pct < 15 ? "text-left" : "-translate-x-1/2 text-center";
              return (
                <span key={m.name} aria-hidden className={`absolute top-[30px] whitespace-nowrap text-[11px] font-bold text-muted-foreground ${edge}`} style={{ left: `${pct}%` }}>
                  <i className={`mb-0.5 block h-1.5 w-px bg-muted-foreground ${pct > 85 ? "ml-auto" : pct < 15 ? "" : "mx-auto"}`} />
                  {m.label ? m.name : null}
                </span>
              );
            })}
          </div>
          <button type="button" data-step="10" onClick={() => step(10_000)} disabled={at >= max} className="nd-press h-10 rounded-[6px] bg-secondary text-[13px] font-extrabold disabled:opacity-40">
            +10 s
          </button>
        </div>
      )}
    </div>
  );
}

// ---- name tags ----

/** A result as a caption plate: the face and the name in caps, what happened, and OUT on someone who went home. */
function NameTag({ sc, name, line, out }: { sc: ScoreIt; name: string; line: string; out: boolean }) {
  return (
    <div data-name-tag={name} className="flex h-[76px] items-stretch overflow-hidden rounded-[4px] bg-plate text-plate-foreground shadow-plate">
      <CastFace name={name} sc={sc} size={76} />
      <span className="flex min-w-0 flex-1 flex-col justify-center px-3">
        <b className="type-caption truncate text-[28px] leading-[.95]">{firstOf(sc, name)}</b>
        <small className="mt-1 truncate text-[12.5px] font-bold text-plate-muted">{line}</small>
      </span>
      {out && <span className="type-caption grid flex-none place-items-center bg-live px-2.5 text-[13px] text-live-foreground">Out</span>}
    </div>
  );
}

/** A group's win as a plate: its people's faces in its colour, the group's name, what it won. */
function GroupTag({ sc, group, line }: { sc: ScoreIt; group: string; line: string }) {
  const color = sc.groups.find((g) => g.name === group)?.color ?? "var(--secondary)";
  const faces = sc.cast.filter((c) => c.group === group).slice(0, 4);
  return (
    <div data-name-tag={group} className="flex h-[76px] items-stretch overflow-hidden rounded-[4px] bg-plate text-plate-foreground shadow-plate">
      <span className="relative grid w-[76px] flex-none grid-cols-2 grid-rows-2 bg-secondary">
        {faces.map((c) => <CastFace key={c.name} name={c.name} sc={sc} size={38} />)}
        <i className="absolute inset-x-0 bottom-0 h-[5px]" style={{ background: color }} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-center px-3">
        <b className="type-caption truncate text-[28px] leading-[.95]">{group}</b>
        <small className="mt-1 truncate text-[12.5px] font-bold text-plate-muted">{line}</small>
      </span>
    </div>
  );
}

/** The cover: the same shape as a tag, naming nothing (no face, no name, no count); a vote's carries its OUT, as every vote does. */
function CoveredTag({ out, lifting }: { out: boolean; lifting: boolean }) {
  return (
    <div data-name-tag-covered role="img" aria-label="A result, covered" className="flex h-[76px] items-stretch overflow-hidden rounded-[4px] bg-[#1a2030]">
      <span className="w-[76px] flex-none bg-[#2c3448] blur-[3px]" aria-hidden />
      <span className={`flex flex-1 flex-col justify-center gap-[7px] px-3 blur-[3px] ${lifting ? "animate-pulse" : ""}`} aria-hidden>
        <i className="block h-3.5 w-[120px] rounded-[3px] bg-[#5d5870]" />
        <i className="block h-[9px] w-[70px] rounded-[3px] bg-[#4b4659]" />
      </span>
      {out && <span className="type-caption grid flex-none place-items-center bg-live px-2.5 text-[13px] text-live-foreground" aria-hidden>Out</span>}
    </div>
  );
}

// ---- the stage's sheet ----

type Result = NonNullable<LiveSeen["result"]>;
const namesLine = (xs: string[]) => (xs.length <= 1 ? xs[0] ?? "" : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const NUMBER_WORDS = ["", "One", "Two", "Three", "Four"];

export function StageSheet({ sc, open, startedAt, results, act, onClose }: {
  sc: ScoreIt;
  open: StageOpen | null;
  /** Where your clock was when you opened Score it: what saves by default, and the slider's end. */
  startedAt: number;
  results: LiveSeen[];
  act: StageActions;
  onClose: () => void;
}) {
  // Each open is a fresh sheet (what's known is read again); the last one stays drawn while it slides away.
  const [last, setLast] = useState<{ open: StageOpen; n: number } | null>(null);
  if (open && open !== last?.open) setLast({ open, n: (last?.n ?? 0) + 1 });
  const shown = open ?? last?.open ?? null;
  if (!shown || !last) return null;
  const on = !!open;
  return shown.k === "other" ? (
    <OtherSheet key={last.n} on={on} sc={sc} startedAt={startedAt} results={results} act={act} onClose={onClose} />
  ) : (
    <OneStage key={last.n} on={on} sc={sc} stage={shown.stage} startedAt={startedAt} results={results} act={act} onClose={onClose} />
  );
}

/** The marks under the slider: the stages you've seen, by their time, up to where you started. */
function useMarks(sc: ScoreIt, results: LiveSeen[], upTo: number) {
  return useMemo(() => landmarks(stagesOf(sc), results, upTo), [sc, results, upTo]);
}

function OneStage({ on, sc, stage, startedAt, results, act, onClose }: { on: boolean; sc: ScoreIt; stage: Stage; startedAt: number; results: LiveSeen[]; act: StageActions; onClose: () => void }) {
  const e = stage.outcome!;
  const isVote = e.type === "votes";
  const [read, setRead] = useState<StageRead | null | "failed">(null);
  const [saveAt, setSaveAt] = useState(startedAt);
  const [changing, setChanging] = useState(false);
  const [lifting, setLifting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [picks, setPicks] = useState<string[]>([]);
  const marks = useMarks(sc, results, startedAt);
  const mineIn = results.filter((r) => r.mine && !r.covered && r.result && r.result.segment === stage.id && r.result.entry === e.key);
  const seenVotes = isVote ? votesSeen(stage, results) : [];

  // What's known here, read as the sheet opens (and again after a hold).
  const load = async () => {
    const got = await act.read(e.key, startedAt);
    setRead(got ?? "failed");
    return got;
  };
  useEffect(() => {
    // Read once a sheet: what's known is at the moment you started scoring.
    let live = true;
    void act.read(e.key, startedAt).then((got) => live && setRead(got ?? "failed"));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const item = read && read !== "failed" ? read.next : null;
  const vote = read && read !== "failed" ? read.vote : 1;
  // The votes before the one you're on, as you saw them ("✓ Kristin at 41:12"); never the one being shown.
  const before = seenVotes.filter((r) => (voteOfSlot(r.result!.slot) ?? 1) < vote);
  const seenLine = before.length ? ` · ${before.map((r) => `✓ ${r.result!.people.length ? namesLine(r.result!.people.map((n) => firstOf(sc, n))) : "nobody"} at ${runtimeText(r.at)}`).join(" · ")}` : "";
  const sub = `${stage.segName} · at your ${runtimeText(startedAt)}${read && read !== "failed" && !read.next && !read.done && !mineIn.length && !before.length ? " · nobody's scored it yet" : ""}${seenLine}`;
  const seenWhat = isVote ? "who went home" : e.type === "exactly" ? "who it was" : "who won it";
  const outLine = `${e.wayOut?.length ? (sc.labels[e.wayOut[0]] ?? "Voted out") : "Out"} · ${stage.segName}`;
  // What a tag says under the name: who went home and how, or what they won (a pick of N: the moment's own words).
  const wonLine = e.type === "exactly" ? cap(sc.labels[e.moments[0]] ?? e.label) : `Won ${stage.name}`;

  // Who can be picked: who the rulebook offers tonight, less whoever you've seen go home at another vote, with the result's own
  // people always among them (it's ticked).
  const offered = useMemo(() => {
    const gone = new Set(before.flatMap((r) => r.result!.people));
    const base = whoCan(sc, e.who, results).names.filter((n) => !gone.has(n));
    const extra = (item?.result?.people ?? []).filter((n) => !base.includes(n));
    return [...extra, ...base];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sc, e, results, item, vote]);

  const toggle = (name: string) => {
    if (isVote) setPicks((p) => (p.includes(name) ? p.filter((x) => x !== name) : [...p, name].slice(-4)));
    else if (e.type === "exactly") setPicks((p) => (p.includes(name) ? p.filter((x) => x !== name) : [...p, name].slice(-(e.count ?? 2))));
    else setPicks((p) => (p[0] === name ? [] : [name]));
  };
  const enough = isVote ? picks.length > 0 : e.type === "exactly" ? picks.length === (e.count ?? 2) : picks.length === 1;

  /** What a save sends, from picks (or nobody), for this vote; `replaces` one of yours (your own changed). */
  const bodyOf = (people: string[], nobody = false): Omit<ScoreAdd, "at"> => {
    if (isVote) return nobody ? { entry: e.key, out: true, nobody: true, vote } : { entry: e.key, out: true, people, vote };
    if (e.type === "group") {
      const g = people.length === 1 && sc.groups.some((x) => x.name === people[0]) ? people[0] : null;
      return g ? { entry: e.key, moment: e.moments[0], group: g } : { entry: e.key, moment: e.moments[0], people };
    }
    return { entry: e.key, moment: e.moments[0], people };
  };
  const guard = async (run: () => Promise<boolean>) => {
    if (busy) return;
    setBusy(true);
    try {
      if (await run()) onClose();
    } finally {
      setBusy(false);
    }
  };
  const save = (people: string[], nobody = false) =>
    guard(async () => {
      const mine = mineIn.find((r) => (isVote ? voteOfSlot(r.result!.slot) === vote : true));
      const id = await act.add({ ...bodyOf(people, nobody), ...(changing && read !== "failed" && read?.done && mine ? { replaces: mine.id } : {}), at: saveAt });
      if (!id) return false;
      // Told if they differ: research's result you'd held to see, or someone's on the couch (Tonight shows both).
      const theirs = item?.result;
      if (changing && theirs) {
        const same = nobody ? !theirs.people.length && !theirs.group : !!(theirs.group ? people[0] === theirs.group : [...theirs.people].sort().join() === [...people].sort().join());
        if (!same) act.say(item!.research ? `Saved as you saw it · the results say ${theirs.people.length ? namesLine(theirs.people.map((n) => firstOf(sc, n))) : "nobody"}` : "Saved · Tonight shows both answers");
      }
      return true;
    });
  const thatsIt = () =>
    guard(async () => {
      if (!item?.result) return false;
      if (!item.research) return act.confirm(item.id, saveAt);
      const r = item.result;
      const g = e.type === "group" ? groupOf(sc, r) : null;
      return !!(await act.add({ ...(isVote ? bodyOf(r.people, !r.people.length) : g ? { entry: e.key, moment: e.moments[0], group: g } : bodyOf(r.people)), at: saveAt }));
    });
  const held = async () => {
    if (!item) return false;
    setLifting(true);
    try {
      if (!(await act.reveal(item.id))) return false;
      return !!(await load());
    } finally {
      setLifting(false);
    }
  };
  const startChange = () => {
    const r = item?.result ?? (read !== "failed" && read?.done ? mineIn[0]?.result : null);
    setPicks(r ? (r.group ? [r.group] : r.people) : []);
    setChanging(true);
  };

  // ---- the views ----
  let body: React.ReactNode;
  let foot: React.ReactNode = null;
  const saveTime = <SaveTime at={saveAt} max={startedAt} marks={marks} onSet={setSaveAt} />;
  const hint = (t: string) => <p className="mt-2 text-[12.5px] text-muted-foreground">{t}</p>;
  const two = (go: React.ReactNode, no: React.ReactNode) => <div className="grid grid-cols-2 gap-2">{go}{no}</div>;
  const goBtn = (label: string, onClick: () => void, disabled = false, data = "go") => (
    <button type="button" data-stage-action={data} onClick={onClick} disabled={busy || disabled} className="nd-press h-12 w-full rounded-[6px] bg-chyron text-[15px] font-extrabold text-chyron-foreground disabled:bg-secondary disabled:text-muted-foreground">
      {label}
    </button>
  );
  const noBtn = (label: string, onClick: () => void, data = "no") => (
    <button type="button" data-stage-action={data} onClick={onClick} disabled={busy} className="nd-press h-12 rounded-[6px] bg-secondary text-[15px] font-extrabold disabled:opacity-50">
      {label}
    </button>
  );
  const tagsOf = (r: Result) => {
    const g = e.type === "group" ? groupOf(sc, r) : null;
    if (r.kind === "elimination" && !r.people.length)
      return (
        <div data-name-tag="nobody" className="flex min-h-[76px] flex-col justify-center rounded-[4px] bg-secondary px-3.5 py-2.5">
          <b className="type-caption text-[28px] leading-[.95]">Nobody</b>
          <small className="mt-1 text-[12.5px] font-bold text-muted-foreground">No one went home at {stage.segName}</small>
        </div>
      );
    if (g) return <GroupTag sc={sc} group={g} line={wonLine} />;
    return (
      <div className="flex flex-col gap-2">
        {r.people.map((n) => <NameTag key={n} sc={sc} name={n} line={r.kind === "elimination" ? outLine : wonLine} out={r.kind === "elimination"} />)}
        {r.kind === "elimination" && r.people.length > 1 && (
          <p data-two-out className="text-[13.5px] font-extrabold">
            {NUMBER_WORDS[r.people.length] ?? r.people.length} went home tonight.
          </p>
        )}
      </div>
    );
  };

  if (read === null) {
    body = (
      <div className="flex flex-col gap-3" aria-busy="true">
        {saveTime}
        <div className="h-[76px] animate-pulse rounded-[4px] bg-secondary" />
      </div>
    );
  } else if (read === "failed") {
    body = (
      <div className="flex flex-col gap-3">
        <p className="text-[14px]">Couldn&apos;t read what&apos;s scored here. Nothing&apos;s shown.</p>
        <button type="button" onClick={() => { setRead(null); void load(); }} className="h-11 rounded-[6px] bg-secondary text-[14.5px] font-bold">Try again</button>
      </div>
    );
  } else if (changing || (!item && !read.done)) {
    // Not quite, or nothing known yet: pick what you saw.
    const first = !changing;
    const q = isVote
      ? vote > 1 && first ? "Another vote: who went home this time? Tap everyone who did." : "Who went home? Tap everyone who did."
      : e.type === "group" ? `Which ${sc.words.group ?? "group"} won?` : e.type === "exactly" ? `Pick ${e.count ?? 2}.` : "Who won it?";
    const groupTiles = e.type === "group" && sc.groups.length > 0;
    body = (
      <div className="flex flex-col gap-2.5">
        {saveTime}
        <p className="text-[13.5px] text-muted-foreground">{q}</p>
        {groupTiles ? (
          <div className="grid grid-cols-3 gap-2" data-stage-groups>
            {sc.groups.map((g) => {
              const on = picks[0] === g.name;
              return (
                <button key={g.name} type="button" data-group={g.name} aria-pressed={on} onClick={() => toggle(g.name)} className={`nd-press relative flex min-h-[92px] flex-col justify-end overflow-hidden rounded-[6px] bg-secondary p-2.5 text-left ${on ? "outline-2 -outline-offset-2 outline-foreground" : ""}`}>
                  <i className="absolute inset-x-0 top-0 h-[6px]" style={{ background: g.color ?? "var(--muted-foreground)" }} />
                  <span className="flex -space-x-1.5">{sc.cast.filter((c) => c.group === g.name).slice(0, 4).map((c) => <CastFace key={c.name} name={c.name} sc={sc} size={22} />)}</span>
                  <b className="type-caption mt-1.5 flex items-center gap-1 text-[17px]">
                    {g.name}
                    {on && <Check className="size-4" strokeWidth={3} aria-hidden />}
                  </b>
                </button>
              );
            })}
          </div>
        ) : (
          <div className={`grid gap-2.5 ${offered.length <= 4 ? "grid-cols-2" : offered.length <= 9 ? "grid-cols-3" : "grid-cols-4"}`} data-stage-faces>
            {offered.map((n) => {
              const on = picks.includes(n);
              return (
                <button key={n} type="button" data-face={n} aria-pressed={on} onClick={() => toggle(n)} className="nd-press flex flex-col items-center gap-1">
                  <span className={`rounded-[4px] ${on ? "outline-2 outline-offset-1 outline-foreground" : ""}`}>
                    <CastFace name={n} sc={sc} size={offered.length <= 4 ? 96 : offered.length <= 9 ? 76 : 70} mark={on ? <b className="absolute right-0.5 top-0.5 grid size-5 place-items-center rounded-full bg-foreground text-background"><Check className="size-3.5" strokeWidth={3} aria-hidden /></b> : null} />
                  </span>
                  <span className="w-full truncate text-center text-[13.5px] font-semibold">{firstOf(sc, n)}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
    foot = (
      <div>
        {isVote ? two(noBtn("Nobody went home", () => void save([], true), "nobody"), goBtn(first ? "Score it" : "Save", () => void save(picks), !enough)) : goBtn(first ? "Score it" : "Save", () => void save(picks), !enough)}
        {hint(first ? "The couch sees it when they get there." : "Yours says what you saw; it's checked against the results, and you're told if they differ.")}
      </div>
    );
  } else if (read.done) {
    // Yours, scored already: what you said, and Not quite to change it.
    const r = mineIn[mineIn.length - 1];
    body = (
      <div className="flex flex-col gap-3">
        {r?.result ? tagsOf(r.result) : null}
        {r && <p className="text-[13px] text-muted-foreground">Yours, at {runtimeText(r.at)}.</p>}
      </div>
    );
    foot = two(noBtn("Not quite", startChange), noBtn("Done", onClose, "done"));
  } else if (item!.covered) {
    // Results in: covered, and who marked it (someone outside your couch is "someone": W6); hold to see.
    const who = item!.marked ? "Marked by someone." : item!.research ? "In the results." : `Marked by ${item!.names.length > 1 ? `${item!.names[0]} and ${item!.names.length - 1} more` : item!.names[0] || "someone"}.`;
    body = (
      <div className="flex flex-col gap-3">
        {saveTime}
        <CoveredTag out={isVote} lifting={lifting} />
        <div className="grid grid-cols-[1fr_auto] items-center gap-3">
          <p data-scored-by className="text-[13.5px] text-muted-foreground">
            <b className="text-foreground">{who}</b> Seen {seenWhat}? Hold to see, here at {runtimeText(saveAt)}.
          </p>
          <HoldToSee label={`Hold to see ${seenWhat}`} onDone={held} disabled={lifting} />
        </div>
        {hint("Haven't seen it yet? Close this: nothing's shown.")}
      </div>
    );
  } else {
    // Seen: its tags, the time it'll save right above That's it; Not quite changes it.
    const r = item!.result!;
    body = (
      <div className="flex flex-col gap-3">
        <div className="tag-pop">{tagsOf(r)}</div>
        {saveTime}
      </div>
    );
    foot = (
      <div>
        {two(goBtn("That's it", () => void thatsIt(), false, "thats-it"), noBtn("Not quite", startChange, "not-quite"))}
        {hint(
          r.kind === "elimination" && !r.people.length
            ? `${item!.research ? "The results say" : `${item!.names[0] || "The couch"} says`} no one went home. Not quite lets you say otherwise.`
            : `That's it saves ${runtimeText(saveAt)} for the couch and anyone behind you.`
        )}
      </div>
    );
  }

  return (
    <Sheet
      open={on}
      onOpenChange={(o) => !o && onClose()}
      title={<span data-stage-title={stage.id}>{stage.name}</span>}
      subtitle={sub}
      back={changing ? { label: "Back", onClick: () => setChanging(false) } : undefined}
      foot={foot ?? undefined}
    >
      <div data-stage-view={read === null ? "loading" : read === "failed" ? "failed" : changing ? "change" : !item && !read.done ? "first" : read.done ? "yours" : item!.covered ? "covered" : "shown"}>{body}</div>
    </Sheet>
  );
}

// ---- other moments ----

/** Other moments (the mock's ph11): every kind listed every time, never covered; a kind, then who, then Save at its time. */
function OtherSheet({ on, sc, startedAt, results, act, onClose }: { on: boolean; sc: ScoreIt; startedAt: number; results: LiveSeen[]; act: StageActions; onClose: () => void }) {
  const list = useMemo(() => otherMoments(sc, stagesOf(sc), new Set(sc.waysOut ?? [])), [sc]);
  const [kind, setKind] = useState<Entry | null>(null);
  const [saveAt, setSaveAt] = useState(startedAt);
  const [picks, setPicks] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const marks = useMarks(sc, results, startedAt);
  const save = async (people: string[]) => {
    if (busy || !kind) return;
    setBusy(true);
    try {
      if (await act.add({ entry: kind.key, moment: kind.moments[0], ...(people.length ? { people } : {}), at: saveAt })) onClose();
    } finally {
      setBusy(false);
    }
  };
  if (!kind)
    return (
      <Sheet open={on} onOpenChange={(o) => !o && onClose()} title="Other moments" subtitle={`At your ${runtimeText(startedAt)} · say what you saw`}>
        <ul data-other-moments className="-mx-4 border-t border-border">
          {list.map((x) => (
            <li key={x.key} className="border-b border-border">
              <button type="button" data-other={x.key} onClick={() => { setKind(x); setPicks([]); }} className="flex min-h-12 w-full items-center justify-between gap-3 px-4 text-left text-[15px]">
                <span className="min-w-0">{x.label}</span>
                <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
          <li>
            <button type="button" data-other="else" onClick={() => act.full(null)} className="flex min-h-12 w-full items-center justify-between gap-3 px-4 text-left text-[15px]">
              <span>Something else</span>
              <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
            </button>
          </li>
        </ul>
        <p className="mt-3 text-[12.5px] text-muted-foreground">Nothing here is covered. Say who; it&apos;s checked against the results quietly.</p>
      </Sheet>
    );
  const many = kind.type === "any" || kind.type === "count";
  const noWho = kind.type === "lands" || kind.type === "tally";
  const names = whoCan(sc, kind.who, results).names;
  return (
    <Sheet
      open={on}
      onOpenChange={(o) => !o && onClose()}
      title={cap(kind.label)}
      subtitle={`At your ${runtimeText(startedAt)} · ${noWho ? "it happened" : many ? "who? tap everyone" : "who?"}`}
      back={{ label: "Other moments", onClick: () => setKind(null) }}
      foot={
        <div className="flex gap-2">
          {kind.type === "tallyWho" && (
            <button type="button" onClick={() => void save([])} disabled={busy} className="h-12 flex-1 rounded-[6px] bg-secondary text-[14px] font-bold">
              No one in particular
            </button>
          )}
          <button type="button" data-other-save onClick={() => void save(picks)} disabled={busy || (!noWho && !picks.length)} className="nd-press h-12 flex-1 rounded-[6px] bg-chyron text-[15px] font-extrabold text-chyron-foreground disabled:bg-secondary disabled:text-muted-foreground">
            Save
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-2.5" data-other-kind={kind.key}>
        <SaveTime at={saveAt} max={startedAt} marks={marks} onSet={setSaveAt} />
        {!noWho && (
          <div className={`grid gap-2.5 ${names.length <= 4 ? "grid-cols-2" : names.length <= 9 ? "grid-cols-3" : "grid-cols-4"}`}>
            {names.map((n) => {
              const on = picks.includes(n);
              return (
                <button key={n} type="button" data-face={n} aria-pressed={on} onClick={() => setPicks((p) => (on ? p.filter((x) => x !== n) : many ? [...p, n] : [n]))} className="nd-press flex flex-col items-center gap-1">
                  <span className={`rounded-[4px] ${on ? "outline-2 outline-offset-1 outline-foreground" : ""}`}>
                    <CastFace name={n} sc={sc} size={names.length <= 4 ? 96 : names.length <= 9 ? 76 : 70} mark={on ? <b className="absolute right-0.5 top-0.5 grid size-5 place-items-center rounded-full bg-foreground text-background"><Check className="size-3.5" strokeWidth={3} aria-hidden /></b> : null} />
                  </span>
                  <span className="w-full truncate text-center text-[13.5px] font-semibold">{firstOf(sc, n)}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </Sheet>
  );
}
