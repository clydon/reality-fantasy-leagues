"use client";

// Parts of the front door (landing/landing.tsx is the door): its top, its foot, games in two across, and the way back to last night. Never a score, nor anything that hints at one:
// somebody who recorded the game lands here too.
import { ChevronRight } from "lucide-react";
import { Wordmark } from "../new/ui/bars";
import SMALL from "../lib/small-print.json";
import { SITE } from "./base";
import type { Card } from "./board";
import { TileTeams } from "./team";
import { Halves } from "./parts";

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
/** The foot of every door: whose it is, and the way to the rest of it. Nothing here is AI's, so it doesn't say it is. */
export const Foot = () => (
  <footer data-small className="mt-9 grid gap-2 border-t border-white/15 pt-4 type-small text-white/70">
    <p>{SMALL.fun}</p>
    <p>{SMALL.apartPlay} Scores and photos from ESPN.</p>
    <p className="-my-2 flex flex-wrap gap-x-5">
      {[["/", "Make a game of any show"], ["/about", "About"], ["/privacy", "Privacy"]].map(([to, say]) => (
        <a key={to} href={to} className="inline-flex min-h-11 min-w-11 items-center font-bold text-white underline underline-offset-[3px]">
          {say}
        </a>
      ))}
    </p>
  </footer>
);
const nameOf = (c: Pick<Card, "teams">) => c.teams.map((t) => t.name).join(" at ");
const Dot = () => <i aria-hidden className="size-2 flex-none rounded-full bg-live" />;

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
