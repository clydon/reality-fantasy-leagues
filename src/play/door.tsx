"use client";

// The front door (docs/design-round/guests-shape.md, "The door"). While the rooms are shut (scripts/play/build.js): what this is, you, and the
// biggest game there is to play, one tap away. With them open, the code is first (`CodeDoor`). Never a score, nor anything that hints at one:
// somebody who recorded the game lands here too.
import { ChevronRight } from "lucide-react";
import { Wordmark } from "../new/ui/bars";
import SMALL from "../lib/small-print.json";
import { SITE } from "./base";
import type { Card } from "./board";
import { CodeBox } from "./code";
import { wasIn, type Me } from "./keep";
import { MeRow } from "./me";
import { TileTeams } from "./team";
import { Bar, Fields, Fit, Halves } from "./parts";
import type { Look } from "./room/link";

export interface Offer {
  lead: Card | null;
  /** The lead's a game you're in the middle of, with this many points. */
  going: number | null;
  live: Card[];
  back: Card[];
  next: Card[];
}

/** To the app: in, for whoever's got an account and isn't; home, for whoever is. */
export const Way = ({ here }: { here: boolean }) => (
  <a data-way={here ? "home" : "in"} href={here ? "/home" : `${SITE}/signin`} className="nd-press flex h-11 items-center text-row font-bold focus-visible:outline-2 focus-visible:outline-white">
    {here ? "Home" : "Sign in"}
  </a>
);
/** The top of every door. Whose it is leads to the front page: somebody a search brought here has never seen it. */
export const Top = ({ here }: { here: boolean }) => (
  <header className="flex items-center justify-between px-4 pt-[calc(12px+env(safe-area-inset-top,0px))]">
    <a href="/" aria-label="Game Your Show" className="nd-press -my-1 flex h-[52px] origin-left scale-[.86] items-center focus-visible:outline-2 focus-visible:outline-white">
      <Wordmark />
    </a>
    <Way here={here} />
  </header>
);
/** What this is, for somebody with no code and no friend who's told them: two short lines over the code, so the boxes are still the first thing to tap. */
export const What = () => (
  <div className="-mt-2 mb-3">
    <h1 className="text-row font-bold">The party game for football on TV</h1>
    <p className="text-body-small text-white/85">Call what happens next. Free, no account.</p>
  </div>
);
/** The foot of every door: whose it is, and the way to the rest of it. Nothing here is AI's, so it doesn't say it is. */
export const Foot = () => (
  <footer data-small className="mt-9 grid gap-2 border-t border-white/15 pt-4 type-small text-white/70">
    <p>{SMALL.fun}</p>
    <p>{SMALL.apartPlay} Scores and photos from ESPN.</p>
    <p className="-my-2 flex flex-wrap gap-x-5">
      {[["/", "Make a game of any show"], ["/about", "About"]].map(([to, say]) => (
        <a key={to} href={to} className="inline-flex min-h-11 min-w-11 items-center font-bold text-white underline underline-offset-[3px]">
          {say}
        </a>
      ))}
    </p>
  </footer>
);
const nameOf = (c: Pick<Card, "teams">) => c.teams.map((t) => t.name).join(" at ");
/** One that's about to start: "Starts at 8:15 PM". */
const soonWords = (c: Card) => c.when.replace(/^Today, /, "Starts at ");
const Dot = () => <i aria-hidden className="size-2 flex-none rounded-full bg-live" />;

