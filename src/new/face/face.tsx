"use client";

// Somebody's card, read and shown (docs/design-round/one-face.md): the one thing a face opens, on a show (ShowFace) or in a sport (AthleteFace). It asks
// for what the app's screens already keep (the season's stats, every stat, your games; a league's players and one player's games), so where they've
// been read it's whole at once, and before that its head is up from the face that was tapped. tests/one-face.test.js keeps it the only one.
import { useMemo, type ReactNode } from "react";
import { sportOf } from "@/lib/sports";
import { hurtWord } from "@/lib/sports/lineup-words";
import { placesOf, type EveryStat } from "@/lib/stats/every";
import type { TableRow } from "@/lib/stats/table";
import { lockTime } from "../clock";
import { useEveryStat, useLeaguePlayers, useLeagueRosters, usePlayerGames, usePlayerLog, useSeasonStats, type GameView } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import type { ShowData } from "../screens/show-space";
import type { Door } from "../show/game-sheets";
import { castName, first } from "../show/moves";
import { PastSeasons } from "../show/past-seasons";
import { CountOne } from "../show/story/count";
import { slotWord } from "../show/slot-words";
import { useNow } from "../ui/bars";
import { useHeldFrom } from "../sports/held";
import { useLeagueWeek } from "../sports/sheets";
import { athleteCard, type Played } from "./athlete";
import { FaceCardSheet, type Acts, type Choose } from "./card";
import { castCard, hasPeople, type From, type Places } from "./model";

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

