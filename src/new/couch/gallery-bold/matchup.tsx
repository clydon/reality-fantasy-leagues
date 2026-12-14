"use client";

import { useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronRight } from "lucide-react";
import * as MG from "@/lib/sports/make-game";
import * as Explain from "@/lib/game/start-gallery/explain.js";
import { describeSpec } from "@/lib/game/game-spec/index.js";
import type { HowItem } from "./how-it-plays";
import { useOwnCalls, useSportsHeld, type MakePlayer } from "../../data";
import { useTableTeams } from "../../screens/league-page";
import { SeasonCallSheet } from "../../sports/season-call";
import { useHideSports, useNow } from "../../sports/scores";
import { paceWins } from "@/lib/sports/own-calls";
import { Face } from "../../show/parts";
import { TeamMark } from "../../sports/parts";
import { Glyph } from "../../sports/make-glyphs";
import { useMakeModel, type Draft, type MakeModel, type SideLike, type SquareData } from "../../sports/make-model";
import { SportPick } from "../../stats/sport-pick";
import type { Input } from "./model";
import { MenuSquare, Slot as ValueSlot, type Drawn } from "./menu";
import { FOCUS, PICKED, StartBar } from "./parts";
import { Group, LastFive, Opened, PartLabel, Pick, Row, Seg, SettleLine, Slot, Stepper } from "./setup";
import { sportIcon, type Mark } from "./sport";

// A matchup's Start a game (docs/PLAN-create-a-game.md B5, decision 16; frames b-menu and b-player; the page spec:
// docs/design-round/create-a-game-b5-spec.md): the matchup's row under the chips, This game's squares drawn as their answer, and each
// square's setup on B1 to B3's parts (the sentence with slots, one connected group, the line beside his last five, When, who settles
// it, the summary over Start). Its data is Make a game's, the live engine's (sports/make-model.ts): the catalog's one-game games (Squares,
// a game-night draft) come in as squares of their own from the menu.

/** A game of the page's, as its pack lists it. */
export interface MatchGame {
  id?: string;
  episode: number;
  at?: string;
  sides: { id: string; name: string; home?: true }[];
  started: boolean;
  line?: number;
}

const lastWord = (name: string) => name.trim().split(/\s+/).pop() ?? name;
const ordered = <T extends { home?: unknown }>(sides: T[]) => [...sides].sort((x, y) => Number(!!x.home) - Number(!!y.home));
const markOf = (marks: Map<string, Mark>, s: { id: string; name: string }) => marks.get(s.id) ?? { abbr: lastWord(s.name).slice(0, 3).toUpperCase(), color: null, short: lastWord(s.name) };

