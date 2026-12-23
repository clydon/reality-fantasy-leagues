"use client";

// A public room's board (docs/design-round/guests-shape.md, "Public rooms"): what's happening in the game and what people say about it, in one
// column. Anyone can say one of the ready lines, fitted to the moment; the same line from many people is one row that counts them. Typing
// takes an account. With few people talking the plays fill it; a busy minute keeps only the ones that scored. Local development only.
import { useMemo } from "react";
import { X } from "lucide-react";
import { TeamMark } from "../../sports/parts";
import { Pet } from "./pet";
import { Bar, Fit, useFilm } from "./room";
import type { Guest, Night } from "./night";

/** The ready lines: what people say out loud at a game, by the moment. Nothing in them can be aimed at anyone. */
const SAY = {
  score: ["Let’s go", "Oh come on", "I called it", "Too easy"],
  punt: ["Punt again?", "Just run it", "Where’s the offense", "Oh come on"],
  slow: ["Who’s everyone got?", "Just run it", "Wake me in the 4th", "Here we go"],
  close: ["This is going to the wire", "I can’t watch", "Here we go", "Oh come on"],
  show: ["No way", "Play the idol", "They have no idea", "I called it"],
} as const;
export type Moment = keyof typeof SAY;

type Item = { at: number } & ({ kind: "play"; i: number } | { kind: "same"; words: string; n: number; from: number } | { kind: "said"; who: number; text: string } | { kind: "note"; text: string });

/** A touchdown with fifty people in, and what they say in the ten seconds after it. */
const BUSY: Item[] = [
  { at: -5000, kind: "said", who: 4, text: "They have to stop this one" },
  { at: -4000, kind: "same", words: "Here we go", n: 7, from: 3 },
  { at: -3000, kind: "said", who: 9, text: "Watch the left side" },
  { at: 700, kind: "play", i: 102 },
  { at: 1100, kind: "same", words: "Let’s go", n: 23, from: 6 },
  { at: 1900, kind: "same", words: "Oh come on", n: 11, from: 20 },
  { at: 3000, kind: "said", who: 9, text: "LEFT SIDE" },
  { at: 4300, kind: "said", who: 2, text: "And then he misses the extra point" },
  { at: 5200, kind: "same", words: "I called it", n: 6, from: 31 },
  { at: 6600, kind: "said", who: 12, text: "That could matter later" },
];
/** Three people in the 2nd quarter. */
const DEAD: Item[] = [
  ...[44, 45, 46, 47, 48].map((i): Item => ({ at: -9000 + i, kind: "play", i })),
  { at: -8000, kind: "same", words: "Who’s everyone got?", n: 2, from: 1 },
  { at: -7000, kind: "play", i: 49 },
  { at: -6000, kind: "play", i: 50 },
];
const JOINED: Item[] = [...DEAD.slice(2), { at: -100, kind: "note", text: "Another room joined yours. 31 of you now" }, { at: -50, kind: "same", words: "Here we go", n: 5, from: 8 }];
const SHOW: Item[] = [
  { at: -9, kind: "said", who: 4, text: "Nobody trusts anybody at this point" },
  { at: -8, kind: "same", words: "They have no idea", n: 14, from: 3 },
  { at: -7, kind: "said", who: 9, text: "That was a lot of whispering for one beach" },
  { at: -6, kind: "same", words: "Play the idol", n: 19, from: 12 },
  { at: -5, kind: "said", who: 2, text: "Ad break. Back in 3" },
  { at: -4, kind: "same", words: "No way", n: 27, from: 20 },
];
/** Walking in on the 3rd quarter. */
const NOW: Item[] = [
  { at: -9, kind: "play", i: 97 },
  { at: -8, kind: "said", who: 4, text: "They can’t cover him" },
  { at: -7, kind: "play", i: 98 },
  { at: -6, kind: "same", words: "Oh come on", n: 9, from: 5 },
  { at: -5, kind: "play", i: 101 },
  { at: -4, kind: "same", words: "Here we go", n: 12, from: 14 },
  { at: -3, kind: "said", who: 9, text: "Watch the left side" },
];
const SCRIPT = { now: NOW, busy: BUSY, dead: DEAD, joined: JOINED, show: SHOW };
export type Script = keyof typeof SCRIPT;

const KIND: Record<string, string> = { rush: "Run", catch: "Pass", incomplete: "Incomplete", sack: "Sack", kickoff: "Kick", punt: "Punt", "no-play": "Penalty" };

