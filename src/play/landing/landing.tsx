"use client";

// The door as a page somebody would show a friend (the user, 2026-12-27: "This landing page is a little dull"; "Let's mock up some slash play landing pages that is more exciting
// to users. They should see a phone view too. Show all sports we handle, NFL first"). Three looks to choose from, each led by something else: the two phones (A), the sports (B),
// the people (C). Behind a switch only a PC of ours can turn (localStorage gys.play-look = "A", "B" or "C"); open-door.tsx is what everybody else has.
//
// All three: a friend's four letters, a private room and the first game to join are on the first screen (do.tsx, which says what's so just now: public rooms or none, a game or none,
// no signal); a link with the letters in it is straight to that friend, whose room takes the place of the phones, so nothing under the letters moves. Rooms and the letters are
// football's: every other sport says what the app has for it, with your couch, and goes there.
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { SITE } from "../base";
import { Foot, Top } from "../door";
import { useNowish } from "../open-door";
import { Fit } from "../parts";
import { FANS, inSeason, ORDER, SCENES, SHOWS, SPORTS, type League, type Who } from "./acts";
import { calls, Lead, Letters, openTo, RestOfIt, StartRoom, taken, Theirs, type DoorProps } from "./do";
import { City, Friend, Ground, Playing, ShowPicture, TwoPhones, useBox, usePlaying, type Now } from "./phones";
import { SurfaceLines } from "./surface";

export type DoorLook = "A" | "B" | "C";
const none = () => () => {};
declare const __LOOK__: string;
/** The one a page is built with (scripts/play/build.js --look=B), as it'll be once one's picked: drawn before any code has come. */
const BUILT = (typeof __LOOK__ === "string" && __LOOK__ ? __LOOK__ : null) as DoorLook | null;
const lookIn = (): DoorLook | null => {
  try {
    const x = localStorage.getItem("gys.play-look");
    return x === "A" || x === "B" || x === "C" ? x : BUILT;
  } catch {
    return BUILT;
  }
};
export const useDoorLook = () => useSyncExternalStore(none, lookIn, () => BUILT);
/** The sports, whichever's being played first: football from August to its final, and then the rest have the page till it's back. */
let known = "";
const orderNow = () => (known ||= inSeason(new Date()).join());
const useOrder = () => useSyncExternalStore(none, orderNow, () => ORDER.join()).split(",") as League[];

/** To somewhere in the app: past signing in first, for whoever isn't. */
const inApp = (here: boolean, to: string) => (here ? to : `${SITE}/signin?next=${encodeURIComponent(to)}`);
const toTop = () => scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });

/** Signed in, a stand-in for the bar that's coming to the app's Games page and to here (Your games | Play live, another lane's: src/new/ui/play-live.tsx): its height, and nothing else of it. */
const Head = ({ here }: { here: boolean }) =>
  here ? (
    <nav data-split-stand-in className="grid h-[88px] grid-cols-2 gap-1 bg-[#06080c] px-4 py-2">
      <a href="/games" className="grid place-items-center rounded-[3px] bg-white/[.08] text-row font-bold">Your games</a>
      <span aria-current="page" className="grid place-items-center rounded-[3px] bg-white/[.24] text-row font-bold shadow-[inset_0_2px_0_#fff]">Play live</span>
    </nav>
  ) : (
    <Top here={false} />
  );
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
    {/* (On a short phone what's playing has its place.) */}
    {!short && <p className="mt-1 text-body font-semibold leading-tight text-white/95 max-[374px]:text-body-small short:hidden">Call what happens next with friends. Free.</p>}
  </div>
);

// ---------- further down ----------

