"use client";

// Parts of a room that more than one of its screens has (docs/design-round/guests-shape.md, "Running a room"): the letters, large and small, a
// button of two the same weight, a line you type in, and a card said to everyone. Drawn in the lab (src/new/dev/guests-lab).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { DoorClosed, Eye, EyeOff, LogOut, Send, Smile, X } from "lucide-react";
import { TEXT_MAX } from "../../../rooms/src/protocol";
import { Fit, Sheet } from "../parts";
import { Pet } from "../pet";
import { Emojis, usePop } from "./foot";

/** Where to go and what to put in, in the words you'd say it in; the letters as large as the phone is wide. A tap covers them. */
export function Letters({ code, less = false, onHide }: { /** There's a question under them. */ less?: boolean; code: string; /** Held up, and put back: the page has something else in their place. */ onHide?: () => void }) {
  const [hid, setHid] = useState(false);
  const [short] = useState(() => innerHeight < 740);
  return (
    <button type="button" data-letters={hid ? "hidden" : code} onClick={() => (onHide ? onHide() : setHid(!hid))} aria-label={hid ? "Show the letters" : `Go to gameyourshow.com/play and enter ${code.split("").join(" ")}. Tap to hide them`} className="nd-press block w-full text-left focus-visible:outline-2 focus-visible:outline-white">
      <span className="flex items-center justify-between text-body font-bold text-white/90 max-[379px]:text-row">
        Go to gameyourshow.com/play and enter
        {hid ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
      </span>
      <b className="type-score block tracking-[.02em] [text-shadow:0_6px_26px_rgba(0,0,0,.4)]" style={{ lineHeight: 0.92 }}>
        <Fit max={short || less ? 82 : 112}>{hid ? "••••" : code}</Fit>
      </b>
    </button>
  );
}

/** The four letters, always in sight; a tap has them large, to hold up or send to whoever's late (`CodeSheet`). */
export function Code({ code, hid, onOpen }: { code: string; hid: boolean; onOpen: () => void }) {
  return (
    <button type="button" data-code={hid ? "hidden" : code} onClick={onOpen} aria-label={hid ? "The letters, covered" : `The letters are ${code.split("").join(" ")}. Show them large, or send them`} className="relative flex items-center text-foreground after:absolute after:-bottom-3.5 after:-left-1 after:-right-3 after:-top-3.5 after:content-[''] focus-visible:outline-2 focus-visible:outline-foreground">
      <b className="type-num text-num-row tracking-[.06em] underline decoration-1 underline-offset-[3px]">{hid ? "••••" : code}</b>
    </button>
  );
}
/** Sent the phone's own way, or copied where it hasn't one. `sent`: just copied. */
export function useSend(code: string, teams: string): { sent: boolean; send: () => void } {
  const [sent, setSent] = useState(false);
  const send = async () => {
    const url = `https://gameyourshow.com/${code}`;
    const text = `Watch ${teams} with me. The code’s ${code}`;
    try {
      if (navigator.share) return await navigator.share({ text, url });
    } catch {
      // Closed without sending it.
      return;
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setSent(true);
      window.setTimeout(() => setSent(false), 2_500);
    } catch {
      // Neither: the letters are on the screen.
    }
  };
  return { sent, send: () => void send() };
}
export function CodeSheet({ code, teams, open, onClose, hid, onHide }: { code: string; teams: string; open: boolean; onClose: () => void; hid: boolean; /** Covering them: a public one's are for anybody. */ onHide?: (x: boolean) => void }) {
  const { sent, send } = useSend(code, teams);
  return (
    <Sheet open={open} onClose={onClose} title={onHide ? "Somebody late?" : "Bring somebody"} line="Go to gameyourshow.com/play and enter">
      <b data-code-large={hid ? "hidden" : code} className="type-score block tracking-[.02em]" style={{ lineHeight: 1 }}>
        <Fit max={104}>{hid ? "••••" : code}</Fit>
      </b>
      <div className="mt-3 flex gap-2.5">
        {onHide && (
          <Btn data="cover" onClick={() => onHide(!hid)}>
            {hid ? "Show the letters" : "Cover the letters"}
          </Btn>
        )}
        <Btn data="send-late" onClick={send}>
          {sent ? "Copied" : "Send them"}
        </Btn>
      </div>
    </Sheet>
  );
}

/** A public room's, over who's in it: sent from there. */
export function LettersRow({ code, teams }: { code: string; teams: string }) {
  const { sent, send } = useSend(code, teams);
  return (
    <div data-letters={code} className="mb-3 flex items-center gap-3 rounded-[4px] bg-background py-2 pl-3.5 pr-2">
      <span className="min-w-0 flex-1">
        <b className="block text-row font-bold leading-tight">Bring somebody</b>
        <span className="type-num mt-1 block text-num tracking-[.06em]">{code}</span>
      </span>
      <button type="button" data-btn="send-letters" onClick={send} className="nd-press h-12 flex-none rounded-[3px] bg-secondary px-4 text-row font-bold focus-visible:outline-2 focus-visible:outline-foreground">{sent ? "Copied" : "Send them"}</button>
    </div>
  );
}

export function Btn({ children, onClick, red = false, data, disabled = false }: { children: ReactNode; onClick?: () => void; red?: boolean; data?: string; disabled?: boolean }) {
  return (
    <button type="button" data-btn={data} disabled={disabled} onClick={onClick} className={`nd-press min-h-12 min-w-0 flex-1 rounded-[3px] px-3 py-1 text-row font-bold leading-tight outline-1 -outline-offset-1 outline-edge focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-45 ${red ? "text-live" : ""}`}>
      {children}
    </button>
  );
}

/** The host's way to shut it on everybody: what it does to them, then two of the same weight. The one that does it takes no tap for a moment, so a double tap on what brought this up closes nothing. */
const SLIP_MS = 700;
/** What closing it is, for the others: by name, where it's one of them. */
export const outToo = (others: readonly string[]) => (others.length === 1 ? `${others[0]} is out of it too` : `All ${others.length} of the others are out of it too`);
export function CloseIt({ title, line, yes, onYes, no = "Keep it open", onNo }: { title: string; line: string; yes: string; onYes: () => void; no?: string; onNo: () => void }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), SLIP_MS);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div data-closing>
      <b className="type-head block">{title}</b>
      <span className="mt-0.5 block text-body text-muted-foreground">{line}</span>
      <div className="mt-3 flex gap-2.5">
        <Btn data="close-no" onClick={onNo}>
          {no}
        </Btn>
        <Btn data="close-yes" red onClick={() => ready && onYes()}>
          {yes}
        </Btn>
      </div>
    </div>
  );
}
/** Whoever runs it, going, with others in it: what becomes of them, said before it's so. Going leaves it to them; closing it is another thing, and asks again. */
export function Leaving({ open, onClose, next, others, on, onLeave, onEnd }: { open: boolean; onClose: () => void; /** Who has it once they're gone; null: nobody's looking at it just now. */ next: string | null; /** Everybody in it but them, by name. */ others: readonly string[]; /** It's started. */ on: boolean; onLeave: () => void; onEnd: () => void }) {
  const [sure, setSure] = useState(false);
  const shut = () => (setSure(false), onClose());
  const row = "nd-press flex min-h-[68px] w-full items-center gap-3.5 border-t border-border py-2 text-left first:border-t-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";
  return (
    <Sheet open={open} onClose={shut} title={sure ? "Close it?" : "Leave your room?"}>
      {sure ? (
        <CloseIt title={outToo(others)} line={on ? "Whoever has the most points now has won." : "The game hasn’t started, so nobody loses anything. The letters stop working."} yes="Close it" onYes={() => (shut(), onEnd())} onNo={() => setSure(false)} />
      ) : (
        <div data-leaving>
          <button type="button" data-leave-room onClick={() => (shut(), onLeave())} className={row}>
            <LogOut className="size-6 flex-none text-muted-foreground" aria-hidden />
            <span className="min-w-0 flex-1">
              <b className="block text-body font-bold">Leave</b>
              <span className="block text-body-small text-muted-foreground">{on ? "It goes on without you, and your points are kept" : next ? `${next} can start it. It’s yours again if you come back` : "The letters still work. It’s yours again if you come back"}</span>
            </span>
          </button>
          <button type="button" data-leave-close onClick={() => setSure(true)} className={row}>
            <DoorClosed className="size-6 flex-none text-live" aria-hidden />
            <span className="min-w-0 flex-1">
              <b className="block text-body font-bold text-live">Close it for everyone</b>
              <span className="block text-body-small text-muted-foreground">{outToo(others)}</span>
            </span>
          </button>
        </div>
      )}
    </Sheet>
  );
}

