"use client";

// From the front door to playing (docs/design-round/guests-shape.md, "The door"): gameyourshow.com/play (door.tsx), then somebody's room or your
// own (lobby.tsx), or tonight's game with whoever's there; and the letters again next week. Who's playing is made up. Local development only.
import { useMemo, useState, type ReactNode } from "react";
import { ChevronRight, Send } from "lucide-react";
import { Wordmark } from "../../ui/bars";
import { Board, Say, type Script } from "./board";
import { Door } from "./door";
import { Lobby, LETTERS } from "./lobby";
import { Code, Play } from "./play";
import { LAST, Me, quick } from "./me";
import { Pet } from "./pet";
import { Bar, Crowd, Fields, Fit, useFilm } from "./room";
import { answersOf, isBot, roomOf, strangersOf, type Guest, type Night } from "./night";
import { Tonight, type Watching } from "./tonight";

type Where = "door" | "tonight" | "mine" | "theirs" | "now" | "audience";

/** The whole of it, from the address to playing. */
export function Front({ night, room, film = false, at: first = "door", quiet = false, few = false, typed = "", known = true, picking = false, taken = false, under, wednesday = false, find = "", signed = false, waiting = false }: { waiting?: boolean; night: Night; room: Guest[]; film?: boolean; at?: Where; /** Nothing's on. */ quiet?: boolean; /** Three people on the biggest game. */ few?: boolean; typed?: string; known?: boolean; /** The animals, open. */ picking?: boolean; /** A name that won't do. */ taken?: boolean; /** The game, once a host starts it. */ under?: ReactNode; wednesday?: boolean; /** What's typed in Start a room's search. */ find?: string; signed?: boolean }) {
  const [where, setWhere] = useState<Where>(first);
  const [look, setLook] = useState(LAST);
  const [name, setName] = useState(taken ? "Sam the host" : known ? "Theo" : "");
  const [on, setOn] = useState<Watching>({ game: "dal-lar" });
  const called = name.trim() || quick(look);
  if (where === "tonight") return <Tonight wednesday={wednesday} typed={find} signed={signed} onBack={() => setWhere("door")} onPick={(w) => (setOn(w), setWhere("mine"), scrollTo(0, 0))} />;
  if (where === "mine") return <Lobby night={night} room={room} name={called} film={film} host show={"show" in on} under={under} />;
  if (where === "theirs") return <Lobby night={night} room={room} film={film} joining />;
  if (where === "audience") return <Audience night={night} />;
  if (where === "now") return quiet ? <Now night={night} n={1} bots={6} replay /> : <Now night={night} n={38} film={film} />;
  const me = <Me look={look} name={name} onLook={setLook} onName={setName} bad={taken && name === "Sam the host"} open={picking} />;
  return <Door night={night} me={me} quiet={quiet} few={few} typed={typed} waiting={waiting} onJoin={(full) => setWhere(full ? "audience" : "theirs")} onNow={() => setWhere("now")} onStart={() => setWhere("tonight")} />;
}

/** Past a room's limit: its calls, from the same plays, and your own count. The room never hears of you, so there's always a place. */
export function Audience({ night }: { night: Night }) {
  const room = useMemo(() => strangersOf(1), []);
  const tonight = useMemo(() => ({ ...night, calls: night.drop ? [night.drop] : night.calls }), [night]);
  const calls = useMemo(() => answersOf(tonight, room), [tonight, room]);
  return (
    <div data-now="audience" className="dark relative h-[100svh] min-h-[600px] overflow-hidden bg-[#06080c] text-white">
      <Play night={tonight} room={room} calls={calls} k={0} phase="ask" strangers audience />
    </div>
  );
}

/** About a quarter have an account, in a first month. */
const SIGNED = [3, 5, 7, 10, 13, 16, 19, 23, 28, 34, 41, 46];
/** A public room's people: by their animal, and by their name for whoever's signed in. */
export function publicOf(n: number, bots = 0): Guest[] {
  const names = roomOf(n);
  return strangersOf(n, bots).map((g, i) => (SIGNED.includes(i) ? (names[i] ?? g) : g));
}