const PAIRS: Partial<Record<string, [League, string, string]>> = { nfl: ["nfl", "KC", "PHI"], nba: ["nba", "BOS", "OKC"], mlb: ["mlb", "TOR", "SD"], nhl: ["nhl", "EDM", "MTL"] };
/** Every sport there is: the NFL large, and on this page; the rest by what the app has for them, and there. */
function Sports({ here, onNfl, rows = false, fans = false }: { here: boolean; onNfl: () => void; rows?: boolean; /** With somebody watching each. */ fans?: boolean }) {
  return (
    <section data-sports className="px-4 pt-10">
      <Title>Whatever you watch</Title>
      <ul className={rows ? "grid grid-cols-[minmax(0,1fr)] gap-1.5" : "grid grid-cols-2 gap-1.5"}>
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
                <span aria-hidden className={`flex items-center gap-2 ${rows && !big ? "order-last ml-3 w-[150px] flex-none max-[349px]:w-[122px] flex-row-reverse" : `mb-2.5 ${i % 3 === 1 ? "flex-row-reverse" : ""}`}`}>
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
function Rest({ p, now, all = false, children }: { p: DoorProps; now: number; /** The page is on another sport: football's games have a heading that says so, and the first of them's here too. */ all?: boolean; children: ReactNode }) {
  return (
    <div className="relative bg-[#06080c] pb-[calc(20px+env(safe-area-inset-bottom,0px))]">
      <RestOfIt p={p} now={now} all={all} />
      {children}
      <section className="px-4 pt-4">
        <Foot />
        <p className="mt-2 type-small text-white/70">Play live is our free party game for football on TV, with nothing to sign up for. The friends in the phones and beside the sports are made up, and so is what they say.</p>
      </section>
    </div>
  );
}

// ---------- the three ----------

/** How much of the phones there's room for: what's left of the first screen once everything under them is on it. */
const tallOf = (rest: number, back = "0px") => `clamp(180px, calc(100svh - ${rest}px + ${back}), 344px)`;
/** A: the phones lead. The party runs over the two cities' colours, and the letters are right under it. */
function LookA(p: DoorProps) {
  const now = useNowish();
  const box = useBox();
  const gone = taken(p);
  const [on] = usePlaying(useOrder(), box, gone);
  return (
    <>
      <div ref={box} className="relative isolate overflow-hidden">
        <Ground league={on.league} />
        <div className="relative">
          <Head here={!!p.here} />
        </div>
        <Says className="relative px-4 pt-1" />
        <div className="relative mt-3 px-2" style={{ height: tallOf(p.here ? 494 : 462) }}>
          <TwoPhones now={on} />
        </div>
        {gone && <Theirs p={p} className={p.here ? "top-[88px]!" : "top-[56px]!"} />}
      </div>
      <div className="relative z-10 px-4 pt-2">
        {p.rooms && <Letters p={p} />}
        <StartRoom p={p} className="mb-2 mt-3" />
        <Lead p={p} now={now} quiet={calls(p)} />
      </div>
      <Rest p={p} now={now}>
        <Sports here={!!p.here} onNfl={toTop} />
        <Shows here={!!p.here} />
      </Rest>
    </>
  );
}

/** B: the sports lead. The letters are a line over them; pick a sport and its ground, its phone and what there is to do with it come up. It never changes sport by itself:
 *  what's under a thumb would change with it. */
function LookB(p: DoorProps) {
  const now = useNowish();
  const gone = taken(p);
  const tabs = useOrder();
  const [picked, setOn] = useState<League | null>(null);
  const on = picked ?? tabs[0];
  const sport = SPORTS.find((s) => s.key === on)!;
  const nfl = on === "nfl";
  const quiet = calls(p);
  return (
    <>
      <Head here={!!p.here} />
      {p.rooms && (
        <div className="px-4 pb-2.5">
          <Letters p={p} tall={46} />
        </div>
      )}
      <div className="relative isolate overflow-hidden">
        <span key={on} aria-hidden className="gl-fade absolute inset-0 -z-10 block" style={{ background: `linear-gradient(180deg, ${sport.colour}, color-mix(in oklab, ${sport.colour} 34%, #06080c))` }}>
          <SurfaceLines of={sport.surface} strength={0.34} />
        </span>
        <div role="group" aria-label="Sports" className="flex items-stretch gap-1 px-4 pt-2.5">
          {tabs.map((l) => (
            <button key={l} type="button" aria-pressed={on === l} onClick={() => setOn(l)} className={`nd-press grid h-12 short:h-11 min-w-0 flex-1 place-items-center rounded-[3px] focus-visible:outline-2 focus-visible:outline-white ${on === l ? "bg-white text-[#0b0e15]" : "bg-black/40 text-white"}`}>
              <b className="type-title gl-30 leading-none max-[374px]:text-[25px]!">{l}</b>
            </button>
          ))}
          <button type="button" onClick={() => document.querySelector("[data-sports]")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })} className="nd-press h-12 short:h-11 flex-none whitespace-nowrap rounded-[3px] bg-black/40 px-3 text-body font-bold focus-visible:outline-2 focus-visible:outline-white max-[374px]:px-2">
            {SPORTS.length - tabs.length} more
          </button>
        </div>
        <Says className="px-4 pt-2.5" />
        {/* (One of these a sport, so a sport's own is up at once and starts from its beginning.) */}
        <Playing key={on} leagues={[on]} from={tabs.indexOf(on)} off={gone} className="mt-2.5 px-2" style={{ height: tallOf((p.here ? 492 : 460) - (p.rooms ? 0 : 116), "var(--door-short, 0px)") }} />
        {gone && <Theirs p={p} />}
      </div>
      <div data-no-code className="relative z-10 px-4 pt-2">
        {nfl ? (
          <Lead p={p} now={now} quiet={quiet} />
        ) : (
          // A room is football's. Here it's the app, with your couch, and it says so.
          <a key={on} data-app-sport={on} href={inApp(!!p.here, `/league/${sport.to}/schedule`)} className="gl-fade nd-press block min-h-[112px] rounded-[4px] px-3.5 pb-3 pt-2.5 focus-visible:outline-2 focus-visible:outline-white short:min-h-0" style={{ background: `color-mix(in oklab, ${sport.colour} 60%, #06080c)` }}>
            <b className="type-title block leading-none">
              <Fit max={34}>{`${sport.name} with your couch`}</Fit>
            </b>
            <span className="mt-2 flex items-center justify-between gap-3">
              <span className="min-w-0 leading-tight">
                <span className="block text-row font-bold">In the app, with friends</span>
                <span className="block text-body-small font-semibold">{sport.has}</span>
              </span>
              <span className={`type-caption gl-22 grid h-11 flex-none place-items-center rounded-[3px] px-5 leading-none ${quiet ? "bg-black/40" : "bg-chyron text-chyron-foreground"}`}>Open</span>
            </span>
          </a>
        )}
        <StartRoom p={p} football={!nfl} className="mt-2" />
      </div>
      <Rest p={p} now={now} all={!nfl}>
        <Sports here={!!p.here} onNfl={() => (setOn("nfl"), toTop())} rows fans />
        <Shows here={!!p.here} wall />
      </Rest>
    </>
  );
}

