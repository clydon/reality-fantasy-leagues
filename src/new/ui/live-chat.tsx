"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronUp, X } from "lucide-react";
import type { ThreadInUse, useRedditPick } from "../data";
import { inkOf } from "../games";
import { pieces, type NameCover } from "./name-cover";
import { Avatar, usePersonColour } from "./bars";

// The live views' split and chat, one set of parts for a show's watch along (src/new/show/watch-along.tsx) and a sport's live view
// (src/new/sports/live-view.tsx) (docs/PLAN-watch-along-split.md W1: "where the show and sports views need the same part, make it one
// shared part both use"). The split: the night on top ([data-live-top]), a seam you drag, the chat under it, held to your moment.
// The chat's own lines are ui/talk.tsx's (docs/PLAN-watch-along-talk.md); here, a result as a divider, a note, a call as a line that
// brings its card into view, and a comment's words with its covers.

// ---- the split ----

/** The open stop's share of the top, never below 20% either way (the user, 2026-11-29: "we should have the adjustable split"). */
export const clampSplit = (x: number) => Math.min(0.8, Math.max(0.2, x));

// ---- the overview's stops (docs/design-round/wa-overview-shape.md) ----

/** Where the split settles: compact (Yours' chips and the reference; the people row folds away), the reference (the whole overview,
 *  the default: the seam never cuts a row) or open (a share of the two, the top scrolling under its pinned overview). */
export type Stop = "compact" | "reference" | number;

function readStop(key: string): Stop {
  try {
    const v = localStorage.getItem(key);
    if (v === "compact" || v === "reference") return v;
    const x = Number(v);
    return v && x > 0 && x < 1 ? clampSplit(x) : "reference";
  } catch {
    return "reference";
  }
}

/**
 * The split as stops, kept per person on this phone and per kind (a show's watch along, a sport's live view): missing, the
 * reference (the old 60/40 share isn't read: it would open everyone open). `widen` opens it for one look (a door: the bar's Tonight,
 * a game's card, the cast card, a call), never kept; `unwiden` puts the kept stop back; `nonce` changes with every keep, so the top's
 * size is applied again after a drag set it by hand.
 */
export function useStops(kind: "show" | "sport", userId: string | null) {
  const key = `gys-live-split:${userId ?? "you"}:${kind}`;
  const [st, setSt] = useState(() => ({ key, stop: readStop(key), nonce: 0 }));
  if (st.key !== key) setSt({ key, stop: readStop(key), nonce: st.nonce + 1 });
  const [look, setLook] = useState<number | null>(null);
  const keep = (s: Stop) => {
    const v: Stop = typeof s === "number" ? Math.round(clampSplit(s) * 100) / 100 : s;
    setSt((x) => ({ ...x, stop: v, nonce: x.nonce + 1 }));
    setLook(null);
    try {
      if (v === "reference") localStorage.removeItem(key);
      else localStorage.setItem(key, String(v));
    } catch {
      // A private window: the split lasts the visit.
    }
  };
  const widen = useCallback((min: number) => setLook((x) => Math.max(x ?? 0, min)), []);
  const unwiden = useCallback(() => setLook(null), []);
  return { stop: (look ?? st.stop) as Stop, kept: st.stop, looking: look != null, keep, widen, unwiden, nonce: st.nonce };
}

/** The top and the chat sized for a stop: a fixed stop's measured height (the chat takes the rest), or open's share of the two. */
function sizeTop(t: HTMLElement | null, c: HTMLElement | null, stop: Stop, px: number) {
  if (!t || !c) return;
  if (typeof stop === "number") {
    t.style.flex = `${stop} 1 0`;
    t.style.height = "";
    t.style.overflowY = "auto";
    c.style.flex = `${1 - stop} 1 0`;
    return;
  }
  t.style.flex = "0 0 auto";
  t.style.height = px ? `${px}px` : "";
  t.style.overflowY = "hidden";
  c.style.flex = "1 1 0";
  t.scrollTop = 0;
}

