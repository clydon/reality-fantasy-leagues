"use client";

// A show's night (docs/design-round/guests-shape.md, "The glasses"): the watch along's own order, top to bottom: where it is and your clock, your
// games, tonight's glasses where a sport has its field, who's here, the talk, what you type. What happened is said by whoever saw it, on the tile
// itself. The nights and their people are real, as the season's results have them; the room, what it picked and what it types are made up.
// Local development only.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, Gamepad2, Pause, Play as PlayIcon, Send, X } from "lucide-react";
import { inkOf } from "../../games";
import { usePersonColour } from "../../ui/bars";
import { CHEERS } from "./board";
import { FLOOR, needed, noPays, pickAt, sandOf, SAID, wonBy, type Mark, type Chosen, type Tile } from "./glass";
import { AgainFoot, Castaway, FacesPlate, OpenPlate, Plate, SaidLine, SaidPlate, type NightFile, type Shown } from "./glass-parts";
import { Guesser, Tiles } from "./night-row";
import { Pet } from "./pet";
import { Code } from "./play";
import { useFilm } from "./room";
import { ordinal, seeded, type Guest } from "./night";

/** Something said on the night: who was first, and who else had said so by the time it filled in. */
export interface Said extends Mark {
  by: string[];
}
export type Picks = Record<string, Record<string, Chosen[]>>;
export interface Row {
  g: Guest;
  points: number;
  place: number;
}
const keyOf = (m: Which) => `${m.tile}#${m.nth ?? 0}`;
type Which = { tile: string; nth?: number };

/** Everybody's points by a moment of the night. No is paid once it's over. */
export function standings(f: NightFile, room: Guest[], marks: Said[], picks: Picks, at: number): Row[] {
  const done = marks.filter((m) => m.at <= at);
  const { paid, half } = sandOf(f.tiles, done);
  const over = at >= f.minutes;
  const rows = room.map((g) => {
    const mine = picks[g.id] ?? {};
    let points = 0;
    paid.forEach((p) => (points += wonBy(p, mine[p.tile] && !p.nth ? mine[p.tile] : (mine[keyOf(p)] ?? []), !!done.find((m) => keyOf(m) === keyOf(p))!.by.includes(g.id), half)));
    if (over) for (const t of f.tiles) if (t.how === "yesNo" && !done.some((m) => m.tile === t.id) && mine[t.id]?.at(-1)?.a === "No") points += noPays(t);
    return { g, points };
  });
  const sorted = [...rows].sort((a, b) => b.points - a.points);
  return sorted.map((r) => ({ ...r, place: sorted.findIndex((x) => x.points === r.points) + 1 }));
}

/** A room that leans to whoever it leans to, the same every time. */
export function leaning(f: NightFile, room: Guest[], known: Picks, seed = 5): Picks {
  const next = seeded(seed);
  const weight = new Map(f.tiles.flatMap((t) => f.cast.map((c) => [`${t.id}${c.s}`, 0.3 + next() * next() * 3] as const)));
  return Object.fromEntries(
    room.map((g) => [
      g.id,
      known[g.id] ??
        Object.fromEntries(
          f.tiles.map((t) => {
            const xs = t.how === "yesNo" ? ["Yes", "No"] : t.how === "group" ? f.groups : f.cast.map((c) => c.s);
            const w = xs.map((x) => (f.truth[t.id]?.includes(x) && t.how === "one" ? 1.6 : (weight.get(`${t.id}${x}`) ?? 1)));
            let at = next() * w.reduce((a, b) => a + b, 0);
            return [t.id, [{ a: xs[w.findIndex((x) => (at -= x) <= 0)] ?? xs[0], at: 0 }]];
          })
        ),
    ])
  );
}

export const clock = (m: number) => `${Math.floor(m)}:${String(Math.floor((m % 1) * 60 + 1e-6)).padStart(2, "0")}`;

