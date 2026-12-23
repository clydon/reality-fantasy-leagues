"use client";

// The lobby (docs/design-round/guests-shape.md, "The door"): one page for everyone in a room before it starts, the host's and a guest's. The
// letters, whoever's come standing on the two teams' fields, the warm-up, and something to do while they wait: climb on each other. When the
// host starts it the fields part on the game. Local development only.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, ChevronsUpDown, DoorClosed, Eye, EyeOff, Layers2, RefreshCw, Settings2, Users } from "lucide-react";
import { Sheet } from "../../ui/sheet";
import { Pet } from "./pet";
import { Bar, Crowd, Fields, Fit, heightOf, tallest, topOfPile, useFilm, type Piles } from "./room";
import { SAID, TILE, type GameId } from "./games";
import { LobbyPeople, Person } from "./people";
import { How, JOIN, Playing } from "./playing";
import type { Guest, Night } from "./night";

export const LETTERS = "KQRM";
type SetId = "watching" | "door";
const SETS: { id: SetId; label: string; values: string[]; /** Only a show's: a live game is watched live. */ show?: boolean }[] = [
  { id: "watching", label: "Watching", values: ["Together", "Any time"], show: true },
  { id: "door", label: "New people", values: JOIN.map((x) => x[1]) },
];

/** A show's warm-up has two answers, where a game's has two teams. */
const YESNO = ["Yes", "No"].map((x, i) => ({ id: x, name: x, short: x, abbr: x, color: "3c4043", home: !!i }));
/** The toy, as the films play it: who gets onto whom, and when. */
const CLIMBS: [ms: number, who: number, onto: number][] = [[2600, 4, 2], [3300, 6, 4], [3900, 3, 8], [4600, 9, 3], [5400, 7, 6], [6100, 5, 7], [6900, 10, 9], [7600, 11, 10]];

