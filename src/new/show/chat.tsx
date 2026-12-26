"use client";

import dynamic from "next/dynamic";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Theme } from "emoji-picker-react";
import { Plus, Send } from "lucide-react";
import { colourAsText } from "@/lib/people";
import { openCouchSheet } from "../couch/couch-sheets";
import type { ChatLine } from "../data";
import { Avatar, usePersonColour } from "../ui/bars";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";

// What every chat is made of: a line, the box it's typed in, and what a tap on a line offers. The couch's Chat (show/one-chat.tsx), a league's
// (screens/league-chat.tsx) and an episode's page (record/talk.tsx) put them together.

const EmojiPicker = dynamic(() => import("emoji-picker-react"), { ssr: false });
const QUICK = ["👍", "❤️", "😂", "😮", "😢", "🔥"];
export const timeOf = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
export const dayKey = (iso: string) => new Date(iso).toDateString();

export function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
}

/** A run's place in the stream (a league's room builds its own: screens/league-chat.tsx). */
export type LineItem = { m: ChatLine; starts: boolean; ends: boolean };

/** One message. `tag`: what the run is about, on its name line (a league room's game thread: "Eagles at Jets"). `when`: its time with its day, where
 *  the stream has no days of its own; then yours says what it's about and when as well, inside it. */
export function Line({ item, me, couchId = null, onOpen, onReact, tag, when, foot, lap }: { item: LineItem; me: string; couchId?: string | null; onOpen: () => void; onReact: (emoji: string) => void; tag?: ReactNode; when?: string; /** Said small under it (who it waits for). */ foot?: ReactNode; /** A victory lap's head (the league room, C3): the result and its tag over the GIF, the line under it. */ lap?: ReactNode }) {
  const { m, starts, ends } = item;
  const personColour = usePersonColour(m.userId ?? m.name);
  const mine = m.userId === me;
  const reactions = Object.entries(m.reactions);
  // The face sits beside the run's last bubble; reactions go under the bubble, clear of it.
  return (
    <div data-msg={m.id} className={`${starts ? "mt-2.5" : "mt-1"} ${ends ? "mb-0.5" : ""}`}>
      {/* Your own run's tag sits above it, at your side (your bubbles carry no name line). */}
      {mine && starts && tag && !when && <div className="mb-1 flex justify-end text-badge font-bold text-muted-foreground">{tag}</div>}
      <div className={`flex items-end gap-2 ${mine ? "justify-end" : ""}`}>
        {/* Someone's face opens them on the couch: where they're up to, their games (the drill pass, 2026-11-17). */}
        {!mine &&
          (ends ? (
            couchId && m.userId ? (
              <button type="button" data-door-person={m.userId} aria-label={`${m.name}: on the couch`} onClick={() => openCouchSheet({ kind: "person", couchId, userId: m.userId! })} className="nd-press flex-none rounded-full">
                <Avatar id={m.userId} name={m.name} size={28} />
              </button>
            ) : (
              <Avatar id={m.userId ?? m.name} name={m.name} size={28} />
            )
          ) : (
            <span className="w-7 flex-none" aria-hidden />
          ))}
        <button
          type="button"
          onClick={onOpen}
          aria-haspopup="dialog"
          className={`max-w-[78%] whitespace-pre-wrap break-words rounded-[4px] text-left text-row leading-[1.35] [overflow-wrap:anywhere] ${
            // A GIF of yours shows bare; someone else's keeps a slim card for their name over it.
            // Yours is the lift with the white rule along its top (DESIGN.md: yours is a mark, never a white block).
            lap ? "bg-card p-1.5" : m.gif ? (mine ? (when ? "chosen p-1.5" : "") : "bg-card p-1.5") : `px-[11px] py-2 ${mine ? "chosen" : "bg-card"}`
          }`}
        >
          {(!mine || when) && starts && (
            <small className={`mb-0.5 flex min-w-0 items-baseline gap-1.5 text-badge font-bold text-muted-foreground ${m.gif || lap ? "px-1 pt-0.5" : ""}`}>
              {/* In their own colour, as their face wears it (Prime Time: colour comes from the people). */}
              {!mine && <span style={{ color: colourAsText(personColour) }}>{m.name}</span>}
              {tag}
              <time dateTime={m.at} className="flex-none font-medium">
                {when ? `${tag ? "· " : ""}${when}` : timeOf(m.at)}
              </time>
            </small>
          )}
          {lap && <span className="block px-1 pb-1.5">{lap}</span>}
          {m.gif ? (
            // eslint-disable-next-line @next/next/no-img-element -- a GIF from KLIPY's own hosts (0156)
            <img data-chat-gif src={m.gif.url} alt={m.gif.title || "GIF"} className="block max-h-[200px] w-[200px] max-w-full rounded-[3px] object-cover" style={{ aspectRatio: `${m.gif.w} / ${m.gif.h}` }} />
          ) : lap ? null : (
            m.text
          )}
          {lap && m.text && m.text !== "GIF" && <span data-lap-line className={`block px-1 ${m.gif ? "pt-1.5" : ""}`}>{m.text}</span>}
          {m.edited && <span className="ml-1.5 text-[12px] opacity-60">edited</span>}
        </button>
      </div>
      {reactions.length > 0 && (
        <div className={`mt-1 flex flex-wrap gap-1 ${mine ? "justify-end" : "pl-9"}`}>
          {reactions.map(([emoji, r]) => {
            const yours = r.userIds.includes(me);
            return (
              <button
                key={emoji}
                type="button"
                aria-pressed={yours}
                aria-label={`${emoji} ${r.count}${yours ? ", including you" : ""}`}
                onClick={() => onReact(emoji)}
                className={`inline-flex h-8 items-center gap-1 rounded-[3px] border bg-card px-2 text-body-small ${yours ? "border-foreground" : "border-border"}`}
              >
                <span aria-hidden>{emoji}</span>
                <span className="type-num text-num-row" aria-hidden>
                  {r.count}
                </span>
              </button>
            );
          })}
        </div>
      )}
      {foot}
    </div>
  );
}

