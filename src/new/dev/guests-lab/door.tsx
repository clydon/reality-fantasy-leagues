"use client";

// The front door, gameyourshow.com/play (docs/design-round/guests-shape.md, "The door"), in Jackbox's order (the user, 2026-12-22: "think of it like
// a jackbox.tv invite"): the room's code, your name, Play. The fourth letter finds the room and says whose it is before anyone taps. With no
// code: what's on now, or a room of your own. Never a score: someone who recorded the game lands here too, to sign in. The games are
// Sunday 2026-12-20's real ones (ESPN); who's playing is made up. Local development only.
import { useRef, useState, type ReactNode } from "react";
import { ChevronRight, X } from "lucide-react";
import { Wordmark } from "../../ui/bars";
import { Pet } from "./pet";
import { Bar, Fields, Fit } from "./room";
import type { Night } from "./night";
import { Picture } from "./tonight";

interface On {
  id: string;
  teams: [name: string, color: string][];
  /** "3rd quarter", "8:20 PM". */
  when: string;
  live?: boolean;
  in?: number;
}
const NOW: On[] = [
  { id: "dal-lar", teams: [["Cowboys", "#002a5c"], ["Rams", "#003594"]], when: "3rd quarter on CBS", live: true, in: 38 },
  { id: "den-lv", teams: [["Broncos", "#0a2343"], ["Raiders", "#3c4043"]], when: "3rd quarter", live: true, in: 21 },
  { id: "utah-cle", teams: [["Jazz", "#4e008e"], ["Cavaliers", "#860038"]], when: "1st quarter", live: true, in: 6 },
];
/** The next ones, for a morning with nothing on: Sunday's from 4 AM. */
const NEXT: On[] = [
  { id: "a", teams: [["Falcons", "#a71930"], ["Commanders", "#5a1414"]], when: "Today, 1 PM" },
  { id: "b", teams: [["Suns", "#29127a"], ["Grizzlies", "#5d76a9"]], when: "Today, 4 PM" },
];
const nameOf = (o: On) => `${o.teams[0][0]} at ${o.teams[1][0]}`;
/** How many are playing, once that's worth saying; until then, where the game is. Never "3 playing", and never a number that counts computers. */
const FEW = 8;
const busy = (o: On, n = o.in ?? 0) => (n >= FEW ? `${o.when}, ${n} playing` : o.when);

/** What four letters find. Before you've joined: whose it is, what's on and how many, and nobody's name but the host's. */
interface Found {
  host: string;
  line: string;
  /** Past its limit: you'd be in the audience. */
  full?: boolean;
  /** Not open yet. */
  early?: boolean;
  /** The host's letting nobody new in. */
  shut?: boolean;
  /** The host says yes to each one. */
  asks?: boolean;
  /** The host has no account: said before you join. */
  loose?: boolean;
  /** A show: its picture comes up behind, and nobody on it. */
  show?: boolean;
}
const ROOMS: Record<string, Found> = {
  KQRM: { host: "Sam’s room", line: "Cowboys at Rams, 11 here", loose: true },
  MWTX: { host: "Sam’s room", line: "Cowboys at Rams. Sam lets people in", asks: true, loose: true },
  BTRX: { host: "Sam’s room", line: "Cowboys at Rams, full with 250", full: true },
  DWNF: { host: "Sam’s room", line: "Sam isn’t letting new people in", shut: true, loose: true },
  TKHP: { host: "Sam’s room", line: "Survivor, Episode 12, 11 here", loose: true, show: true },
  WRZH: { host: "Sam’s room", line: "Rams at Seahawks, opens Friday at 8:15", early: true },
};
/** A code has no vowels and nothing that looks like something else: an O is a Q, an I is an L. A pasted address is its last four letters. */
const tidy = (x: string) =>
  x
    .toUpperCase()
    .replace(/^.*\/(?=[A-Z]{4}$)/, "")
    .replace(/[O0]/g, "Q")
    .replace(/[I1]/g, "L")
    .replace(/[^A-Z]/g, "")
    .slice(0, 4);

