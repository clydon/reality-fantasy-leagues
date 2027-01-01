"use client";

// Your night on a game: what a show's has (watch/night.tsx), for your games on this one. The row at the top, a line a game behind it, and the game a line opens: how it stands at your moment, never past where your
// clock is (docs/design-round/watch-along-one-spec.md, "Your night", "Your games"). The couch's calls, the players, the plays and the numbers are lines under them.
import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { surname } from "@/lib/sports/matchup-game";
import { rootOn } from "@/lib/sports/night-root";
import { gapOf, yourNight, type YourNight } from "@/lib/game/night-stand";
import { kindOf } from "@/lib/game/spans";
import { rowsShown } from "@/lib/game/people-named";
import { teamKeyOf } from "@/lib/sports/team-badge";
import type { NightRow } from "@/lib/sports/call-points";
import { sideAhead, tableAtMoment } from "@/lib/sports/moment-table";
import { viewAtMoment } from "@/lib/sports/moment-read";
import { recordSaid } from "@/lib/game/h2h/match";
import { catsLead, matchHere, matchLead, matchNow, recordStarts, recordWords, stakeWords, tallyWords, weekRace, weeksSeason } from "@/lib/sports/game-glance";
import { glanceCats, nowFor, weekFor } from "@/lib/sports/categories-view";
import { dayOf } from "@/lib/sports/hide";
import { useGameQuestions, useGamesAt, useSeasonsGames, type MatchupCouchGame } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { Face } from "../show/parts";
import { Avatar } from "../ui/bars";
import { FitFirst } from "../ui/fit-line";
import { FilterSwitch } from "../ui/live-chat";
import { SkipDots } from "../ui/parts";
import { Line } from "../watch/night";
import { RING } from "../watch/parts";
import { CallTally } from "./call-card";
import { CategoryStrip, RotoStrip, rotoMine } from "./categories";
import type { Side } from "./live-strip";
import { OftenPick } from "./midgame/night-parts";
import { NightTable, Shot } from "./midgame/parts";
import { setOften } from "./midgame/switches";
import type { Midgame } from "./midgame/use-midgame";
import { TeamMark } from "./parts";
import { fmt } from "./play-words";
import { useNow } from "./scores";
import { slateQuestion } from "./slate";
import { SquaresBoard } from "./squares";
import { TeamHere } from "./team-here";
import { bankSaid, betAnswers, gameKicker, momentGames, momentShare, namedAnswers, namedOf, namedWords, sheetAnswers, squaresMoment, squaresWords, useSeenFinals, type Answer, type AtMoment } from "./watch-yours";
import { WeekHere } from "./week-here";

export const ordinalOf = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

/** One of your games this one counts in, as the matchup's read has it (matchup/model.ts). */
export interface OnIt { leagueId: string; seasonId: string; episode: number; pick: string | null; named?: MatchupCouchGame["named"]; counted: Record<string, number> | null; matchup: MatchupCouchGame }
/** And at your moment, as the row and its line read it (watch-yours.tsx). */
export type Here = Parameters<typeof gameKicker>[0];

/** How you stand in all of them. Before anything's counted there's nobody in front, so nothing's said of it. */
export function nightOf(games: Here[]): YourNight | null {
  if (!games.length) return null;
  const scored = games.filter((g) => !g.held && g.rows.some((r) => r.total));
  if (games.length > 1) return scored.length ? yourNight(scored) : { lead: "Your games", n: null, of: "", under: `${games.length} on this one` };
  const [g] = games, at = placeIn(g);
  return { lead: at === "–" ? kindOf(g.name) : at, n: null, of: at === "–" || !/^\d/.test(at) || g.rows.length < 2 ? "" : `of ${g.rows.length}`, under: gameKicker(g) };
}
const placeIn = (g: Here) => (g.held ? "–" : g.lead.chip || "–").replace(/^Tied /, "");

/** Who you've the most on in it. */
export function rootIn(games: Here[], onIt: OnIt[], sides: Side[], league: string): { name: string; face: ReactNode } | null {
  const names = new Set(sides.map((s) => s.name));
  const root = rootOn(games.map((g) => ({ people: [...g.team.filter((h) => !h.bench && h.team && names.has(h.team)), ...(g.named?.mine ?? []).map((m) => ({ ...m, points: null }))], side: onIt.find((x) => x.leagueId === g.leagueId)?.pick ?? null })));
  if (!root) return null;
  if (root.kind === "player") return { name: [surname(root.who.name, root.who.last), root.who.number].filter(Boolean).join(" "), face: <Face src={root.who.photo} name={root.who.name} aria-hidden alt="" className="size-11 flex-none rounded-full bg-secondary text-row" /> };
  const side = sides.find((s) => s.id === root.id);
  return side ? { name: side.short, face: <SideMark side={side} league={league} className="!size-10" /> } : null;
}
const SideMark = ({ side, league, className = "" }: { side: Side; league: string; className?: string }) => <TeamMark abbr={side.abbr} color={side.color} alt={side.alt} size="sm" team={teamKeyOf(league, side.id)} className={className} />;

