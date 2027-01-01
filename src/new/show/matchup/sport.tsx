"use client";

// Head to head in a sport's league, a week (docs/design-round/h2h-spec.md, "On a sport"): the same head, sentence and rows as a show's, over the pairs by position the
// sport has of its own (game-week.tsx PairedLineups: each player's game, line and projection). Nothing's added up here: a week's totals, its points so far and what's
// projected are what the page was sent.
import type { ShowData } from "../../screens/show-space";
import type { GameView, TableRow } from "@/lib/game/game-view";
import { onPaper, said, who, type Match, type Rec, type Side } from "@/lib/game/h2h/match";
import { airTime } from "../../clock";
import { matchupOf, MatchupTitle, projTotal } from "../game-week";
import { first } from "../moves";
import { Group, InPlace, MatchHead, MatchRow, Scaled, Title } from "./parts";

/** A row's record through a week, off the results the page has: an older week's as it stood then, and never with a playoff's in it. */
function recThrough(g: GameView, id: string, n: number): Rec {
  const from = g.matchups?.playoffs?.from ?? Infinity;
  const rec: Rec = { won: 0, lost: 0, tied: 0 };
  for (const s of g.plays.rows[id] ?? []) if (s.result && !s.waiting && s.episode <= n && s.episode < from) rec[s.result.r === "W" ? "won" : s.result.r === "L" ? "lost" : "tied"]++;
  return rec;
}
// (Nobody's anywhere before a week has counted.)
const sideOf = (g: GameView, r: TableRow, through: number, total: number | null, more: Partial<Side> = {}): Side => ({
  id: r.playerId, face: r.userId ?? r.playerId, name: first(r.name), you: r.you, bot: r.bot, rec: recThrough(g, r.playerId, through), place: Object.values(g.plays.rows).some((l) => l.some((x) => x.result)) ? r.place : null,
  team: [], starters: null, bench: [], total, beside: 0, paper: null, notSet: false, waiting: false, ...more,
});

/** One week between two, whoever's row it was opened from on the left. Null with nobody of that id in it. */
export function sportMatch(g: GameView, pid: string, n: number): Match | null {
  const m = matchupOf(g, pid, n);
  if (!m.a) return null;
  const live = m.a.you && !m.played && g.weekLive?.episode === n ? g.weekLive : null;
  const through = m.played ? n : n - 1;
  const late = (r: TableRow | null) => !!r && !r.you && !!r.toPlay?.includes(n);
  const res = m.played ? (m.sq?.result ?? null) : null;
  const soFar = !!live || late(m.a) || late(m.b);
  const set = (id: string) => (g.games?.episode === n ? g.games.games.flatMap((x) => (x.a === id ? [x.set.a] : x.b === id ? [x.set.b] : []))[0] : null);
  const secret = g.locked?.episode === n && !!g.locked.hidden;
  const paper = (ids: string[] | null) => (m.played ? null : projTotal(g, ids, n));
  const a = sideOf(g, m.a, through, res?.us ?? live?.you ?? (m.played ? (m.sq?.points ?? null) : null), { waiting: m.played && late(m.a), notSet: !m.played && !m.lockA && set(m.a.playerId) === false, paper: paper(m.lockA ?? (m.a.you && g.lineup?.episode === n ? g.lineup.starters : null)) });
  const b = m.b && sideOf(g, m.b, through, (res ? res.them : live?.them) ?? null, { waiting: m.played && late(m.b), notSet: !m.played && !m.lockB && set(m.b.playerId) === false, paper: secret ? null : paper(m.lockB) });
  return {
    n, phase: m.played ? "after" : live ? "locked" : "before", round: null, a, b, middle: !b && m.stand === "median" ? { total: res?.them ?? null } : null,
    winner: res && !soFar ? (res.r === "W" ? "a" : res.r === "L" ? "b" : "tie") : null, level: null, tieTo: null, by: null, soFar, void: false, pairs: [],
  };
}

/** Everybody else's games that week, as rows: their scores once it's played. */
export function sportRest(g: GameView, pid: string, n: number): Match[] {
  const seen = new Set<string>([pid]);
  const games: { a: string; b: string | null }[] = g.plays.episodes.includes(n)
    ? Object.entries(g.plays.rows).flatMap(([a, l]) => l.filter((s) => s.episode === n && s.result).map((s) => ({ a, b: s.result!.against })))
    : g.games?.episode === n ? g.games.games : [];
  const mine = games.find((x) => x.a === pid || x.b === pid);
  for (const id of [mine?.a, mine?.b]) if (id) seen.add(id);
  return games.flatMap((x) => {
    if (seen.has(x.a) || (x.b && seen.has(x.b))) return [];
    seen.add(x.a);
    if (x.b) seen.add(x.b);
    return sportMatch(g, x.a, n) ?? [];
  });
}

