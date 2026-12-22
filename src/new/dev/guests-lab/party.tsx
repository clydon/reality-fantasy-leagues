"use client";

// The way in (docs/design-round/guests-shape.md): your name, the lobby and the start are one page. The field you typed in goes and the count
// takes its place, your animal drops into the crowd, and when the host starts it the two fields part on the game. Local development only.
import { ChevronRight, Link2, Lock, LockOpen, Maximize2, RefreshCw } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { faceUri } from "../../ui/face-art";
import { Pet } from "./pet";
import { Bar, Crowd, Fields, Fit, Whose, useFilm } from "./room";
import type { Guest, Night } from "./night";

export type Way = "name" | "bad" | "account" | "late" | "bare" | "been" | "new" | "lobby" | "said" | "count" | "full" | "slow";

/** How far in someone is, in the films: who's landed, who's said a side. */
function useArrivals(all: Guest[], film: boolean, from: number, every: number) {
  const t = useFilm(film, 60);
  const n = film ? Math.min(all.length, from + Math.floor(t / every)) : all.length;
  return { t, people: useMemo(() => all.slice(0, n), [all, n]) };
}

export function Party({ night, room, way, host = false, film = false, named, code, under }: { night: Night; room: Guest[]; way: Way; /** From the host's chair. */ host?: boolean; film?: boolean; named: boolean; code: string; /** The game, under the fields: what they part on. */ under?: ReactNode }) {
  const { sides } = night;
  const [away, home] = sides;
  const naming = way === "name" || way === "bad" || way === "account" || way === "late" || way === "slow" || way === "bare" || way === "been" || way === "new";
  const you = room.find((g) => g.you)!;
  const others = useMemo(() => room.filter((g) => !g.you), [room]);
  // In the film of arriving, you join a few seconds in; the rest come around you.
  const [joined, setJoined] = useState(!naming);
  const [mine, setMine] = useState<0 | 1 | null>(way === "said" || way === "count" ? you.side : null);
  const { t, people: came } = useArrivals(others, film && (way === "lobby" || naming), Math.min(5, others.length), Math.max(60, 5200 / others.length));
  const here = useMemo(() => (joined ? [you, ...came] : came), [joined, you, came]);
  const said = useMemo(() => {
    if (way === "said" || way === "count") return new Set(room.filter((g, i) => g.you || i % 9 !== 4).map((g) => g.id));
    if (!film) return mine == null ? null : new Set([you.id, ...others.slice(0, Math.floor(others.length * 0.6)).map((g) => g.id)]);
    // Everyone's answer a beat after they land.
    const n = Math.floor(Math.max(0, t - 2600) / Math.max(45, 4200 / others.length));
    const ids = came.slice(0, n).map((g) => g.id);
    return ids.length || mine != null ? new Set(mine != null ? [you.id, ...ids] : ids) : null;
  }, [way, film, mine, t, came, others, room, you.id]);
  const chosen = room.map((g) => (g.you && mine != null ? { ...g, side: mine } : g));
  const [going, setGoing] = useState(way === "count" && !film);
  const s = useFilm(going && film, 50);
  const tick = going ? (film ? 3 - Math.floor(s / 1000) : 3) : null;
  const parted = tick != null && tick <= 0;
  const counts = [0, 1].map((k) => chosen.filter((g) => g.side === k && said?.has(g.id)).length);
  const title = `${away.short} at ${home.short}`;
  const when = way === "late" ? "2nd quarter" : "Kicks off at 4:25";
  return (
    <main data-party={way} className="dark relative isolate flex h-[100svh] min-h-[560px] flex-col overflow-hidden bg-[#06080c] text-white">
      {under && going && <div className="absolute inset-0 z-0">{under}</div>}
      <div className={`absolute inset-0 z-[1] ${parted ? "pointer-events-none" : ""}`}>
        <Fields sides={sides} lit={mine} parted={parted} />
      </div>
      <div className={`relative z-[2] flex min-h-0 flex-1 flex-col px-4 transition-opacity duration-200 ${parted ? "pointer-events-none opacity-0" : ""}`}>
        <div className={`flex items-center justify-between gap-3 pt-3 ${going ? "hidden" : ""}`}>
          <Whose name="Sam" id="g:sam" handle={naming && !joined ? "@samwatches" : undefined} />
          {host && (
            <span className="flex flex-none items-baseline gap-2 text-body-small font-semibold text-white/85">
              Code <b className="type-num gl-26 tracking-[.08em] text-white">{code}</b>
            </span>
          )}
        </div>
        <h1 className={`mt-1 ${going ? "hidden" : ""}`}>
          <span className="type-title block [text-shadow:0_6px_26px_rgba(0,0,0,.45)]">
            <Fit max={64}>{title}</Fit>
          </span>
        </h1>
        {naming && !joined ? (
          <Name way={way} you={you} when={when} here={way === "bare" ? 0 : came.length} onJoin={() => setJoined(true)} />
        ) : tick != null ? (
          <span className="pointer-events-none grid h-[232px] flex-none place-items-center pt-4" aria-live="assertive">
            {tick > 0 && (
              <b key={tick} className={`type-score gl-240 ${film ? "gl-count" : ""}`}>
                {tick}
              </b>
            )}
          </span>
        ) : (
          way === "full" ? null : <p className="mt-3 flex items-baseline gap-3" aria-live="polite">
            <b className={`type-score ${here.length > 99 ? "gl-104" : "gl-120"}`}>{here.length}</b>
            <span className="type-title gl-34">here</span>
          </p>
        )}
        {<Crowd people={way === "bare" ? [] : way === "full" ? others : chosen.filter((g) => here.some((h) => h.id === g.id))} all={room} said={way === "full" ? null : said} named={named} className={`mt-3 min-h-0 flex-1 ${naming && !joined ? "mt-auto max-h-[260px]" : ""}`} />}
        {!naming || joined ? way !== "full" && <Sides night={night} mine={mine} counts={mine != null ? counts : null} quiet={going} onPick={setMine} /> : <span className="block h-6 flex-none" />}
        {way === "full" && <Full n={room.length} />}
        {going && <p className="absolute inset-x-0 bottom-8 text-center text-body font-bold">Everyone starts with 200 points</p>}
        {(!naming || joined) && way !== "full" && (
          <div className={`flex-none pb-[calc(14px+env(safe-area-inset-bottom,0px))] pt-3 ${going ? "invisible" : ""}`}>
            {host ? (
              <HostFoot n={here.length} onStart={() => setGoing(true)} />
            ) : (
              <p className="flex h-11 items-center justify-center gap-2 text-row font-semibold text-white/85">Sam starts it</p>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

/** The one thing asked: a name, with the animal that comes with it. */
function Name({ way, you, when, here, onJoin }: { way: Way; you: Guest; when: string; here: number; onJoin: () => void }) {
  const [pet, setPet] = useState(0);
  const pets = [null, "owl", "otter", "panda", "tiger"];
  const start = way === "bad" ? "Sam the host" : way === "account" ? "Casey" : way === "late" ? "Kit" : way === "new" ? "" : "Theo";
  const [name, setName] = useState(start);
  return (
    <form
      data-name={way}
      className="mt-2"
      onSubmit={(e) => {
        e.preventDefault();
        onJoin();
      }}
    >
      <p className="text-body font-semibold text-white/90">
        {when}{here > 0 && ` · ${here} here`}
      </p>
      <div className="mt-5 flex items-stretch gap-2.5">
        <button type="button" onClick={() => setPet((pet + 1) % pets.length)} aria-label="A different animal" className="nd-press relative flex-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
          {pets[pet] ? (
            // eslint-disable-next-line @next/next/no-img-element -- a drawing the app ships
            <img key={pet} src={faceUri(pets[pet]!)} alt="" className="gl-turn size-16 rounded-[3px] bg-[#8db85e]" />
          ) : (
            <Pet id={way === "account" ? "g:casey" : you.id} name={name} size={64} />
          )}
          {way !== "account" && (
            <span className="absolute -bottom-1.5 -right-1.5 grid size-6 place-items-center rounded-full bg-[#06080c] text-white shadow-[inset_0_0_0_1.5px_rgba(255,255,255,.7)]">
              <RefreshCw className="size-3.5" strokeWidth={2.75} aria-hidden />
            </span>
          )}
        </button>
        <label className={`flex min-w-0 flex-1 flex-col justify-center rounded-[3px] bg-[rgba(6,8,12,.62)] px-3.5 outline-1 -outline-offset-1 focus-within:outline-2 focus-within:outline-white ${way === "bad" ? "outline-live" : "outline-white/50"}`}>
          <span className="text-detail text-white/80">Your name</span>
          <input value={name} placeholder="Quick Owl" onChange={(e) => setName(e.target.value)} maxLength={15} autoComplete="given-name" enterKeyHint="go" className="gl-22 w-full bg-transparent font-bold text-white outline-none placeholder:text-white/45" />
        </label>
      </div>
      {/* This line's place is there from the start: Join never moves under a thumb. */}
      <p role={way === "bad" ? "alert" : undefined} className="flex h-11 items-center gap-x-2.5 text-body-small font-semibold text-white/85">
        {way === "bad" ? (
          <>
            <span className="text-body">Try another name, or use</span>
            <button type="button" onClick={() => setName("Quick Owl")} className="nd-press h-11 text-body font-bold underline underline-offset-4">
              Quick Owl
            </button>
          </>
        ) : way === "account" ? (
          "You’re signed in. Change the name for tonight if you like."
        ) : way === "late" ? (
          "You start with as many points as last place has."
        ) : way === "been" ? (
          "The same owl as last time. Tap it for another."
        ) : way === "new" ? (
          "Type one, or go in as Quick Owl."
        ) : (
          "A nickname’s fine. It’s just for tonight."
        )}
      </p>
      <div>
        <Bar type="submit" title={way === "slow" ? "Getting you in" : "Join"} line={way === "account" ? "As Casey" : way === "late" ? "Straight into the 2nd quarter" : "Nothing to sign up for"} end={way === "slow" ? null : <ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} data="join" />
        {way === "slow" && <i aria-hidden className="mt-[-3px] block h-[3px] overflow-hidden"><i className="block h-full w-1/3 bg-white" /></i>}
      </div>
    </form>
  );
}

/** The warm-up: the two halves of the page are the two answers. Once you've said, how many are on each. */
export function Sides({ night, mine, counts, quiet, onPick, ask = "Who wins? Just a warm-up" }: { ask?: string; night: Night; mine: 0 | 1 | null; counts: number[] | null; quiet: boolean; onPick: (k: 0 | 1) => void }) {
  return (
    <section aria-label="Who wins? Only a warm-up" className="flex-none">
      <b className={`gl-20 mt-3 block text-center transition-opacity duration-200 ${quiet ? "opacity-0" : ""}`}>{mine == null ? ask : "Tonight’s questions work like that"}</b>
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

/** The host's: one yellow, and the three things beside it. */
function HostFoot({ n, onStart }: { n: number; onStart: () => void }) {
  const [locked, setLocked] = useState(false);
  const tool = "nd-press flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 text-body-small font-bold focus-visible:outline-2 focus-visible:outline-white";
  return (
    <>
      <Bar title="Start it" line={`All ${n} go in together`} onClick={onStart} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} data="start" />
      <div className="mt-1.5 flex">
        <button type="button" className={tool}>
          <Link2 className="size-[18px]" aria-hidden />
          Send the link
        </button>
        <button type="button" className={tool}>
          <Maximize2 className="size-[18px]" aria-hidden />
          Show it big
        </button>
        <button type="button" aria-pressed={locked} onClick={() => setLocked(!locked)} className={tool}>
          {locked ? <Lock className="size-[18px]" aria-hidden /> : <LockOpen className="size-[18px]" aria-hidden />}
          {locked ? "Door’s locked" : "Lock the door"}
        </button>
      </div>
    </>
  );
}

/** No room: the same calls, alone, and the door again. */
function Full({ n }: { n: number }) {
  return (
    <div className="flex-none pb-5 pt-5" data-full>
      <h2 className="type-title gl-84">It&rsquo;s full</h2>
      <p className="gl-20 mb-5 mt-3 max-w-[30ch] font-semibold leading-snug">All {n} places are taken. You can play tonight&rsquo;s same calls on your own.</p>
      <Bar title="Play along" line="Nothing to sign up for" end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
      <button type="button" className="nd-press mt-2 h-12 w-full text-row font-bold underline underline-offset-4">
        See if there&rsquo;s a place now
      </button>
    </div>
  );
}