/** A public room, inside: the field, the call when there is one, and the board. */
export function Public({ night, n, script, at, bots = 0, film = false, asking = false }: { night: Night; n: number; script: Script; /** How far into the plays. */ at: number; bots?: number; film?: boolean; asking?: boolean }) {
  const t = useFilm(film, 80);
  const [mine, setMine] = useState<number | null>(null);
  const room = useMemo(() => publicOf(n, bots), [n, bots]);
  const tonight = useMemo(() => ({ ...night, calls: night.drop ? [night.drop] : night.calls }), [night]);
  const calls = useMemo(() => answersOf(tonight, room), [tonight, room]);
  const still = film && t < 700 ? 101 : at;
  return (
    <div data-public={n} className="dark relative h-[100svh] min-h-[600px] overflow-hidden bg-[#06080c] text-white">
      <Play
        night={tonight}
        room={room}
        calls={calls}
        k={0}
        at={asking ? undefined : still + 1}
        phase={asking ? "ask" : "watch"}
        board={<Board night={night} room={room.filter((g) => !isBot(g.id))} script={script} film={film} mine={mine} />}
        say={<Say onReact={setMine} />}
        note={bots > 0 ? <Quiet n={n} bots={bots} /> : undefined}
      />
    </div>
  );
}
/** Who's here while it's quiet, and which of them are computers. */
function Quiet({ n, bots, replay = false }: { n: number; bots: number; replay?: boolean }) {
  return (
    <p role="status" className="flex flex-none items-center gap-3 border-b border-border px-4 py-3 text-row font-semibold leading-snug">
      <Pet id="bot:0" size={26} />
      {replay ? `Sunday’s game from the start, in about 20 minutes. You and ${bots} computer players` : `${n === 1 ? "Just you so far" : `You and ${n - 1} ${n === 2 ? "other" : "others"}`}, with ${bots} computer players till more people come`}
    </p>
  );
}

// ---- on now: tonight's game, with whoever's there ----

/** Straight in, mid-game: everyone there drops onto the field for a moment, then the game, with a question already up. */
export function Now({ night, n, bots = 0, film = false, replay = false, second = false, still = "in" }: { /** The first room's full. */ second?: boolean; night: Night; n: number; bots?: number; film?: boolean; replay?: boolean; still?: "landing" | "in" | "table" }) {
  const t = useFilm(film, 60);
  const room = useMemo(() => publicOf(n, bots), [n, bots]);
  const tonight = useMemo(() => ({ ...night, calls: night.drop && !replay ? [night.drop] : night.calls }), [night, replay]);
  const calls = useMemo(() => answersOf(tonight, room), [tonight, room]);
  const come = useMemo(() => (film ? room.slice(0, Math.min(room.length, 6 + Math.floor(t / 24))) : room), [film, t, room]);
  const [mine, setMine] = useState<number | null>(null);
  const landing = film ? t < 1900 : still === "landing";
  const phase = film ? (t < 2300 ? "watch" : t < 5600 ? "ask" : t < 7600 ? "mine" : "closed") : "ask";
  return (
    <div data-now={landing ? "landing" : phase} className="dark relative h-[100svh] min-h-[600px] overflow-hidden bg-[#06080c] text-white">
      <Play night={tonight} room={room} calls={calls} k={0} phase={phase as "ask"} strangers replay={replay} note={bots > 0 ? <Quiet n={n} bots={bots} replay={replay} /> : undefined} board={replay || n < 3 ? undefined : <Board night={night} room={room.filter((g) => !isBot(g.id))} script="now" mine={mine} />} say={replay || n < 3 ? undefined : <Say onReact={setMine} />} />
      <div className={`absolute inset-0 z-40 ${landing ? "" : "pointer-events-none"}`} aria-hidden={!landing}>
        <Fields sides={night.sides} parted={!landing} />
        <div className={`absolute inset-0 flex flex-col px-4 pb-8 pt-10 transition-opacity duration-200 ${landing ? "" : "opacity-0"}`}>
          <b className="type-title">
            <Fit max={64}>{`${night.sides[0].short} at ${night.sides[1].short}`}</Fit>
          </b>
          <p className="gl-22 mt-3 font-bold">You and {come.filter((g) => !isBot(g.id)).length - 1} others</p>
          {second && <p className="mt-1 text-body font-semibold text-white/85">The first room&rsquo;s full, so this is a second one.</p>}
          <Crowd people={come} all={room} said={null} cap={56} className="mt-4 min-h-0 flex-1" />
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
      <p className="mb-5 mt-5 text-body font-semibold">9 of you are in. Everyone starts with 200 again.</p>
      <Bar title="Tell somebody" line={`gameyourshow.com/${LETTERS}`} end={<Send className="size-6" aria-hidden />} />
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
      <p className="gl-20 mb-6 mt-3 font-semibold leading-snug">KQRM was for Sunday’s game.</p>
      <Bar title="Play what’s on" line="Cowboys at Rams, 38 playing" end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
      <button type="button" className="nd-press mt-1.5 h-[58px] w-full rounded-[3px] bg-white/[.14] text-body font-bold">
        Start a room for your friends
      </button>
    </main>
  );
}
