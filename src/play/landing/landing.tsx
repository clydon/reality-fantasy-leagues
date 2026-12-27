"use client";

// The door as a page somebody would show a friend (the user, 2026-12-27: "This landing page is a little dull"; "Let's mock up some slash play landing pages that is more exciting
// to users. They should see a phone view too. Show all sports we handle, NFL first"). Three looks to choose from, each led by something else: the two phones (A), the sports (B),
// the people (C). Behind a switch only a PC of ours can turn (localStorage gys.play-look = "A", "B" or "C"); open-door.tsx is what everybody else has.
//
// All three: a friend's four letters, a private room and the first game to join are on the first screen; a link with the letters in it is straight to that friend, whose room
// takes the place of the phones, so nothing under the letters moves. Rooms and the letters are football's: every other sport's tile says what the app has for it and goes there.
import { useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ChevronRight, X } from "lucide-react";
import { SITE } from "../base";
import { hourOf, type Card } from "../board";
import { Cells, Foot, LastNight, Top, type Offer } from "../door";
import { lobbyFor, wasIn, type Me } from "../keep";
import { MeRow } from "../me";
import { RestGames, useNowish } from "../open-door";
import { Bar, Fields, Fit, Halves } from "../parts";
import { Face } from "../pet";
import { TileTeams } from "../team";
import { faceOf, type Lobbies, type Look } from "../room/link";
import { ACTS, actsOf, FANS, SHOWS, SPORTS, type Act, type League, type Who } from "./acts";
import { ActGround, bigAt, City, Friend, ShowPicture, TwoPhones, useBox, usePlaying, type Beat } from "./phones";
import { SurfaceLines } from "./surface";

export type DoorLook = "A" | "B" | "C";
const none = () => () => {};
const lookIn = (): DoorLook | null => {
  try {
    const x = localStorage.getItem("gys.play-look");
    return x === "A" || x === "B" || x === "C" ? x : null;
  } catch {
    return null;
  }
};
export const useDoorLook = () => useSyncExternalStore(none, lookIn, () => null);

export interface DoorProps {
  me: Me | null;
  here?: boolean;
  last?: { teams: string; open: () => void } | null;
  onMe: (me: Me) => void;
  offer: Offer | null;
  onPlay: (c: Card) => void;
  lobbies: Lobbies | null;
  tonight: Card[];
  onLobby: (c: Card) => void;
  code: string;
  onCode: (x: string) => void;
  look: Look | null;
  onJoin: () => void;
  onStart: () => void;
}

/** To somewhere in the app: past signing in first, for whoever isn't. */
const inApp = (here: boolean, to: string) => (here ? to : `${SITE}/signin?next=${encodeURIComponent(to)}`);
const nameOf = (c: Card) => c.teams.map((t) => t.name).join(" at ");
const toTop = () => scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });

/** Signed in, a stand-in for the bar that's coming to the app's Games page and to here (Your games | Play live, another lane's): its height, and nothing else of it. */
const Head = ({ here }: { here: boolean }) =>
  here ? (
    <nav data-split-stand-in className="grid h-[52px] grid-cols-2 gap-1 bg-[#06080c] px-4 py-1">
      <a href="/games" className="grid place-items-center rounded-[3px] bg-white/[.08] text-row font-bold">Your games</a>
      <span aria-current="page" className="grid place-items-center rounded-[3px] bg-white/[.24] text-row font-bold shadow-[inset_0_2px_0_#fff]">Play live</span>
    </nav>
  ) : (
    <Top here={false} />
  );

// ---------- the letters ----------

