"use client";

// The door's public lobbies (docs/PLAN-guests.md, "The public lobby"): whether there are any, asked once a minute while it's open, and today's games that have one, under the first
// (landing/do.tsx). How many are in one's lobby, once somebody is, and never a score.
import { useEffect, useState } from "react";
import { bySport, hourOf, saidOf, type Card } from "./board";
import { lobbyFor } from "./keep";
import { Fit, Halves } from "./parts";
import { TileTeams } from "./team";
import { lobbies, type Lobbies } from "./room/link";
import { leagueName } from "./sports";

const EVERY_MS = 60_000;
/** Not known by now, and the door's as it is without: nothing changes under a thumb after. */
const PATIENCE_MS = 1_500;
/** Whether there are any, and who's in them: null till it's known, and asked again while the door's open. */
export function useLobbies(base: string | null, on: boolean): Lobbies | null {
  const [is, setIs] = useState<Lobbies | null>(null);
  useEffect(() => {
    if (!base || !on) return;
    let live = true;
    const read = () => document.visibilityState === "visible" && void lobbies(base).then((x) => live && setIs((had) => (had && had.on !== x.on ? had : x)));
    const slow = window.setTimeout(() => live && setIs((had) => had ?? { on: false, games: {} }), PATIENCE_MS);
    read();
    const again = window.setInterval(read, EVERY_MS);
    document.addEventListener("visibilitychange", read);
    return () => {
      live = false;
      window.clearTimeout(slow);
      window.clearInterval(again);
      document.removeEventListener("visibilitychange", read);
    };
  }, [base, on]);
  return is;
}

const MIN = 60_000;
/** "Starts in 14 minutes", "8:15 PM", "3rd quarter on CBS". */
export function whenOf(c: Card, now: number, large: boolean): string {
  if (c.mode === "live") return large ? c.when : c.when.replace(/ on .*$/, "");
  const left = Math.ceil((c.starts - now) / MIN);
  if (left <= 0) return large ? "Starting any minute" : "Any minute";
  return large ? (left <= 60 ? `Starts in ${left} minute${left === 1 ? "" : "s"}` : `Starts at ${hourOf(c.starts)}`) : hourOf(c.starts);
}
const nameOf = (c: Card) => c.teams.map((t) => t.name).join(" at ");
const Dot = () => <i aria-hidden className="size-2 flex-none rounded-full bg-live" />;

/** The time, near enough to count minutes by. */
export function useNowish() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

/** The rest of the day's, two to a line. All of them, on a night with several sports, a sport at a time; a few, each says whose it is where that isn't football's. */
export function RestGames({ rest, all = false, ...p }: { is: Lobbies | null; now: number; onLobby: (c: Card) => void; rest: Card[]; all?: boolean }) {
  const sports = bySport(rest);
  if (!all || sports.length < 2) return <Tiles {...p} rest={rest} />;
  return sports.map(([league, cards]) => (
    <section key={league} data-sport-games={league} className="mt-5">
      <h2 className="text-row font-bold">{leagueName(league)}</h2>
      <Tiles {...p} rest={cards} under />
    </section>
  ));
}
function Tiles({ rest, is, now, onLobby, under = false }: { is: Lobbies | null; now: number; onLobby: (c: Card) => void; rest: Card[]; /** Its sport's name is over them. */ under?: boolean }) {
  if (!rest.length) return null;
  return (
      <ul className="mt-1.5 grid grid-cols-2 gap-1.5">
        {rest.map((c, i) => {
          const n = is?.games[c.event]?.n ?? 0;
          const many = n > 0 && (
            <span className="flex flex-none items-baseline gap-1">
              <b className="type-num text-num-row leading-none">{n}</b> here
            </span>
          );
          return (
            <li key={c.event} className={rest.length % 2 && i === rest.length - 1 ? "col-span-2" : ""}>
              <button type="button" data-lobby={c.event} data-here={n} onClick={() => onLobby(c)} className="nd-press relative isolate flex h-full min-h-[66px] w-full flex-col justify-between gap-2 overflow-hidden rounded-[4px] px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                <Halves teams={c.teams} />
                <TileTeams teams={c.teams} league={c.league} />
                <b className="type-caption block w-full leading-none [text-shadow:0_1px_6px_rgba(0,0,0,.5)]">
                  <Fit max={20}>{nameOf(c)}</Fit>
                </b>
                <span className="flex w-full items-baseline justify-between gap-2 text-detail font-semibold">
                  <span className="flex items-center gap-1.5">
                    {c.mode === "live" && <Dot />}
                    {lobbyFor(c.event, now) ? "Back in" : under ? whenOf(c, now, false) : saidOf(c, whenOf(c, now, false))}
                  </span>
                  {many}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
  );
}
