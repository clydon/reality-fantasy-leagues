"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ChartColumn, ChevronRight } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useSetWatching, type GameQuestions, type GameView } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { Faces } from "../ui/bars";
import { Row } from "../ui/parts";
import { InPlaceQuestions, Label, SeasonGrid, Strip } from "../show/game-page-parts";
import { EndLead, YourTeam } from "../show/game-week";
import { GameTitleCard } from "../show/game-title";
import { faceIn } from "../show/moves";
import type { DrillState } from "../show/game-sheets";
import type { WeekCard } from "../show/this-week";
import type { ShowData } from "../screens/show-space";
import { RuleText } from "../show/rule-text";
import type { PageModel } from "@/lib/game/game-page/model";
import { num } from "@/lib/game/glance";
import { startWord } from "@/lib/sports/make-game";
import { countsOf } from "@/lib/sports/fantasy";
import { totalWords } from "@/lib/sports/game-line";
import { CountsLine } from "./counts";
import { useOpenSportLive } from "./live-open";
import { HelpMeChoose } from "./matchup-panel";
import { MatchupHead, MatchupHero } from "./matchup/hero";
import { useMatchupModel, type MatchupModel } from "./matchup/model";
import { QuietRow, ShowAsk, usePlaysAnd, WatchPlate } from "./matchup/ways";
import { EveryonesBets, OneAsks, paysLine, PersonPicks, pickOf, useTapAnswers, winningNow } from "./one-matchup-asks";
import { useHideSports } from "./scores";
import { NamedStatsOf, type PickStats } from "./sport-game-page";
import { SquaresBoard } from "./squares";

// The page of a game made on one matchup (docs/design-round/one-matchup-spec.md; BACKLOG 703): one page for every kind, before, while it's
// on and after. Its name and who's in it; the matchup's own head (matchup/hero.tsx: the two teams' halves with the score bug on their
// seam), where the teams are the buttons for a game that asks who wins; then the game itself, straight under it: its questions, everyone's
// picks, the draft's teams, the board. It replaced a season's page (a ribbon, "Your season", a table of noughts, the teams three times, the
// move a screen and a half down). What a score decides is held as the matchup's screen holds it (`held`): one model reads both.

type Q = GameQuestions["questions"][number];

/** Whether this page draws a game's questions: none of them asked of each game of a week, nor a bracket. */
export const oneMatchupAsks = (qs: Q[] | undefined) => !(qs ?? []).some((q) => q.each !== null || q.answer === "bracket");

export interface OneMatchupIn {
  show: ShowData;
  seasonId: string;
  g: GameView;
  /** The page model: its rules and its table. */
  m: PageModel;
  strip: PageModel["strip"];
  week: WeekCard | null;
  league: string;
  event: string;
  title: string;
  /** Its questions are still being read: nothing is drawn that they'd change. */
  pending: boolean;
  d: GameQuestions | undefined;
  drill: DrillState;
  /** At your own pace, a result waiting on your Show (the game page's own). */
  reveal: ReactNode;
  /** On the couch, not in it: the join, in place. */
  join: ReactNode;
  /** Once it's over: the same game again. */
  again: ReactNode;
  onAway: (away: boolean) => void;
}

export function OneMatchup(p: OneMatchupIn) {
  const mm = useMatchupModel(p.league, p.event);
  // The couch's quiet "Who wins" is the matchup's screen itself (matchup-spec.md, reviewed 2026-12-19): its address goes there.
  const router = useRouter();
  const call = mm.games.some((x) => x.leagueId === p.g.leagueId && x.kind === "call");
  useEffect(() => {
    if (call) router.replace(paths.matchup(p.league, p.event));
  }, [call, p.event, p.league, router]);
  if (call) return <Wait title={p.title} failed={false} />;
  return mm.game && mm.ready && !p.pending ? <Page {...p} mm={mm} /> : <Wait title={p.title} failed={mm.failed || mm.missing} />;
}

/** Its name, and a wordless hold where the head goes (a first view never guesses). */
function Wait({ title, failed }: { title: string; failed: boolean }) {
  return (
    <div aria-busy={!failed} data-one-matchup="wait">
      <GameTitleCard kicker="" name={title} sentence={null} steps={[34, 30, 26]} />
      {failed ? <p className="px-4 pt-4 text-row text-muted-foreground">This game isn&rsquo;t loading right now. It tries again by itself.</p> : <div className="h-[242px] animate-pulse bg-secondary motion-reduce:animate-none" />}
    </div>
  );
}