function Line({ g, text, at, tight, side }: { g: Guest; text: string; at: number; tight: boolean; side?: ReactNode }) {
  const ink = inkOf(usePersonColour(g.id));
  return (
    <li className={`flex flex-none items-start gap-2.5 rounded-[4px] px-2.5 ${g.you ? "chosen" : "bg-card"} ${tight ? "py-1" : "py-2"}`} data-line={g.id}>
      <Pet id={g.id} size={tight ? 20 : 30} />
      <span className={`min-w-0 ${tight ? "text-body leading-[20px]" : ""}`}>
        <span className={tight ? "mr-1.5" : "flex items-center gap-2 leading-none"}>
          <b className="text-body-small font-bold" style={{ color: ink }}>{g.you ? "You" : g.name}</b>
          {!tight && side}
          {!tight && <small className="type-num text-detail text-muted-foreground">{clock(at)}</small>}
        </span>
        <span className={tight ? "" : "mt-1 block text-body leading-[1.3] [overflow-wrap:anywhere]"}>{text}</span>
      </span>
    </li>
  );
}
/** Reddit between friends, folded to a row (the couch's own talk: docs/PLAN-watch-along-talk.md in the watch-along branch). */
const RedditRow = ({ text, n }: { text: string; n: number }) => (
  <li className="flex h-9 flex-none items-center gap-2.5 px-2 text-body-small text-muted-foreground">
    <i aria-hidden className="size-2 flex-none rounded-full bg-[#ff4500]" />
    <span className="flex-none">{n} from Reddit</span>
    <span className="min-w-0 flex-1 truncate text-foreground/75">{text}</span>
    <ChevronRight className="size-3.5 flex-none" aria-hidden />
  </li>
);
/** What people type, by the minute; `n` from Reddit in place of who. */
export type Talk = [at: number, who: string | number, text: string][];

export type Plated = { is: "open" | "pick" | "say" | "said"; id: string; nth?: number } | null;
export interface NightProps {
  f: NightFile;
  room: Guest[];
  at: number;
  marks: Said[];
  picks: Picks;
  plate?: Plated;
  talk?: Talk;
  title?: string;
  art?: string | null;
  code?: string | null;
  behind?: number;
  paused?: boolean;
  /** Said by you, and not by enough of them yet. */
  waiting?: { tile: string; who: string[] } | null;
  card?: ReactNode;
  panel?: ReactNode;
  reddit?: ReactNode;
  /** A member's own games, over the row. */
  yours?: ReactNode | ((x: { me: Row; lead: Row; at: number }) => ReactNode);
  /** A couch's: its own watch along (the watch-along-build branch's, as it was on the 23rd). */
  couch?: boolean;
  /** Under the talk's edge when there's nobody to talk to. */
  alone?: ReactNode;
  /** The film: where the episode is by the film's own milliseconds; between the points it runs straight. */
  reel?: [ms: number, minute: number][];
  /** Asked for by a film's thumb: what your taps do. */
  onSaid?: (m: Said) => void;
  /** Whoever stands where at your point, instead of these four. */
  still?: boolean;
  side?: (g: Guest) => ReactNode;
  live?: string;
}

const minuteAt = (reel: [number, number][], ms: number) => {
  const i = reel.findIndex((x) => x[0] > ms);
  if (i < 0) return reel.at(-1)![1];
  if (!i) return reel[0][1];
  const [a, b] = [reel[i - 1], reel[i]];
  return a[1] + ((b[1] - a[1]) * (ms - a[0])) / (b[0] - a[0]);
};