/** Four letters, half the height they were: one field, drawn as four. What it found is said where the phones are (`Theirs`); what's wrong with it, here. */
function Letters({ code, onCode, look, tall = 54, label = true }: { code: string; onCode: (x: string) => void; look: Look | null; tall?: number; label?: boolean }) {
  const [on, setOn] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  const why = !!look && "why" in look;
  return (
    <div className="flex items-center gap-3">
      {label && (
        <span role="status" className="w-[112px] flex-none leading-[1.12]">
          <b className="block text-[19px] font-bold">{why ? "Nobody’s there" : "Got a code?"}</b>
          <span className="text-body-small text-white/85">{why ? "Check the letters" : "Four letters"}</span>
        </span>
      )}
      <label className="relative grid min-w-0 flex-1 grid-cols-4 gap-1.5">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} aria-hidden className={`grid place-items-center rounded-[3px] bg-[rgba(18,23,34,.9)] ${why ? "shadow-[inset_0_0_0_2.5px_var(--live)]" : on && i === Math.min(3, code.length) ? "shadow-[inset_0_0_0_2.5px_#fff]" : "shadow-[inset_0_0_0_1.5px_rgba(255,255,255,.5)]"}`} style={{ height: tall }}>
            {code[i] && (
              <b key={code[i]} className="type-score gl-34 gl-roll leading-none">
                {code[i]}
              </b>
            )}
          </span>
        ))}
        <input ref={box} data-code-box value={code} onChange={(e) => onCode(e.target.value)} onFocus={() => setOn(true)} onBlur={() => setOn(false)} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="go" aria-label="A friend’s code, four letters" className="absolute inset-0 size-full cursor-text opacity-0" style={{ fontSize: 24 }} />
      </label>
      {code.length === 4 && (
        <button type="button" aria-label="Clear the code" onClick={() => (onCode(""), box.current?.focus())} className="nd-press -mr-1.5 grid size-11 flex-none place-items-center rounded-full bg-white/[.14] focus-visible:outline-2 focus-visible:outline-white">
          <X className="size-5" aria-hidden />
        </button>
      )}
    </div>
  );
}
/** Whose letters they are, in the place of the phones: them, what's on, you, and Play. */
function Theirs({ look, me, here, onMe, onJoin, className = "" }: { look: Look | null; me: Me | null; here: boolean; onMe: (m: Me) => void; onJoin: () => void; className?: string }) {
  const found = look && "found" in look ? look.found : null;
  const shut = found?.door === "no" && !wasIn(found.code);
  return (
    <div className={`absolute inset-0 z-20 flex flex-col justify-end overflow-hidden bg-[#06080c] px-4 pb-4 ${className}`} data-found={found?.code ?? ""}>
      {found ? (
        <>
          <span aria-hidden className="gl-fade absolute inset-0 block">
            <Fields sides={found.game.teams.map((t) => ({ color: t[1] || null }))} lit="both" />
          </span>
          <div className="gl-in relative mb-4 flex items-center gap-3.5">
            <span className="gl-land block">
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
            <MeRow me={me} onMe={onMe} />
          </div>
          <div className="relative mt-2">
            <Bar disabled={shut} onClick={onJoin} title="Play" data="join" line={wasIn(found.code) ? "Back to your place" : found.full ? "It’s full, so on your own: the same questions" : found.door === "ask" ? `Asks ${found.host.name} first` : here ? "The night’s kept for you" : "Nothing to sign up for"} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
          </div>
        </>
      ) : (
        <b className="type-caption gl-26 pb-1">Looking</b>
      )}
    </div>
  );
}
/** Whether the letters have somebody, or are being asked about: the phones make way. */
const taken = (p: DoorProps) => p.code.length === 4 && !(p.look && "why" in p.look);

// ---------- what there is to do now ----------