function Page({ show, seasonId, g, m, strip, week, league, event, title, d, drill, reveal, join, again, onAway, mm }: OneMatchupIn & { mm: MatchupModel }) {
  const nav = useNav();
  const qc = useQueryClient();
  const openLive = useOpenSportLive();
  const setWatching = useSetWatching(mm.couchId, league);
  const playsAnd = usePlaysAnd();
  const hide = useHideSports(league);
  const [stats, setStats] = useState<PickStats | null>(null);
  const game = mm.game!;
  const { moment, held } = mm;
  const begun = moment !== "pre";
  const own = mm.games.find((x) => x.leagueId === g.leagueId) ?? null;
  const qs = d?.questions ?? [];
  // Who wins is the head's to ask: the two teams are its buttons (its answers are the matchup's, written and read there).
  const headQ = own?.you.playing && own.question ? (qs.find((q) => q.id === own.question && q.answer === "side") ?? null) : null;
  const rest = qs.filter((q) => q !== headQ && q.wager === null && q.answer !== "ticket");
  const { mineOf, answer } = useTapAnswers(seasonId, g.leagueId, d, league);
  const bank = d?.bank ?? null;
  const squares = !!g.squares;
  const drafted = !qs.length && !squares && g.table.some((r) => r.team.length);
  const draft = !qs.length && !squares;
  const start = startWord(league);
  // What a draft counts ("Fantasy points, Half PPR"), over everyone's teams: before anybody has one, under what there is to do.
  const counts = countsOf(league, draft ? g.scoring : (qs.find((q) => q.settle?.by === "stat" && q.settle.take === "sum")?.settle as { points?: Record<string, number> } | undefined)?.points);

  const people = [...g.table].sort((a, b) => Number(b.you) - Number(a.you));
  const marks = people.map((r) => ({ userId: r.userId ?? r.playerId, name: r.name, you: r.you }));
  // Who's in and hasn't picked, named where the game shows its picks as they're made (else how many are in, nobody's side).
  const one = qs.length === 1 && qs[0].shown ? qs[0] : null;
  const waiting = one && !held && moment !== "final" ? people.filter((r) => !r.you && !one.people.some((x) => x.playerId === r.playerId && x.answer != null && x.answer !== "")).map((r) => ({ userId: r.userId ?? r.playerId, name: r.name.split(" ")[0] })) : null;
  const sealed = qs.filter((q) => q.status === "open" && !q.shown);
  const inSoFar = sealed.length ? Math.max(...sealed.map((q) => q.answered)) : 0;

  const drafts = draft ? /\bDraft (\d+)\b/.exec(m.title.line)?.[1] : null;
  const pays = begun || !g.you ? null : drafts ? `Take turns: ${drafts} players each · the most points wins` : bank ? null : headQ ? null : rest.length ? `${paysLine(rest)} · change ${rest.length > 1 || (rest[0].pick ?? 1) > 1 ? "them" : "it"} until ${start}` : null;
  // Named players a stat settles: everyone's, their numbers so far, while the score is open to you.
  const named = qs.some((q) => q.answer === "person" && q.settle?.by === "stat");
  const several = rest.find((q) => q.answer === "person" && (q.pick ?? 1) > 1) ?? null;
  // Pick a few: what each one's three do adds up, so nobody's right or wrong; each one's number, and the total, big.
  const sum = several?.settle?.by === "stat" && several.settle.take === "sum" ? several.settle : null;
  const settledNow = !held && several?.verdict?.state === "known" ? several.verdict : null;
  // Closed, its list says it all: no question over it as well.
  const addsUp = !!sum && several?.status === "closed" && several.verdict?.state !== "off";
  const right = !sum && settledNow ? settledNow.right.map(String) : null;
  const worthOf = (id: string): number | null => (!sum || held || !begun ? null : settledNow ? (settledNow.worth?.[id] ?? 0) : stats ? (stats[id]?.worth ?? 0) : null);
  const totalOf = (ids: string[]): number | null => (!ids.length || worthOf(ids[0]) === null ? null : Math.round(ids.reduce((n, id) => n + (worthOf(id) ?? 0), 0) * 100) / 100);
  const counting = !held && begun && (g.through >= (g.from ?? 1) || g.early != null);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["new-design", "matchup-couch", mm.couchId, league, event] });
    void qc.invalidateQueries({ queryKey: ["new-design", "answers", seasonId, g.leagueId] });
  };
  const watch = () => {
    if (mm.couchId && moment === "live") void setWatching(event, true).catch(() => {});
    openLive(league, event);
  };
  const person = (playerId: string) => () => drill.open({ kind: "person", playerId, episode: null });
  const projected = (q: Q) => (q.answer === "overUnder" && q.settle?.by === "final" && (q.settle as { take?: string }).take === "total" && mm.projection?.total != null ? `Projected ${totalWords(mm.projection.total, q.line)}, from the betting line` : null);
  // Several questions while it's on: how many each has right as it stands (one-matchup-asks.tsx winningNow).
  const tally = moment === "live" && !held && !bank && qs.length > 1 ? people.map((r) => ({ who: r.you ? "you" : r.name.split(" ")[0], n: qs.filter((q) => { const a = q.people.find((x) => x.playerId === r.playerId)?.answer; return a != null && winningNow(q, a, game, stats) === true; }).length })) : [];
  const ifNow = tally.length ? `${tally.map((t, i) => (i ? `${t.who} ${t.n}` : `${t.who} ${t.n} of ${qs.length}`)).join(", ")}` : null;
  const won = !held && !reveal && moment === "final" ? (week?.ended ?? null) : null;
  // What they did added up: who won, and by how much, out of the two totals as they're written (80.8 to 80.2 is by 0.6).
  const written = (n: number) => (Number.isInteger(n * 4) ? n : Math.round(n * 10) / 10);
  const next = won && sum && won.winners.length === 1 ? g.table.filter((r) => r.playerId !== won.winners[0].playerId).map((r) => r.total) : [];
  const margin = next.length ? Math.round((written(g.table.find((r) => r.playerId === won!.winners[0].playerId)?.total ?? 0) - written(Math.max(...next))) * 100) / 100 : 0;
  const ended = won && margin > 0 ? { ...won, value: `${won.value ?? ""}, by ${num(margin)}`.replace(/^, /, "") } : won;
  const picksOf = (playerId: string): string[] => {
    const a = several?.people.find((x) => x.playerId === playerId)?.answer;
    return Array.isArray(a) ? (a as unknown[]).filter((x): x is string => typeof x === "string") : [];
  };
  // Everyone's answers or teams, in the table's order once it counts, yours first until then.
  const order = counting || ended ? g.table : people;
  const recordsHeld = hide && !begun;
  const head = headQ ? (
    <MatchupHero g={game} league={league} event={event} moment={moment} held={held} recordsHeld={recordsHeld} games={mm.games} meId={mm.meId} couchId={mm.couchId} week={mm.week} onChanged={refresh} only={g.leagueId} waiting={waiting} pays={rest.length ? `${paysLine([headQ, ...rest])} · change them until ${start}` : null} />
  ) : (
    <MatchupHead g={game} league={league} moment={moment} held={held} recordsHeld={recordsHeld} onOpen={() => nav.push(paths.matchup(league, event))} />
  );
  return (
    <div data-one-matchup={event} data-one-moment={moment} data-one-held={held ? "1" : undefined}>
      <GameTitleCard
        kicker=""
        name={title}
        sentence={null}
        steps={[34, 30, 26]}
        onAway={onAway}
        aside={
          <span className="flex flex-none items-center gap-2 pb-0.5" data-one-in={g.players}>
            <Faces marks={marks} size={24} max={4} />
            <span className="text-body-small text-muted-foreground">{g.players} in</span>
          </span>
        }
      />
      {head}
      {pays && (
        <p data-one-pays className="mt-4 px-4 text-center text-body-small text-muted-foreground">
          {pays}
        </p>
      )}
      {counts && !drafted && !(several && several.status === "closed") && (
        <p className="mt-1.5 px-4 text-center">
          <CountsLine counts={counts} />
        </p>
      )}
      {join}
      {(moment === "live" || (moment === "final" && held)) && <WatchPlate watching={held ? [] : mm.watching} onWatch={watch} held={held} behind={mm.behind} />}
      {held && <ShowAsk league={league} event={event} />}
      {/* Held, Show the score is the one way (and at the final it lifts the result too): a second button there said the game was over. */}
      {reveal && !held && <div className="px-4">{reveal}</div>}
      {draft && !begun && strip.tag && <Strip strip={strip} g={g} show={show} className="mx-4 mt-4" />}
      {/* Who won it, and you beside them; a lone who-wins says so on the head (the faces ticked, "You called it"). */}
      {ended && !(headQ && qs.length === 1) && !squares && (
        <div className="px-4 pt-2">
          <EndLead e={ended} label="Open your picks" onOpen={() => g.you && person(g.you.playerId)()} />
        </div>
      )}
      {counting && draft && moment === "live" && week?.state && (
        <p data-one-standing className="mt-4 px-4 text-row font-semibold">
          {week.state}
        </p>
      )}

      {squares && <SquaresBoard g={g} seasonId={seasonId} league={league} />}

      {named && begun && !held && <NamedStatsOf league={league} event={event} couchId={mm.couchId} g={g} onStats={setStats} />}
      {d && !bank && <OneAsks d={d} skip={headQ?.id ?? (addsUp ? several!.id : null)} g={game} view={g} league={league} moment={moment} held={held || !!reveal} me={mm.meId} mineOf={mineOf} onAnswer={answer} stats={stats} projected={projected} onPlayer={(name) => drill.open({ kind: "cast", name })} />}
      {bank && !begun && g.you && <InPlaceQuestions seasonId={seasonId} g={g} onPlayer={(_, name) => drill.open({ kind: "cast", name })} />}
      {bank && begun && d && <EveryonesBets d={d} g={g} game={game} held={held || !!reveal} order={order} stats={stats} onOpen={person} />}
      {/* Several players each (Pick a few): everyone's, once they can't change. */}
      {addsUp && <p className="mt-5 px-4">{counts ? <CountsLine counts={counts} /> : <b className="type-row">{several!.ask.replace(/^pick any \w+: their (.+) adds? up$/i, (_, what: string) => what.replace(/^./, (c) => c.toUpperCase()))}</b>}</p>}
      {several && several.status === "closed" && (
        <ul className="mx-4" data-one-everyone="picks">
          {(sum ? [...order].sort((a, b) => (totalOf(picksOf(b.playerId)) ?? 0) - (totalOf(picksOf(a.playerId)) ?? 0)) : order).map((r) => {
            const ids = picksOf(r.playerId);
            if (sum) {
              const total = totalOf(ids);
              return <PersonPicks key={r.playerId} who={{ id: r.userId ?? r.playerId, name: r.name.split(" ")[0], you: r.you }} picks={ids.map((id) => pickOf(several, g, id, null, worthOf(id) === null ? null : <b className="type-num text-detail text-foreground">{num(worthOf(id)!)}</b>))} sub={ids.length ? null : "No picks"} end={total === null ? null : <b data-one-total={total} className={`type-num flex-none ${r.you ? "text-num-lead" : "text-num"}`}>{num(total)}</b>} onOpen={person(r.playerId)} />;
            }
            return <PersonPicks key={r.playerId} who={{ id: r.userId ?? r.playerId, name: r.name.split(" ")[0], you: r.you }} picks={ids.map((id) => pickOf(several, g, id, right, held ? null : (stats?.[id]?.line ?? null)))} sub={ids.length ? null : "No picks"} end={right && counting ? <b className="type-num flex-none text-num">{num(r.total)}</b> : null} onOpen={person(r.playerId)} />;
          })}
        </ul>
      )}
      {/* A draft: everyone's players, their points as they come. */}
      {draft && drafted && (
        <section className="mt-5" data-one-everyone="teams">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-4">
            {!counting && <h2 className="type-section">{begun ? "Who has who" : "Drafted so far"}</h2>}
            {counts && <CountsLine counts={counts} />}
          </div>
          <ul className="mx-4">
            {order.map((r) => (
              <PersonPicks
                key={r.playerId}
                who={{ id: r.userId ?? r.playerId, name: r.name.split(" ")[0], you: r.you }}
                picks={r.team.map((id) => pickOf(null, g, id, null, counting ? <b className="type-num text-detail text-foreground">{num(faceIn(g, id)?.points ?? 0)}</b> : null))}
                sub={r.team.length ? null : "Nobody yet"}
                end={counting ? <b className="type-num flex-none text-num">{num(r.total)}</b> : null}
                onOpen={person(r.playerId)}
              />
            ))}
          </ul>
        </section>
      )}

      {/* Who's in it so far, where the picks wait for the start. */}
      {!begun && !headQ && !!waiting?.length && (
        <p data-one-waiting className="mt-4 px-4 text-body-small text-muted-foreground">
          Still to pick: <b className="font-semibold text-foreground">{waiting.map((w) => w.name).join(", ").replace(/, ([^,]*)$/, " and $1")}</b>
        </p>
      )}
      {!begun && sealed.length > 0 && g.players > 1 && (
        <p data-one-sealed className="mt-4 px-4 text-body-small text-muted-foreground">
          {`${inSoFar} of ${g.players} ${bank ? "have bet" : "have picked"} · everyone's ${bank ? "bets" : "picks"} show at ${start}`}
        </p>
      )}
      {moment === "live" && !held && qs.length > 1 && !bank && (ifNow ? <p data-one-if-now className="mt-2 px-4 text-body-small"><span className="text-muted-foreground">If it ended now: </span><b className="font-semibold tabular-nums">{ifNow}</b></p> : <p className="mt-2 px-4 text-detail text-muted-foreground">Points count at the final.</p>)}
      {/* Several questions, or a bank: the table once it counts. */}
      {counting && !reveal && moment === "final" && (rest.length + (headQ ? 1 : 0) > 1 || !!bank) && g.players > 1 && <SeasonGrid one g={g} m={m} words={show.words} due={false} drill={drill} />}
      {/* Your drafted players' lines in the box score, each at this game's points. */}
      {draft && counting && g.you && g.you.team.length > 0 && <YourTeam noCounts league={league} g={g} words={show.words} onFace={(id) => drill.open({ kind: "cast", id })} onSheet={person(g.you.playerId)} />}
      {draft && counting && g.castWeeks && (
        <div className="mx-4 mt-1" data-door-table>
          <Row title={`Everyone in this game · ${g.cast.filter((c) => c.id in g.castWeeks!.points).length}`} detail="Their points, and who has them" onClick={() => drill.open({ kind: "table" })} />
        </div>
      )}
      {moment === "final" && !held && again}

      {/* What helps you choose, in place before it starts; the rest of the matchup, and every other game on it, a tap away. */}
      {!begun && !squares && (
        <div className="mx-4 mt-6">
          <HelpMeChoose odds={oddsSaid(mm)} league={league} couchId={mm.couchId} g={{ id: event, sides: game.sides.map((s) => ({ id: s.id, short: s.name, abbreviation: s.abbreviation, color: s.color })) }} />
        </div>
      )}
      <div className="mt-6 border-t border-border">
        <QuietRow data="to-matchup" icon={ChartColumn} title={`${game.sides[0].name} at ${game.sides[1].name}`} line={begun ? "The game's stats and every other game on it" : "The numbers and every other game on it"} onClick={() => nav.push(paths.matchup(league, event))} />
        {!begun && <QuietRow data="watch-pre" title="Watch along" line={`${playsAnd}, from ${start}`} onClick={watch} />}
        {moment === "final" && !held && <QuietRow data="watch-final" title="Every play" line={playsAnd} onClick={watch} />}
      </div>

      <Label>How it plays</Label>
      <ol className="mx-4 list-decimal pl-[18px] text-row leading-[1.45] text-foreground/90" data-game-rules>
        {oneGameRules(m.rules).slice(0, 3).map((r) => (
          <li key={r} className="mb-1.5 pl-1">
            <RuleText text={r} league={league} points={g.scoring} />
          </li>
        ))}
      </ol>
      {oneGameRules(m.rules).length > 3 && (
        <button type="button" data-door-rules onClick={() => drill.open({ kind: "rules" })} className="mx-4 inline-flex min-h-11 items-center gap-0.5 text-body-small font-semibold">
          All {m.rules.length} rules
          <ChevronRight className="size-4" aria-hidden />
        </button>
      )}
    </div>
  );
}

/** The line in a few words ("Giants by 3, 42.5 in all"), or null with none out. */
export function oddsSaid(m: MatchupModel): string | null {
  const l = m.matchup?.line;
  if (!l || !m.game) return null;
  return [l.even ? "Even" : l.favorite && l.by !== null ? `${m.game.sides.find((s) => s.id === l.favorite)?.name} by ${l.by}` : null, l.total !== null ? `${l.total} in all` : null].filter(Boolean).join(", ") || null;
}

/** A game's rules as one game says them: a line that only leads the rest in is dropped, and nothing is asked "before each game". */
export function oneGameRules(rules: string[]): string[] {
  return rules.filter((r) => !/:\s*$/.test(r)).map((r) => r.replace(/^Before each (?:of their )?(?:games?|matches|match)\b/i, "Before the game").replace(/ 0 points if you're right\./, ""));
}