export function Lobby({ night, room, name = "Sam", film = false, host = false, n, tools = false, changed = false, far = false, show = false, pre = false, answered = false, counting = false, joining = false, under, game: first = "calls", picking = null, people = false, keys = false, onStart }: { /** What the host's added to the calls. */ game?: GameId; /** Opened on what to play, or on making a season of it. */ picking?: "game" | "season" | "how" | null; /** Opened on who's here. */ people?: boolean; /** The host's gone and it's yours to start. */ keys?: boolean; /** What starts, once it's counted down. */ onStart?: (g: GameId) => void;  /** Somebody who's just put the letters in: the rest are here already. */ joining?: boolean; /** Before kickoff. */ pre?: boolean; /** Nearly everyone's said a side. */ answered?: boolean; /** The host's just started it. */ counting?: boolean; /** The game, under the fields: what they part on. */ under?: ReactNode; night: Night; room: Guest[]; name?: string; film?: boolean; host?: boolean; /** How many are here, where it isn't filmed. */ n?: number; tools?: boolean; changed?: boolean; /** A game nobody's asking who'll win. */ far?: boolean; /** Survivor, that Wednesday, for a game. */ show?: boolean }) {
  const t = useFilm(film, 60);
  const you = room.find((g) => g.you)!;
  const [taken, setTaken] = useState<string[]>(keys ? ["g:sam"] : []);
  const all = useMemo(() => [you, ...room.filter((g) => !g.you)], [room, you]);
  // In the films people come in over four seconds, however many; a guest walks into a room that has some already.
  const crowd = all.length > 12;
  const here = useMemo(() => all.slice(0, film && !pre && !joining ? Math.min(all.length, (host ? 1 : 5) + Math.max(0, Math.floor((t - (host ? 1500 : 500)) / Math.min(330, 4200 / all.length)))) : (n ?? all.length)).filter((g) => !taken.includes(g.id)), [all, film, pre, joining, host, t, n, taken]);
  const [on, setOn] = useState<Piles>({});
  const [hops, setHops] = useState<Record<string, number>>({});
  const [mine, setMine] = useState<0 | 1 | null>(answered ? you.side : null);
  // The others say who wins in their own time.
  const said = useMemo(() => {
    const piled = new Set(Object.entries(on).flat());
    if (answered) return new Set(here.filter((g, i) => g.you || i % 9 !== 4).map((g) => g.id));
    const some = film ? here.filter((g, i) => !g.you && t > (crowd ? 2400 : 5200) + i * Math.min(420, 4200 / all.length)) : mine != null ? here.filter((g, i) => !g.you && i % 3 !== 1) : [];
    return some.length || mine != null ? new Set([...some.map((g) => g.id).filter((id) => !piled.has(id)), ...(mine != null ? [you.id] : [])]) : null;
  }, [answered, film, crowd, all.length, here, t, mine, you.id, on]);
  const placed = useMemo(() => here.map((g) => (g.you && mine != null ? { ...g, side: mine } : g)), [here, mine]);
  const [set, setSet] = useState<Partial<Record<SetId, number>>>(changed ? { watching: 1 } : {});
  const [open, setOpen] = useState(tools);
  const [game, setGame] = useState<GameId>(first);
  const [sheet, setSheet] = useState<"game" | "season" | "how" | "people" | null>(people ? "people" : picking);
  const [one, setOne] = useState<Guest | null>(null);
  const done = useRef(0);
  // The others at play (the film's): each climbs whoever's on top of the pile they tapped.
  useEffect(() => {
    if (!film || crowd || pre) return;
    while (done.current < CLIMBS.length && t > CLIMBS[done.current][0]) {
      const [, w, o] = CLIMBS[done.current++];
      const [a, b] = [all[w], all[o]];
      if (a && b && here.includes(a) && here.includes(b)) setOn((m) => climb(m, a.id, b.id));
    }
  }, [film, crowd, pre, t, all, here]);
  // The host's yellow: three, two, one, and the two fields part on the game.
  const [going, setGoing] = useState(counting);
  const s = useFilm(going && film, 50);
  const tick = going ? (film ? 3 - Math.floor(s / 1000) : 3) : null;
  const parted = tick != null && tick <= 0;
  useEffect(() => {
    if (!parted || !onStart) return;
    const id = setTimeout(() => onStart(game), 700);
    return () => clearTimeout(id);
  }, [parted, onStart, game]);
  const hide = going ? "invisible" : "";
  // Once you've said a side, only that side's people: where someone stands is what they said.
  const near = (id: string) => mine == null || (!!said?.has(id) && placed.find((g) => g.id === id)?.side === mine);
  const tap = (id: string) => (id === you.id || !near(id) ? (setHops((h) => ({ ...h, [you.id]: (h[you.id] ?? 0) + 1 })), setOn((m) => off(m, you.id))) : setOn((m) => climb(m, you.id, id)));
  const pick = (k: 0 | 1) => (setMine(k), setOn((m) => off(m, you.id)));
  const high = tallest(on);
  const [away, home] = night.sides;
  const at = night.plays[night.drop?.i ?? 0];
  const own = !!set.watching;
  const scores = far ? [38, 3] : [away, home].map((s) => at.score[s.id] ?? 0);
  // Who wins is a question while it's within two touchdowns; past that, who scores next still is.
  const ask = Math.abs(scores[0] - scores[1]) <= 16 ? "Who wins? Just a warm-up" : "Who scores next? Just a warm-up";
  const strip = <Strip sets={SETS.filter((x) => show || !x.show)} set={set} onSet={(id, of) => setSet({ ...set, [id]: ((set[id] ?? 0) + 1) % of })} game={game} onGame={() => setSheet("game")} />;
  const runs = host || keys;
  return (
    <main data-mine={here.length} className="dark relative isolate flex h-[100svh] min-h-[600px] flex-col overflow-hidden bg-[#06080c] text-white">
      {under && going && <div className="absolute inset-0 -z-20">{under}</div>}
      <span className="absolute inset-0 -z-10">
        {show ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- the lab's local pictures */}
            <img src="/test-art/guests/survivor-back.jpg" alt="" className="size-full object-cover object-[52%_0%]" />
            <span className="absolute inset-0 block bg-[linear-gradient(180deg,rgba(6,8,12,.62),rgba(6,8,12,.34)_40%,rgba(6,8,12,.86)_84%)]" />
          </>
        ) : (
          <Fields sides={night.sides} lit={mine} parted={parted} />
        )}
      </span>
      {tick != null && tick > 0 && (
        <span className="pointer-events-none absolute inset-x-0 top-8 grid h-[232px] place-items-center" aria-live="assertive">
          <b key={tick} className={`type-score gl-240 ${film ? "gl-count" : ""}`}>
            {tick}
          </b>
        </span>
      )}
      <div className={`flex min-h-0 flex-1 flex-col transition-opacity duration-200 ${parted ? "pointer-events-none opacity-0" : ""}`}>
      <div className={`flex items-center justify-between px-4 pt-3 ${hide}`}>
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
      <p className={`px-4 text-body font-semibold ${hide}`}>
        {pre ? `${away.short} at ${home.short}, 4:25 PM` : show ? (own ? "Survivor, each at your own pace" : "Survivor, starts at 8") : `${away.short} at ${home.short}, ${far ? "4th" : "3rd"} quarter`}
      </p>
      <div className={`px-4 pt-3 ${hide}`}>
        <Letters />
      </div>
      {host ? (
        <div className={`mx-4 mt-2 ${hide}`}>{strip}</div>
      ) : (
        <button type="button" data-tonight-is={game} onClick={() => setSheet("how")} className={`nd-press mx-4 mt-1.5 flex h-11 items-center justify-between gap-3 border-y border-white/25 text-left ${hide}`}>
          <b key={game} className="gl-roll text-body font-bold">{SAID[game]}</b>
          <span className="flex-none text-body-small font-bold underline underline-offset-4">How it works</span>
        </button>
      )}
      <div className={`mt-3 flex items-baseline justify-between px-4 text-body font-bold ${hide}`}>
        <button type="button" data-people-open onClick={() => setSheet("people")} className="nd-press relative flex items-baseline gap-1.5 after:absolute after:-inset-x-2 after:-inset-y-2.5 after:content-['']">
          <b className="type-num gl-26">{here.length}</b> here
          <ChevronDown className="size-4 self-center" strokeWidth={2.75} aria-hidden />
        </button>
        {high > 2 && (
          <span key={high} className="gl-roll" data-high={high}>
            <b className="type-num gl-26">{high}</b> high{high >= TALL && ", all the way up"}
          </span>
        )}
        {high <= 2 && here.length > 1 && <span className="text-body-small font-semibold text-white/85">Tap an animal to climb on it</span>}
      </div>
      <Crowd people={placed} all={all} said={said} named={!crowd} on={on} hops={hops} onTap={tap} className="mx-4 mt-1 min-h-0 flex-1" />
      <div className="flex-none px-4">
        <Sides night={show ? { ...night, sides: YESNO } : night} ask={show ? "Anyone play an idol tonight?" : ask} mine={mine} counts={mine != null ? [0, 1].map((k) => placed.filter((g) => g.side === k && said?.has(g.id)).length) : null} quiet={going} onPick={pick} />
      </div>
      {going && <p className="absolute inset-x-0 bottom-8 text-center text-body font-bold">{game === "blind" ? "Pick 3 in secret. You get two minutes" : game === "turns" ? "One at a time. Twenty seconds each" : "Everyone starts with 200 points"}</p>}
      <div className={`flex-none px-4 pb-[calc(16px+env(safe-area-inset-bottom,0px))] pt-3 ${hide}`}>
        {keys && (
          <p role="status" className="mb-2.5 text-center text-body font-bold">
            Sam&rsquo;s lost connection, so you can start it
          </p>
        )}
        {runs ? (
          // Both keep their places: the yellow goes to Start it once somebody's come.
          <div className="flex gap-1.5">
            <div className="w-[132px] flex-none">
              <Bar title="Send it" line="To friends" tone={here.length > 1 ? "glass" : "must"} data="send" />
            </div>
            <div className="min-w-0 flex-1">
              <Bar title="Start it" line={show ? "When it’s on" : here.length > 1 ? (game === "calls" ? `All ${here.length} go in together` : `${TILE[game]}, all ${here.length}`) : "Just you so far"} onClick={() => setGoing(true)} tone={here.length > 1 ? "must" : "glass"} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} data="start" />
            </div>
          </div>
        ) : own ? (
          <Bar title="Start" line="Whenever you like" end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} data="start" />
        ) : (
          <p className="grid h-11 place-items-center text-row font-semibold text-white/85">You&rsquo;re in. Sam starts it</p>
        )}
      </div>
      </div>
      <Tools open={open} onClose={() => setOpen(false)} n={here.length} onPeople={() => (setOpen(false), setSheet("people"))} />
      {host && <Playing open={sheet === "game" || sheet === "season"} season={sheet === "season"} onClose={() => setSheet(null)} night={night} n={here.length} value={game} onPick={setGame} begun={!pre && !show} show={show} />}
      <How open={sheet === "how"} onClose={() => setSheet(null)} night={night} n={here.length} game={game} />
      <LobbyPeople open={sheet === "people"} onClose={() => setSheet(null)} room={here} host={host} onOne={(g) => (setSheet(null), setOne(g))} />
      {one && <Person g={one} line="Waiting for it to start" here={here.length} host={host} onClose={() => setOne(null)} onOut={() => (setTaken((x) => [...x, one.id]), setOne(null))} />}
    </main>
  );
}

