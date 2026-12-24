"use client";

// A week's games (docs/design-round/league-games-spec.md, 3 to 6: "One sheet", inside Us): everybody's picks on every one of them, the week before and the
// one after on its arrows, then what else we played that week and how it went. Where a finished game of ours goes once it's off the Games tab. A league
// with games every night has a night's, and only the games somebody picked.

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useCouchGames, useCouchRound } from "../../data";
import { Everybodys, type SheetHead, type SheetLine } from "../../couch/us/everybodys";
import { Steps } from "../../couch/us/steps";
import { GameLines } from "../../couch/us/whats-on";
import { paths } from "../../routes";
import { Btn } from "../../ui/parts";
import { PushedPage } from "../../ui/page";
import { someNamed } from "@/lib/game/people-named";
import type { CouchRound, RoundGame } from "@/lib/sports/couch-picks";
import type { LeagueNow } from "@/lib/sports/league-now";
import { sportsGameName } from "@/lib/sports/play-name";
import { countOf, iconOf, lineName, pickOf, sheetUnder } from "@/lib/sports/us";
import { useGlances, useResults } from "../results";
import { clockOf, useNow } from "../scores";
import { useYourRows } from "../your-games";
import { leaveFrom } from "./pair";
import { GameWords, Said, useTeamsSaid } from "./round-parts";

/** The page's own keys in the address: which round, the game you left from, and the page it was opened from. */
export const WEEK_KEYS = ["round", "at", "from"];

export function WeekPage({ league, couchId, lnow, open, onClose, onPerson }: { league: string; couchId: string; lnow: LeagueNow | null; open: boolean; onClose: () => void; /** You and somebody, in this round. */ onPerson: (id: string, round: string, from: string) => void }) {
  const params = useSearchParams();
  const round = params.get("round");
  const [title, setTitle] = useState("");
  return (
    <PushedPage open={open} onClose={onClose} title={title} back={(open && params.get("from")) || "Games"}>
      {round && <Body league={league} couchId={couchId} lnow={lnow} round={round} at={params.get("at")} onPerson={onPerson} onTitle={setTitle} />}
    </PushedPage>
  );
}

/** What's said over a game: the day it was played, or the day and the hour it's to be. Nothing for a night's: they're all that night's. */
function over(g: RoundGame, unit: CouchRound["unit"]): string | null {
  if (!g.at) return null;
  const day = (o: Intl.DateTimeFormatOptions) => new Date(g.at!).toLocaleDateString("en-US", o);
  if (g.state === "to come") return unit === "night" ? clockOf(g.at) : `${day({ weekday: "long" })}, ${clockOf(g.at)}`;
  return unit === "night" ? null : day({ weekday: "long", month: "long", day: "numeric" });
}

function Body({ league, couchId, lnow, round, at, onPerson, onTitle }: { league: string; couchId: string; lnow: LeagueNow | null; round: string; at: string | null; onPerson: (id: string, round: string, from: string) => void; onTitle: (t: string) => void }) {
  const [on, setOn] = useState(round);
  const q = useCouchRound(couchId, league, on);
  const w = q.data ?? null;
  const team = useTeamsSaid(league, w);
  const page = useRef<HTMLDivElement>(null);
  const label = w?.round.label ?? "";
  useEffect(() => {
    if (label) onTitle(label);
  }, [label, onTitle]);
  // Back from a game of it: at that game.
  const landed = useRef(false);
  useEffect(() => {
    if (!w || landed.current) return;
    landed.current = true;
    const to = at && page.current?.querySelector(`[data-sheet-line="${CSS.escape(at)}"], [data-on="${CSS.escape(at)}"]`);
    if (to) requestAnimationFrame(() => to.scrollIntoView({ block: "center" }));
  }, [w, at]);
  const step = (to: string) => (setOn(to), page.current?.closest('[role="dialog"]')?.scrollTo({ top: 0 }));
  const leave = (id: string) => leaveFrom({ round: on, at: id });
  return (
    <div ref={page} data-week={on} className="px-4 pb-16">
      <div className="-mx-1.5 pt-2">
        <Steps label={w?.round.said ?? ""} prev={w?.before ?? null} next={w?.after ?? null} onStep={step} />
      </div>
      {q.isError ? (
        <div className="mt-2 flex items-center gap-3 rounded-[4px] bg-card py-2.5 pl-3.5 pr-2.5">
          <span className="min-w-0 flex-1 text-row">This didn’t load.</span>
          <Btn className="h-11 flex-none px-4" lock={false} action={() => q.refetch()}>
            Try again
          </Btn>
        </div>
      ) : w ? (
        <div key={on} className="pt-1">
          <Sheet w={w} league={league} team={team} onLeave={leave} onPerson={(id) => (leaveFrom({ round: on }), onPerson(id, on, w.round.label))} />
          <WhatElse w={w} league={league} couchId={couchId} lnow={lnow} onLeave={leave} />
        </div>
      ) : (
        <div aria-busy className="mt-1 h-[420px] animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" />
      )}
    </div>
  );
}

