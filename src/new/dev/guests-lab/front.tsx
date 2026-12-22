"use client";

// The front door (docs/design-round/guests-shape.md, "The door"): gameyourshow.com/play. Your animal, your name, a box for four letters, one
// Play that always works, Start one, and what's on. Then your own room in two taps, or tonight's game with whoever's there. The listings are
// Sunday 2026-12-20's real ones (ESPN, TVmaze); who's in is made up. Local development only.
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, DoorClosed, DoorOpen, Mic, Radio, RefreshCw, Search, Settings2, Users } from "lucide-react";
import { ANIMALS } from "@/lib/faces";
import { PALETTE } from "@/lib/people";
import { colourField } from "../../sports/team-field";
import { faceUri } from "../../ui/face-art";
import { Wordmark } from "../../ui/bars";
import { Sheet } from "../../ui/sheet";
import { Code, Play } from "./play";
import { Pet } from "./pet";
import { Sides } from "./party";
import { Bar, Crowd, Fields, Fit, heightOf, tallest, topOfPile, useFilm, type Piles } from "./room";
import { answersOf, isBot, strangersOf, wear, type Guest, type Night } from "./night";

// ---- what's on, that Sunday at ten past six ----

interface On {
  id: string;
  /** Two teams, or a show. */
  teams?: [name: string, color: string][];
  show?: string;
  art?: string;
  /** "3rd quarter", "8:20 PM", and where. */
  when: string;
  net: string;
  live?: boolean;
  in?: number;
}
const NOW: On[] = [
  { id: "dal-lar", teams: [["Cowboys", "#002a5c"], ["Rams", "#003594"]], when: "3rd quarter", net: "CBS", live: true, in: 38 },
  { id: "den-lv", teams: [["Broncos", "#0a2343"], ["Raiders", "#3c4043"]], when: "3rd quarter", net: "CBS", live: true, in: 21 },
  { id: "utah-cle", teams: [["Jazz", "#4e008e"], ["Cavaliers", "#860038"]], when: "1st quarter", net: "League Pass", live: true, in: 6 },
];
const LATER: On[] = [
  { id: "det-min", teams: [["Lions", "#0076b6"], ["Vikings", "#4f2683"]], when: "8:20 PM", net: "NBC" },
  { id: "potomac", show: "The Real Housewives of Potomac", art: "/test-art/guests/potomac-back.jpg", when: "8 PM", net: "Bravo" },
  { id: "90day", show: "90 Day Fiancé", art: "/test-art/guests/90day-back.jpg", when: "8 PM", net: "TLC" },
  { id: "gilded", show: "The Gilded Age", art: "/test-art/guests/gilded-back.jpg", when: "9 PM", net: "HBO" },
];
const nameOf = (o: On) => (o.teams ? `${o.teams[0][0]} at ${o.teams[1][0]}` : o.show!);

/** One thing that's on, as its own colours or its picture. */
function Picture({ o, dim = false }: { o: On; dim?: boolean }) {
  return (
    <span aria-hidden className={`absolute inset-0 block ${dim ? "opacity-80" : ""}`}>
      {o.teams ? (
        o.teams.map(([n, c], i) => (
          <span key={n} className={`absolute inset-y-0 block ${i ? "left-[calc(50%-9px)] right-0 [clip-path:polygon(18px_0,100%_0,100%_100%,0_100%)]" : "left-0 right-[calc(50%-9px)]"}`} style={{ background: `linear-gradient(${i ? 250 : 110}deg, ${colourField(c, "lit", !i)}, ${colourField(c, "rest", !i)} 90%)` }} />
        ))
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- the lab's local pictures */}
          <img src={o.art} alt="" className="size-full object-cover object-[50%_22%]" />
          <span className="absolute inset-0 block bg-[linear-gradient(90deg,rgba(6,8,12,.86),rgba(6,8,12,.42)_60%,rgba(6,8,12,.78))]" />
        </>
      )}
    </span>
  );
}

// ---- you ----

const SHELF = ["owl", "fox", "tiger", "frog", "penguin", "unicorn", "panda", "octopus", "raccoon", "shark"].map((animal, i) => ({ animal: animal as (typeof ANIMALS)[number], colour: PALETTE[[4, 2, 0, 3, 1, 5, 2, 3, 4, 1][i]].hex as string }));
/** Bone deepens to a brown: a slate for whoever wears it. */
const ground = (c: string) => (c === "#cfc8bb" ? "#7c86a3" : c);