/**
 * The overview's measured heights and the top's size from its stop: the top is the overview's own height at the reference (and
 * without its people row at compact), so no row is ever cut on any phone; open, a share. Applied by hand, as the seam's drag sets it.
 * `over`: the pinned overview; `row`: its people row's block (gone at compact); `pad`: the top's own padding above the overview.
 */
export function useStopLayout({ top, pane, over, row, stop, nonce, pad, on }: { top: React.RefObject<HTMLElement | null>; pane: React.RefObject<HTMLElement | null>; over: React.RefObject<HTMLElement | null>; row: React.RefObject<HTMLElement | null>; stop: Stop; nonce: number; pad: number; on: boolean }) {
  const [h, setH] = useState({ over: 0, row: 0, kept: 0 });
  useLayoutEffect(() => {
    const o = over.current;
    if (!on || !o) return;
    const measure = () => {
      const r = row.current?.offsetHeight ?? 0;
      setH((x) => (x.over === o.offsetHeight && x.row === r ? x : { over: o.offsetHeight, row: r, kept: r || x.kept }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(o);
    return () => ro.disconnect();
  }, [on, over, row]);
  const refH = h.over ? h.over + pad + (h.row ? 0 : h.kept) : 0;
  const compactH = h.over ? h.over + pad - h.row : 0;
  useLayoutEffect(() => {
    if (on) sizeTop(top.current, pane.current, stop, stop === "compact" ? compactH : refH);
  }, [on, stop, refH, compactH, nonce, top, pane]);
  /** Where a drag let go settles: within 24 px of compact or the reference, that stop; past the reference, open where it is. */
  const settle = (share: number, px: number): Stop => {
    if (!refH || px <= compactH + 24) return "compact";
    if (px <= refH + 24) return px - compactH < (refH - compactH) / 2 ? "compact" : "reference";
    return share;
  };
  return { refH, compactH, settle };
}

/**
 * Dragging the seam between the night and the chat: the two panes follow the finger directly (no render a frame), and the share is
 * kept when it lifts. The top is the seam's sibling ([data-live-top]); reading the newest, the chat stays at the newest.
 */
function useSeamDrag(seam: React.RefObject<HTMLDivElement | null>, pane: React.RefObject<HTMLDivElement | null>, list: React.RefObject<HTMLOListElement | null>, onDone: (v: number, px: number) => void) {
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const el = seam.current;
    if (!el) return;
    let v: number | null = null;
    let pinned = false;
    // Where on the seam you took hold, from its line (the top's foot): the seam stays under the finger as grabbed.
    let grab = 0;
    const top = () => el.parentElement?.querySelector<HTMLElement>("[data-live-top]") ?? null;
    const show = (x: number) => {
      const t = top();
      if (t) t.style.flex = `${x} 1 0`;
      if (pane.current) pane.current.style.flex = `${1 - x} 1 0`;
      if (pinned && list.current) list.current.scrollTop = list.current.scrollHeight;
    };
    const down = (e: PointerEvent) => {
      // A button over the seam is a button, not a handle.
      if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
      el.setPointerCapture(e.pointerId);
      const l = list.current;
      pinned = !!l && l.scrollHeight - l.scrollTop - l.clientHeight < 40;
      grab = e.clientY - (top()?.getBoundingClientRect().bottom ?? e.clientY);
      v = -1;
    };
    // The share of the space the two grow into (their padding aside), so the seam sits under the finger.
    const pad = (x: HTMLElement) => {
      const cs = getComputedStyle(x);
      return parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    };
    const move = (e: PointerEvent) => {
      if (v == null) return;
      const tEl = top();
      const cEl = pane.current;
      if (!tEl || !cEl) return;
      const t = tEl.getBoundingClientRect();
      const free = t.height + cEl.getBoundingClientRect().height - pad(tEl) - pad(cEl);
      if (free <= 0) return;
      v = clampSplit((e.clientY - grab - t.top - pad(tEl)) / free);
      show(v);
    };
    const up = () => {
      if (v != null && v >= 0) done.current(v, top()?.getBoundingClientRect().height ?? 0);
      v = null;
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [seam, pane, list]);
}

/**
 * The seam between the night and the talk: a handle to drag, up for more chat, down for more of the night. A 25px band over a 1px
 * line (it takes no height of its own); arrow keys move it, a double tap puts it back.
 */
export function Seam({ split, onKeep, chat, stops }: { split: number; onKeep: (v: number, px: number) => void; chat: { pane: React.RefObject<HTMLDivElement | null>; list: React.RefObject<HTMLOListElement | null> }; stops?: { reset: () => void; step: (dir: -1 | 1) => void; home: () => void; end: () => void; text: string } }) {
  const seam = useRef<HTMLDivElement>(null);
  useSeamDrag(seam, chat.pane, chat.list, onKeep);
  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label="Drag to resize the top and the chat"
      aria-valuemin={20}
      aria-valuemax={80}
      aria-valuenow={Math.round(split * 100)}
      aria-valuetext={stops?.text}
      tabIndex={0}
      ref={seam}
      data-live-split={stops ? stops.text : Math.round(split * 100)}
      onDoubleClick={(e) => !(e.target as HTMLElement).closest("button") && (stops ? stops.reset() : onKeep(0.6, 0))}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (stops) {
          const act = e.key === "ArrowUp" ? () => stops.step(-1) : e.key === "ArrowDown" ? () => stops.step(1) : e.key === "Home" ? stops.home : e.key === "End" ? stops.end : null;
          if (act) {
            e.preventDefault();
            act();
          }
          return;
        }
        const step = e.key === "ArrowUp" ? -0.05 : e.key === "ArrowDown" ? 0.05 : null;
        if (step != null) {
          e.preventDefault();
          onKeep(split + step, 0);
        } else if (e.key === "Home" || e.key === "End") {
          e.preventDefault();
          onKeep(e.key === "Home" ? 0.2 : 0.8, 0);
        }
      }}
      className="group relative z-[5] flex flex-none cursor-row-resize touch-none select-none justify-center focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground -my-3 h-[25px] items-center"
    >
      <span aria-hidden className="absolute inset-x-0 top-1/2 h-px bg-border" />
      <span aria-hidden className="relative h-[5px] w-10 rounded-full bg-edge transition-colors group-active:bg-muted-foreground" />
    </div>
  );
}

