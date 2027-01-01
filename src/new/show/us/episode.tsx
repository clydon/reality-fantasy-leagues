"use client";

// How an episode went on a show, for all of us (docs/design-round/show-games-tab-spec.md, 8): a line a game, a column a person, and what that night gave
// each: +7, a tick on a pick that stayed, a cross on one that went. The arrows go back to the first and never past where you are. Under it, what else we
// played: the games that were that episode's alone, and who won them. The league's one sheet (couch/us/everybodys.tsx), pushed over the Games tab.

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { epTitle } from "@/lib/game/show-words";
import { inOrder, nightsOfUs, ours, usIn } from "@/lib/game/show-us";
import { Everybodys, type SheetHead, type SheetLine } from "../../couch/us/everybodys";
import { leaveFrom } from "../../couch/us/leave-from";
import { Steps } from "../../couch/us/steps";
import { GameLines, type OnLine } from "../../couch/us/whats-on";
import type { GameView } from "../../data";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { PushedPage } from "../../ui/page";
import type { ShowData } from "../use-show";
import { NightMark } from "./marks";
import { bestNight, nightNum, nightOf, playersIn } from "./table";

export interface EpisodeIn {
  show: ShowData;
  /** The couch's games here that two of us or more are in, over or not. */
  games: GameView[];
  /** The games that were this episode's alone, and who won each. */
  alone: (n: number) => OnLine[];
  /** Only the ones from this episode on are here yet (null: all of them), and how to get the ones before. */
  older: number | null;
  onOlder: () => void;
  me: string;
  /** The last episode you've seen. */
  ep: number;
  nameOf: (g: GameView) => string;
  nameFor: (id: string, was: string) => string;
  /** The last episode a friend's seen, where that's less than you. */
  behind: (id: string) => number | null;
  onPerson: (id: string) => void;
}
export function EpisodePage({ open, onClose, ...x }: EpisodeIn & { open: boolean; onClose: () => void }) {
  const asked = Number(useSearchParams().get("n")) || null;
  const [on, setOn] = useState<number | null>(null);
  // (Its own while it's open; opened again it's on the one it's opened for. Back from a page over it finds the one you left on: leaveFrom.)
  if (asked === null && on !== null) setOn(null);
  const n = Math.min(on ?? asked ?? x.ep, x.ep);
  return (
    <PushedPage open={open} onClose={onClose} title={asked === null ? "" : epTitle(x.show.words, n, "long")} back="Games">
      {asked !== null && <Body {...x} n={n} onStep={setOn} />}
    </PushedPage>
  );
}

function Body({ show, games, alone, older, onOlder, me, ep, nameOf, nameFor, behind, onPerson, n, onStep }: EpisodeIn & { n: number; onStep: (n: number) => void }) {
  const seasonId = show.header?.seasonId ?? "";
  const all = ours(games);
  const eps = nightsOfUs(all, ep);
  const [prev, next] = [eps.filter((k) => k < n).at(-1), eps.find((k) => k > n)];
  const there = all.filter((g) => g.plays.episodes.includes(n));
  // You first, then as the table has us; whoever was in one of these games that night.
  const people = inOrder(playersIn(all, me, nameFor), all).filter((p) => there.some((g) => usIn(g).some((r) => r.userId === p.id)));
  const who = [...people.filter((p) => p.you), ...people.filter((p) => !p.you)];
  const unseen = (id: string) => ((at) => at !== null && at < n)(behind(id));
  const leave = () => leaveFrom({ n: String(n) });
  const heads: SheetHead[] = who.map((p) => ({ id: p.id, name: p.name, you: p.you, under: unseen(p.id) ? "Hasn’t seen it" : undefined, onOpen: p.you ? undefined : () => (leave(), onPerson(p.id)) }));
  const lines: SheetLine[] = there.map((g) => {
    const nights = who.map((p) => nightOf(g, p.id, n));
    const best = bestNight(nights);
    return {
      key: g.leagueId,
      label: (
        <NavLink href={paths.gamePage(seasonId, g.leagueId)} onClick={leave} className="nd-press flex min-h-11 w-full items-center text-pretty text-row font-semibold [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">
          {nameOf(g)}
        </NavLink>
      ),
      cells: nights.map((x, j) => <NightMark key={who[j].id} x={x} lit={best === null || nightNum(x) === best} none={unseen(who[j].id) ? "hasn’t seen it yet" : "not in it then"} />),
    };
  });
  const only = alone(n);
  const short = older !== null && n < older;
  useEffect(() => {
    if (short) onOlder();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `onOlder` is made anew each time, and always asks for the next page
  }, [short, older]);
  return (
    <div data-episode-went={n} className="px-4 pb-16">
      <div className="-mx-1.5 pt-2">
        <Steps label={n === ep ? "The last one you’ve seen" : epTitle(show.words, n, "long")} prev={prev === undefined ? null : String(prev)} next={next === undefined ? null : String(next)} onStep={(k) => onStep(Number(k))} />
      </div>
      <div className="pt-1">
        {lines.length > 0 ? <Everybodys what="What it got us" heads={heads} lines={lines} data={String(n)} /> : <p className="rounded-[4px] bg-card px-3.5 py-3.5 text-row text-muted-foreground">None of our games counted it.</p>}
        {only.length > 0 && <GameLines title="What else we played" lines={only.map((x) => ({ ...x, onLeave: leave }))} />}
      </div>
    </div>
  );
}
