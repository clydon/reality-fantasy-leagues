"use client";

// The front door with no code on it yet (docs/design-round/guests-shape.md, "The door"): what this is, you, and the biggest game there is to play,
// one tap away. When rooms are built the code takes the heading's place and everything under it stays (`code`). Never a score, nor anything that
// hints at one: somebody who recorded the game lands here too.
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { Wordmark } from "../new/ui/bars";
import SMALL from "../lib/small-print.json";
import { colourField } from "../new/sports/team-field";
import { SITE } from "./base";
import type { Card } from "./board";
import type { Me } from "./keep";
import { MeRow } from "./me";
import { Bar, Fit } from "./parts";

export interface Offer {
  lead: Card | null;
  /** The lead's a game you're in the middle of, with this many points. */
  going: number | null;
  live: Card[];
  back: Card[];
  next: Card[];
}

const nameOf = (c: Pick<Card, "teams">) => c.teams.map((t) => t.name).join(" at ");
const css = (c: string | null) => (c ? `#${c.replace("#", "")}` : "#4a4558");
const Dot = () => <i aria-hidden className="size-2 flex-none rounded-full bg-live" />;

/** A game's picture: its two teams' colours on the slant. */
function Halves({ teams }: { teams: Card["teams"] }) {
  return (
    <span aria-hidden className="absolute inset-0 -z-10 block">
      {teams.map((t, i) => (
        <span key={i} className={`absolute inset-y-0 block ${i ? "left-[calc(50%-9px)] right-0 [clip-path:polygon(18px_0,100%_0,100%_100%,0_100%)]" : "left-0 right-[calc(50%-9px)]"}`} style={{ background: `linear-gradient(${i ? 250 : 110}deg, ${colourField(css(t.color), "lit", !i)}, ${colourField(css(t.color), "rest", !i)} 90%)` }} />
      ))}
    </span>
  );
}

export function Door({ me, onMe, offer, onPlay, code }: { me: Me | null; onMe: (me: Me) => void; /** Null while ESPN's being asked. */ offer: Offer | null; onPlay: (c: Card) => void; /** The room's code, once there are rooms: first on the page. */ code?: ReactNode }) {
  const lead = offer?.lead ?? null;
  const live = lead?.mode === "live";
  return (
    <main data-door={offer ? (live ? "live" : "back") : "looking"} className="relative flex min-h-[100svh] flex-col text-white">
      <header className="flex items-center justify-between px-4 pt-[calc(12px+env(safe-area-inset-top,0px))]">
        <span className="block origin-left scale-[.86]">
          <Wordmark />
        </span>
        <a href={`${SITE}/signin`} className="nd-press flex h-11 items-center text-row font-bold focus-visible:outline-2 focus-visible:outline-white">
          Sign in
        </a>
      </header>
      <form
        className="px-4 pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (lead) onPlay(lead);
        }}
      >
        {code ?? (
          <>
            <h1 className="type-title">
              <Fit max={64}>Call what happens next</Fit>
            </h1>
            <p className="mb-5 mt-3 text-body text-white/85">Pick an answer, win points. Nothing to sign up for.</p>
          </>
        )}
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
                  {live ? lead.when : lead.mode === "back" ? `${lead.when}, play by play` : lead.when}
                </span>
              </div>
            )}
          </div>
          <Bar
            type="submit"
            data="play"
            disabled={!lead}
            title={offer?.going != null ? "Carry on" : "Play"}
            line={!lead ? "Finding a game" : offer?.going != null ? `Where you left it, with ${offer.going} points` : live ? "Straight in, beside your TV or without it" : "20 minutes. Drawn, not video"}
            end={lead ? <ChevronRight className="size-7" strokeWidth={2.75} aria-hidden /> : undefined}
          />
          {lead && <button type="submit" tabIndex={-1} aria-hidden data-lead-picture className="absolute inset-x-0 top-0 h-[104px]" />}
        </div>
      </form>
      <div className="px-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))]">
        {!!offer?.live.length && <Cells title={live ? "Also on now" : "On now"} cards={offer.live} onPlay={onPlay} />}
        {!!offer?.back.length && <Cells title={lead?.mode === "back" ? "Or another one" : "Or one that’s over"} cards={offer.back} onPlay={onPlay} />}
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
        {/* Nothing here is AI's, so it doesn't say it is. */}
        <footer data-small className="mt-9 grid gap-2 border-t border-white/15 pt-4 type-small text-white/70">
          <p>{SMALL.fun}</p>
          <p>
            {SMALL.apartPlay} Scores and photos from ESPN.{" "}
            <a href={`${SITE}/about`} className="-my-3 inline-flex min-h-11 items-center font-bold text-white underline underline-offset-[3px]">
              About
            </a>
          </p>
        </footer>
      </div>
    </main>
  );
}

function Cells({ title, cards, onPlay }: { title: string; cards: Card[]; onPlay: (c: Card) => void }) {
  return (
    <section className="gl-fade mt-6">
      <h2 className="mb-2 text-row font-bold">{title}</h2>
      <ul className="grid grid-cols-2 gap-1.5">
        {cards.map((c) => (
          <li key={c.event}>
            <button type="button" data-game={c.event} onClick={() => onPlay(c)} className="nd-press relative isolate flex h-full min-h-[84px] w-full flex-col justify-end overflow-hidden rounded-[3px] px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              <Halves teams={c.teams} />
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
