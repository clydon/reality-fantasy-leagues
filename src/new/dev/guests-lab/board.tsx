"use client";

// A public room's board (docs/design-round/guests-shape.md, "Public rooms"): what's happening in the game and what the room does about it, in one
// column. Everyone can react to a play: many people's are one row under it that counts them. A call that's settled says how many had it. Typing
// takes an account, and nothing's ever said for anyone (the user, 2026-12-22: ready-made lines "should stay out"). Local development only.
import { useMemo } from "react";
import { Check } from "lucide-react";
import { TeamMark } from "../../sports/parts";
import { makeWords } from "@/lib/sports/make-game";
import { viewOf } from "@/lib/sports/call-view";
import { Pet } from "./pet";
import { Bar, Fit, useFilm } from "./room";
import { answersOf, tableAt, type Guest, type Night } from "./night";

export const CHEERS = ["👏", "😮", "😂"];
/** How many of each, by CHEERS' order. */
type Cheers = [number, number, number];
type Item = { at: number } & ({ kind: "play"; i: number; cheers?: Cheers } | { kind: "said"; who: number; text: string } | { kind: "came"; k: number } | { kind: "leads"; k: number } | { kind: "note"; text: string });

/** A touchdown with fifty people in, a dozen of them signed in, and the ten seconds after it. */
const BUSY: Item[] = [
  { at: -5000, kind: "play", i: 98 },
  { at: -4000, kind: "said", who: 4, text: "They have to stop this one" },
  { at: -3500, kind: "play", i: 101, cheers: [4, 7, 0] },
  { at: -3000, kind: "said", who: 9, text: "Watch the left side" },
  { at: 700, kind: "play", i: 102, cheers: [31, 12, 3] },
  { at: 3000, kind: "said", who: 9, text: "LEFT SIDE" },
  { at: 4300, kind: "said", who: 2, text: "And then he misses the extra point" },
  { at: 6600, kind: "said", who: 12, text: "That could matter later" },
];
/** The same room with nothing much going on. */
const QUIET: Item[] = [
  { at: -9000, kind: "play", i: 53, cheers: [22, 6, 1] },
  { at: -8500, kind: "came", k: 1 },
  { at: -8400, kind: "leads", k: 2 },
  { at: -8000, kind: "play", i: 56 },
  { at: -7000, kind: "play", i: 57 },
  { at: -6000, kind: "play", i: 59, cheers: [0, 5, 0] },
  { at: -5500, kind: "said", who: 6, text: "He’s been open all night and they won’t throw it" },
  { at: -5000, kind: "play", i: 60 },
  { at: -4000, kind: "play", i: 61 },
  { at: -3000, kind: "play", i: 62, cheers: [2, 0, 0] },
];
/** Three people in the 2nd quarter. */
const DEAD: Item[] = [...[45, 46, 47, 48].map((i): Item => ({ at: -9000 + i, kind: "play", i })), { at: -8000, kind: "play", i: 49, cheers: [1, 0, 0] }, { at: -7000, kind: "play", i: 50 }, { at: -6000, kind: "play", i: 51 }, { at: -5000, kind: "play", i: 52, cheers: [2, 0, 0] }];
const JOINED: Item[] = [...DEAD.slice(3), { at: -100, kind: "note", text: "Another room joined yours. 31 of you now" }];
/** Walking in on the 3rd quarter. */
const NOW: Item[] = [
  { at: -9, kind: "play", i: 97, cheers: [0, 9, 2] },
  { at: -7, kind: "play", i: 98 },
  { at: -6, kind: "said", who: 4, text: "They have to stop this one" },
  { at: -5, kind: "play", i: 101, cheers: [4, 7, 0] },
];
const SCRIPT = { now: NOW, busy: BUSY, quiet: QUIET, dead: DEAD, joined: JOINED };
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

/** Everyone's reactions to one play, counted: whoever's first on the left, yours among them. */
function Reacted({ cheers, faces, mine, you }: { cheers: Cheers; faces: Guest[]; mine: number | null; you: Guest }) {
  const n = cheers.map((x, i) => x + (mine === i ? 1 : 0));
  const total = n[0] + n[1] + n[2];
  if (!total) return null;
  return (
    <li data-reacted={total} className="flex h-8 flex-none items-center gap-3 px-1 pl-3">
      <span className="flex flex-none gap-0.5">
        {[...(mine != null ? [you] : []), ...faces].slice(0, Math.min(5, total)).map((g) => (
          <span key={g.id} className={`gl-land block ${g.you ? "relative z-10 rounded-[3px] outline-2 outline-foreground" : ""}`}>
            <Pet id={g.id} size={20} />
          </span>
        ))}
      </span>
      {n.map(
        (x, i) =>
          x > 0 && (
            <span key={i} className="flex items-center gap-1 text-body">
              {CHEERS[i]}
              <b key={x} className="type-num text-num-row gl-roll">
                {x}
              </b>
            </span>
          )
      )}
    </li>
  );
}