/** "Cowboys at Eagles". */
export function matchName(g: MatchGame, marks: Map<string, Mark>): string {
  const [a, b] = ordered(g.sides);
  return a && b ? `${markOf(marks, a).short} at ${markOf(marks, b).short}` : g.sides.map((s) => markOf(marks, s).short).join(" vs ");
}
/** "Thu 8:15 PM": a game's day and time, short, so its matchup keeps the row (B5's check: "Steelers at…" gave way to a long date). */
const whenShort = (at: string | undefined) => (at ? new Date(at).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" }).replace(":00", "").replace(",", "") : null);
/** "Cowboys at Eagles · Thu 8:15 PM". */
export const matchWords = (g: MatchGame, marks: Map<string, Mark>) => [matchName(g, marks), whenShort(g.at)].filter(Boolean).join(" · ");

/** Both teams' marks, the visitors first. */
function Marks({ g, marks }: { g: MatchGame; marks: Map<string, Mark> }) {
  return (
    <span className="flex flex-none items-center gap-1" aria-hidden>
      {ordered(g.sides).map((s) => {
        const m = markOf(marks, s);
        return <TeamMark key={s.id} abbr={m.abbr} color={m.color} size="sm" />;
      })}
    </span>
  );
}

/** The matchup's row (b-menu): both teams' marks, the matchup and when; ▾ lists the week's games to come, in place. */
export function MatchupRow({ games, chosen, marks, onPick }: { games: MatchGame[]; chosen: MatchGame; marks: Map<string, Mark>; onPick: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const many = games.length > 1;
  return (
    <div data-gallery-ongame={chosen.id} className="mt-3.5">
      <button
        type="button"
        data-gallery-matchup
        aria-expanded={many ? open : undefined}
        disabled={!many}
        onClick={() => setOpen((o) => !o)}
        className={`flex min-h-11 w-full items-center gap-2 text-left font-bold ${FOCUS}`}
      >
        <Marks g={chosen} marks={marks} />
        <span className="min-w-0 truncate text-[16px]">{matchName(chosen, marks)}</span>
        {chosen.at && <span className="flex-none text-[15px] font-medium text-muted-foreground">· {whenShort(chosen.at)}</span>}
        {many && <ChevronDown className={`ml-auto size-4 flex-none text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />}
      </button>
      {open && (
        <div role="radiogroup" aria-label="The game" data-gallery-matchups className="mt-1.5 overflow-hidden rounded-[14px] bg-secondary [&>*+*]:border-t [&>*+*]:border-border/70 animate-in fade-in slide-in-from-top-1.5 duration-200 motion-reduce:animate-none">
          {games.map((g) => {
            const on = g.id === chosen.id;
            return (
              <button
                key={g.id}
                type="button"
                role="radio"
                aria-checked={on}
                data-gallery-matchup-option={g.id}
                onClick={() => (onPick(g.id!), setOpen(false))}
                className={`flex min-h-[52px] w-full items-center gap-2.5 px-3.5 py-1.5 text-left ${FOCUS} ${on ? "bg-foreground/[0.1]" : ""}`}
              >
                <Marks g={g} marks={marks} />
                <b className="min-w-0 flex-1 truncate font-bold">{matchName(g, marks)}</b>
                {g.at && <small className="flex-none text-[13px] text-muted-foreground">{whenShort(g.at)}</small>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------- This game's squares ----------

/** A catalog game's square on This game (Squares, a game-night draft): drawn by the menu, opened by it. */
export interface CatalogSquare {
  id: string;
  name: string;
  d: Drawn;
  onOpen: () => void;
  /** B5b: its How it plays, built when opened. */
  how?: () => HowItem;
}

const MAKE_ICON: Record<string, string> = { winner: sportIcon("sp-pickem"), "ou-score": sportIcon("sp-totals"), "ou-lead": "overunder", pool: "picks", most: "most" };

/** B5b: one of Make a game's squares explained: its spec (makeSpec) drawn and the engine's own rules (describeSpec) on a game's
 *  words; its question (makeWords) is the line under its name. One game repeats nothing. */
function makeHow(league: string, M: MakeModel, slot: string, d: Draft, name: string, span: string | null, onMake: (d: Draft, title: string) => void): HowItem {
  const ask = M.askOf(d);
  const made = MG.makeSpec(league, ask);
  const spec = "spec" in made ? made.spec : null;
  const words = MG.makeWords(league, ask);
  const desc = spec ? describeSpec(spec, { show: span ?? "this game", castaway: "player", castaways: "players", part: { singular: "game", plural: "games" } }) : null;
  return {
    key: `make-${slot}`,
    name,
    icon: MAKE_ICON[slot] ?? "overunder",
    line: words.sentence,
    state: spec ? "plays" : "off",
    why: "why" in made ? made.why : null,
    about: words.sentence,
    glance: spec ? Explain.glanceOf(spec, "game", { one: true }) : null,
    read: desc ? Explain.readOf(desc) : null,
    table: desc?.table ?? null,
    span,
    setUp: { label: "Set it up", go: () => onMake(d, name) },
  };
}

const Faces = ({ people }: { people: { name: string; photo: string | null }[] }) => (
  <span className="flex" aria-hidden>
    {people.map((p, i) => (
      <span key={p.name} className={`relative size-[38px] flex-none overflow-hidden rounded-full bg-foreground/[0.08] shadow-[0_0_0_2px_var(--color-secondary)] ${i ? "-ml-2" : ""}`}>
        <Face src={p.photo} name={p.name} loading="lazy" className="size-full object-cover object-[50%_18%] text-[13px]" />
      </span>
    ))}
  </span>
);

const sideMark = (s: SideLike) => <TeamMark abbr={s.abbr ?? s.short.slice(0, 3).toUpperCase()} color={s.color ?? null} size="sm" />;
const initial = (p: MakePlayer) => `${p.name.trim()[0]}. ${p.short}`;

/** Which of Make a game's squares This game shows, in the mock's order (b-menu): who wins, the total, a player's line, a pool, then
 *  the catalog's, then the most of a stat. Calls and Again stay in Make a game's own sheet (the watch along's, at your moment). */
const PICKS = ["winner", "ou-score", "ou-lead", "pool", "most"] as const;
function pickSquares(M: MakeModel, league: string): { slot: (typeof PICKS)[number]; s: SquareData }[] {
  const lead = MG.amountsOf(league)[0]?.key;
  const out: { slot: (typeof PICKS)[number]; s: SquareData }[] = [];
  const find = (f: (s: SquareData) => boolean) => M.squares.find(f) ?? null;
  const by = {
    winner: find((s) => s.id === "winner"),
    "ou-score": find((s) => s.id === "ou-score"),
    "ou-lead": lead ? find((s) => s.id === `ou-${lead}`) : null,
    pool: find((s) => s.id.startsWith("pool-") && s.chips.includes("now")),
    most: lead ? find((s) => s.id === `most-${lead}`) : null,
  };
  for (const k of PICKS) if (by[k]) out.push({ slot: k, s: by[k]! });
  return out;
}

/** This game's squares: Make a game's, drawn as their answer, with the catalog's one-game ones among them and Your own last. */
export function ThisGameSquares({ league, event, catalog, own, onMake, span = null, onHow }: { league: string; event: string; catalog: CatalogSquare[]; own: ReactNode; onMake: (d: Draft, title: string) => void; span?: string | null; onHow?: (items: HowItem[], i: number) => void }) {
  const M = useMakeModel(league, event, null);
  const loading = !M.ready;
  const picked = pickSquares(M, league);
  const players = M.players;
  const score = MG.scoreWord(league);
  const draw = (slot: (typeof PICKS)[number], s: SquareData): { name: string; d: Drawn } => {
    const line = s.d.kind === "ou" ? M.autoLine(s.d) : null;
    if (slot === "winner") {
      const [a, b] = M.ordered;
      return { name: "Pick'em", d: { art: a && b ? <span className="flex items-center gap-2">{sideMark(a)}<b className="type-caption text-[20px] text-muted-foreground">OR</b>{sideMark(b)}</span> : <Glyph name="ou" className="size-9" />, line: "Call who wins", slots: [] } };
    }
    if (slot === "ou-score") return { name: `Total ${score}`, d: { art: <ValueSlot big>{line}</ValueSlot>, line: "Over or under", slots: [] } };
    if (slot === "ou-lead") {
      const p = M.playerOf(s.d.of);
      const a = MG.amountsOf(league).find((x) => x.key === s.d.stat);
      return {
        name: "Player over/under",
        d: {
          art: (
            <span className="flex items-center gap-2">
              <span className="size-[52px] flex-none overflow-hidden rounded-full bg-foreground/[0.08]">
                <Face src={p?.headshot ?? null} name={p?.name ?? "?"} loading="lazy" className="size-full object-cover object-[50%_18%]" />
              </span>
              <ValueSlot>{line}</ValueSlot>
            </span>
          ),
          line: p ? `${initial(p)} · ${a?.plural ?? MG.pluralOf(league, s.d.stat)}` : (a?.plural ?? null),
          slots: [],
        },
      };
    }
    if (slot === "pool") {
      const c = MG.countedOf(league, s.d.stat);
      const pos = new Set(c?.positions ?? []);
      const keys = Object.keys(c?.points ?? {});
      const likely = players
        .filter((p) => pos.has(p.position ?? "") && p.headshot && p.injury !== "O")
        .sort((x, y) => keys.reduce((n, k) => n + (y.avg[k] ?? 0), 0) - keys.reduce((n, k) => n + (x.avg[k] ?? 0), 0))
        .slice(0, 2);
      const short = c?.id === "td" ? "TD" : (c?.label ?? s.d.stat);
      return {
        name: `${c?.label ?? "Stat"} pool`,
        d: { art: <span className="flex items-center gap-2">{likely.length > 0 && <Faces people={likely.map((p) => ({ name: p.name, photo: p.headshot }))} />}<ValueSlot>{short}</ValueSlot></span>, line: c?.verb ? `Pick who'll ${c.verb}` : "Pick your players", slots: [] },
      };
    }
    const a = MG.amountsOf(league).find((x) => x.key === s.d.stat);
    return { name: `Most ${a?.plural ?? MG.pluralOf(league, s.d.stat)}`, d: { art: <Glyph name="most" className="size-9" />, line: "Name who'll lead it", slots: [] } };
  };
  // Five and Your own, as b-menu draws them: the most of a stat stays in Make a game's own sheet (the watch along's), a named choice.
  const head = picked.filter((x) => x.slot !== "most").map(({ slot, s }) => ({ slot, s, ...draw(slot, s) }));
  // B5b: every square of This game in one list, as the sheet shows them, for How it plays to step through.
  // A catalog game here is about this one game too: the matchup's time for its span, "The game" for its read, nothing repeating.
  const onGame = (h: HowItem): HowItem => ({ ...h, span: span ?? h.span, glance: h.glance ? { ...h.glance, part: "game", one: true, repeats: null } : null });
  const how = (i: number) => onHow?.([...head.map((x) => makeHow(league, M, x.slot, x.s.d, x.name, span, onMake)), ...catalog.flatMap((c) => (c.how ? [onGame(c.how())] : []))], i);
  return (
    <>
      {loading
        ? [0, 1, 2, 3].map((i) => <span key={i} aria-hidden className="min-h-[164px] animate-pulse rounded-[16px] bg-secondary" />)
        : head.map((x, i) => <MenuSquare key={x.s.id} id={`make-${x.slot}`} name={x.name} d={x.d} onOpen={() => onMake(x.s.d, x.name)} onHow={onHow ? () => how(i) : undefined} />)}
      {catalog.map((c, i) => (
        <MenuSquare key={c.id} id={c.id} name={c.name} d={c.d} onOpen={c.onOpen} onHow={onHow && c.how && !loading ? () => how(head.length + catalog.slice(0, i).filter((x) => x.how).length) : undefined} />
      ))}
      {own}
    </>
  );
}

// ---------- The draft, first on This game ----------

/**
 * Round e3y (docs/design-round/e3y-spec.md; the user, 2026-12-13: a matchup is "likely going to be the most prominent and used version
 * of this", "I follow the patriots, I can make a game out of just the patriot games"): This game leads with the Game-night draft, wide,
 * its Draft from up front: Both teams, or one team's players (the team you follow first after Both). The card opens it on both; a team
 * opens it drafted from that team alone, Draft from already set (and changeable in its setup).
 */
export function DraftLead({ league, sides, marks, small, onOpen }: { league: string; sides: MatchGame["sides"]; marks: Map<string, Mark>; small: boolean; onOpen: (team: string | null) => void }) {
  const { teams, meId } = useTableTeams(league);
  const follows = (id: string) => teams.some((t) => t.id === id && t.followers.some((f) => f.id === meId));
  const ordered = [...sides].sort((a, b) => Number(follows(b.id)) - Number(follows(a.id)) || Number(!!a.home) - Number(!!b.home));
  const ms = ordered.map((s) => ({ id: s.id, m: markOf(marks, s) }));
  const line = small ? "Everyone drafts 3 from this game; play it with computer players." : "Everyone drafts 3 from this game. Most fantasy points wins.";
  return (
    <div data-gallery-draft-lead className="col-span-2 rounded-[16px] bg-secondary p-3.5">
      <button type="button" data-gallery-base="sp-game-draft" onClick={() => onOpen(null)} aria-label={`Game-night draft: ${line}`} className={`nd-press flex w-full min-w-0 items-center gap-3 text-left ${FOCUS}`}>
        <span className="flex flex-none items-center" aria-hidden>
          {ms.map(({ id, m }, i) => (m ? <span key={id} className={i ? "-ml-1.5" : ""}><TeamMark abbr={m.abbr} color={m.color} size="md" /></span> : null))}
        </span>
        <span className="min-w-0 flex-1">
          <b className="block text-[19px] font-extrabold leading-[1.15]">Game-night draft</b>
          <span className="mt-[3px] block text-[13.5px] leading-[1.3] text-muted-foreground">{line}</span>
        </span>
        <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
      </button>
      <div className="mt-3.5">
        <PartLabel>Draft from</PartLabel>
        <div role="group" aria-label="Draft from" className="grid grid-cols-3 gap-[3px] rounded-[11px] bg-background p-[3px]">
          <button type="button" data-draft-from="both" onClick={() => onOpen(null)} className={`min-h-11 rounded-[9px] px-1.5 text-[14.5px] font-bold leading-tight ${FOCUS} ${PICKED}`}>
            Both teams
          </button>
          {ms.map(({ id, m }) => (
            <button key={id} type="button" data-draft-from={id} onClick={() => onOpen(id)} aria-label={`Draft from ${m?.short ?? "this team"} players only`} className={`flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-[9px] px-1.5 text-[14.5px] font-bold leading-tight text-muted-foreground ${FOCUS}`}>
              {m && <TeamMark abbr={m.abbr} color={m.color} size="xs" />}
              <span className="truncate">{m?.short ?? "Team"}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------- The season, on a matchup ----------

/**
 * The matchup team's season, first on The season (decision 42, the user's "I'll take your recs": the mock's b-menu-season): Every Eagles
 * game (pick'em on each, opened on the team's games) and Call the Eagles' season (the season call: no couch game counts a team's wins,
 * so the fan's own call is the real thing). The team is the one of the two you follow, else the home side.
 */
export function TeamSeasonSquares({ league, chosen, marks, onEvery }: { league: string; chosen: MatchGame; marks: Map<string, Mark>; onEvery: (team: { id: string; short: string }) => void }) {
  const { teams, meId } = useTableTeams(league);
  const mine = chosen.sides.find((s) => teams.some((t) => t.id === s.id && t.followers.some((f) => f.id === meId))) ?? chosen.sides.find((s) => s.home) ?? chosen.sides[1];
  const m = mine ? markOf(marks, mine) : null;
  const own = useOwnCalls(league, mine ? [mine.id] : [], !!mine).data;
  const hide = useHideSports();
  const [calling, setCalling] = useState(false);
  const now = useNow();
  if (!mine || !m) return null;
  const season = own?.schedules[mine.id] ?? [];
  const toGo = season.filter((x) => !x.result && !x.off && (!x.at || Date.parse(x.at) > now)).length;
  const called = own?.seasons.find((x) => x.team === mine.id);
  const record = { w: season.filter((x) => x.result === "W").length, l: season.filter((x) => x.result === "L").length, t: season.filter((x) => x.result === "T").length };
  const wins = called ? called.wins : toGo ? record.w + paceWins(hide ? { w: 0, l: 0, t: 0 } : record, toGo) : null;
  const plural = /s$/.test(m.short) ? `${m.short}'` : `${m.short}'s`;
  return (
    <>
      {(!own || toGo > 1) && (
        <MenuSquare
          id="team-every"
          name={`Every ${m.short} game`}
          d={{ art: <span className="flex items-center gap-2"><TeamMark abbr={m.abbr} color={m.color} size="sm" /><span className="text-[15px] font-semibold leading-tight text-muted-foreground">every game</span></span>, line: "Pick'em on each", slots: own ? [<ValueSlot key="l">{toGo} left</ValueSlot>] : [] }}
          onOpen={() => onEvery({ id: mine.id, short: m.short })}
        />
      )}
      {own && (toGo > 1 || called) && (
        <MenuSquare
          id="team-call"
          name={`${plural} wins`}
          d={{ art: wins != null ? <ValueSlot big>{wins}</ValueSlot> : <TeamMark abbr={m.abbr} color={m.color} size="sm" />, line: called ? "Your call on the season" : "Call where they finish", slots: [] }}
          onOpen={() => setCalling(true)}
        />
      )}
      {own && <SeasonCallSheet open={calling} onOpenChange={setCalling} league={league} team={{ id: mine.id, short: m.short, abbreviation: m.abbr, color: m.color }} record={hide ? null : record} left={toGo} />}
    </>
  );
}

// ---------- a square's setup ----------

/** A setup's title, by what's being made (b-player's PLAYER OVER/UNDER). */
export function makeTitle(league: string, d: Draft): string {
  if (d.kind === "winner") return "Pick'em";
  if (d.kind === "ou") return d.stat === "score" ? `Total ${MG.scoreWord(league)}` : "Player over/under";
  if (d.kind === "pool") return `${MG.countedOf(league, d.stat)?.label ?? "Stat"} ${d.how === "draft" ? "draft" : "pool"}`;
  if (d.kind === "most") return `Most ${MG.pluralOf(league, d.stat)}`;
  return "Call it";
}

/** A stat's grain for the line's stepper: 5 for yards (and minutes), 1 for counts (the journey's Interaction). */
const grainOf = (stat: string, line: number) => (/YDS$|YDS\b|^YDS/i.test(stat) || line >= 60 ? 5 : 1);

/**
 * A square's setup (b-player): the sentence, each changeable part a slot that opens its row in place; one connected group (the
 * player, the stat, the line beside his last five by opponent, When); the box score settles it; the summary over Start. Its Start bar
 * goes into the level's foot (`foot`, the sheet's own).
 */
export function MakeSetup({ league, event, d, setD, input, onPlayer, foot, tells, onMade }: { league: string; event: string; d: Draft; setD: (d: Draft) => void; input: Input; onPlayer: () => void; foot: HTMLElement | null; tells: string; onMade: (r: { seasonId: string; leagueId: string; already?: boolean }) => void }) {
  const M = useMakeModel(league, event, d);
  const [open, setOpen] = useState<string | null>(null);
  // A slot opens its row in place, and brings it into view (a slot with no list of its own, the line or players each, just shows it).
  const toggle = (id: string) => {
    setOpen((o) => (o === id ? null : id));
    requestAnimationFrame(() => document.querySelector(`[data-setup-row="make-${id}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }));
  };
  const c = M.pick(d.partId);
  const line = M.lineNow;
  const p = d.kind === "ou" && d.stat !== "score" ? M.playerOf(d.of) : null;
  const amount = MG.amountsOf(league).find((x) => x.key === d.stat);
  const counted = d.kind === "pool" ? MG.countedOf(league, d.stat) : null;
  const sideName = (id: string) => M.sides.find((s) => s.id === id)?.short ?? "";
  // His last five, the games you've seen: a game still held from you (the spoiler shield) is left out.
  const held = useSportsHeld(!!p).data;
  const last = useMemo(() => {
    const from = held?.windows[league] ? Date.parse(held.windows[league]) : null;
    const shown = new Set(held?.shown ?? []);
    const all = M.fetched?.last ?? [];
    const games = all.filter((g) => from == null || !g.at || Date.parse(g.at) < from || shown.has(g.event));
    return { five: games.slice(-5).map((g, i) => ({ ep: i + 1, n: g.value, tag: g.opponent ?? "?" })), seen: games, held: games.length < all.length };
  }, [M.fetched, held, league]);
  // His average from the games you've seen (a held game's numbers never reach the line's note: B5's check), else the season's when
  // the log can't say.
  const seenAvg = last.seen.length ? last.seen.reduce((n, g) => n + g.value, 0) / last.seen.length : null;
  const avg = p ? (seenAvg ?? p.avg[d.stat] ?? M.fetched?.perGame ?? null) : null;
  const avgWords = seenAvg != null && last.held ? "Average in games you've seen" : "Season average";
  const set = (x: Partial<Draft>) => setD({ ...d, ...x });
  const parts: [string, string][] = M.choices.map((x) => [x.id, x.label]);
  const quick = MG.quickOf(league).filter((q) => !M.midGame || Object.keys(q.points).every((k) => MG.liveStat(league, k)));

  // ---- the sentence ----
  const slot = (id: string, words: ReactNode) => (
    <Slot data={id} open={open === id} onClick={() => (id === "player" ? onPlayer() : toggle(id))}>
      {words}
    </Slot>
  );
  const lineSlot = (
    <Slot line data="line" open={open === "line"} onClick={() => toggle("line")}>
      {line}
    </Slot>
  );
  const the = c.id === "whole" ? "the whole game" : c.the;
  // A slot keeps the punctuation after it on its line (a lone "," or "?" never wraps by itself).
  const tie = (node: ReactNode, after: string) => (
    <span className="whitespace-nowrap">
      {node}
      {after}
    </span>
  );
  const ouTail = <span className="whitespace-nowrap">over or under {lineSlot}?</span>;
  let sentence: ReactNode;
  if (d.kind === "ou" && d.stat !== "score")
    sentence = (
      <>
        {slot("player", p ? initial(p) : "A player")} {tie(slot("stat", amount?.plural ?? MG.pluralOf(league, d.stat)), ",")} {tie(slot("part", the), ":")} {ouTail}
      </>
    );
  else if (d.kind === "ou") sentence = <>Total {MG.scoreWord(league)}, {tie(slot("part", the), ":")} {ouTail}</>;
  else if (d.kind === "winner") sentence = <>Who wins {tie(slot("part", the), "?")}</>;
  else if (d.kind === "pool")
    sentence = (
      <>
        Each of you picks {slot("count", `${d.count} ${d.count === 1 ? (counted?.who ?? "player") : `${counted?.who ?? "player"}s`}`)} to {tie(slot("stat", counted?.verb ?? "score"), ",")} {slot("part", the)}
      </>
    );
  else sentence = <>Who has the most {tie(slot("stat", MG.pluralOf(league, d.stat)), ",")} {tie(slot("part", the), "?")}</>;

  const said = MG.makeWords(league, M.askOf(d));
  const statRow =
    d.kind === "ou" && d.stat !== "score" ? (
      <>
        <Row data="make-stat" label="The stat" value={amount ? amount.plural.replace(/^./, (x) => x.toUpperCase()) : d.stat} open={open === "stat"} onClick={() => toggle("stat")} />
        {open === "stat" && (
          <Opened data="make-stat">
            <Pick label="The stat" data="make-stat" value={d.stat} onPick={(k) => (set({ stat: k, line: null }), setOpen(null))} items={MG.amountsOf(league).map((a) => ({ id: a.key, name: a.plural.replace(/^./, (x) => x.toUpperCase()), aside: p?.avg[a.key] != null ? `${p.avg[a.key]} a game` : undefined }))} />
          </Opened>
        )}
      </>
    ) : d.kind === "most" ? (
      <>
        <Row data="make-stat" label="The stat" value={MG.pluralOf(league, d.stat).replace(/^./, (x) => x.toUpperCase())} open={open === "stat"} onClick={() => toggle("stat")} />
        {open === "stat" && (
          <Opened data="make-stat">
            <Pick label="The stat" data="make-stat" value={d.stat} onPick={(k) => (set({ stat: k }), setOpen(null))} items={MG.amountsOf(league).map((a) => ({ id: a.key, name: a.plural.replace(/^./, (x) => x.toUpperCase()) }))} />
          </Opened>
        )}
      </>
    ) : d.kind === "pool" ? (
      <>
        <Row data="make-stat" label="What counts" value={counted?.label ?? d.stat} open={open === "stat"} onClick={() => toggle("stat")} />
        {open === "stat" && (
          <Opened data="make-stat">
            <Pick label="What counts" data="make-stat" value={d.stat} onPick={(k) => (set({ stat: k }), setOpen(null))} items={quick.map((q) => ({ id: q.id, name: q.label, aside: q.verb }))} />
          </Opened>
        )}
        <Row data="make-count" label={`${(counted?.who ?? "player").replace(/^./, (x) => x.toUpperCase())}s each`} control value={<Stepper data="make-count" label={`${counted?.who ?? "player"}s each`} value={d.count} step={1} min={1} max={MG.MAX_EACH} onSet={(n) => set({ count: n })} />} />
        <Row data="make-how" label="How you pick" sub={d.how === "draft" ? "Nobody shares a player" : "Two of you can share a player"} control value={<Seg label="How you pick" data="make-how" value={d.how} onPick={(v) => set({ how: v })} options={[["pick", "In private"], ["draft", "In turns"]]} />} />
      </>
    ) : null;

  return (
    <div data-make-setup={d.kind} className="flex flex-col gap-3.5">
      <div data-setup-sentence className="rounded-[16px] bg-secondary p-4 text-[21px] font-bold leading-[1.55]">
        {sentence}
        {M.moved && <span className="mt-2 block text-[13.5px] font-semibold leading-snug text-chyron-line">{M.moved}</span>}
      </div>
      <Group data="make">
        {p !== null && d.kind === "ou" && (
          <button type="button" data-make-who onClick={onPlayer} className={`flex min-h-[64px] w-full items-center gap-3 px-3.5 py-2 text-left ${FOCUS}`}>
            <span className="size-11 flex-none overflow-hidden rounded-full bg-foreground/[0.08]">
              <Face src={p.headshot} name={p.name} className="size-full object-cover object-[50%_18%]" />
            </span>
            <span className="min-w-0 flex-1">
              <b className="block truncate text-[16px] font-bold">{p.name}</b>
              <span className="block truncate text-[13.5px] text-muted-foreground">{[p.position, sideName(p.team)].filter(Boolean).join(" · ")}</span>
            </span>
            <span className="flex flex-none items-center gap-0.5 text-[14.5px] font-semibold text-muted-foreground">
              Change <ChevronRight className="size-4" aria-hidden />
            </span>
          </button>
        )}
        {d.kind === "winner" && M.ordered.length === 2 && (
          <div data-make-sides className="flex min-h-[60px] items-center gap-2.5 px-3.5 py-2 text-[16px] font-bold">
            {sideMark(M.ordered[0])} {M.ordered[0].short}
            <span className="text-[14px] font-semibold text-muted-foreground">at</span>
            {sideMark(M.ordered[1])} {M.ordered[1].short}
          </div>
        )}
        {statRow}
        {d.kind === "ou" && (
          <Row
            data="make-line"
            label="The line"
            sub={d.stat === "score" ? (M.game?.lineAtStart?.overUnder ?? M.game?.line?.overUnder ? `ESPN's line ${M.game?.lineAtStart?.overUnder ?? M.game?.line?.overUnder}` : null) : avg != null ? `${avgWords} ${Math.round(avg)}` : null}
            control
            value={<Stepper data="make-line" label="The line" value={line} step={grainOf(d.stat, line)} min={0.5} onSet={(v) => set({ line: v })} />}
          />
        )}
        {d.kind === "ou" && p && last.five.length >= 3 && (
          <div className="px-3.5 pb-3 pt-2.5">
            <LastFive counts={last.five} line={line} input={input} label={`His last ${last.five.length} games`} />
          </div>
        )}
        {parts.length > 1 && (
          // The label over its segment (as CtlRow sets a segment): three parts beside a label left "When" no room at 390.
          <div data-setup-row="make-part" className="px-3.5 pb-3 pt-2.5">
            <PartLabel>When</PartLabel>
            <Seg label="When" data="make-part" value={d.partId} onPick={(v) => set({ partId: v, line: d.kind === "ou" ? null : d.line })} options={parts.slice(0, 3)} />
          </div>
        )}
        {parts.length > 3 && (
          <>
            <Row data="make-part-more" label="Or a part of it" value={parts.slice(3).some(([id]) => id === d.partId) ? c.label : "A quarter, a period…"} open={open === "part"} onClick={() => toggle("part")} />
            {open === "part" && (
              <Opened data="make-part">
                <Pick label="A part of the game" data="make-part" value={d.partId} onPick={(v) => (set({ partId: v, line: d.kind === "ou" ? null : d.line }), setOpen(null))} items={M.choices.slice(3).map((x) => ({ id: x.id, name: x.label }))} />
              </Opened>
            )}
          </>
        )}
      </Group>
      <SettleLine data="make" by="box" lead="The box score settles it" rest=" at the final whistle, then everyone's told." />
      {foot &&
        createPortal(
          <StartBar
            line={said.closes}
            label="Start it"
            summary={`Everyone calls it: ${said.sentence} ${said.closes}.`}
            tells={tells}
            asked={null}
            busy={M.busy}
            disabled={M.at.status === "post" ? "This game is over" : !M.sides.length ? "Reading the game…" : null}
            onStart={() => void M.start(d, { onMade: (r) => onMade(r) })}
          />,
          foot
        )}
    </div>
  );
}

/** Whose number a player's line is on: SportPick, as every sports list of players (faces and numbers), the stat's positions first. */
export function MakePlayers({ league, event, d, onPick }: { league: string; event: string; d: Draft; onPick: (id: string) => void }) {
  const M = useMakeModel(league, event, d);
  const a = MG.amountsOf(league).find((x) => x.key === d.stat);
  const cast = useMemo(() => M.players.map((p) => ({ id: p.id, name: p.name, team: M.sides.find((s) => s.id === p.team)?.short ?? null, position: p.position ?? null, out: p.injury && /^(o|out|ir|d)$/i.test(p.injury) ? p.injury : null, photo: p.headshot ?? null })), [M.players, M.sides]);
  return (
    <div data-make-players>
      <PartLabel aside={a ? `${a.plural} a game` : undefined}>Whose number</PartLabel>
      {!M.players.length ? (
        <div aria-busy aria-label="Loading the players" className="flex flex-col gap-1.5">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span key={i} className="h-14 animate-pulse rounded-[6px] bg-secondary" />
          ))}
        </div>
      ) : (
        <SportPick league={league} cast={cast} points={{ [d.stat]: 1 }} likely={a?.positions ?? []} picked={d.of ? [d.of] : []} onToggle={onPick} poolName={`Whose ${a?.plural ?? "number"}`} />
      )}
    </div>
  );
}
