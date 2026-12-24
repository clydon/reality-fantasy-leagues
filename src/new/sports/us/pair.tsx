"use client";

// You and one friend, game by game (docs/design-round/league-games-spec.md, 3 to 5; the user, 2026-12-24: "a comparison against anyone else on the couch
// that made a call or played that week"): the two counts, the games you split on first, then where you agreed, then the ones only one of you picked, a
// week at a time with the arrows, then the season between you. Pushed over the league's Games tab, so Back is the tab as you left it.

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useCouchRound } from "../../data";
import { PairGroup, PairSeason, YouAndThem, type PairTurn } from "../../couch/us/you-and-them";
import { Steps } from "../../couch/us/steps";
import { Btn } from "../../ui/parts";
import { PushedPage } from "../../ui/page";
import type { CouchTable, RoundGame, TablePerson, Tally } from "@/lib/sports/couch-picks";
import { countOf, pairAside, pairOf, pickOf, type PairOf } from "@/lib/sports/us";
import { GameWords, Said, useTeamsSaid } from "./round-parts";

/** The page's own keys in the address (usePushedPage `owns` them): who, which round, the game you left from, and the page it was opened from. */
export const PAIR_KEYS = ["who", "round", "at", "from"];
/** Kept in this entry of the history before you leave it, so Back finds the week and the game you were on. */
export const leaveFrom = (keys: Record<string, string>) => {
  const url = new URL(window.location.href);
  for (const [k, v] of Object.entries(keys)) url.searchParams.set(k, v);
  window.history.replaceState(window.history.state, "", url);
};

export function PairPage({ league, couchId, t, open, onClose }: { league: string; couchId: string; t: CouchTable | null; open: boolean; onClose: () => void }) {
  const params = useSearchParams();
  const who = open ? params.get("who") : null;
  const them = t?.people.find((p) => p.id === who && !p.you) ?? null;
  // Its name stays while the page slides away.
  const [name, setName] = useState("");
  if (them && them.name !== name) setName(them.name);
  return (
    <PushedPage open={open} onClose={onClose} title={name ? `You and ${name}` : ""} back={(open && params.get("from")) || "Games"}>
      {t && them ? (
        <Body key={them.id} league={league} couchId={couchId} t={t} them={them} round={params.get("round")} at={params.get("at")} />
      ) : t ? (
        <p className="px-4 pt-6 text-row text-muted-foreground">They’re not on the couch any more.</p>
      ) : (
        <div aria-busy className="mx-4 mt-4 h-60 animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" />
      )}
    </PushedPage>
  );
}

const GROUPS: [keyof PairOf, (name: string) => string][] = [
  ["differ", () => "You picked differently"],
  ["same", () => "You picked the same"],
  ["onlyThem", (name) => `Only ${name} picked`],
  ["onlyYou", () => "Only you picked"],
];