export function GlassNight({ f, room, at: still, marks: first, picks: started, plate: opened = null, talk = [], title, art, code = "TKHP", behind = 0, paused = false, waiting: held = null, card, panel, reddit, yours, couch = false, alone, reel, side, live = "Live" }: NightProps) {
  const ms = useFilm(!!reel, 50);
  const at = reel ? minuteAt(reel, ms) : still;
  const [added, setAdded] = useState<Said[]>([]);
  const [picks, setPicks] = useState(started);
  const [plate, setPlate] = useState<Plated>(opened);
  const [waiting, setWaiting] = useState(held);
  const [again, setAgain] = useState<string[]>([]);
  // Nothing turns over for what had been said before you looked.
  const [begun] = useState(() => first.filter((m) => m.at <= (reel ? minuteAt(reel, 0) : still)).length);
  const you = room.find((g) => g.you)!;
  // What you said yourself is in place of the same thing said by anybody else.
  const marks = useMemo(() => [...first.filter((m) => !added.some((a) => keyOf(a) === keyOf(m))), ...added].sort((a, b) => a.at - b.at), [first, added]);
  const done = useMemo(() => marks.filter((m) => m.at <= at), [marks, at]);
  const sand = useMemo(() => sandOf(f.tiles, done), [f, done]);
  const before = useMemo(() => sandOf(f.tiles, done.slice(0, -1)), [f, done]);
  const table = useMemo(() => standings(f, room, marks, picks, at), [f, room, marks, picks, at]);
  const me = table.find((r) => r.g.you)!;
  const lead = table[0];
  const mine = picks[you.id] ?? {};
  const over = at >= f.minutes;
  const free = at <= 0 || sand.filling(at);
  const need = needed(room.length) - 1;
  // Whoever can't be the answer any more: out, or safe from the vote.
  const goneFor = (t: Tile) => {
    const out = done.filter((m) => f.tiles.find((x) => x.id === m.tile)?.out).flatMap((m) => m.who);
    const safe = t.out ? done.filter((m) => f.tiles.find((x) => x.id === m.tile)?.safe && !done.some((o) => o.at > m.at && f.tiles.find((x) => x.id === o.tile)?.out)).flatMap((m) => m.who) : [];
    return [...out, ...safe].flatMap((s) => (f.groups.includes(s) ? f.cast.filter((c) => c.g === s).map((c) => c.s) : [s]));
  };
  const picksOn = (t: Tile, nth: number): Chosen[] => (nth ? (mine[`${t.id}#${nth}`] ?? []) : (mine[t.id] ?? []));
  const shown: Shown[] = f.tiles.map((t) => {
    const its = done.filter((m) => m.tile === t.id);
    const opened2 = (its.length > 0 && picksOn(t, its.length).some((p) => p.at <= at)) || again.includes(t.id);
    const nth = opened2 && its.length ? its.length : 0;
    const last = its.at(-1);
    const its2 = picksOn(t, nth);
    const pick = its2.filter((p) => p.at <= at || at <= 0).at(-1) ?? null;
    if (last && !opened2) {
      const p = sand.paid.find((x) => keyOf(x) === keyOf(last))!;
      const had = picksOn(t, last.nth ?? 0);
      return { t, pick: null, now: 0, said: { who: last.who, won: wonBy(p, had, last.by.includes(you.id), sand.half), mine: pickAt(had, last.at)?.a ?? null } };
    }
    if (over && t.how === "yesNo") return { t, pick: null, now: 0, said: { who: ["No"], won: pick?.a === "No" ? noPays(t) : 0, mine: pick?.a ?? null } };
    const full = sand.left(t.size, at);
    const no = t.how === "yesNo" && pick?.a === "No";
    return { t, pick: pick?.a ?? null, now: no ? noPays(t) : pick && sand.half(pick) ? Math.round(full / 2) : full, said: null, from: pick && pick.at > 0 && at < pick.at + 2 ? clock(pick.at + 2) : null, late: t.how === "yesNo" && !pick && at > 0, waiting: waiting?.tile === t.id ? waiting.who : null, dead: !!pick && goneFor(t).includes(pick.a), half: !no && !!pick && sand.half(pick), back: done.length > begun && !no && at - done.at(-1)!.at < 0.6 ? full - before.left(t.size, done.at(-1)!.at) : 0, nth };
  });
  // In a film, what's been said opens as it's said and folds after.
  const newest = done.at(-1);
  const fresh = newest && done.length > begun ? keyOf(newest) : null;
  useEffect(() => {
    if (!reel || !fresh) return;
    const [id, nth] = fresh.split("#");
    const open = setTimeout(() => setPlate({ is: "said", id, nth: Number(nth) }), 0);
    const shut = setTimeout(() => setPlate((p) => (p?.is === "said" && p.id === id ? null : p)), f.tiles.find((t) => t.id === id)?.out ? 4200 : 3000);
    return () => (clearTimeout(open), clearTimeout(shut));
  }, [reel, fresh, f]);
  const say = (t: Tile, who: string[]) => {
    const nth = done.filter((m) => m.tile === t.id).length;
    if (needed(room.length, nth) > 1) return setWaiting({ tile: t.id, who }), setPlate(null);
    setAdded((x) => [...x, { tile: t.id, nth, at, who, by: [you.id, ...(first.find((m) => m.tile === t.id && (m.nth ?? 0) === nth)?.by ?? []).filter((b) => b !== you.id)] }]);
    setAgain((x) => x.filter((y) => y !== t.id));
    setPlate({ is: "said", id: t.id, nth });
  };
  const change = (t: Tile, a: string) => {
    const nth = again.includes(t.id) ? done.filter((m) => m.tile === t.id).length : 0;
    const key = nth ? `${t.id}#${nth}` : t.id;
    setPicks((p) => ({ ...p, [you.id]: { ...p[you.id], [key]: [...(p[you.id]?.[key] ?? []), { a, at: Math.max(0, at) }] } }));
    setPlate(null);
  };
  const open = (t: Tile) => {
    if (plate?.id === t.id) return setPlate(null);
    const s = shown.find((x) => x.t.id === t.id)!;
    setPlate({ is: s.said ? "said" : s.late ? "say" : !s.pick || s.dead ? "pick" : "open", id: t.id, nth: done.filter((m) => m.tile === t.id).at(-1)?.nth });
  };
  const pt = plate ? f.tiles.find((t) => t.id === plate.id)! : null;
  const ps = pt ? shown.find((s) => s.t.id === pt.id)! : null;
  const pm = plate?.is === "said" ? marks.find((m) => m.tile === plate.id && (m.nth ?? 0) === (plate.nth ?? 0)) : null;
  const pays = pm ? sandOf(f.tiles, marks.filter((m) => m.at <= Math.max(at, pm.at))).paid.find((x) => keyOf(x) === keyOf(pm))! : null;
  const hadIt = (m: Said) => room.filter((g) => m.who.includes(pickAt((m.nth ? picks[g.id]?.[keyOf(m)] : picks[g.id]?.[m.tile]) ?? [], m.at)?.a ?? "")).map((g) => g.id);
  const names = (ids: string[]) => ids.map((id) => (id === you.id ? "You" : room.find((g) => g.id === id)?.name ?? "")).filter(Boolean);
  const people = room.filter((g) => !g.you);
  const lines = [
    ...talk.filter(([t]) => t <= at).map(([t, who, text]) => ({ t, key: `${t}${who}`, who, text, m: null as Said | null })),
    ...done.filter((m) => !(plate?.is === "said" && plate.id === m.tile && (plate.nth ?? 0) === (m.nth ?? 0))).map((m) => ({ t: m.at, key: keyOf(m), who: "" as string | number, text: "", m })),
  ].sort((a, b) => a.t - b.t).slice(-12);
  const own = typeof yours === "function" ? yours({ me, lead, at }) : yours;
  return (
    <Guesser.Provider value={you.id}>
    <div role="dialog" aria-label={`${f.show}, Episode ${f.ep}`} data-night={plate?.is ?? "watch"} data-minute={at.toFixed(2)} className="dark absolute inset-0 flex flex-col overflow-hidden bg-[#0b0a10] text-foreground">
      <header className="relative isolate flex h-[62px] flex-none items-center gap-2 px-3">
        <span aria-hidden className="absolute inset-0 -z-10 block overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element -- the lab's local pictures */}
          {art && <img src={art} alt="" className="size-full object-cover object-[50%_30%] opacity-50" />}
          <span className="absolute inset-0 block bg-[linear-gradient(90deg,rgba(11,10,16,.35),rgba(11,10,16,.94)_62%)]" />
        </span>
        <button type="button" aria-label="Leave" className="grid size-11 flex-none place-items-center rounded-[4px] bg-card">
          <X className="size-5" aria-hidden />
        </button>
        <span className="min-w-0 flex-1">
          <b className="type-caption gl-20 block truncate leading-none">{title ?? `Episode ${f.ep}`}</b>
          <span className="mt-1.5 flex items-center gap-1.5 text-detail leading-none text-muted-foreground">
            <i aria-hidden className={`size-2 flex-none rounded-full ${paused || behind > 9 || live !== "Live" ? "bg-edge" : "bg-live"}`} />
            <span className="truncate">{behind > 9 ? `${behind} s behind` : paused ? "Paused" : live}</span>
            {code && <Code code={code} />}
          </span>
        </span>
        <button type="button" data-clock-open aria-label={`Your TV is at ${clock(at)}. Set it`} className="nd-press flex h-11 flex-none items-center">
          <b className="type-num gl-26 leading-none">{clock(Math.max(0, Math.min(at, f.minutes)))}</b>
        </button>
        <button type="button" data-hold aria-label={paused ? "Carry on" : "Pause: you've stopped your TV"} className={`nd-press grid size-11 flex-none place-items-center rounded-[4px] ${couch ? "outline-1 -outline-offset-1 outline-border" : "bg-card"}`}>
          {couch ? <b className="type-caption text-center text-body-small leading-[13px]">Ad<br />break</b> : paused ? <PlayIcon className="size-5" fill="currentColor" aria-hidden /> : <Pause className="size-5" fill="currentColor" strokeWidth={0} aria-hidden />}
        </button>
      </header>
      {couch && (
        <div data-line className="flex h-8 flex-none items-center gap-3 px-4">
          <span className="relative block h-[3px] flex-1 rounded-full bg-foreground/[.12]">
            <i aria-hidden className="absolute inset-y-0 left-0 block rounded-full bg-edge" style={{ width: `${Math.min(100, (at / f.minutes) * 100)}%` }} />
            <i aria-hidden className="absolute -top-[7px] block h-[17px] w-[3px] rounded-[1px] bg-foreground" style={{ left: `${Math.min(100, (at / f.minutes) * 100)}%` }} />
          </span>
          <span className="flex items-center gap-1 text-body-small font-semibold text-muted-foreground">
            Tonight
            <ChevronRight className="size-4" aria-hidden />
          </span>
        </div>
      )}
      <div className={`flex flex-none flex-col gap-1.5 ${couch ? "" : "pt-1.5"}`}>
        {own ?? (
          <button type="button" data-you-bar className="nd-press mx-3 block rounded-[4px] bg-card text-left">
            <Score me={me} lead={lead} n={room.length} />
          </button>
        )}
        <Tiles f={f} tiles={shown} open={plate?.id ?? null} live={at > 0} onOpen={open} />
      </div>
      <div className="relative mt-1.5 flex min-h-0 flex-1 flex-col border-t border-border">
        {couch && <i aria-hidden className="absolute left-1/2 top-[-3px] z-10 block h-[5px] w-10 -translate-x-1/2 rounded-full bg-edge" />}
        {!alone && (
          <div data-seam className="flex h-10 flex-none items-center gap-2 px-3 text-detail font-semibold text-muted-foreground">
            <span className="flex flex-none">
              {people.slice(0, 4).map((g, i) => (
                <span key={g.id} className={`relative rounded-[3px] outline-2 outline-[#0b0a10] ${i ? "-ml-1.5" : ""}`} style={{ zIndex: 9 - i }}>
                  <Pet id={g.id} size={24} />
                </span>
              ))}
            </span>
            <span>{couch ? `${people.length} friends here` : `${room.length} here`}</span>
            <span className="ml-auto">{reddit}</span>
          </div>
        )}
        <div className="relative min-h-0 flex-1">
          {alone ?? (
            <ol data-talk className="absolute inset-0 flex flex-col justify-end gap-1.5 overflow-hidden px-3 pb-2 [mask-image:linear-gradient(transparent,#000_20px)]">
              {lines.map((x, i) => {
                if (x.m) {
                  const t = f.tiles.find((y) => y.id === x.m!.tile)!;
                  const p = sand.paid.find((y) => keyOf(y) === keyOf(x.m!))!;
                  return <SaidLine key={x.key} f={f} t={t} who={x.m.who} had={room.filter((g) => hadIt(x.m!).includes(g.id))} you={you.id} pays={wonBy(p, picksOn(t, x.m.nth ?? 0), x.m.by.includes(you.id), sand.half)} />;
                }
                if (typeof x.who === "number") return <RedditRow key={x.key} text={x.text} n={x.who} />;
                const g = room.find((r) => r.name === x.who) ?? (x.who === "You" ? you : null);
                const before = lines[i - 1];
                return g ? <Line key={x.key} g={g} text={x.text} at={x.t} tight={!!before && !before.m && typeof before.who === "string" && x.t - before.t < 0.14} side={side?.(g)} /> : null;
              })}
            </ol>
          )}
          <div data-mid-place className="pointer-events-none absolute inset-x-0 -top-px z-10 overflow-hidden pb-10 pl-3">
            {pt && ps && (
              <Plate key={`${plate!.is}${pt.id}${plate!.nth ?? 0}`} wide={plate!.is === "said" && pt.out}>
                {plate!.is === "open" && ps.pick ? (
                  <OpenPlate f={f} t={pt} pick={ps.pick} now={pt.how === "yesNo" && ps.pick === "No" ? ps.now : sand.pays(pt.size, at)} half={((c) => !!c && sand.half(c))(picksOn(pt, 0).at(-1))} start={at <= 0} free={free} need={need} onSay={() => say(pt, pt.how === "yesNo" ? ["Yes"] : [ps.pick!])} onElse={() => setPlate({ ...plate!, is: "say" })} onChange={() => setPlate({ ...plate!, is: "pick" })} onAway={() => setPlate(null)} />
                ) : plate!.is === "pick" || plate!.is === "say" || (plate!.is === "open" && !ps.pick) ? (
                  <FacesPlate f={f} t={pt} is={plate!.is === "say" ? "say" : "pick"} gone={goneFor(pt)} now={sand.left(pt.size, at)} half={!free && at > 0} free={free && at > 0} onPick={(a) => change(pt, a)} onSay={(w) => say(pt, w)} onAway={() => setPlate(null)} room={yours ? 560 : 470} />
                ) : plate!.is === "said" && pm && pays ? (
                  <SaidPlate f={f} t={pt} who={pm.who} had={hadIt(pm)} others={room.length <= 6 ? room.filter((g) => !g.you && !hadIt(pm).includes(g.id)).flatMap((g) => ((a) => (a ? [{ id: g.id, a }] : []))(pickAt((pm.nth ? picks[g.id]?.[keyOf(pm)] : picks[g.id]?.[pm.tile]) ?? [], pm.at)?.a)) : []} room={room} mine={pickAt(picksOn(pt, pm.nth ?? 0), pm.at)?.a ?? null} pays={wonBy(pays, picksOn(pt, pm.nth ?? 0), false, sand.half)} saidIt={pm.by.includes(you.id)} by={pm.by.includes(you.id) ? (names(pm.by).length > 1 ? `You and ${names(pm.by.filter((b) => b !== you.id)).slice(0, 2).join(" and ")} said so` : "You said so") : `${names(pm.by).slice(0, 2).join(" and ")} said so`} still={!reel} foot={at - pm.at > 2 && !reel ? <AgainFoot onAgain={() => (setAgain((x) => [...x, pt.id]), setPlate({ is: "pick", id: pt.id }))} /> : undefined} />
                ) : null}
              </Plate>
            )}
          </div>
          {card}
          {panel}
        </div>
      </div>
      {!alone && (
        <div className="relative z-20 flex flex-none items-center gap-1 bg-background px-3 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-2">
          {couch && (
            <button type="button" className="mr-1 flex h-11 w-[98px] flex-none items-center rounded-[10px] bg-chyron px-3 text-chyron-foreground">
              <b className="type-caption gl-20 leading-none">Score it</b>
            </button>
          )}
          <button type="button" data-talk="open" className="h-11 min-w-0 flex-1 rounded-full bg-card px-4 text-left text-body text-muted-foreground">
            {couch ? "Tell your friends…" : "Say something"}
          </button>
          {!couch &&
            CHEERS.map((x) => (
              <button key={x} type="button" aria-label={`React ${x}`} className="nd-press gl-22 grid size-11 place-items-center rounded-full">
                {x}
              </button>
            ))}
          <button type="button" aria-label={couch ? "Make a game on this episode" : "Send"} className={`grid size-11 place-items-center rounded-full bg-card ${couch ? "" : "text-muted-foreground"}`}>
            {couch ? <Gamepad2 className="size-5" aria-hidden /> : <Send className="size-5" aria-hidden />}
          </button>
        </div>
      )}
    </div>
    </Guesser.Provider>
  );
}

