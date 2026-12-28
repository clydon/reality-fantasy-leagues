"use client";

import { someNamed } from "@/lib/game/people-named";
import { useEffect, useState, type ReactNode } from "react";
import { Check, CheckSquare, ChevronRight, Eye, EyeOff, Lock, Play, Star, X } from "lucide-react";
import { answersApi, useEpisodeGames, useMatchupCouch, type GameQuestions, type GameView } from "../data";
import { Avatar } from "../ui/bars";
import { toast } from "../ui/toast";
import { useLiveGame, useSides } from "./live-game";
import { KEPT_PLACE } from "@/lib/rejoin";
import { useOpenSportLive } from "./live-open";
import { useBack, useRejoin } from "./rejoin";
import { liveClock } from "./matchup/hero";
import { usePlaysAnd } from "./matchup/ways";
import { namedAnswers, namedOf, type AtMoment } from "./watch-yours";
import { PlayPlate, TeamMark } from "./parts";
import { clockOf, dayOf, showScore, useGameScore, useGameScores } from "./scores";
import type { Side } from "./live-strip";
import { scoreSaid, startWord } from "@/lib/sports/make-game";
import { callStanding } from "@/lib/sports/game-glance";
import { fullLines } from "@/lib/sports/full-lines";
import { callAt } from "@/lib/sports/call-settle";
import { behindSaid } from "@/lib/sports/watch-header";
import { askedAs, totalSaid } from "@/lib/sports/play-name";
import { leaderOfAsk } from "@/lib/sports/game-asks";

// A one-game sports game's page (decisions.md 2026-11-30, "A sports game's place"; the mock: .impeccable/mocks/season-page): the game
// it's on as its card with Watch along (the one yellow), the couch's picks side by side (yours outlined; everyone's once it locks), how
// it went for you, How it plays in a game's words. For a game of one question a side, over/under, yes/no or a choice answers; any other
// keeps the game page's own body. Held (scores hidden, behind, a final you haven't seen): the score and how it went stay held, the picks
// show (they aren't spoilers).

type Q = GameQuestions["questions"][number];

/** Whether this page draws the game: one question, answered by a side, over/under, yes/no or a choice. */
export function sportOneQuestion(qs: Q[] | undefined): Q | null {
  if (qs?.length !== 1) return null;
  // A question about each game of a week (a slate's Pick'em) isn't one game's: the game page's own body lists the week's games.
  if (qs[0].each === "game") return null;
  return ["side", "overUnder", "yesNo", "choice"].includes(qs[0].answer) ? qs[0] : null;
}

const optionsOf = (q: Q, sides: Side[]): { value: string; label: string; side: Side | null }[] => {
  if (q.answer === "side") return sides.map((s) => ({ value: s.id, label: s.short, side: s }));
  if (q.answer === "overUnder") return ["over", "under"].map((v) => ({ value: v, label: totalSaid(v, q.line ?? null, askedAs(q)), side: null }));
  if (q.answer === "yesNo") return [{ value: "yes", label: "Yes", side: null }, { value: "no", label: "No", side: null }];
  return (q.options ?? []).map((o) => ({ value: o, label: o, side: null }));
};

/** The game's score now, as the live view says it live: the scoreboard's while it's on (a play or so ahead of its plays), else the
 *  plays'. */
function scoreOf(game: NonNullable<ReturnType<typeof useLiveGame>>): Record<string, number> {
  const st = game.stateAt(Infinity);
  return game.situation?.status === "in" ? { ...st.score, ...game.situation.scores } : st.score;
}

/** `onShown`: after Show the score (a held game's), once the server has it: a page that counts the game from then on reads again. */
export function SportGameCard({ seasonId, episode, league, onShown }: { seasonId: string; episode: number | null; league: string; onShown?: () => void }) {
  const ev = useEpisodeGames(seasonId, episode).data?.games.find((x) => x.league === league) ?? null;
  if (!ev) return <div aria-busy data-sport-game-card="" className="relative mx-4 mt-4 h-[200px] animate-pulse rounded-[10px] bg-card" />;
  return <GameCardOf league={ev.league} event={ev.event} startsAt={ev.startsAt} onShown={onShown} />;
}