/** One play, a line: what it was and what it made. One that scored is the room's caption, with the new score. */
function PlayLine({ night, i }: { night: Night; i: number }) {
  const p = night.plays[i];
  const was = night.plays[i - 1];
  const side = night.sides.find((s) => s.id === p.team);
  const scored = night.sides.find((s) => (p.score[s.id] ?? 0) > (was?.score[s.id] ?? 0));
  const yards = /for (-?\d+) yards?/.exec(p.text ?? "")?.[1];
  if (scored)
    return (
      <li data-scored className="gl-in flex flex-none items-center gap-2.5 rounded-[3px] bg-plate px-3 py-2.5 text-plate-foreground">
        <TeamMark abbr={scored.abbr} color={scored.color} size="sm" />
        <b className="type-caption gl-22 flex-1 leading-none">Touchdown, {scored.short}</b>
        <b className="type-num gl-22 leading-none">
          {[scored, ...night.sides.filter((s) => s !== scored)].map((s) => p.score[s.id] ?? 0).join(" to ")}
        </b>
      </li>
    );
  return (
    <li className="flex flex-none items-baseline gap-2.5 px-1 text-body-small text-muted-foreground">
      <span className="w-9 flex-none tabular-nums">{p.clock}</span>
      {side && <span className="w-8 flex-none font-bold text-foreground">{side.abbr}</span>}
      <span>
        {KIND[p.kind ?? ""] ?? "Play"}
        {yards != null && p.kind !== "kickoff" && `, ${yards} ${yards === "1" ? "yard" : "yards"}`}
      </span>
    </li>
  );
}

export function Board({ night, room, script, film = false, mine = null, onLine }: { night: Night; room: Guest[]; script: Script; film?: boolean; /** The ready line you've just said. */ mine?: string | null; onLine?: (g: Guest) => void }) {
  const t = useFilm(film, 80);
  const now = film ? t : 60_000;
  const others = useMemo(() => room.filter((g) => !g.you), [room]);
  const you = room.find((g) => g.you)!;
  const items = SCRIPT[script].filter((x) => x.at <= now && (x.kind !== "said" || others.length > x.who));
  const has = mine && items.some((x) => x.kind === "same" && x.words === mine);
  const same = (words: string, n: number, faces: Guest[], yours: boolean) => (
    <li key={words} data-same={words} className={`gl-in flex h-[42px] flex-none items-center gap-2.5 rounded-[3px] px-3 ${yours ? "chosen" : "bg-card"}`}>
      <b className="flex-1 text-body font-bold">{words}</b>
      <span className="flex flex-none -space-x-1.5">
        {[...(yours ? [you] : []), ...faces].slice(0, 4).map((g) => (
          <Pet key={g.id} id={g.id} size={22} />
        ))}
      </span>
      <b key={n} className="type-num gl-20 gl-roll w-7 flex-none text-right leading-none">
        {n + (yours ? 1 : 0)}
      </b>
    </li>
  );
  return (
    <ol data-board={script} className="absolute inset-0 flex flex-col justify-end gap-2 overflow-hidden px-3 pb-2.5 pt-3 [mask-image:linear-gradient(transparent,#000_24px)]">
      {items.map((x) => {
        const key = `${x.kind}${x.at}`;
        if (x.kind === "play") return <PlayLine key={key} night={night} i={x.i} />;
        if (x.kind === "note")
          return (
            <li key={key} className="flex-none py-1 text-center text-body-small font-bold">
              {x.text}
            </li>
          );
        if (x.kind === "same") {
          const n = film && x.at > 0 ? Math.min(x.n, 1 + Math.floor(((now - x.at) / 2600) * x.n)) : x.n;
          return same(x.words, n, Array.from({ length: Math.min(4, n) }, (_, i) => others[(x.from + i) % others.length]).filter((g, i, a) => a.indexOf(g) === i), mine === x.words);
        }
        const g = others[x.who];
        return (
          <li key={key} className="gl-in flex-none">
            <button type="button" data-line={g.id} onClick={() => onLine?.(g)} className="flex w-full items-start gap-2 px-1 py-0.5 text-left text-body leading-snug">
              <Pet id={g.id} size={22} />
              <span className="min-w-0 [overflow-wrap:anywhere]">
                <b className="mr-1.5 font-bold text-muted-foreground">{g.name}</b>
                {x.text}
              </span>
            </button>
          </li>
        );
      })}
      {mine && !has && same(mine, 0, [], true)}
    </ol>
  );
}

