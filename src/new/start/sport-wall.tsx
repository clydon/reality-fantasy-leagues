"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import * as MG from "@/lib/sports/make-game";
import type * as GalleryModule from "@/lib/game/start-gallery/index.js";
import type { Base, Spec } from "@/lib/game/start-gallery/index.js";
import { sportWall, type SportLen, type Wall, type WallKind } from "@/lib/game/start-gallery/wall.js";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { paceWins } from "@/lib/sports/own-calls";
import { rivalriesOf } from "@/lib/sports/couch-table";
import { useLeagueTeams, useOwnCalls } from "../data";
import { epOf, lockWords, withSpan, type Input } from "../couch/gallery-bold/model";
import type { Mark, SportView } from "../couch/gallery-bold/sport";
import type { CoverTeam } from "../covers/cast";
import { CoverProvider } from "../covers/parts";
import { useSportWorld } from "../covers/use-world";
import { useTableTeams } from "../screens/league-page";
import { useMakeModel, type Draft } from "../sports/make-model";
import { useHideSports, useNow } from "../sports/scores";
import { SeasonCallSheet } from "../sports/season-call";
import { facing } from "@/lib/team-look/colours";
import { TeamVersus } from "../sports/versus";
import { teamField } from "../sports/team-field";
import { StartFrame, StartHead } from "./frame";
import { markOf, matchName, ordered, type MatchGame } from "./match-game";
import { dealt, useOnPage } from "./on-page";
import type { StartWallProps } from "./show-wall";
import { KindWall, Lengths, LIT, WallFoot, type WallLength } from "./wall";

// Start a game on a sport: the same wall as a show's, by the season, this week or one game. One game is a real one to come, which a tap on it changes; its own kinds are the live engine's
// (sports/make-model.ts), each in place of the catalogue's that asks the same (start-gallery/wall.js), and the team's season is there too.

