"use client";

// What there is to do at the door (landing.tsx): a friend's four letters and who they lead to, a private room, the nearest game, and the rest of what there is. All of it
// says what's so just now: public rooms to join, or full, or none; a game on, one to come, or only ones that are over; no signal.
import { useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ChevronRight, X } from "lucide-react";
import { bySport, hourOf, saidOf, type Card } from "../board";
import { leagueName } from "../sports";
import { COMPUTERS } from "../computers";
import { Cells, LastNight, type Offer } from "../door";
import { lobbyFor, lobbyWith, wasIn, type Me } from "../keep";
import type { liveSaid } from "../live-said";
import { MeRow } from "../me";
import { RestGames } from "../open-door";
import { Bar, Fields, Fit, Halves } from "../parts";
import { Face } from "../pet";
import type { Back } from "../../lib/rejoin";
import type { NextShow } from "../../lib/game/on-next";
import { ShowsNext } from "./shows-next";
import { faceOf, type Lobbies, type Look } from "../room/link";

export interface DoorProps {
  me: Me | null;
  here?: boolean;
  last?: { teams: string; open: () => void } | null;
  onMe: (me: Me) => void;
  /** What ESPN has on and coming: null while it's being asked. */
  list: Parameters<typeof liveSaid>[0];
  /** What of it leads: null while it's being asked. */
  offer: Offer | null;
  onPlay: (c: Card) => void;
  /** Whether there are any rooms: with them shut there's playing alone, and nothing about a friend. */
  rooms: boolean;
  lobbies: Lobbies | null;
  /** Public rooms are used up for the day: when there are more. */
  full?: string;
  tonight: Card[] | null;
  onLobby: (c: Card) => void;
  code: string;
  onCode: (x: string) => void;
  look: Look | null;
  onJoin: () => void;
  onStart: () => void;
  /** The lobby or room this phone was just in, and in the middle of (lib/rejoin.ts). None where they're being shown its letters already. */
  backs?: Back[];
  onBack?: (b: Back) => void;
}
const nameOf = (c: Card) => c.teams.map((t) => t.name).join(" at ");

// ---------- the letters ----------

const WHY = {
  none: ["Nobody’s there", "Check the letters"],
  wait: ["Not so fast", "Try in a minute"],
  "full-day": ["Full for today", "Play alone below"],
  signal: ["No signal", "It looks again"],
  over: ["That one’s over", "See what’s on"],
} as const;
/** The room these letters are, when there's one that lets this phone in. */
const roomOf = (look: Look | null) => (look && "found" in look ? look.found : null);
/** The public one they are. */
const openOf = (look: Look | null) => (look && "open" in look && !look.open.over ? look.open : null);
const wasInOpen = (letters: string) => !!lobbyWith(letters, Date.now());
const whyOf = (look: Look | null) => (look && "why" in look ? look.why : look && "open" in look && look.open.over ? "over" : null);
const shutOf = (look: Look | null) => ((f) => f?.door === "no" && !wasIn(f.code))(roomOf(look));

