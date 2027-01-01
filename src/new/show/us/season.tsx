"use client";

// All season on a show, for all of us (docs/design-round/show-games-tab-spec.md, 8): a game at a time, everybody's number after each episode with their face at
// the end of their line, who won each episode, and the way to the game. Then each friend, game by game. The league's season (couch/us/season.tsx), on a game
// of ours. Pushed over the Games tab.

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { epTitle } from "@/lib/game/show-words";
import { seasonOf, wonNights } from "@/lib/game/show-season";
import { columns, inOrder, ours, usIn } from "@/lib/game/show-us";
import { AddedUp, WonEach } from "../../couch/us/season";
import { Seat } from "../../couch/us/seat";
import type { GameView } from "../../data";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { PushedPage } from "../../ui/page";
import type { ShowData } from "../use-show";
import { playersIn } from "./table";

const DOOR = "nd-press flex min-h-[52px] w-full items-center gap-2.5 border-t border-border px-3.5 py-1.5 text-left text-row font-semibold first:border-t-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";
/** So many faces at the ends of the lines: past it, the first three and you, and the rest are faint. */
const FACES = 5;

export interface SeasonIn {
  show: ShowData;
  /** The couch's games here that two of us or more are in, over or not. */
  games: GameView[];
  me: string;
  nameOf: (g: GameView) => string;
  nameFor: (id: string, was: string) => string;
  onPerson: (id: string) => void;
  onEpisode: (n: number) => void;
}
export function SeasonPage({ open, onClose, ...x }: SeasonIn & { open: boolean; onClose: () => void }) {
  // (Nothing's added up till it's been opened; then it stays, so it slides away whole.)
  const [was, setWas] = useState(false);
  if (open && !was) setWas(true);
  return (
    <PushedPage open={open} onClose={onClose} title="Our season" back="Games">
      {was && <Body {...x} />}
    </PushedPage>
  );
}

function Body({ show, games, me, nameOf, nameFor, onPerson, onEpisode }: SeasonIn) {
  const all = ours(games);
  const [at, setAt] = useState<string | null>(null);
  const g = all.find((x) => x.leagueId === at) ?? columns(all)[0];
  if (!g) return <p className="px-4 pt-6 text-row text-muted-foreground">Nothing to add up yet.</p>;
  const people = inOrder(playersIn(all, me, nameFor), all);
  const nameIn = (id: string) => people.find((p) => p.id === id)?.name ?? "";
  const s = seasonOf(g);
  const turn = (n: number) => ({ key: String(n), label: epTitle(show.words, n, "long"), short: String(n) });
  const byPlace = [...usIn(g)].sort((a, b) => a.place - b.place).map((r) => r.userId!);
  const faces = new Set(byPlace.length > FACES ? [...byPlace.slice(0, 3), me] : byPlace);
  const nights = wonNights(g).map(({ n, who }) => ({ ...turn(n), who: who.map((id) => ({ id, name: nameIn(id) })) }));
  const won = nights.some((n) => n.who.length) && <WonEach title={`Who won each ${show.words.episode.toLowerCase()}`} turns={nights} level="You were level" onOpen={(k) => onEpisode(Number(k))} bare />;
  const way = (
    <NavLink href={paths.gamePage(show.header?.seasonId ?? "", g.leagueId)} data-season-open className={`${DOOR} justify-between border-t! font-semibold`}>
      <span className="min-w-0 text-pretty">{`Open ${nameOf(g)}`}</span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </NavLink>
  );
  const others = people.filter((p) => !p.you);
  return (
    <div data-our-season={g.leagueId} className="flex flex-col gap-3 px-4 pb-16 pt-4">
      {all.length > 1 && (
        <div role="group" aria-label="Which game" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
          {all.map((x) => (
            <button key={x.leagueId} type="button" data-season-game={x.leagueId} aria-pressed={x === g} onClick={(e) => (setAt(x.leagueId), e.currentTarget.scrollIntoView({ block: "nearest", inline: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }))} className={`nd-press h-11 flex-none rounded-[3px] px-3.5 text-row font-semibold ${x === g ? "chosen" : "bg-card text-muted-foreground"} focus-visible:outline-2 focus-visible:outline-foreground`}>
              {nameOf(x)}
            </button>
          ))}
        </div>
      )}
      <div key={g.leagueId}>
        {s ? (
          <AddedUp
            title={s.what}
            turns={s.episodes.map((n) => ({ ...turn(n), label: epTitle(show.words, n, "short") }))}
            start={s.start}
            lines={s.lines.map((l) => ({ id: l.id, name: nameIn(l.id), you: l.id === me, at: l.at, from: 0, quiet: !faces.has(l.id) }))}
            more={<>{won}{way}</>}
          />
        ) : (
          <div className="overflow-hidden rounded-[4px] bg-card [&>*:first-child]:border-t-0!">{won}{way}</div>
        )}
      </div>
      {others.length > 0 && (
        <div className="overflow-hidden rounded-[4px] bg-card">
          {others.slice(0, FACES).map((p) => (
            <button key={p.id} type="button" data-season-door={p.id} onClick={() => onPerson(p.id)} className={DOOR}>
              <Seat id={p.id} name={p.name} size={26} />
              <span className="min-w-0 flex-1 text-pretty leading-tight">{people.some((x) => x.you) ? `You and ${p.name}, game by game` : `${p.name}, game by game`}</span>
              <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