function Body({ league, couchId, t, them, round, at }: { league: string; couchId: string; t: CouchTable; them: TablePerson; round: string | null; at: string | null }) {
  const me = t.people.find((p) => p.you)!;
  // Its latest with something in it, where it was opened on the season.
  const latest = t.cols.filter((c) => c.rounds).at(0)?.rounds?.at(-1) ?? t.due?.round.key ?? null;
  const [on, setOn] = useState(round ?? latest);
  const q = useCouchRound(couchId, league, on);
  const w = q.data ?? null;
  const team = useTeamsSaid(league, w);
  const page = useRef<HTMLDivElement>(null);
  const season = useRef<HTMLDivElement>(null);
  // Opened from a season's number: at the season. Back from a game: at that game.
  const landed = useRef(false);
  useEffect(() => {
    if (!w || landed.current) return;
    landed.current = true;
    const to = at ? page.current?.querySelector(`[data-pair-game="${CSS.escape(at)}"]`) : round ? null : season.current;
    if (to) requestAnimationFrame(() => to.scrollIntoView({ block: at ? "center" : "start" }));
  }, [w, at, round]);

  const step = (to: string) => (setOn(to), page.current?.closest('[role="dialog"]')?.scrollTo({ top: 0 }));
  const label = w?.round.said ?? t.rounds.find((r) => r.key === on)?.said ?? "";
  const open = !!w?.games.some((g) => g.state === "to come");
  const [mine, theirs] = [me, them].map((p) => w?.people.find((x) => x.id === p.id)?.count ?? null);
  const best = Math.max(mine?.right ?? 0, theirs?.right ?? 0);
  const count = (c: Tally | null) => countOf(c ?? { right: 0, of: 0, ties: 0, held: 0, picked: 0 }, { best, open });
  const x = w && pairOf(w, me.id, them.id);
  const row = (g: RoundGame) => (
    <div key={g.id} data-pair-game={g.id} className="flex min-h-[62px] items-center gap-3 border-t border-border px-1.5 py-2 first:border-t-0">
      <span className="relative z-0 grid w-12 flex-none place-items-center">
        <Said who="You" side={pickOf(w!, me.id, g.id)} g={g} league={league} team={team} />
      </span>
      <GameWords g={g} league={league} team={team} onLeave={() => on && leaveFrom({ round: on, at: g.id })} />
      <span className="relative z-0 grid w-12 flex-none place-items-center">
        <Said who={them.name} side={pickOf(w!, them.id, g.id)} g={g} league={league} team={team} />
      </span>
    </div>
  );
  const none = x && !GROUPS.some(([k]) => x[k].length);
  return (
    <div ref={page} data-pair={them.id} data-round={on ?? ""} className="@container px-4 pb-16">
      {on && (
        <div className="-mx-1.5 pt-2">
          <Steps label={label} prev={w?.before ?? null} next={w?.after ?? null} onStep={step} />
        </div>
      )}
      {q.isError ? (
        <div className="mt-2 flex items-center gap-3 rounded-[4px] bg-card py-2.5 pl-3.5 pr-2.5">
          <span className="min-w-0 flex-1 text-row">This didn’t load.</span>
          <Btn className="h-11 flex-none px-4" lock={false} action={() => q.refetch()}>
            Try again
          </Btn>
        </div>
      ) : !w || !x ? (
        on && <div aria-busy className="mt-1 flex flex-col gap-6">{[112, 40, 260].map((h, i) => <div key={i} className="animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" style={{ height: h }} />)}</div>
      ) : (
        <>
          <YouAndThem you={me} them={them} yours={count(mine)} theirs={count(theirs)} word="right" />
          {GROUPS.filter(([k]) => x[k].length).map(([k, title]) => (
            <PairGroup key={k} data={k} title={title(them.name)} aside={pairAside(w, x, k, me.id, them)}>
              {x[k].map(row)}
            </PairGroup>
          ))}
          {(none || open) && (
            <p data-pair-later className="mt-6 text-pretty text-row text-muted-foreground">
              {open ? `What ${them.name} picked shows as each game starts.` : `Neither of you picked that ${t.unit}.`}
            </p>
          )}
        </>
      )}
      <div ref={season} className="scroll-mt-16">
        <PairSeason title="All season" what="Right picks, week by week" them={them} turns={turnsOf(t, me, them)} onOpen={t.unit === "week" ? step : undefined} />
      </div>
    </div>
  );
}

/** The season's weeks with something of either of you in them. */
function turnsOf(t: CouchTable, me: TablePerson, them: TablePerson): PairTurn[] {
  const side = (c: Tally | undefined) => (c?.of ? { n: c.right, of: c.of } : null);
  return t.rounds.flatMap((r, i) => {
    const [a, b] = [me.rounds[i], them.rounds[i]];
    const held = !a?.of && !b?.of && !!(a?.held || b?.held);
    return a?.of || b?.of || held ? [{ key: r.key, label: r.label, short: r.short, yours: side(a), theirs: side(b), held }] : [];
  });
}