/** Something said to everyone, over the talk: clear of the field and of what you type. */
export function Note({ children, data, urgent = false, label }: { children: ReactNode; data: string; urgent?: boolean; /** What it asks, for whoever can't see it. */ label?: string }) {
  return (
    <div role={urgent ? "alertdialog" : "status"} aria-label={label} data-card={data} className="gl-in absolute inset-x-4 bottom-3 z-20 overflow-hidden rounded-[3px] bg-plate p-3.5 text-plate-foreground shadow-[var(--plate-shadow)]">
      {children}
    </div>
  );
}
/** Where a card comes, over the talk. A second tap as one goes would land on whatever was under it, so for a moment it lands on nothing. */
export function Over({ card }: { card: ReactNode }) {
  const [had, setHad] = useState(false);
  const [shield, setShield] = useState(false);
  if (!!card !== had) {
    setHad(!!card);
    setShield(!card);
  }
  useEffect(() => {
    if (!shield) return;
    const id = window.setTimeout(() => setShield(false), 600);
    return () => window.clearTimeout(id);
  }, [shield]);
  return card || (shield ? <span aria-hidden data-shield className="absolute inset-0 z-20 block" /> : null);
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

/** What you say: the same box in the same place, before it starts and all night. What wouldn't go stays in it, and says why over it. The emoji are in its own end,
 *  where every messaging app has them, till there's something typed to send. */
export function Say({ onSay, onTap, onGif, why, onType, dark = false, roomy = false, ask = "Say something", children }: { /** An emoji, said by itself. */ onTap?: (e: string) => void; /** Finding a GIF. */ onGif?: () => void; /** There's a talk over it that gives way, so the last things said stay in sight over the emoji; anywhere else, or on a phone too short for both, they're on a card over whatever's there. */ roomy?: boolean; /** What the box says, empty. */ ask?: string; /** True once it's gone. */ onSay: (text: string) => boolean; /** Why the last one didn't go, or why nobody can. */ why: { text: string; shut?: boolean } | null; onType?: () => void; /** On the two teams' ground. */ dark?: boolean; children?: ReactNode }) {
  const [text, setText] = useState("");
  /** The last thing sent: back in the box if it wouldn't go. */
  const [last, setLast] = useState("");
  const shut = !!why?.shut;
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const pop = usePop(end);
  const open = pop.open && !shut && !!onTap;
  if (why && !shut && last && !text) {
    setText(last);
    setLast("");
  }
  return (
    <form
      data-say-form
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim() || !onSay(text)) return;
        setLast(text);
        setText("");
      }}
      className={`group/say relative flex items-center gap-1.5 ${open && roomy ? (onGif ? "[@media(min-height:680px)]:mt-[238px]" : "[@media(min-height:680px)]:mt-[190px]") : ""}`}
    >
      {why && !shut && (
        <p role="alert" data-why className="gl-in pointer-events-none absolute bottom-[calc(100%+8px)] left-0 z-40 rounded-[3px] bg-white px-2.5 py-1.5 text-body-small font-bold leading-tight text-[#06080c]">
          {why.text}
        </p>
      )}
      <div ref={end} className="min-w-0 flex-1">
        <label className={`flex h-12 items-center rounded-full pl-4 pr-1 outline-1 -outline-offset-1 has-[input:focus]:outline-2 ${dark ? "bg-[#06080c]/65 outline-white/45 has-[input:focus]:outline-white" : "bg-card outline-transparent has-[input:focus]:outline-foreground"} ${shut ? "opacity-70" : ""}`}>
          <input
            ref={input}
            data-say
            value={text}
            disabled={shut}
            onFocus={() => pop.set(false)}
            onChange={(e) => {
              setText(e.target.value);
              onType?.();
            }}
            maxLength={TEXT_MAX}
            placeholder={shut ? why!.text : ask}
            aria-label="Say something"
            autoComplete="off"
            enterKeyHint="send"
            className={`min-w-0 flex-1 bg-transparent outline-none ${dark ? "text-white placeholder:text-white/80" : "text-foreground placeholder:text-muted-foreground"}`}
            style={{ fontSize: 16 }}
          />
          {text.trim() ? (
            <button type="submit" data-send aria-label="Send" className={`relative grid size-10 flex-none place-items-center rounded-full after:absolute after:-inset-1 after:content-[''] focus-visible:outline-2 ${dark ? "bg-white/20" : "bg-foreground/[.12]"}`}>
              <Send className="size-5" aria-hidden />
            </button>
          ) : (
            onTap &&
            !shut && (
              <button
                type="button"
                data-emoji-open
                aria-expanded={open}
                aria-label={open ? "Close the emoji" : onGif ? "Emoji and GIFs" : "Emoji"}
                onClick={(e) => {
                  // In a label, a tap would be the box's, and the keyboard would come up over them.
                  e.preventDefault();
                  input.current?.blur();
                  pop.set(!open);
                }}
                className={`relative grid size-10 flex-none place-items-center rounded-full after:absolute after:-inset-1 after:content-[''] focus-visible:outline-2 focus-visible:outline-foreground ${open ? (dark ? "bg-white/20" : "bg-foreground/[.12]") : ""}`}
              >
                {open ? <X className="size-5" aria-hidden /> : <Smile className={`size-6 ${dark ? "text-white/85" : "text-muted-foreground"}`} strokeWidth={2} aria-hidden />}
              </button>
            )
          )}
        </label>
        {pop.shield && <span aria-hidden data-shield className="absolute inset-x-0 bottom-full z-30 block h-52" />}
        {open && (
          <div data-emoji-panel={roomy ? "roomy" : "card"} className={`gl-in absolute inset-x-0 bottom-[calc(100%+12px)] z-30 rounded-[4px] bg-plate px-1 py-1.5 text-plate-foreground shadow-[var(--plate-shadow)] ${roomy ? "[@media(min-height:680px)]:bottom-[calc(100%+6px)] [@media(min-height:680px)]:bg-transparent [@media(min-height:680px)]:p-0 [@media(min-height:680px)]:shadow-none" : ""}`}>
            <Emojis
              onTap={(e) => {
                // What was typed before it went: it isn't what comes back if this doesn't.
                setLast("");
                onTap(e);
              }}
              onGif={
                onGif &&
                (() => {
                  setLast("");
                  pop.set(false);
                  onGif();
                })
              }
            />
          </div>
        )}
      </div>
      {children}
    </form>
  );
}