const StartRoom = ({ onStart, className = "" }: { onStart: () => void; className?: string }) => (
  <button type="button" data-bar="start-one" onClick={onStart} className={`nd-press flex h-[52px] w-full items-center justify-between rounded-[3px] bg-[#2a3040] px-3.5 text-left focus-visible:outline-2 focus-visible:outline-white ${className}`}>
    <b className="text-row font-bold">Start a private room</b>
    <ChevronRight className="size-5" aria-hidden />
  </button>
);
/** The nearest game, in two lines and a button. `quiet`: a friend's Play is the yellow one. */
function JoinFirst({ p, now, quiet }: { p: DoorProps; now: number; quiet: boolean }) {
  const lead = p.tonight[0];
  const inIt = p.lobbies?.games[lead.event];
  const left = Math.ceil((lead.starts - now) / 60_000);
  const when = lead.mode === "live" ? lead.when : left <= 0 ? "Starting any minute" : left <= 60 ? `Starts in ${left} minute${left === 1 ? "" : "s"}` : `Starts at ${hourOf(lead.starts)}`;
  return (
    <button type="button" data-lobby={lead.event} data-here={inIt?.n ?? 0} onClick={() => p.onLobby(lead)} className="nd-press relative isolate block w-full overflow-hidden rounded-[4px] px-3.5 pb-3 pt-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
      <Halves teams={lead.teams} />
      <b className="type-title block leading-none [text-shadow:0_2px_10px_rgba(0,0,0,.35)]">
        <Fit max={34}>{nameOf(lead)}</Fit>
      </b>
      <span className="mt-2 flex items-center justify-between gap-3">
        <span className="min-w-0 leading-tight">
          <span className="flex items-center gap-1.5 text-row font-bold">
            {lead.mode === "live" && <i aria-hidden className="size-2 flex-none rounded-full bg-live" />}
            {when}
          </span>
          {inIt ? (
            <span className="mt-1 flex items-center gap-1.5 text-body-small font-semibold">
              <span className="flex -space-x-1">
                {inIt.faces.slice(-4).map(([face, colour], i) => (
                  <Face key={i} face={face} colour={colour} size={20} />
                ))}
              </span>
              {inIt.n} here
            </span>
          ) : (
            <span className="block text-body-small font-semibold">Bots till somebody comes</span>
          )}
        </span>
        {p.here && <TileTeams teams={lead.teams} size="sm" className="ml-auto" />}
        <span className={`type-caption gl-22 grid h-11 flex-none place-items-center rounded-[3px] px-5 leading-none ${quiet ? "bg-black/40" : "bg-chyron text-chyron-foreground"}`}>{lobbyFor(lead.event, now) ? "Back in" : "Join"}</span>
      </span>
    </button>
  );
}
const Title = ({ children }: { children: string }) => (
  <h2 className="type-title mb-3 leading-none">
    <Fit max={44}>{children}</Fit>
  </h2>
);
const Says = ({ className = "", short = false }: { className?: string; short?: boolean }) => (
  <div className={className}>
    <h1 className="type-title leading-none">
      <Fit max={44}>Play along with the TV</Fit>
    </h1>
    {!short && <p className="mt-1.5 text-row font-semibold leading-tight text-white/95">Call what happens next with friends. Free.</p>}
  </div>
);

// ---------- further down ----------