/** How it's set: the host's alone. What's played opens its list, the rest turn over. What a guest needs of it is in the line under the room's name. */
function Strip({ sets, set, onSet, game, onGame }: { game: GameId; onGame: () => void; sets: typeof SETS; set: Partial<Record<SetId, number>>; onSet: (id: SetId, of: number) => void }) {
  return (
    <div className="flex gap-1.5">
      <button type="button" data-set="game" onClick={onGame} className={`nd-press flex h-[52px] min-w-0 items-center justify-between gap-1 rounded-[3px] bg-white/[.16] pl-3 pr-2 text-left ${sets.length > 1 ? "flex-[1.15]" : "flex-[1.35]"}`}>
        <span className="min-w-0">
          <span className="block text-detail text-white/80">Playing</span>
          <b key={game} className="gl-roll block truncate text-body-small font-bold leading-tight">
            {TILE[game]}
          </b>
        </span>
        <ChevronDown className="size-4 flex-none text-white/80" aria-hidden />
      </button>
      {sets.map((s) => {
        const v = s.values[set[s.id] ?? 0];
        return (
          <button key={s.id} type="button" data-set={s.id} onClick={() => onSet(s.id, s.values.length)} className="nd-press flex h-[52px] min-w-0 flex-1 items-center justify-between gap-1 rounded-[3px] bg-white/[.16] pl-3 pr-2 text-left">
            <span className="min-w-0">
              <span className="block text-detail text-white/80">{s.label}</span>
              <b key={v} className="gl-roll block text-body-small font-bold leading-tight">
                {v}
              </b>
            </span>
            <ChevronsUpDown className="size-4 flex-none text-white/80" aria-hidden />
          </button>
        );
      })}
    </div>
  );
}

