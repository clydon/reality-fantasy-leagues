"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { readTyped, type Read, type ReadBody } from "@/lib/game/score-read";
import { votesSeen, type Stage } from "@/lib/game/score-stages";
import { runtimeText } from "@/lib/game/watch-along";
import type { LiveSeen, ScoreIt } from "../data";
import { useSheetHistory } from "../ui/sheet-history";
import { CastFace, firstOf, GroupChip } from "./live-view";
import { StageChips } from "./score-stages";

// Score it, typed (way in B: docs/design-round/watch-show-intent.md section 5, watch-show-shape.md; the round of 2026-12-11): the
// yellow Score it opens this panel over the bar, the box focused and the keyboard up. Before anything's typed, tonight's stages as chips
// (today's taps, one tap away); once it reads something (score-read.ts, on the phone, free), a read-back card a moment said: who (faces
// with their tribe's edge, or the tribe), what (the show's words), and one button. Sure: the yellow Score it, the screen's one yellow
// while the panel covers the pill. Unsure: two or three equal choices. Not tracked: Note it, plain (a couch note, never points). Every
// save is timed at the moment you opened it; the landed toast (or the note's) has Undo.

export function ScoreTyped({
  sc,
  stages,
  results,
  next,
  waiting,
  at,
  text,
  onText,
  onPick,
  onOther,
  onWaiting,
  onClose,
  onScore,
  onNote,
  onChat,
}: {
  sc: ScoreIt;
  stages: Stage[];
  results: LiveSeen[];
  next: Stage | null;
  waiting: number;
  /** The moment a save is timed at: when you opened it. */
  at: number;
  text: string;
  onText: (t: string) => void;
  onPick: (s: Stage) => void;
  onOther: () => void;
  onWaiting: () => void;
  onClose: () => void;
  onScore: (bodies: ReadBody[]) => Promise<boolean>;
  onNote: (words: string) => Promise<boolean>;
  onChat: (words: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const [saving, setSaving] = useState<string | null>(null);
  useSheetHistory(true, onClose);
  useEffect(() => {
    // A tap outside it (the chat, the night above) closes it, the words kept; Escape too.
    const out = (e: PointerEvent) => {
      const t = e.target as Node;
      if (box.current?.contains(t) || (t instanceof Element && t.closest("[data-score-it], [role=dialog], [data-toast]"))) return;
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
  const voteStage = stages.find((s) => s.outcome?.wayOut?.length) ?? null;
  const vote = voteStage ? votesSeen(voteStage, results).length + 1 : 1;
  const reads = useMemo(
    () => (text.trim() ? readTyped(text, { shapes: sc.shapes, labels: sc.labels, cast: sc.cast, groups: sc.groups, stages, next: next?.id ?? null, vote }) : []),
    [text, sc, stages, next, vote]
  );
  // One save at a time, a double tap doing one thing (human guards).
  const run = async (key: string, go: () => Promise<boolean>, words: string) => {
    if (busy.current) return;
    busy.current = true;
    setSaving(key);
    try {
      if (await go()) {
        // Only what that card read goes; another moment typed in the same line stays to be saved.
        const left = text.replace(words, "").replace(/^[\s,;.!?]+|[\s,;.!?]+$/g, "").replace(/([,;.!?])\s*[,;.!?]+/g, "$1");
        onText(left);
        if (!left || !readTyped(left, { shapes: sc.shapes, labels: sc.labels, cast: sc.cast, groups: sc.groups, stages, next: next?.id ?? null, vote }).length) {
          onText("");
          onClose();
        }
      }
    } finally {
      busy.current = false;
      setSaving(null);
    }
  };
  const sure = reads.length === 1 && reads[0].kind === "sure" ? reads[0] : null;
  return (
    <div
      ref={box}
      data-score-typed
      data-toast-floor
      role="dialog"
      aria-label="Score it"
      className="chat-in absolute inset-x-0 bottom-0 z-30 rounded-t-[14px] bg-card px-3 pt-3 shadow-sheet [--rise:10px]"
      style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 10px)" }}
    >
      {!text.trim() ? (
        <div data-score-chips className="-mx-0.5 mb-2.5">
          <StageChips stages={stages} results={results} next={next} waiting={waiting} onPick={onPick} onOther={onOther} onWaiting={onWaiting} />
        </div>
      ) : reads.length ? (
        <ul data-reads={reads.length} className="mb-2.5 flex flex-col gap-1.5" aria-live="polite">
          {reads.map((r, i) => (
            <ReadCard key={`${i}:${r.kind}:${r.words}`} r={r} sc={sc} at={at} saving={saving} index={i} lead={reads.findIndex((x) => x.kind === "sure") === i} onScore={(k, b) => run(k, () => onScore(b), r.words)} onNote={(k, w) => run(k, () => onNote(w), r.words)} />
          ))}
        </ul>
      ) : (
        <div data-read="none" className="mb-2.5 flex min-h-[52px] items-center gap-3 px-1">
          <span className="min-w-0 flex-1 text-[14px] text-muted-foreground">Nothing to score in that</span>
          <button
            type="button"
            data-read-chat
            onClick={() => {
              onChat(text.trim());
              onText("");
              onClose();
            }}
            className="nd-press relative h-8 flex-none rounded-[2px] px-2.5 text-[12.5px] font-bold uppercase italic tracking-[0.03em] outline-1 -outline-offset-1 outline-edge after:absolute after:-inset-1.5"
          >
            Say it in the chat
          </button>
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          // Enter saves only a sure read; anything else waits for a tap.
          if (sure) void run("0:sure", () => onScore(sure.choice.bodies), sure.words);
        }}
        className="flex items-center gap-2"
      >
        <span className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-[4px] bg-background pl-3.5 pr-2 outline-1 -outline-offset-1 outline-edge focus-within:outline-foreground">
          <input
            ref={field}
            data-score-typed-box
            autoFocus
            value={text}
            maxLength={160}
            onChange={(e) => onText(e.target.value)}
            placeholder="What happened?"
            aria-label="What happened? Type it and it's read as you go"
            enterKeyHint="done"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground"
          />
          <span data-score-at className="type-num flex-none text-[15px] text-muted-foreground" aria-label={`Saves at ${runtimeText(at)}`}>
            {runtimeText(at)}
          </span>
        </span>
        <button type="button" aria-label="Close" onClick={onClose} className="grid size-11 flex-none place-items-center rounded-[3px] bg-secondary">
          <X className="size-5" aria-hidden />
        </button>
      </form>
    </div>
  );
}

/** A read-back: who, what, and the one thing to do with it (section 5; PFD's three chunks). */
function ReadCard({ r, sc, at, saving, index, lead, onScore, onNote }: { r: Read; sc: ScoreIt; at: number; saving: string | null; index: number; lead: boolean; onScore: (key: string, b: ReadBody[]) => void; onNote: (key: string, words: string) => void }) {
  const people = r.kind === "who" ? [] : r.people;
  const group = r.kind === "who" ? null : r.group;
  const names = group ?? people.map((p) => firstOf(sc, p)).join(" · ");
  const what = r.kind === "sure" || r.kind === "who" ? r.choice.label : r.kind === "pick" ? "Which was it?" : capital(r.words);
  const line = r.kind === "note" ? "No game scores this" : r.kind === "who" ? "Who? Add a name" : names;
  const key = (k: string) => `${index}:${k}`;
  const btn = "nd-press relative h-11 flex-none rounded-[3px] px-3.5 text-[15px] font-extrabold after:absolute after:-inset-1 disabled:opacity-50";
  return (
    <li data-read={r.kind} className="chat-in rounded-[4px] bg-secondary [--rise:8px]">
      <div className="flex min-h-[64px] items-center gap-2.5 py-2 pl-2 pr-2">
        {group ? (
          <GroupChip name={group} sc={sc} />
        ) : people.length ? (
          <span className="flex flex-none" aria-hidden>
            {people.slice(0, 3).map((p, i) => (
              <span key={p} className={i ? "-ml-2.5 rounded-[4px] ring-2 ring-secondary" : ""}>
                <CastFace name={p} sc={sc} size={40} />
              </span>
            ))}
          </span>
        ) : null}
        <span className="min-w-0 flex-1">
          <b data-read-what className="type-caption block truncate text-[19px] leading-[1.05]">
            {what}
          </b>
          <small className="mt-0.5 block truncate text-[13px] text-muted-foreground">
            {line}
            {line ? " · " : ""}
            <span className="type-num">{runtimeText(at)}</span>
          </small>
        </span>
        {r.kind === "sure" ? (
          <button type="button" data-read-score disabled={saving != null} onClick={() => onScore(key("sure"), r.choice.bodies)} className={`${btn} ${lead ? "bg-chyron text-chyron-foreground" : "text-foreground outline-1 -outline-offset-1 outline-edge"}`}>
            {saving === key("sure") ? "Saving…" : "Score it"}
          </button>
        ) : r.kind === "note" ? (
          <button type="button" data-read-note disabled={saving != null} onClick={() => onNote(key("note"), capital(r.words))} className={`${btn} text-foreground outline-1 -outline-offset-1 outline-edge`}>
            {saving === key("note") ? "Saving…" : "Note it"}
          </button>
        ) : null}
      </div>
      {r.kind === "pick" && (
        <div className={`grid gap-1.5 px-2 pb-2 ${r.choices.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
          {r.choices.map((c, i) => (
            <button
              key={c.entry + c.label}
              type="button"
              data-read-choice={c.entry}
              disabled={saving != null}
              onClick={() => onScore(key(`c${i}`), c.bodies)}
              className="nd-press min-h-12 rounded-[3px] bg-card px-2.5 py-1.5 text-left text-[14.5px] font-bold leading-tight outline-1 -outline-offset-1 outline-edge disabled:opacity-50"
            >
              {saving === key(`c${i}`) ? "Saving…" : c.label}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}

const capital = (s: string) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : t;
};
