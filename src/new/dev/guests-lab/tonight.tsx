"use client";

// Start a room: what are you watching? (docs/design-round/guests-shape.md, "The door".) Every game on now or within the hour, in every league
// the app reads, then the shows the site carries. A league with a lot on folds after its first few, so it stays one thumb's scroll. Real
// listings (listings.ts). Local development only.
import { useMemo, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { colourField } from "../../sports/team-field";
import { Fit } from "./room";
import { SHOWS, SUNDAY, WEDNESDAY, type Listed } from "./listings";

/** What a room's on: a game, or a show. */
export type Watching = { game: string } | { show: string };

/** One thing that's on, as its own colours or its picture. */
export function Picture({ teams, art }: { teams?: [string, string]; art?: string }) {
  return (
    <span aria-hidden className="absolute inset-0 -z-10 block bg-[#1d2331]">
      {teams?.map((c, i) => <span key={i} className={`absolute inset-y-0 block ${i ? "left-[calc(50%-9px)] right-0 [clip-path:polygon(18px_0,100%_0,100%_100%,0_100%)]" : "left-0 right-[calc(50%-9px)]"}`} style={{ background: `linear-gradient(${i ? 250 : 110}deg, ${colourField(c, "lit", !i)}, ${colourField(c, "rest", !i)} 90%)` }} />)}
      {art && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- the lab's local pictures */}
          <img src={art} alt="" className="size-full object-cover object-[50%_22%]" />
          <span className="absolute inset-0 block bg-[linear-gradient(90deg,rgba(6,8,12,.86),rgba(6,8,12,.42)_60%,rgba(6,8,12,.72))]" />
        </>
      )}
    </span>
  );
}

/** A channel nearly everyone has. */
const BIG = /^(ABC|CBS|Fox|NBC|ESPN|ESPN2|TNT)$/i;
/** One worth naming: not a team's own stream. */
const KNOWN = /^(ABC|CBS|Fox|NBC|ESPN|ESPN2|ESPN+|TNT|CBSSN)$/i;
const Dot = () => <i aria-hidden className="size-2 flex-none rounded-full bg-live" />;

function Game({ g, wide, onPick }: { g: Listed; wide: boolean; onPick: (w: Watching) => void }) {
  const [, id, away, ac, home, hc, when, net, live] = g;
  return (
    <li className={wide ? "col-span-2" : ""}>
      <button type="button" data-watching={id} onClick={() => onPick({ game: id })} className={`nd-press relative isolate flex w-full flex-col justify-end overflow-hidden rounded-[3px] px-3 py-2.5 text-left ${wide ? "h-[74px]" : "h-[84px]"}`}>
        <Picture teams={[ac, hc]} />
        <b className={`type-caption flex-none leading-none [text-shadow:0_1px_6px_rgba(0,0,0,.5)] ${wide ? "gl-26" : "gl-20 line-clamp-2"}`}>{`${away} at ${home}`}</b>
        <span className="mt-1.5 flex min-w-0 items-center gap-1.5 text-detail font-semibold">
          {live && <Dot />}
          <span className="truncate">{KNOWN.test(net) ? `${when}, ${net}` : when}</span>
        </span>
      </button>
    </li>
  );
}

/** One league's games: the first few, and the rest a tap away. */
function League({ name, games, first, onPick }: { name: string; games: Listed[]; first: number; onPick: (w: Watching) => void }) {
  // A college night is dozens: only what the whole country has a channel for, till they're asked for.
  const top = /college b/.test(name) ? games.filter((g) => BIG.test(g[7])).slice(0, 2) : games.slice(0, first);
  const [all, setAll] = useState(games.length <= top.length + 1);
  const shown = all ? games : top;
  return (
    <section data-league={name} className="mt-4 first:mt-0">
      <h3 className="mb-1.5 text-body-small font-bold text-white/80">{name}</h3>
      <ul className="grid grid-cols-2 gap-1.5 empty:hidden">
        {shown.map((g, i) => (
          <Game key={g[1]} g={g} wide={i === 0 && shown.length % 2 === 1} onPick={onPick} />
        ))}
      </ul>
      {!all && (
        <button type="button" data-more={name} onClick={() => setAll(true)} className={`nd-press flex h-11 w-full items-center justify-between ${top.length ? "mt-1.5" : ""} rounded-[3px] bg-white/[.12] px-3 text-body-small font-bold`}>
          {top.length ? `${games.length - top.length} more` : `${games.length} games`}
          <ChevronDown className="size-5" aria-hidden />
        </button>
      )}
    </section>
  );
}

function Show({ name, line, art, onClick }: { name: string; line: string; art?: string; onClick?: () => void }) {
  const inside = (
    <>
      {art && <Picture art={art} />}
      <b className="type-caption gl-26 leading-[.95] [text-shadow:0_1px_8px_rgba(0,0,0,.5)]">{name}</b>
      <span className="mt-1.5 flex items-center justify-between gap-1.5 text-body-small font-semibold">
        {line}
        {onClick && (
          <span className="flex items-center gap-0.5 font-bold">
            Start a room
            <ChevronRight className="size-4" aria-hidden />
          </span>
        )}
      </span>
    </>
  );
  const box = `relative isolate flex w-full flex-col justify-end overflow-hidden text-left ${art ? "h-[92px] rounded-[3px] px-3 py-2.5" : "h-[62px] border-b border-white/15 pb-2.5"}`;
  return <li>{onClick ? <button type="button" data-show={name} onClick={onClick} className={`nd-press ${box}`}>{inside}</button> : <div className={box}>{inside}</div>}</li>;
}