/** Everybody's picks on every game of it. */
function Sheet({ w, league, team, onLeave, onPerson }: { w: CouchRound; league: string; team: ReturnType<typeof useTeamsSaid>; onLeave: (game: string) => void; onPerson: (id: string) => void }) {
  const picked = w.people.some((p) => p.count.picked);
  const open = w.games.some((g) => g.state === "to come");
  // Nobody picked it: it's here for what else we played.
  if (!w.games.length || (!picked && !open)) return <p className="text-row text-muted-foreground">{`Nobody picked that ${w.unit}.`}</p>;
  const best = Math.max(0, ...w.people.map((p) => p.count.right));
  const heads = w.people.map((p): SheetHead => {
    const c = p.count;
    return { id: p.id, name: p.you ? "You" : p.name, you: p.you, count: c.of || c.held || !c.picked ? countOf(c, { best, open }) : { n: c.picked, lit: true }, under: sheetUnder(c, open), onOpen: p.you ? undefined : () => onPerson(p.id) };
  });
  const lines = w.games.map((g): SheetLine => ({
    key: g.id,
    over: over(g, w.unit),
    label: <GameWords g={g} league={league} team={team} hour={false} onLeave={() => onLeave(g.id)} />,
    cells: w.people.map((p) => <Said key={p.id} who={p.you ? "You" : p.name} side={pickOf(w, p.id, g.id)} g={g} league={league} team={team} secret={!p.you && g.state === "to come"} />),
  }));
  return <Everybodys what="Picked right" heads={heads} lines={lines} data={w.round.key} />;
}

/** The couch's other games that ended in it: what each was, and how it went, where you were in it. */
function WhatElse({ w, league, couchId, lnow, onLeave }: { w: CouchRound; league: string; couchId: string; lnow: LeagueNow | null; onLeave: (id: string) => void }) {
  const now = useNow();
  const glance = useGlances(league, useResults(league, lnow), now);
  const yours = new Map(useYourRows(league).rows.map((r) => [r.leagueId, r.name]));
  const listed = new Map((useCouchGames(couchId).data?.games ?? []).map((g) => [g.leagueId, g]));
  const names = new Map(w.people.map((p) => [p.id, p.you ? "You" : p.name]));
  const over = w.ours.filter((o) => o.over);
  if (!over.length) return null;
  const nameOf = (o: (typeof over)[number]) => {
    const g = listed.get(o.id);
    const said = yours.get(o.id) ?? (g ? sportsGameName({ name: g.name, on: g.on, event: g.event ?? null }) : null);
    // Neither list has it (it's been put away): its own name, without the week this page is.
    return lineName(said ?? o.name.replace(/, (Week \d+|[A-Z][a-z]{2}, [A-Z][a-z]{2} \d+)$/, ""));
  };
  return (
    <GameLines
      title="What else we played"
      lines={over.map((o) => {
        const name = nameOf(o);
        const who = o.who.map((id) => names.get(id) ?? listed.get(o.id)?.faces.find((f) => f.userId === id)?.name).filter((x): x is string => !!x);
        return { id: o.id, icon: iconOf(name), name, says: glance.get(o.id)?.line ?? (who.length ? `${someNamed(who)} played` : undefined), href: paths.gamePage(o.season, o.id), onLeave: () => onLeave(o.id) };
      })}
    />
  );
}