const SEATS: Who[] = ["dev", "you", "maya", "sam"];
/** Somebody on a box: what they said to it, how it came out, what they say of it, and a hop as its letter goes in. */
function Seated({ who, now, letter, size }: { who: Who; now: Now; letter: string | undefined; size: number }) {
  const n = SEATS.indexOf(who);
  const q = SCENES[now.league].asked;
  const has = !!q && now.at >= q.from[who];
  const came = !!q && now.at >= q.came;
  const right = came && q.says[who] === q.right;
  const line = !now.showing && now.big.say?.[0] === who ? now.big.say[1] : null;
  return (
    <span className="relative flex flex-col items-center justify-end" data-seat={who}>
      {line && (
        <span key={line} className={`absolute bottom-[calc(100%-30px)] z-20 w-max max-w-[210px] ${n < 2 ? "left-0" : "right-0"}`}>
          <span className="pl-pop block rounded-[5px] bg-white px-3 py-2 text-[17px] font-bold leading-[1.15] text-[#0b0e15] shadow-[0_10px_24px_rgba(0,0,0,.5)]">{line}</span>
        </span>
      )}
      <span className="mb-1.5 block h-7">
        {has && (
          <b className={`pl-pop type-caption block whitespace-nowrap rounded-[3px] px-2 py-1 text-[20px] leading-none ${right ? "bg-white text-[#0b0e15]" : came ? "bg-black/60 text-white/75" : "bg-black/70 text-white"}`}>{q.answers[q.says[who]]}</b>
        )}
      </span>
      <span className={`pl-tip block ${came && !right ? "pl-over" : ""}`} style={{ ["--pl-lean" as string]: `${n % 2 ? -13 : 13}deg` }}>
        <span key={`${letter ?? ""}${has}${right}${line ?? ""}`} className={`block ${right && !line ? "gl-cheer" : letter || has || line ? "gl-hop" : ""}`} style={{ animationDelay: right && !line ? `${n * 70}ms` : undefined }}>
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
  const [on] = usePlaying(useOrder(), box, gone);
  return (
    <>
      <div className="relative isolate overflow-hidden pb-3">
        <Ground league={on.league} />
        <div className="relative">
          <Head here={!!p.here} />
        </div>
        <div ref={box} className="relative h-[406px]">
          <Says className="px-4" short />
          {/* (A shade smaller than on the others: it's what they're watching.) */}
          <div className="mt-2.5 h-[446px] overflow-hidden px-2" style={{ zoom: 0.8 }}>
            <TwoPhones now={on} />
          </div>
          <div aria-hidden className="absolute inset-x-4 bottom-0 z-20 grid grid-cols-4 gap-1.5">
            {SEATS.map((w, i) => (
              <Seated key={w} who={w} now={on} letter={p.code[i]} size={80} />
            ))}
          </div>
          {gone && <Theirs p={p} className="z-30!" />}
        </div>
        {p.rooms && (
          <div className="relative px-4">
            <Letters p={p} tall={58} label={false} />
            <p role="status" className="mt-2 text-center text-row font-bold">
              {p.look && "why" in p.look ? "Nobody’s there. Check the letters" : "Got a friend’s code? Put it in"}
            </p>
          </div>
        )}
      </div>
      <div className="relative z-10 px-4 pt-3">
        <StartRoom p={p} className="mb-2" />
        <Lead p={p} now={now} quiet={calls(p)} />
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
    <main data-door={p.look && "found" in p.look ? "found" : "code"} data-offer={openTo(p) ? "lobbies" : p.offer ? (p.offer.lead?.mode ?? "back") : "looking"} data-look={which} className="relative isolate min-h-[100svh] overflow-x-clip text-white">
      <Which {...p} />
    </main>
  );
}