export function Tonight({ onBack, onPick, wednesday = false, typed = "", signed = false }: { onBack: () => void; onPick: (w: Watching) => void; /** Wednesday at 7:20, with Survivor on at 8; else Sunday at 6:10. */ wednesday?: boolean; typed?: string; /** A host with an account may open one for later. */ signed?: boolean }) {
  const [q, setQ] = useState(typed);
  const games = wednesday ? WEDNESDAY : SUNDAY;
  const parts = useMemo(() => [true, false].map((live) => [...Map.groupBy(games.filter((g) => g[8] === live), (g) => g[0])]), [games]);
  const many = games.length > 40;
  const first = many ? 4 : 5;
  const soon = wednesday ? "Tonight at 8 PM, CBS" : null;
  const want = q.trim().toLowerCase();
  const found = SHOWS.filter((s) => s.name.toLowerCase().includes(want));
  const teams = games.filter((g) => `${g[2]} ${g[4]}`.toLowerCase().includes(want));
  const next = (s: (typeof SHOWS)[number]) => (s.next ? `Back ${s.next}, ${s.net}` : "Between seasons");
  return (
    <main data-tonight className="dark min-h-[100svh] bg-[#06080c] pb-[92px] text-white">
      <button type="button" onClick={onBack} className="nd-press flex h-12 items-center gap-1 px-3 text-row font-bold">
        <ChevronLeft className="size-5" aria-hidden />
        Back
      </button>
      {want ? (
        <div className="px-4" data-found={found.length + teams.length}>
          {found.length + teams.length === 0 ? (
            <>
              <h1 className="gl-22 mt-3 font-bold leading-snug">We don&rsquo;t have {q.trim().replace(/^./, (x) => x.toUpperCase())}</h1>
              <p className="mt-1 text-body text-white/85">These are the shows here so far.</p>
              <ul className="mt-4 flex flex-col gap-1.5">
                {SHOWS.map((s) => (
                  <Show key={s.name} name={s.name} art={s.art} line={s.name === "Survivor" && soon ? soon : next(s)} onClick={s.name === "Survivor" && soon ? () => onPick({ show: s.name }) : undefined} />
                ))}
              </ul>
            </>
          ) : (
            <>
              <ul className="mt-2 flex flex-col gap-1.5">
                {found.map((s) => (
                  <Show key={s.name} name={s.name} art={s.art} line={s.name === "Survivor" && soon ? soon : next(s)} onClick={s.name === "Survivor" && soon ? () => onPick({ show: s.name }) : undefined} />
                ))}
              </ul>
              {found.length > 0 && !soon && <p className="mt-3 text-body text-white/85">You can start a room for it from an hour before.</p>}
              {teams.length > 0 && (
                <ul className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {teams.map((g, i) => (
                    <Game key={g[1]} g={g} wide={i === 0 && teams.length % 2 === 1} onPick={onPick} />
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="px-4">
          <h1 className="type-title mb-4 mt-1">
            <Fit max={64}>What are you watching?</Fit>
          </h1>
          {/* One of ours, within the hour, leads: there are only ever a few, and nobody should have to know to search. */}
          {soon && (
            <ul className="mb-6">
              <Show name="Survivor" art={SHOWS[0].art} line={soon} onClick={() => onPick({ show: "Survivor" })} />
            </ul>
          )}
          {parts.map((leagues, i) => (
            <section key={i} className={i ? "mt-7" : ""}>
              <h2 className="gl-20 mb-2.5 flex items-center gap-2 font-bold">
                {!i && <Dot />}
                {i ? "In the next hour" : "On now"}
              </h2>
              {leagues.map(([name, gs]) => (
                <League key={name} name={name} games={gs} first={first} onPick={onPick} />
              ))}
            </section>
          ))}
          <section className="mt-7" data-later={signed}>
            {signed && <h2 className="gl-20 mb-2.5 font-bold">Later tonight</h2>}
            {signed ? (
              <>
                <ul className="grid grid-cols-2 gap-1.5">
                  <Game g={["NFL", "det-min", "Lions", "#0076b6", "Vikings", "#4f2683", "8:20 PM", "NBC", false]} wide onPick={onPick} />
                </ul>
                <p className="mt-2 text-body-small text-white/80">Get the letters now, and give them out before it starts.</p>
              </>
            ) : (
              <button type="button" className="nd-press block w-full rounded-[3px] bg-white/[.12] px-3 py-3 text-left">
                <b className="block text-body font-bold">Sign in for more</b>
                <span className="mt-0.5 block text-body-small text-white/85">Open a room early, or have more than 25 people in it</span>
              </button>
            )}
          </section>
        </div>
      )}
      <div data-find-bar className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-[480px] bg-[linear-gradient(transparent,#06080c_26%)] px-4 pb-[calc(14px+env(safe-area-inset-bottom,0px))] pt-6">
        <label className="flex h-[54px] items-center gap-3 rounded-[3px] bg-[#262d3d] px-4 focus-within:outline-2 focus-within:outline-white">
          <Search className="size-5 flex-none" aria-hidden />
          <input data-find value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a TV show or a team" aria-label="Find a TV show or a team" autoComplete="off" spellCheck={false} className="min-w-0 flex-1 bg-transparent font-semibold text-white outline-none placeholder:text-white/75" style={{ fontSize: 17 }} />
          {q && (
            <button type="button" aria-label="Clear" onClick={() => setQ("")} className="-mr-3 grid size-11 place-items-center">
              <X className="size-5" aria-hidden />
            </button>
          )}
        </label>
      </div>
    </main>
  );
}