/** When the first of theirs or yours still to start does, for the middle of the head before there's a score. */
export function startsAt(g: GameView, n: number): [string, string] | null {
  const at = g.lineup?.episode === n ? Object.values(g.lineup.games ?? {}).flatMap((x) => (!x.locked && !x.bye && x.at ? [Date.parse(x.at)] : [])) : [];
  return at.length ? ["Starts", airTime(Math.min(...at))] : null;
}

/** What a week's sentence doesn't say, in the sport's own words (game-week.tsx MatchupTitle has every state's): hidden scores, who can still change theirs, what you need. */
export function weekLine(g: GameView, m: Match, words: ShowData["words"]): string | null {
  const { subtitle } = MatchupTitle(g, m.a.id, m.n, words);
  const at = subtitle.indexOf(" · ");
  const parts = (at < 0 ? "" : subtitle.slice(at + 3)).split(" · ");
  const own = parts.filter((p) => !/^(you won|you lost|.+ won|.+ lost|a tie|level|you lead|.+ leads?|you're ahead|you're behind|.+'s (ahead|behind))( by [\d.,]+)?( so far)?$/i.test(p)).join(" · ");
  return own ? own.charAt(0).toUpperCase() + own.slice(1) : null;
}

/** What's projected, in the sport's word for it: "Projected: you by 16 · 118.4 to 102.1", and with the week on, only what it was. Null with nothing to go by. */
function projected(m: Match): string | null {
  const ahead = onPaper(m);
  if (!ahead || !m.b) return null;
  const totals = `${m.a.paper!.toFixed(1)} to ${m.b.paper!.toFixed(1)}`;
  return m.phase === "before" ? `${ahead.replace("On paper", "Projected")} · ${totals}` : `Projected: ${totals}`;
}

/** The two of them on the game's own page, over the week's players (game-week.tsx WeekBlock), which opens the week. */
export function SportTop({ g, m, words, seeds = null }: { g: GameView; m: Match; words: ShowData["words"]; /** "Seed 1 against seed 4", in its playoffs. */ seeds?: string | null }) {
  const paper = projected(m);
  return (
    <InPlace at={{ words }}>
      <Scaled page={[m]}>
        <span className="-mx-4 block"><MatchHead m={m} locks={m.phase === "before" ? startsAt(g, m.n) : null} /></span>
        {seeds && <span className="type-sub mt-2.5 block text-muted-foreground">{seeds}</span>}
        {paper && <span data-h2h-paper className="type-row mb-1 mt-3 block text-center">{paper}</span>}
      </Scaled>
    </InPlace>
  );
}

/** The top of a week's matchup: the two of them, how it stands, and what's projected. Each half is the way to that person's season. */
export function SportHead({ g, m, words, onPerson }: { g: GameView; m: Match; words: ShowData["words"]; onPerson?: (id: string) => void }) {
  const line = weekLine(g, m, words);
  const paper = projected(m);
  const at = startsAt(g, m.n);
  const door = (s: Side | null, side: string) => s && onPerson && <button type="button" data-door-person={s.id} aria-label={`${who(s)}: ${s.you ? "your" : "their"} season`} onClick={() => onPerson(s.id)} className={`absolute inset-y-0 w-1/2 ${side}`} />;
  // (Against the middle score, a week still on has nobody's number to be ahead of.)
  const how = m.soFar && !m.b ? "" : said(m);
  return (
    <Scaled page={[m]}>
      <div data-h2h-week={m.phase}>
        <div className="relative -mx-4" data-matchup-head>
          <MatchHead m={m} locks={m.phase === "before" ? at : null} />
          {door(m.a, "left-0")}
          {door(m.b, "right-0")}
        </div>
        {how && <p data-h2h-said className="type-caption mt-4 text-balance text-headline-card italic leading-[0.95]">{how}</p>}
        {line && <p data-h2h-line className={`type-sub text-muted-foreground ${how ? "mt-1.5" : "mt-3"}`}>{line}</p>}
        {paper && <p data-h2h-paper className="type-row mt-3 text-center">{paper}</p>}
      </div>
    </Scaled>
  );
}

/** Everybody else's week, each opening its own matchup. */
export function SportRest({ list, words, onGame, title, sheet = true }: { /** In a sheet, not on the page. */ sheet?: boolean; list: Match[]; words: ShowData["words"]; onGame: (id: string, n: number) => void; title?: string }) {
  if (!list.length) return null;
  return (
    <InPlace at={{ words, sheet, onGame }}>
      <Scaled page={list}>
        <section className="mt-6" data-h2h-rest>
          <Title>{title ?? (list[0].phase === "after" ? "The rest of the league" : `Also this ${words.episode.toLowerCase()}`)}</Title>
          <Group>{list.map((m) => <MatchRow key={m.a.id} m={m} />)}</Group>
        </section>
      </Scaled>
    </InPlace>
  );
}
