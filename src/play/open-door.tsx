"use client";

// The door with public lobbies (docs/PLAN-guests.md, "The public lobby"; drawn: src/new/dev/board-lab/public-lobby.tsx): your friends' letters and a party
// of your own first; under them every game on tonight, the nearest large. How many are in one's lobby, once somebody is, and never a score.
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { hourOf, type Card } from "./board";
import { CodeBox } from "./code";
import { Cells, Foot, LastNight, Top, What, type Offer } from "./door";
import { lobbyFor, wasIn, type Me } from "./keep";
import { MeRow } from "./me";
import { Bar, Fields, Fit, Halves } from "./parts";
import { Face } from "./pet";
import { TileTeams } from "./team";
import { lobbies, type Lobbies, type Look } from "./room/link";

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
function whenOf(c: Card, now: number, large: boolean): string {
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

/** The nearest game, large. `quiet`: something else on the page is the one thing to do. */
export function LeadGame({ lead, is, now, here, onLobby, quiet = false }: { is: Lobbies | null; now: number; here: boolean; onLobby: (c: Card) => void; lead: Card; quiet?: boolean }) {
  const inLead = is?.games[lead.event];
  const mine = !!lobbyFor(lead.event, now);
  return (
    <button type="button" data-lobby={lead.event} data-here={inLead?.n ?? 0} onClick={() => onLobby(lead)} className="nd-press relative isolate block w-full overflow-hidden rounded-[4px] px-4 pb-3.5 pt-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
      <Halves teams={lead.teams} />
      <span className="flex items-center gap-2 text-row font-bold">
        {lead.mode === "live" && <Dot />}
        {whenOf(lead, now, true)}
        {here && <TileTeams teams={lead.teams} size="sm" className="ml-auto" />}
      </span>
      <b className="type-title mt-1 block leading-none [text-shadow:0_2px_10px_rgba(0,0,0,.35)]">
        <Fit max={38}>{nameOf(lead)}</Fit>
      </b>
      <span className="mt-3 flex min-h-11 items-center justify-between gap-3">
        {inLead ? (
          <span className="flex min-w-0 items-center gap-2">
            <span className="flex -space-x-1">
              {inLead.faces.map(([face, colour], i) => (
                // A narrow phone has the newest four, and how many there are always.
                <span key={i} className={i < inLead.faces.length - 4 ? "max-[374px]:hidden" : ""}>
                  <Face face={face} colour={colour} size={26} />
                </span>
              ))}
            </span>
            <span className="flex flex-none items-baseline gap-1 text-row font-bold">
              <b className="type-num gl-22 leading-none">{inLead.n}</b> here
            </span>
          </span>
        ) : (
          <span className="text-row font-semibold">Bots till somebody comes</span>
        )}
        <span className={`type-caption gl-22 grid h-11 flex-none place-items-center rounded-[3px] px-5 leading-none ${quiet ? "bg-black/35" : "bg-chyron text-chyron-foreground"}`}>{mine ? "Back in" : "Join"}</span>
      </span>
    </button>
  );
}
/** The rest of the day's, two to a line. */
export function RestGames({ rest, is, now, here, onLobby }: { is: Lobbies | null; now: number; here: boolean; onLobby: (c: Card) => void; rest: Card[] }) {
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
                {here && (
                  <span className="flex w-full items-center justify-between gap-2 text-detail font-semibold">
                    <TileTeams teams={c.teams} />
                    {many}
                  </span>
                )}
                <b className="type-caption block w-full leading-none [text-shadow:0_1px_6px_rgba(0,0,0,.5)]">
                  <Fit max={20}>{nameOf(c)}</Fit>
                </b>
                <span className="flex w-full items-baseline justify-between gap-2 text-detail font-semibold">
                  <span className="flex items-center gap-1.5">
                    {c.mode === "live" && <Dot />}
                    {lobbyFor(c.event, now) ? "Back in" : whenOf(c, now, false)}
                  </span>
                  {!here && many}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
  );
}

export function OpenDoor({ me, here = false, last = null, onMe, offer, onPlay, lobbies: is, tonight, onLobby, code, onCode, look, onJoin, onStart }: { me: Me | null; /** Signed in. */ here?: boolean; /** A night that's over, and nobody's kept: back to its last page. */ last?: { teams: string; open: () => void } | null; onMe: (me: Me) => void; offer: Offer | null; onPlay: (c: Card) => void; lobbies: Lobbies | null; /** The nearest first. */ tonight: Card[]; onLobby: (c: Card) => void; code: string; onCode: (x: string) => void; look: Look | null; onJoin: () => void; onStart: () => void; full?: string }) {
  const found = look && "found" in look ? look.found : null;
  const shut = found?.door === "no" && !wasIn(found.code);
  const now = useNowish();
  const [lead, ...rest] = tonight;
  const back = [...(offer?.lead?.mode === "back" ? [offer.lead] : []), ...(offer?.back ?? [])].slice(0, 2);
  return (
    <main data-door={found ? "found" : "code"} data-offer="lobbies" className="relative isolate flex min-h-[100svh] flex-col text-white">
      <span aria-hidden className="absolute inset-x-0 top-0 -z-10 block h-[560px]">
        <span className="absolute inset-0 block transition-opacity duration-300" style={{ opacity: found ? 1 : 0 }}>
          {found && <Fields sides={found.game.teams.map((t) => ({ color: t[1] || null }))} lit="both" />}
        </span>
        <span className="absolute inset-0 block bg-[linear-gradient(180deg,transparent_46%,#06080c)]" />
      </span>
      <Top here={here} />
      <form
        className="px-4 pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (found && !shut) onJoin();
        }}
      >
        <What />
        <CodeBox code={code} onCode={onCode} look={look} />
        <MeRow me={me} onMe={onMe} />
        <div className="mt-2">
          {found && shut ? (
            <Bar disabled title="Not just now" line="Ask them to open it, or join in below" tone="glass" data="join" />
          ) : found ? (
            <Bar type="submit" title="Play" data="join" line={wasIn(found.code) ? "Back to your place" : found.full ? "It’s full, so on your own: the same questions" : found.door === "ask" ? `Asks ${found.host.name} first` : here ? "The night’s kept for you" : "Nothing to sign up for"} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
          ) : (
            <button type="button" data-bar="start-one" onClick={onStart} className="nd-press flex h-[58px] w-full items-center justify-between rounded-[3px] bg-white/[.14] px-3.5 text-left focus-visible:outline-2 focus-visible:outline-white">
              <b className="text-body font-bold">Start a private room</b>
              <ChevronRight className="size-5" aria-hidden />
            </button>
          )}
        </div>
      </form>
      <section data-no-code className="px-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))] pt-6">
        {last && <LastNight {...last} />}
        <h2 className="type-caption gl-26 mb-2.5 leading-none">No code? Join in</h2>
        <LeadGame lead={lead} is={is} now={now} here={here} onLobby={onLobby} />
        <RestGames rest={rest} is={is} now={now} here={here} onLobby={onLobby} />
        {back.length > 0 && <Cells title="Or play one back, on your own" cards={back} onPlay={onPlay} here={here} />}
        <Foot />
      </section>
    </main>
  );
}