/** Whether a one-game game's begun score is open to you (shown, never held, aged out of the shield), by the card's own test: the page
 *  says "Hidden" only while it is (lane 6 part 36: Pick a few shown live still said "show the score to count the points"). */
export function useOneGameOpen(seasonId: string, episode: number | null, league: string | null): boolean | null {
  const ev = useEpisodeGames(seasonId, episode).data?.games.find((x) => x.league === league) ?? null;
  const sc = useGameScore(ev ? { id: ev.event, league: ev.league, at: ev.startsAt, state: "in", final: false } : null);
  // Null until its game is read: neither line, never a "Hidden" flashed at someone who has shown it.
  return ev ? sc.open : null;
}

/** Where you are in a week's game you're behind live in on your own clock ("At Q2 6:10, 20 min behind"), for the page of a season that
 *  counts it (lane 6 part 64: its points are as of there); the furthest behind of several, null when you're behind in none. */
export function useBehindIn(seasonId: string | null, episode: number | null, league: string | null): string | null {
  const games = useEpisodeGames(seasonId, episode).data?.games ?? [];
  const scores = useGameScores(!!league);
  if (!league) return null;
  const held = games.flatMap((x) => {
    const sc = scores({ id: x.event, league: x.league, at: x.startsAt, state: "in", final: false });
    return sc.started && !sc.open && sc.place ? [sc.place] : [];
  });
  return behindSaid(held.sort((a, b) => (a.moment ?? 0) - (b.moment ?? 0))[0] ?? null);
}

/** Who's on one side of a result, you first ("You, Sam and 4 more": people-named.ts). */
const whoSaid = (ps: { you?: boolean; name: string }[]) => someNamed([...ps].sort((a, b) => Number(!!b.you) - Number(!!a.you)).map((p) => (p.you ? "You" : p.name)));

/** `worth`: what they've done, where it adds up with the others named (Pick a few). */
export type PickStats = Record<string, { line: string; lead: boolean; worth?: number }>;

/** Pick a few's picks, each one's stat so far as the watch along's chips read it ("87 yds · 1st": watch-yours.tsx namedAnswers), live
 *  and at the final, for its page's faces. Mount it only while the game's score is open to you (begun, shown or never held): it reads
 *  the game live, never at a moment of yours. Draws nothing; says each pick's line by castaway id through `onStats`. */
export function PickStatsOf({ seasonId, episode, league, couchId, g, onStats }: { seasonId: string; episode: number | null; league: string; couchId: string | null; g: GameView; onStats: (s: PickStats | null) => void }) {
  const ev = useEpisodeGames(seasonId, episode).data?.games.find((x) => x.league === league) ?? null;
  return ev ? <PickStatsAt league={league} event={ev.event} couchId={couchId} g={g} onStats={onStats} /> : null;
}

/** The same for everyone's picks in a game that names players (one-matchup.tsx: who picked whom, each one's number so far). */
export function NamedStatsOf(p: { league: string; event: string; couchId: string | null; g: GameView; onStats: (s: PickStats | null) => void }) {
  return <PickStatsAt {...p} all />;
}