// ---- the chat's lines ----

/** A line arriving after the chat opened rises in; what was there when it opened doesn't. */
const rise = (fresh: boolean) => (fresh ? "motion-safe:animate-[chat-in_.22s_cubic-bezier(.2,.8,.3,1)_both]" : "");
const GRID = "grid grid-cols-[50px_1fr] gap-2";

function Stamp({ when }: { when: string }) {
  return <span className="type-num pt-[3px] text-[12px] text-muted-foreground">{when}</span>;
}

/** A Reddit comment's words, its GIFs drawn (Reddit writes them "![gif](giphy|ID)"; the user, 2026-11-29: the code showed as text)
 *  and its other embeds (emotes, pictures by Reddit's own ids) left out. `text` masks swearing as you've chosen. */
/**
 * Covered until you tap (docs/design-round/reddit-chat-shape.md): a Reddit spoiler tag (>!like this!<), or a name with Settings' Hide
 * names on. The spoiler shield's held hatch at the words' own width (never a blur or a shimmer: a shimmer reads as loading), the words
 * unreadable under it; a tap shows that one alone, a faint fill left to say it was covered.
 */
function Cover({ text, kind }: { text: string; kind: "spoiler" | "name" }) {
  const [shown, setShown] = useState(false);
  if (shown) return <span data-cover-shown={kind} className="rounded-[2px] bg-secondary px-0.5">{text}</span>;
  return (
    <button
      type="button"
      data-cover={kind}
      onClick={(e) => {
        e.stopPropagation();
        setShown(true);
      }}
      aria-label={kind === "spoiler" ? "Spoiler, tap to show" : "Name hidden, tap to show"}
      className="held-hatch relative inline rounded-[2px] px-0.5 align-baseline outline-1 -outline-offset-1 outline-edge text-transparent select-none [box-decoration-break:clone] after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-['']"
    >
      <span aria-hidden>{text}</span>
    </button>
  );
}