/** A call that's just been settled, in what happened and how many had it: the room's own doing, never made up for it. */
function Came({ night, room, k }: { night: Night; room: Guest[]; k: number }) {
  const n = night.calls[k];
  const c = useMemo(() => answersOf({ ...night, calls: night.calls.slice(0, k + 1) }, room)[k], [night, room, k]);
  const had = c.answers.filter((a) => c.right?.includes(a.answer)).length;
  const v = viewOf(n.make, n.at, night.plays, night.sides, night.people);
  const you = c.answers.some((a) => a.you && c.right?.includes(a.answer));
  return (
    <li data-came-line className="flex flex-none items-center gap-2.5 rounded-[3px] bg-card px-3 py-2">
      <Check className="size-5 flex-none text-good" strokeWidth={3} aria-hidden />
      <span className="min-w-0 flex-1 leading-snug">
        <span className="block text-body-small text-muted-foreground">{makeWords(night.league, n.make).sentence}</span>
        <b className="text-row font-bold">
          {v.answers.find((a) => a.value === n.answer)?.label}. {you ? `You and ${had - 1} others had it` : `${had} of ${c.answers.length} had it`}
        </b>
      </span>
    </li>
  );
}
function Leads({ night, room, k }: { night: Night; room: Guest[]; k: number }) {
  const top = useMemo(() => tableAt(answersOf(night, room), k)[0], [night, room, k]);
  return (
    <li data-leads className="flex flex-none items-center gap-2.5 px-1 text-row">
      <Pet id={top.who} size={24} />
      <span>
        <b className="font-bold">{top.name}</b> is in front, with <b className="type-num text-num-row">{top.bank}</b>
      </span>
    </li>
  );
}

export function Board({ night, room, script, film = false, mine = null, onLine }: { night: Night; room: Guest[]; script: Script; film?: boolean; /** What you've just reacted with, to the last play. */ mine?: number | null; onLine?: (g: Guest) => void }) {
  const t = useFilm(film, 80);
  const now = film ? t : 60_000;
  const others = useMemo(() => room.filter((g) => !g.you), [room]);
  const you = room.find((g) => g.you)!;
  const items = SCRIPT[script].filter((x) => x.at <= now && (x.kind !== "said" || others.length > x.who));
  const last = items.findLast((x) => x.kind === "play");
  return (
    <ol data-board={script} className="absolute inset-0 flex flex-col justify-end gap-2 overflow-hidden px-3 pb-2.5 pt-3 [mask-image:linear-gradient(transparent,#000_24px)]">
      {items.map((x) => {
        const key = `${x.kind}${x.at}`;
        if (x.kind === "play") {
          const grown = (film && x.at > 0 ? (x.cheers ?? [0, 0, 0]).map((n) => Math.round(n * Math.min(1, Math.max(0, now - x.at - 300) / 3200))) : (x.cheers ?? [0, 0, 0])) as Cheers;
          return [<PlayLine key={key} night={night} i={x.i} />, <Reacted key={`${key}r`} cheers={grown} mine={x === last ? mine : null} you={you} faces={[0, 1, 2, 3, 4].map((i) => others[(x.i * 3 + i * 5) % others.length]).filter((g, i, a) => g && a.indexOf(g) === i)} />];
        }
        if (x.kind === "came") return <Came key={key} night={night} room={room} k={x.k} />;
        if (x.kind === "leads") return <Leads key={key} night={night} room={room} k={x.k} />;
        if (x.kind === "note")
          return (
            <li key={key} className="flex-none py-1 text-center text-body-small font-bold">
              {x.text}
            </li>
          );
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
    </ol>
  );
}

/** What you can do about it: react to the last play, or type, once you're signed in. */
export function Say({ onReact, signed = false }: { onReact?: (i: number) => void; signed?: boolean }) {
  return (
    <div data-say className="relative z-20 flex flex-none items-center gap-1 border-t border-border bg-background px-3 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-2">
      {signed && (
        <button type="button" data-talk="open" className="h-11 min-w-0 flex-1 rounded-[3px] px-3.5 text-left text-body text-muted-foreground outline-1 -outline-offset-1 outline-edge">
          Say something
        </button>
      )}
      {/* What anyone can do leads, a thumb each; typing is there to want, and quiet. */}
      {CHEERS.map((x, i) => (
        <button key={x} type="button" data-react={x} aria-label={`React ${x} to the last play`} onClick={() => onReact?.(i)} className={`nd-press gl-26 grid h-12 place-items-center ${signed ? "w-[52px]" : "min-w-0 flex-1 rounded-[4px] bg-card"}`}>
          {x}
        </button>
      ))}
      {!signed && (
        <button type="button" data-talk="locked" className="nd-press h-12 flex-none pl-2.5 pr-1 text-body-small font-semibold text-muted-foreground underline underline-offset-4">
          Sign in to type
        </button>
      )}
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