function PickStatsAt({ league, event, couchId, g, onStats, all = false }: { league: string; event: string; couchId: string | null; g: GameView; onStats: (s: PickStats | null) => void; all?: boolean }) {
  const game = useLiveGame(league, event);
  const sides = useSides(league, game);
  const couch = useMatchupCouch(couchId, league, event).data;
  const mine = couch?.games.find((x) => x.leagueId === g.leagueId) ?? null;
  const theirs = mine?.named ? [...new Set([...mine.named.mine.map((x) => x.id), ...mine.named.picks.flatMap((x) => x.ids)])] : [];
  const named = namedOf(mine?.named && all ? { ...mine.named, mine: theirs.map((id) => mine.named!.mine.find((x) => x.id === id) ?? { id, name: "", photo: null }) } : (mine?.named ?? null), g);
  let stats: PickStats | null = null;
  if (game && named && game.status !== "pre") {
    const st = game.stateAt(Infinity);
    const at: AtMoment = { sides, score: scoreOf(game), plays: game.plays, lines: fullLines(league, st.lines), started: true, over: game.status === "post", period: null, halftime: false };
    stats = {};
    namedAnswers({ leagueId: g.leagueId, named }, at).forEach((a, i) => {
      // Before a line's read the chip says who they are ("WR · PHI"); the page's faces already do, so only a number goes in.
      if (a.second && /\d/.test(a.second)) stats![named.mine[i].id] = { line: a.second, lead: a.rank === 1, ...(a.worth !== undefined ? { worth: a.worth } : {}) };
    });
  }
  const key = JSON.stringify(stats);
  useEffect(() => {
    onStats(key === "null" ? null : (JSON.parse(key) as PickStats));
  }, [key, onStats]);
  useEffect(() => () => onStats(null), [onStats]);
  return null;
}