type Where = "door" | "tonight" | "mine" | "now";

/** The whole of it, from the address to playing. */
export function Front({ night, room, film = false, at: first = "door", root = false, quiet = false, typed = "", known = true }: { night: Night; room: Guest[]; film?: boolean; at?: Where; /** gameyourshow.com itself: the same door, the site under it. */ root?: boolean; /** Nothing's on. */ quiet?: boolean; typed?: string; known?: boolean }) {
  const [where, setWhere] = useState<Where>(first);
  const [pet, setPet] = useState(0);
  const [name, setName] = useState(known ? "Theo" : "");
  const look = SHELF[pet % SHELF.length];
  wear(look);
  const called = name.trim() || `Quick ${look.animal[0].toUpperCase()}${look.animal.slice(1)}`;
  if (where === "tonight") return <Tonight onBack={() => setWhere("door")} onPick={() => setWhere("mine")} />;
  if (where === "mine") return <Mine night={night} room={room} name={called} film={film} host />;
  if (where === "now") return <Now night={night} n={38} film={film} />;
  return <Door look={look} pet={pet} name={name} called={called} root={root} quiet={quiet} typed={typed} onPet={() => setPet(pet + 1)} onName={setName} onPlay={() => setWhere(quiet ? "tonight" : "now")} onStart={() => setWhere("tonight")} />;
}