export function Door({ me, here = false, onMe, offer, onPlay }: { me: Me | null; /** Signed in. */ here?: boolean; onMe: (me: Me) => void; /** Null while ESPN's being asked. */ offer: Offer | null; onPlay: (c: Card) => void }) {
  const lead = offer?.lead ?? null;
  const live = lead?.mode === "live";
  return (
    <main data-door={offer ? (lead?.mode ?? "back") : "looking"} className="relative flex min-h-[100svh] flex-col text-white">
      <Top here={here} />
      <form
        className="px-4 pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (lead) onPlay(lead);
        }}
      >
        <h1 className="type-title">
          <Fit max={64}>Call what happens next</Fit>
        </h1>
        <p className="mb-5 mt-3 text-body text-white/85">Pick an answer, win points. Nothing to sign up for.</p>
        <MeRow me={me} onMe={onMe} />
        {/* The game and its button are one thing to tap; its place is kept while ESPN's asked, so nothing under a thumb moves. */}
        <div className="relative mt-3" data-lead={lead?.event ?? ""}>
          <div className="relative isolate flex h-[104px] flex-col justify-end overflow-hidden rounded-t-[3px] bg-[#1d2331] px-3.5 pb-3">
            {lead && (
              <div className="gl-fade">
                <Halves teams={lead.teams} />
                <b className="type-caption block leading-none [text-shadow:0_2px_10px_rgba(0,0,0,.45)]">
                  <Fit max={36}>{nameOf(lead)}</Fit>
                </b>
                <span className="mt-2 flex items-center gap-2 text-body-small font-semibold">
                  {live && <Dot />}
                  {live ? lead.when : lead.mode === "back" ? `${lead.when}, play by play` : soonWords(lead)}
                  {here && <TileTeams teams={lead.teams} className="ml-auto" />}
                </span>
              </div>
            )}
          </div>
          <Bar
            type="submit"
            data="play"
            disabled={!lead}
            title={offer?.going != null ? "Carry on" : "Play"}
            line={!lead ? "Finding a game" : offer?.going != null ? `Where you left it, with ${offer.going} points` : live ? "Straight in, beside your TV or without it" : lead.mode === "next" ? "Your first question comes as it starts" : "20 minutes. Drawn, not video"}
            end={lead ? <ChevronRight className="size-7" strokeWidth={2.75} aria-hidden /> : undefined}
          />
          {lead && <button type="submit" tabIndex={-1} aria-hidden data-lead-picture className="absolute inset-x-0 top-0 h-[104px]" />}
        </div>
      </form>
      <div className="px-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))]">
        {!!offer?.live.length && <Cells title={live ? "Also on now" : "On now"} cards={offer.live} onPlay={onPlay} here={here} />}
        {!!offer?.back.length && <Cells title={lead?.mode === "back" ? "Or another one" : "Or one that’s over"} cards={offer.back} onPlay={onPlay} here={here} />}
        {!!offer?.next.length && (
          <section className="gl-fade mt-6" data-next>
            <h2 className="mb-1 text-row font-bold">Next live</h2>
            <ul>
              {offer.next.map((c) => (
                <li key={c.event} className="flex items-baseline justify-between gap-3 border-b border-white/15 py-2.5 text-body last:border-0">
                  <span className="font-semibold">{nameOf(c)}</span>
                  <span className="flex-none text-body-small text-white/75">{c.when}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <Foot />
      </div>
    </main>
  );
}

/** Back to the last page of one that's over. */
export const LastNight = ({ teams, open }: { teams: string; open: () => void }) => (
  <button type="button" data-last-night onClick={open} className="nd-press -mt-1 mb-6 flex min-h-[58px] w-full items-center justify-between rounded-[3px] bg-white/[.14] px-3.5 py-2 text-left focus-visible:outline-2 focus-visible:outline-white">
    <span className="min-w-0">
      <b className="block text-body font-bold">Last time</b>
      <span className="block truncate text-body-small text-white/85">{teams}</span>
    </span>
    <ChevronRight className="size-5 flex-none" aria-hidden />
  </button>
);
/** The door once there are rooms (docs/design-round/guests-shape.md, "The door"): the code, your name, Play, in the order they're said to you. No
 *  code: what there is to play now, a room of your own, and the rest as it was. */
export function CodeDoor({ full, me, here = false, last = null, onMe, offer, onPlay, code, onCode, look, onJoin, onStart }: { /** Public lobbies are used up for the day: when there are more. */ full?: string; me: Me | null; /** Signed in. */ here?: boolean; /** A night that's over, and nobody's kept: back to its last page. */ last?: { teams: string; open: () => void } | null; onMe: (me: Me) => void; offer: Offer | null; onPlay: (c: Card) => void; code: string; onCode: (x: string) => void; look: Look | null; onJoin: () => void; onStart: () => void }) {
  const found = look && "found" in look ? look.found : null;
  const lead = offer?.lead ?? null;
  const live = lead?.mode === "live";
  const shut = found?.door === "no" && !wasIn(found.code);
  return (
    <main data-door={found ? "found" : "code"} data-offer={offer ? (lead?.mode ?? "back") : "looking"} className="relative isolate flex min-h-[100svh] flex-col text-white">
      {/* The room's own game comes up behind it as it's found. */}
      <span aria-hidden className="absolute inset-x-0 top-0 -z-10 block h-[560px]">
        <span className="absolute inset-0 block transition-opacity duration-300" style={{ opacity: found ? 1 : 0 }}>
          {found && <Fields sides={found.game.teams.map((t) => ({ color: t[1] || null }))} lit="both" />}
        </span>
        <span className="absolute inset-0 block bg-[linear-gradient(180deg,transparent_46%,#06080c)]" />
      </span>
      <Top here={here} />
      <form
        className="px-4 pt-4"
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
            <Bar disabled title="Not just now" line="Ask them to open it, or play below" tone="glass" data="join" />
          ) : found ? (
            <Bar type="submit" title="Play" data="join" line={wasIn(found.code) ? "Back to your place" : found.full ? "It’s full, so on your own: the same questions" : found.door === "ask" ? `Asks ${found.host.name} first` : here ? "The night’s kept for you" : "Nothing to sign up for"} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
          ) : (
            <Bar type="submit" disabled title="Play" line="Type the code first" tone="glass" data="join" />
          )}
        </div>
      </form>
      <section data-no-code className="px-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))] pt-7">
        {last && <LastNight {...last} />}
        <h2 className="gl-22 mb-2.5 font-bold">No code?</h2>
        {full && (
          <p role="status" data-lobbies-full className="mb-2.5 text-body leading-snug text-white/90">
            Public rooms are full for today, and open again at {full}. Your friends’ private rooms are still open.
          </p>
        )}
        <button type="button" data-lead={lead?.event ?? ""} data-bar="play" disabled={!lead} onClick={() => lead && onPlay(lead)} className="nd-press relative isolate flex min-h-[112px] w-full items-end justify-between overflow-hidden rounded-[3px] bg-[#1d2331] px-3.5 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
          {lead && (
            <span className="gl-fade min-w-0">
              <Halves teams={lead.teams} />
              <span className="block text-body-small font-bold">{offer?.going != null ? `Carry on, with ${offer.going} points` : live ? "Play now, and call what happens next" : lead.mode === "next" ? soonWords(lead) : `Play ${lead.when.replace(/^./, (x) => x.toLowerCase()).replace(/^(monday|tuesday|wednesday|thursday|friday|saturday|sunday|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/, (x) => x.replace(/^./, (y) => y.toUpperCase()))} back, in 20 minutes`}</span>
              <b className="type-caption gl-34 mt-1.5 block leading-none [text-shadow:0_2px_10px_rgba(0,0,0,.45)]">{nameOf(lead)}</b>
              <span className="mt-2 flex items-center gap-2 text-body-small font-semibold">
                {live && <Dot />}
                {live ? lead.when : "On your own, against four bots"}
                {here && <TileTeams teams={lead.teams} className="ml-1" />}
              </span>
            </span>
          )}
          {/* A game on its way, in a game's shape: its two halves, its line and its name. */}
          {!lead && (
            <span className="min-w-0">
              <span aria-hidden className="absolute inset-y-0 left-1/2 right-0 -z-10 block bg-white/[.06] [clip-path:polygon(18px_0,100%_0,100%_100%,0_100%)]" />
              <span className="block text-body-small font-bold">Finding a game</span>
              <span aria-hidden className="mt-2 block h-[30px] w-[210px] rounded-[2px] bg-white/[.12]" />
              <span aria-hidden className="mt-2.5 block h-3 w-[130px] rounded-[2px] bg-white/[.12]" />
            </span>
          )}
          <ChevronRight className="mb-1 size-7 flex-none" strokeWidth={2.75} aria-hidden />
        </button>
        <button type="button" data-bar="start-one" onClick={onStart} className="nd-press mt-1.5 flex h-[58px] w-full items-center justify-between rounded-[3px] bg-white/[.14] px-3.5 text-left focus-visible:outline-2 focus-visible:outline-white">
          <b className="text-body font-bold">Start a private room</b>
          <ChevronRight className="size-5" aria-hidden />
        </button>
        {!!offer?.live.length && <Cells title={live ? "Also on now" : "On now"} cards={offer.live} onPlay={onPlay} here={here} />}
        {!!offer?.back.length && <Cells title={lead?.mode === "back" ? "Or another one" : "Or one that’s over"} cards={offer.back} onPlay={onPlay} here={here} />}
        <Foot />
      </section>
    </main>
  );
}

export function Cells({ title, cards, onPlay, here = false }: { title: string; cards: Card[]; onPlay: (c: Card) => void; /** Signed in: with the two teams' marks. */ here?: boolean }) {
  return (
    <section className="gl-fade mt-6">
      <h2 className="mb-2 text-row font-bold">{title}</h2>
      <ul className="grid grid-cols-2 gap-1.5">
        {cards.map((c) => (
          <li key={c.event}>
            <button type="button" data-game={c.event} onClick={() => onPlay(c)} className="nd-press relative isolate flex h-full min-h-[84px] w-full flex-col justify-end overflow-hidden rounded-[3px] px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              <Halves teams={c.teams} />
              {here && <TileTeams teams={c.teams} className="mb-auto pb-2.5" />}
              <b className="type-caption gl-20 line-clamp-2 flex-none leading-none max-[349px]:text-[17px]! [text-shadow:0_1px_6px_rgba(0,0,0,.5)]">{nameOf(c)}</b>
              <span className="mt-1.5 flex items-center gap-1.5 text-detail font-semibold">
                {c.mode === "live" && <Dot />}
                {c.when}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