interface Shown {
  from?: From;
  /** Where a face is being chosen: the button in the foot. */
  choose?: Choose;
  /** Where choosing takes more than one (a draft's turn): that. */
  foot?: ReactNode;
  /** Opens a game's own sheets over it: somebody who has them. */
  go?: { open: (d: Door) => void };
  /** Over another sheet. */
  plain?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Your games on it that are still going, and the one you came from whatever it's done; once they're all over, those: it's what the season came to. */
const active = (games: GameView[] | null, from?: From) => {
  const yours = (games ?? []).filter((g) => hasPeople(g) && (!g.archived || g.leagueId === from?.game));
  const on = yours.filter((g) => !g.over || g.leagueId === from?.game);
  return on.some((g) => !g.over) ? on : yours;
};

/** Where they came, or were scored, each episode, on a show that does (lib/stats/every.ts placesOf). */
const placesIn = (every: EveryStat, name: string): Places | null => {
  const p = placesOf(every, name);
  return p && { say: p.part, of: p.of, field: p.field, ...(p.kind === "score" ? { score: p.best } : {}) };
};

/** Somebody on a show. */
export function ShowFace({ show, seasonId, name, photo = null, fixing, ...x }: Shown & { show: ShowData; seasonId: string; name: string; /** The face that was tapped, until the rest is in. */ photo?: string | null; fixing?: Acts["fixing"] }) {
  const nav = useNav();
  const couchId = show.couch?.id ?? null;
  const stats = useSeasonStats(seasonId, couchId, null, !!name);
  const every = useEveryStat(seasonId, couchId, !!name && !!show.header);
  const series = !!show.header && show.header.show.kind !== "competition";
  // By their whole name, else (some lines name people by what they go by) by a name only one of them has.
  const cast = stats.data?.cast ?? [];
  const called = cast.filter((c) => same(c.first, name));
  const who = cast.find((c) => same(c.name, name)) ?? (called.length === 1 ? called[0] : null);
  const { from } = x;
  const card = useMemo(
    () => (stats.data && every.data && who ? castCard({ stats: stats.data, every: every.data, games: active(show.play, from), name: who.name, from, words: show.words, noExits: series, places: placesIn(every.data, who.name), ...(every.data.story ? { nights: new Map((show.episodes?.episodes ?? []).map((e) => [e.number, { name: e.title ?? null, still: e.still ?? null }])) } : {}) }) : null),
    [stats.data, every.data, who, show.play, show.words, show.episodes, from, series]
  );
  const ro = !!show.readOnly;
  const acts: Acts = {
    onGame: (id) => nav.push(paths.gamePage(seasonId, id)),
    onHolder: x.go && ((game, playerId) => x.go!.open({ kind: "person", playerId, episode: null, game })),
    // Over the card, where it can stand there: Back is the card again, and nothing's fetched to get to it (show/game-sheets.tsx EveryLevel).
    onStat: who ? (key) => (x.go ? x.go.open({ kind: "stat", stat: key, who: who.name }) : nav.push(paths.stat(seasonId, key, { who: who.name }))) : undefined,
    onCompare: x.go && who && stats.data?.through ? () => x.go!.open({ kind: "pick", name: who.name }) : undefined,
    onFix: ro || !who ? undefined : (n) => nav.push(paths.episode(seasonId, n, { who: who.name })),
    fixing,
  };
  const failed = stats.error || every.error;
  // On a story, what you saw them do, to count: in the episode you came from, else the last you've seen.
  const ep = from?.night ?? every.data?.mark ?? 0;
  const count = every.data?.story && card?.told && who && !ro && ep > 0 ? <CountOne seasonId={seasonId} couchId={couchId} ep={ep} episode={show.words.episode} name={who.name} /> : undefined;
  return <FaceCardSheet {...x} card={card} more={count} who={{ called: who?.first ?? first(name), name: who?.name ?? name, photos: [who?.photo ?? photo] }} acts={acts} empty={failed ? "Couldn’t load them. Check your connection, then try again." : stats.data && !who ? "Nothing recorded for them yet." : undefined} />;
}

export interface AthleteWho {
  /** The league's own id for him, where a screen has it: his name there may be a surname. */
  id?: string | null;
  name: string;
  /** Their team as the screen has it ("Detroit Lions", "Lions"): two players can share a name. */
  team?: string | null;
  photo?: string | null;
  role?: string | null;
  number?: string | null;
  last?: string | null;
  hurt?: string | null;
}

/** A player as a list of them has him. */
export const playerOf = (r: TableRow & { athlete?: string }): AthleteWho => ({ id: [r.athlete, r.id.replace(/^league:/, "")].find((x) => x && /^\d+$/.test(x)) ?? null, name: r.name, team: r.tag?.name ?? r.tag?.label ?? null, photo: r.photo, role: r.sub, number: r.number ?? null });

/** A player, in a league: from its players' list, or (with `show`) on a season of it somebody plays. */
export function AthleteFace({ league, who, show, seasonId = null, line = null, ...x }: Shown & { league: string; who: AthleteWho; show?: ShowData; seasonId?: string | null; /** What this list knows of them that matters here, first ("24.3 points a game": what an auction's price rests on). */ line?: string | null }) {
  const nav = useNav();
  const on = x.open;
  const { games: week } = useLeagueWeek(league, null, null, on);
  const held = useHeldFrom(league, on);
  const table = useLeaguePlayers(league, held.from, on && held.known);
  const row = useMemo(() => {
    const rows = table.data?.rows ?? [];
    const known = who.id ? rows.find((r) => r.id === who.id) : null;
    if (known) return known;
    const all = rows.filter((r) => same(r.name, who.name));
    return all.find((r) => who.team && r.tag && (who.team.endsWith(r.tag.name ?? "\u0000") || r.tag.label === who.team)) ?? all[0] ?? null;
  }, [table.data, who.id, who.name, who.team]);
  const id = row?.id ?? who.id ?? null;
  const name = row?.name ?? who.name;
  const log = usePlayerGames(on && id && held.known ? league : null, id, held.from);
  // The season's own log says which of its episodes a game was; and is all there is where the sport has no list of its players.
  const here = usePlayerLog(seasonId, who.name, on, who.team || null);
  const { from } = x;
  const played = useMemo((): Played[] | null => {
    const at = new Map((here.data?.games ?? []).map((g) => [g.game?.id, g.episode]));
    if (log.data?.games.length) return log.data.games.map((g) => ({ ...g, episode: at.get(g.event) ?? null }));
    if (seasonId && here.data) return [...here.data.games].reverse().map((g) => ({ week: null, at: g.at, opponent: g.opponent, home: null, stats: {}, items: g.items, episode: g.episode }));
    return log.data || table.data ? [] : null;
  }, [log.data, table.data, here.data, seasonId]);
  // Who on the couch has him, and whether he's hurt, wherever he was tapped. (Waited for once: without it the card is only short of a line.)
  const rosters = useLeagueRosters(league, on);
  const holders = !show && id ? rosters.data?.have[id] : undefined;
  const waiting = table.isPending || (!!id && log.isPending) || (!!seasonId && here.isPending) || (!!show && !show.play) || (rosters.isLoading && !rosters.failureCount);
  const now = useNow(false);
  const team = row?.team ? week.find((g) => g.at && Date.parse(g.at) > now && g.sides.some((s) => s.id === row.team)) : undefined;
  const hurt = hurtWord(who.hurt ?? (id ? rosters.data?.hurt[id]?.code : null));
  const card = useMemo(() => {
    if (waiting || !played) return null;
    const role = who.role ?? row?.sub ?? null;
    const number = who.number ?? row?.number ?? null;
    const short = row?.short ?? castName({ name, role, last: who.last });
    const standing = hurt ? ({ word: hurt.word, tone: "out" } as const) : ({ word: team?.at ? `Plays ${lockTime(Date.parse(team.at))}` : "", tone: "in" } as const);
    const made = athleteCard({
      name,
      called: number ? `${short} #${number}` : short,
      photo: (row?.photo ?? who.photo ?? null)?.replace(/w=\d+&h=\d+/, "w=420&h=420") ?? null,
      colour: row?.tag?.colour ?? null,
      sub: [role ? (sportOf(league)?.position(role.toUpperCase())?.label ?? slotWord(role.toUpperCase())) : null, row?.tag?.name ?? who.team].filter(Boolean).join(", ") || null,
      standing,
      table: table.data ?? null,
      row,
      played,
      held: !!log.data?.held,
      games: active(show?.play ?? null, from),
      holders,
      from,
    });
    return line ? { ...made, about: [`${line}.`, ...made.about] } : made;
  }, [league, line, waiting, played, name, who.role, who.number, who.last, who.photo, who.team, row, hurt, team, table.data, log.data, show, holders, from]);
  // An episode of the season is one of their weeks (or their last few games) here.
  const shown = useMemo((): From | undefined => {
    if (!from?.night || !played) return from;
    const i = played.findIndex((g) => g.episode === from.night);
    const g = played[i];
    return { ...from, night: !g ? undefined : (g.week ?? (i - Math.max(0, played.length - 15) + 1)) };
  }, [from, played]);
  const acts: Acts = {
    onGame: seasonId ? (id) => nav.push(paths.gamePage(seasonId, id)) : undefined,
    onHolder: x.go && ((game, playerId) => x.go!.open({ kind: "person", playerId, episode: null, game })),
  };
  const failed = table.isError && !played;
  return (
    <FaceCardSheet
      {...x}
      from={shown}
      card={card}
      who={{ called: castName({ name: who.name, role: who.role, last: who.last }), name: who.name, photos: [who.photo ?? null] }}
      acts={acts}
      more={seasonId ? <PastSeasons seasonId={seasonId} name={who.name} team={who.team || null} /> : undefined}
      empty={failed ? "Their numbers didn’t load. Try again in a while." : undefined}
    />
  );
}