type GM = typeof GalleryModule;
const NONE: Wall = { groups: [], kinds: [] };
type Made = Pick<WallKind, "id" | "group" | "name" | "line"> & Partial<WallKind>;
const curly = (t: string) => t.replace(/'/g, "’");
const cap = (t: string) => t.replace(/^./, (c) => c.toUpperCase());

/** Which real game: its two teams and when. More than one to come: a tap lists them, here. */
function WhichGame({ league, games, chosen, marks, onPick }: { league: string; games: MatchGame[]; chosen: MatchGame; marks: Map<string, Mark>; onPick: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const row = (g: MatchGame, end: ReactNode) => (
    <>
      {((s) => (
        <TeamVersus league={league} away={{ id: s[0].id, ...markOf(marks, s[0]) }} home={{ id: s[1].id, ...markOf(marks, s[1]) }} />
      ))(ordered(g.sides))}
      <span className="min-w-0 flex-1">
        <b className="block text-row font-bold leading-tight">{matchName(g, marks)}</b>
        {g.at && <span className="mt-0.5 block text-detail font-semibold leading-tight text-muted-foreground">{lockWords(g.at)}</span>}
      </span>
      {end}
    </>
  );
  const many = games.length > 1;
  return (
    <div data-which-game={chosen.id} className="overflow-hidden rounded-[4px] bg-card">
      <button type="button" aria-expanded={many ? open : undefined} disabled={!many} onClick={() => setOpen(!open)} className="flex min-h-14 w-full items-center gap-3 px-3 py-1.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
        {row(chosen, many ? <ChevronDown aria-hidden className={`size-5 flex-none text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} /> : null)}
      </button>
      {open && (
        <div role="radiogroup" aria-label="Which game" className="max-h-[300px] overflow-y-auto border-t border-border">
          {games.map((g) => (
            <button key={g.id} type="button" role="radio" data-game-option={g.id} aria-checked={g.id === chosen.id} onClick={() => (onPick(g.id!), setOpen(false))} className={`nd-press flex min-h-14 w-full items-center gap-3 px-3 py-1.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${g.id === chosen.id ? LIT : ""}`}>
              {row(g, null)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export interface SportWallProps extends StartWallProps {
  gm: GM;
  input: Input;
  sport: SportView;
  bases: Base[];
  marks: Map<string, Mark>;
  /** The games to come, and the one it's on; none: a season with no two teams to a game, or none left. */
  games: MatchGame[];
  game: MatchGame | null;
  onGame: (id: string) => void;
  own: boolean;
  /** One of the catalogue's, set up on this page. */
  onKind: (b: Base, spec: Spec | null, bots: number) => void;
  /** One made for a team's games: on this matchup's. */
  onTeamGame: (k: WallKind) => void;
  /** One of the matchup's own. */
  onDraft: (k: WallKind, d: Draft) => void;
  /** Every time two of the couch's teams meet. */
  onMeetings: (k: WallKind, m: { team: string; against: string }) => void;
  /** Every game a team plays. */
  onTeamSeason: (k: WallKind, team: { id: string; short: string }) => void;
}

/** The length a sport's wall opens on: the matchup it was opened for, a door that asked for the next one, else the season where there's one. */
export const sportLengths = (p: Pick<SportWallProps, "input" | "sport" | "bases" | "game">): WallLength[] => {
  const { input, sport, bases, game } = p;
  const total = input.total ?? Math.max(input.from, ...input.listed.map((e) => e.number));
  const plays = (lens: string[]) => bases.some((b) => lens.includes(b.len) && ["plays", "small"].includes(sport.verdicts.get(b.id)?.state ?? ""));
  const theirs = plays(["Their games"]);
  const playoffs = plays(["Playoffs"]);
  const week = plays(["This week", "This round"]);
  const events = plays(["1 event", "1 tournament"]);
  return [
    ...(plays(["Season"]) || playoffs || (theirs && total - input.from > 0) ? [{ id: "season", name: playoffs ? "The playoffs" : theirs ? "Every game" : "The season", from: input.from, to: total, total }] : []),
    ...(week ? [{ id: "week", name: input.ep === "day" ? "Today" : `This ${input.ep}`, from: input.from, to: input.from, total }] : []),
    ...(game?.id || theirs || events ? [{ id: "game", name: events ? `This ${input.ep}` : "One game", from: 1, to: 1, total: 1 }] : []),
  ];
};

/** The matchup's own kinds, off the live engine, for the wall under it. */
function WithMatch(p: SportWallProps & { game: MatchGame & { id: string } }) {
  const { league } = p.sport;
  const M = useMakeModel(league, p.game.id, null);
  const lead = MG.amountsOf(league)[0];
  const find = (f: (s: (typeof M.squares)[number]) => boolean) => M.squares.find(f) ?? null;
  const player = lead ? find((s) => s.id === `ou-${lead.key}`) : null;
  const star = player ? M.playerOf(player.d.of) : null;
  const pool = find((s) => s.id.startsWith("pool-") && s.chips.includes("now"));
  const counted = pool ? MG.countedOf(league, pool.d.stat) : null;
  const of: ({ d: Draft } & Made)[] = [];
  const add = (s: { d: Draft } | null, k: Made) => s && of.push({ ...k, d: s.d });
  // (Until its players are in, only what asks nothing about one of them: a square never moves in late.)
  add(find((s) => s.id === "winner"), { id: "mk-winner", group: "pools", name: "Who wins", line: "Pick a side" });
  add(find((s) => s.id === "ou-score"), { id: "mk-total", group: "predict", name: "Over or under", line: `Total ${MG.scoreWord(league)}` });
  const label = counted ? `${counted.label.replace(/^./, (c) => c.toUpperCase())}s` : "";
  add(pool ? { d: { ...pool.d, count: Math.min(3, MG.MAX_EACH) } } : null, { id: "mk-pool", group: "pools", name: label, line: counted?.verb ? `Who’ll ${counted.verb.replace(/^score a (touchdown|goal)$/, "score")}?` : "Pick your players", often: "1 min" });
  add(lead ? find((s) => s.id === `most-${lead.key}`) : null, { id: "mk-most", group: "pools", name: `Most ${MG.pluralOf(league, lead?.key ?? "")}`, line: "Name one player" });
  add(star ? player : null, { id: "mk-player", group: "predict", name: curly(`${star?.short}'s ${lead?.plural}`), line: "Over or under" });
  const drafts = new Map(of.map((x) => [x.id, x]));
  return <Standing {...p} made={of} onMade={(k) => ((x) => x && p.onDraft(k, x.d))(drafts.get(k.id))} line={M.game ? M.autoLine({ kind: "ou", stat: "score", count: 1, how: "pick", partId: "whole", line: null, of: null }) : (p.game.line ?? null)} />;
}

function Standing(p: SportWallProps & { made?: Made[]; onMade?: (k: WallKind) => void; line?: number | null }) {
  const { gm, input, sport, bases, game, marks, at, forYou } = p;
  const sip = !!p.onSip;
  const page = !!useOnPage();
  const { league } = sport;
  const lengths = useMemo(() => sportLengths({ input, sport, bases, game }), [input, sport, bases, game]);
  const len = lengths.find((l) => l.id === at.len) ?? lengths[0];
  const teamsOf = useTableTeams(league);
  const sides = useMemo(() => (game ? ordered(game.sides) : (sport.pack?.teams ?? []).slice(0, 2)), [game, sport.pack]);
  const teams = useMemo<CoverTeam[]>(() => sides.map((s) => ({ ...markOf(marks, s), key: teamKeyOf(league, s.id) })), [sides, marks, league]);
  const ids = useMemo(() => sides.map((s) => s.id), [sides]);
  const points = ((sport.away.get("sp-game-draft") ?? sport.specs.get("sp-game-draft") ?? sport.specs.get("sp-week-draft"))?.score as { points?: Record<string, number> } | undefined)?.points ?? null;
  const world = useSportWorld({ league, teams, sides: ids, line: p.line ?? game?.line ?? null, points, tonight: len?.id === "game", couchId: input.couch.id, seats: p.seats });

  // Their season: every game a team of yours plays, else the home side's, and how many they'll win.
  const follows = (id: string) => teamsOf.teams.some((t) => t.id === id && t.followers.some((f) => f.id === teamsOf.meId));
  const mine = (game?.sides.find((s) => follows(s.id)) ?? game?.sides.find((s) => s.home) ?? game?.sides[1]) || null;
  const [calling, setCalling] = useState(false);
  const mark = mine ? markOf(marks, mine) : null;
  const own = useOwnCalls(league, mine ? [mine.id] : [], !!mine && len?.id === "season").data;
  const hide = useHideSports(league);
  const now = useNow();
  const season = (mine && own?.schedules[mine.id]) || [];
  const left = season.filter((x) => !x.result && !x.off && (!x.at || Date.parse(x.at) > now)).length;
  const called = own?.seasons.find((x) => x.team === mine?.id);
  const count = (r: "W" | "L" | "T") => season.filter((x) => x.result === r).length;
  const record = { w: count("W"), l: count("L"), t: count("T") };
  const wins = called ? called.wins : left ? record.w + paceWins(hide ? { w: 0, l: 0, t: 0 } : record, left) : null;
  const slate = lengths.some((l) => l.id === "season" && l.name !== "Every game");
  // And two of you whose teams meet again, more than the once.
  const couched = teamsOf.teams.length > 1 && len?.id === "season";
  const forms = useLeagueTeams(league, teamsOf.teams.map((t) => t.id), couched).data?.teams;
  const meet = useMemo(() => {
    const all = couched && forms ? rivalriesOf(teamsOf.teams, new Map(forms.map((f) => [f.id, f])), teamsOf.meId).filter((r) => !r.final && r.fans.some((f) => f.id === teamsOf.meId) && (!r.at || Date.parse(r.at) > now)) : [];
    const twice = all.find((r, i) => all.some((s, j) => j > i && [s.away, s.home].sort().join() === [r.away, r.home].sort().join()));
    const me = twice && (twice.fans[0].id === teamsOf.meId ? 0 : 1);
    const short = (id: string) => teamsOf.teams.find((t) => t.id === id)?.short ?? "";
    return twice ? { team: me ? twice.home : twice.away, against: me ? twice.away : twice.home, who: twice.fans[me ? 0 : 1].name, name: `Every ${short(me ? twice.home : twice.away)}–${short(me ? twice.away : twice.home)} game` } : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the clock alone moves nothing on it
  }, [couched, forms, teamsOf.teams, teamsOf.meId]);
  const theirs = useMemo<Made[]>(
    () => (!mark || !slate ? [] : [{ id: "mk-season", group: "pools", name: `Every ${mark.short} game`, line: "Pick each one" }, ...(meet ? [{ id: "mk-meet", group: "versus", name: meet.name, line: `You and ${meet.who}` }] : []), ...(own && (left > 1 || called) ? [{ id: "mk-wins", group: "predict", name: "Call their season", line: called ? `You said ${wins} wins` : `How many ${mark.short} wins?` }] : [])]),
    [mark, slate, own, left, called, wins, meet]
  );

  const spec = (b: Base, l: SportLen): Spec | null => {
    const ready = sport.specs.get(b.id) ?? null;
    const at1 = l === "game" ? game?.episode : l === "week" && !["This week", "This round"].includes(b.len) ? input.from : null;
    const one = ready && typeof at1 === "number" ? withSpan(ready, { from: at1, to: at1 }) : null;
    return one && gm.check(one, input.pg).ok ? one : ready;
  };
  const daily = !/^(football|soccer)\//.test(league);
  const every = !!at.q.trim();
  const { made } = p;
  const walls = useMemo(
    () =>
      new Map(
        lengths.flatMap((l) => {
          if (l.id !== len?.id && !every) return [];
          const one = (id: string) => ((s) => !!s && gm.check(withSpan(s, { from: input.from, to: input.from }), input.pg).ok)(sport.specs.get(id));
          return [[l.id as SportLen, sportWall({ bases, state: (id) => (forYou ? forYou(id, sport.verdicts.get(id), { from: input.from, to: null }) : sport.verdicts.get(id)), away: (id) => sport.away.has(id) && !!game?.id, week: one, len: l.id as SportLen, daily, theirs: l.name === "Every game", made: l.id === "game" ? made : l.id === "season" ? theirs : [], own: p.own && l.id !== "season", playing: p.playing, sip })] as const];
        })
      ),
    [lengths, len?.id, every, bases, sport, game?.id, gm, input, daily, made, theirs, p.own, p.playing, forYou, sip]
  );
  const wall = (len && walls.get(len.id as SportLen)) || NONE;
  const beyond = useMemo(() => {
    const seen = new Set(wall.kinds.map((k) => k.id));
    return [...walls].flatMap(([id, w]) => w.kinds.filter((k) => !seen.has(k.id) && seen.add(k.id)).map((k) => ({ ...k, len: id })));
  }, [walls, wall]);
  const pick = (k: WallKind) => {
    const l = (k as { len?: SportLen }).len ?? (len.id as SportLen);
    if (k.id === "own") return p.onOwn();
    if (k.id === "sip") return p.onSip?.();
    if (k.id === "mk-season") return mine && mark && p.onTeamSeason(k, { id: mine.id, short: mark.short });
    if (k.id === "mk-meet") return meet && p.onMeetings(k, meet);
    if (k.id === "mk-wins") return setCalling(true);
    if (k.id.startsWith("mk-")) return p.onMade?.(k);
    const b = bases.find((x) => x.id === k.id);
    if (!b) return;
    if (l === "game" && sport.away.has(b.id) && game?.id) return p.onTeamGame(k);
    p.onKind(b, spec(b, l), k.bots);
  };
  return (
    <CoverProvider value={world}>
    <StartFrame
      open={p.open}
      onClose={p.onBack}
      data="wall"
      over={
        <>
          {p.sheets}
          {own && mine && mark && <SeasonCallSheet open={calling} onOpenChange={setCalling} league={league} team={{ id: mine.id, short: mark.short, abbreviation: mark.abbr, color: mark.color, alt: mark.alt }} record={hide ? null : record} left={left} />}
        </>
      }
      foot={<WallFoot q={at.q} onQ={(q) => p.setAt({ ...at, q })} onEnter={() => {}} onSurprise={() => ((k) => k && pick(k))(dealt(`${league}:${len?.id ?? ""}`, wall.kinds))} />}
    >
      <StartHead
        ground={((t) => <span className="absolute inset-0" style={{ background: `linear-gradient(112deg, ${teamField(t[0]?.color, "rest")} 30%, ${teamField(t[1]?.color, "rest")} 78%)` }} />)(teams.length === 2 ? facing(teams[0], teams[1]) : teams)}
        kicker={curly([input.label.replace(/\s+\d{4}(-\d\d)?$/, ""), input.total === 1 ? null : cap(epOf(input, len?.id === "game" && game ? game.episode : input.from, "long"))].filter(Boolean).join(" · "))}
        title="Start a game"
        onBack={p.onBack}
      />
        <div data-wall={len?.id ?? "none"} className={`flex flex-col ${page ? "gap-2" : "gap-3 px-4 pb-6 pt-0.5"}`}>
          {lengths.length > 1 && <Lengths of={lengths} at={len.id} onPick={(id) => p.setAt({ ...at, len: id, group: "all" })} />}
          {len?.id === "game" && game?.id && <WhichGame league={league} games={p.games} chosen={game} marks={marks} onPick={p.onGame} />}
          {p.over}
          {len ? (
            <div>
              <KindWall wall={wall} beyond={beyond} bases={bases} group={at.group} onGroup={(group) => p.setAt({ ...at, group })} q={at.q} onPick={pick} onMake={p.onMake} shelves={p.shelves} />
            </div>
          ) : (
            <p data-wall-none className="rounded-[4px] bg-card px-3.5 py-4 text-row leading-snug">Nothing left to play on {input.label}.</p>
          )}
        </div>
    </StartFrame>
    </CoverProvider>
  );
}

export function SportWall(p: SportWallProps) {
  return p.game?.id ? <WithMatch key={p.game.id} {...p} game={{ ...p.game, id: p.game.id }} /> : <Standing {...p} />;
}
