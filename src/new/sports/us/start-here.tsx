"use client";

// A league's Start a game (docs/design-round/league-games-spec.md, 5 and 6), out of the parts any Games tab has (couch/us/start-by-length.tsx): how long
// first, then what, then the app's own Start a game opens on it, ready to go. Tonight is one real game, yours or the couch's own rivalry first, and any
// other a tap on Change. It asks the server for nothing until it's open.

import { useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { useLeagueTeams, useOwnCalls, type WeekGame } from "../../data";
import { StartByLength, type StartKind, type StartLength } from "../../couch/us/start-by-length";
import { useTableTeams, useUpcomingGames } from "../../screens/league-page";
import { Sheet } from "../../ui/sheet";
import { fanOf, rivalriesOf } from "@/lib/sports/couch-table";
import { eastDay } from "@/lib/sports/hold";
import type { LeagueNow } from "@/lib/sports/league-now";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { dayWords } from "@/lib/sports/us";
import { firstGame, kindsFor, seasonCovers, type HowLong, type StartKindOf } from "@/lib/sports/us-start";
import { openMakeGame } from "../make-open";
import { TeamMark } from "../parts";
import { begun, clockOf, dayOf, isOn, useGameScores, useHideSports, useNow } from "../scores";
import { SeasonCallSheet } from "../season-call";
import { openSports, startOn, useLeagueWeek } from "../sheets";

export interface StartAt {
  long: HowLong;
  /** The real game chosen; null: the one that comes first. */
  game: string | null;
}
type Calling = { team: { id: string; short: string; abbreviation: string | null; color: string | null }; record: { w: number; l: number; t: number } | null; left: number };
type Props = {
  league: string;
  name: string;
  lnow: LeagueNow | null;
  at: StartAt;
  onAt: (at: StartAt) => void;
  /** The way to the week's own picks, which are always on; null: there are none, so Pick'em is started like any other. */
  onPicks: (() => void) | null;
};

export function StartHere({ open, onOpenChange, ...p }: Props & { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [choosing, setChoosing] = useState(false);
  const [calling, setCalling] = useState<Calling | null>(null);
  const close = () => (setChoosing(false), onOpenChange(false));
  return (
    <>
      <Sheet open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())} title={choosing ? "Which game?" : "Start a game"} back={choosing ? { label: "Start a game", onClick: () => setChoosing(false) } : undefined}>
        <Inside {...p} choosing={choosing} onChoosing={setChoosing} leave={(then) => (close(), then())} reopen={() => onOpenChange(true)} onCall={setCalling} />
      </Sheet>
      {calling && <SeasonCallSheet open onOpenChange={(o) => !o && setCalling(null)} league={p.league} team={calling.team} record={calling.record} left={calling.left} />}
    </>
  );
}

