"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, X } from "lucide-react";
import type { Entry } from "@/lib/game/formats/rulebook-entry.js";
import { bodiesFor, readTyped, type Read, type ReadBody, type ReadChoice } from "@/lib/game/score-read";
import { addOrFix, votesSeen, type Landing, type Stage } from "@/lib/game/score-stages";
import { runtimeText } from "@/lib/game/watch-along";
import type { LiveSeen, ScoreIt, StageRead } from "../data";
import { HoldToSee } from "../ui/hold";
import { FitName } from "../ui/fit-line";
import { useSheetHistory } from "../ui/sheet-history";
import { CastFace, firstOf, GroupChip, whoCan } from "./live-view";
import { Option, StageChips } from "./score-stages";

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
  onConfirm,
  onRead,
  onReveal,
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
  onPick: (s: Stage, add?: boolean) => void;
  onOther: () => void;
  onWaiting: () => void;
  onClose: () => void;
  onScore: (bodies: ReadBody[], landing?: Landing) => Promise<boolean>;
  onNote: (words: string) => Promise<boolean>;
  /** Same one: the same answer someone else gave (agree: it's yours too). */
  onConfirm: (id: string) => Promise<boolean>;
  /** What's known of a stage at the moment you opened it (the stage sheet's read): an answer there still covered for you. */
  onRead: (entry: string) => Promise<StageRead | null>;
  /** Open a covered answer (held to see). */
  onReveal: (id: string) => Promise<boolean>;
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
          <StageChips stages={stages} results={results} next={next} waiting={waiting} twice={sc.twice} onPick={onPick} onOther={onOther} onWaiting={onWaiting} />
        </div>
      ) : reads.length ? (
        <ul data-reads={reads.length} className="mb-2.5 flex flex-col gap-1.5" aria-live="polite">
          {reads.map((r, i) => (
            <ReadCard
              key={`${i}:${r.kind}:${r.words}`}
              r={r}
              sc={sc}
              at={at}
              saving={saving}
              index={i}
              lead={reads.findIndex((x) => x.kind === "sure") === i}
              vote={vote}
              stages={stages}
              results={results}
              onScore={(k, b, landing) => run(k, () => onScore(b, landing), r.words)}
              onNote={(k, w) => run(k, () => onNote(w), r.words)}
              onConfirm={(k, id) => run(k, () => onConfirm(id), r.words)}
              onRead={onRead}
              onReveal={onReveal}
            />
          ))}
        </ul>
      ) : (
        <div data-read="none" className="mb-2.5 flex min-h-[52px] items-center gap-3 px-1">
          <span className="min-w-0 flex-1 text-detail text-muted-foreground">Nothing to score in that</span>
          <button
            type="button"
            data-read-chat
            onClick={() => {
              onChat(text.trim());
              onText("");
              onClose();
            }}
            className="nd-press relative h-8 flex-none rounded-[2px] px-2.5 text-body-small font-bold outline-1 -outline-offset-1 outline-edge after:absolute after:-inset-1.5"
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
            className="h-full min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted-foreground"
          />
          <span data-score-at className="type-num flex-none text-num-row text-muted-foreground" aria-label={`Saves at ${runtimeText(at)}`}>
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

/**
 * A read-back: who, what, and the one thing to do with it (section 5; PFD's three chunks). A Who? first asks which moment ("idol":
 * got one, played one...), then who, with the cast's faces (BACKLOG 569); a pick's choice saves at once. Once a stage has an answer
 * you've seen tonight, the card says what a save would do before the tap: Another (the 2nd tonight) or Replace (a fix), equal unless
 * the finale's shape says Another; the same answer someone else gave is That's it.
 */
function ReadCard({ r, sc, at, saving, index, lead, vote, stages, results, onScore, onNote, onConfirm, onRead, onReveal }: {
  r: Read;
  sc: ScoreIt;
  at: number;
  saving: string | null;
  index: number;
  lead: boolean;
  vote: number;
  stages: Stage[];
  results: LiveSeen[];
  onScore: (key: string, b: ReadBody[], landing?: Landing) => void;
  onNote: (key: string, words: string) => void;
  onConfirm: (key: string, id: string) => void;
  onRead: (entry: string) => Promise<StageRead | null>;
  onReveal: (id: string) => Promise<boolean>;
}) {
  const [chosen, setChosen] = useState<number | null>(r.kind === "who" && r.choices.length === 1 ? 0 : null);
  const [who, setWho] = useState<string | null>(null);
  const choice: ReadChoice | null = r.kind === "sure" ? r.choice : (r.kind === "who" || r.kind === "pick") && chosen != null ? (r.choices[chosen] ?? null) : null;
  const people = r.kind === "who" ? (who ? [who] : []) : r.kind === "note" || r.kind === "pick" || r.kind === "sure" ? r.people : [];
  const group = r.kind === "who" ? null : r.group;
  const ready = !!choice && (r.kind !== "who" || !!who);
  const bodies = !ready || !choice ? [] : r.kind === "who" ? bodiesFor(choice.entry, choice.how, [who!], null, vote) : choice.bodies;
  // Add or fix: the stage this moment answers, once you've seen an answer to it tonight.
  const stage = choice ? (stages.find((s) => s.outcome?.key === choice.entry) ?? null) : null;
  const af = stage && ready ? addOrFix(stage, results, sc.twice ?? []) : null;
  const latest = af?.latest.result ?? null;
  const [hidden, setHidden] = useState<{ entry: string; id: string; by: string } | null>(null);
  const [lifting, setLifting] = useState(false);
  const asks = !!stage && ready && !af ? stage.outcome!.key : null;
  useEffect(() => {
    if (!asks) return;
    let live = true;
    void onRead(asks).then((got) => {
      const n = got?.next;
      if (live) setHidden(n?.covered ? { entry: asks, id: n.id, by: n.research ? "The results" : `${n.names[0] || "Someone"}'s answer` } : null);
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asks]);
  const covered = hidden && hidden.entry === asks ? hidden : null;
  const same = !!latest && (latest.group ? latest.group === group : !group && [...latest.people].sort().join() === [...people].sort().join());
  const out = choice?.how.as === "vote";
  const at_ = (b: ReadBody, nth: number): ReadBody => (out ? { ...b, vote: nth } : { ...b, nth });
  const names = group ?? people.map((p) => firstOf(sc, p)).join(" · ");
  const was = latest ? (latest.group ?? (latest.people.length ? latest.people.map((p) => firstOf(sc, p)).join(" · ") : "Nobody")) : "";
  const whose = af ? (af.latest.mine ? "Yours" : af.whose ? `${af.whose}'s` : "In the results") : "";
  const research = !!af && !af.latest.mine && !af.whose;
  const shared = (r.kind === "pick" || r.kind === "who") && !choice ? sharedWords(r.choices.map((c) => c.label)) : null;
  const what = choice ? choice.label : r.kind === "pick" || r.kind === "who" ? (shared ? `${capital(shared.head)}: which?` : "Which was it?") : r.kind === "note" ? capital(r.words) : "";
  const line = r.kind === "note" ? "No game scores this" : r.kind === "who" && !who ? (choice ? "Who? Tap their face" : "") : names;
  const key = (k: string) => `${index}:${k}`;
  const btn = "nd-press relative h-11 flex-none rounded-[3px] px-3.5 text-row font-extrabold after:absolute after:-inset-1 disabled:opacity-50";
  const yellow = "bg-chyron text-chyron-foreground";
  // A Who?'s faces stay once one's picked (tap another to change), with Back to the moments when there were several.
  const faces = choice && r.kind === "who" ? (entryOf(sc, choice.entry) ? whoCan(sc, entryOf(sc, choice.entry)!.who, results).names : sc.cast.map((c) => c.name)) : [];
  return (
    <li data-read={r.kind} data-read-chosen={choice ? choice.entry : undefined} className="chat-in rounded-[4px] bg-secondary [--rise:8px]">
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
          <b data-read-what className="type-head block truncate">
            {what}
          </b>
          <small className="mt-0.5 block truncate text-detail text-muted-foreground">
            {line}
            {line ? " · " : ""}
            <span className="type-num">{runtimeText(at)}</span>
          </small>
        </span>
        {ready && !af && !covered ? (
          <button type="button" data-read-score disabled={saving != null} onClick={() => onScore(key("sure"), bodies)} className={`${btn} ${lead || r.kind !== "sure" ? yellow : "text-foreground outline-1 -outline-offset-1 outline-edge"}`}>
            {saving === key("sure") ? "Saving…" : "Score it"}
          </button>
        ) : r.kind === "note" ? (
          <button type="button" data-read-note disabled={saving != null} onClick={() => onNote(key("note"), capital(r.words))} className={`${btn} text-foreground outline-1 -outline-offset-1 outline-edge`}>
            {saving === key("note") ? "Saving…" : "Note it"}
          </button>
        ) : null}
      </div>
      {(r.kind === "pick" || r.kind === "who") && !choice && (
        <div className={`grid gap-1.5 px-2 pb-2 ${r.choices.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
          {r.choices.map((c, i) => {
            const st = stages.find((s) => s.outcome?.key === c.entry);
            // A pick saves at once, unless its stage has an answer tonight (then it asks Another or Replace first); a Who? asks who.
            const ask = r.kind === "who" || (!!st && !!addOrFix(st, results, sc.twice ?? []));
            return (
              <button
                key={c.entry + c.label}
                type="button"
                data-read-choice={c.entry}
                disabled={saving != null}
                onClick={() => (ask ? setChosen(i) : onScore(key(`c${i}`), c.bodies))}
                className="nd-press min-h-12 rounded-[3px] bg-card px-2.5 py-1.5 text-left text-[14.5px] font-bold leading-tight outline-1 -outline-offset-1 outline-edge disabled:opacity-50"
              >
                {saving === key(`c${i}`) ? "Saving…" : shared ? shared.tile(c.label) : c.label}
              </button>
            );
          })}
        </div>
      )}
      {faces.length > 0 && (
        <div data-read-faces className="-mt-1 flex snap-x gap-2 overflow-x-auto px-2 pb-2 [scrollbar-width:none]">
          {r.kind === "who" && r.choices.length > 1 && (
            <button type="button" data-read-back onClick={() => { setChosen(null); setWho(null); }} className="nd-press sticky left-0 z-10 flex w-[58px] flex-none flex-col items-center justify-center gap-1 rounded-[3px] bg-secondary text-[12.5px] font-bold text-muted-foreground shadow-[6px_0_8px_var(--secondary)]">
              <ChevronLeft className="size-5" aria-hidden />
              Back
            </button>
          )}
          {faces.map((n) => (
            <button key={n} type="button" data-face={n} aria-pressed={who === n} onClick={() => setWho(who === n ? null : n)} className="nd-press flex w-[58px] flex-none snap-start flex-col items-center gap-1">
              <span className={`rounded-[4px] ${who === n ? "outline-2 outline-offset-1 outline-foreground" : ""}`}>
                <CastFace name={n} sc={sc} size={52} />
              </span>
              <span className="w-full text-center text-[12.5px] font-semibold">
                <FitName px={12.5}>{firstOf(sc, n)}</FitName>
              </span>
            </button>
          ))}
        </div>
      )}
      {covered && (
        <div data-read-covered className="held-hatch mx-2 mb-2 flex min-h-[56px] items-center gap-3 rounded-[3px] pl-3 pr-1.5">
          <b className="min-w-0 flex-1 truncate text-row font-extrabold">{covered.by}</b>
          <HoldToSee
            label={`Hold to see who won ${stage?.name ?? "it"}`}
            disabled={lifting}
            onDone={async () => {
              setLifting(true);
              try {
                return await onReveal(covered.id);
              } finally {
                setLifting(false);
              }
            }}
          />
        </div>
      )}
      {af && latest && (
        <div data-add-fix={af.lead ?? "equal"} className="grid grid-cols-2 gap-[3px] px-2 pb-2">
          {same && !af.latest.mine && !research ? (
            <Option side="left" on="card" big={saving === key("same") ? "Saving…" : "Same one"} small={`${whose} · ${runtimeText(af.latest.at)}`} disabled={saving != null} onClick={() => af.latest.id && onConfirm(key("same"), af.latest.id)} attr={{ "data-read-same": "" }} />
          ) : !same && !research ? (
            <Option
              side="left"
              on="card"
              big={saving === key("fix") ? "Saving…" : `Replace ${was}`}
              small={`${whose} · ${runtimeText(af.latest.at)}`}
              disabled={saving != null}
              onClick={() => onScore(key("fix"), bodies.map((b) => ({ ...at_(b, af.nth), ...(af.latest.mine && af.latest.id ? { replaces: af.latest.id } : {}) })), { note: `Replaced ${was}`, ...(af.latest.mine && af.latest.id ? { restore: af.latest.id } : {}) })}
              attr={{ "data-read-fix": "" }}
            />
          ) : (
            <p data-read-yours className="flex min-h-[52px] items-center px-1 text-detail text-muted-foreground">
              {whose} · {runtimeText(af.latest.at)}
            </p>
          )}
          <Option
            side="right"
            on="card"
            big={saving === key("add") ? "Saving…" : af.another}
            small={af.tonight}
            lead={af.lead === "add"}
            disabled={saving != null}
            onClick={() => onScore(key("add"), bodies.map((b, i) => at_(b, af.next + i)), { note: `${af.tonight.replace(" tonight", "")} ${af.another.replace(/^Another /, "")} tonight` })}
            attr={{ "data-read-add": "" }}
          />
        </div>
      )}
    </li>
  );
}

/**
 * The words several moments' labels share ("Got an idol or advantage", "Played an idol or advantage": "idol or advantage"), so a
 * choice's head says them once and each tile keeps what differs ("Got one", "Played one"). From the labels alone, never a list kept
 * for one show; null when they share fewer than two words in a row.
 */
function sharedWords(labels: string[]): { head: string; tile: (label: string) => string } | null {
  if (labels.length < 2) return null;
  const words = labels.map((l) => l.split(/\s+/));
  let best: string[] = [];
  for (let i = 0; i < words[0].length; i++)
    for (let j = i + 2; j <= words[0].length; j++) {
      const run = words[0].slice(i, j);
      const said = run.join(" ").toLowerCase();
      if (run.length > best.length && labels.every((l) => ` ${l.toLowerCase()} `.includes(` ${said} `))) best = run;
    }
  const run = best[0] && /^(a|an|the)$/i.test(best[0]) ? best.slice(1) : best;
  if (run.length < 2) return null;
  const whole = new RegExp(`\\b(?:an?\\s+|the\\s+)?${best.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+")}\\b`, "i");
  return { head: run.join(" "), tile: (label) => capital(label.replace(whole, "one")) };
}

/** One of Score it's entries by its key: a stage's or any time's. */
function entryOf(sc: ScoreIt, key: string): Entry | null {
  return [...sc.shapes.segments.flatMap((s) => s.entries), ...sc.shapes.anyTime].find((e) => e.key === key) ?? null;
}

const capital = (s: string) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : t;
};