/** Four letters: one field, drawn as four. What it found is said where the phones are (`Theirs`); what's wrong with it, here. */
export function Letters({ p, tall = 54 }: { p: DoorProps; tall?: number }) {
  const { code, onCode, look } = p;
  const [on, setOn] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  const is = whyOf(look);
  const why = is ? WHY[is] : null;
  const bad = is === "none";
  return (
    <div className="flex items-center gap-3">
      {/* (On a narrow phone the four letters, once they're in, have the whole line.) */}
      <span role="status" data-found={is ?? ""} className={`w-[118px] flex-none leading-[1.12] ${code.length === 4 && !why ? "max-[374px]:sr-only" : ""}`}>
        <b className="block text-row font-bold">{why ? why[0] : "Got a code?"}</b>
        <span className="text-body-small text-white/85">{why ? why[1] : "Four letters"}</span>
      </span>
      <label className="relative grid min-w-0 flex-1 grid-cols-4 gap-1.5">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} aria-hidden className={`grid place-items-center rounded-[3px] bg-[rgba(18,23,34,.9)] ${bad ? "shadow-[inset_0_0_0_2.5px_var(--live)]" : on && i === Math.min(3, code.length) ? "shadow-[inset_0_0_0_2.5px_#fff]" : "shadow-[inset_0_0_0_1.5px_rgba(255,255,255,.5)]"}`} style={{ height: tall }}>
            {code[i] && (
              <b key={code[i]} className={`type-score gl-34 gl-roll leading-none ${why ? "max-[374px]:text-[23px]!" : ""}`}>
                {code[i]}
              </b>
            )}
          </span>
        ))}
        <input
          ref={box}
          data-code-box
          value={code}
          onChange={(e) => onCode(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            if (openOf(look) || (roomOf(look) && !shutOf(look))) p.onJoin();
          }}
          onFocus={() => setOn(true)}
          onBlur={() => setOn(false)}
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          aria-label="A friend’s code, four letters"
          className="absolute inset-0 size-full cursor-text opacity-0"
          style={{ fontSize: 24 }}
        />
      </label>
      {code.length === 4 && (
        <button type="button" aria-label="Clear the code" onClick={() => (onCode(""), box.current?.focus())} className={`nd-press -mr-1.5 grid size-11 flex-none place-items-center rounded-full bg-white/[.14] focus-visible:outline-2 focus-visible:outline-white ${why ? "max-[374px]:hidden" : ""}`}>
          <X className="size-5" aria-hidden />
        </button>
      )}
    </div>
  );
}
/** Whose letters they are, in the place of the phones: them, what's on, you, and Play. */
export function Theirs({ p }: { p: DoorProps }) {
  const { look, me, here } = p;
  const found = roomOf(look);
  const open = openOf(look);
  const shut = shutOf(look);
  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-end overflow-hidden bg-[#06080c] px-4 pb-4" data-found={found?.code ?? open?.code} role="status">
      {open ? (
        <>
          <span aria-hidden className="gl-fade absolute inset-0 block">
            <Fields sides={open.game.teams.map((t) => ({ name: t[0], color: t[1] || null }))} lit="both" />
          </span>
          <div className="gl-in relative mb-4">
            {open.faces.length > 0 && (
              <span className="mb-2.5 flex gap-1">
                {open.faces.slice(-5).map(([face, colour], i) => (
                  <Face key={i} face={face} colour={colour} size={44} />
                ))}
              </span>
            )}
            <b className="type-title block leading-none">
              <Fit max={46}>{open.game.teams.map((t) => t[0]).join(" at ")}</Fit>
            </b>
            <span className="mt-1.5 block text-row font-bold leading-tight">{open.here ? `Public, ${open.here} here` : "Public, nobody in it yet"}</span>
          </div>
          <div className="relative">
            <MeRow me={me} onMe={p.onMe} />
          </div>
          <div className="relative mt-2">
            <Bar onClick={p.onJoin} title="Join" data="join" line={wasInOpen(open.code) ? "Back to your place" : "Nothing to sign up for"} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
          </div>
        </>
      ) : found ? (
        <>
          <span aria-hidden className="gl-fade absolute inset-0 block">
            <Fields sides={found.game.teams.map((t) => ({ name: t[0], color: t[1] || null }))} lit="both" />
          </span>
          <div className="gl-in relative mb-4 flex items-center gap-3.5">
            <span className="gl-land block flex-none">
              <Face face={faceOf(found.host)} colour={found.host.colour} size={92} />
            </span>
            <span className="min-w-0 flex-1">
              <b className="type-title block leading-none">
                <Fit max={46}>{`With ${found.host.name}`}</Fit>
              </b>
              <span className="mt-1.5 block text-row font-bold leading-tight">{found.game.teams.map((t) => t[0]).join(" at ")}</span>
              <span className="block text-body">{shut ? "Not letting new people in just now" : `${found.here} here`}</span>
            </span>
          </div>
          <div className="relative">
            <MeRow me={me} onMe={p.onMe} />
          </div>
          <div className="relative mt-2">
            <Bar disabled={shut} onClick={p.onJoin} title={shut ? "Not just now" : "Play"} tone={shut ? "glass" : "must"} data="join" line={shut ? "Ask them to open it, or play below" : wasIn(found.code) ? "Back to your place" : found.full ? "It’s full, so on your own: the same questions" : found.door === "ask" ? `Asks ${found.host.name} first` : here ? "The night’s kept for you" : "Nothing to sign up for"} end={!shut && <ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
          </div>
        </>
      ) : (
        <b className="type-caption gl-26 pb-1">Looking</b>
      )}
    </div>
  );
}
/** Whether the letters have somebody, or are being asked about: the phones make way. */
export const taken = (p: DoorProps) => p.code.length === 4 && !whyOf(p.look);

/** Whether it's a friend's Play that's the one thing to do: then nothing under it is as loud. */
export const calls = (p: DoorProps) => taken(p) && !shutOf(p.look);

// ---------- what there is to do now ----------

export const StartRoom = ({ p, className = "" }: { p: DoorProps; className?: string }) =>
  p.rooms ? (
    <button type="button" data-bar="start-one" onClick={p.onStart} className={`nd-press flex h-[52px] w-full items-center justify-between rounded-[3px] bg-[#2a3040] px-3.5 text-left focus-visible:outline-2 focus-visible:outline-white short:h-11 ${className}`}>
      <b className="text-row font-bold">Start a private room</b>
      <ChevronRight className="size-5" aria-hidden />
    </button>
  ) : null;

const hears = (fn: () => void) => (addEventListener("online", fn), addEventListener("offline", fn), () => (removeEventListener("online", fn), removeEventListener("offline", fn)));
const useDark = () => useSyncExternalStore(hears, () => navigator.onLine === false, () => false);
/** Whether there are public rooms to be had, for a game that's on today. */
export const openTo = (p: DoorProps) => p.rooms && !!p.lobbies?.on && !p.lobbies.full && !!p.tonight?.length;

/** One game, in two lines and a button. */
function Ticket({ teams, live = false, when, under, act, quiet, onClick, ...attrs }: { teams: Card["teams"]; live?: boolean; when: string; under: ReactNode; act: string; /** A friend's Play is the yellow one. */ quiet: boolean; onClick: () => void; [k: `data-${string}`]: string | number }) {
  return (
    <button type="button" {...attrs} onClick={onClick} className="nd-press relative isolate block min-h-[122px] short:min-h-[105px] w-full overflow-hidden rounded-[4px] px-3.5 pb-3 pt-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
      <Halves teams={teams} />
      <b className="type-title block leading-none [text-shadow:0_2px_10px_rgba(0,0,0,.35)]">
        <Fit max={34}>{teams.map((t) => t.name).join(" at ")}</Fit>
      </b>
      <span className="mt-2 flex items-center justify-between gap-3">
        <span className="min-w-0 leading-tight">
          <span className="flex items-center gap-1.5 text-row font-bold">
            {live && <i aria-hidden className="size-2 flex-none rounded-full bg-live" />}
            {when}
          </span>
          {under}
        </span>
        <span className={`type-caption gl-22 grid h-11 flex-none place-items-center whitespace-nowrap rounded-[3px] px-5 leading-none ${quiet ? "bg-black/40" : "bg-chyron text-chyron-foreground"}`}>{act}</span>
      </span>
    </button>
  );
}
const Under = ({ children }: { children: string }) => <span className="block short:hidden text-body-small font-semibold">{children}</span>;
/** The first thing to do: the nearest game's public room; with none to be had, that game or one that's over, on your own. Its place is held while it's being found out. */
export function Lead({ p, now, quiet }: { p: DoorProps; now: number; quiet: boolean }) {
  if (openTo(p)) {
    const lead = p.tonight![0];
    const inIt = p.lobbies!.games[lead.event];
    const left = Math.ceil((lead.starts - now) / 60_000);
    const when = lead.mode === "live" ? lead.when : left <= 0 ? "Starting any minute" : left <= 60 ? `Starts in ${left} minute${left === 1 ? "" : "s"}` : `Starts at ${hourOf(lead.starts)}`;
    return (
      <Ticket
        data-lobby={lead.event}
        data-here={inIt?.n ?? 0}
        teams={lead.teams}
        live={lead.mode === "live"}
        when={saidOf(lead, when)}
        // The same words as the app's own lobbies have (src/new/lobbies/row.tsx). Who the others are is said inside, before anybody's in: who.tsx.
        act={lobbyFor(lead.event, now) ? "Back in" : inIt ? "Join" : `Join ${COMPUTERS.length} others`}
        quiet={quiet}
        onClick={() => p.onLobby(lead)}
        under={
          inIt ? (
            <span className="mt-1 flex items-center gap-1.5 text-body-small font-semibold">
              <span className="flex -space-x-1">
                {inIt.faces.slice(-4).map(([face, colour], i) => (
                  <Face key={i} face={face} colour={colour} size={20} />
                ))}
              </span>
              {inIt.n} here
            </span>
          ) : null
        }
      />
    );
  }
  const lead = p.offer?.lead ?? null;
  const going = p.offer?.going ?? null;
  if (!lead)
    return (
      <div data-lead="" className="grid h-[122px] short:h-[105px] content-end rounded-[4px] bg-[#1d2331] px-3.5 pb-3.5">
        <span role="status" className="text-row font-bold">Finding a game</span>
      </div>
    );
  return (
      <Ticket
        data-bar="play"
        data-lead={lead.event}
        teams={lead.teams}
        live={lead.mode === "live"}
        when={going != null ? `Where you left it, on ${going}` : lead.mode === "back" ? `${lead.when}, played back` : saidOf(lead, lead.mode === "next" ? lead.when.replace(/^Today, /, "Starts at ") : lead.when)}
        act={going != null ? "Carry on" : "Play"}
        quiet={quiet}
       
        onClick={() => p.onPlay(lead)}
        under={<Under>{lead.mode === "back" ? "20 minutes, against four bots" : "On your own, against four bots"}</Under>}
      />
  );
}

/** Two rows of today's games beside the first, and the rest by a tap: a Sunday has nine, and there's more than football under them. */
const FEW = 4;
/** What else there is: today's other games, then this week's shows; with no game today the shows go first, over the ones to play back. And the last night, if there was one. */
export function RestOfIt({ p, now, shows }: { p: DoorProps; now: number; shows: NextShow[] }) {
  const [every, setEvery] = useState(false);
  const rest = (p.tonight ?? []).slice(1);
  const some = every || rest.length <= FEW + 1 ? rest : rest.slice(0, FEW);
  // Which sports are under it, where it isn't only more of what's shown: a Saturday night has twenty-five.
  const more = bySport(rest.slice(some.length)).map(([l]) => leagueName(l));
  const only = more.length === 1 && bySport(some).every(([l]) => leagueName(l) === more[0]);
  const next = <ShowsNext shows={shows} now={now} here={!!p.here} />;
  const { offer } = p;
  const open = openTo(p);
  const dark = useDark();
  const why = offer && (p.full ? `Public rooms are full for today, and open again at ${p.full}. Your friends’ private rooms are still open.` : dark && !open ? "No signal. What’s on shows up once it’s back." : null);
  const lead = offer?.lead ?? null;
  const cells = (title: string, cards: Card[]) => cards.length > 0 && <Cells title={title} cards={cards} onPlay={p.onPlay} />;
  const back = [...(lead?.mode === "back" && open ? [lead] : []), ...(offer?.back ?? [])];
  return (
    <section className="px-4">
      {why && (
        <p role="status" data-why={p.full ? "full" : "dark"} className="pt-3 text-body-small font-semibold leading-snug">
          {why}
        </p>
      )}
      {p.last && (
        <div className="pt-5">
          <LastNight {...p.last} />
        </div>
      )}
      {open && (
        <>
          <RestGames rest={some} all={some.length === rest.length && rest.length > FEW + 1} is={p.lobbies} now={now} onLobby={p.onLobby} />
          {some.length < rest.length && (
            <button type="button" data-more-games onClick={() => setEvery(true)} className="nd-press mt-1.5 h-11 w-full rounded-[3px] bg-white/[.1] text-body font-bold focus-visible:outline-2 focus-visible:outline-white">
              {only ? `${rest.length - some.length} more games today` : `${rest.length - some.length} more today: ${more.join(", ")}`}
            </button>
          )}
          {next}
          {cells("Or play one back, on your own", back.slice(0, 2))}
        </>
      )}
      {!open && (
        <>
          {next}
          {cells(lead?.mode === "live" ? "Also on now" : "On now", offer?.live ?? [])}
          {cells(lead?.mode === "back" ? "Or another one" : "Or one that’s over", back)}
          {!!offer?.next.length && (
            <div className="gl-fade mt-6" data-next>
              <h2 className="mb-1 text-row font-bold">Next live</h2>
              <ul>
                {offer.next.map((c) => (
                  <li key={c.event} className="flex items-baseline justify-between gap-3 border-b border-white/15 py-2.5 text-body last:border-0">
                    <span className="font-semibold">{nameOf(c)}</span>
                    <span className="flex-none text-body-small text-white/75">{saidOf(c, c.when)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