const PAIRS: Partial<Record<string, [League, string, string]>> = { nfl: ["nfl", "KC", "PHI"], nba: ["nba", "BOS", "OKC"], mlb: ["mlb", "TOR", "SD"], nhl: ["nhl", "EDM", "MTL"] };
/** Every sport there is: the NFL large, and on this page; the rest by what the app has for them, and there. */
function Sports({ here, onNfl, rows = false, fans = false }: { here: boolean; onNfl: () => void; rows?: boolean; /** With somebody watching each. */ fans?: boolean }) {
  return (
    <section data-sports className="px-4 pt-10">
      <Title>Whatever you watch</Title>
      <ul className={rows ? "grid gap-1.5" : "grid grid-cols-2 gap-1.5"}>
        {SPORTS.map((s, i) => {
          const [big, pair] = [s.key === "nfl", fans ? null : PAIRS[s.key]];
          const [who, line] = FANS[s.key];
          const inside = (
            <>
              <span aria-hidden className="absolute inset-0 -z-10 block" style={{ background: `linear-gradient(105deg, color-mix(in oklab, ${s.colour} 86%, #06080c), color-mix(in oklab, ${s.colour} 48%, #06080c))` }}>
                <SurfaceLines of={s.surface} strength={big ? 0.3 : 0.24} />
              </span>
              {pair && (
                <span aria-hidden className={`absolute flex ${big ? "right-2 top-3 gap-1" : rows ? "right-3 top-1/2 -translate-y-1/2" : "right-1.5 top-2"}`}>
                  <City league={pair[0]} city={pair[1]} width={big ? 104 : rows ? 62 : 56} />
                  {(big || rows) && <City league={pair[0]} city={pair[2]} width={big ? 104 : 62} />}
                </span>
              )}
              {fans && (
                <span aria-hidden className={`mb-2.5 flex items-center gap-2 ${i % 3 === 1 ? "flex-row-reverse" : ""}`}>
                  <span className={`block flex-none ${i % 2 ? "rotate-6" : "-rotate-6"}`}>
                    <Friend who={who} size={big ? 84 : 50} />
                  </span>
                  <b className={`min-w-0 rounded-[5px] bg-white px-2.5 py-1.5 font-bold leading-[1.1] text-[#0b0e15] ${big ? "text-[22px]" : "text-[15px]"}`}>{line}</b>
                </span>
              )}
              <span className={rows && !big ? "min-w-0 flex-1" : "mt-auto block w-full"}>
                <b className="type-title block leading-none [text-shadow:0_2px_12px_rgba(0,0,0,.45)]">
                  <Fit max={big ? 80 : 38}>{s.name}</Fit>
                </b>
                <span className={`mt-1.5 block font-bold leading-[1.2] [text-shadow:0_1px_6px_rgba(0,0,0,.6)] ${big ? "text-row" : "text-body-small"}`}>
                  {s.more && <span className="block">{s.more}</span>}
                  {s.has}
                </span>
              </span>
            </>
          );
          const cls = `nd-press relative isolate flex h-full w-full overflow-hidden rounded-[4px] p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${big ? "min-h-[190px] flex-col" : rows ? "min-h-[84px] items-center" : "min-h-[132px] flex-col"}`;
          return (
            <li key={s.key} className={!rows && (big || (i === SPORTS.length - 1 && i % 2 === 1)) ? "col-span-2" : ""}>
              {s.to ? (
                <a data-sport={s.key} href={inApp(here, `/league/${s.to}/schedule`)} className={cls}>
                  {inside}
                </a>
              ) : (
                <button type="button" data-sport={s.key} onClick={onNfl} className={cls}>
                  {inside}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
/** The shows: the app's, with your couch. `wall`: two by two; else they run off the side of the screen, so there's plainly more of them. */
function Shows({ here, wall = false }: { here: boolean; wall?: boolean }) {
  const to = here ? "/home" : "/";
  return (
    <section data-shows className="pt-10">
      <div className="px-4">
        <Title>Your shows, too</Title>
      </div>
      <ul className={wall ? "grid grid-cols-2 gap-1.5 px-4" : "pl-swipe flex gap-1.5 overflow-x-auto px-4"}>
        {SHOWS.map((s) => (
          <li key={s.key} className={wall ? "" : "w-[172px] flex-none"}>
            <a href={to} data-show={s.key} className="nd-press block overflow-hidden rounded-[4px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              <ShowPicture show={{ ...s, tall: s.tall * 0.86 }} height={wall ? 190 : 224} />
            </a>
          </li>
        ))}
      </ul>
      <a href={to} className="nd-press mx-4 mt-1.5 flex min-h-[58px] items-center justify-between gap-3 rounded-[3px] bg-white/[.14] px-3.5 py-2 focus-visible:outline-2 focus-visible:outline-white">
        <span className="leading-tight">
          <b className="block text-row font-bold">Watch with your own couch</b>
          <span className="text-body-small text-white/85">Any show, at your own pace, in the app</span>
        </span>
        <ChevronRight className="size-5 flex-none" aria-hidden />
      </a>
    </section>
  );
}
function Rest({ p, now, children }: { p: DoorProps; now: number; children: ReactNode }) {
  const back = [...(p.offer?.lead?.mode === "back" ? [p.offer.lead] : []), ...(p.offer?.back ?? [])].slice(0, 2);
  return (
    <div className="relative bg-[#06080c] pb-[calc(20px+env(safe-area-inset-bottom,0px))]">
      <section data-no-code className="px-4">
        <RestGames rest={p.tonight.slice(1)} is={p.lobbies} now={now} here={!!p.here} onLobby={p.onLobby} />
        {p.last && (
          <div className="pt-5">
            <LastNight {...p.last} />
          </div>
        )}
      </section>
      {children}
      <section className="px-4 pt-4">
        {back.length > 0 && <Cells title="Or play one back, on your own" cards={back} onPlay={p.onPlay} here={p.here} />}
        <Foot />
        <p className="mt-2 type-small text-white/70">The friends in the phones are made up, and so is what they say.</p>
      </section>
    </div>
  );
}

// ---------- the three ----------

/** A: the phones lead. The party runs over the two cities' colours, and the letters are right under it. */
function LookA(p: DoorProps) {
  const now = useNowish();
  const box = useBox();
  const gone = taken(p);
  const [beat] = usePlaying(box, gone);
  const act = ACTS[beat.turn % ACTS.length];
  return (
    <>
      <div ref={box} className="relative isolate h-[470px] overflow-hidden">
        <ActGround act={act} />
        <div className="relative">
          <Head here={!!p.here} />
        </div>
        <Says className="relative px-4 pt-1" />
        <div className="relative mt-3">
          <TwoPhones act={act} beat={beat} big={234} small={160} drop={26} />
        </div>
        {gone && <Theirs look={p.look} me={p.me} here={!!p.here} onMe={p.onMe} onJoin={p.onJoin} className="top-[56px]!" />}
      </div>
      <div className="relative z-10 px-4 pt-2">
        <Letters code={p.code} onCode={p.onCode} look={p.look} />
        <StartRoom onStart={p.onStart} className="mb-2 mt-3" />
        <JoinFirst p={p} now={now} quiet={gone} />
      </div>
      <Rest p={p} now={now}>
        <Sports here={!!p.here} onNfl={toTop} />
        <Shows here={!!p.here} />
      </Rest>
    </>
  );
}

const TABS: League[] = ["nfl", "nba", "mlb", "nhl"];
/** B: the sports lead. The letters are a line over them; pick a sport and its ground, its phone and what there is to do with it come up. It never changes sport by itself:
 *  what's under a thumb would change with it. */
function LookB(p: DoorProps) {
  const now = useNowish();
  const box = useBox();
  const gone = taken(p);
  const [on, setOn] = useState<League>("nfl");
  const [beat, again] = usePlaying(box, gone);
  const acts = actsOf(on);
  const act = acts[beat.turn % acts.length];
  const sport = SPORTS.find((s) => s.key === on)!;
  return (
    <>
      <Head here={!!p.here} />
      <div className="px-4 pb-2.5">
        <Letters code={p.code} onCode={p.onCode} look={p.look} tall={46} />
      </div>
      <div className="relative isolate overflow-hidden">
        <span key={on} aria-hidden className="gl-fade absolute inset-0 -z-10 block" style={{ background: `linear-gradient(180deg, ${sport.colour}, color-mix(in oklab, ${sport.colour} 34%, #06080c))` }}>
          <SurfaceLines of={sport.surface} strength={0.34} />
        </span>
        <div role="group" aria-label="Sports" className="flex items-stretch gap-1 px-4 pt-3">
          {TABS.map((l) => (
            <button key={l} type="button" aria-pressed={on === l} onClick={() => (setOn(l), again())} className={`nd-press grid h-12 min-w-0 flex-1 place-items-center rounded-[3px] focus-visible:outline-2 focus-visible:outline-white ${on === l ? "bg-white text-[#0b0e15]" : "bg-black/40 text-white"}`}>
              <b className="type-title gl-30 leading-none">{l}</b>
            </button>
          ))}
          <button type="button" onClick={() => document.querySelector("[data-sports]")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })} className="nd-press h-12 flex-none whitespace-nowrap rounded-[3px] bg-black/40 px-3 text-body font-bold focus-visible:outline-2 focus-visible:outline-white">
            {SPORTS.length - TABS.length} more
          </button>
        </div>
        <Says className="px-4 pt-3" short />
        <div ref={box} className="mt-3 h-[322px] overflow-hidden">
          <TwoPhones act={act} beat={beat} big={226} small={160} drop={22} high={122} />
        </div>
        {gone && <Theirs look={p.look} me={p.me} here={!!p.here} onMe={p.onMe} onJoin={p.onJoin} />}
      </div>
      <div className="relative z-10 min-h-[164px] px-4 pt-2">
        {on === "nfl" ? (
          <>
            <JoinFirst p={p} now={now} quiet={gone} />
            <StartRoom onStart={p.onStart} className="mt-2" />
          </>
        ) : (
          <a key={on} href={inApp(!!p.here, `/league/${sport.to}/schedule`)} className="gl-fade nd-press flex min-h-[108px] items-center justify-between gap-3 rounded-[4px] px-3.5 focus-visible:outline-2 focus-visible:outline-white" style={{ background: `color-mix(in oklab, ${sport.colour} 60%, #06080c)` }}>
            <span className="min-w-0">
              <b className="type-title gl-30 block leading-none">{sport.name} with your couch</b>
              <span className="mt-2 block text-row font-bold leading-tight">{sport.has}</span>
            </span>
            <span className="type-caption gl-22 grid h-11 flex-none place-items-center rounded-[3px] bg-chyron px-5 leading-none text-chyron-foreground">Open</span>
          </a>
        )}
      </div>
      <Rest p={p} now={now}>
        <Sports here={!!p.here} onNfl={() => (setOn("nfl"), toTop())} rows />
        <Shows here={!!p.here} wall />
      </Rest>
    </>
  );
}

const SEATS: Who[] = ["dev", "you", "maya", "sam"];
/** Somebody on a box: what they said to it, how it came out, and a hop as its letter goes in. */
function Seated({ who, beat, letter, act, size }: { who: Who; beat: Beat; letter: string | undefined; act: Act; size: number }) {
  const { said, came, talk } = bigAt(beat);
  const n = SEATS.indexOf(who);
  const has = said > n;
  const right = came && act.says[who] === act.right;
  const line = talk >= 0 ? act.talk[Math.min(talk, 2)] : null;
  return (
    <span className="relative flex flex-col items-center justify-end" data-seat={who}>
      {line?.[0] === who && (
        <span key={line[1]} className={`absolute bottom-[calc(100%-30px)] z-20 w-max max-w-[210px] ${n < 2 ? "left-0" : "right-0"}`}>
          <span className="pl-pop block rounded-[5px] bg-white px-3 py-2 text-[17px] font-bold leading-[1.15] text-[#0b0e15] shadow-[0_10px_24px_rgba(0,0,0,.5)]">{line[1]}</span>
        </span>
      )}
      <span className="mb-1.5 block h-7">
        {has && (
          <b key={act.ask} className={`pl-pop type-caption block whitespace-nowrap rounded-[3px] px-2 py-1 text-[20px] leading-none ${right ? "bg-white text-[#0b0e15]" : came ? "bg-black/60 text-white/75" : "bg-black/70 text-white"}`}>
            {act.answers[act.says[who]]}
          </b>
        )}
      </span>
      <span className={`pl-tip block ${came && !right ? "pl-over" : ""}`} style={{ ["--pl-lean" as string]: `${n % 2 ? -13 : 13}deg` }}>
        <span key={`${letter ?? ""}${has}${right}`} className={`block ${right ? "gl-cheer" : letter || has ? "gl-hop" : ""}`} style={{ animationDelay: right ? `${n * 70}ms` : undefined }}>
          <Friend who={who} size={size} />
        </span>
      </span>
    </span>
  );
}
/** C: the people lead. Four friends stand on the four boxes and play what's on the phones behind them; a letter goes in and whoever's on it hops. */
function LookC(p: DoorProps) {
  const now = useNowish();
  const box = useBox();
  const gone = taken(p);
  const [beat] = usePlaying(box, gone);
  const act = ACTS[beat.turn % ACTS.length];
  return (
    <>
      <div className="relative isolate overflow-hidden pb-3">
        <ActGround act={act} />
        <div className="relative">
          <Head here={!!p.here} />
        </div>
        <div ref={box} className="relative h-[402px]">
          <Says className="px-4 pt-1" />
          {/* (Smaller than on the others: it's what they're watching.) */}
          <div className="mt-3" style={{ zoom: 0.84 }}>
            <TwoPhones act={act} beat={beat} big={250} small={166} drop={12} high={92} bare />
          </div>
          <div aria-hidden className="absolute inset-x-4 bottom-0 z-20 grid grid-cols-4 gap-1.5">
            {SEATS.map((w, i) => (
              <Seated key={w} who={w} beat={beat} letter={p.code[i]} act={act} size={88} />
            ))}
          </div>
          {gone && <Theirs look={p.look} me={p.me} here={!!p.here} onMe={p.onMe} onJoin={p.onJoin} className="z-30!" />}
        </div>
        <div className="relative px-4">
          <Letters code={p.code} onCode={p.onCode} look={p.look} tall={58} label={false} />
          <p role="status" className="mt-2 text-center text-row font-bold">
            {p.look && "why" in p.look ? "Nobody’s there. Check the letters" : "Got a friend’s code? Put it in"}
          </p>
        </div>
      </div>
      <div className="relative z-10 px-4 pt-3">
        <StartRoom onStart={p.onStart} className="mb-2" />
        <JoinFirst p={p} now={now} quiet={gone} />
      </div>
      <Rest p={p} now={now}>
        <Sports here={!!p.here} onNfl={toTop} fans />
        <Shows here={!!p.here} />
      </Rest>
    </>
  );
}

export function DoorLooks({ which, ...p }: DoorProps & { which: DoorLook }) {
  const Which = { A: LookA, B: LookB, C: LookC }[which];
  return (
    <main data-door={p.look && "found" in p.look ? "found" : "code"} data-offer="lobbies" data-look={which} className="relative isolate min-h-[100svh] overflow-x-clip text-white">
      <Which {...p} />
    </main>
  );
}