function Door({ look, pet, name, called, root, quiet, typed, onPet, onName, onPlay, onStart }: { look: (typeof SHELF)[number]; pet: number; name: string; called: string; root: boolean; quiet: boolean; typed: string; onPet: () => void; onName: (n: string) => void; onPlay: () => void; onStart: () => void }) {
  const [code, setCode] = useState(typed);
  const top = NOW[0];
  const into = code.length === 4;
  return (
    <main data-door={into ? "code" : quiet ? "quiet" : "open"} className="dark relative flex min-h-[600px] flex-col overflow-hidden bg-[#06080c] text-white" style={{ height: root ? "calc(100svh - 52px)" : "100svh" }}>
      <section className="gl-hue relative flex min-h-0 flex-1 flex-col overflow-hidden" style={{ backgroundColor: colourField(ground(look.colour), "lit") }}>
        <span aria-hidden className="absolute inset-0 bg-[radial-gradient(90%_70%_at_50%_42%,rgba(255,255,255,.22),transparent_70%),linear-gradient(180deg,rgba(6,8,12,.34),transparent_26%,transparent_62%,rgba(6,8,12,.42))]" />
        <header className="relative z-10 flex items-center justify-between px-4 pt-3">
          <span className="block origin-left scale-[.86]">
            <Wordmark />
          </span>
          <button type="button" className="nd-press h-11 text-row font-bold">
            Sign in
          </button>
        </header>
        <button type="button" data-pet={look.animal} onClick={onPet} aria-label={`You're the ${look.animal}. Tap for another`} className="group relative mx-auto min-h-0 w-full flex-1 focus-visible:outline-none">
          {/* eslint-disable-next-line @next/next/no-img-element -- a drawing the app ships */}
          <img key={pet} src={faceUri(look.animal)} alt="" draggable={false} className="gl-door absolute inset-x-0 bottom-0 mx-auto h-full max-h-[300px] w-auto drop-shadow-[0_14px_22px_rgba(6,8,12,.35)] group-focus-visible:outline-2 group-focus-visible:outline-white" />
          <span className="absolute bottom-3 right-4 grid size-11 place-items-center rounded-full bg-[#06080c]/70">
            <RefreshCw className="size-5" strokeWidth={2.5} aria-hidden />
          </span>
        </button>
        <label className="relative block px-4 pb-3 pt-1">
          <span className="sr-only">Your name</span>
          <input value={name} onChange={(e) => onName(e.target.value)} placeholder={called} maxLength={15} autoComplete="given-name" enterKeyHint="go" spellCheck={false} className="gl-name type-title w-full bg-transparent text-center text-white outline-none [text-shadow:0_4px_18px_rgba(6,8,12,.35)]" style={{ fontSize: Math.min(68, Math.floor(350 / (Math.max(4, (name || called).length) * 0.5))) }} />
          <i aria-hidden className="mx-auto mt-1 block h-[3px] w-24 bg-white/70" />
        </label>
      </section>
      <div className="flex-none px-4 pb-[calc(16px+env(safe-area-inset-bottom,0px))] pt-4">
        <div className="flex gap-1.5">
          <label className="flex h-[74px] w-[112px] flex-none flex-col items-center justify-center rounded-[3px] bg-white/[.1] outline-1 -outline-offset-1 outline-white/40 focus-within:outline-2 focus-within:outline-white">
            <span className="text-detail font-semibold text-white/80">Got a code?</span>
            <input data-code-box value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4))} placeholder="ABCD" autoCapitalize="characters" autoComplete="off" spellCheck={false} aria-label="A code, four letters" className="gl-name type-num gl-30 w-full bg-transparent text-center tracking-[.08em] text-white outline-none" />
          </label>
          <div className="min-w-0 flex-1 [&>button]:h-[74px]">
            <Bar title="Play" line={into ? `Straight into ${code}` : quiet ? "Pick what you’re watching" : `${nameOf(top)}, ${top.in} in`} onClick={onPlay} data="play" end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
          </div>
        </div>
        <button type="button" data-bar="start-one" onClick={onStart} className="nd-press mt-1.5 flex h-[58px] w-full items-center justify-between rounded-[3px] bg-white/[.14] px-4 text-left">
          <span>
            <b className="block text-body font-bold leading-tight">Start one for your friends</b>
            <span className="text-body-small text-white/80">You get four letters to give out</span>
          </span>
          <ChevronRight className="size-5" aria-hidden />
        </button>
        <h2 className="mb-2 mt-4 flex items-baseline justify-between text-row font-bold">
          {quiet ? "On later" : "On now"}
          {!quiet && <span className="text-body-small font-semibold text-white/75">With whoever&rsquo;s there</span>}
        </h2>
        <ul className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
          {(quiet ? LATER : NOW).map((o) => (
            <li key={o.id} className="flex-none">
              <button type="button" data-on={o.id} onClick={quiet ? onStart : onPlay} className="nd-press relative isolate flex h-[86px] w-[142px] flex-col justify-end overflow-hidden rounded-[3px] p-2.5 text-left">
                <span className="absolute inset-0 -z-10">
                  <Picture o={o} />
                </span>
                <b className="type-caption gl-20 line-clamp-2 leading-[.95] [text-shadow:0_1px_6px_rgba(0,0,0,.5)]">{nameOf(o)}</b>
                <span className="mt-1 flex items-center gap-1.5 text-detail font-semibold">
                  {o.live && <i aria-hidden className="size-2 rounded-full bg-live" />}
                  {o.live ? `${o.when.replace(" quarter", "")}, ${o.in} in` : o.when}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

// ---- start one: what are you watching? ----

function Tonight({ onBack, onPick }: { onBack: () => void; onPick: () => void }) {
  const strip = (o: On) => (
    <li key={o.id}>
      <button type="button" data-watching={o.id} onClick={onPick} className="nd-press relative isolate flex h-[74px] w-full items-center gap-3 overflow-hidden px-4 text-left">
        <span className="absolute inset-0 -z-10">
          <Picture o={o} />
        </span>
        <b className="type-caption gl-26 min-w-0 flex-1 truncate [text-shadow:0_1px_8px_rgba(0,0,0,.5)]">{nameOf(o).replace(/^The Real Housewives of /, "Housewives of ")}</b>
        <span className="flex-none text-right text-body-small font-semibold leading-tight">
          <span className="flex items-center justify-end gap-1.5">
            {o.live && <i aria-hidden className="size-2 rounded-full bg-live" />}
            {o.when}
          </span>
          <span className="text-white/80">{o.net}</span>
        </span>
      </button>
    </li>
  );
  return (
    <main data-tonight className="dark min-h-[100svh] bg-[#06080c] pb-8 text-white">
      <button type="button" onClick={onBack} className="nd-press flex h-14 items-center gap-1 px-3 text-row font-bold">
        <ChevronLeft className="size-5" aria-hidden />
        Back
      </button>
      <h1 className="type-title px-4">
        <span className="block">
          <Fit max={74}>What are you</Fit>
        </span>
        <span className="block">
          <Fit max={74}>watching?</Fit>
        </span>
      </h1>
      <h2 className="mb-2 mt-6 px-4 text-row font-bold">On now</h2>
      <ul className="flex flex-col gap-[3px]">{NOW.map(strip)}</ul>
      <h2 className="mb-2 mt-6 px-4 text-row font-bold">Later tonight</h2>
      <ul className="flex flex-col gap-[3px]">{LATER.map(strip)}</ul>
      <button type="button" className="nd-press mt-[3px] flex h-[74px] w-full items-center gap-3 bg-white/[.1] px-4 text-left">
        <Search className="size-6 flex-none" aria-hidden />
        <span>
          <b className="block text-body font-bold">Something you saved</b>
          <span className="text-body-small text-white/80">Any show, any episode</span>
        </span>
      </button>
    </main>
  );
}

// ---- your own room: the letters, whoever's come, and the toy ----

const LETTERS = "KQRM";
type SetId = "watching" | "points" | "door" | "talk";
const SETS: { id: SetId; label: string; values: string[] }[] = [
  { id: "watching", label: "Watching", values: ["Together", "Any time"] },
  { id: "points", label: "Points", values: ["On", "Off"] },
  { id: "door", label: "Door", values: ["Open", "Locked"] },
  { id: "talk", label: "Talk", values: ["Off"] },
];

/** The toy, as the films play it: who gets onto whom, and when. */
const CLIMBS: [ms: number, who: number, onto: number][] = [[2600, 4, 2], [3300, 6, 4], [3900, 3, 8], [4600, 9, 3], [5400, 7, 6], [6100, 5, 7], [6900, 10, 5], [7600, 11, 10]];

export function Mine({ night, room, name, film = false, host = false, n, tools = false, changed = false }: { night: Night; room: Guest[]; name: string; film?: boolean; host?: boolean; /** How many are here, where it isn't filmed. */ n?: number; tools?: boolean; changed?: boolean }) {
  const t = useFilm(film, 60);
  const you = room.find((g) => g.you)!;
  const all = useMemo(() => [you, ...room.filter((g) => !g.you)], [room, you]);
  const here = useMemo(() => all.slice(0, film ? Math.min(all.length, 1 + Math.max(0, Math.floor((t - 1500) / 330))) : (n ?? all.length)), [all, film, t, n]);
  const [on, setOn] = useState<Piles>({});
  const [hops, setHops] = useState<Record<string, number>>({});
  const [mine, setMine] = useState<0 | 1 | null>(null);
  // The others say who wins in their own time.
  const said = useMemo(() => {
    const some = film ? here.filter((g, i) => !g.you && t > 5200 + i * 420) : mine != null ? here.filter((g, i) => !g.you && i % 3 !== 1) : [];
    return some.length || mine != null ? new Set([...some.map((g) => g.id), ...(mine != null ? [you.id] : [])]) : null;
  }, [film, here, t, mine, you.id]);
  const placed = useMemo(() => here.map((g) => (g.you && mine != null ? { ...g, side: mine } : g)), [here, mine]);
  const [set, setSet] = useState<Partial<Record<SetId, number>>>(changed ? { watching: 1 } : {});
  const [open, setOpen] = useState(tools);
  const done = useRef(0);
  // The others at play (the film's): each climbs whoever's on top of the pile they tapped.
  useEffect(() => {
    if (!film) return;
    while (done.current < CLIMBS.length && t > CLIMBS[done.current][0]) {
      const [, w, o] = CLIMBS[done.current++];
      const [a, b] = [all[w], all[o]];
      if (a && b && here.includes(a) && here.includes(b)) setOn((m) => climb(m, a.id, b.id));
    }
  }, [film, t, all, here]);
  const tap = (id: string) => (id === you.id ? (setHops((h) => ({ ...h, [id]: (h[id] ?? 0) + 1 })), setOn((m) => off(m, id))) : setOn((m) => climb(m, you.id, id)));
  const high = tallest(on);
  const [away, home] = night.sides;
  return (
    <main data-mine={here.length} className="dark relative isolate flex h-[100svh] min-h-[600px] flex-col overflow-hidden bg-[#06080c] text-white">
      <span className="absolute inset-0 -z-10">
        <Fields sides={night.sides} />
      </span>
      <div className="flex items-center justify-between px-4 pt-3">
        <span className="flex h-11 min-w-0 items-center gap-2.5 text-body font-bold">
          <Pet id={host ? you.id : "g:sam"} size={30} />
          <span className="truncate">{host ? `${name}’s room` : "Sam’s room"}</span>
        </span>
        {host && (
          <button type="button" data-tools onClick={() => setOpen(true)} aria-label="Your room" className="nd-press grid size-11 place-items-center rounded-full bg-[#06080c]/55">
            <Settings2 className="size-5" aria-hidden />
          </button>
        )}
      </div>
      <p className="px-4 text-body font-semibold">
        {away.short} at {home.short}, 3rd quarter
      </p>
      <div className="px-4 pt-3">
        <p className="text-body font-bold text-white/90">gameyourshow.com/</p>
        <Letters />
      </div>
      {/* How it's set, where everyone can see it: the host's to tap. */}
      <ul className="gl-tall mx-4 mt-2 flex overflow-hidden rounded-[4px] bg-[#06080c]/55">
        {SETS.map((s) => {
          const v = s.values[set[s.id] ?? 0];
          const cell = (
            <>
              <span className="block text-detail text-white/75">{s.label}</span>
              <b key={v} className={`block text-body-small font-bold leading-tight ${set[s.id] ? "gl-roll" : ""}`}>
                {v}
              </b>
            </>
          );
          return (
            <li key={s.id} className="min-w-0 flex-1 border-l border-white/12 first:border-l-0">
              {host ? (
                <button type="button" data-set={s.id} onClick={() => (s.values.length > 1 ? setSet({ ...set, [s.id]: ((set[s.id] ?? 0) + 1) % s.values.length }) : setOpen(true))} className="nd-press h-[52px] w-full px-1 text-center">
                  {cell}
                </button>
              ) : (
                <span className="flex h-[52px] flex-col justify-center text-center">{cell}</span>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 flex items-baseline justify-between px-4 text-body font-bold">
        <span>
          <b className="type-num gl-26">{here.length}</b> here
        </span>
        {high > 2 && (
          <span key={high} className="gl-roll" data-high={high}>
            <b className="type-num gl-26">{high}</b> high
          </span>
        )}
        {high <= 2 && here.length > 1 && <span className="text-body-small font-semibold text-white/85">Tap somebody to stand on them</span>}
      </p>
      <Crowd people={placed} all={all} said={said} named={all.length <= 12} on={on} hops={hops} onTap={tap} className="mx-4 mt-1 min-h-0 flex-1" />
      <div className="flex-none px-4">
        <Sides night={night} ask="Who wins from here? Just a warm-up" mine={mine} counts={mine != null ? [0, 1].map((k) => placed.filter((g) => g.side === k && said?.has(g.id)).length) : null} quiet={false} onPick={setMine} />
      </div>
      <div className="flex-none px-4 pb-[calc(16px+env(safe-area-inset-bottom,0px))] pt-3">
        {host ? (
          <Bar title="Start it" line={here.length > 1 ? `All ${here.length} go in together` : "Or wait. They come in as they get here"} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} data="start" />
        ) : (
          <p className="grid h-11 place-items-center text-row font-semibold text-white/85">Sam starts it</p>
        )}
      </div>
      <Tools open={open} onClose={() => setOpen(false)} n={here.length} />
    </main>
  );
}

/** Off whoever you're on; whoever's on you comes down to where you were. */
function off(m: Piles, id: string): Piles {
  const under = m[id];
  const next = { ...m };
  delete next[id];
  for (const k of Object.keys(next)) if (next[k] === id) (under ? (next[k] = under) : delete next[k]);
  return next;
}
/** Up onto the top of the pile somebody's in. */
function climb(m: Piles, id: string, onto: string): Piles {
  const free = off(m, id);
  const top = topOfPile(free, onto);
  return top === id || heightOf(free, top) > 9 ? free : { ...free, [id]: top };
}

/** The four letters, as large as the phone is wide; a tap covers them. */
function Letters() {
  const [hid, setHid] = useState(false);
  return (
    <button type="button" data-letters={hid ? "hidden" : LETTERS} onClick={() => setHid(!hid)} aria-label={hid ? "Show the letters" : `${LETTERS.split("").join(" ")}. Tap to hide them`} className="nd-press block w-full text-left">
      <b className="type-score block tracking-[.02em] [text-shadow:0_6px_26px_rgba(0,0,0,.4)]" style={{ lineHeight: 0.92 }}>
        <Fit max={112}>{hid ? "••••" : LETTERS}</Fit>
      </b>
    </button>
  );
}

/** What a host with no account can do, and what waits for one. */
function Tools({ open, onClose, n }: { open: boolean; onClose: () => void; n: number }) {
  const row = "flex min-h-[60px] w-full items-center gap-3.5 border-t border-border py-2 text-left first:border-t-0";
  const mine = [
    { i: Users, t: `Who’s here, ${n}`, s: "Tap someone to take them out" },
    { i: DoorOpen, t: "Lock the door", s: "Nobody new gets in" },
    { i: DoorClosed, t: "Close the room", s: "For everyone", red: true },
  ];
  const later = [
    { i: Mic, t: "Talking" },
    { i: Radio, t: "Putting it on a stream" },
    { i: Users, t: "More than 25 people" },
  ];
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title="Your room" subtitle="Yours till tonight’s over">
      <div data-tools-sheet>
        {mine.map(({ i: I, t, s, red }) => (
          <button key={t} type="button" className={`nd-press ${row}`}>
            <I className={`size-6 flex-none ${red ? "text-live" : "text-muted-foreground"}`} aria-hidden />
            <span className="min-w-0 flex-1">
              <b className={`block text-body font-bold ${red ? "text-live" : ""}`}>{t}</b>
              <span className="block text-body-small text-muted-foreground">{s}</span>
            </span>
          </button>
        ))}
        <div className="mt-3 rounded-[4px] bg-background px-3.5 pb-3.5 pt-3">
          <b className="block text-body font-bold">Sign in for these</b>
          <ul className="mt-2 flex flex-col gap-2 text-body text-muted-foreground">
            {later.map(({ i: I, t }) => (
              <li key={t} className="flex items-center gap-3">
                <I className="size-5" aria-hidden />
                {t}
              </li>
            ))}
            <li className="flex items-center gap-3">
              <RefreshCw className="size-5" aria-hidden />
              Keeping {LETTERS} for next week
            </li>
          </ul>
          <button type="button" className="nd-press mt-3 h-12 w-full rounded-[3px] text-row font-bold outline-1 -outline-offset-1 outline-edge">
            Sign in
          </button>
        </div>
      </div>
    </Sheet>
  );
}

// ---- on now: tonight's game, with whoever's there ----

/** Straight in, mid-game: everyone there drops onto the field for a moment, then the game, with a question already up. */
export function Now({ night, n, bots = 0, film = false, still = "in" }: { night: Night; n: number; bots?: number; film?: boolean; still?: "landing" | "in" | "table" }) {
  const t = useFilm(film, 60);
  const room = useMemo(() => strangersOf(n, bots), [n, bots]);
  const tonight = useMemo(() => ({ ...night, calls: night.drop ? [night.drop] : night.calls }), [night]);
  const calls = useMemo(() => answersOf(tonight, room), [tonight, room]);
  const come = useMemo(() => (film ? room.slice(0, Math.min(room.length, 6 + Math.floor(t / 24))) : room), [film, t, room]);
  const landing = film ? t < 1900 : still === "landing";
  const phase = film ? (t < 2300 ? "watch" : t < 5600 ? "ask" : t < 7600 ? "mine" : "closed") : "ask";
  return (
    <div data-now={landing ? "landing" : phase} className="dark relative h-[100svh] min-h-[600px] overflow-hidden bg-[#06080c] text-white">
      <Play night={tonight} room={room} calls={calls} k={0} phase={phase as "ask"} strangers />
      {still === "in" && bots > 0 && !film && (
        <p role="status" className="absolute inset-x-3 bottom-[84px] z-30 flex min-h-12 items-center gap-2.5 rounded-[3px] bg-plate px-3.5 py-2 text-row font-semibold leading-snug shadow-[var(--plate-shadow)]">
          <Pet id="bot:0" size={26} />
          It&rsquo;s quiet: {n - 1} other people and {bots} computer players. They go as people come.
        </p>
      )}
      <div className={`absolute inset-0 z-40 ${landing ? "" : "pointer-events-none"}`} aria-hidden={!landing}>
        <Fields sides={night.sides} parted={!landing} />
        <div className={`absolute inset-0 flex flex-col px-4 pb-8 pt-10 transition-opacity duration-200 ${landing ? "" : "opacity-0"}`}>
          <b className="type-title">
            <Fit max={64}>{`${night.sides[0].short} at ${night.sides[1].short}`}</Fit>
          </b>
          <p className="gl-22 mt-3 font-bold">You and {come.filter((g) => !isBot(g.id)).length - 1} others</p>
          <Crowd people={come} all={room} said={null} className="mt-4 min-h-0 flex-1" />
        </div>
      </div>
    </div>
  );
}

// ---- the letters again: before it opens, and once they're done ----

export function Reopens() {
  const who = ["g:you", "g:sam", "g:priya", "g:mo", "g:dee", "g:kit", "g:jo", "g:bea", "g:al"];
  const sides = [
    { id: "14", name: "Los Angeles Rams", short: "Rams", abbr: "LAR", color: "003594", home: false },
    { id: "26", name: "Seattle Seahawks", short: "Seahawks", abbr: "SEA", color: "69be28", home: true },
  ];
  return (
    <main data-reopens className="dark relative isolate flex h-[100svh] min-h-[600px] flex-col overflow-hidden bg-[#06080c] px-4 pb-6 text-white">
      <span className="absolute inset-0 -z-10">
        <Fields sides={sides} />
      </span>
      <div className="flex items-center justify-between pt-3">
        <span className="flex h-11 items-center gap-2.5 text-body font-bold">
          <Pet id="g:sam" size={30} />
          Sam&rsquo;s room
        </span>
        <Code code={LETTERS} big />
      </div>
      <h1 className="type-title mt-1">
        <Fit max={64}>Rams at Seahawks</Fit>
      </h1>
      <p className="mt-3 flex items-baseline gap-2">
        <b className="type-score gl-104">8:15</b>
        <span className="type-title gl-34">PM</span>
      </p>
      <p className="gl-22 mt-1 font-bold">Opens Friday</p>
      <ul className="mt-auto grid grid-cols-5 gap-x-2.5 gap-y-3 text-center text-detail font-semibold">
        {who.map((id, i) => (
          <li key={id}>
            <span className={`block rounded-[3px] [&>span]:!h-auto [&>span]:!w-full [&>span]:aspect-square ${i ? "" : "outline-[2.5px] outline-offset-2 outline-white"}`}>
              <Pet id={id} size={64} />
            </span>
            <span className="mt-1.5 block">{i ? id.slice(2).replace(/^./, (x) => x.toUpperCase()) : "You"}</span>
          </li>
        ))}
      </ul>
      <p className="mb-5 mt-5 text-body font-semibold">9 of you are in. Everyone starts level again.</p>
      <Bar title="Tell somebody" line={`gameyourshow.com/${LETTERS}`} tone="glass" end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
    </main>
  );
}

export function Gone() {
  return (
    <main data-gone className="dark relative flex h-[100svh] min-h-[600px] flex-col bg-[#06080c] px-4 pb-6 text-white">
      <span className="mt-3 block h-11 origin-left scale-[.86]">
        <Wordmark />
      </span>
      <div className="grid flex-1 grid-cols-4 content-center gap-2.5 opacity-40" aria-hidden>
        {["g:sam", "g:priya", "g:mo", "g:dee", "g:kit", "g:jo", "g:bea", "g:al"].map((id) => (
          <span key={id} className="[&>span]:!h-auto [&>span]:!w-full [&>span]:aspect-square">
            <Pet id={id} size={80} />
          </span>
        ))}
      </div>
      <h1 className="type-title gl-64">That one&rsquo;s over</h1>
      <p className="gl-20 mb-6 mt-3 font-semibold leading-snug">KQRM closed when the night did.</p>
      <Bar title="Play what’s on" line="Cowboys at Rams, 38 in" end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
      <button type="button" className="nd-press mt-1.5 h-[58px] w-full rounded-[3px] bg-white/[.14] text-body font-bold">
        Start one for your friends
      </button>
    </main>
  );
}