/** Off whoever you're on; whoever's on you comes down to where you were. */
function off(m: Piles, id: string): Piles {
  const under = m[id];
  const next = { ...m };
  delete next[id];
  for (const k of Object.keys(next)) 
    if (next[k] === id) {
      if (under) next[k] = under;
      else delete next[k];
    }
  return next;
}
/** As tall as a pile gets. */
const TALL = 5;
/** Up onto the top of the pile somebody's in, while there's room on it. */
function climb(m: Piles, id: string, onto: string): Piles {
  const free = off(m, id);
  const top = topOfPile(free, onto);
  return top === id || heightOf(free, top) >= TALL - 1 ? free : { ...free, [id]: top };
}

/** Where to go and what to put in, in the words you'd say it in; the letters as large as the phone is wide. A tap covers them. */
function Letters() {
  const [hid, setHid] = useState(false);
  return (
    <button type="button" data-letters={hid ? "hidden" : LETTERS} onClick={() => setHid(!hid)} aria-label={hid ? "Show the letters" : `${LETTERS.split("").join(" ")}. Tap to hide them`} className="nd-press block w-full text-left">
      <span className="flex items-center justify-between text-body font-bold text-white/90">
        Go to gameyourshow.com/play and enter
        {hid ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
      </span>
      <b className="type-score block tracking-[.02em] [text-shadow:0_6px_26px_rgba(0,0,0,.4)]" style={{ lineHeight: 0.92 }}>
        <Fit max={112}>{hid ? "••••" : LETTERS}</Fit>
      </b>
    </button>
  );
}

/** What a host with no account can do, and what waits for one. */
function Tools({ open, onClose, n, onPeople }: { open: boolean; onClose: () => void; n: number; onPeople: () => void }) {
  const row = "flex min-h-[60px] w-full items-center gap-3.5 border-t border-border py-2 text-left first:border-t-0";
  const mine = [
    { i: Users, t: `Who’s here, ${n}`, s: "Tap someone to remove them", go: onPeople },
    { i: Layers2, t: "Climbing’s on", s: "Tap to stop it" },
    { i: DoorClosed, t: "Close the room", s: "For everyone", red: true },
  ];
  const later = [
    { i: Users, t: "More than 25 people" },
  ];
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title="Your room" subtitle="Yours till tonight’s over">
      <div data-tools-sheet>
        {mine.map(({ i: I, t, s, red, go }) => (
          <button key={t} type="button" onClick={go} className={`nd-press ${row}`}>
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

/** The warm-up: the two halves of the page are the two answers. Once you've said, how many are on each. */
export function Sides({ night, mine, counts, quiet, onPick, ask = "Who wins? Just a warm-up" }: { ask?: string; night: Night; mine: 0 | 1 | null; counts: number[] | null; quiet: boolean; onPick: (k: 0 | 1) => void }) {
  return (
    <section aria-label="Who wins? Only a warm-up" className="flex-none">
      <b data-warm-up className={`gl-20 mt-3 block text-center transition-opacity duration-200 ${quiet ? "opacity-0" : ""}`}>{mine == null ? ask : "Tonight’s questions work like that"}</b>
      <div role="group" className="mt-2.5 flex">
        {night.sides.map((s, i) => {
          const on = mine === i;
          const cut = i ? "polygon(14px 0,100% 0,100% 100%,0 100%)" : "polygon(0 0,100% 0,calc(100% - 14px) 100%,0 100%)";
          return (
            <button key={s.id} type="button" data-side={s.abbr} aria-pressed={on} onClick={() => onPick(i as 0 | 1)} style={{ clipPath: cut, background: on ? "rgba(255,255,255,.2)" : "rgba(6,8,12,.56)" }} className={`nd-press relative flex h-[70px] min-w-0 flex-1 items-center gap-2 focus-visible:outline-none ${i ? "-ml-[11px] justify-end pl-7 pr-4" : "pl-4 pr-6"}`}>
              <span aria-hidden className={`absolute inset-x-0 top-0 block ${on ? "h-[3px] bg-white" : "h-px bg-white/45"}`} />
              {i === 1 && counts && <b className="type-num gl-26 gl-roll mr-auto">{counts[i]}</b>}
              <span className="type-caption gl-26 truncate">{s.short}</span>
              {i === 0 && counts && <b className="type-num gl-26 gl-roll ml-auto">{counts[i]}</b>}
            </button>
          );
        })}
      </div>
    </section>
  );
}