const drafts = new Map<string, string>();
/** Boxes on screen, by what they're about: one of them takes back words that weren't sent after its page had gone. */
const boxes = new Map<string, (text: string) => void>();

/** The field above the tab bar, lifted over the keyboard while you type. Enter sends; Shift+Enter is a new line. `above`: a line over
 *  the field (a league room's About chip: where the message goes). */
export function Composer({ placeholder, onSend, onGif, above, asks, onHeight, keep, under = 66 }: { /** Over the field too, and only while there's something in it: a question about what's being said. */ asks?: ReactNode; /** Or several, the longest first: the one that fits on the line. */ placeholder: string | string[]; /** What it stands on: the tab bar (66), or nothing. */ under?: number; onSend: (text: string) => Promise<void>; onGif?: () => void; above?: ReactNode; /** How tall it stands, for what's stood on it and the room under the page. */ onHeight?: (px: number) => void; /** What it's about: words not sent are here again on coming back to it. */ keep?: string }) {
  const [draft, setDraft] = useState(() => (keep && drafts.get(keep)) || "");
  useEffect(() => {
    if (keep) drafts.set(keep, draft);
  }, [keep, draft]);
  // Not sent: back in the box it was typed in, or there when that's next opened; before anything typed since.
  useEffect(() => {
    if (!keep) return;
    const back = (text: string) => setDraft((d) => (d.trim() ? `${text}\n${d}` : text));
    boxes.set(keep, back);
    return () => {
      if (boxes.get(keep) === back) boxes.delete(keep);
    };
  }, [keep]);
  const [busy, setBusy] = useState(false);
  const top = above ?? (draft.trim() ? asks : undefined);
  const over = !!top;
  const field = useRef<HTMLTextAreaElement>(null);
  const box = useRef<HTMLFormElement>(null);
  const [lift, setLift] = useState(0);
  const [height, setHeight] = useState(72);
  const says = typeof placeholder === "string" ? [placeholder] : placeholder;
  const [fits, setFits] = useState(says[says.length - 1]);
  const wants = says.join("|");
  useLayoutEffect(() => {
    const el = field.current;
    const c = document.createElement("canvas").getContext("2d");
    if (!el || !c) return;
    const fit = () => {
      const css = getComputedStyle(el);
      c.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
      const room = el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
      const list = wants.split("|");
      setFits(list.find((x) => c.measureText(x).width <= room) ?? list[list.length - 1]);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, [wants]);

  // The keyboard covers the bottom of the screen: sit just above it (the tab bar is behind it then).
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const fit = () => {
      const covered = window.innerHeight - (vv.height + vv.offsetTop);
      setLift(covered > 120 ? covered : 0);
    };
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => {
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
    };
  }, []);
  // The field grows with what's typed, up to about five lines; the page keeps room for it.
  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    // Empty, one line, its buttons' height: a long placeholder's wrap counts in scrollHeight (the user, 2026-11-29: the chat box
    // stood taller than GIF and Send).
    el.style.height = draft ? `${Math.min(el.scrollHeight, 132)}px` : "46px";
    if (box.current) setHeight(box.current.offsetHeight);
  }, [draft, over]);
  useLayoutEffect(() => onHeight?.(height), [height, onHeight]);

  const send = async () => {
    const text = draft.trim();
    if (!text || busy) return;
    setBusy(true);
    setDraft("");
    try {
      await onSend(text);
    } catch (e) {
      const back = keep ? boxes.get(keep) : (t: string) => setDraft((d) => (d.trim() ? `${t}\n${d}` : t));
      if (back) back(text);
      else drafts.set(keep!, [text, drafts.get(keep!)].filter(Boolean).join("\n"));
      toast.quiet(`Not sent: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {/* The show space keeps 72px under the content for this; anything taller needs the rest. */}
      {!onHeight && <div aria-hidden style={{ height: Math.max(0, height - 72) }} />}
      <form
        ref={box}
        data-composer
        data-toast-floor
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="nd-fixed-x fixed z-[25] border-t border-border bg-background/95 px-4 pb-4 pt-2.5 backdrop-blur-md"
        style={{ bottom: lift ? lift : under ? `calc(${under}px + env(safe-area-inset-bottom, 0px))` : 0, ...(under || lift ? {} : { paddingBottom: "calc(16px + env(safe-area-inset-bottom, 0px))" }) }}
      >
        {top}
        <div className="flex items-end gap-2">
        {onGif && (
          <button type="button" data-chat-gif-button aria-label="Send a GIF" onClick={onGif} className="type-caption grid h-[46px] w-11 flex-none place-items-center rounded-[3px] bg-secondary text-row">
            GIF
          </button>
        )}
        <textarea
          ref={field}
          rows={1}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            // Not mid-composition (IME), or it sends half a word.
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={fits}
          aria-label="Message"
          enterKeyHint="send"
          className="min-h-[46px] min-w-0 flex-1 resize-none rounded-[3px] border border-input bg-card px-3 py-[11px] max-[350px]:px-2 text-base leading-snug outline-0 placeholder:text-muted-foreground focus:border-chyron-line"
        />
        <button type="submit" aria-label="Send" disabled={!draft.trim() || busy} className="grid size-[46px] flex-none place-items-center rounded-[3px] bg-secondary disabled:text-muted-foreground">
          <Send className="size-5" aria-hidden />
        </button>
        </div>
      </form>
    </>
  );
}

/** What can be done to a line, by its id. */
export interface LineActions {
  react: (id: string, emoji: string) => Promise<unknown>;
  edit: (id: string, text: string) => Promise<unknown>;
  remove: (id: string) => Promise<unknown>;
}

/** A message's sheet: quick reactions (any emoji behind +), Copy, and Edit and Delete for yours (or anyone's, for
 *  whoever runs a game here). */
export function MessageSheet({ m, chat, onClose, actions }: { m: ChatLine | null; chat: { you: { userId: string; moderator: boolean } }; onClose: () => void; actions: LineActions }) {
  const [picker, setPicker] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  // Keeps showing the message it opened with while it slides away.
  const [shown, setShown] = useState<ChatLine | null>(m);
  if (m && m !== shown) setShown(m);
  const me = chat.you.userId;
  const mine = shown?.userId === me;
  const canChange = mine || chat.you.moderator;
  const close = () => {
    setPicker(false);
    setEditing(null);
    onClose();
  };
  const run = (p: Promise<unknown>, done?: string) =>
    p.then(() => done && toast(done)).catch((e) => toast.quiet(`Didn't work: ${(e as Error).message}`));

  return (
    <Sheet
      open={!!m}
      onOpenChange={(o) => !o && close()}
      title={mine ? "Your message" : (shown?.name ?? "")}
      subtitle={shown ? `${dayLabel(shown.at)} · ${timeOf(shown.at)}` : undefined}
    >
      {shown && editing !== null && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const text = editing.trim();
            close();
            if (text && text !== shown.text) run(actions.edit(shown.id, text), "Edited");
          }}
        >
          <textarea
            autoFocus
            value={editing}
            onChange={(e) => setEditing(e.target.value)}
            aria-label="Message"
            rows={4}
            className="w-full resize-none rounded-[3px] border border-input bg-background px-3 py-2.5 text-base leading-snug outline-0 focus:border-chyron-line"
          />
          <Btn type="submit" tone="ink" wide className="mt-3">
            Save
          </Btn>
        </form>
      )}
      {shown && editing === null && (
        <div data-message-sheet>
          <div className="flex items-center justify-between gap-1 border-y border-border py-2">
            {QUICK.map((emoji) => {
              const yours = !!shown.reactions[emoji]?.userIds.includes(me);
              return (
                <button
                  key={emoji}
                  type="button"
                  aria-label={`React ${emoji}`}
                  aria-pressed={yours}
                  onClick={() => (close(), run(actions.react(shown.id, emoji)))}
                  className={`grid size-11 place-items-center rounded-[3px] text-[24px] hover:bg-secondary ${yours ? "bg-secondary outline-2 outline-foreground" : ""}`}
                >
                  {emoji}
                </button>
              );
            })}
            <button
              type="button"
              aria-label="More reactions"
              aria-expanded={picker}
              onClick={() => setPicker((p) => !p)}
              className={`grid size-11 place-items-center rounded-[3px] border border-border text-muted-foreground ${picker ? "bg-secondary text-foreground" : ""}`}
            >
              <Plus className="size-5" aria-hidden />
            </button>
          </div>
          {picker && (
            <div className="pt-2">
              <EmojiPicker
                onEmojiClick={(d) => (close(), run(actions.react(shown.id, d.emoji)))}
                width="100%"
                height={320}
                theme={"dark" as Theme}
                previewConfig={{ showPreview: false }}
                lazyLoadEmojis
              />
            </div>
          )}
          <div className="mt-3 flex flex-col gap-2">
            {!shown.gif && (
              <Btn
                wide
                onClick={() => {
                  close();
                  navigator.clipboard?.writeText(shown.text ?? "").then(() => toast("Copied"), () => {});
                }}
              >
                Copy text
              </Btn>
            )}
            {canChange && !shown.gif && (
              <Btn wide onClick={() => setEditing(shown.text ?? "")}>
                Edit
              </Btn>
            )}
            {canChange && (
              <Btn wide className="text-live" onClick={() => (close(), run(actions.remove(shown.id), "Deleted"))}>
                Delete
              </Btn>
            )}
          </div>
        </div>
      )}
    </Sheet>
  );
}