function Inside({ league, name, lnow, at, onAt, onPicks, choosing, onChoosing, leave, reopen, onCall }: Props & { choosing: boolean; onChoosing: (on: boolean) => void; /** Closes the sheet, then this. */ leave: (then: () => void) => void; reopen: () => void; onCall: (c: Calling) => void }) {
  const now = useNow();
  const { teams, meId } = useTableTeams(league);
  const pre = !!lnow?.pre;
  const upcoming = useUpcomingGames(league, lnow).filter((g) => g.sides.length === 2);
  const week = useLeagueWeek(league, lnow?.from ?? null, lnow?.to ?? null).games;
  const scores = useGameScores();
  const held = (g: WeekGame) => ((s) => s.started && !s.open)(scores({ id: g.id, league, at: g.at, state: g.state, final: g.final }));
  // On now (one that's held goes by the clock: going as it ended said it had): what's left of it can be played.
  const live = pre ? [] : week.filter((g) => g.sides.length === 2 && isOn(g, held(g), now));
  const mine = new Set(teams.filter((t) => t.followers.some((f) => f.id === meId)).map((t) => t.id));
  const yours = (g: WeekGame) => g.sides.some((s) => mine.has(s.id));
  /** Whose two teams these are, where they're two of you: "You and Riley". */
  const between = (g: WeekGame): string | null => {
    const fans = g.sides.flatMap((s) => ((t) => (t && fanOf(t, meId)) ?? [])(teams.find((t) => t.id === s.id)));
    if (fans.length < 2 || fans[0].id === fans[1].id) return null;
    return [...fans].sort((a, b) => Number(b.id === meId) - Number(a.id === meId)).map((f) => (f.id === meId ? "You" : f.name)).join(" and ");
  };
  // (Three days ahead is as far as a league with games every night is asked to look before it's whatever's next.)
  const soon = (g: WeekGame) => (lnow?.week && lnow.to ? eastDay(Date.parse(g.at!)) <= lnow.to : Date.parse(g.at!) - now < 3 * 86_400_000);
  const first = firstGame(upcoming, { soon, yours, between: (g) => !!between(g) }) ?? live[0] ?? null;
  const game = [...upcoming, ...live].find((g) => g.id === at.game) ?? first;
  const on = !!game && live.some((g) => g.id === game.id);

  // Only All season asks: how many of your team's games are left, and which of you meet again.
  const team = teams.find((t) => t.followers.some((f) => f.id === meId && f.myTeam)) ?? teams.find((t) => mine.has(t.id)) ?? null;
  const season = at.long === "season" && !choosing;
  const own = useOwnCalls(league, team ? [team.id] : [], season && !!team).data;
  const forms = useLeagueTeams(league, teams.map((t) => t.id), season && !pre && teams.length > 1).data?.teams;
  const hides = useHideSports(league);

  if (choosing) return <WhichGame league={league} games={upcoming} live={live} chosen={game?.id ?? null} between={between} now={now} onChoose={(id) => (onAt({ ...at, game: id }), onChoosing(false))} />;

  const slate = (base: string | null, o: { length?: "next"; event?: string } = {}) => leave(() => openSports({ kind: "start", target: { kind: "slate", league, leagueName: name, ...(base ? { base } : {}), ...o }, back: reopen }));
  const onGame = (base: string) => {
    const side = game?.sides.find((s) => mine.has(s.id)) ?? game?.sides[1];
    if (game && side) leave(() => openSports({ kind: "start", target: { kind: "team", league, team: side.id, teamName: side.short, when: { kind: "games", games: [game.id] }, base }, back: reopen }));
  };
  const pick = (k: StartKindOf) => (k.id === "sp-pickem" && onPicks ? leave(onPicks) : k.long === "night" ? onGame(k.id) : slate(k.id, k.long === "week" ? { length: "next" } : {}));
  const of = (long: HowLong): StartKind[] => kindsFor(league).filter((k) => k.long === long).map((k) => ({ id: k.id, icon: k.icon, name: k.name, line: k.id === "sp-pickem" && onPicks ? `Always on. ${k.line}` : k.line, onPick: () => pick(k) }));

  /** Your team's season; how many it'll win; two of you whose teams meet again. */
  const seasons = (): StartKind[] => {
    if (!team) return [];
    const games = own?.schedules[team.id] ?? [];
    const left = games.filter((x) => !x.result && !x.off && (!x.at || Date.parse(x.at) > now)).length;
    const called = own?.seasons.find((x) => x.team === team.id);
    const n = (r: "W" | "L" | "T") => games.filter((x) => x.result === r).length;
    const short = (id: string) => teams.find((t) => t.id === id)?.short ?? "";
    const again = rivalriesOf(teams, new Map((forms ?? []).map((f) => [f.id, f])), meId)
      .filter((r) => !r.final && r.fans.some((f) => f.id === meId) && (!r.at || Date.parse(r.at) > now))
      .map((r) => (r.fans[0].id === meId ? { mine: r.away, theirs: r.home, who: r.fans[1].name } : { mine: r.home, theirs: r.away, who: r.fans[0].name }));
    const twice = again.find((x, i) => again.some((y, j) => j > i && y.mine === x.mine && y.theirs === x.theirs));
    return [
      { id: "team", icon: "h2h", name: `Every ${team.short} game`, line: "Pick who wins each one", onPick: () => leave(() => openSports(startOn(league, team.id, team.short, { kind: "season" }, reopen))) },
      ...(twice ? [{ id: "meetings", icon: "h2h", name: `Every ${short(twice.mine)}–${short(twice.theirs)} game`, line: `You and ${twice.who}, each time they meet`, onPick: () => leave(() => openSports(startOn(league, twice.mine, short(twice.mine), { kind: "meetings", against: twice.theirs }, reopen))) }] : []),
      ...(left > 1 || called ? [{ id: "call", icon: "seasonpred", name: "Call the season", line: called ? `You said ${called.wins} wins` : `How many will the ${team.short} win?`, onPick: () => leave(() => onCall({ team, record: hides ? null : { w: n("W"), l: n("L"), t: n("T") }, left })) }] : []),
    ];
  };

  const lengths: StartLength[] = [
    ...(game && !pre
      ? [
          {
            key: "night",
            label: on ? "On now" : game.at ? dayWords(game.at, now) : "Next",
            covers: <Teams g={game} league={league} />,
            ...(upcoming.length + live.length > 1 ? { onChange: () => onChoosing(true) } : {}),
            kinds: on ? [{ id: "on-now", icon: "livecalls", name: "The rest of this one", line: "Who scores next, who wins the half, or your own", onPick: () => leave(() => openMakeGame({ league, event: game.id })) }] : of("night"),
          },
        ]
      : []),
    ...(!pre && week.some((g) => !begun(g, now)) ? [{ key: "week", label: "This week", covers: lnow?.week ?? "This week", kinds: of("week") }] : []),
    { key: "season", label: "All season", covers: seasonCovers(lnow), kinds: [...of("season"), ...seasons()] },
  ].filter((l) => l.kinds.length > 0);
  return <StartByLength lengths={lengths} at={at.long} onAt={(k) => onAt({ ...at, long: k as HowLong })} every={{ label: "Every kind of game", onOpen: () => slate(null, game && !on && !pre ? { event: game.id } : {}) }} />;
}