export function RedditBody({ body, text, cover = null }: { body: string; text: (t: string) => string; cover?: NameCover | null }) {
  const parts = body.split(/(!\[[^\]]*\]\([^)]*\))/g);
  return (
    <>
      {parts.map((part, i) => {
        const embed = /^!\[[^\]]*\]\(([^)]*)\)$/.exec(part);
        if (!embed)
          return part ? (
            <span key={i}>
              {pieces(text(part), cover).map((p, j) => (p.kind === "plain" ? p.text : <Cover key={j} text={p.text} kind={p.kind} />))}
            </span>
          ) : null;
        const giphy = /^giphy\|([A-Za-z0-9]+)/.exec(embed[1]);
        return giphy ? (
          // eslint-disable-next-line @next/next/no-img-element -- Giphy's own GIF, as the comment had it
          <img key={i} src={`https://i.giphy.com/media/${giphy[1]}/giphy.gif`} alt="GIF" loading="lazy" className="mt-1 block max-h-32 max-w-[70%] rounded-[6px]" />
        ) : null;
      })}
    </>
  );
}

/** The couch's own, on the panel: a face and a name in the person's own colour (the Chat page's way), so it never reads as Reddit's
 *  and never borrows the move's yellow (Prime Time). */
export function CouchPlate({ userId, name, when, fresh, children }: { userId: string; name: string; when: string; fresh: boolean; children: React.ReactNode }) {
  const colour = usePersonColour(userId);
  return (
    <li data-chat-couch className={`${GRID} ${rise(fresh)}`}>
      <Stamp when={when} />
      <span className="min-w-0 rounded-[4px] bg-card px-2.5 py-1.5">
        <span className="flex items-center gap-1.5 text-[12.5px] font-bold" style={{ color: inkOf(colour) }}>
          <Avatar id={userId} name={name} size={20} />
          {name}
        </span>
        <span className="mt-0.5 block text-[14.5px] leading-[1.35] [overflow-wrap:anywhere]">{children}</span>
      </span>
    </li>
  );
}

/** Yours, on the right, stamped where you were; `onTakeBack` puts a small X on it (the room sheet's job, placed: W1). */
export function MyBubble({ when, fresh, onTakeBack, children }: { when: string; fresh: boolean; onTakeBack?: () => void; children: React.ReactNode }) {
  return (
    <li data-chat-couch data-chat-mine className={`flex flex-col items-end gap-0.5 ${rise(fresh)}`}>
      <span className="flex max-w-[78%] items-start gap-1">
        {onTakeBack && (
          <button type="button" data-take-back onClick={onTakeBack} aria-label="Take it back" className="relative -my-1.5 -ml-2 grid size-9 flex-none place-items-center rounded-full text-muted-foreground before:absolute before:-inset-1 before:content-[''] active:bg-card">
            <X className="size-3.5" aria-hidden />
          </button>
        )}
        <span className="chosen min-w-0 rounded-[4px] px-2.5 py-1.5 text-[14.5px] leading-[1.35] [overflow-wrap:anywhere]">{children}</span>
      </span>
      <small className="text-[11.5px] text-muted-foreground">You · {when}</small>
    </li>
  );
}

/** A couch note (Score it, typed: a moment no game tracks) at its moment: "12:05 · NOTE Jelly cried · Riley". Never a result: no
 *  points, so a quiet tag, not a divider across the chat as a result is. */