export function Door({ night, me, quiet, few, typed, waiting = false, onJoin, onNow, onStart }: { /** The host's been asked. */ waiting?: boolean; night: Night; me: ReactNode; quiet: boolean; few: boolean; typed: string; onJoin: (full: boolean) => void; onNow: () => void; onStart: () => void }) {
  const [code, setCode] = useState(typed);
  const [focus, setFocus] = useState(false);
  const [asked, setAsked] = useState(waiting);
  const box = useRef<HTMLInputElement>(null);
  const done = code.length === 4;
  const found = done ? (ROOMS[code] ?? null) : null;
  const wrong = done && !found;
  const top = NOW[0];
  return (
    <main data-door={found ? "found" : wrong ? "wrong" : quiet ? "quiet" : "open"} className="dark relative isolate flex min-h-[100svh] flex-col bg-[#06080c] text-white">
      {/* The room's own game comes up behind it as it's found. */}
      <span aria-hidden className="absolute inset-x-0 top-0 -z-10 block h-[560px]">
        <span className="absolute inset-0 block transition-opacity duration-300" style={{ opacity: found ? 1 : 0 }}>
          {found?.show ? (
            // eslint-disable-next-line @next/next/no-img-element -- the lab's local pictures
            <img src="/test-art/guests/survivor-back.jpg" alt="" className="size-full object-cover object-[50%_18%] opacity-80" />
          ) : (
            <Fields sides={night.sides} lit="both" />
          )}
        </span>
        <span className="absolute inset-0 block bg-[linear-gradient(180deg,transparent_46%,#06080c)]" />
      </span>
      <header className="flex items-center justify-between px-4 pt-3">
        <span className="block origin-left scale-[.86]">
          <Wordmark />
        </span>
        <button type="button" className="nd-press h-11 text-row font-bold">
          Sign in
        </button>
      </header>
      <form
        className="px-4 pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (found?.asks) return setAsked(true);
          if (found && !found.early && !found.shut) onJoin(!!found.full);
        }}
      >
        <label className="block">
          <h1 className="type-title">
            <Fit max={64}>Enter the room code</Fit>
          </h1>
          <span className="relative mt-3 grid grid-cols-4 gap-1.5">
            {[0, 1, 2, 3].map((i) => {
              const next = focus && i === Math.min(3, code.length);
              return (
                <span key={i} aria-hidden className={`gl-cell grid place-items-center rounded-[3px] bg-[rgba(30,37,54,.86)] ${wrong ? "shadow-[inset_0_0_0_2.5px_var(--live)]" : next || found ? "shadow-[inset_0_0_0_2.5px_#fff]" : "shadow-[inset_0_0_0_1.5px_rgba(255,255,255,.45)]"}`}>
                  {code[i] && (
                    <b key={code[i]} className="type-score gl-54 gl-roll leading-none">
                      {code[i]}
                    </b>
                  )}
                </span>
              );
            })}
            <input ref={box} data-code-box value={code} onChange={(e) => setCode(tidy(e.target.value))} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} autoFocus={!typed} autoCapitalize="characters" autoComplete="off" spellCheck={false} enterKeyHint="go" aria-label="Room code, four letters" className="absolute inset-0 size-full cursor-text opacity-0" style={{ fontSize: 24 }} />
          </span>
        </label>
        {/* What it found, said here at once; its place is kept, so nothing under it moves. */}
        <div role="status" className="flex h-[66px] items-center gap-3" data-found={found?.host ?? (wrong ? "none" : "")}>
          {found ? (
            <span className="gl-in flex min-w-0 items-center gap-3">
              <Pet id="g:sam" size={40} />
              <span className="min-w-0 leading-tight">
                <b className="block text-body font-bold">
                  {found.host}
                  {found.loose && <span className="ml-2 text-body-small font-semibold text-white/75">Not signed in</span>}
                </b>
                <span className="text-body text-white/90">{found.line}</span>
              </span>
            </span>
          ) : wrong ? (
            <>
              <span className="min-w-0 flex-1 leading-tight">
                <b className="block text-body font-bold">No room has that code</b>
                <span className="text-body text-white/85">Check the letters with whoever sent it</span>
              </span>
              <button
                type="button"
                aria-label="Clear the code"
                onClick={() => {
                  setCode("");
                  box.current?.focus();
                }}
                className="nd-press grid size-11 flex-none place-items-center rounded-full bg-white/[.14]"
              >
                <X className="size-5" aria-hidden />
              </button>
            </>
          ) : (
            <span className="text-body text-white/85">Four letters, from whoever&rsquo;s hosting</span>
          )}
        </div>
        {me}
        <div className="mt-2">
          {asked ? (
            <p role="status" className="gl-in flex h-[66px] items-center gap-3 rounded-[3px] bg-white/[.16] px-4 text-body font-bold">Sam&rsquo;s been asked. It opens here if it&rsquo;s a yes</p>
          ) : found && !found.early && !found.shut ? (
            <Bar type="submit" title="Play" line={found.full ? "In the audience, with the same questions" : found.asks ? "Asks Sam first" : "Nothing to sign up for"} data="play" end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
          ) : found?.shut ? (
            <Bar disabled title="It’s closed" line="What’s on now is just below" tone="glass" data="play" />
          ) : found ? (
            <Bar title="Put it in my calendar" line="Friday, 8:15 PM" data="calendar" end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
          ) : (
            <Bar type="submit" disabled title="Play" line="Once there’s a code" tone="glass" data="play" />
          )}
        </div>
      </form>
      <section className="px-4 pb-[calc(16px+env(safe-area-inset-bottom,0px))] pt-7" data-no-code>
        <h2 className="gl-22 mb-2.5 font-bold">No code?</h2>
        <button type="button" data-on={top.id} onClick={onNow} className="nd-press relative isolate flex min-h-[112px] w-full items-end justify-between overflow-hidden rounded-[3px] px-3.5 py-3 text-left">
          <Picture teams={[top.teams[0][1], top.teams[1][1]]} />
          <span className="min-w-0">
            <span className="block text-body-small font-bold">{quiet ? "Play Sunday’s game back, in 20 minutes" : "Play now, and call what happens next"}</span>
            <b className="type-caption gl-34 mt-1.5 block leading-none [text-shadow:0_2px_10px_rgba(0,0,0,.45)]">{nameOf(top)}</b>
            <span className="mt-2 flex items-center gap-2 text-body-small font-semibold">
              {!quiet && <i aria-hidden className="size-2 rounded-full bg-live" />}
              {quiet ? "Nothing’s on right now" : busy(top, few ? 3 : top.in)}
            </span>
          </span>
          <ChevronRight className="mb-1 size-7 flex-none" strokeWidth={2.75} aria-hidden />
        </button>
        <button type="button" data-bar="start-one" onClick={onStart} className="nd-press mt-1.5 flex h-[58px] w-full items-center justify-between rounded-[3px] bg-white/[.14] px-3.5 text-left">
          <b className="text-body font-bold">Start a room for your friends</b>
          <ChevronRight className="size-5" aria-hidden />
        </button>
        <h3 className="mb-2 mt-4 text-row font-bold">{quiet ? "Next on" : "Also on now"}</h3>
        <ul className="grid grid-cols-2 gap-1.5">
          {(quiet ? NEXT : NOW.slice(1)).map((o) => {
            const inside = (
              <>
                <Picture teams={[o.teams[0][1], o.teams[1][1]]} />
                <b className="type-caption gl-20 line-clamp-2 flex-none leading-none [text-shadow:0_1px_6px_rgba(0,0,0,.5)]">{nameOf(o)}</b>
                <span className="mt-1.5 flex items-center gap-1.5 text-detail font-semibold">
                  {o.live && <i aria-hidden className="size-2 rounded-full bg-live" />}
                  {busy(o, few ? 0 : o.in)}
                </span>
              </>
            );
            const cell = "relative isolate flex h-[84px] w-full flex-col justify-end overflow-hidden rounded-[3px] px-3 py-2.5 text-left";
            return (
              <li key={o.id}>
                {quiet ? (
                  <div className={cell}>{inside}</div>
                ) : (
                  <button type="button" data-on={o.id} onClick={onNow} className={`nd-press ${cell}`}>
                    {inside}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