/** You tonight, a line: your points, your place, whoever's in front. Everybody starts at nothing, and nothing's ever taken off you. */
export function Score({ me, lead, n }: { me: Row; lead: Row; n: number }) {
  const started = lead.points > 0;
  return (
    <span className="flex h-[52px] items-center gap-2.5 px-3">
      <span className="rounded-[3px] outline-2 outline-offset-1 outline-foreground">
        <Pet id={me.g.id} size={28} />
      </span>
      <b key={me.points} data-points={me.points} className="type-num gl-30 gl-roll leading-none">{me.points}</b>
      <span className="min-w-0 flex-1 truncate text-row font-semibold text-muted-foreground">{n === 1 ? "points tonight" : me.points ? `${ordinal(me.place)} of ${n}` : `points, ${n} playing`}</span>
      {started && !lead.g.you && n > 1 && (
        <span className="flex flex-none items-center gap-1.5 text-body-small font-semibold text-muted-foreground">
          <Pet id={lead.g.id} size={22} />
          {lead.g.name} {lead.points}
        </span>
      )}
      <ChevronDown className="size-4 flex-none text-muted-foreground" aria-hidden />
    </span>
  );
}

/** Nobody else here: whoever's still in, going grey as you say it, and what you've had so far. */
export function Board({ f, marks, at }: { f: NightFile; marks: Said[]; at: number }) {
  const out = marks.filter((m) => m.at <= at && f.tiles.find((t) => t.id === m.tile)?.out).flatMap((m) => m.who);
  const n = f.cast.length;
  const across = n <= 8 ? 4 : 5;
  return (
    <div data-board className="absolute inset-0 overflow-y-auto px-3 pt-3 [scrollbar-width:none]">
      <b className="text-body font-bold">
        {n - out.length} still in
      </b>
      <ul className="mt-2 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${across}, minmax(0,1fr))` }}>
        {f.cast.map((c) => (
          <li key={c.n} className="min-w-0 overflow-hidden rounded-[2px] bg-card text-center">
            <span className="block h-[74px]">
              <Castaway f={f} s={c.s} size="100%" out={out.includes(c.s)} />
            </span>
            <b className={`block truncate px-1 text-detail font-bold leading-[22px] ${out.includes(c.s) ? "text-muted-foreground" : ""}`}>{c.s}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
export { FLOOR, SAID };
