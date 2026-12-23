"use client";

// Parts of a room that more than one of its screens has (docs/design-round/guests-shape.md, "Running a room"): the letters, large and small, a
// button of two the same weight, a line you type in, and a card said to everyone. Drawn in the lab (src/new/dev/guests-lab).
import { useState, type ReactNode } from "react";
import { Eye, EyeOff, Send } from "lucide-react";
import { TEXT_MAX } from "../../../rooms/src/protocol";
import { Fit } from "../parts";
import { Pet } from "../pet";

/** Where to go and what to put in, in the words you'd say it in; the letters as large as the phone is wide. A tap covers them. */
export function Letters({ code, onHide }: { code: string; /** Held up, and put back: the page has something else in their place. */ onHide?: () => void }) {
  const [hid, setHid] = useState(false);
  const [short] = useState(() => innerHeight < 740);
  return (
    <button type="button" data-letters={hid ? "hidden" : code} onClick={() => (onHide ? onHide() : setHid(!hid))} aria-label={hid ? "Show the letters" : `Go to gameyourshow.com/play and enter ${code.split("").join(" ")}. Tap to hide them`} className="nd-press block w-full text-left focus-visible:outline-2 focus-visible:outline-white">
      <span className="flex items-center justify-between text-body font-bold text-white/90">
        Go to gameyourshow.com/play and enter
        {hid ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
      </span>
      <b className="type-score block tracking-[.02em] [text-shadow:0_6px_26px_rgba(0,0,0,.4)]" style={{ lineHeight: 0.92 }}>
        <Fit max={short ? 82 : 112}>{hid ? "••••" : code}</Fit>
      </b>
    </button>
  );
}

/** The four letters, always in sight; a tap covers them, for someone who's streaming their phone. */
export function Code({ code }: { code: string }) {
  const [hid, setHid] = useState(false);
  return (
    <button type="button" data-code={hid ? "hidden" : code} onClick={() => setHid(!hid)} aria-label={hid ? "Show the code" : `Code ${code.split("").join(" ")}. Hide it`} className="relative flex items-center gap-1 text-foreground after:absolute after:-inset-x-2 after:-inset-y-3 after:content-[''] focus-visible:outline-2 focus-visible:outline-foreground">
      <b className="type-num text-num-row tracking-[.06em]">{hid ? "••••" : code}</b>
      {hid ? <EyeOff className="size-4 text-muted-foreground" aria-hidden /> : <Eye className="size-4 text-muted-foreground" aria-hidden />}
    </button>
  );
}

export function Btn({ children, onClick, red = false, data, disabled = false }: { children: ReactNode; onClick?: () => void; red?: boolean; data?: string; disabled?: boolean }) {
  return (
    <button type="button" data-btn={data} disabled={disabled} onClick={onClick} className={`nd-press h-12 min-w-0 flex-1 rounded-[3px] px-3 text-row font-bold outline-1 -outline-offset-1 outline-edge focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-45 ${red ? "text-live" : ""}`}>
      {children}
    </button>
  );
}

/** Something said to everyone, over the talk: clear of the field and of what you type. */
export function Note({ children, data, urgent = false }: { children: ReactNode; data: string; urgent?: boolean }) {
  return (
    <div role={urgent ? "alertdialog" : "status"} data-card={data} className="gl-in absolute inset-x-3 bottom-3 z-20 overflow-hidden rounded-[3px] bg-plate p-3.5 text-plate-foreground shadow-[var(--plate-shadow)]">
      {children}
    </div>
  );
}
export const About = ({ id, t, s, off = false, end }: { id: string; t: string; s?: ReactNode; off?: boolean; end?: ReactNode }) => (
  <span className="flex items-center gap-3">
    <span className={off ? "opacity-45 grayscale" : ""}>
      <Pet id={id} size={44} />
    </span>
    <span className="min-w-0 flex-1">
      <b className="type-head block">{t}</b>
      {s && <span className="mt-0.5 block text-body-small text-muted-foreground">{s}</span>}
    </span>
    {end}
  </span>
);

/** What you say: the same box in the same place, before it starts and all night. What wouldn't go stays in it, and says why over it. */
export function Say({ onSay, why, onType, dark = false, children }: { /** True once it's gone. */ onSay: (text: string) => boolean; /** Why the last one didn't go, or why nobody can. */ why: { text: string; shut?: boolean } | null; onType?: () => void; /** On the two teams' ground. */ dark?: boolean; children?: ReactNode }) {
  const [text, setText] = useState("");
  const shut = !!why?.shut;
  return (
    <form
      data-say-form
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim() && onSay(text)) setText("");
      }}
      className="relative flex items-center gap-1.5"
    >
      {why && !shut && (
        <p role="alert" data-why className="gl-in absolute bottom-[calc(100%+8px)] left-0 z-30 rounded-[3px] bg-white px-2.5 py-1.5 text-body-small font-bold leading-tight text-[#06080c]">
          {why.text}
        </p>
      )}
      <label className={`flex h-12 min-w-0 flex-1 items-center rounded-full pl-4 pr-1 outline-1 -outline-offset-1 focus-within:outline-2 ${dark ? "bg-[#06080c]/65 outline-white/45 focus-within:outline-white" : "bg-card outline-transparent focus-within:outline-foreground"} ${shut ? "opacity-70" : ""}`}>
        <input
          data-say
          value={text}
          disabled={shut}
          onChange={(e) => {
            setText(e.target.value);
            onType?.();
          }}
          maxLength={TEXT_MAX}
          placeholder={shut ? why!.text : "Say something"}
          aria-label="Say something"
          autoComplete="off"
          enterKeyHint="send"
          className={`min-w-0 flex-1 bg-transparent outline-none ${dark ? "text-white placeholder:text-white/80" : "text-foreground placeholder:text-muted-foreground"}`}
          style={{ fontSize: 16 }}
        />
        {text.trim() && (
          <button type="submit" data-send aria-label="Send" className={`grid size-10 flex-none place-items-center rounded-full focus-visible:outline-2 ${dark ? "bg-white/20" : "bg-foreground/[.12]"}`}>
            <Send className="size-5" aria-hidden />
          </button>
        )}
      </label>
      {children}
    </form>
  );
}