export function ChatNote({ when, name, mine, children, ...rest }: { when: string; name: string; mine: boolean; children: React.ReactNode } & Record<`data-${string}`, string | undefined>) {
  return (
    <li {...rest} className={`${GRID} items-center`}>
      <Stamp when={when} />
      <span className="flex min-w-0 items-baseline gap-2 text-body-small leading-snug">
        <span className="flex-none rounded-[2px] bg-quiet-tag px-1.5 py-px text-[10.5px] font-bold uppercase tracking-[0.08em] text-quiet-tag-foreground">Note</span>
        <span className="min-w-0 [overflow-wrap:anywhere]">
          <b className="font-semibold">{children}</b>
          <span className="text-muted-foreground"> · {mine ? "you" : name}</span>
        </span>
      </span>
    </li>
  );
}

/** A moment of the night (a result) as a divider across the chat: "15:30 · Eric found a clue". */
export function ChatDivider({ when, children, ...rest }: { when: string; children: React.ReactNode } & Record<`data-${string}`, string | undefined>) {
  return (
    <li {...rest} className="flex items-center gap-2 py-0.5 text-[12px] font-bold text-muted-foreground">
      <i aria-hidden className="h-px flex-1 bg-border" />
      <span className="max-w-[80%] truncate">
        <span className="type-num font-semibold">{when}</span> · {children}
      </span>
      <i aria-hidden className="h-px flex-1 bg-border" />
    </li>
  );
}

/** How a call's line ends: what's yours to do ("Answer", outlined in the chyron's line), yours ("Savu" on white), how it went (a
 *  tick when you called it), or a plain word. */
export type CallLineStatus = { text: string; mark: "ask" | "mine" | "won" | null };

/** A call in the chat: who made it and the question, and on the right what's yours to do or how it went. A tap brings its card into
 *  view (348 e: one card to answer). */
export function ChatCallLine({ by, ask, status, onClick, attrs }: { by: { userId: string | null; name: string; mine: boolean }; ask: string; status: CallLineStatus; onClick: () => void; attrs?: Record<string, string | undefined> }) {
  return (
    <button type="button" {...attrs} onClick={onClick} className="nd-press flex w-full min-w-0 items-center gap-2 rounded-[8px] bg-secondary/60 px-2.5 py-2 text-left">
      <Avatar id={by.userId ?? by.name} name={by.name} size={20} />
      <span className="min-w-0 flex-1">
        <b className="line-clamp-2 block text-[14.5px] font-semibold leading-snug">{ask}</b>
        <span className="block truncate text-[12.5px] font-semibold text-muted-foreground">{by.mine ? "Your call" : `${by.name}'s call`}</span>
      </span>
      <span
        className={`flex flex-none items-center gap-1 text-detail font-bold ${status.mark === "ask" ? "rounded-[2px] px-1.5 py-0.5 text-foreground outline-1 -outline-offset-1 outline-edge" : status.mark === "won" ? "text-good" : status.mark === "mine" ? "rounded-[4px] bg-foreground px-1.5 py-0.5 text-background" : "text-muted-foreground"}`}
      >
        {status.mark === "won" && <Check className="size-3.5 stroke-[3]" aria-label="You called it" />}
        {status.text}
        {status.mark === "ask" && <ChevronUp className="size-3.5" aria-hidden />}
      </span>
    </button>
  );
}

// ---- the filter ----

/** A switch row of the chat's filter. */
export function FilterSwitch({ data, label, line, on, busy, onToggle }: { data: string; label: string; line: string; on: boolean; busy?: boolean; onToggle: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} data-chat-switch={data} disabled={busy} onClick={onToggle} className="flex min-h-[52px] w-full items-center justify-between gap-3 border-b border-border text-left last:border-b-0">
      <span className="min-w-0">
        <b className="block text-row font-semibold">{label}</b>
        <small className="block text-detail text-muted-foreground">{line}</small>
      </span>
      <span aria-hidden className={`relative h-[26px] w-11 flex-none rounded-full transition-colors ${on ? "bg-good" : "bg-edge"}`}>
        <i className={`absolute top-[3px] size-5 rounded-full transition-transform motion-reduce:transition-none ${on ? "translate-x-[21px] bg-white" : "translate-x-[3px] bg-muted-foreground"}`} />
      </span>
    </button>
  );
}