/** A line: where you are in it, and what you have on this game. */
export function SportLine({ g, it, sides, league, at, onOpen }: { g: Here; it: OnIt; sides: Side[]; league: string; at: AtMoment; onOpen: () => void }) {
  const names = new Set(sides.map((s) => s.name)), mine = g.team.filter((h) => !h.bench && h.team && names.has(h.team));
  const place = placeIn(g), pick = sides.find((s) => s.id === it.pick) ?? null, bank = it.matchup.bank ? bankSaid(it.matchup.bank, at) : null, squares = squaresWords(g, at, league);
  const points = mine.reduce((n, h) => n + (h.points ?? 0), 0), scored = !g.held && mine.some((h) => h.points != null);
  const list = (all: string[]) => (all.length > 1 ? `${all.slice(0, -1).join(", ")} and ${all.at(-1)}` : (all[0] ?? ""));
  const fact = gameKicker(g, it.matchup.kind === "week");
  const need = ((): string[] => {
    if (bank) return [bank.fact];
    if (it.matchup.tally) return [tallyWords(it.matchup.tally, at.over)];
    if (g.named) return [namedWords(namedAnswers(g, at)), list(g.named.mine.map((m) => surname(m.name, m.last))), `Your ${g.named.mine.length} picks`].filter((x): x is string => !!x);
    if (squares) return [squares.kicker];
    if (mine.length) return ((n) => [`${list(mine.map((h) => surname(h.name, h.last)))}${n}`, `${mine.length} of yours on it${n}`, `${mine.length} of yours on it`])(scored ? ` · ${fmt(Math.round(points * 10) / 10)} ${points === 1 ? "point" : "points"}` : "");
    return pick ? [`You said ${pick.short}`] : [fact];
  })();
  const gap = g.rows.some((r) => r.total) && !g.held && g.lead.module !== "head-to-head" && g.lead.module !== "categories" && !bank && !squares ? gapOf(g) : null;
  return (
    <Line
      id={g.leagueId}
      at={squares?.chip ?? bank?.chip ?? place}
      quiet={!/^(1st|Up)\b/.test(place)}
      name={kindOf(g.name)}
      gap={gap}
      need={<FitFirst>{need[0] === fact || gap || !fact ? need : [...(g.lead.module === "head-to-head" || g.lead.module === "categories" ? [`${fact} · ${need[0]}`, fact] : []), ...need]}</FitFirst>}
      faces={mine.length ? mine.slice(0, 3).map((h) => <Face key={h.id} src={h.photo} name={h.name} aria-hidden alt="" className="size-7 flex-none rounded-full bg-secondary text-detail" />) : pick ? <SideMark side={pick} league={league} /> : null}
      onOpen={onOpen}
    />
  );
}

