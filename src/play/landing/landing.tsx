"use client";

// The door of gameyourshow.com/play, for anybody (the user, 2026-12-27: "This landing page is a little dull"; "Let's mock up some slash play landing pages that is more exciting to users.
// They should see a phone view too. Show all sports we handle, NFL first"; three were drawn, and "My pick btw is A"). Two phones play, over the two teams' colours: a game's in front, a show's
// beside it. Under them what there is to do (do.tsx, which says what's so just now: public rooms or none, a game or none, no signal): a friend's four letters, a private room, the first game.
// A link with the letters in it is straight to that friend, whose room takes the place of the phones, so nothing under the letters moves. Rooms and the letters are football's: every other
// sport says what the app has for it, with your couch, and goes there.
import { lazy, Suspense, useSyncExternalStore } from "react";
import { ChevronRight } from "lucide-react";
import { PlaySplit } from "../../new/ui/play-live";
import { RejoinGame } from "../../new/ui/rejoin";
import { Foot, Top } from "../door";
import { liveSaid } from "../live-said";
import { useNowish } from "../open-door";
import { Fit } from "../parts";
import { inSeason, ORDER, SHOWS, SPORTS, type League } from "./acts";
import { calls, Lead, Letters, openTo, RestOfIt, StartRoom, taken, Theirs, type DoorProps } from "./do";
import { inApp } from "./in-app";
import { Ground, ShowPicture, TwoPhones, useBox, usePlaying, useQuiet } from "./phones";
import { useShows } from "./shows-next";

/** What's drawn on the sports' tiles: a tile is its colour and its words till it's here. */
const SurfaceLines = lazy(() => import("./surface").then((m) => ({ default: m.SurfaceLines })));
const City = lazy(() => import("./surface").then((m) => ({ default: m.City })));

const none = () => () => {};
/** The sports, whichever's being played first: football from August to its final, and then the rest have the phones till it's back. */
let known = "";
const orderNow = () => (known ||= inSeason(new Date()).join());
const useOrder = () => useSyncExternalStore(none, orderNow, () => ORDER.join()).split(",") as League[];

const toTop = () => scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });

/** The top: signed in, the bar the app's Games page has too, this half of it chosen (new/ui/play-live.tsx); else whose site it is, and the way in. */
const Head = ({ p, now }: { p: DoorProps; now: number }) =>
  p.here ? (
    <div className="px-4 pb-2 pt-[calc(8px+env(safe-area-inset-top,0px))]">
      <PlaySplit at="live" games={{ href: "/games" }} live={{ ...liveSaid(p.list, now), href: "/play" }} />
    </div>
  ) : (
    <Top here={false} />
  );
const Title = ({ children }: { children: string }) => (
  <h2 className="type-title mb-3 leading-none">
    <Fit max={44}>{children}</Fit>
  </h2>
);
const Says = ({ friends, known }: { friends: boolean; /** Signed in: they know what it is, and the bar over it has the room. */ known: boolean }) => (
  <div className="relative px-4">
    <h1 className="type-title leading-none">
      <Fit max={44}>Play along with the TV</Fit>
    </h1>
    {/* (On a short phone what's playing has its place.) */}
    {!known && <p className="mt-0.5 text-body font-semibold leading-tight text-white/95 max-[374px]:text-body-small short:hidden">{friends ? "Call what happens next with friends. Free." : "Call what happens next. Free."}</p>}
  </div>
);

// ---------- further down ----------