/** `children`: what else this game's card says, under the score; `quiet`: its way in to the watch along isn't the page's move (on-this-game.tsx). */
export function GameCardOf({ league, event, startsAt, onShown, quiet = false, children = null }: { league: string; event: string; startsAt: string | null; onShown?: () => void; quiet?: boolean; children?: ReactNode }) {
  const [showing, setShowing] = useState(false);
  const playsAnd = usePlaysAnd();
  const game = useLiveGame(league, event);
  const sides = useSides(league, game);
  // Its start as stored until the live read's first answer (lane 6 part 60: a game in its 3rd quarter said "Not set yet" for that moment).
  const at = game?.startsAt != null ? new Date(game.startsAt).toISOString() : startsAt;
  const sc = useGameScore(game ? { id: event, league, at, state: game.status, final: game.status === "post" } : null);
  const openLive = useOpenSportLive();
  const was = useBack(event);
  const rejoin = useRejoin();
  if (!game || (sc.started && game.asOf === null && !game.failures)) return <div aria-busy data-sport-game-card="" className="relative mx-4 mt-4 h-[200px] animate-pulse rounded-[10px] bg-card" />;
  const held = sc.started && !sc.open;
  const over = game.status === "post";
  // The lobby or room they were just in for it, while it's on: the plate, with Watch along quiet under it.
  const back = sc.started && !over ? was : null;
  const score = (id: string) => scoreOf(game)[id] ?? 0;
  const lead = over ? [...sides].sort((a, b) => score(b.id) - score(a.id))[0]?.id : null;
  const where = behindSaid(sc.place);
  const top = held ? "Score hidden" : over ? "Final" : game.isOld() ? "Catching up" : game.status === "in" ? `Live${game.detail ? ` · ${liveClock(game, league)}` : ""}` : at ? `${dayOf(at)} ${clockOf(at)}` : "Not set yet";
  return (
    <div data-sport-game-card={event} className="relative mx-4 mt-4 overflow-hidden rounded-[10px] bg-card">
      <div className="flex items-center justify-between px-3.5 pt-2.5 text-[13.5px]">
        <span className="min-w-0">
        <b className="inline-flex items-center gap-1.5 font-bold">
          {!held && game.status === "in" && <i className="size-[7px] rounded-full bg-live" aria-hidden />}
          {held && <EyeOff className="size-4" aria-hidden />}
          {top}
        </b>
        {/* Behind on your own clock: where that is (lane 6 part 61: "Score hidden" alone said nothing of why). */}
        {held && where && <span data-sport-behind className="mt-0.5 block text-detail tabular-nums text-muted-foreground">{where}</span>}
        </span>
        {/* BACKLOG 471, 10: a held game's one way out here besides its watch along (every held game offers both: scores.tsx; a question's page too, which said "show the score on the game's card" with nothing there: lane 6 part 61). */}
        {held && (
          <button
            type="button"
            data-show-score={event}
            disabled={showing}
            onClick={async () => {
              setShowing(true);
              await showScore(event, league);
              onShown?.();
            }}
            className="nd-press -my-1 inline-flex h-11 items-center gap-1.5 rounded-[3px] px-3 text-body-small font-semibold outline-1 -outline-offset-1 outline-edge disabled:opacity-60"
          >
            <Eye className="size-4" aria-hidden /> {showing ? "Showing…" : "Show the score"}
          </button>
        )}
      </div>
      {sides.map((s, i) => (
        <div key={s.id} className={`flex min-h-14 items-center gap-3 px-3.5 ${i ? "border-t border-border" : ""} ${over && !held && lead && lead !== s.id ? "text-muted-foreground" : ""}`}>
          <TeamMark abbr={s.abbr} color={s.color} alt={s.alt} size="md" team={`team:${league}:${s.id}`} />
          <b className="min-w-0 flex-1 truncate text-[17px] font-bold">{s.short}</b>
          {sc.started && <b className="type-num w-12 text-right text-[34px]">{held ? <i className="inline-block h-[3px] w-4 rounded-sm bg-muted-foreground align-middle" aria-label="hidden" /> : score(s.id)}</b>}
        </div>
      ))}
      {/* Before the start a quiet way in, as the matchup screen's (it opens at the start): the page's one yellow stays on the move due, a
          pick or the draft (lane 6 part 21: the draft's plate and this were two yellows on one screen). */}
      {children}
      {back && (quiet ? (
        <button type="button" data-rejoin={event} onClick={() => rejoin(back)} className="nd-press flex min-h-14 w-full items-center gap-3 border-t border-border px-3.5 py-2 text-left">
          <span className="min-w-0 flex-1">
            <b className="block text-body font-semibold">{back.title}</b>
            <span className="block text-body-small text-muted-foreground">{KEPT_PLACE}</span>
          </span>
          <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
        </button>
      ) : (
        <PlayPlate data="rejoin" caps title={back.title} line={KEPT_PLACE} onClick={() => rejoin(back)} />
      ))}
      {/* Over and seen, it's a look back, never the page's one yellow (lane 6 part 63's critique). */}
      {(!sc.started && !over) || quiet || back || (over && !held) ? (
        <button type="button" data-sport-game-live={sc.started ? "quiet" : "pre"} onClick={() => openLive(league, event)} className="nd-press flex min-h-14 w-full items-center gap-3 border-t border-border px-3.5 py-2 text-left">
          <Play className="size-5 flex-none text-muted-foreground" aria-hidden />
          <span className="min-w-0 flex-1">
            <b className="block text-body font-semibold">Watch along</b>
            {/* Two lines rather than cut ("…from kick…" at 390: the NBA live test), the start in the sport's own word. */}
            <span className="line-clamp-2 block text-body-small text-muted-foreground">{held ? "From where you are: the score stays hidden" : over ? `${playsAnd}, how your games went` : `${playsAnd}${sc.started ? ", live" : `, from ${startWord(league)}`}`}</span>
          </span>
          <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
        </button>
      ) : (
      <PlayPlate
        data="sport-game-live"
        caps
        title={over && !held ? "The watch along" : "Watch along"}
        line={over && !held ? (playsAnd === "The plays" ? "Every play, Reddit's best, how your games went" : "The couch's chat, Reddit's best, how your games went") : held ? "From where you are: the score stays hidden" : game.status === "in" ? `${playsAnd}, live` : `${playsAnd}, from ${startWord(league)}`}
        onClick={() => openLive(league, event)}
      />
      )}
    </div>
  );
}

/** The couch's picks, side by side, and how it went for you. */
/** `part`: "result" draws only how it went (the page puts it first once it's settled: docs/design-round/sports-results-critique.md),
 *  "picks" only the picks; both by default. */
