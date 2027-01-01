"use client";

// Head to head away from its own page (docs/design-round/h2h-spec.md, "The other sizes"): the tile on Games, the line on Tonight and the watch along's. The same
// row everywhere, off the same read, so a score here is the score there.
import { useMemo } from "react";
import type { GameView } from "@/lib/game/game-view";
import { dress, said, type H2HRead, type Match, type Person, type Side } from "@/lib/game/h2h/match";
import { epTitle } from "@/lib/game/show-words";
import type { ShowData } from "../../screens/show-space";
import { useNav } from "../../nav";
import { paths } from "../../routes";
import { Face } from "../parts";
import { isDuel, usePeople } from "./page";
import { Group, InPlace, MatchRow, Scaled, Title } from "./parts";

/** A game with a matchup of yours to show: the next one, else the last. Not once it's over: how it ended says more. */
export const hasTile = (g: GameView): g is GameView & { h2h: H2HRead } => isDuel(g) && !g.over && !g.archived && g.h2h.me !== null && !!(g.h2h.next ?? g.h2h.last);

const MOST = 6;
/** Somebody's team, small: whoever's on the bench faint, and past six how many more. */
function Hand({ s, end }: { s: Side; end: boolean }) {
  const on: [Person, boolean][] = s.starters ? [...s.starters.map((p): [Person, boolean] => [p, true]), ...s.bench.map((p): [Person, boolean] => [p, false])] : s.team.map((p): [Person, boolean] => [p, true]);
  const shown = on.length > MOST ? on.slice(0, MOST - 1) : on;
  return (
    <span data-h2h-hand={on.length} className={`flex min-w-0 items-center gap-[3px] ${end ? "justify-end" : ""}`}>
      {shown.map(([p, starts]) => <Face key={p.id} src={p.photo} name={p.name} className={`aspect-square w-[27px] min-w-0 rounded-[2px] text-badge ${starts ? "" : "opacity-45"}`} />)}
      {on.length > shown.length && <span className="type-num flex-none pl-0.5 text-num-row text-muted-foreground">{`+${on.length - shown.length}`}</span>}
    </span>
  );
}

/** Who you've got, under a game's name on the Games tab: the episode, the two of you, and both your teams. It's inside the row that opens the game, so it's no
 *  button itself. */
export function DuelTile({ show, g }: { show: ShowData; g: GameView & { h2h: H2HRead } }) {
  const people = usePeople(g, g.h2h);
  const read = g.h2h.next ?? g.h2h.last;
  const m = useMemo(() => (read ? dress(read, people) : null), [read, people]);
  if (!m) return null;
  return (
    <InPlace at={{ words: show.words }}>
      <Scaled page={[m]} whole={[m]}>
        <span data-h2h-tile={m.n} className="block">
          <span className="block text-pretty text-detail text-muted-foreground">{[epTitle(show.words, m.n, "long"), m.round, m.phase === "after" ? said(m) : null].filter(Boolean).join(" · ")}</span>
          <MatchRow m={m} still className="mt-2" />
          {m.b && <span className="mt-2.5 grid grid-cols-2 gap-x-3"><Hand s={m.a} end={false} /><Hand s={m.b} end /></span>}
        </span>
      </Scaled>
    </InPlace>
  );
}

/** Tonight, under the episode to watch: who you've got in it, a line for each game you play somebody in. */
export function TonightDuels({ show }: { show: ShowData }) {
  const games = (show.play ?? []).filter(hasTile).filter((g) => g.h2h.next);
  if (!games.length) return null;
  const ns = [...new Set(games.map((g) => g.h2h.next!.n))];
  return (
    <section className="px-4 pt-6" data-tonight-matchups={games.length}>
      <Title aside={ns.length === 1 ? epTitle(show.words, ns[0], "long") : undefined}>{games.length === 1 ? "Your matchup" : "Your matchups"}</Title>
      <div className="grid gap-2">{games.map((g) => <TonightDuel key={g.leagueId} show={show} g={g} apart={ns.length > 1} />)}</div>
    </section>
  );
}
function TonightDuel({ show, g, apart }: { show: ShowData; g: GameView & { h2h: H2HRead }; /** They aren't all the same episode's. */ apart: boolean }) {
  const nav = useNav();
  const people = usePeople(g, g.h2h);
  const read = g.h2h.next!;
  const m = useMemo(() => dress(read, people), [read, people]);
  const href = paths.gamePage(show.header?.seasonId ?? "", g.leagueId);
  return (
    <InPlace at={{ words: show.words, onGame: () => nav.push(href) }}>
      <Group>
        <p className="type-small flex justify-between gap-3 px-3 pt-2.5 text-muted-foreground">
          <span className="min-w-0 [overflow-wrap:anywhere]">{g.name}</span>
          {(apart || m.round) && <span className="flex-none">{[apart ? epTitle(show.words, m.n, "short") : null, m.round].filter(Boolean).join(" · ")}</span>}
        </p>
        <MatchRow m={m} className="!border-t-0 !pt-2" />
      </Group>
    </InPlace>
  );
}

/** The two of you while an episode's on, as far as this person's watched (live-games.ts works the points out). `them` null: who they started isn't shown yet. */
export function DuelNow({ you, them }: { you: { id: string; name: string; face: string; total: number | null }; them: { id: string; name: string; face: string; bot: boolean; total: number | null } }) {
  const on = you.total !== null && them.total !== null;
  const side = (x: { id: string; name: string; face: string; total: number | null }, more: Partial<Side>): Side => ({
    id: x.id, name: x.name, face: x.face, bot: false, you: false, rec: { won: 0, lost: 0, tied: 0 }, place: null, team: [], starters: null, bench: [], total: on ? x.total : null, beside: 0, paper: null, notSet: false, waiting: false, ...more,
  });
  const m: Match = { n: 0, phase: on ? "after" : "locked", round: null, a: side(you, { you: true }), b: side(them, { bot: them.bot }), middle: null, winner: null, level: null, tieTo: null, by: null, soFar: on, void: false, pairs: [] };
  return (
    <Scaled page={[m]}>
      <div data-h2h-now={m.b!.id}>
        <MatchRow m={m} still />
        {on && <p className="type-row mt-2">{said(m)}</p>}
      </div>
    </Scaled>
  );
}
