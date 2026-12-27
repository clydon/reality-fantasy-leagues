"use client";

import { useCallback, useEffect, useRef } from "react";
import { Smile, X } from "lucide-react";
import { Emojis, usePop } from "@/play/room/foot";
import { HELD_MOST } from "@/play/room/emoji";
import "@/play/motion.css";

// The box you say things in, at its own end (the user, 2026-12-27: rooms had emoji, shows a GIF, a game with your couch neither): one button, where every messaging app has it, for both. It
// gives its place to Send as you type. The emoji are the rooms' own (play/room/foot.tsx), one tap each, and a GIF is a row under them, where there are any to be had.

/** Tapped one after another, they go as one line: each is a line in everybody's talk, and may be a buzz on their phone. */
const TOGETHER_MS = 900;

/** In a form that's `relative`: they open over it, on a card. `onOpen`: it's open, for whatever would come up over the talk. */
export function EmojiButton({ disabled = false, onSay, onGif, onOpen, input }: { disabled?: boolean; onSay: (line: string) => void; onGif?: () => void; onOpen?: (open: boolean) => void; /** The box, let go of as they open: the keyboard would be over them. */ input: React.RefObject<HTMLInputElement | null> }) {
  const box = useRef<HTMLSpanElement>(null);
  const pop = usePop(box);
  const open = pop.open && !disabled;
  const held = useRef<string[]>([]);
  const later = useRef<number | undefined>(undefined);
  const say = useRef(onSay);
  const told = useRef(onOpen);
  useEffect(() => {
    say.current = onSay;
    told.current = onOpen;
  });
  const go = useCallback(() => {
    window.clearTimeout(later.current);
    const line = held.current.join("");
    held.current = [];
    if (line) say.current(line);
  }, []);
  // Gone with some still in hand, they go too.
  useEffect(() => go, [go]);
  useEffect(() => {
    if (!open) return;
    told.current?.(true);
    return () => told.current?.(false);
  }, [open]);
  return (
    <span ref={box} className="contents">
      <button
        type="button"
        data-emoji-open
        aria-expanded={open}
        aria-label={open ? "Close the emoji" : onGif ? "Emoji and GIFs" : "Emoji"}
        disabled={disabled}
        onClick={() => {
          input.current?.blur();
          pop.set(!open);
        }}
        className={`nd-press relative grid size-8 flex-none place-items-center rounded-full before:absolute before:-inset-1.5 before:content-[''] focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-40 ${open ? "bg-foreground/[.12]" : ""}`}
      >
        {open ? <X className="size-5" aria-hidden /> : <Smile className="size-6 text-muted-foreground" aria-hidden />}
      </button>
      {open && (
        <div data-emoji-panel="card" className="absolute inset-x-4 bottom-[calc(100%+8px)] z-30 rounded-[4px] bg-plate px-1 py-1.5 text-plate-foreground shadow-[var(--plate-shadow)] motion-safe:animate-[chat-in_.22s_cubic-bezier(.2,.8,.3,1)_both]">
          <Emojis
            onTap={(e) => {
              held.current.push(e);
              window.clearTimeout(later.current);
              if (held.current.length >= HELD_MOST) go();
              else later.current = window.setTimeout(go, TOGETHER_MS);
            }}
            onGif={onGif && (() => (go(), pop.set(false), onGif()))}
          />
        </div>
      )}
    </span>
  );
}
