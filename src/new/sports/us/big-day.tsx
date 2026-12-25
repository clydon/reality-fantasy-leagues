"use client";

// A day everybody knows, on a league's Games tab (docs/design-round/league-games-spec.md, 7, "The big days"): its name, and its games to pick right here. A
// tap on a team is your pick, on the couch's one sheet for it (the server's sports/week-picks.ts), with who picked which side under it. The rows are the
// week's picks' own (sports/slate.tsx SlateRow), so the two look and work alike, and the one line over them is all somebody who never does sports needs.

import { useEffect, useState } from "react";
import { useCouchRound, useHome, useWeekPick, type WeekGame } from "../../data";
import { useNav } from "../../nav";
import { paths } from "../../routes";
import { secondTap } from "../../ui/busy";
import { toast } from "../../ui/toast";
import type { BigDay } from "@/lib/sports/big-days";
import { chanceFromLine } from "@/lib/sports/slate-standings";
import { bigSays } from "@/lib/sports/us";
import { favoriteOf } from "@/lib/sports/week-pick";
import { useRecordsHeld } from "../records-held";
import { begun, useGameScores, useNow } from "../scores";
import { SlateRow } from "../slate";

/** `round`: the couch's own round these games are in, for who picked what; null where nobody there has ever picked in this league, and undefined while that's
 *  still being asked. */
export function BigDaySection({ league, big, couchId, round }: { league: string; big: BigDay<WeekGame>; couchId: string | null; round: string | null | undefined }) {
  const w = useCouchRound(couchId, league, round ?? null).data ?? null;
  // Who picked what is known. Till then nothing here says anything of it, never "Nobody picked" for not having heard yet.
  const known = !couchId || round === null || !!w;
  const me = useHome().data?.user.id ?? "";
  const { pick } = useWeekPick(couchId, league);
  const scores = useGameScores();
  // Whose record waits for you: theirs counts a game that's held. Everybody else's stays, as on the week's sheet.
  const recordsHeld = useRecordsHeld(league);
  const now = useNow();
  const nav = useNav();
  // As tapped, at once, till the read says the same; a refusal puts it back.
  const [tapped, setTapped] = useState<Record<string, { side: string | null; saving: boolean }>>({});
  const kept = (id: string) => w?.picks.find((p) => p.game === id && p.who === me)?.side ?? null;
  const mine = (id: string) => (id in tapped ? tapped[id].side : kept(id));
  const settled = Object.keys(tapped).filter((id) => !tapped[id].saving && tapped[id].side === kept(id));
  const key = settled.join();
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the read has caught up with the tap: it speaks from here on
    if (key) setTapped((x) => Object.fromEntries(Object.entries(x).filter(([id]) => !key.split(",").includes(id))));
  }, [key]);
  const tap = async (g: WeekGame, side: string) => {
    if (secondTap()) return;
    const was = mine(g.id);
    const next = was === side ? null : side;
    setTapped((x) => ({ ...x, [g.id]: { side: next, saving: true } }));
    try {
      await pick({ [g.id]: next });
      setTapped((x) => (x[g.id]?.side === next ? { ...x, [g.id]: { side: next, saving: false } } : x));
    } catch (e) {
      setTapped((x) => Object.fromEntries(Object.entries(x).filter(([id]) => id !== g.id)));
      // (Refused, the server says why: "Picks closed at tip-off".)
      const why = (e as Error).message;
      toast.quiet(/^(Picks closed|That game)/.test(why) ? why : "Your pick didn’t go through. Try again.");
    }
  };
  const said = (g: WeekGame) => {
    const by = new Map<string, { id: string; name: string; you: boolean }[]>();
    const put = (side: string | null, who: { id: string; name: string; you: boolean }) => side && by.set(side, [...(by.get(side) ?? []), who]);
    put(mine(g.id), { id: me, name: "You", you: true });
    for (const p of w?.picks ?? []) if (p.game === g.id && p.who !== me) put(p.side, { id: p.who, name: w!.people.find((x) => x.id === p.who)?.name ?? "", you: false });
    return by;
  };
  const others = (w?.people ?? []).filter((p) => p.id !== me && w!.picks.some((x) => x.who === p.id && big.games.some((g) => g.id === x.game))).map((p) => p.name);
  const open = (g: WeekGame) => !!couchId && !begun(g, now);
  const words = couchId ? bigSays({ games: big.games.length, open: big.games.filter(open).length, mine: big.games.filter((g) => mine(g.id)).length, others }) : null;
  return (
    <section className="pt-8" data-big-day={big.day}>
      <div className="flex items-end justify-between gap-3">
        <h2 className="type-section">{big.name}</h2>
        <span className="flex-none text-detail text-muted-foreground">{big.games.length === 1 ? "1 game" : `${big.games.length} games`}</span>
      </div>
      {words && (
        <p data-big-says className="mt-2 text-pretty text-row">
          {known ? words : "\u00a0"}
        </p>
      )}
      <div className="mt-4 flex flex-col gap-1.5">
        {big.games.map((g) => {
          const s = scores(g);
          const [started, held] = [begun(g, now), s.started && !s.open];
          const won = started && !held && (g.final || g.state === "post") ? (g.sides.find((x) => x.winner)?.id ?? (g.sides.every((x) => x.score != null) ? "void" : null)) : null;
          const fav = favoriteOf(g);
          const row = { id: g.id, league, name: null, startsAt: g.tbd ? null : g.at, started, sides: g.sides.map((x) => ({ id: x.id, name: x.name, photo: null })), line: null, called: g.called ?? null };
          return (
            <div key={g.id} data-big-game={g.id} className="overflow-hidden rounded-[4px]">
              <SlateRow
                g={row as never}
                w={g}
                recordsHeld={recordsHeld}
                pick={mine(g.id)}
                pickers={known || mine(g.id) ? said(g) : null}
                canPick={open(g)}
                started={started}
                held={held}
                result={won}
                chance={fav === "even" ? chanceFromLine(league, "even", 0) : fav ? chanceFromLine(league, fav.side === g.sides[0].id ? "away" : "home", Number(fav.by)) : null}
                onPick={(side) => void tap(g, side)}
                onOpen={() => nav.push(paths.matchup(league, g.id))}
                nobody={!couchId}
              />
            </div>
          );
        })}
      </div>
      {big.games.some((g) => open(g) && favoriteOf(g)) && <p className="mt-2 text-detail text-muted-foreground">% is each team’s chance to win.</p>}
    </section>
  );
}