/** One of them, opened: how it stands at your moment, who's yours on it, and its own page. */
export function OneGame({ it, league, event, sides, on, held, at: atMoment, reached }: { it: OnIt; league: string; event: string; sides: Side[]; /** On now, and you with it. */ on: boolean; /** Your own clock. */ held: boolean; at: AtMoment; reached: number | null }) {
  const seenOf = useSeenFinals(), nav = useNav();
  const read = useSeasonsGames([it.seasonId], on ? 30_000 : false).flatMap((r) => r.data?.games ?? []).find((g) => g.leagueId === it.leagueId) ?? null;
  // Behind live, a categories or a team game read at your moment (the row's own read, the same answer).
  const atReads = useGamesAt(held && read ? momentGames([it], [read]) : [], reached, event);
  if (!read) return <div aria-busy className="h-40 animate-pulse rounded-[4px] bg-secondary motion-reduce:animate-none" />;
  // A categories or a team game behind live: its view at your moment (lane 6 parts 43 and 58), nothing in it past where you are.
  const atYou = viewAtMoment(atReads.get(read.leagueId), it.episode);
  const g = atYou ?? read;
  const atYours = !!atYou;
  const pick = sides.find((s) => s.id === it.pick) ?? null;
  // Behind live on your own clock (lane 6 part 33, the NFL live test's bug 3): a game of picks is its table at your moment (this
  // game's points out until your clock reaches the final); a team game not read there holds its points (live's), never its faces.
  const teamGame = !!g.you?.team.length;
  const hold = held && teamGame && !atYours;
  // A one-game game's places if it ended at your moment (momentShare), live or behind.
  const share = it.matchup ? momentShare(it.matchup, g.table, atMoment, seenOf(it.matchup), event) : null;
  // Won by weeks won (lane 6 part 50): while a week is counted, its race (this week's points so far), never the season's points.
  const race = hold ? null : weekRace(g);
  const season = race ? weeksSeason(g) : null;
  const table = race ?? ((held && !teamGame) || share ? tableAtMoment(g.table, it.counted ?? null, atMoment.over, share) : g.table);
  const you = table.find((r) => r.you) ?? null;
  // Four, or six of more: who leads and whoever is either side of you (people-named.ts; twelve level at the top left you out of the first
  // four: lane 6 part 65).
  const near = rowsShown(table, (r) => r.you);
  const ep = it.episode;
  // Pick a few (lane 6 part 23): your picks as the chips read them, at your moment (behind live too: your moment's lines).
  const named = namedOf(it.named ?? null, g);
  const picksNow = named ? namedAnswers({ leagueId: g.leagueId, named }, atMoment) : [];
  // A game of several questions on this one (a Prop sheet; lane 6 part 38): yours across them, as the answers glance says them, the
  // settled counted only once your clock reaches the final ("Your 3 calls in", then "2 of 3 right"), never its side pick alone.
  const tally = it.matchup?.tally ? tallyWords(it.matchup.tally, atMoment.over) : null;
  // Its calls a line each in the door (the Calls door's list), in place of a pick list for its one top player.
  const sheet = it.matchup?.tally ? sheetAnswers(it.matchup, named, atMoment) : null;
  // A Betting pool (lane 6 part 49): your bank and your bets at your moment, each with its stake and what it did.
  const bank = it.matchup?.bank ?? null;
  const bankNow = bank ? bankSaid(bank, atMoment) : null;
  const bets = bank ? betAnswers({ leagueId: g.leagueId, bank, named }, atMoment) : null;
  // Everyone's bank only once a bet has settled at your moment: before, it's everyone at the start.
  const banksMoved = !!bank && table.some((r) => r.total !== bank.start);
  // A categories game (lane 6 part 40, S4): its place and latest week in categories, never a points table it doesn't have.
  const cats = !hold ? glanceCats(g) : undefined;
  const catsSaid = cats && cats.by !== "roto" ? catsLead(cats) : null;
  // Roto (lane 6 part 41): its roto points, never a bare total ("22 roto points").
  const roto = cats?.by === "roto" ? rotoMine(g) : null;
  // Head to head by points (lane 6 part 47): the matchup ("Playing Ann · The championship"), never the season's points.
  // Held (lane 6 part 48): its matchup and season through your mark are yours ("Out of the playoffs"), the week's points aren't.
  const h2h = !g.categories && g.matchups && !g.over ? (hold ? matchLead(matchNow(g, g.table, hold), { on: true }) : matchHere(g, g.table, ep)) : null;
  return (
    <div data-sport-card={g.leagueId}>
      {/* A week's Pick'em says its week, a game a line (lane 6 part 29: its table read "1st of 4", "T1" at 0 with results hidden). */}
      {/* Squares' door is its board (lane 6 part 30): the faces on their squares, the score's square ringed, the pays; never a
          table of everyone at 0. Behind live it holds itself as the page's does (useGameScore). */}
      {bank && bankNow && bets ? (
        <BankHere bank={bankNow} start={bank.start} bets={bets} league={league} you={you} tied={!!you && table.filter((r) => r.place === you.place).length > 1} players={g.players} rows={banksMoved ? near : []} />
      ) : catsSaid && cats ? (
        <CatsHere g={g} cats={cats} league={league} episode={it.episode} />
      ) : roto && you ? (
        // Roto's door (lane 6 part 41): your place and roto points, then your place in each category over the page's strip, never
        // a bare table of totals ("You 22 · Cy 21").
        <div data-sport-card-roto className="pointer-events-none relative">
          <p className="mt-1 text-detail text-muted-foreground">
            <b className="text-foreground">{ordinalOf(you.place)}</b> of {g.players} · {roto.words}
          </p>
          <p className="mt-3 text-body-small text-muted-foreground">Your place in each category, the season so far</p>
          <div className="mt-2">
            <RotoStrip g={g} league={league} />
          </div>
        </div>
      ) : h2h && you ? (
        <MatchHere g={g} episode={ep} held={hold} seasonId={it.seasonId} watching={event} ahead={sideAhead(atMoment)} />
      ) : g.squares ? (
        // Behind live on your own clock, the board at your moment (lane 6 part 32): its pays as you've reached them.
        <SquaresBoard g={g} seasonId={it.seasonId} league={league} inset moment={squaresMoment({ squares: g.squares, held }, atMoment, league)} />
      ) : (
      <WeekHere seasonId={it.seasonId} leagueId={g.leagueId} watching={event} otherwise={<>
      {hold ? (
        // A categories game has no points (lane 6 part 42): this week's categories, or roto's points, wait for your final.
        <p data-sport-card-held className="mt-1 text-detail leading-snug text-muted-foreground">
          {g.categories?.by === "roto" ? "Roto points show" : g.categories ? "This week's categories show" : "Points show"} when your clock reaches the final.
        </p>
      ) : (
        // No place before anything counts (part 22): everyone at 0 is never "1st of 3".
        you && table.some((r) => r.total) && (
          <p className="mt-1 text-detail text-muted-foreground">
            {/* A shared place says so, as the chip does (lane 6 part 44: "Tied 1st" over a card saying "1st of 3"). */}
            <b className="text-foreground">{table.filter((r) => r.place === you.place).length > 1 ? "Tied " : ""}{ordinalOf(you.place)}</b> {race ? "this week" : `of ${g.players}`}
            {tally ? ` · ${tally}` : pick ? ` · your call: ${pick.short}` : ""}
          </p>
        )
      )}
      <ol className={`mt-2.5 ${hold ? "hidden" : ""}`}>
        {near.map((r, i) => (
          <li key={r.playerId} data-after-skip={(i > 0 && table[table.indexOf(r) - 1] !== near[i - 1]) || undefined} className={`flex items-center relative data-[after-skip]:mt-3 gap-2.5 py-1.5 text-row ${r.you ? "font-bold" : ""}`}>
            {i > 0 && table[table.indexOf(r) - 1] !== near[i - 1] && <SkipDots className="-top-[11px] left-[45px]" />}
            <span className="type-num w-6 text-muted-foreground">{r.rank}</span>
            <Avatar id={r.userId ?? r.playerId} name={r.name} size={24} />
            <span className="min-w-0 flex-1 truncate">{r.you ? "You" : r.name}</span>
            <span className="type-num tabular-nums">{fmt(r.total)}</span>
          </li>
        ))}
      </ol>
      {season && <p data-sport-card-season className="mt-1 text-detail text-muted-foreground">Season · {season.fact}</p>}
      </>} />
      )}
      <TeamHere g={g} episode={it.episode} sides={sides} league={league} held={hold} lines={atMoment.lines} />
      {bank ? null : sheet ? (
        <div data-sport-card-calls className="pointer-events-none relative mt-3 border-t border-border pt-2.5">
          <p className="type-label text-muted-foreground">Your calls</p>
          <CallsList answers={sheet} league={league} />
        </div>
      ) : (
        named && <PicksHere ask={named.ask} worth={named.points} answers={picksNow} />
      )}
      <button type="button" data-sport-card-open onClick={() => nav.push(paths.gameOn(it.seasonId, g.leagueId, event))} className={`nd-press mt-4 h-[52px] w-full rounded-[3px] bg-secondary text-body font-bold ${RING}`}>
        Open the game
      </button>
    </div>
  );
}