const CHEERS = ["👏", "😮", "😂"];
/** What you can say: the ready lines for this moment, a tap each; the three reactions; and the field, for whoever's signed in. */
export function Say({ moment, onSay, signed = false }: { moment: Moment; onSay?: (words: string) => void; signed?: boolean }) {
  return (
    <div data-say={moment} className="relative z-20 flex-none border-t border-border bg-background pb-[calc(env(safe-area-inset-bottom,0px)+10px)] pt-2">
      <ul className="flex gap-1.5 overflow-x-auto px-3 [scrollbar-width:none]">
        {SAY[moment].map((w) => (
          <li key={w} className="flex-none">
            <button type="button" data-say-line={w} onClick={() => onSay?.(w)} className="nd-press h-11 whitespace-nowrap rounded-[3px] bg-card px-3.5 text-body font-bold">
              {w}
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-1.5 flex items-center gap-1 px-3">
        <button type="button" data-talk={signed ? "open" : "locked"} className="h-11 min-w-0 flex-1 rounded-[3px] px-3.5 text-left text-body text-muted-foreground outline-1 -outline-offset-1 outline-edge">
          {signed ? "Say something" : "Sign in to type"}
        </button>
        {CHEERS.map((x) => (
          <button key={x} type="button" aria-label={`React ${x}`} className="nd-press gl-22 grid size-11 place-items-center">
            {x}
          </button>
        ))}
      </div>
    </div>
  );
}

const ART = "/test-art/guests/survivor-back.jpg";
/** Before a show's public room: they're watching live, and will say what happens. */
export function ShowGate() {
  return (
    <main data-gate className="dark relative isolate flex h-[100svh] min-h-[600px] flex-col justify-end overflow-hidden bg-[#06080c] px-4 pb-[calc(16px+env(safe-area-inset-bottom,0px))] text-white">
      {/* eslint-disable-next-line @next/next/no-img-element -- the lab's local pictures */}
      <img src={ART} alt="" className="absolute inset-0 -z-10 size-full object-cover object-[52%_0%]" />
      <span aria-hidden className="absolute inset-0 -z-10 block bg-[linear-gradient(180deg,rgba(6,8,12,.3),rgba(6,8,12,.2)_40%,rgba(6,8,12,.92)_72%)]" />
      <p className="text-body font-bold">Survivor, on CBS since 8 PM Eastern</p>
      <h1 className="type-title mt-2">
        <Fit max={84}>Watching live?</Fit>
      </h1>
      <p className="gl-20 mb-5 mt-3 max-w-[32ch] font-semibold leading-snug">41 people in here are, and they&rsquo;ll say what happens as it does.</p>
      <Bar title="I’m watching it now" line="Straight in" data="live" />
      <button type="button" data-behind className="nd-press mt-1.5 min-h-[58px] w-full rounded-[3px] bg-white/[.16] px-4 py-2 text-left">
        <b className="block text-body font-bold">I&rsquo;m behind, or watching later</b>
        <span className="text-body-small text-white/85">Start a room of your own, from the beginning</span>
      </button>
    </main>
  );
}

/** What a show's public room would be before its calls exist: the board, and nothing to play. */
export function ShowRoom({ night, room }: { night: Night; room: Guest[] }) {
  return (
    <div data-show-room className="dark absolute inset-0 flex flex-col overflow-hidden bg-[#0b0a10] text-foreground">
      <header className="relative isolate flex h-[150px] flex-none items-end gap-3 overflow-hidden px-4 pb-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- the lab's local pictures */}
        <img src={ART} alt="" className="absolute inset-0 -z-10 size-full object-cover object-[50%_18%]" />
        <span aria-hidden className="absolute inset-0 -z-10 block bg-[linear-gradient(180deg,rgba(6,8,12,.3),rgba(11,10,16,.95))]" />
        <span className="min-w-0 flex-1">
          <b className="type-title gl-34 block">Survivor</b>
          <span className="mt-1 flex items-center gap-2 text-body font-semibold">
            <i aria-hidden className="size-2 rounded-full bg-live" />
            Episode 13, 22 minutes in, {room.length} here
          </span>
        </span>
        <button type="button" aria-label="Leave" className="absolute left-4 top-3 grid size-11 place-items-center rounded-full bg-[#06080c]/70">
          <X className="size-5" aria-hidden />
        </button>
      </header>
      <div className="relative min-h-0 flex-1">
        <Board night={night} room={room} script="show" />
      </div>
      <Say moment="show" />
    </div>
  );
}