/**
 * The Reddit threads in use, under the panel's Reddit switch, and a field to paste one the finder missed (the user, 2026-12-09:
 * "Says there isn't a reddit thread. Definitely is. We should have a way to manually enter in one. Or two if opposing teams for
 * sports"). A pasted thread stands for its subreddit, for everyone watching; Put back hands that subreddit to the finder again, with
 * Undo for a mis-tap. Pasting a link checks it at once (no Add to find); Add is there for a typed one.
 */
export function RedditThreads({ threads, pick, game }: { threads: ThreadInUse[]; pick: ReturnType<typeof useRedditPick>; game?: boolean }) {
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [undo, setUndo] = useState<ThreadInUse | null>(null);
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 6000);
    return () => clearTimeout(t);
  }, [undo]);
  const add = async (raw: string) => {
    const l = raw.trim();
    if (!l || busy) return;
    setBusy(true);
    setError(null);
    try {
      await pick.paste(l);
      setLink("");
      setUndo(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const putBack = async (t: ThreadInUse) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await pick.putBack(t.sub);
      setUndo(t);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div data-reddit-threads className="border-b border-border pb-3 last:border-b-0">
      {threads.map((t) => (
        <div key={t.id} data-reddit-thread={t.sub} className="flex min-h-[52px] items-center justify-between gap-3">
          <span className="min-w-0">
            <b className="block text-body-small font-semibold">
              r/{t.sub}
              {t.pasted && <span className="font-normal text-muted-foreground"> · pasted</span>}
            </b>
            <small className="block truncate text-detail text-muted-foreground" title={t.title}>
              {t.title}
            </small>
          </span>
          {t.pasted && (
            <button type="button" data-reddit-put-back disabled={busy} onClick={() => putBack(t)} className="nd-press relative h-8 flex-none rounded-full bg-secondary px-3 text-[12.5px] font-bold before:absolute before:-inset-1.5 before:content-[''] disabled:opacity-50">
              Put back
            </button>
          )}
        </div>
      ))}
      {undo && (
        <div role="status" className="flex min-h-11 items-center justify-between gap-3 text-detail text-muted-foreground">
          <span className="min-w-0 truncate">r/{undo.sub}&apos;s pasted thread put back</span>
          <button type="button" data-reddit-undo disabled={busy} onClick={() => add(undo.url)} className="nd-press relative h-8 flex-none rounded-full px-2 text-detail font-bold text-foreground before:absolute before:-inset-1.5 before:content-['']">
            Undo
          </button>
        </div>
      )}
      <form
        className="mt-1 flex gap-2"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void add(link);
        }}
      >
        <input
          data-reddit-link
          type="url"
          inputMode="url"
          value={link}
          disabled={busy}
          onChange={(e) => setLink(e.target.value)}
          onPaste={(e) => {
            const got = e.clipboardData.getData("text");
            if (/reddit\.com|redd\.it/i.test(got)) {
              e.preventDefault();
              setLink(got.trim());
              void add(got);
            }
          }}
          placeholder={game ? "Paste a team's game thread link" : threads.length ? "Paste a different thread's link" : "Paste the episode thread's link"}
          aria-label={game ? "A team's Reddit game thread link" : "The episode's Reddit thread link"}
          autoComplete="off"
          enterKeyHint="go"
          className="h-11 min-w-0 flex-1 rounded-[10px] border border-input bg-background px-3 text-body outline-none placeholder:text-muted-foreground focus:border-foreground disabled:opacity-60"
        />
        <button type="submit" disabled={busy || !link.trim()} className="nd-press h-11 flex-none rounded-[10px] bg-secondary px-4 text-body-small font-bold disabled:opacity-50">
          {busy ? "Checking…" : "Add"}
        </button>
      </form>
      {error && (
        <p role="alert" data-reddit-error className="pt-2 text-[12.5px] text-live">
          {error}
        </p>
      )}
    </div>
  );
}
