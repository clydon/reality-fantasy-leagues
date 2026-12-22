"use client";

// Round 3: my team's game, for every staging. No poster, so two colours and two marks carry it: when the two teams wear nearly the same
// colour (two navies), the home side wears its second. Live, it's the liveliest thing on the page: the score rolls, and the ball rides the
// same line of light the couch stands on for a show. Held (the default for whoever hides scores), it says it's on and never how. And the
// rest of the league, one quiet piece. Dev only.
import { useState, type ReactNode } from "react";
import { ChevronRight, Eye } from "lucide-react";
import { m } from "@/components/motion";
import { NavLink } from "../../../nav";
import { colourField } from "../../../sports/team-field";
import { EASE, Here, Roll, whenWords, type R3, type TeamGame, type TeamSide, type TeamThing } from "./kit";

const rgb = (hex: string) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** Two team colours too close to tell apart at a glance. */
const close = (a: string, b: string) => {
  const [x, y] = [rgb(a), rgb(b)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 90;
};
const bright = (hex: string) => {
  const [r, g, b] = rgb(hex);
  return r * 0.3 + g * 0.59 + b * 0.11 > 200;
};
/** Each side's colour as its field: the home side's second where the two would read as one. */
export function coloursOf(g: TeamGame): [string, string] {
  const home = close(g.away.color, g.home.color) && !bright(g.home.alt) ? g.home.alt : g.home.color;
  return [colourField(`#${g.away.color}`, "lit"), colourField(`#${home}`, "lit")];
}

/** The two fields meeting on Prime Time's lean, under the lights, each wearing its own mark as its cloth. `cloth`: how large that is. */
export function TeamFields({ g, cloth = 0, className = "" }: { g: TeamGame; cloth?: number; className?: string }) {
  const [a, h] = coloursOf(g);
  return (
    <span aria-hidden className={`absolute inset-0 block overflow-hidden ${className}`} style={{ background: `linear-gradient(104deg, ${a} 0%, ${a} 49.8%, ${h} 50%, ${h} 100%)` }}>
      {cloth > 0 &&
        ([g.away, g.home] as const).map((s, i) => (
          <span key={s.id} className="absolute inset-0 block" style={{ clipPath: i ? "polygon(62% 0, 100% 0, 100% 100%, 38% 100%)" : "polygon(0 0, 62% 0, 38% 100%, 0 100%)" }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- the team's mark, as the cloth */}
            <img src={s.logo} alt="" className="absolute max-w-none object-contain opacity-[.13] mix-blend-luminosity" style={{ width: cloth, height: cloth, ...(i ? { right: -cloth * 0.34, bottom: -cloth * 0.12 } : { left: -cloth * 0.34, top: -cloth * 0.12 }) }} />
          </span>
        ))}
      <span className="absolute inset-0 mix-blend-overlay bg-[radial-gradient(70%_46%_at_14%_0%,rgba(255,255,255,.75),transparent),radial-gradient(70%_46%_at_92%_0%,rgba(255,255,255,.7),transparent)]" />
      <span className="absolute inset-0 bg-[linear-gradient(104deg,transparent_49.4%,rgba(255,255,255,.55)_49.9%,transparent_50.6%)]" />
    </span>
  );
}

/** A team's mark at size, with its own shadow on the field. */
export function Mark({ s, size, className = "", style }: { s: TeamSide; size: number; className?: string; style?: React.CSSProperties }) {
  // eslint-disable-next-line @next/next/no-img-element -- the couch's own picture of the team
  return <img src={s.logo} alt="" draggable={false} className={`object-contain ${className}`} style={{ width: size, height: size, filter: "drop-shadow(0 14px 30px rgba(0,0,0,.42))", ...style }} />;
}

const Q = ["", "1st", "2nd", "3rd", "4th", "OT"];

/** Where the ball is, on the couch's own line: the away goal at the left, the home goal at the right. */
export function BallLine({ g, spot, className = "" }: { g: TeamGame; spot: string | null; className?: string }) {
  const hit = /^(?:([A-Z]+) )?(\d+)$/.exec(spot ?? "");
  if (!hit) return null;
  const yd = +hit[2];
  const p = !hit[1] || yd === 50 ? 50 : hit[1] === g.away.abbr ? yd : 100 - yd;
  return (
    <span role="img" aria-label={`Ball on the ${spot}`} className={`relative block h-6 ${className}`}>
      <i className="absolute inset-x-0 top-[11px] h-[2px] rounded-full bg-white/30" />
      {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((x) => (
        <i key={x} className={`absolute w-px bg-white/45 ${x === 50 ? "top-[6px] h-3" : "top-[9px] h-1.5"}`} style={{ left: `${x}%` }} />
      ))}
      <m.i className="absolute left-0 top-0 block w-full" initial={false} animate={{ x: `${p}%` }} transition={{ duration: 0.7, ease: EASE }}>
        <i className="absolute -left-[7px] top-[5px] block size-3.5 rounded-full bg-white shadow-[0_0_14px_rgba(255,255,255,.9)]" />
      </m.i>
    </span>
  );
}

/** The words and figures of a game: the hour and the line before it; the score, the clock and the ball while it's on; held, only that it's on. */
export function TeamSay({ t, now, live, size, held = false, children }: { t: TeamThing; now: number; live: ReturnType<typeof import("./kit").useLive>; size: number; held?: boolean; children?: ReactNode }) {
  const g = t.game;
  const [shown, setShown] = useState(!held);
  if (live && !shown)
    return (
      <span className="block text-center">
        <b className="type-title block" style={{ fontSize: size * 0.56 }}>
          {g.away.name} at {g.home.name}
        </b>
        <span className="mt-2.5 flex items-center justify-center gap-2 type-row">
          <i className="size-2 animate-pulse rounded-full bg-live motion-reduce:animate-none" aria-hidden />
          On now
        </span>
        <button type="button" onClick={() => setShown(true)} className="nd-press mt-3 inline-flex h-11 items-center gap-2 rounded-full bg-[rgba(11,14,21,.55)] px-4 type-button backdrop-blur-md">
          <Eye className="size-4" aria-hidden />
          Show the score
        </button>
        {children}
      </span>
    );
  if (live)
    return (
      <span className="block">
        <span className="grid grid-cols-[1fr_auto_1fr] items-center type-score [text-shadow:0_6px_30px_rgba(0,0,0,.35)]" style={{ fontSize: size }}>
          <Roll n={live.away} className="justify-self-center" />
          <span className="type-row font-bold not-italic" style={{ fontStretch: "100%", letterSpacing: 0, fontSize: 15 }}>
            <span className="flex flex-col items-center gap-1 text-center">
              <i className="size-2 animate-pulse rounded-full bg-live motion-reduce:animate-none" aria-hidden />
              {live.clock}
              <span className="font-normal text-white/85">{Q[live.q]}</span>
            </span>
          </span>
          <Roll n={live.home} className="justify-self-center" />
        </span>
        <BallLine g={g} spot={live.spot} className="mt-3" />
        {children}
      </span>
    );
  return (
    <span className="block text-center">
      {/* A poster's two lines where there's room; one in a scene. */}
      <b className="type-title block [text-shadow:0_6px_30px_rgba(0,0,0,.45)]" style={{ fontSize: size > 80 ? 70 : size * 0.56, lineHeight: size > 80 ? 0.84 : undefined }}>
        {g.away.name} at{size > 80 ? <br /> : " "}
        {g.home.name}
      </b>
      <span className="mt-2.5 block type-row">
        {whenWords(t.at, now)} <span className="font-normal text-white/85">· {g.line}</span>
      </span>
      {children}
    </span>
  );
}

/** The rest of the league: one line, and while games are on, a low row of who's playing under it. The scores are a tap away. */
export function League({ r, className = "" }: { r: R3; className?: string }) {
  const l = r.league;
  if (!l) return null;
  return (
    <NavLink href="/league/football/nfl/schedule" data-r3-league={l.on} className={`nd-press block px-4 py-3 ${className}`}>
      <span className="flex min-h-6 items-center gap-2.5 type-row">
        {l.on > 0 && <i className="size-2 flex-none animate-pulse rounded-full bg-live motion-reduce:animate-none" aria-hidden />}
        <b>
          {l.name} {l.week}
        </b>
        <span className="font-normal text-muted-foreground">{l.on ? `${l.on} more on now` : l.next}</span>
        <ChevronRight className="ml-auto size-4 text-muted-foreground" aria-hidden />
      </span>
      {l.on > 0 && l.scores && (
        <span className="mt-2.5 flex gap-1.5" aria-hidden>
          {l.scores.slice(0, 6).map((g) => (
            <span key={g.name} className="flex h-9 min-w-0 flex-1 flex-col overflow-hidden rounded-[2px]">
              {[...g.teams].reverse().map((x) => (
                <span key={x.abbr} className="grid flex-1 place-items-center type-kicker text-white" style={{ background: colourField(`#${x.color}`, "rest", true) }}>
                  {x.abbr}
                </span>
              ))}
            </span>
          ))}
        </span>
      )}
    </NavLink>
  );
}

/** For someone who follows no team: the person, and nothing of the game. */
export function Away({ r, className = "" }: { r: R3; className?: string }) {
  if (!r.away.length) return null;
  return (
    <p data-r3-away={r.away.length} className={`px-4 ${className}`}>
      {r.away.map((x) => (
        <Here key={x.id} here={[x]} word={`is watching ${x.what}`} />
      ))}
    </p>
  );
}