/** A Betting pool's card in the door (lane 6 part 49, the bank module's E size): your bank at your moment ("Bank 500 · 250 riding on 3
 *  bets", then "Bank 560 · up 60" with your place once a bet has settled), your bets a line each (the Calls list's: what each is, how
 *  it stands, its stake, then what it did), and everyone's bank only once one has moved. */
function BankHere({ bank, start, bets, league, you, tied, players, rows }: { bank: ReturnType<typeof bankSaid>; start: number; bets: Answer[]; league: string; you: { place: number } | null; tied: boolean; players: number; rows: { playerId: string; userId: string | null; name: string; total: number; rank: string; you?: boolean }[] }) {
  return (
    <div data-sport-card-bank className="pointer-events-none relative">
      <p className="mt-1 text-detail text-muted-foreground">
        {rows.length && you ? (
          <>
            <b className="text-foreground">{tied ? "Tied " : ""}{ordinalOf(you.place)}</b> of {players} · {bank.fact}
          </>
        ) : (
          <>
            <b className="text-foreground">Bank {fmt(bank.balance)}</b>
            {bank.fact.startsWith("Bank") ? bank.fact.slice(`Bank ${fmt(bank.balance)}`.length) : ` · ${bank.fact}`}
          </>
        )}
      </p>
      {bets.length > 0 && (
        <>
          <p className="mt-3 type-label text-muted-foreground">Your bets</p>
          <CallsList answers={bets} league={league} />
        </>
      )}
      {rows.length > 0 && (
        <>
          <p className="mt-3 type-label text-muted-foreground">Everyone&rsquo;s bank · started at {fmt(start)}</p>
          <ol className="mt-1">
            {rows.map((r) => (
              <li key={r.playerId} className={`flex items-center gap-2.5 py-1.5 text-row ${r.you ? "font-bold" : ""}`}>
                <span className="type-num w-6 text-muted-foreground">{r.rank}</span>
                <Avatar id={r.userId ?? r.playerId} name={r.name} size={24} />
                <span className="min-w-0 flex-1 truncate">{r.you ? "You" : r.name}</span>
                <span className="type-num tabular-nums">{fmt(r.total)}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

/** A categories game's card in the door (lane 6 part 40, S4): your place and record in categories, then your latest week, whom and how
 *  many you took, over its strip (categories.tsx, the page's: a cell a category, yours lit). While this week's games are on, this week
 *  so far in its place (lane 6 part 42: the lines so far, the engine's own pairs), never guessed. */
function CatsHere({ g, cats, league, episode }: { g: NonNullable<ReturnType<typeof useSeasonsGames>[number]["data"]>["games"][number]; cats: NonNullable<ReturnType<typeof glanceCats>>; league: string; episode: number | null }) {
  const me = g.table.find((r) => r.you);
  const mine = cats.records?.find((r) => r.you);
  // While this week's games are on (lane 6 part 42), this week as it stands, its lines so far; else your latest week played.
  const now = cats.now && me && g.categories ? nowFor(g.categories, me.playerId) : null;
  const w = now ?? (cats.week && me && g.categories ? weekFor(g.categories, me.playerId, cats.week.episode) : null);
  const said = catsLead(cats);
  return (
    <div data-sport-card-cats className="pointer-events-none relative">
      {me && mine && (
        <p className="mt-1 text-detail text-muted-foreground">
          <b className="text-foreground">{ordinalOf(me.place)}</b> of {g.players} · {recordWords(cats, mine)}
        </p>
      )}
      {w && said ? (
        <>
          <p className="mt-3 text-body-small">
            <span className="text-muted-foreground">{now ? "This week so far" : episode != null && cats.week!.episode === episode - 1 ? "Last week" : "Your latest week"}: </span>
            <b className="font-semibold">{said.fact}</b>
          </p>
          <div className="mt-2">
            <CategoryStrip league={league} cells={w.cats} />
          </div>
          {/* The season's last week (lane 6 part 45): what it asks of you, under the week as it stands. */}
          {now && cats.stake && (
            <p data-cats-stake className="mt-2.5 text-body-small">
              <span className="text-muted-foreground">Final week: </span>
              <b className="font-semibold">{stakeWords(cats.stake, cats.n)}</b>
            </p>
          )}
        </>
      ) : (
        <p className="mt-2 text-detail text-muted-foreground">No week played yet.</p>
      )}
    </div>
  );
}

/** Whether any head-to-head week is decided (a seat has a win, loss or tie): before, no place is said. */
const decided = (table: { record?: { wins: number; losses: number; ties: number } | null }[]) => table.some((r) => !!r.record && r.record.wins + r.record.losses + r.record.ties > 0);

/** A head to head season's card in the door (lane 6 part 47, S3): your place and record, then this week's matchup under its round
 *  ("The championship"), each side's points as it's played; out of the playoffs, who plays for it; the table by record, never the
 *  season's points (a Season league's door listed "Ann 531.1 · You 449.1" while Bo led the title game). A lineup's week decided (lane 6
 *  part 58; `episode`: the watched game's), its result and both totals, never next week's pair. */
function MatchHere({ g, episode = null, held = false, seasonId = null, watching = null, ahead = null }: { episode?: number | null; g: NonNullable<ReturnType<typeof useSeasonsGames>[number]["data"]>["games"][number]; held?: boolean; seasonId?: string | null; watching?: string | null; ahead?: string | null }) {
  const m = matchNow(g, g.table, held);
  const me = g.table.find((r) => r.you);
  const mv = g.matchups;
  // A head-to-head pick'em's week (WeekHere's own read, shared): its last game's day is when the first week ends (part 54).
  const pickem = g.table.some((r) => r.team?.length) ? null : seasonId;
  const week = mv?.next?.episode ?? null;
  const slate = slateQuestion(useGameQuestions(pickem, g.leagueId, week, !!pickem).data?.questions);
  const now = useNow();
  if (!me || !mv) return null;
  const lastStart = (slate?.games ?? []).map((x) => x.startsAt).filter((x): x is string => !!x).sort().at(-1) ?? null;
  // Its last game begun before today: the week is over and its results wait (held at your mark), so no day to say.
  const ended = !!lastStart && dayOf(lastStart, now) !== "Today" && Date.parse(lastStart) < now;
  const l = m.match?.last;
  const done = !held && !mv.right && l && l.episode === episode && l.points != null && l.theirs != null ? { you: l.points, them: l.theirs, round: l.round } : null;
  const themId = done ? mv.last!.opponent : (mv.next?.opponent ?? null);
  const them = themId ? (g.table.find((r) => r.playerId === themId) ?? null) : null;
  const roundNow = done ? done.round : m.match?.round;
  const round = roundNow === "Final" ? "The championship" : (roundNow ?? (done ? `Week ${episode}` : mv.next ? `Week ${mv.next.episode}` : null));
  const live = done ?? m.live;
  const po = mv.playoffs;
  const titled = po?.seeds && m.match?.out ? po.seeds.map((id) => g.table.find((r) => r.playerId === id)?.name.split(" ")[0]).filter(Boolean) : [];
  const recordOf = (r: (typeof g.table)[number]) => (r.record ? recordSaid({ won: r.record.wins, lost: r.record.losses, tied: r.record.ties }) : "");
  return (
    <div data-sport-card-match className="pointer-events-none relative">
      {/* No place before any week is decided (lane 6 part 51: "1st of 4 · 0 wins, 0 losses"); then when the record starts, the first
          week's last game's day (part 54: "No week decided yet" over "Week 12 · Down 2 to Sam" read as a contradiction). */}
      <p data-sport-card-record className="mt-1 text-detail text-muted-foreground">
        {decided(g.table) ? (
          <>
            <b className="text-foreground">{ordinalOf(me.place)}</b> of {g.players} · {recordOf(me)}
          </>
        ) : (
          recordStarts(round ?? "the first week", lastStart ? dayOf(lastStart, now) : null, ended)
        )}
      </p>
      {m.match?.out && !done ? (
        <p className="mt-3 text-body-small">
          <span className="text-muted-foreground">Out of the playoffs</span>
          {po?.rounds === 1 && titled.length === 2 ? <b className="font-semibold"> · {titled.join(" and ")} play for the title</b> : null}
        </p>
      ) : them && round ? (
        <>
          <p className="mt-3 type-label text-muted-foreground">
            {round}
            {done ? ` · ${done.you > done.them ? `You beat ${them.name.split(" ")[0]}` : done.you < done.them ? `${them.name.split(" ")[0]} beat you` : `You and ${them.name.split(" ")[0]} tied`}` : ""}
          </p>
          {/* A head-to-head pick'em (lane 6 part 51): the week's games against this week's opponent, their pick on each (WeekHere), never
              each side's record where the week's score goes ("You 0-0 · Sam 0-0"). A game with a team (a lineup's) draws the two sides. */}
          <WeekHere seasonId={pickem} leagueId={g.leagueId} watching={watching} ahead={ahead} against={{ id: them.playerId, name: them.name, userId: them.userId ?? null }} you={{ id: me.playerId, name: me.name, userId: me.userId ?? null }} episode={week} otherwise={<>
          <ol className="mt-1">
            {[
              { r: me, pts: live?.you ?? null },
              { r: them, pts: live?.them ?? null },
            ].map(({ r, pts }) => (
              <li key={r.playerId} className={`flex items-center gap-2.5 py-1.5 text-row ${r.you ? "font-bold" : ""}`}>
                <Avatar id={r.userId ?? r.playerId} name={r.name} size={24} />
                <span className="min-w-0 flex-1 truncate">{r.you ? "You" : r.name}</span>
                {pts == null ? <span className="text-detail font-normal text-muted-foreground">{recordOf(r)}</span> : <span className="type-num tabular-nums">{fmt(pts)}</span>}
              </li>
            ))}
          </ol>
          {/* Held, the two sides by record, and when the week's points come (lane 6 part 48). */}
          {held && <p data-sport-card-held className="mt-1 text-detail leading-snug text-muted-foreground">Points show when your clock reaches the final.</p>}
          </>} />
        </>
      ) : null}
      <p className="mt-3 type-label text-muted-foreground">The season</p>
      <ol className="mt-1">
        {g.table.map((r) => (
          <li key={r.playerId} className={`flex items-center gap-2.5 py-1 text-detail ${r.you ? "font-bold" : ""}`}>
            <span className="type-num w-6 text-muted-foreground">{decided(g.table) ? r.place : ""}</span>
            <span className="min-w-0 flex-1 truncate">{r.you ? "You" : r.name}</span>
            <span className="tabular-nums">{recordOf(r)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Your picks on this game in Pick a few (lane 6 part 23): each one's face, surname and number, their stat so far at your moment and
 *  its rank ("88 yds · 1st"), ticked once right and faded once not: the row's chips, a line each, under the question and its worth. */
function PicksHere({ ask, worth, answers }: { ask: string; worth: number; answers: Answer[] }) {
  return (
    <div data-sport-card-picks className="pointer-events-none relative mt-3 border-t border-border pt-2.5">
      <p className="type-label text-muted-foreground">Your picks</p>
      <p className="mt-0.5 text-detail leading-snug text-muted-foreground">
        {ask.replace(/^Pick \w+: /, "").replace(/^./, (c) => c.toUpperCase())} {worth} {worth === 1 ? "point" : "points"} each.
      </p>
      <ul className="mt-1">
        {answers.map((a) => (
          <li key={a.key} data-pick-here={a.key} data-pick-state={a.state ?? undefined} className={`flex items-center gap-2.5 py-1.5 ${a.state === "wrong" ? "opacity-55" : ""}`}>
            {a.mark && "photo" in a.mark && <Shot src={a.mark.photo} who={a.mark.who} name={a.mark.name} aria-hidden alt="" className="size-8 flex-none rounded-full bg-secondary text-detail" />}
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="flex min-w-0 items-center gap-1 text-row font-semibold">
                <span className="truncate">{a.person?.name ?? a.label}</span>
                {a.person?.number && <span className="type-num text-detail font-normal text-muted-foreground">#{a.person.number}</span>}
              </span>
              {a.second && <span className="truncate text-detail tabular-nums text-muted-foreground">{a.second}</span>}
            </span>
            {a.state === "right" ? <b className="type-num flex-none text-good">+{worth}</b> : a.state === "wrong" ? <b className="type-num flex-none text-muted-foreground">–</b> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The calls that come up during the game, and their points: the Calls card's own switches (docs/PLAN-watch-along-talk.md: they were behind
 *  the chat's sliders). */
export function CallSwitches({ mid, league }: { mid: Midgame; league: string }) {
  return (
    <>
      <OftenPick at={mid.often} league={league} own={!!mid.asking} onPick={setOften} />
      {mid.priced && mid.asks && <FilterSwitch data="points" label="Points on calls" line={mid.counts ? "200 each game, and chips that add up" : "Off for you · you still answer, for the count"} on={mid.counts} onToggle={mid.togglePoints} />}
    </>
  );
}

/** Your calls on this game (the Calls row's door: lane 6 part 29, live-line's expander): each one, what it answers and how it stands at
 *  your moment, a total's progress toward its line drawn as a bar (yours white, green once it's come true; an Under's the room it has
 *  left, emptying as the total climbs: lane 6 part 30); ticked once right, faded
 *  once not. Folded, how many came true, else how many there are. The chips' answers, so the two never disagree. */
export function CallsHere({ answers, league, rows = [], byPoints = false, switches = null, bare = false, open: waits = null }: { /** Whether calls come up here, and for points. */ switches?: React.ReactNode; answers: Answer[]; league: string; /** The night's table. */ rows?: NightRow[]; byPoints?: boolean; /** In a sheet, which has its name. */ bare?: boolean; /** One let go by that can still be answered. */ open?: { ask: string; onAnswer: () => void } | null }) {
  const decided = answers.filter((a) => a.state);
  const right = decided.filter((a) => a.state === "right").length;
  // A half tied counts neither way and has nothing left to settle.
  const open = answers.filter((a) => !a.state && !a.off).length;
  const fact = decided.length ? `${right} of ${decided.length} right${open ? ` · ${open} to settle` : ""}` : answers.length ? `${answers.length} on this game` : "None yet";
  return (
    <div data-sport-calls-card className={bare ? "" : "rounded-[4px] bg-card p-4"}>
      {!bare && <b className="type-head block">Your calls</b>}
      <p className={`${bare ? "" : "mt-1 "}text-detail text-muted-foreground`}>{fact}</p>
      {waits && (
        <button type="button" data-call-open onClick={waits.onAnswer} className={`nd-press mt-2.5 flex min-h-[52px] w-full items-center justify-between gap-3 rounded-[4px] bg-secondary px-3.5 py-2 text-left ${RING}`}>
          <b className="min-w-0 text-row font-bold leading-snug">{waits.ask}</b>
          <span className="flex-none text-row font-bold underline underline-offset-[3px]">Answer</span>
        </button>
      )}
      {byPoints ? (
        <div className="mt-2 border-b border-border pb-2">
          <NightTable rows={rows} />
        </div>
      ) : (
        rows.length > 1 && (
          <div className="-mx-3 mt-1.5 [&>p]:mb-0">
            <CallTally rows={rows.map((r) => ({ ...r, points: r.right }))} />
          </div>
        )
      )}
      <CallsList answers={answers} league={league} />
      {switches && <div className="-mb-3 mt-2 border-t border-border">{switches}</div>}
    </div>
  );
}

/** Your calls on this game, a line each (CallsHere's and a sheet's card: lane 6 part 38): its mark, what it answers and how it stands at
 *  your moment, a total's bar toward its line; ticked once right, faded once not. */
function CallsList({ answers, league }: { answers: Answer[]; league: string }) {
  return (
    <ul className="mt-1.5">
      {answers.map((a) => (
        <li key={a.key} data-call-here={a.key} data-call-state={a.state ?? undefined} className={`flex items-center gap-2.5 py-1.5 ${a.state === "wrong" ? "opacity-55" : ""}`}>
          {a.mark && "team" in a.mark ? (
            <TeamMark abbr={a.mark.team.abbr} color={a.mark.team.color} alt={a.mark.team.alt} size="xs" team={`team:${league}:${a.mark.team.id}`} className="!size-8" />
          ) : a.mark ? (
            <Shot src={a.mark.photo} who={a.mark.who} name={a.mark.name} aria-hidden alt="" className="size-8 flex-none rounded-full bg-secondary text-detail" />
          ) : (
            <span aria-hidden className="grid size-8 flex-none place-items-center rounded-[4px] bg-secondary text-detail font-bold">
              {a.glyph ?? "O/U"}
            </span>
          )}
          <span className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="flex min-w-0 items-center gap-1 text-row font-semibold">
              <span className="truncate">{a.person?.name ?? a.label}</span>
              {a.person?.number && <span className="type-num text-detail font-normal text-muted-foreground">#{a.person.number}</span>}
            </span>
            <span className="truncate text-detail tabular-nums text-muted-foreground">{[a.about, a.second, a.late].filter(Boolean).join(" · ")}</span>
            {a.toward && (
              <span aria-hidden data-call-toward className="relative mt-1.5 block h-1 overflow-hidden rounded-full bg-secondary">
                <span className={`absolute inset-y-0 left-0 rounded-full ${a.state === "right" ? "bg-good" : "bg-foreground"}`} style={{ width: `${a.toward.under ? Math.max(0, ((a.toward.line - a.toward.now) / a.toward.line) * 100) : Math.min(100, (a.toward.now / a.toward.line) * 100)}%` }} />
              </span>
            )}
          </span>
          {a.points ? (
            <b className={`type-num flex-none text-num-row ${a.points.won ? "text-good" : "text-muted-foreground"}`}>{a.points.text}</b>
          ) : a.stake ? (
            // A bet (lane 6 part 49): its stake while open, then what it did to the bank.
            <b className={`type-num flex-none tabular-nums ${a.state === "right" ? "text-good" : "text-muted-foreground"}`}>
              {a.state === "right" ? `+${fmt(a.stake.net)}` : a.state === "wrong" ? `−${fmt(a.stake.on)}` : <span className="font-normal">{fmt(a.stake.on)} on</span>}
            </b>
          ) : a.state === "right" ? <Check className="size-4 flex-none text-good" strokeWidth={3} aria-hidden /> : a.state === "wrong" ? <b className="type-num flex-none text-muted-foreground">–</b> : null}
        </li>
      ))}
    </ul>
  );
}