const PAIRS: Partial<Record<string, [League, string, string]>> = { nfl: ["nfl", "KC", "PHI"], nba: ["nba", "BOS", "OKC"], mlb: ["mlb", "TOR", "SD"], nhl: ["nhl", "EDM", "MTL"] };
/** Every sport there is: the NFL large, and on this page; the rest by what the app has for them, and there. */
function Sports({ here }: { here: boolean }) {
  return (
    <section data-sports className="px-4 pt-10">
      <Title>Whatever you watch</Title>
      <ul className="grid grid-cols-2 gap-1.5">
        {SPORTS.map((s, i) => {
          const [big, pair] = [s.key === "nfl", PAIRS[s.key]];
          const inside = (
            <>
              <span aria-hidden className="absolute inset-0 -z-10 block" style={{ background: `linear-gradient(105deg, color-mix(in oklab, ${s.colour} 86%, #06080c), color-mix(in oklab, ${s.colour} 48%, #06080c))` }}>
                <Suspense><SurfaceLines of={s.surface} strength={big ? 0.3 : 0.24} className="gl-fade" /></Suspense>
              </span>
              {pair && (
                <span aria-hidden className={`absolute flex ${big ? "right-2 top-3 gap-1 max-[349px]:origin-top-right max-[349px]:scale-[.72]" : "right-1.5 top-2"}`}>
                  <Suspense>
                    <City league={pair[0]} city={pair[1]} width={big ? 104 : 56} />
                    {big && <City league={pair[0]} city={pair[2]} width={104} />}
                  </Suspense>
                </span>
              )}
              <span className="mt-auto block w-full">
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
          const cls = `nd-press relative isolate flex h-full w-full flex-col overflow-hidden rounded-[4px] p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${big ? "min-h-[190px]" : "min-h-[132px]"}`;
          return (
            <li key={s.key} className={big || (i === SPORTS.length - 1 && i % 2 === 1) ? "col-span-2" : ""}>
              {s.to ? (
                <a data-sport={s.key} href={inApp(here, `/league/${s.to}/schedule`)} className={cls}>
                  {inside}
                </a>
              ) : (
                <button type="button" data-sport={s.key} onClick={toTop} className={cls}>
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
/** The shows: the app's, with your couch. They run off the side of the screen, so there's plainly more of them. */
function Shows({ here }: { here: boolean }) {
  const to = here ? "/home" : "/";
  return (
    <section data-shows className="pt-10">
      <div className="px-4">
        <Title>Your shows, too</Title>
      </div>
      <ul className="pl-swipe flex gap-1.5 overflow-x-auto px-4">
        {SHOWS.map((s) => (
          <li key={s.key} className="w-[172px] flex-none">
            <a href={to} data-show={s.key} className="nd-press block overflow-hidden rounded-[4px] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white">
              <ShowPicture show={{ ...s, tall: s.tall * 0.86 }} height={224} />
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

/** The whole of it. The phones are a phone's own shape, cut off straight two thirds down by what's under them; the first game runs under the fold before the letters or a private room do. */
export function DoorPage(all: DoorProps) {
  // A game they're going back to leads the page, so it isn't the first of today's as well: the next one is.
  const back = all.backs ?? [];
  const others = all.tonight?.filter((c) => !back.some((b) => b.open && b.event === c.event));
  const p = others?.length ? { ...all, tonight: others } : all;
  const now = useNowish();
  const box = useBox();
  const gone = taken(p);
  const quiet = useQuiet(!!p.offer);
  const [on] = usePlaying(useOrder(), box, gone, quiet);
  const here = !!p.here;
  const shows = useShows();
  return (
    <main data-door={p.look && "found" in p.look ? "found" : "code"} data-offer={openTo(p) ? "lobbies" : p.offer ? (p.offer.lead?.mode ?? "back") : "looking"} className="relative isolate min-h-[100svh] overflow-x-clip text-white">
      <div className="relative isolate overflow-hidden">
        <Ground league={on.league} />
        <div className="relative z-30">
          <Head p={p} now={now} />
        </div>
        {/* In the pitch's own place: they know what it is, they've just been in one. */}
        {back.length > 0 ? (
          <div className="relative z-30 grid gap-1.5 px-4">
            <h1 className="sr-only">Play live</h1>
            {back.map((b, i) => (
              <RejoinGame key={b.id} b={b} quiet={i > 0 || calls(p)} onClick={() => p.onBack?.(b)} />
            ))}
          </div>
        ) : (
          <Says friends={p.rooms} known={here} />
        )}
        <div ref={box} className="pl-room relative mt-2.5 px-2">
          <TwoPhones now={on} />
        </div>
        {gone && <Theirs p={p} />}
      </div>
      <div data-no-code className="relative z-10 bg-[#06080c] px-4 pt-2">
        {p.rooms && <Letters p={p} tall={46} />}
        <StartRoom p={p} className="mb-2 mt-2" />
        <Lead p={p} now={now} quiet={calls(p) || back.length > 0} />
      </div>
      <div className="relative bg-[#06080c] pb-[calc(20px+env(safe-area-inset-bottom,0px))]">
        <RestOfIt p={p} now={now} shows={shows} />
        {/* (Two screens further down: drawn with the phones, and till then the page is as long as it will be.) */}
        {quiet ? (
          <>
            <Sports here={here} />
            <Shows here={here} />
          </>
        ) : (
          <div aria-hidden className="h-[1780px]" />
        )}
        <section className="px-4 pt-4">
          <Foot />
          <p className="mt-2 type-small text-white/70">Play live is our free party game for football on TV, with nothing to sign up for. The friends in the phones are made up, and so is what they say.</p>
        </section>
      </div>
    </main>
  );
}