/** A game's two teams, by their letters and their names. */
const Teams = ({ g, league }: { g: WeekGame; league: string }) => (
  <>
    <span className="flex flex-none gap-1.5">
      {g.sides.map((s) => (
        <TeamMark key={s.id} abbr={s.abbreviation ?? s.short.slice(0, 3)} color={s.color} size="xs" team={teamKeyOf(league, s.id)} />
      ))}
    </span>
    <span className="min-w-0 flex-1 text-pretty leading-tight">{`${g.sides[0].short} at ${g.sides[1].short}`}</span>
  </>
);

/** A day over its games: "Today", "Tomorrow", "Sunday, December 27". */
const dayHead = (at: string, now: number) => ((d) => (d === "Today" || d === "Tomorrow" ? d : new Date(at).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })))(dayOf(at, now));

/** Another real game to play on: what's on now, then every one still to come this week and next; and whose two teams they are. */
function WhichGame({ league, games, live, chosen, between, now, onChoose }: { league: string; games: WeekGame[]; live: WeekGame[]; chosen: string | null; between: (g: WeekGame) => string | null; now: number; onChoose: (id: string) => void }) {
  const row = (g: WeekGame, when: ReactNode) => (
    <button key={g.id} type="button" data-choose={g.id} aria-pressed={g.id === chosen} onClick={() => onChoose(g.id)} className={`nd-press flex min-h-[60px] w-full items-center gap-2.5 border-t border-border px-3 py-1.5 text-left first:border-t-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${g.id === chosen ? "chosen" : ""}`}>
      <span className="type-row flex min-w-0 flex-1 items-center gap-2.5">
        <Teams g={g} league={league} />
      </span>
      <span className="flex flex-none flex-col items-end text-detail text-muted-foreground">
        {when}
        {between(g) && <span className="font-semibold text-foreground">{between(g)}</span>}
      </span>
      {g.id === chosen && <Check className="size-4 flex-none" aria-hidden />}
    </button>
  );
  const group = (head: string, xs: WeekGame[], when: (g: WeekGame) => ReactNode) => (
    <section key={head}>
      <h3 className="type-label pb-1.5 text-muted-foreground">{head}</h3>
      <div className="overflow-hidden rounded-[4px] bg-secondary">{xs.map((g) => row(g, when(g)))}</div>
    </section>
  );
  const days = new Map<string, WeekGame[]>();
  for (const g of games) days.set(dayHead(g.at!, now), [...(days.get(dayHead(g.at!, now)) ?? []), g]);
  return (
    <div data-choose-game className="flex flex-col gap-4 pb-3 pt-1">
      {live.length > 0 && group("On now", live, () => null)}
      {[...days].map(([head, xs]) => group(head, xs, (g) => (g.tbd ? "Time to be set" : clockOf(g.at!))))}
    </div>
  );
}