export function SportPicks({ seasonId, leagueId, league, q, refetch, part = "all" }: { seasonId: string; leagueId: string; league: string; q: Q; refetch: () => void; part?: "all" | "result" | "picks" }) {
  const ev = useEpisodeGames(seasonId, q.episode).data?.games.find((x) => x.league === league) ?? null;
  if (!ev) return null;
  return <PicksOf seasonId={seasonId} leagueId={leagueId} league={league} event={ev.event} q={q} refetch={refetch} part={part} />;
}

function PicksOf({ seasonId, leagueId, league, event, q, refetch, part }: { seasonId: string; leagueId: string; league: string; event: string; q: Q; refetch: () => void; part: "all" | "result" | "picks" }) {
  const game = useLiveGame(league, event);
  const sides = useSides(league, game);
  const startedAt = game?.startsAt != null ? new Date(game.startsAt).toISOString() : null;
  const sc = useGameScore(game ? { id: event, league, at: startedAt, state: game.status, final: game.status === "post" } : null);
  const held = sc.started && !sc.open;
  const [busy, setBusy] = useState<string | null>(null);
  const options = optionsOf(q, sides);
  const open = q.status === "open";
  const mine = q.mine == null ? null : String(q.mine);
  const v = held ? null : q.verdict;
  // An over/under is settled by its value against the line, not a list of right answers (its `right` can be empty): over or under
  // from the value, nothing on the line (a push).
  const line = v && v.state === "known" && typeof v.line === "number" ? v.line : q.line;
  const right =
    v && v.state === "known"
      ? v.right.length || q.answer !== "overUnder" || typeof v.value !== "number" || line == null
        ? v.right.map(String)
        : v.value > line ? ["over"] : v.value < line ? ["under"] : []
      : null;
  const by = new Map<string, Q["people"]>();
  for (const p of q.people) by.set(String(p.answer ?? ""), [...(by.get(String(p.answer ?? "")) ?? []), p]);
  const answer = async (value: string) => {
    if (!open || busy) return;
    setBusy(value);
    try {
      await answersApi.answer(seasonId, leagueId, q.episode, { [q.id]: mine === value ? null : value });
      refetch();
    } catch (e) {
      toast.quiet((e as Error).message || "That didn't go through. Try again.");
    } finally {
      setBusy(null);
    }
  };
  const closes = q.closesAt ? `${dayOf(q.closesAt)} ${clockOf(q.closesAt)}` : null;
  const winner = right && q.answer === "side" ? (sides.find((s) => right.includes(s.id)) ?? null) : null;
  const score = (id: string) => (game ? (scoreOf(game)[id] ?? 0) : 0);
  const youRight = !!mine && (!!right?.includes(mine) || (q.people.find((p) => p.you)?.earned ?? 0) > 0);
  const gained = q.people.filter((p) => (p.earned ?? 0) > 0);
  const others = q.people.filter((p) => !(p.earned ?? 0));
  const result = part !== "picks";
  const picks = part !== "result";
  const mineLabel = options.find((o) => o.value === mine)?.label ?? null;
  const said = game && game.status !== "pre" && sc.started && mine && mineLabel ? mine : null;
  // A total settled before the final (call-settle.ts, the watch along's ticks and the bell's), said as it came out: its point still to
  // come. (A side's question, a part's winner too, is the matchup's screen: game-page.tsx ToMatchup.)
  const total = q.answer === "overUnder" && q.id === "total" && q.line != null && game?.status === "in" && sides.length === 2 ? sides.reduce((n, s) => n + score(s.id), 0) : null;
  const early = said && !right && !held && total !== null ? callAt({ line: q.line!, mine: said }, { sides: ["all"], score: { all: total }, ends: [], over: false }).state : null;
  // One player to a number (lane 6 part 61): his number so far, as the plays have it, never the game's points.
  const star = askedAs(q) === "reach" ? (q.settle as { stat?: string; of?: string }) : null;
  const starYards = star?.of && star.stat && game && Object.keys(game.stateAt(Infinity).lines).length ? (game.stateAt(Infinity).lines[star.of.replace(/^[a-z]+:/, "")]?.[star.stat] ?? 0) : null;
  const value = v && v.state === "known" && typeof v.value === "number" ? v.value : null;
  const standing = star
    ? said
      ? `Your pick: ${mineLabel}${starYards === null ? "" : ` · ${starYards.toLocaleString("en-US")} yds so far`}`
      : null
    : said && (q.answer === "side" || (q.answer === "overUnder" && q.settle?.by === "final"))
      ? callStanding({ answer: q.answer, mine: said, label: mineLabel!, sides: sides.map((s) => ({ id: s.id, short: s.short, score: score(s.id) })) })
      : null;
  return (
    <>
      {result && right && (
        <section data-sport-result className="mx-4 mt-5 flex items-center gap-3 rounded-[8px] bg-secondary p-3.5">
          <b className={`type-num text-[30px] ${youRight ? "text-good" : "text-muted-foreground"}`}>{youRight ? `+${q.points}` : "0"}</b>
          <span className="min-w-0">
            <b className="block text-body">
              {winner ? `${winner.short} won ${Math.max(...sides.map((s) => score(s.id)))}–${Math.min(...sides.map((s) => score(s.id)))}` : value !== null && askedAs(q) ? (star ? `${value.toLocaleString("en-US")} ${leaderOfAsk(q.id)?.words ?? ""}` : `${scoreSaid(value, league)} in all`) : right.length ? `It was ${options.find((o) => right.includes(o.value))?.label ?? right[0]}` : "No winner"}
              {!right.length ? ": it doesn't count" : mine ? (youRight ? ": you called it" : `: you had ${options.find((o) => o.value === mine)?.label ?? mine}`) : ""}
            </b>
            <small className="mt-0.5 block text-detail text-muted-foreground">
              {[gained.length ? `${whoSaid(gained)} +${q.points}` : null, others.length ? `${whoSaid(others)} 0` : null].filter(Boolean).join(" · ")}
            </small>
          </span>
        </section>
      )}
      {/* Called off: nobody's right (a tie, a game not played, or a player it's about who never got in: lane 6 part 63), and why. */}
      {result && v?.state === "off" && (
        <section data-sport-off className="mx-4 mt-5 rounded-[8px] bg-secondary p-3.5">
          <b className="block text-body">{v.sat ? "Called off" : "No result"}</b>
          <small className="mt-0.5 block text-detail text-muted-foreground">{v.why}</small>
        </section>
      )}
      {/* On and shown, before it's settled: how your call stands, in the glance's words (lane 6 part 37: the live reveal lifted the
          score but never said what it meant for you). */}
      {result && early && (
        <section data-sport-settled={early} className="mx-4 mt-5 flex items-center gap-3 rounded-[8px] bg-secondary px-3.5 py-3">
          {early === "right" ? <Check className="size-6 flex-none stroke-[3] text-good" aria-hidden /> : <X className="size-6 flex-none stroke-[2.5] text-muted-foreground" aria-hidden />}
          <span className="min-w-0">
            <b className="block text-body font-semibold">{`You were ${early}`}</b>
            <small className="mt-0.5 block text-detail text-muted-foreground">
              {`${scoreSaid(total ?? 0, league)} so far`}
              {early === "right" ? ` · ${q.points === 1 ? "1 point" : `${q.points} points`} at the final` : ""}
            </small>
          </span>
        </section>
      )}
      {result && !right && !early && !held && v?.state !== "off" && standing && (
        <section data-sport-standing className="mx-4 mt-5 flex items-center gap-2.5 rounded-[8px] bg-secondary px-3.5 py-3">
          {game?.status === "in" && <i className="size-[7px] flex-none rounded-full bg-live" aria-hidden />}
          <b className="text-body font-semibold">{standing}</b>
        </section>
      )}
      {result && held && q.status === "closed" && (
        <section data-sport-held className="mx-4 mt-5 flex items-center gap-3 rounded-[8px] bg-card p-3.5">
          <EyeOff className="size-5 text-muted-foreground" aria-hidden />
          <span>
            <b className="block text-body">How it went is hidden</b>
            <small className="mt-0.5 block text-detail text-muted-foreground">Watch along from where you are, or show the score on the game&rsquo;s card</small>
          </span>
        </section>
      )}
      {picks && <section data-sport-picks className="mx-4 mt-6">
        <div className="flex items-baseline justify-between">
          <h2 className="type-label text-muted-foreground">{open ? "Your pick" : "The couch's picks"}</h2>
          <span className="inline-flex items-center gap-1 text-detail font-semibold text-muted-foreground">
            {open ? (closes ? `Change it until ${closes}` : "Change it until it starts") : right ? null : (
              <>
                <Lock className="size-[13px]" aria-hidden />
                {`Locked at ${startWord(league)}`}
              </>
            )}
          </span>
        </div>
        <div role="radiogroup" aria-label={q.ask} className={`mt-2.5 grid gap-2 ${options.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
          {options.map((o) => {
            const on = mine === o.value;
            const won = !!right?.includes(o.value);
            const faces = open ? (on ? q.people.filter((p) => p.you) : []) : (by.get(o.value) ?? []);
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={on}
                data-sport-pick={o.value}
                disabled={!open || !!busy}
                onClick={() => void answer(o.value)}
                className={`nd-press relative flex min-h-[118px] flex-col gap-2 rounded-[8px] p-3 text-left disabled:opacity-100 ${
                  won ? "outline-2 -outline-offset-2 outline-good" : on ? "outline-2 -outline-offset-2 outline-foreground" : "outline-1 -outline-offset-1 outline-edge"
                } ${right && !won ? "opacity-60" : ""}`}
              >
                {on && <span className="absolute -top-[9px] left-2.5 rounded-[3px] bg-foreground px-1.5 py-px text-badge font-extrabold tracking-[.04em] text-background">YOU</span>}
                <span className="flex items-center gap-2">
                  {o.side && <TeamMark abbr={o.side.abbr} color={o.side.color} alt={o.side.alt} size="sm" team={`team:${league}:${o.side.id}`} />}
                  <b className="min-w-0 flex-1 truncate text-row font-bold">{o.label}</b>
                  {won && <Check className="size-5 flex-none text-good" aria-label="What happened" />}
                </span>
                <span className="flex flex-wrap gap-1.5">
                  {faces.map((p) => (
                    <span key={`${p.userId}-${p.name}`} className="inline-flex items-center gap-1 text-detail font-semibold">
                      <Avatar id={p.userId ?? p.name} name={p.name} size={20} />
                      {p.you ? "You" : p.name}
                    </span>
                  ))}
                </span>
                <span className="mt-auto text-detail text-muted-foreground">
                  {open ? (on ? "Your pick: tap again to take it back" : "Tap to pick") : `${faces.length} ${faces.length === 1 ? "pick" : "picks"}`}
                </span>
              </button>
            );
          })}
        </div>
      </section>}
    </>
  );
}

/** How it plays, in a game's words. */
export function SportHowItPlays({ q }: { q: Q }) {
  const closes = q.closesAt ? `${dayOf(q.closesAt)} ${clockOf(q.closesAt)}` : null;
  const lines: [typeof CheckSquare, string][] = [
    [CheckSquare, `Everyone answers: ${q.ask}`],
    [Lock, `Picks lock when it starts${closes ? `, ${closes}` : ""}. ${q.shown ? "Everyone sees each pick as it's made." : "Nobody sees anyone's until then."}`],
    [Star, `${q.points} ${q.points === 1 ? "point" : "points"} if you're right.`],
  ];
  return (
    <section data-sport-how className="mx-4 mt-7">
      <h2 className="type-label text-muted-foreground">How it plays</h2>
      <ul className="mt-1">
        {lines.map(([Icon, t]) => (
          <li key={t} className="flex gap-2.5 border-b border-border py-2.5 text-[14.5px] last:border-b-0">
            <Icon className="mt-px size-5 flex-none text-muted-foreground" aria-hidden />
            <span>{t}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
