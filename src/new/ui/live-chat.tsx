"use client";

import { useState } from "react";
import { Check, ChevronUp, X } from "lucide-react";
import { colourAsText } from "@/lib/people";
import { pieces, type NameCover } from "./name-cover";
import { Avatar, usePersonColour } from "./bars";

// What a show's watch along (src/new/show/watch-along.tsx) and a game's (src/new/sports/live-view.tsx) both have in their talk beside its own lines, which are
// ui/talk.tsx's: a note, a call as a line that brings its card into view, and a comment's words with its covers.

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
        <span className="flex items-center gap-1.5 text-[12.5px] font-bold" style={{ color: colourAsText(colour) }}>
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

/** How a call's line ends: what's yours to do ("Answer", outlined in the chyron's line), yours ("Savu" on white), how it went (a
 *  tick when you called it), or a plain word. */
export type CallLineStatus = { text: string; mark: "ask" | "mine" | "won" | null };

/** A call in the chat: who made it and the question, and on the right what's yours to do or how it went. A tap brings its card into
 *  view (348 e: one card to answer). */
export function ChatCallLine({ by, ask, status, onClick, attrs }: { by: { userId: string | null; name: string; mine: boolean }; ask: string; status: CallLineStatus; onClick: () => void; attrs?: Record<string, string | undefined> }) {
  return (
    <button type="button" {...attrs} onClick={onClick} className="nd-press flex w-full min-w-0 items-center gap-2 rounded-[4px] bg-secondary/60 px-2.5 py-2 text-left">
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
