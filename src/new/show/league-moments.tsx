"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, ArrowLeft, ArrowRight, Bot, Check, ChevronRight, EyeOff, Mail, Plus, Star } from "lucide-react";
import { useGameSettingsPage } from "../backstage/game-settings";
import type { DraftFace, DraftGame } from "@/lib/game/draft-view";
import type { WaiverMove, WaiverWeek } from "@/lib/game/waiver-view";
import { epName } from "@/lib/game/show-words";
import { LEVEL_WORDS } from "@/lib/game/playoff-runs";
import type { GameView } from "@/lib/game/game-view";
import { firstName, glanceOf, num, ord, playsOf, plural, rec, signed, type GlanceM, type GPerson } from "@/lib/game/glance";
import { lockTime } from "../clock";
import { draftAct, setGroupSlot, useGameQuestions, waivers as waiverApi, type LeagueRoles, type LeagueTwist } from "../data";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { BtnLink } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { StatTable } from "../stats/stat-table";
import type { ShowData } from "../screens/show-space";
import { episodesOf } from "../screens/show-space";
import type { DrillState } from "./game-sheets";
import { InPlaceQuestions, TwistChooser } from "./game-page-parts";
import { Face } from "./parts";
import { useRevealAsk } from "./reveal";
import { amountOf, glanceHow } from "@/lib/game/modules";
import { answerWords, verdictWords } from "./questions";
import { howWonWords, lastedWords, poolSeat, standingWords } from "@/lib/game/pool-words";
import { PersonTile, useLook } from "./people-look";
import { GroupTag } from "./night-parts";
import { FitLine } from "../ui/fit-line";
import { ScrubStep, ThenRows } from "./scrub";
import { WorthChart } from "./own-part";
import { RaceChart, raceTone } from "../sports/race-chart";
import { seasonRace, seasonRaceOf } from "@/lib/sports/race";
import { bestLineup, howTheyWon, ledFrom, ledSince, slotsOf, totalsByEpisode } from "./season-story";
import { episodesWon, reachedAt, reachLeft } from "@/lib/game/page-parts";

// The season's lifecycle on the league page (Lane B round 1, docs/design-round/game-page-lifecycle.md; show-games-build.md slice 4;
// the mock's state-finale and state-over-* frames): the finale's picks leading My team while they're due, and Final, the first tab
// once the game is over (who won, your season as a picture, the season's best, your season picks settled). Someone behind keeps the
// behind state: their copy isn't over until they've seen the finale.

const andList = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const castOf = (g: GameView, id: string | null | undefined) => g.cast.find((c) => c.id === id) ?? null;
/** A settled verdict's right answers (a waiting one has none). */
const rightOf = (v: unknown): string[] => {
  const r = (v as { right?: unknown } | null | undefined)?.right;
  return Array.isArray(r) ? r.filter((x): x is string => typeof x === "string") : typeof r === "string" ? [r] : [];
};

/** Whether the next episode is the season's finale, counted ×2 by this game (the grammar's event place: facts.times.finale). */
export function finaleNext(show: ShowData, wg: GameView): boolean {
  const t = wg.page.facts.times as { finale?: boolean } | null | undefined;
  const ep = wg.lineup?.episode ?? wg.pick?.episode ?? wg.through + 1;
  return !!t?.finale && !wg.over && ep === episodesOf(show);
}

/** The finale is the next episode, whatever it counts (lane 3, l3-shape.md §E: an Outlast's "Who wins?" opens on the finale's eve
 *  with no ×2 to announce it; finaleNext is the ×2's). */
export function finaleAhead(show: ShowData, wg: GameView): boolean {
  const ep = wg.lineup?.episode ?? wg.pick?.episode ?? wg.through + 1;
  return !wg.over && ep === episodesOf(show);
}

/** The finale's season picks (asked once: who wins, the final three), from the answers read: the ones still open, and whether one is
 *  due (no answer, or an answer that went home). */
export function useFinalePicks(seasonId: string, wg: GameView, on: boolean) {
  const r = useGameQuestions(seasonId, wg.leagueId, null, on);
  const qs = (r.data?.questions ?? []).filter((q) => q.asked === "once" && q.status === "open");
  const gone = (id: unknown) => typeof id === "string" && !!castOf(wg, id)?.left;
  const ids = (m: unknown): string[] => (Array.isArray(m) ? m.filter((x): x is string => typeof x === "string") : typeof m === "string" ? [m] : []);
  const due = qs.filter((q) => q.mine == null || q.mine === "" || ids(q.mine).some(gone) || ids(q.mine).length < (q.pick ?? 1));
  const worth = qs.reduce((s, q) => s + (q.points ?? 0) * (q.pick ?? 1), 0);
  return { qs, due, worth, ids, gone, loading: r.isPending && on };
}

/** The finale's panel: "Ep 12 · the finale ×2" and its lock, what's at stake in a line, each due pick said ("You said Lewis · went
 *  home Ep 6 · pick again"), then the picks in place (today's questions, Pick · Stats). */
export function FinalePanel({ show, wg, gl, picks, onPlayer, quiet = false }: { show: ShowData; wg: GameView; gl: GlanceM; picks: ReturnType<typeof useFinalePicks>; onPlayer: (id: string, name: string) => void; /** Another move's due sooner: no yellow here. */ quiet?: boolean }) {
  const seasonId = show.header?.seasonId ?? "";
  const ep = wg.lineup?.episode ?? gl.now.ep;
  const locks = picks.qs.map((q) => q.closesAt).filter((x): x is string => !!x)[0] ?? wg.lineup?.locksAt ?? wg.lineup?.airsAt ?? null;
  const you = gl.you;
  const lead = gl.byPlace[0];
  const second = gl.byPlace.find((p) => p !== lead);
  const standing = !you || !lead ? "" : lead.you ? `you lead by ${num(you.value - (second?.value ?? 0))}` : `${lead.first} leads by ${num(lead.value - you.value)}`;
  const due = picks.due.length > 0;
  const lit = due && !quiet;
  return (
    <section data-mine-panel="finale" data-due={due ? "yes" : "no"} className={`rounded-[4px] bg-card p-3.5 ${lit ? "shadow-[inset_0_0_0_2px_var(--chyron-line)]" : "shadow-[inset_0_0_0_1.5px_var(--edge)]"}`}>
      <div className="flex items-baseline justify-between gap-2.5">
        <b className="type-head min-w-0">
          {epName(show.words, ep, "short")} · the finale {(wg.page.facts.times as { finale?: boolean } | null | undefined)?.finale && <X2 />}
        </b>
        {locks && <span className={`flex-none whitespace-nowrap text-detail font-bold ${lit ? "text-chyron-line" : due ? "text-foreground" : "text-muted-foreground"}`}>Locks {lockTime(Date.parse(locks))}</span>}
      </div>
      <p data-finale-stakes className="mt-1 text-detail text-muted-foreground">
        Your picks are worth up to {num(picks.worth)}
        {standing ? ` · ${standing}` : ""}
      </p>
      {picks.due.map((q) => {
        const was = picks.ids(q.mine).filter(picks.gone).map((id) => castOf(wg, id)).filter((c): c is NonNullable<typeof c> => !!c);
        return (
          <div key={q.id} data-finale-due={q.id} className="mt-3">
            {was.length > 0 && (
              <div className="mt-1.5 flex items-center gap-2.5">
                <Face src={was[0].photo} name={was[0].name} out className="size-9 flex-none rounded-[8px] grayscale" />
                <span className="min-w-0">
                  <b className="block text-row">You said {andList(was.map((c) => firstName(c.name)))}</b>
                  <small className="text-detail text-muted-foreground">
                    Went home {epName(show.words, was[0].out ?? wg.through, "short")} · pick again
                  </small>
                </span>
              </div>
            )}
          </div>
        );
      })}
      <InPlaceQuestions inPanel start={due} seasonId={seasonId} g={wg} onPlayer={onPlayer} />
    </section>
  );
}

/** The episode's multiplier on a move's head (an episode that counts more: the finale's, or one the game names), said in words once
 *  on the episode ("Double points": lane 2, l2-shape.md §G) as a quiet tag, never a white block (no-white-blocks). */
export const X2 = ({ times = 2 }: { times?: number }) => (
  <span data-x2 className="inline-grid h-[22px] place-items-center whitespace-nowrap rounded-[3px] bg-secondary px-1.5 align-[2px] text-detail font-semibold text-foreground">
    {times === 2 ? "Double points" : times === 3 ? "Triple points" : `×${num(times)} points`}
  </span>
);

/** What the next episode counts (the grammar's event place, facts.times): the finale's ×2 on the season's last episode, an episode the
 *  game names; 1 otherwise (a phase's is read where the phase is known). */
export function episodeTimes(show: ShowData, wg: GameView): number {
  const t = wg.page.facts.times as { times?: number; episode?: number | null; finale?: boolean } | null | undefined;
  const ep = wg.lineup?.episode ?? wg.pick?.episode ?? wg.through + 1;
  if (!t?.times || wg.over) return 1;
  if (t.finale) return ep === episodesOf(show) ? t.times : 1;
  if (t.episode != null) return ep === t.episode ? t.times : 1;
  return 1;
}

// ---------- Final ----------

type Champs = { list: GPerson[]; podium: [number, GPerson[], string][] };

/** Who won: head to head's champion (the playoff's final), else everyone in first place (a tie is a shared win); and the podium. */
export function championsOf(wg: GameView, gl: GlanceM): Champs {
  const by = (id: string) => gl.field.find((p) => p.playerId === id) ?? null;
  const po = wg.matchups?.playoffs as { champion?: string | null; bracket?: { games: { a: string; b: string; aPoints: number | null; bPoints: number | null; winner: string | null }[] }[] } | null | undefined;
  const b = po?.bracket;
  if (po?.champion && b?.length) {
    const champ = by(po.champion)!;
    const fin = b[b.length - 1].games[0];
    const loser = by(fin.winner === fin.a ? fin.b : fin.a);
    const wp = fin.winner === fin.a ? fin.aPoints : fin.bPoints;
    const lp = fin.winner === fin.a ? fin.bPoints : fin.aPoints;
    const semis = (b[b.length - 2]?.games ?? []).map((g) => by(g.winner === g.a ? g.b : g.a)).filter((p): p is GPerson => !!p);
    const podium: [number, GPerson[], string][] = [[1, [champ], `Champion · ${rec(champ.record)}`]];
    if (loser) podium.push([2, [loser], `Lost the final, ${num(lp ?? 0)} to ${num(wp ?? 0)}`]);
    if (semis.length) podium.push([3, semis, "Out in the semifinals"]);
    return { list: [champ], podium };
  }
  const list = gl.byPlace.filter((p) => p.place === gl.byPlace[0]?.place);
  const groups: [number, GPerson[], string][] = [];
  const unit = gl.design.value === "streak" ? "in a row" : gl.design.value === "weeks" ? "won" : "points";
  // Last one standing (round e3p): each place by when it went out (or still in), never a streak as its score.
  const exit = (p: GPerson) => {
    const r = wg.table.find((x) => x.playerId === p.playerId);
    if (!r || r.lives === undefined) return null;
    return r.outAt != null ? `out Ep ${r.outAt}` : r.lives != null ? `still in · ${plural(r.lives, "life", "lives")}` : "still in";
  };
  for (const p of gl.byPlace) {
    if (p.place > 3) continue;
    const at = groups.find((x) => x[0] === p.place);
    if (at) at[1].push(p);
    else groups.push([p.place, [p], exit(p) ?? `${num(p.value)} ${unit}`]);
  }
  return { list, podium: groups.slice(0, 3) };
}

// A computer player is named whole where it wins (e3r §8; the pool's review: "Final · Ada won" said nothing of Ada).
export const wonBy = (ps: GPerson[]) => andList(ps.map((p) => (p.you ? "You" : p.bot ? `${p.first}, the computer player,` : p.first))).replace(/,$/, ",");
const placeWords = (p: GPerson) => (p.tied ? `tied ${ord(p.place)}` : ord(p.place));

/** A one-episode game's header line before it counts: "One episode · Ep 9 · it's over when Ep 9 is". */
export function OneEpLine({ show, wg }: { show: ShowData; wg: GameView }) {
  const ep = epName(show.words, wg.from ?? wg.through + 1, "short");
  return (
    <div data-your-line data-oneep-line className="relative mx-4 mt-2 flex min-h-[52px] items-center rounded-none bg-card pr-5 shadow-[inset_0_3px_0_var(--foreground)] [clip-path:polygon(0_0,100%_0,calc(100%-14px)_100%,0_100%)] px-3.5 py-2.5 text-[14.5px] leading-[1.3] text-muted-foreground">
      <span className="min-w-0">
        <b className="text-row text-foreground">One episode · {ep}</b> · it&apos;s over when {ep} is
      </span>
    </div>
  );
}

/** The header's line once it's over: the winner's tile, "Final · Sam won", and you (a one-episode game: which episode). */
export function FinalLine({ gl, champs, oneEp = null, solo = null, soloLine = null, bank = false, after = null }: { gl: GlanceM; champs: Champs; oneEp?: string | null; solo?: string | null; soloLine?: string | null; bank?: boolean; /** Said after your place (a bank: that you never placed a bet). */ after?: ReactNode }) {
  const you = gl.you;
  const youWon = champs.list.some((p) => p.you);
  // Alone in a pool (round e3p; BACKLOG 451): the pool's yardstick whole, "Final · Lasted 9 of 13 · right on 7 of 9 picks".
  if (soloLine && you)
    return (
      <div data-your-line data-final-line="solo" className="relative mx-4 mt-2 flex min-h-[52px] items-center gap-2.5 rounded-none bg-card pr-5 shadow-[inset_0_3px_0_var(--foreground)] [clip-path:polygon(0_0,100%_0,calc(100%-14px)_100%,0_100%)] px-3 py-2.5">
        <PersonTile id={you.userId ?? you.playerId} name={you.name} size={30} you />
        <span className="min-w-0 text-[14.5px] leading-[1.3] text-muted-foreground">
          <b className="text-row text-foreground">Final · {soloLine}</b>
        </span>
      </div>
    );
  // Alone (round e3r §5): your total against your best lineup, never "You won" against nobody.
  if (solo && you)
    return (
      <div data-your-line data-final-line="solo" className="relative mx-4 mt-2 flex min-h-[52px] items-center gap-2.5 rounded-none bg-card pr-5 shadow-[inset_0_3px_0_var(--foreground)] [clip-path:polygon(0_0,100%_0,calc(100%-14px)_100%,0_100%)] px-3 py-2.5">
        <PersonTile id={you.userId ?? you.playerId} name={you.name} size={30} you />
        <span className="min-w-0 text-[14.5px] leading-[1.3] text-muted-foreground">
          <b className="text-row text-foreground">Final · {num(you.value)} points</b> · {solo}
        </span>
      </div>
    );
  return (
    <div data-your-line data-final-line className="relative mx-4 mt-2 flex min-h-[52px] items-center gap-2.5 rounded-none bg-card pr-5 shadow-[inset_0_3px_0_var(--foreground)] [clip-path:polygon(0_0,100%_0,calc(100%-14px)_100%,0_100%)] px-3 py-2.5">
      {champs.list.slice(0, 2).map((p) => (
        <PersonTile key={p.playerId} id={p.userId ?? p.playerId} name={p.name} size={30} you={p.you} bot={p.bot} />
      ))}
      <span className="min-w-0 text-[14.5px] leading-[1.3] text-muted-foreground">
        <b className="text-row text-foreground">
          Final · {wonBy(champs.list)} won{bank && champs.list[0] ? ` with ${num(champs.list[0].value)}` : ""}
        </b>
        {youWon ? (champs.list.length > 1 ? " · a tie" : "") : you ? ` · you ${placeWords(you)} of ${gl.field.length}${bank ? ` on ${num(you.value)}` : ""}` : ""}
        {after}
        {oneEp ? ` · one episode, ${oneEp}` : ""}
      </span>
    </div>
  );
}

/** Final, the first tab once the game is over: the podium, your season as a picture, the season's best, your season picks. */
export function FinalTab({ show, wg, gl, drill, again, recap = null, standings = null }: { show: ShowData; wg: GameView; gl: GlanceM; drill: DrillState; again: ReactNode; recap?: ReactNode; /** The end card is above the tabs (lane 1 part 5): Final is how they won, the final standings (this node) and your season picks. */ standings?: ReactNode }) {
  const champs = championsOf(wg, gl);
  // A game of season calls: everyone's calls are in the standings (league-page.tsx), yours among them.
  const onceOnly = wg.page.get === "none" && wg.page.facts.bank == null && wg.page.questions.length > 0 && wg.page.questions.every((q) => q.section === "once");
  if (standings)
    return (
      <div data-final-tab="card">
        {/* (The couch's game has no winner among you, and a game in stages says each part's under it.) */}
        {!wg.table.some((r) => r.lives !== undefined) && gl.design.value !== "streak" && !wg.coop && (
          <div className="-mt-1 mb-3">
            <HowTheyWon show={show} wg={wg} gl={gl} />
          </div>
        )}
        {standings}
        {!onceOnly && <YourSeasonPicks show={show} wg={wg} />}
        <div className="mt-4">{again}</div>
      </div>
    );
  // A one-episode game (slice 5): the podium, the episode's line, Play again for the next; no season to draw.
  if (recap)
    return (
      <div data-final-tab="one">
        <Podium podium={champs.podium} onPerson={(id) => drill.open({ kind: "you-them", playerId: id })} />
        <div className="mt-3">{recap}</div>
        <div className="mt-1">{again}</div>
      </div>
    );
  // Alone in a pool (round e3p): no podium of one; how far you lasted, then your picks.
  if (gl.field.length === 1 && gl.you && wg.table.some((r) => r.lives !== undefined)) {
    const me = poolSeat(wg.table[0], Math.max(1, wg.from ?? 1), wg.through);
    return (
      <div data-final-tab="solo">
        <section data-solo-season className="rounded-[14px] bg-card p-3.5">
          <b className="block text-[22px] leading-tight">{lastedWords(me, episodesOf(show) || wg.through).replace(/^./, (c) => c.toUpperCase())}</b>
          <p className="mt-1 text-detail text-muted-foreground">{[standingWords(me), me.best ? `best streak ${me.best}` : null, me.boughtBack != null ? `bought back Ep ${me.boughtBack}` : null].filter(Boolean).join(" · ")}</p>
        </section>
        <YourSeason show={show} wg={wg} gl={gl} />
        <div className="mt-4">{again}</div>
      </div>
    );
  }
  // Alone with a bank (round e3b, R5): no podium of one; what you did with your bank against its start, then the season in points.
  const bankStart = typeof wg.page.facts.bank === "number" ? wg.page.facts.bank : null;
  if (gl.field.length === 1 && gl.you && bankStart != null) {
    const v = gl.you.value;
    return (
      <div data-final-tab="solo">
        <section data-solo-season className="rounded-[14px] bg-card p-3.5">
          <b className="block text-[22px] leading-tight">
            {num(v)} from your {num(bankStart)}
          </b>
          <p className="mt-1 text-detail text-muted-foreground">{v === bankStart ? "Even on the season" : `${v > bankStart ? "Up" : "Down"} ${num(Math.abs(v - bankStart))} on the season`}</p>
        </section>
        <YourSeason show={show} wg={wg} gl={gl} />
        <div className="mt-4">{again}</div>
      </div>
    );
  }
  // Alone (round e3r §5): no podium of one; the season against your best lineup.
  if (gl.field.length === 1 && wg.gameType === "active-roster" && gl.you)
    return (
      <div data-final-tab="solo">
        <SoloSeason show={show} wg={wg} />
        <SeasonBest show={show} wg={wg} gl={gl} champ={champs.list[0] ?? null} />
        <YourSeasonPicks show={show} wg={wg} />
        <div className="mt-4">{again}</div>
      </div>
    );
  return (
    <div data-final-tab>
      <Champion wg={wg}>
        <Podium podium={champs.podium} onPerson={(id) => drill.open({ kind: "you-them", playerId: id })} />
      </Champion>
      <HowTheyWon show={show} wg={wg} gl={gl} />
      {gl.you && <YourSeason show={show} wg={wg} gl={gl} />}
      <SeasonBest show={show} wg={wg} gl={gl} champ={champs.list[0] ?? null} />
      <YourSeasonPicks show={show} wg={wg} />
      <div className="mt-4">{again}</div>
    </div>
  );
}

/** The champion's moment (round e3r §5): the first time you open Final after the finale, the plates rise and the steps fill, once. */
function Champion({ wg, children }: { wg: GameView; children: ReactNode }) {
  const k = `gys.champion.${wg.leagueId}`;
  // Read once, on the phone (the page draws Final from its read, never on the server); marked seen after it's drawn.
  const [on] = useState(() => {
    try {
      return typeof window !== "undefined" && !localStorage.getItem(k);
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(k, "1");
    } catch {
      /* private mode: it plays again next time */
    }
  }, [k]);
  return (
    <div data-champion-moment={on ? "on" : "seen"} className={on ? "nd-champ" : undefined}>
      {children}
    </div>
  );
}

/** How the champion won, one line under the podium for every seat (round e3r §5; E3: "nothing says how the champion won"): the margin,
 *  since when they led, their best night. A points game's; head to head's podium says its final already. */
export function HowTheyWon({ show, wg, gl }: { show: ShowData; wg: GameView; gl: GlanceM }) {
  // Last one standing (round e3p): who lasted, in the pool's own terms.
  if (wg.table.some((r) => r.lives !== undefined)) {
    const seats = [...wg.table].sort((a, b) => a.place - b.place).map((r) => poolSeat(r, Math.max(1, wg.from ?? 1), wg.through));
    const won = howWonWords(seats, wg.over);
    return won ? (
      <p data-how-won className="mx-1 mt-2.5 text-row font-semibold leading-snug">
        {won.line}
      </p>
    ) : null;
  }
  // Episodes won: by how many, and since when nobody has had more.
  if (gl.design.value === "weeks") {
    const w = episodesWon(wg);
    const run = Object.fromEntries(gl.field.map((x) => [x.playerId, w.map((_, i) => w.slice(0, i + 1).reduce((n, y) => n + (y.winners.includes(x.playerId) ? 1 : 0), 0))]));
    const [a, b] = gl.byPlace;
    if (!a || !b || a.value <= b.value) return null;
    // Ahead alone from then on: level on episodes isn't leading (somebody else was 1st on points).
    let led: number | null = null;
    for (let i = w.length - 1; i >= 0 && Object.entries(run).every(([id, c]) => id === a.playerId || c[i] < run[a.playerId][i]); i--) led = w[i].episode;
    return (
      <p data-how-won className="mx-1 mt-2.5 text-row font-semibold leading-snug">
        {`Won by ${plural(a.value - b.value, show.words.episode.toLowerCase())}${led ? (led === wg.through ? " · took 1st in the finale" : led <= Math.max(1, wg.from ?? 1) ? " · led all season" : ` · led since ${epName(show.words, led, "short")}`) : ""}`}
      </p>
    );
  }
  if (["streak", "record", "lines"].includes(gl.design.value) || wg.matchups || wg.coop) return null;
  const rows = [...wg.table].sort((a, b) => a.place - b.place);
  const champ = rows[0];
  if (!champ) return null;
  const tie = rows.filter((r) => r.place === champ.place && r !== champ).map((r) => (r.you ? "you" : r.name.split(" ")[0]));
  // Couch teams win together, by the teams' numbers (lane 8 part 4: "Jordan tied for 1st" of a team that won by 18); level, everyone on the
  // teams that are, never one person tied with their own side.
  const T = wg.teams?.set ? [...wg.teams.teams].sort((a, b) => a.place - b.place) : null;
  if (T && T.length > 1) {
    const names = T.filter((t) => t.place === T[0].place).flatMap((t) => t.members).map((id) => wg.table.find((r) => r.playerId === id)).filter((r) => !!r);
    const by = Math.round((T[0].points - T[1].points) * 10) / 10;
    // Each team after each episode, its people's totals together or averaged as the game counts them.
    const cum = totalsByEpisode(wg);
    const teamAt = Object.fromEntries(T.map((t) => [t.id, Array.from({ length: wg.through }, (_, i) => t.members.reduce((n, id) => n + (cum[id]?.[i] ?? 0), 0) / (wg.teams!.score === "mean" ? Math.max(1, t.members.length) : 1))]));
    const led = ledFrom(teamAt, T[0].id, Array.from({ length: wg.through }, (_, i) => i + 1));
    return (
      <p data-how-won className="mx-1 mt-2.5 text-row font-semibold leading-snug">
        {by > 0 ? `Won by ${plural(by, "point")}${led ? (led === wg.through ? " · took 1st in the finale" : led <= Math.max(1, wg.from ?? 1) ? " · led all season" : ` · led since ${epName(show.words, led, "short")}`) : ""}` : `${andList([...names].sort((a, b) => Number(b.you) - Number(a.you)).map((r) => (r.you ? "You" : firstName(r.name))))} tied for 1st`}
      </p>
    );
  }
  const line = howTheyWon(wg, champ, rows[1] ?? null, { reached: reachedAt(wg)[champ.playerId] ?? null, once: wg.plays.kind === "staged" || (wg.page.questions.length > 0 && wg.page.get === "none" && wg.page.questions.every((q) => q.section === "once")), ep: (n) => epName(show.words, n, "short"), bot: champ.bot, tie: tie.length ? tie : undefined, how: glanceHow(gl, wg), unit: wg.season?.worth ? "worth" : wg.page.facts.bank != null ? "bank" : "points" });
  return (
    <p data-how-won className="mx-1 mt-2.5 text-row font-semibold leading-snug">
      {line}
    </p>
  );
}

/** Solo's Final (round e3r §5): the season total, how much of your best possible lineup you got, and each episode yours against it. */
export function SoloSeason({ show, wg }: { show: ShowData; wg: GameView }) {
  const you = wg.you!;
  const y = bestLineup(you, slotsOf(wg));
  const top = Math.max(1, ...(y?.weeks ?? []).map((w) => Math.max(w.best, w.got)));
  return (
    <section data-solo-season className="rounded-[14px] bg-card p-3.5">
      <p className="type-label text-muted-foreground">Your season · {wg.name}</p>
      <div className="mt-3 flex items-end gap-3">
        <b className="type-num text-[72px] leading-[0.9]">{num(you.total)}</b>
        <span className="pb-1 text-row leading-tight text-muted-foreground">
          pts
          {y && (
            <>
              <br />
              <b className="text-foreground">{y.pct}% of your best lineup</b>
            </>
          )}
        </span>
      </div>
      {y && (
        <>
          <div className="mt-4 flex items-end gap-[3px]" role="img" aria-label={`Each episode, your starters against your best possible lineup: ${y.weeks.map((w) => `${epName(show.words, w.episode, "short")} ${num(w.got)} of ${num(w.best)}`).join(", ")}`}>
            {y.weeks.map((w) => (
              <span key={w.episode} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <span className="relative flex h-[72px] w-full max-w-[18px] items-end">
                  <i className="absolute inset-x-0 bottom-0 rounded-t-[2px] shadow-[inset_0_0_0_1.5px_var(--edge)]" style={{ height: `${Math.round((w.best / top) * 70) + 2}px` }} />
                  <i className={`relative block w-full rounded-t-[2px] ${w.got >= w.best ? "bg-good" : "bg-foreground"}`} style={{ height: `${Math.round((Math.max(0, w.got) / top) * 70) + 2}px` }} />
                </span>
                <small className="text-[10.5px] text-muted-foreground">{w.episode}</small>
              </span>
            ))}
          </div>
          {/* The key, a line a meaning (round e3r check: it broke mid-phrase); the best night is the season's best below, once. */}
          <p className="mt-2 text-detail leading-snug text-muted-foreground">
            <i className="mr-1 inline-block size-2.5 rounded-[2px] bg-foreground align-[-1px]" />
            Your starters · <i className="mr-1 inline-block size-2.5 rounded-[2px] shadow-[inset_0_0_0_1.5px_var(--edge)] align-[-1px]" />
            your best possible lineup
            <br />
            <i className="mr-1 inline-block size-2.5 rounded-[2px] bg-good align-[-1px]" />
            You started your best that night
          </p>
        </>
      )}
    </section>
  );
}

function Podium({ podium, onPerson }: { podium: [number, GPerson[], string][]; onPerson: (id: string) => void }) {
  const [p1, p2, p3] = podium;
  const col = (x: [number, GPerson[], string] | undefined, step: 1 | 2 | 3) => {
    if (!x) return <span />;
    const [place, ps, words] = x;
    const shown = ps.length > 2 ? [...ps.filter((p) => p.you), ...ps.filter((p) => !p.you)].slice(0, 2) : ps;
    const size = step === 1 ? (ps.length > 1 ? 44 : 60) : ps.length > 1 ? 34 : 46;
    // A tie is both faces over one plate, "Tied 1st" (E3's pool review: two names in caps wrapped to three lines); the how line names them.
    const name = ps.length > 1 ? `Tied ${ord(place)}` : ps[0].you ? "You" : ps[0].first;
    return (
      <div data-podium={step} className="flex min-w-0 flex-col items-center justify-end text-center">
        <span className="flex gap-1">
          {shown.map((p) => (
            <button key={p.playerId} type="button" aria-label={p.you ? "You" : p.name} disabled={p.you} onClick={() => onPerson(p.playerId)} className="nd-press">
              <PersonTile id={p.userId ?? p.playerId} name={p.name} size={size} you={p.you} bot={p.bot} />
            </button>
          ))}
        </span>
        {step === 1 ? (
          <b className="type-caption mt-2 rounded-[3px] bg-foreground px-2.5 py-0.5 text-[22px] uppercase text-background">{name}</b>
        ) : (
          <b className="mt-2 block max-w-full text-body leading-tight [overflow-wrap:anywhere]">{name}</b>
        )}
        <small className="mt-0.5 block text-detail text-muted-foreground">{words}</small>
        <span className={`type-num mt-2 grid w-full place-items-center rounded-t-[8px] text-num-lead ${step === 1 ? "chosen h-[84px]" : step === 2 ? "h-[58px] bg-secondary text-muted-foreground" : "h-[40px] bg-secondary text-muted-foreground"}`}>
          {/* A tie's plate already says "Tied 1st": the step its place alone. */}
          {ord(place)}
        </span>
      </div>
    );
  };
  return (
    <section data-podium-panel className="overflow-hidden rounded-[14px] bg-card px-3 pt-5">
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,1fr)] items-end gap-2">
        {col(p2, 2)}
        {col(p1, 1)}
        {col(p3, 3)}
      </div>
    </section>
  );
}

/** Your season as a picture: a points game's running total after each episode (everyone's faint, yours in your colour, the best and worst
 *  nights marked); head to head's points each episode and where your playoff ended; a pool's picks as faces. */
export function YourSeason({ show, wg, gl, who = null, inCard = false }: { show: ShowData; wg: GameView; gl: GlanceM; /** Whose season (a watcher's look-in: the winner's); yours by default. */ who?: GPerson | null; /** Inside the end card (lane 1 part 5): no box of its own. */ inCard?: boolean }) {
  const look = useLook();
  // The line lit on the race graph (a face at a line's end lights it; again, off). At the end the winner's starts lit in their colour:
  // the check's cold read couldn't find it under yours, and a watcher's graph had no line lit at all.
  const [lit, setLit] = useState<string | null>(() => {
    if (!wg.over) return null;
    const top = [...gl.field].sort((a, b) => b.value - a.value)[0];
    return top && !top.you ? (top.userId ?? top.playerId) : null;
  });
  const you = who ?? gl.you!;
  const box = inCard ? "" : "mt-3 rounded-[14px] bg-card p-3.5";
  const whose = you.you ? "Your season" : `${you.first}'s season`;
  const T = wg.through;
  const N = gl.field.length;
  const rows = wg.plays.rows as Record<string, { episode: number; points?: number | null; total?: number | null; pick?: { id: string; correct: boolean | null } | null }[]>;
  const pointsOf = (pid: string) => Array.from({ length: T }, (_, i) => rows[pid]?.find((s) => s.episode === i + 1)?.points ?? 0);
  const mine = pointsOf(you.playerId);
  const best = mine.indexOf(Math.max(...mine));
  const worst = mine.indexOf(Math.min(...mine));
  // (A game that ended before the season did, a race won or the last one left, ended in that episode: never "the finale".)
  const finale = T >= (episodesOf(show) || T);
  const epW = (i: number) => (i + 1 === T && wg.over && finale ? "the finale" : epName(show.words, i + 1, "short"));
  const head = (b: ReactNode, line?: ReactNode) => (
    <>
      <b className="type-head block">{b}</b>
      {line && <p className="mt-1 text-detail text-muted-foreground">{line}</p>}
    </>
  );
  // A market's season is what the team was worth, never its points (lane 8 part 4).
  if (wg.season?.worth) {
    const w = wg.season.worth.seats[you.playerId] ?? [];
    const hi = w.indexOf(Math.max(...w));
    return (
      <section data-your-season className={box}>
        {head(`${whose} · ${placeWords(you)}`, w.length ? `$${num(w.at(-1)!)} at the end · highest $${num(w[hi])}, ${epName(show.words, wg.season.worth.episodes[hi], "short")}` : undefined)}
        <div className="-mx-3.5">
          <WorthChart show={show} wg={wg} gl={gl} />
        </div>
      </section>
    );
  }
  if (gl.design.value === "streak") {
    const picks = you.picks.filter((k) => k.correct !== null).slice(inCard ? -14 : -12);
    // Last one standing (round e3p): your exit and how far you lasted first, then right picks and the best streak.
    const row = wg.table.find((r) => r.playerId === you.playerId);
    const me = row && row.lives !== undefined ? poolSeat(row, Math.max(1, wg.from ?? 1), wg.through) : null;
    const of = episodesOf(show) || T;
    return (
      <section data-your-season className={box}>
        {me
          ? head(N > 1 ? `${whose} · ${standingWords(me)} · lasted ${me.lasted} of ${of}` : `Your picks`, [me.made ? `right on ${me.right} of ${me.made} picks` : null, me.best ? `best streak ${me.best}` : null, me.boughtBack != null ? `bought back Ep ${me.boughtBack}` : null].filter(Boolean).join(" · "))
          : head(`${whose} · ${placeWords(you)} · ${num(you.value)} in a row`, `${you.you ? "Your" : `${you.first}'s`} picks · ${you.picks.filter((k) => k.correct).length} of ${you.you ? "your" : "their"} ${you.picks.length} stayed`)}
        <div className="mt-2.5 grid gap-1" style={{ gridTemplateColumns: `repeat(${inCard ? 7 : Math.max(6, Math.min(12, picks.length))}, minmax(0,1fr))`, ...(inCard ? { gap: 8 } : {}) }}>
          {picks.map((k) => {
            const c = castOf(wg, k.castawayId);
            return (
              <span key={k.episode} role="img" aria-label={`${epName(show.words, k.episode, "long")}: ${c ? `${c.name}, ${k.correct ? (k.leftAnyway ? "safe" : "stayed") : "went home"}` : "no pick"}`} className="relative">
                {c ? (
                  <Face src={c.photo ?? null} name={c.name} className="aspect-square w-full rounded-[6px]" />
                ) : (
                  <span data-no-pick className="grid aspect-square w-full place-items-center rounded-[6px] bg-secondary text-center text-[9.5px] font-bold uppercase leading-tight text-muted-foreground">no pick</span>
                )}
                <i className={`absolute -bottom-1 -right-1 grid size-4 place-items-center rounded-full text-[10px] font-black not-italic ${k.correct ? "bg-good text-good-foreground" : "bg-live text-white"}`}>{k.correct ? "✓" : "✕"}</i>
              </span>
            );
          })}
        </div>
      </section>
    );
  }
  if (gl.design.value === "record") {
    const top = Math.max(1, ...mine.map((v) => Math.max(0, v)));
    const bot = Math.max(1, ...mine.map((v) => Math.max(0, -v)));
    return (
      <section data-your-season className={box}>
        {head(`${whose} · ${placeWords(you)} · ${rec(you.record)}`, you.you ? exitOf(wg, gl) : null)}
        <div className="mt-3 flex items-stretch gap-[3px]" role="img" aria-label={`Your points each episode: ${mine.map(signed).join(", ")}`}>
          {mine.map((p, i) => (
            <span key={i} className="flex min-w-0 flex-1 flex-col items-center">
              <span className="flex h-10 w-full items-end justify-center">{p > 0 && <i className="block w-full max-w-[14px] rounded-t-[2px] bg-foreground" style={{ height: `${Math.round((p / top) * 38) + 2}px` }} />}</span>
              <span className="flex h-4 w-full items-start justify-center border-t border-edge">{p < 0 && <i className="block w-full max-w-[14px] rounded-b-[2px] bg-muted-foreground" style={{ height: `${Math.round((-p / bot) * 14) + 2}px` }} />}</span>
              <small className="text-[10.5px] text-muted-foreground">{i + 1}</small>
            </span>
          ))}
        </div>
        <p className="mt-1.5 text-detail text-muted-foreground">
          Your points each episode · best {epW(best)}, {signed(mine[best])} · worst {epW(worst)}, {signed(mine[worst])}
        </p>
      </section>
    );
  }
  // A points game (the user, 2026-12-11: "When points decide a winner the graph should show points"): everyone's running total after
  // each episode on a points axis, yours drawn over theirs, the best and worst nights marked. A bank's lines start at its start (the
  // table's total less the episodes' running total: 500 for a bank, 0 for a game that starts from nothing), drawn as a dashed line.
  const run = gl.field.map((p) => Array.from({ length: T }, (_, i) => rows[p.playerId]?.find((s) => s.episode === i + 1)?.total ?? 0));
  const startOf = gl.field.map((p, pi) => (wg.table.find((r) => r.playerId === p.playerId)?.total ?? run[pi][T - 1] ?? 0) - (run[pi][T - 1] ?? 0));
  // A secret role's points come at the end, so they're on the last episode, never under the whole season ("1st going into the finale" of
  // someone it lifted there).
  const late = !!wg.roles;
  const cum = run.map((c, pi) => (late ? [0, ...c.map((v, i) => (i === c.length - 1 ? v + startOf[pi] : v))] : [startOf[pi], ...c.map((v) => v + startOf[pi])]));
  const placeAt = (pi: number, e: number) => 1 + cum.filter((c, qi) => qi !== pi && c[e + 1] > cum[pi][e + 1]).length;
  const all = cum.flat();
  // The axis starts where the season did (the review of 2026-12-12: a bank's ran from 0, so 500 to 660 sat in the top of an empty
  // plot): a game that starts from something (a bank) from its lowest point, one that starts from nothing from 0.
  const hi = Math.max(...all), lo = startOf.some((v) => v > 0) ? Math.min(...all) : Math.min(0, ...all);
  const W = 326, H = 136, L = 46, R = 50, Tp = 10, B = 22;
  const x = (e: number) => L + (e * (W - L - R)) / Math.max(1, T);
  const y = (v: number) => Tp + ((hi - v) * (H - Tp - B)) / Math.max(1, hi - lo);
  const yi = gl.field.indexOf(you);
  const line = (pi: number) => cum[pi].map((v, e) => `${x(e).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const start = late ? 0 : startOf[yi];
  const endV = cum[yi][T];
  const before = T > 1 && N > 1 ? placeAt(yi, T - 2) : null;
  const end = placeAt(yi, T - 1);
  // A line for every seat (round e3r §5): a winner who led said too; alone, the season against where it started.
  const since = N > 1 && end === 1 ? ledSince(wg, you.playerId) : null;
  const story =
    N === 1
      ? start
        ? `${num(start)} to start · ${num(endV)} at the end`
        : "Your points after each episode"
      : before !== null && before !== end
        ? `${ord(before)} going into ${finale ? "the finale" : epName(show.words, T, "short")} · ${end > before ? "it dropped" : "it lifted"} ${you.you ? "you" : "them"} to ${ord(end)}`
        : since != null && since > 1
          ? `Led from ${epName(show.words, since, "short")} to the end`
          : since === 1
            ? "Led from the first episode to the end"
            : before !== null
              ? `${ord(before)} going into ${finale ? "the finale" : epName(show.words, T, "short")} · still ${ord(end)} at the end`
              : "Your points after each episode";
  const colour = look.colour(you.userId ?? you.playerId);
  const banked = typeof wg.page.facts.bank === "number";
  // In what the game counts: a season of calls or lines never turns into points at the end.
  const unit = gl.design.value === "calls" ? "calls" : gl.design.value === "lines" ? "lines" : "points";
  const counted = unit === "calls" ? "Right calls" : unit === "lines" ? "Lines" : "Points";
  // A bank no night moved (a seat that never bet): no best or worst night to mark on its line.
  const flat = banked && mine.every((v) => !v);
  return (
    <section data-your-season className={box}>
      {head(N === 1 ? `${whose} · ${banked ? `bank ${Math.round(you.value).toLocaleString("en-US")}` : amountOf(you.value, unit)}` : `${whose} · ${placeWords(you)} of ${N} · ${banked ? `bank ${Math.round(you.value).toLocaleString("en-US")}` : amountOf(you.value, unit)}`, story)}
      {/* Everyone's line behind yours (the user, 2026-12-20: "having some faded lines of other players ... could help the user track
          there strength and compare at the same time"): the sports lane's race graph, one component for both sides (decisions.md "Lane
          1, part 6"): yours the white line, the field grey, the leader a step stronger, a line's end its face and total, a face lighting
          its line, ties spread, a band from 9. Only what the viewer has seen (wg is their copy). A bank keeps its own line: its axis
          starts at the bank, the race graph's at 0. */}
      {!banked ? (
        <RaceChart
          race={seasonRace(
            gl.field.map((p) => ({ id: p.userId ?? p.playerId, name: p.you ? "You" : p.first, you: p.you })),
            Object.fromEntries(gl.field.map((p, pi) => [p.userId ?? p.playerId, cum[pi].slice(1)])),
            (i) => epName(show.words, i, "short"),
          )}
          caption={`${counted} after each episode`}
          unit={counted}
          xLabels={Array.from({ length: T }, (_, i) => (i === 0 || i === T - 1 || (i % 4 === 0 && T - 1 - i >= 2) ? epName(show.words, i + 1, "short") : null))}
          lit={lit}
          onLit={setLit}
        />
      ) : (
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Your points after each episode: ${cum[yi].slice(1).map((v) => num(v)).join(", ")}`} className="mt-2 text-badge" data-season-graph="points">
        {[...new Set([hi, lo, ...(start && Math.abs(y(start) - y(hi)) > 12 && Math.abs(y(start) - y(lo)) > 12 ? [start] : [])])].map((v) => (
          <text key={v} x={L - 8} y={y(v) + 4} textAnchor="end" className="fill-muted-foreground">
            {num(Math.round(v))}
          </text>
        ))}
        {start ? <line x1={x(0)} x2={x(T)} y1={y(start)} y2={y(start)} stroke="var(--muted-foreground)" strokeOpacity={0.5} strokeDasharray="3 4" /> : null}
        {Array.from({ length: T }, (_, e) => (
          <text key={e} x={x(e + 1)} y={H - 4} textAnchor="middle" className="fill-muted-foreground">
            {e + 1}
          </text>
        ))}
        {gl.field.map((p, pi) => (pi === yi ? null : <polyline key={p.playerId} points={line(pi)} fill="none" stroke="var(--edge)" strokeWidth={1.2} strokeOpacity={0.45} />))}
        <polyline points={line(yi)} fill="none" stroke={colour} strokeWidth={3} strokeLinejoin="round" />
        {cum[yi].slice(1).map((v, e) => (
          <circle key={e} cx={x(e + 1)} cy={y(v)} r={!flat && (e === best || e === worst) ? 5.5 : 3} fill={flat ? colour : e === best ? "var(--good)" : e === worst ? "var(--card)" : colour} stroke={!flat && e === worst && e !== best ? "var(--muted-foreground)" : "var(--card)"} strokeWidth={!flat && (e === best || e === worst) ? 2 : 0} />
        ))}
        <text x={x(T) + 8} y={y(endV) + 4} className="fill-foreground font-extrabold">
          {num(Math.round(endV))}
        </text>
      </svg>
      )}
      {/* A seat that never moved its bank (it never bet, or every night came to nothing) has no best or worst night to mark. */}
      {flat ? (
        <p data-season-flat className="mt-1 text-detail text-muted-foreground">
          No night moved your bank: it stayed on {num(endV)}
        </p>
      ) : (
      <p className="mt-1 text-detail text-muted-foreground">
        <i className="mr-1 inline-block size-2.5 rounded-full bg-good align-[-1px]" />
        Best night {epW(best)}, {signed(mine[best])} · {/* The worst night a hollow ring: a low score isn't going home (red is for leaving). */}
        <i className="mr-1 inline-block size-2.5 rounded-full shadow-[inset_0_0_0_2px_var(--muted-foreground)] align-[-1px]" />
        worst {epW(worst)}, {signed(mine[worst])}
      </p>
      )}
    </section>
  );
}

/** Where your playoff ended (head to head): the game you lost, or that you never got in. */
function exitOf(wg: GameView, gl: GlanceM): string {
  const po = wg.matchups?.playoffs as { teams: number; seeds: string[]; bracket: { games: { a: string; b: string; aPoints: number | null; bPoints: number | null; winner: string | null }[] }[] } | null | undefined;
  const you = gl.you;
  if (!po || !you) return "";
  const name = (id: string) => gl.field.find((p) => p.playerId === id)?.first ?? "someone";
  const bestW = Math.max(...gl.field.map((p) => p.record?.wins ?? 0));
  const bestRec = you.record?.wins === bestW ? "The best record · " : "";
  if (!po.seeds.includes(you.playerId)) return `Missed the playoffs (the top ${po.teams})`;
  for (const [ri, r] of po.bracket.entries())
    for (const g of r.games)
      if ((g.a === you.playerId || g.b === you.playerId) && g.winner && g.winner !== you.playerId) {
        const them = g.a === you.playerId ? g.b : g.a;
        const mine = g.a === you.playerId ? g.aPoints : g.bPoints;
        const theirs = g.a === you.playerId ? g.bPoints : g.aPoints;
        return `${bestRec}${ri === po.bracket.length - 1 ? "lost the final" : "out in the semifinal"} to ${name(them)}, ${num(mine ?? 0)} to ${num(theirs ?? 0)}${mine === theirs ? ` · ${name(them)} had the ${LEVEL_WORDS}` : ""}`.replace(/^./, (c) => c.toUpperCase());
      }
  return "Won the final";
}

/** The season's best, three at most: the best night, the best call (the season picks settled), who carried the winner. */
export function SeasonBest({ show, wg, gl, champ, inCard = false, lean = false }: { show: ShowData; wg: GameView; gl: GlanceM; champ: GPerson | null; inCard?: boolean; /** Under the season's line, which has said the best nights (the Games tab's card): no title, and never the best night again. */ lean?: boolean }) {
  const seasonId = show.header?.seasonId ?? "";
  const q = useGameQuestions(seasonId, wg.leagueId, null, true);
  const out: [string, string, string][] = [];
  let bn: { p: GPerson; ep: number; total: number } | null = null;
  for (const p of gl.field) for (const w of p.row.weeks ?? []) if (!bn || w.total > bn.total) bn = { p, ep: w.episode, total: w.total };
  if (bn && bn.total > 0 && !lean) out.push(["good", "Best night", `${bn.p.you ? "Your" : `${bn.p.first}'s`} ${epName(show.words, bn.ep, "short")}: ${signed(bn.total)}`]);
  const settled = (q.data?.questions ?? []).filter((x) => x.asked === "once" && x.verdict?.state === "known" && (x.answer === "person" || x.answer === "group" || x.answer === "order"));
  const calls = settled.flatMap((x) => (x.people ?? []).filter((p) => (p.earned ?? 0) > 0).map((p) => ({ x, p }))).sort((a, b) => (b.p.earned ?? 0) - (a.p.earned ?? 0));
  if (calls[0]) {
    const { x, p } = calls[0];
    const right = new Set(rightOf(x.verdict));
    const ans = ([] as unknown[]).concat(p.answer).filter((a): a is string => typeof a === "string");
    const who = p.you ? "You" : firstName(p.name);
    out.push(["", "Best call", (x.pick ?? 1) === 1 ? `${who} called it: ${firstName(castOf(wg, ans[0])?.name)} wins (${signed(p.earned ?? 0)})` : `${who} named ${ans.filter((a) => right.has(a)).length} of ${x.ask.toLowerCase().replace(/^who (makes|is in|are in|reaches) /, "").replace(/\?$/, "")} (${signed(p.earned ?? 0)})`]);
  }
  if (champ && gl.design.value !== "streak") {
    const by = new Map<string, number>();
    for (const w of champ.row.weeks ?? []) for (const s of w.started ?? []) by.set(s.id, (by.get(s.id) ?? 0) + (s.points ?? 0));
    const top = [...by.entries()].sort((a, b) => b[1] - a[1])[0];
    if (top && top[1] > 0) out.push(["", "Carried", `${firstName(castOf(wg, top[0])?.name)} scored ${num(top[1])} of ${champ.you ? "your" : `${champ.first}'s`} ${num(champ.total)}`]);
  }
  if (!out.length) return null;
  return (
    <section data-season-best className={inCard ? "" : "mt-5"}>
      {/* The end card's third card titles itself as its siblings do (a card title); in the Final tab it's a group's label. */}
      {!lean && <h2 className={inCard ? "type-head mb-2.5" : "type-label mb-2 text-muted-foreground"}>The season&apos;s best</h2>}
      {out.slice(0, 3).map(([tone, tag, text]) => (
        <p key={tag} className="mb-2 flex items-baseline gap-2.5 text-row">
          <span className={`flex-none rounded-[4px] px-2 py-0.5 text-[11.5px] font-extrabold uppercase tracking-[0.06em] ${tone === "good" ? "bg-good/20 text-good" : "bg-secondary text-muted-foreground"}`}>{tag}</span>
          <span className="min-w-0">{text}</span>
        </p>
      ))}
    </section>
  );
}

/** Your season picks, settled: "Who wins? You said Lewis: out Ep 6", "Final three: none right". */
export function YourSeasonPicks({ show, wg }: { show: ShowData; wg: GameView }) {
  const q = useGameQuestions(show.header?.seasonId ?? "", wg.leagueId, null, true);
  // Settled, yours or not: a call you never made is said too ("No call · Aubry won": round e3o, the Forgetter's Final said nothing).
  // The boot order (an order question) is Your answers' slots (lane 7 part 9), never a paragraph of names here.
  const settled = (q.data?.questions ?? []).filter((x) => x.asked === "once" && x.verdict?.state === "known" && x.answer !== "order");
  if (!settled.length) return null;
  const champ = wg.cast.find((c) => c.won);
  const finalists = new Set(rightOf(settled.find((x) => (x.pick ?? 1) > 1)?.verdict));
  return (
    <section data-season-picks className="mt-4">
      <p className="mb-1.5 type-label text-muted-foreground">Your season picks</p>
      {settled.map((x) => {
        const ids = ([] as unknown[]).concat(x.mine).filter((a): a is string => typeof a === "string");
        const right = new Set(rightOf(x.verdict));
        const me = (x.people ?? []).find((p) => p.you);
        const pts = me?.earned ?? 0;
        let words: string;
        if (ids.length && x.answer !== "person" && x.answer !== "group") {
          // An over or under, a yes or no: your answer and what it came to ("You said over 6.5 · right, it was 11: over · +2").
          const faces = new Map((q.data?.cast ?? []).map((c) => [c.id, c]));
          const came = verdictWords(x, q.data!, faces);
          words = `You said ${answerWords(x, x.mine, faces).toLowerCase()} · ${me?.right ? "right" : "wrong"}, ${came.charAt(0).toLowerCase()}${came.slice(1)}${pts ? ` · ${signed(pts)}` : ""}`;
        } else if (!ids.length) {
          words = champ && x.answer === "person" ? `No call · ${firstName(champ.name)} won` : "No answer";
        } else if ((x.pick ?? 1) === 1) {
          const c = castOf(wg, ids[0]);
          // A finalist by their finish, never "out Ep 13" (round e3o: the runner-up read as knocked out).
          const how = right.has(ids[0])
            ? null
            : finalists.has(ids[0])
              ? "made the final three"
              : c?.place && c.out === Math.max(...wg.cast.map((y) => y.out ?? 0))
                ? `finished ${ord(c.place)}`
                : c?.out
                  ? `out ${epName(show.words, c.out, "short")}`
                  : "not it";
          words = how === null ? `You called it: ${firstName(c?.name)} · ${signed(pts)}` : `You said ${firstName(c?.name)} · ${how}${champ ? ` · ${firstName(champ.name)} won` : ""}`;
        } else {
          const hit = ids.filter((i) => right.has(i)).length;
          words = `${andList(ids.map((i) => firstName(castOf(wg, i)?.name)))}: ${hit ? `${hit} right, ${signed(pts)}` : "none right"}`;
        }
        return (
          <p key={x.id} className="mb-1 text-row">
            <b>{x.ask}</b> <span className="text-muted-foreground">{words}</span>
          </p>
        );
      })}
    </section>
  );
}

// ---------- a waiver window: the block on My team, the claim sheet, the run's sheet ----------

/**
 * When a claim plays, in episodes, the one sentence the game page and Waivers both say (round e3r check: Waivers said "in for Ep 12"
 * for castaways who went home in Ep 12 while the game page said Ep 13). At your own pace: your next lineup, open until you start
 * watching it. Together: the next to air if claims run before it, else the one after (missing the next). Past the finale, never.
 */
export function claimPlays(show: ShowData, leagueId: string, due: string | null | undefined): string | null {
  const g = show.play?.find((x) => x.leagueId === leagueId);
  const up = show.upNext;
  const last = episodesOf(show);
  const own = !!g?.ownPace;
  const n = own && g?.lineup ? g.lineup.episode : up?.airAt && due ? (Date.parse(due) < Date.parse(up.airAt) ? up.number : up.number + 1) : null;
  if (n == null) return null;
  if (last > 0 && n > last) return "after the finale: no more episodes";
  return !own && up && n > up.number ? `misses Ep ${up.number}, in for Ep ${n}` : `in for Ep ${n}`;
}

const andNames = (xs: string[]) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

const ordW = (n: number) => ["1st", "2nd", "3rd"][n - 1] ?? `${n}th`;

/** The waiver block (the lifecycle's section 1, "A waiver window"): above the lineup while a window is open, one of three states, one
 *  line and one action each. Owed: who went home, "Replace <name>" (the chyron) and the safety line; claimed: "Your claim's in" and
 *  Change; run: "You got Maggie" and everyone's moves. Null when the window has nothing of yours to say. */
export function WaiverBlock(props: { show: ShowData; wg: GameView; wk: WaiverWeek; onClaim: () => void; onRun: () => void }) {
  // Every Reveal asks first (the user, 2026-12-18): its Seen Ep N asks as the airing reveal's does, and its Yes plays the reveal on
  // Tonight: the game's own page has no reveal of its own to open (the final review, finding 2: it only put ?page=reveal on its address).
  const revealAsk = useRevealAsk(props.show);
  return (
    <>
      <WaiverBlockIn {...props} reveal={(n) => revealAsk.ask(n)} />
      {revealAsk.node}
    </>
  );
}

function WaiverBlockIn({ show, wg, wk, onClaim, onRun, reveal }: { show: ShowData; wg: GameView; wk: WaiverWeek; onClaim: () => void; onRun: () => void; reveal: (n: number) => void }) {
  const seasonId = show.header?.seasonId ?? "";
  const ep = (n: number) => epName(show.words, n, "short");
  const when = (iso: string | null | undefined) => (iso ? lockTime(Date.parse(iso)) : null);
  const faceOf = (id: string) => wk.team.find((f) => f.id === id) ?? wk.free.find((f) => f.id === id) ?? null;
  const box = (tone: "due" | "good" | "calm", kids: ReactNode, data: string) => (
    <section data-waiver-block={data} className={`mb-3 rounded-[14px] bg-card p-3.5 ${tone === "good" ? "shadow-[inset_0_0_0_2px_var(--good)]" : "shadow-[inset_0_0_0_1.5px_var(--edge)]"}`}>
      {kids}
    </section>
  );
  const head = (f: { photo: string | null; name: string } | null, title: string, line: string, grey = false) => (
    <div className="flex items-center gap-2.5">
      {f && <Face src={f.photo} name={f.name} out={grey} className={`size-11 flex-none rounded-[8px] ${grey ? "grayscale" : ""}`} />}
      <span className="min-w-0">
        <b className="type-head block">{title}</b>
        <small className="text-detail text-muted-foreground">{line}</small>
      </span>
    </div>
  );
  const swaps =
    wk.stage === "open" && wk.swapsLeft > 0 ? (
      <NavLink href={`${paths.showPage(seasonId, "waivers")}?game=${wg.leagueId}`} data-waiver-swap className="nd-press mt-3 flex min-h-11 items-center gap-2.5 border-t border-border pt-2.5 text-body-small font-semibold text-muted-foreground">
        <ArrowLeftRight className="size-4 flex-none" aria-hidden />
        <span className="min-w-0 flex-1">Optional · {plural(wk.swapsLeft, "add/drop", "add/drops")}: one of yours dropped for a free castaway</span>
        <ChevronRight className="size-4 flex-none" aria-hidden />
      </NavLink>
    ) : null;
  // A missed week (round e3m): said once you've seen its episode, what ran and that nothing came in; the open move follows it. A
  // swap window you let pass is said the same way until the next one opens (the user, 2026-12-10: a full team, alerted it could swap).
  const swapWord = (n: number) => (n === 1 ? "add/drop" : `${n} add/drops`);
  const nextWin = wk.nextWindow ? `next window after ${ep(wk.nextWindow)}` : "no more windows on the schedule";
  const missedWin = wk.missedWindow && !wk.window ? `${ep(wk.missedWindow.episode)}'s add/drop window closed: you didn't use your ${swapWord(wk.missedWindow.swaps)} · ${nextWin}` : null;
  const missedLines = (
    <>
      {wk.missed && <p data-waiver-missed={wk.missed.episode}>{ep(wk.missed.episode)}&apos;s waivers ran without a claim from you: no one came in</p>}
      {missedWin && <p data-waiver-missed-window={wk.missedWindow!.episode}>{missedWin}</p>}
    </>
  );
  // Above an open move, a hairline parts it from the move's headline; alone, it's the card.
  const missed = wk.missed || missedWin ? <div className="mb-3 border-b border-border pb-2.5 text-detail leading-snug text-muted-foreground">{missedLines}</div> : null;
  const missedAlone = wk.missed || missedWin ? box("calm", <div className="text-detail leading-snug text-muted-foreground">{missedLines}</div>, "missed") : null;
  // A swap window open, nothing owed (round e3m): optional, so ink and calm, but named with its close, behind too.
  const windowCard = (behind: number | null) =>
    wk.window && wk.closes
      ? box(
          "calm",
          <>
            {missed}
            <b data-waiver-window={wk.window.swaps} className="type-head block">
              Waivers open until <span className="whitespace-nowrap">{when(wk.closes)}</span>
            </b>
            <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">
              {behind
                ? `Optional: up to ${swapWord(wk.window.swaps)} · ${wk.revealFirst! > behind ? `catch up to ${ep(wk.revealFirst!)}` : `watch ${ep(wk.revealFirst!)}`} first: who's free depends on it`
                : `You may swap ${wk.window.left ?? wk.window.swaps} ${(wk.window.left ?? wk.window.swaps) === 1 ? "player" : "players"} for anyone free · optional`}
            </small>
            {behind ? (
              <button type="button" data-waiver-reveal={behind} onClick={() => reveal(behind)} className="nd-press mt-3 flex h-[46px] w-full items-center justify-center rounded-[10px] bg-secondary text-body font-extrabold">
                Seen {ep(behind)}
              </button>
            ) : (
              <NavLink href={`${paths.showPage(seasonId, "waivers")}?game=${wg.leagueId}`} data-waiver-swaps className="nd-press mt-3 flex h-[46px] w-full items-center justify-center rounded-[10px] bg-secondary text-body font-extrabold">
                See who&apos;s free
              </NavLink>
            )}
          </>,
          "window"
        )
      : null;
  // Behind (round e3m): the week's time is everyone's (the schedule sets it), and what you're owed is said as far as your own mark
  // shows it. The reveal is the way in; its button stays ink (the screen's yellow is the lineup's or the strip's).
  if (wk.revealFirst) {
    const next = Math.min(wk.revealFirst, wg.through + 1);
    if (wk.closes && !wk.soFar && wk.window) return windowCard(next);
    // Nothing owed so far and no window: only what you let pass (you've seen it), quietly.
    if (!wk.closes || !wk.soFar) return missedAlone;
    return box(
      "calm",
      <>
        {missed}
        <b data-waiver-so-far={wk.soFar} className="type-head block">
          {plural(wk.soFar, "spot")} to fill so far
        </b>
        <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">
          Waivers run <b className="font-bold text-foreground">{when(wk.closes)}</b> · {wk.revealFirst > next ? `catch up to ${ep(wk.revealFirst)}` : `watch ${ep(wk.revealFirst)}`} first: who went home decides who&apos;s free
          {wk.window ? ` · an add/drop window too: up to ${swapWord(wk.window.swaps)}` : ""}
        </small>
        <button type="button" data-waiver-reveal={next} onClick={() => reveal(next)} className="nd-press mt-3 flex h-[46px] w-full items-center justify-center rounded-[10px] bg-secondary text-body font-extrabold">
          Seen {ep(next)}
        </button>
        <p className="mt-2 text-detail leading-snug text-muted-foreground">{wk.fallback ? "No claim by then? You get the free castaway with the most points." : wk.soFar > 1 ? "No claim by then? The spots stay empty." : "No claim by then? The spot stays empty."}</p>
      </>,
      "behind"
    );
  }
  // The run: what you got, and free agency after it.
  const mine = wk.stage === "processed" ? (wk.run?.moves ?? []).filter((m) => m.you && m.add) : [];
  if (wk.stage === "processed" && wk.run) {
    const m = mine[0];
    return box(
      "good",
      <>
        {m ? head(m.add, `You got ${firstName(m.add!.name)}`, `${m.choice && m.choice > 1 ? `Your ${ordW(m.choice)} choice` : "Your 1st choice"}${m.drop ? `, for ${firstName(m.drop.name)}` : ""} · on your bench`) : head(null, "Waivers ran", "Nothing of yours changed")}
        {wk.freeAgency && wk.period?.until && <p className="mt-2.5 text-detail text-muted-foreground">Free agency until {when(wk.period.until)}: first come, first served</p>}
        <button type="button" data-waiver-run onClick={onRun} className="nd-press mt-2.5 flex min-h-11 w-full items-center justify-between border-t border-border pt-2.5 text-left text-[14.5px] font-semibold text-muted-foreground">
          Everyone&apos;s moves after {ep(wk.run.episode)}
          <ChevronRight className="size-4" aria-hidden />
        </button>
      </>,
      "run"
    );
  }
  if (wk.stage !== "open") return null;
  const dropId = wk.replace[0] ?? null;
  const out = dropId ? faceOf(dropId) : null;
  if (!out) {
    if (wk.window?.left) return windowCard(null);
    if (swaps) return box("calm", <><b className="block text-body">Waivers are open{wk.period?.due ? ` until ${when(wk.period.due)}` : ""}</b>{swaps}</>, "open");
    // Nothing to do this week, but a window you let pass: said once, quietly, with when the next opens.
    return missedAlone;
  }
  if (wk.nobodyFree) return box("calm", head(out, `${firstName(out.name)} went home in ${ep(out.out ?? wg.through)}`, "Nobody's free to come in: everyone still in is on a team", true), "nobody");
  const claim = wk.spots.find((x) => x.dropId === dropId)?.addIds ?? [];
  const pos = wk.order.findIndex((o) => o.you) + 1;
  const plays = claimPlays(show, wg.leagueId, wk.period?.due);
  const safety = [wk.period?.due ? `Choose by ${when(wk.period.due)}${plays ? ` · ${plays}` : ""}` : null, !wk.shared && pos > 0 ? `you choose ${ordW(pos)} of ${wk.order.length}` : null].filter(Boolean).join(" · ");
  // Every replacement owed, by name (E3: the card named one of three while the sheet named all three).
  const owed = wk.replace.map(faceOf).filter((f): f is NonNullable<typeof f> => !!f);
  // One yellow a screen (round e3r check): a lineup with a spot the bench can fill now leads, so this button is the quiet one then.
  const L = wg.lineup;
  const fillNow = !!L && !L.locked && L.starters.length < Math.min(L.slots, L.roster.filter((id) => !wg.cast.find((c) => c.id === id)?.left).length);
  const btn = fillNow ? "bg-secondary text-foreground" : "bg-chyron text-chyron-foreground";
  if (claim.length) {
    const names = claim.map((id) => firstName(faceOf(id)?.name));
    return box(
      "calm",
      <>
        <div className="flex items-center gap-2.5">
          <span className="flex -space-x-2">
            {claim.slice(0, 3).map((id) => (
              <Face key={id} src={faceOf(id)?.photo ?? null} name={faceOf(id)?.name} className="size-10 rounded-[8px] ring-2 ring-card" />
            ))}
          </span>
          <span className="min-w-0 flex-1">
            <b className="block text-body leading-tight">Your claim&apos;s in: {names.join(", then ")}</b>
            <small className="text-detail text-muted-foreground">For {firstName(out.name)}{wk.period?.due ? ` · yours to change until ${when(wk.period.due)}` : ""}</small>
          </span>
          <button type="button" data-waiver-change onClick={onClaim} className="nd-press h-9 flex-none rounded-full bg-secondary px-3.5 text-body-small font-extrabold">
            Change
          </button>
        </div>
        {swaps}
      </>,
      "claimed"
    );
  }
  // Only when short (round e3m): the move is spots to fill, said with who left most recently and how many still start; the engine
  // pairs a claim with the oldest exits, but naming Ana (out in Ep 2) read as news while Thien had just gone.
  const L2 = wg.lineup;
  const stillIn = L2 ? L2.roster.filter((id) => !wg.cast.find((c) => c.id === id)?.left).length : null;
  const latest = [...wk.team].filter((f) => f.out != null).sort((a, b) => (b.out ?? 0) - (a.out ?? 0)).slice(0, Math.min(3, owed.length));
  const stays = owed.length > 1 ? "The spots stay empty." : "The spot stays empty.";
  // Who comes in with no claim, named as the waivers page names them (lane 3 part 5: "the free castaway with the most points" read
  // oddly in a game counted in dollars): today's free castaway with the most points, the one the fallback would take now.
  const comesIn = [...wk.free].sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))[0] ?? null;
  const safetyLine = (
    <p className="mt-2.5 text-detail leading-snug text-muted-foreground">
      {safety}
      {`${safety ? ". " : ""}No claim by then? ${wk.fallback ? (comesIn ? `${firstName(comesIn.name)} comes in.` : "You get the free castaway with the most points.") : stays}`}
    </p>
  );
  if (wk.spotsRule)
    return box(
      "due",
      <>
        {missed}
        <div className="flex items-center gap-2.5">
          <span className="flex flex-none -space-x-2.5">
            {latest.map((f) => (
              <Face key={f.id} src={f.photo} name={f.name} out className="size-11 rounded-[8px] ring-2 ring-card grayscale" />
            ))}
          </span>
          <span className="min-w-0">
            <b data-waiver-owed={owed.length} className="type-head block">
              {plural(owed.length, "spot")} to fill
            </b>
            <small className="text-detail text-muted-foreground">{L2 && stillIn != null ? `You're down to ${stillIn} of ${L2.slots} starters` : `${andNames(latest.map((f) => firstName(f.name)))} went home`}</small>
          </span>
        </div>
        {owed.length > 1 ? (
          <NavLink href={`${paths.showPage(seasonId, "waivers")}?game=${wg.leagueId}`} data-waiver-claim className={`nd-press mt-3 flex h-[50px] w-full items-center justify-center rounded-[10px] text-row font-bold ${btn}`}>
            Fill {owed.length} spots
          </NavLink>
        ) : (
          <button type="button" data-waiver-claim onClick={onClaim} className={`nd-press mt-3 flex h-[50px] w-full items-center justify-center rounded-[10px] text-row font-bold ${btn}`}>
            Fill the spot
          </button>
        )}
        {safetyLine}
        {swaps}
      </>,
      "owed"
    );
  return box(
    "due",
    <>
      {missed}
      {owed.length > 1 ? (
        <div className="flex items-center gap-2.5">
          <span className="flex flex-none -space-x-2.5">
            {owed.slice(0, 3).map((f) => (
              <Face key={f.id} src={f.photo} name={f.name} out className="size-11 rounded-[8px] ring-2 ring-card grayscale" />
            ))}
          </span>
          <span className="min-w-0">
            <b data-waiver-owed={owed.length} className="type-head block">{owed.length} owed · {andNames(owed.map((f) => firstName(f.name)))}</b>
            <small className="text-detail text-muted-foreground">
              {new Set(owed.map((f) => f.out)).size === 1 ? `${owed.length === 2 ? "Both" : "All"} went home in ${ep(owed[0].out ?? wg.through)}` : owed.map((f) => `${firstName(f.name)} ${ep(f.out ?? wg.through)}`).join(" · ")}
            </small>
          </span>
        </div>
      ) : (
        head(out, `${firstName(out.name)} went home in ${ep(out.out ?? wg.through)}`, "You're owed a replacement", true)
      )}
      {owed.length > 1 ? (
        <NavLink href={`${paths.showPage(seasonId, "waivers")}?game=${wg.leagueId}`} data-waiver-claim className={`nd-press mt-3 flex h-[50px] w-full items-center justify-center rounded-[10px] text-row font-bold ${btn}`}>
          Replace all {owed.length}
        </NavLink>
      ) : (
        <button type="button" data-waiver-claim onClick={onClaim} className={`nd-press mt-3 flex h-[50px] w-full items-center justify-center rounded-[10px] text-row font-bold ${btn}`}>
          Replace {firstName(out.name)}
        </button>
      )}
      {safetyLine}
      {swaps}
    </>,
    "owed"
  );
}

/** The claim sheet ("Replace Alexis"): the order in a line, the stats table on Free (the game's Points first), a ring per free agent
 *  numbered as tapped, and the commit naming them ("Claim Maggie, then Kristin"). Saves the spot's choices, first first. */
export function ClaimSheet({ show, wg, wk, open, onClose }: { show: ShowData; wg: GameView; wk: WaiverWeek; open: boolean; onClose: () => void }) {
  const dropId = wk.replace[0] ?? null;
  const out = dropId ? wk.team.find((f) => f.id === dropId) ?? null : null;
  const saved = wk.spots.find((x) => x.dropId === dropId)?.addIds ?? [];
  const [chosen, setChosen] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const now = chosen ?? saved;
  const free = new Set(wk.free.map((f) => f.id));
  const name = (id: string) => firstName(wk.free.find((f) => f.id === id)?.name);
  const pos = wk.order.findIndex((o) => o.you);
  const orderLine = wk.shared ? null : pos >= 0 ? wk.order.map((o) => (o.you ? "you" : firstName(o.name))) : null;
  const close = () => {
    setChosen(null);
    onClose();
  };
  const save = async () => {
    if (!dropId || !now.length) return;
    setBusy(true);
    try {
      await waiverApi.pick(wg.leagueId, dropId, now);
      await Promise.all([qc.invalidateQueries({ queryKey: ["new-design", "waivers"] }), qc.invalidateQueries({ queryKey: ["new-design", "games"] })]);
      toast(`Your claim's in: ${now.map(name).join(", then ")}`);
      close();
    } catch (e) {
      toast.quiet(`Not saved: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };
  if (!out) return null;
  return (
    <Sheet open={open} onOpenChange={(o) => !o && close()} title={`Replace ${firstName(out.name)}`} subtitle={[wg.name, wk.period?.due ? `claims run ${lockTime(Date.parse(wk.period.due))}` : null].filter(Boolean).join(" · ")}>
      <div data-claim-sheet>
        {orderLine && (
          <p className="mb-3 rounded-[10px] bg-secondary px-3 py-2.5 text-[14.5px] leading-snug text-muted-foreground">
            You claim <b className="text-foreground">{ordW(pos + 1)}</b>: {orderLine.map((w, i) => (w === "you" ? <b key={i} className="text-foreground">you</b> : <span key={i}>{w}</span>)).reduce<ReactNode[]>((acc, x, i) => (i ? [...acc, ", then ", x] : [x]), [])}. If someone ahead takes your 1st choice, your 2nd comes in.
          </p>
        )}
        <StatTable
          seasonId={show.header?.seasonId ?? ""}
          couchId={show.couch?.id ?? null}
          game={wg}
          who={[{ id: "free", label: "Free" }, { id: "in", label: "Still in" }, { id: "all", label: "Everyone" }]}
          exclusive
          plates
          surface="sheet"
          pick={{
            can: (id) => free.has(id),
            why: () => null,
            chosen: now,
            verb: "Claim",
            order: !wk.shared,
            onToggle: (id) => setChosen((c) => {
              const x = c ?? saved;
              return x.includes(id) ? x.filter((y) => y !== id) : wk.shared ? [id] : [...x, id].slice(0, 3);
            }),
          }}
          onOpen={() => {}}
          latest={show.latestAired}
        />
        <button type="button" data-claim-save disabled={!now.length || busy || (chosen === null && saved.length > 0)} onClick={save} className="nd-press mt-4 flex h-[50px] w-full items-center justify-center rounded-[10px] bg-chyron px-3 text-body font-extrabold text-chyron-foreground disabled:bg-secondary disabled:text-muted-foreground">
          {busy ? "Saving…" : now.length ? `Claim ${now.map(name).join(", then ")}` : "Choose who comes in"}
        </button>
      </div>
    </Sheet>
  );
}

/** The run's moves (a sheet from the block): the week in picking order, then free agency since. */
export function RunSheet({ show, wk, open, onClose }: { show: ShowData; wk: WaiverWeek; open: boolean; onClose: () => void }) {
  const run = wk.run;
  if (!run) return null;
  const line = (m: WaiverMove, i: number) => (
    <div key={i} data-run-move className="flex items-center gap-2.5 border-t border-border py-2.5 first:border-t-0">
      <Face src={m.add?.photo ?? null} name={m.add?.name ?? ""} className="size-10 flex-none rounded-[8px]" />
      <span className="min-w-0">
        <b className="block text-row">
          {m.you ? "You" : firstName(m.name)} {m.add ? `got ${firstName(m.add.name)}` : "got nobody"}
          {m.drop ? ` for ${firstName(m.drop.name)}` : ""}
        </b>
        <small className="text-detail text-muted-foreground">{m.why}</small>
      </span>
    </div>
  );
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title={`Moves after ${epName(show.words, run.episode, "short")}`} subtitle="In picking order">
      <div data-run-sheet>
        {run.moves.map(line)}
        {run.freeAgency.length > 0 && (
          <>
            <p className="mb-1 mt-4 type-label text-muted-foreground">Free agency since</p>
            {run.freeAgency.map(line)}
          </>
        )}
      </div>
    </Sheet>
  );
}

// ---------- the draft as the first tab (Draft, Board), and the blind draft ----------

/** Whether the page leads with the draft: a turn-based or blind draft that isn't done (a blind one until it's revealed). */
export const draftOn = (d: DraftGame | null | undefined): d is DraftGame => !!d && (d.kind === "snake" || d.kind === "blind" || d.kind === "auction") && d.phase !== "done";

function useDraftWrite(seasonId: string) {
  const qc = useQueryClient();
  return async (leagueId: string, body: Parameters<typeof draftAct>[2], said?: string) => {
    try {
      await draftAct(seasonId, leagueId, body);
      await Promise.all([qc.invalidateQueries({ queryKey: ["new-design", "draft", seasonId] }), qc.invalidateQueries({ queryKey: ["new-design", "games", seasonId] })]);
      if (said) toast(said);
      return true;
    } catch (e) {
      toast.quiet((e as Error).message);
      return false;
    }
  };
}

/** The header's line while drafting: "Drafting · round 2 of 3 · pick 8 of 18"; a blind draft's privacy; a draft waiting to start. */
export function DraftLine({ d }: { d: DraftGame }) {
  const total = d.seats.length * d.size;
  const bold = d.phase === "waiting" ? "The draft hasn't started" : d.kind === "auction" ? "Bidding in secret" : d.kind === "blind" ? "Drafting" : `Drafting · round ${d.clock?.round ?? 1} of ${d.size}`;
  const rest = d.phase === "waiting" ? (d.runBy ? `${firstName(d.runBy)} starts it` : d.waits ?? "") : d.kind === "auction" ? `${d.locked.length} of ${d.seats.length} in` : d.kind === "blind" ? "nobody's team shows until everyone's in" : d.clock ? `pick ${d.clock.n} of ${total}` : "";
  return (
    <div data-your-line data-draft-line className="relative mx-4 mt-2 flex min-h-[52px] items-center rounded-none bg-card pr-5 shadow-[inset_0_3px_0_var(--foreground)] [clip-path:polygon(0_0,100%_0,calc(100%-14px)_100%,0_100%)] px-3.5 py-2.5 text-[14.5px] leading-[1.3] text-muted-foreground">
      <span className="min-w-0">
        <b className="text-row text-foreground">{bold}</b>
        {rest ? ` · ${rest}` : ""}
      </span>
    </div>
  );
}


/** A castaway row of the pool (the stats table's no-numbers state: before the premiere there's nothing to count): the face, the name,
 *  a line, and the row's one control (a star to queue, a ring to choose). */
function PoolRow({ f, line, control, taken }: { f: DraftFace; line: ReactNode; control: ReactNode; taken?: boolean }) {
  return (
    <div data-pool-row={f.id} className={`grid grid-cols-[48px_minmax(0,1fr)_44px] items-center gap-3 border-t border-border py-2 ${taken ? "opacity-55" : ""}`}>
      <Face src={f.photo} name={f.name} className="size-12 rounded-[10px]" />
      <span className="min-w-0">
        <b className="block truncate text-[17px]">{f.name}</b>
        <small className="block truncate text-detail text-muted-foreground">{line}</small>
      </span>
      <span className="grid place-items-center">{control}</span>
    </div>
  );
}

const Ring = ({ on, label, onTap }: { on: boolean; label: string; onTap: () => void }) => (
  <button type="button" data-ring={label} aria-pressed={on} aria-label={label} onClick={onTap} className="relative grid size-11 place-items-center">
    <i aria-hidden className={`absolute inset-[7px] rounded-full ${on ? "bg-foreground" : "shadow-[inset_0_0_0_2px_var(--edge)]"}`} />
    {on && <Check className="relative size-[18px] text-background" strokeWidth={3} aria-hidden />}
  </button>
);

/** A snake draft's Draft tab (the lifecycle's section 1): the clock as faces in order (you ringed, the one picking outlined), how far
 *  you are from yours; your team a slot a round; your queue; then who's left, a star to queue or (your turn) a ring to choose, the
 *  commit naming the pick ("Draft Aaliyah"). The commissioner's controls stay in today's draft room. */
export function SnakeDraftTab({ show, wg, d }: { show: ShowData; wg: GameView; d: DraftGame }) {
  const seasonId = show.header?.seasonId ?? "";
  const write = useDraftWrite(seasonId);
  const [scope, setScope] = useState<"free" | "all">("free");
  const [chosen, setChosen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [queue, setQueue] = useState<string[] | null>(null);
  const q = queue ?? d.queue;
  const seat = (pid: string) => d.seats.find((x) => x.playerId === pid) ?? null;
  const face = (id: string | null) => d.cast.find((c) => c.id === id) ?? null;
  const taken = (id: string) => (d.owners[id] ?? []).length > 0;
  const me = d.you;
  const clock = d.clock;
  const up = !!clock && clock.playerId === me;
  const total = d.seats.length * d.size;
  const mine = d.teams.find((t) => t.playerId === me)?.castawayIds ?? [];
  const myPicks = d.turns.map((pid, i) => (pid === me ? i + 1 : 0)).filter(Boolean);
  const nextMine = myPicks.find((n) => n > d.made) ?? null;
  const until = clock && nextMine ? nextMine - clock.n : null;
  const lastPick = [...d.picks].reverse().find((x) => x.castawayId);
  const order = clock ? d.turns.slice(clock.n - 1, clock.n - 1 + 4) : [];
  const free = d.cast.filter((c) => !taken(c.id));
  const qFree = q.filter((id) => !taken(id));
  const pick = chosen && !taken(chosen) ? chosen : (qFree[0] ?? null);
  const list = (scope === "free" ? free : d.cast).slice().sort((a, b) => (q.indexOf(a.id) + 1 || 999) - (q.indexOf(b.id) + 1 || 999) || a.name.localeCompare(b.name));
  const star = async (id: string) => {
    const next = q.includes(id) ? q.filter((x) => x !== id) : [...q, id];
    setQueue(next);
    await write(d.leagueId, { action: "queue", castawayIds: next });
    setQueue(null);
  };
  const draft = async () => {
    if (!pick || !clock) return;
    setBusy(true);
    if (await write(d.leagueId, { action: "pick", castawayId: pick, n: clock.n }, `You drafted ${firstName(face(pick)?.name)}`)) setChosen(null);
    setBusy(false);
  };
  if (d.phase === "waiting") return <DraftWaiting show={show} d={d} />;
  const ownerName = (id: string) => (d.owners[id] ?? []).map((pid) => (pid === me ? "You" : firstName(seat(pid)?.name))).join(", ");
  return (
    <div data-draft-tab="snake">
      <section data-mine-panel="draft" data-due={up ? "yes" : "no"} className={`rounded-[4px] bg-card p-3.5 ${up ? "shadow-[inset_0_0_0_2px_var(--chyron-line)]" : "shadow-[inset_0_0_0_1.5px_var(--edge)]"}`}>
        <div className="flex items-baseline justify-between gap-2.5">
          <b className="type-head min-w-0">{up ? `You're up · pick ${clock!.n} of ${total}` : clock ? `${firstName(seat(clock.playerId)?.name)} is picking` : "Drafting"}</b>
          <span className="flex-none text-detail font-bold text-muted-foreground">{d.timer ? `${Math.round(d.timer / 60)} min a pick` : "No timer"}</span>
        </div>
        {order.length > 0 && (
          <div data-draft-order className="mt-3 flex items-start gap-1.5 overflow-hidden">
            {order.map((pid, i) => {
              const s = seat(pid);
              return (
                <span key={`${pid}:${i}`} className="flex items-start gap-1.5">
                  {i > 0 && <ArrowRight className="mt-3 size-4 flex-none text-muted-foreground" aria-hidden />}
                  <span className="flex w-[52px] flex-col items-center">
                    <span className={i === 0 ? "rounded-[10px] p-0.5 shadow-[0_0_0_2px_var(--foreground)]" : ""}>
                      <PersonTile id={s?.userId ?? pid} name={s?.name ?? ""} size={36} you={pid === me} bot={s?.bot} />
                    </span>
                    <small className={`mt-1 max-w-full truncate text-detail ${i === 0 ? "font-bold text-foreground" : "text-muted-foreground"}`}>{pid === me ? "You" : firstName(s?.name)}</small>
                  </span>
                </span>
              );
            })}
          </div>
        )}
        {!up && until != null && (
          <p className="mt-2.5 text-row">
            <b>{until === 1 ? "Yours next" : `${until} picks until yours`}</b>
            {lastPick ? <span className="text-muted-foreground"> · last, {lastPick.playerId === me ? "you" : firstName(seat(lastPick.playerId)?.name)} took {firstName(face(lastPick.castawayId)?.name)}</span> : null}
          </p>
        )}
        <p className="mb-2 mt-3.5 type-label text-muted-foreground">Your team</p>
        <div className="flex gap-3">
          {myPicks.map((n, i) => {
            const id = mine[i] ?? null;
            const f = face(id);
            return (
              <span key={n} className="flex w-[72px] flex-col items-center text-center">
                {f ? <Face src={f.photo} name={f.name} className="size-[72px] rounded-[10px]" /> : <span className={`type-num grid size-[72px] place-items-center rounded-[10px] text-num-lead ${up && n === clock?.n ? "bg-chyron/15 text-chyron-line shadow-[inset_0_0_0_2px_var(--chyron-line)]" : "border-2 border-dashed border-edge text-muted-foreground"}`}>{n}</span>}
                <b className="mt-1 max-w-full truncate text-[14.5px]">{f ? firstName(f.name) : `Pick ${n}`}</b>
                {f && <small className="text-detail text-muted-foreground">Pick {n}</small>}
              </span>
            );
          })}
        </div>
        {q.length > 0 && (
          <p className="mt-3 flex items-center gap-1.5 border-t border-border pt-2.5 text-[14.5px]">
            <Star className="size-4 flex-none fill-foreground" aria-hidden />
            <b>Your queue</b>
            <span className="min-w-0 truncate text-muted-foreground">{q.map((id) => firstName(face(id)?.name)).join(", ")}</span>
          </p>
        )}
        {up && (
          <button type="button" data-draft-pick disabled={!pick || busy} onClick={draft} className="nd-press mt-3 flex h-[50px] w-full items-center justify-center rounded-[10px] bg-chyron text-row font-bold text-chyron-foreground disabled:bg-secondary disabled:text-muted-foreground">
            {busy ? "Drafting…" : pick ? `Draft ${firstName(face(pick)?.name)}` : "Choose who to draft"}
          </button>
        )}
      </section>
      <div className="mt-4 flex items-center justify-between gap-2">
        <span role="radiogroup" aria-label="Who's listed" className="flex rounded-[10px] bg-secondary p-[3px]">
          {(["free", "all"] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={scope === k} onClick={() => setScope(k)} className={`h-9 rounded-[8px] px-3.5 text-row font-bold ${scope === k ? "bg-card text-foreground" : "text-muted-foreground"}`}>
              {k === "free" ? "Available" : "Everyone"}
            </button>
          ))}
        </span>
        <small className="text-detail text-muted-foreground">{q.length ? "Your queue first" : "A to Z"}</small>
      </div>
      <p className="mb-1 mt-2 text-detail text-muted-foreground">{wg.through ? "" : "No episodes yet: numbers start after Ep 1 · "}{up ? "a ring chooses who you draft" : "a star adds to your queue"}</p>
      {list.map((f) => {
        const t = taken(f.id);
        const qi = q.indexOf(f.id);
        const line = t ? `${ownerName(f.id)} took ${firstName(f.name)}` : qi >= 0 ? `In your queue · ${ordW(qi + 1)}` : (f.tribe?.name ?? "");
        const control = t ? null : up ? <Ring on={pick === f.id} label={`Draft ${firstName(f.name)}`} onTap={() => setChosen(f.id)} /> : (
          <button type="button" data-star={f.id} aria-pressed={qi >= 0} aria-label={qi >= 0 ? `Take ${firstName(f.name)} off your queue` : `Queue ${firstName(f.name)}`} onClick={() => void star(f.id)} className="grid size-11 place-items-center">
            <Star className={`size-6 ${qi >= 0 ? "fill-foreground text-foreground" : "text-muted-foreground"}`} aria-hidden />
          </button>
        );
        return <PoolRow key={f.id} f={f} line={line} control={control} taken={t} />;
      })}
    </div>
  );
}

/** A draft that hasn't started: who starts it (today's "Waiting for Riley to start the draft"), and for whoever runs it the way to start
 *  it (the draft room, as today); then the castaways, nothing to choose yet. */
function DraftWaiting({ show, d }: { show: ShowData; d: DraftGame }) {
  const href = `${paths.showPage(show.header?.seasonId ?? "", d.kind === "blind" ? "blind" : "draft")}?game=${d.leagueId}`;
  // It can't start without a second player (draft-soon's needs): said where its button is, with the way in (round e2r, R5).
  const settings = useGameSettingsPage();
  const needsPlayer = d.runs && d.startNeeds === "players";
  return (
    <div data-draft-tab="waiting">
      <section data-mine-panel="draft-waiting" data-due={d.startDue ? "yes" : "no"} className={`rounded-[4px] bg-card p-3.5 ${d.startDue ? "shadow-[inset_0_0_0_2px_var(--chyron-line)]" : "shadow-[inset_0_0_0_1.5px_var(--edge)]"}`}>
        <b className="block text-[19px]">{d.runs ? "The draft is yours to start" : `Waiting for ${d.runBy ? firstName(d.runBy) : "whoever runs it"} to start the draft`}</b>
        <p className="mt-1 text-detail text-muted-foreground">{needsPlayer ? "It needs a second player: someone on the couch joins it, or add a computer player." : d.waits ?? (d.kind === "blind" ? `Everyone picks ${d.size} in private once it starts.` : `${d.seats.length === 1 ? "1 person" : `${d.seats.length} people`}, ${d.size} ${d.size === 1 ? "round" : "rounds"}, in turn.`)}</p>
        <div className="mt-3 flex gap-2">
          {d.seats.map((x) => (
            <PersonTile key={x.playerId} id={x.userId ?? x.playerId} name={x.name} size={34} you={x.you} bot={x.bot} />
          ))}
        </div>
        {needsPlayer && (
          <button type="button" data-draft-add-bot onClick={() => settings.showWith({ game: d.leagueId, from: "game" })} className="nd-press mt-3 flex h-[50px] w-full items-center justify-center gap-2 rounded-[10px] bg-chyron text-body font-extrabold text-chyron-foreground">
            <Bot className="size-5" aria-hidden />
            Add a computer player
          </button>
        )}
        {d.runs && (
          <NavLink href={href} data-draft-start className={`nd-press mt-3 flex h-[50px] w-full items-center justify-center rounded-[10px] text-body font-extrabold ${d.startDue ? "bg-chyron text-chyron-foreground" : "bg-secondary"}`}>
            {d.startDue ? "Start the draft" : "Set up the draft"}
          </NavLink>
        )}
      </section>
      <p className="mb-1 mt-4 text-detail text-muted-foreground">No episodes yet: numbers start after Ep 1</p>
      {[...d.cast].sort((a, b) => a.name.localeCompare(b.name)).map((f) => (
        <PoolRow key={f.id} f={f} line={f.tribe?.name ?? ""} control={null} />
      ))}
    </div>
  );
}

/** For whoever runs it: the draft room (today's page) for its start, the order, picking for someone, undo and the timer. */
export function DraftRoomLink({ show, d }: { show: ShowData; d: DraftGame }) {
  if (!d.runs) return null;
  return (
    <NavLink href={`${paths.showPage(show.header?.seasonId ?? "", d.kind === "blind" ? "blind" : "draft")}?game=${d.leagueId}`} data-draft-room className="nd-press mt-3 flex min-h-12 items-center justify-between px-1 text-[14.5px] font-semibold text-muted-foreground">
      <span>
        {d.kind === "auction" ? "The auction" : "The draft room"}
        <small className="ml-2 font-normal">{d.kind === "auction" ? "place bids for someone away" : "start, order, pick for someone, undo"}</small>
      </span>
      <ChevronRight className="size-5" aria-hidden />
    </NavLink>
  );
}

/** A snake draft's Board: every pick by round, a column a person in the first round's order, the snake's turn drawn, the pick on the
 *  clock outlined, your column ringed; a castaway opens their sheet. */
export function DraftBoardTab({ d, onCast }: { d: DraftGame; onCast: (name: string) => void }) {
  const n = d.seats.length;
  const order = d.turns.slice(0, n);
  const at = (r: number, c: number) => (r % 2 === 0 ? r * n + c : r * n + (n - 1 - c)) + 1;
  const pickAt = (k: number) => d.picks.find((x) => x.n === k) ?? null;
  const face = (id: string | null) => d.cast.find((c) => c.id === id) ?? null;
  const seat = (pid: string) => d.seats.find((x) => x.playerId === pid) ?? null;
  return (
    <section data-draft-board>
      <div className="mb-2 flex items-baseline justify-between">
        <b className="text-[19px]">Every pick so far</b>
        <small className="text-detail text-muted-foreground">
          {d.made} of {n * d.size}
        </small>
      </div>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `26px repeat(${n}, minmax(0,1fr))` }}>
        <span />
        {order.map((pid) => {
          const s = seat(pid);
          return (
            <span key={pid} className="flex min-w-0 flex-col items-center">
              <PersonTile id={s?.userId ?? pid} name={s?.name ?? ""} size={28} you={s?.you} bot={s?.bot} />
              <small className={`mt-0.5 max-w-full truncate text-[12.5px] ${s?.you ? "font-bold text-foreground" : "text-muted-foreground"}`}>{s?.you ? "You" : firstName(s?.name)}</small>
            </span>
          );
        })}
        {Array.from({ length: d.size }, (_, r) => [
          <span key={`r${r}`} className="flex flex-col items-center justify-center text-[12px] font-bold text-muted-foreground">
            R{r + 1}
            {r % 2 === 0 ? <ArrowRight className="size-3.5" aria-hidden /> : <ArrowLeft className="size-3.5" aria-hidden />}
          </span>,
          ...order.map((pid, c) => {
            const k = at(r, c);
            const p = pickAt(k);
            const f = face(p?.castawayId ?? null);
            const clock = d.clock?.n === k;
            const you = seat(pid)?.you;
            return f ? (
              <button key={k} type="button" data-board-cell={k} aria-label={`Pick ${k}: ${f.name}`} onClick={() => onCast(f.name)} className={`nd-press flex min-w-0 flex-col items-center rounded-[8px] px-0.5 py-1.5 ${you ? "bg-secondary" : "bg-card"}`}>
                <Face src={f.photo} name={f.name} className="size-9 rounded-[6px]" />
                <small className="mt-0.5 max-w-full truncate text-[12px] font-bold">{firstName(f.name)}</small>
              </button>
            ) : (
              <span key={k} data-board-cell={k} data-clock={clock ? "yes" : undefined} className={`type-num flex min-h-[64px] flex-col items-center justify-center rounded-[8px] text-num-row ${clock ? "text-foreground shadow-[inset_0_0_0_2px_var(--foreground)]" : `text-muted-foreground shadow-[inset_0_0_0_1.5px_var(--edge)] ${you ? "bg-secondary" : ""}`}`}>
                {k}
                {clock && <small className="text-badge font-bold text-muted-foreground">Picking</small>}
              </span>
            );
          }),
        ])}
      </div>
      <p className="mt-3 text-detail text-muted-foreground">Each round runs back the other way. Tap a castaway for their sheet.</p>
    </section>
  );
}

/** A blind draft's Draft tab: the rule and the privacy, your team a slot each, who's in (faces, never their picks), the commit beside
 *  your slots ("Choose 2 more", then "Lock in your team"); locked in, Change until everyone's in. Then the pool with rings. */
/** A blind draft: your team in slots, who's in, Lock in. At a stage's draft (`prev`: the stage just played, the merge's draft) it's a
 *  new team for this stage, and the cast is the stats table, still in first, ranked by what each did in that stage's episodes. */
/** An auction while its bids are out (lane 7 part 15): who's in, and the way to the bidding (draft.tsx AuctionRoom has the sheet). It drew a
 *  blind draft's picks here, whose Lock in the server refused. */
export function AuctionDraftTab({ show, d }: { show: ShowData; d: DraftGame }) {
  const locked = !!d.you && d.locked.includes(d.you);
  const href = `${paths.showPage(show.header?.seasonId ?? "", "draft")}?game=${d.leagueId}`;
  return (
    <section data-auction-tab className="rounded-[4px] bg-card px-3.5 py-3.5">
      <h2 className="type-head">{locked ? "Your bids are in" : "Place your bids"}</h2>
      <p className="type-sub mt-0.5 text-muted-foreground">{locked ? "The bids open the moment the last ones are in" : `$${d.auction?.total ?? 100} for a team of ${d.size}. Everyone bids in secret, and the highest bid wins.`}</p>
      {d.auction?.closesAt && <p className="type-small mt-1 text-muted-foreground">Closes {lockTime(Date.parse(d.auction.closesAt))}</p>}
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
        {d.seats.map((s) => (
          <li key={s.playerId} className="flex items-center gap-2">
            <PersonTile id={s.userId ?? s.playerId} name={s.name} size={28} you={s.you} bot={s.bot} />
            <span className="text-body-small font-semibold">{s.you ? "You" : firstName(s.name)}</span>
            <small className="text-detail text-muted-foreground">{d.locked.includes(s.playerId) ? "In" : "Not in yet"}</small>
          </li>
        ))}
      </ul>
      <BtnLink tone={locked ? "optional" : "must"} wide href={href} className="mt-3.5">
        {locked ? "See or change your bids" : "Place your bids"}
      </BtnLink>
    </section>
  );
}

export function BlindDraftTab({ show, wg, d, prev = null }: { show: ShowData; wg: GameView; d: DraftGame; prev?: GameView | null }) {
  const seasonId = show.header?.seasonId ?? "";
  const write = useDraftWrite(seasonId);
  const me = d.you;
  const locked = !!me && d.locked.includes(me);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const now = picked ?? d.mine ?? [];
  const face = (id: string) => d.cast.find((c) => c.id === id) ?? null;
  const start = (wg.page.facts.start as number | null | undefined) ?? null;
  const inn = d.seats.filter((x) => d.locked.includes(x.playerId) && !x.you);
  const out = d.seats.filter((x) => !d.locked.includes(x.playerId));
  const left = d.size - now.length;
  const toggle = (id: string) => {
    if (locked) return;
    setPicked((x) => {
      const c = x ?? d.mine ?? [];
      return c.includes(id) ? c.filter((y) => y !== id) : c.length >= d.size ? c : [...c, id];
    });
  };
  const lock = async () => {
    if (!me || left) return;
    setBusy(true);
    if (await write(d.leagueId, { action: "lock", playerId: me, castawayIds: now }, "Locked in. You can change it until everyone is in.")) setPicked(null);
    setBusy(false);
  };
  const unlock = async () => {
    if (!me) return;
    setBusy(true);
    await write(d.leagueId, { action: "unlock", playerId: me }, "Unlocked: change your team, then lock in again");
    setBusy(false);
  };
  const names = (xs: typeof d.seats) => andList(xs.map((x) => (x.you ? "you" : firstName(x.name))));
  const here = prev ? stageName(wg) : null;
  // The numbers to pick by: the stage just played's episodes (the season's so far for a draft that starts late), once there are any.
  const seen = show.seenThrough ?? 0;
  const span: [number, number] | null = prev && prev.from ? [prev.from, Math.min(prev.to ?? seen, seen)] : seen >= 1 ? [1, seen] : null;
  const [tSpan, setTSpan] = useState<[number, number] | null | undefined>(undefined);
  if (d.phase === "waiting") return <DraftWaiting show={show} d={d} />;
  return (
    <div data-draft-tab="blind">
      <section data-mine-panel="blind" data-due={locked ? "no" : "yes"} className={`rounded-[4px] bg-card p-3.5 ${locked ? "shadow-[inset_0_0_0_1.5px_var(--edge)]" : "shadow-[inset_0_0_0_2px_var(--chyron-line)]"}`}>
        <b className="block text-[19px]">
          {here ? `${here}: pick ${d.size}` : `Pick ${d.size}`}
          {start ? ` · start ${start}${here ? "" : " each episode"}` : ""}
        </b>
        <p className="mt-1 text-detail text-muted-foreground">
          {prev && !locked ? `${stageName(prev)} is done: your team there stays as it was. ` : ""}
          {locked ? "Locked in. You can change it until everyone is in." : "Anyone can be on more than one team. Change it until everyone's in."}
        </p>
        <p className="mb-2 mt-3.5 type-label text-muted-foreground">
          Your {here ? `${here} ` : ""}team · {now.length} of {d.size}
        </p>
        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(5, d.size)}, minmax(0,1fr))` }}>
          {Array.from({ length: d.size }, (_, i) => {
            const f = now[i] ? face(now[i]) : null;
            return (
              <span key={i} className="flex min-w-0 flex-col items-center text-center">
                {f ? <Face src={f.photo} name={f.name} className="aspect-square w-full rounded-[10px]" /> : <span className="grid aspect-square w-full place-items-center rounded-[10px] border-2 border-dashed border-edge text-muted-foreground"><Plus className="size-5" aria-hidden /></span>}
                <b className={`mt-1 max-w-full truncate text-body-small ${f ? "" : "text-muted-foreground"}`}>{f ? firstName(f.name) : "Open"}</b>
              </span>
            );
          })}
        </div>
        <p className="mt-3.5 border-t border-border pt-2.5 text-row">
          {inn.length ? <b>{names(inn)} {inn.length === 1 ? "is" : "are"} in</b> : <b>Nobody&apos;s in yet</b>}
          {out.length ? <span className="text-muted-foreground"> · waiting on {names(out)}</span> : null}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {d.seats.map((x) => (
            <span key={x.playerId} className="relative">
              <PersonTile id={x.userId ?? x.playerId} name={x.name} size={34} you={x.you} bot={x.bot} out={!d.locked.includes(x.playerId) && !x.you} />
              {d.locked.includes(x.playerId) && <Check className="absolute -bottom-1 -right-1 size-4 rounded-full bg-good p-0.5 text-good-foreground" strokeWidth={3} aria-hidden />}
            </span>
          ))}
        </div>
        {locked ? (
          <button type="button" data-blind-change disabled={busy} onClick={unlock} className="nd-press mt-3 flex h-[50px] w-full items-center justify-center rounded-[10px] bg-secondary text-body font-extrabold">
            Change your team
          </button>
        ) : (
          <button type="button" data-blind-lock disabled={left > 0 || busy} onClick={lock} className="nd-press mt-3 flex h-[50px] w-full items-center justify-center rounded-[10px] bg-chyron px-3 text-body font-extrabold text-chyron-foreground disabled:bg-secondary disabled:text-muted-foreground">
            {busy ? "Locking in…" : left > 0 ? `Choose ${left} more` : "Lock in your team"}
          </button>
        )}
      </section>
      {span ? (
        <>
          <p className="mb-2 mt-4 text-[14.5px] text-muted-foreground">
            Ranked by what each did in {span[0] === span[1] ? epName(show.words, span[0], "short") : `Ep ${span[0]}–${span[1]}`}
            {prev ? ` (${stageName(prev)})` : ", the season so far"}.
          </p>
          <StatTable
            seasonId={show.header?.seasonId ?? ""}
            couchId={show.couch?.id ?? null}
            // (Its Points: the stage just played's, the same scoring over the episodes it ranks by; the new stage has none yet.)
            game={prev ?? wg}
            who={[{ id: "in", label: "Still in" }, { id: "all", label: "Everyone" }]}
            surface="page"
            span={tSpan === undefined ? span : tSpan}
            onSpan={setTSpan}
            pick={{
              can: (id) => !locked && !d.cast.find((c) => c.id === id)?.left,
              why: (id) => (d.cast.find((c) => c.id === id)?.left ? "Went home" : null),
              chosen: now,
              verb: "Add",
              onToggle: toggle,
            }}
            onOpen={() => {}}
            latest={show.latestAired}
          />
        </>
      ) : (
      <>
      <div className="mt-4 flex items-baseline justify-between">
        <b className="text-body">Everyone</b>
        <small className="text-detail text-muted-foreground">A to Z</small>
      </div>
      <p className="mb-1 mt-1 text-detail text-muted-foreground">{wg.through ? "a ring chooses" : "No episodes yet: numbers start after Ep 1"}</p>
      {[...d.cast].sort((a, b) => a.name.localeCompare(b.name)).map((f) => (
        <PoolRow key={f.id} f={f} line={now.includes(f.id) ? "On your team" : (f.tribe?.name ?? "")} control={locked ? (now.includes(f.id) ? <Check className="size-5 text-good" aria-hidden /> : null) : <Ring on={now.includes(f.id)} label={`Choose ${firstName(f.name)}`} onTap={() => toggle(f.id)} />} />
      ))}
      </>
      )}
    </div>
  );
}

// ---------- a game in stages: the header's line and rail, Standings as the overall ----------

/** A game in stages' stages (each a game of its own on the show, `stageOf` the game), first first. */
export const stagesOf = (show: ShowData, g: GameView) => (show.play ?? []).filter((x) => x.stageOf === g.leagueId).sort((a, b) => (a.from ?? 999) - (b.from ?? 999));
const stageName = (x: GameView) => x.name.split(" · ").slice(-1)[0];

/** The header's line for a game in stages (Lane B round 2): the stage you're in and your place overall, the nearest goal overall, then
 *  the stages as a rail (each filled by the episodes it's played; a stage done says how you did, the current one how far it's gone). */
export function StageLine({ show, g, drafting = null }: { show: ShowData; g: GameView; drafting?: DraftGame | null }) {
  const all = glanceOf(g, { next: show.upNext?.number ?? null });
  const stages = stagesOf(show, g);
  const now = stages.find((x) => !x.over && x.from !== null && x.from <= g.through + 1) ?? stages.find((x) => !x.over) ?? stages[stages.length - 1] ?? null;
  const you = all.you;
  return (
    <div data-your-line data-stage-line className="relative mx-4 mt-2 rounded-none bg-card pr-5 shadow-[inset_0_3px_0_var(--foreground)] [clip-path:polygon(0_0,100%_0,calc(100%-14px)_100%,0_100%)] px-3 py-2.5">
      <div className="flex items-center gap-2.5">
        {you && <PersonTile id={you.userId ?? you.playerId} name={you.name} size={30} you />}
        <span className="min-w-0 text-[14.5px] leading-[1.3] text-muted-foreground">
          <b className="text-row text-foreground">
            {now ? stageName(now) : g.name}
            {/* At a stage's draft (the merge's): a new team, and where you stand overall going in. */}
            {drafting ? " · a new team" : you ? ` · ${you.tied ? `T${you.place}` : ord(you.place)} overall` : ""}
          </b>
          {drafting ? (you ? ` · ${you.tied ? "tied " : ""}${ord(you.place)} overall going in` : "") : all.goal ? ` · ${all.goal}` : ""}
        </span>
      </div>
      <StageRail show={show} stages={stages} lit={now?.leagueId ?? null} drafting={drafting} className="mt-2.5 pl-10" />
    </div>
  );
}

/** A game in stages' rail: each stage filled by the episodes it's played, a stage done saying how you did ("−4 points · 4th": its
 *  number with its unit, lane 3 part 5), the lit one how far it's gone. The game's header lights the stage you're in; a stage's own
 *  page lights itself. */
export function StageRail({ show, stages, lit, drafting = null, className = "" }: { show: ShowData; stages: GameView[]; lit: string | null; drafting?: DraftGame | null; className?: string }) {
  const end = episodesOf(show);
  return (
    <div data-stage-rail className={`grid gap-3 ${className}`} style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(0,1fr))` }}>
      {stages.map((x) => {
        const from = x.from ?? 0;
        const len = Math.max(1, (x.to ?? end) - from + 1);
        const played = x.over ? len : Math.max(0, Math.min(len, x.through - from + 1));
        const me = x.table.find((r) => r.you);
        const cur = x.leagueId === lit;
        return (
          <span key={x.leagueId} data-stage={stageName(x)} data-stage-lit={cur || undefined} className="min-w-0">
            <span aria-hidden className="block h-[5px] overflow-hidden rounded-[3px] bg-border">
              <i className={`block h-full ${cur ? "bg-foreground" : "bg-edge"}`} style={{ width: `${(played / len) * 100}%` }} />
            </span>
            <b className={`mt-1.5 block truncate text-body-small ${cur ? "text-foreground" : "text-muted-foreground"}`}>{stageName(x)}</b>
            <small className="block text-detail text-muted-foreground">
              {x.over ? (me ? `${drafting ? "done · " : ""}${num(me.total)} ${Math.abs(me.total) === 1 ? "point" : "points"} · ${String(me.rank).startsWith("T") ? "tied " : ""}${ord(me.place)}` : "done") : cur && drafting ? (drafting.phase === "waiting" ? "its draft is next" : "drafting now") : played > 0 ? `${played} of ${len} played${me ? ` · ${ord(me.place)} so far` : ""}` : `from ${epName(show.words, from, "short")}`}
            </small>
          </span>
        );
      })}
    </div>
  );
}

/** Standings for a game in stages: the overall, each person's bar their total from a zero line, each stage's points in words
 *  ("Guillotine −4 · New draft +6"). Lane 3 part 5: a stage's loss drawn as hatched length beside the bar made alex's 2 as long as
 *  Riley's 4.5; the bar is now the number it stands beside, and the words say where it came from. */
export function StagedStandings({ show, g, drill }: { show: ShowData; g: GameView; drill: DrillState }) {
  const all = glanceOf(g, { next: show.upNext?.number ?? null });
  const stages = stagesOf(show, g);
  const of = (x: GameView, pid: string) => x.table.find((r) => r.playerId === pid)?.total ?? 0;
  const totals = all.field.map((p) => p.total);
  const hi = Math.max(0, ...totals);
  const lo = Math.min(0, ...totals);
  const span = Math.max(1, hi - lo);
  const zero = (-lo / span) * 100;
  const leader = all.byPlace[0];
  const shortName = (x: GameView) => (stages.every((y) => / leg$/i.test(stageName(y))) ? stageName(x).replace(/ leg$/i, "") : stageName(x));
  // A real minus and a plus, never "+ −1"; nothing scored is 0.
  const signed = (v: number) => (v < 0 ? `−${num(-v)}` : v > 0 ? `+${num(v)}` : "0");
  const words = (pid: string) => stages.map((x) => `${shortName(x)} ${signed(of(x, pid))}`).join(" · ");
  return (
    <section data-staged-standings>
      {!g.over && (
        <p className="mb-2 text-body">
          Overall{leader ? ` · ${leader.you ? "you lead" : `${leader.first} leads`}` : ""}
        </p>
      )}
      <div className="rounded-[4px] bg-card py-1">
        {all.byPlace.map((p) => {
          const v = p.total;
          const left = v < 0 ? zero - (-v / span) * 100 : zero;
          const width = (Math.abs(v) / span) * 100;
          return (
            <button key={p.playerId} type="button" data-rung={p.you ? "you" : p.first} disabled={p.you} onClick={() => drill.open({ kind: "you-them", playerId: p.playerId })} className={`nd-press grid w-full grid-cols-[40px_34px_minmax(0,1fr)_auto] items-center gap-x-2.5 border-t border-border px-3 py-2 text-left first:border-t-0 ${p.you ? "chosen" : ""}`}>
              <span className={`type-num text-num ${p.you ? "text-foreground" : "text-muted-foreground"}`}>{p.tied ? `T${p.place}` : ord(p.place)}</span>
              <PersonTile id={p.userId ?? p.playerId} name={p.name} size={34} you={p.you} bot={p.bot} />
              <span className="min-w-0">
                <b className="block truncate text-body">{p.you ? "You" : p.first}</b>
                <small data-stage-words className="block text-detail leading-snug text-muted-foreground">{words(p.playerId)}</small>
                <span aria-hidden className="relative mt-1.5 block h-1.5">
                  {lo < 0 && <i className="absolute -bottom-1 -top-1 w-px bg-muted-foreground" style={{ left: `${zero}%` }} />}
                  {v !== 0 && <i data-total-bar className={`absolute inset-y-0 rounded-[2px] ${v < 0 ? "bg-live" : p.you ? "bg-foreground" : "bg-muted-foreground"}`} style={{ left: `${left}%`, width: `${width}%` }} />}
                </span>
              </span>
              <b className="type-num text-right text-num">{num(p.total)}</b>
            </button>
          );
        })}
      </div>
    </section>
  );
}


// ---------- playing against the bot ----------

/** The bot's season under Standings (Lane B round 2's Beat the Bot): how often it was right, and each person's nights beating it as
 *  dots, most first. */
export function BotSeason({ wg }: { wg: GameView }) {
  const bot = wg.bot;
  if (!bot || !bot.called) return null;
  const rows = wg.table.map((r) => ({ r, ...(bot.vs[r.playerId] ?? { beat: 0, beaten: 0 }) })).sort((a, b) => b.beat - a.beat);
  return (
    <section data-bot-season className="rounded-[14px] bg-card p-3.5">
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <b className="text-[18px]">Against the bot</b>
        <small className="text-[13.5px] font-bold text-muted-foreground">
          it was right {bot.right} of {bot.called}
        </small>
      </div>
      {rows.map(({ r, beat, beaten }) => (
        <div key={r.playerId} data-bot-person={r.name} className="grid min-h-11 grid-cols-[30px_minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2.5 border-t border-border py-1.5">
          <PersonTile id={r.userId ?? r.playerId} name={r.name} size={28} you={r.you} bot={r.bot} />
          <span className="truncate text-row font-semibold">{r.you ? "You" : firstName(r.name)}</span>
          <span aria-hidden className="flex gap-1">
            {Array.from({ length: beat }, (_, i) => (
              <i key={i} className="size-2.5 rounded-full bg-good" />
            ))}
          </span>
          <small className="whitespace-nowrap text-detail text-muted-foreground">{beat ? `${beat} beat it` : beaten ? `it won ${beaten}` : "even"}</small>
        </div>
      ))}
    </section>
  );
}

/** The header's tally against the bot: "vs the bot: won 0, lost 0 · 8 nights neither had it". */
export function botTally(wg: GameView): string | null {
  const b = wg.bot;
  const me = wg.you?.playerId;
  if (!b || !me) return null;
  const v = b.vs[me] ?? { beat: 0, beaten: 0, level: 0 };
  const neither = Math.max(0, b.called - v.beat - v.beaten - (v.level ?? 0));
  return `vs the bot: won ${v.beat}, lost ${v.beaten}${neither ? ` · ${plural(neither, "night")} neither had it` : ""}`;
}

// ---------- round 3: a secret role, a pair slot, bounties ----------

/** A secret role's one quiet line under the lineup's head (Lane B round 3; the user: everyone told plainly whether they hold it, never
 *  who): its holder's "You're the Traitor", everyone else's "You're not the Traitor". */
export function RoleLine({ roles, players }: { roles: LeagueRoles | null | undefined; players: number }) {
  if (!roles?.dealt || roles.revealed) return null;
  const r = roles.roles;
  return (
    <p data-role-line className="mt-2 flex items-start gap-2 rounded-[10px] bg-secondary px-3 py-2 text-body-small leading-snug">
      <EyeOff className="mt-0.5 size-4 flex-none text-muted-foreground" aria-hidden />
      <span className="min-w-0">
        <b>
          Secret role · <em className="not-italic">{roles.mine ? `You're the ${roles.mine.role}` : `You're not the ${r.name}`}</em>
        </b>
        <br />
        <small className="text-detail text-muted-foreground">
          {roles.mine
            ? `${roles.mine.points != null ? `${signed(roles.mine.points)} so far, added at the end of the game · ` : ""}only you can see this`
            : `${r.count} of the ${players} of you ${r.count > 1 ? "are" : "is"} · everyone finds out at the end of the game`}
        </small>
      </span>
    </p>
  );
}

/** A pair slot while it's empty (Lane B round 3, `get.groups`): "Ep N · your pair slot" first on My team, every pair the show formed as
 *  a card (two faces, each one's season, "already yours: counts in both"), a radio each, the commit naming the pair. */
export function PairSlotPanel({ show, wg }: { show: ShowData; wg: GameView }) {
  const qc = useQueryClient();
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const offered = wg.twists?.offered ?? null;
  const open = (wg.twists?.slots ?? []).filter((x) => x.status === "empty" || x.status === "dropped");
  if (!offered?.groups.length || !open.length) return null;
  const slot = open[0];
  const taken = new Set((wg.twists?.slots ?? []).map((x) => x.groupId).filter(Boolean));
  const mine = new Set(wg.lineup?.roster ?? wg.you?.team ?? []);
  const ep = wg.lineup?.episode ?? wg.through + 1;
  const locks = wg.lineup?.locksAt ?? wg.lineup?.airsAt ?? null;
  const pair = (gid: string) => offered.groups.find((x) => x.id === gid) ?? null;
  const label = (gid: string) => (pair(gid)?.members ?? []).map((id) => firstName(castOf(wg, id)?.name)).join(" & ") || pair(gid)?.name || "The pair";
  const word = offered.groups.every((x) => x.size === 2) ? "pair" : "group";
  const save = async () => {
    if (!picked) return;
    setBusy(true);
    try {
      await setGroupSlot(wg.leagueId, offered.epId, wg.playerId, slot.slot, picked);
      await qc.invalidateQueries({ queryKey: ["new-design", "games", show.header?.seasonId ?? ""] });
      toast(`${label(picked)} in your ${word} slot`);
    } catch (e) {
      toast.quiet(`Not saved: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section data-mine-panel="pair-slot" data-due="yes" className="mb-3 rounded-[4px] bg-card p-3.5 shadow-[inset_0_0_0_2px_var(--chyron-line)]">
      <div className="flex items-baseline justify-between gap-2.5">
        <b className="type-head min-w-0">
          {epName(show.words, ep, "short")} · your {word} slot
        </b>
        {locks && <span className="flex-none whitespace-nowrap text-detail font-bold text-chyron-line">Locks {lockTime(Date.parse(locks))}</span>}
      </div>
      <p className="mt-1 text-detail text-muted-foreground">Pick one of the show&apos;s {word}s. It scores the {word === "pair" ? "two" : "group"}&apos;s average; no {word}, it scores nothing.</p>
      <div className="mt-3 flex flex-col gap-2" role="radiogroup" aria-label={`Your ${word} slot`}>
        {offered.groups
          .filter((x) => !taken.has(x.id))
          .map((x) => {
            const ms = (x.members ?? []).map((id) => castOf(wg, id)).filter((c): c is NonNullable<typeof c> => !!c);
            const yours = ms.filter((c) => mine.has(c.id));
            return (
              <button key={x.id} type="button" role="radio" aria-checked={picked === x.id} data-pair={x.id} onClick={() => setPicked(x.id)} className={`nd-press grid w-full grid-cols-[auto_minmax(0,1fr)_32px] items-center gap-3 rounded-[12px] bg-secondary p-2.5 text-left ${picked === x.id ? "shadow-[inset_0_0_0_2px_var(--foreground)]" : ""}`}>
                <span className="flex -space-x-2">
                  {ms.slice(0, 2).map((c) => (
                    <Face key={c.id} src={c.photo} name={c.name} className="size-11 rounded-[8px] ring-2 ring-secondary" />
                  ))}
                </span>
                <span className="min-w-0">
                  <b className="type-caption block text-[19px] leading-tight">{label(x.id)}</b>
                  <small className="block text-detail text-muted-foreground">{ms.map((c) => `${firstName(c.name)} ${num(c.points ?? 0)}`).join(" · ")} this season</small>
                  {yours.length > 0 && <small className="block text-[13.5px] font-bold">{andList(yours.map((c) => firstName(c.name)))} {yours.length > 1 ? "are" : "is"} already yours: counts in both</small>}
                </span>
                <i aria-hidden className={`grid size-7 place-items-center rounded-full ${picked === x.id ? "bg-foreground" : "shadow-[inset_0_0_0_2px_var(--edge)]"}`}>{picked === x.id && <i className="size-2.5 rounded-full bg-background" />}</i>
              </button>
            );
          })}
      </div>
      <button type="button" data-pair-save disabled={!picked || busy} onClick={save} className={`nd-press mt-3 flex h-[50px] w-full items-center justify-center rounded-[10px] text-body font-extrabold disabled:opacity-100 ${picked ? "bg-chyron text-chyron-foreground" : "bg-secondary text-muted-foreground"}`}>
        {busy ? "Saving…" : picked ? `Choose ${label(picked)}` : `Choose a ${word}`}
      </button>
    </section>
  );
}

/** Bounties under the ladder (Lane B round 3): each person's net as a bar from a centre line (took right, gave left), already in the
 *  totals above, not in the episodes below. */
export function BountyPanel({ wg, gl }: { wg: GameView; gl: GlanceM }) {
  const b = wg.twists?.bounty;
  // Only once one has paid (lane 8 part 4: four rows of "even" under a paragraph); until then What changed says so in a line.
  if (!b || !Object.values(b).some((v) => v !== 0)) return null;
  const top = Math.max(1, ...Object.values(b).map((v) => Math.abs(v)));
  const rows = [...gl.field].sort((x, y) => (b[y.playerId] ?? 0) - (b[x.playerId] ?? 0));
  return (
    <section data-bounties className="rounded-[14px] bg-card p-3.5">
      <div className="flex items-baseline justify-between gap-2.5">
        <b className="type-head min-w-0">Bounties</b>
        <span className="flex-none text-detail text-muted-foreground">in the totals above</span>
      </div>
      {rows.map((p) => {
        const v = b[p.playerId] ?? 0;
        const w = (Math.abs(v) / top) * 50;
        return (
          <div key={p.playerId} data-bounty={p.first} className="mt-2 grid grid-cols-[28px_64px_minmax(0,1fr)_66px] items-center gap-2.5">
            <PersonTile id={p.userId ?? p.playerId} name={p.name} size={26} you={p.you} bot={p.bot} />
            <span className="truncate text-[14.5px] font-semibold">{p.you ? "You" : p.first}</span>
            <span aria-hidden className="relative h-2.5 rounded-[2px] bg-border">
              <i className="absolute -bottom-1 -top-1 left-1/2 w-0.5 -translate-x-1/2 bg-muted-foreground" />
              {v !== 0 && <i className={`absolute inset-y-0 rounded-[2px] ${v > 0 ? "bg-good" : "bg-live"}`} style={v > 0 ? { left: "50%", width: `${w}%` } : { right: "50%", width: `${w}%` }} />}
            </span>
            {/* The net in words (the mock's): taken from others, given to them, or even. */}
            <b className={`type-num whitespace-nowrap text-right text-num-row ${v > 0 ? "text-good" : "text-muted-foreground"}`}>{v > 0 ? `took ${num(v)}` : v < 0 ? `gave ${num(-v)}` : "even"}</b>
          </div>
        );
      })}
    </section>
  );
}

/** The twist once chosen, before its episode starts (slice 6): sealed for everyone ("Jordan has chosen Ep 9's twist", never which); the
 *  chooser's own says what they chose, with Change opening the two cards in place until it locks. Null before a choice (the chooser
 *  has it as a due move then; everyone else the "could make" line). */
export function TwistLater({ leagueId, t, words, times }: { leagueId: string; t: LeagueTwist; words: ShowData["words"]; times: number }) {
  const [editing, setEditing] = useState(false);
  const n = t.next;
  if (!n) return null;
  // An episode's name never splits across lines ("Ep" alone at a line's end).
  const ep = epName(words, n.episode, "short").replace(/ /g, "\u00a0");
  const seal = <Mail aria-hidden className="mr-1.5 inline size-4 align-[-2px] text-muted-foreground" />;
  if (n.youChoose && n.choice) {
    const name = t.twist.of.find((o) => o.id === n.choice)?.name ?? "A twist";
    return (
      <div data-twist-later="mine">
        <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3">
          <p className="text-[14.5px] leading-snug">
            <b className="block text-foreground">
              {seal}You chose {name} for {ep}
            </b>
            <small className="mt-0.5 block text-detail text-muted-foreground">
              Everyone sees it when {ep} starts{n.closesAt ? ` · change it until ${lockTime(Date.parse(n.closesAt))}` : ""}
            </small>
          </p>
          {!editing && (
            <button type="button" data-twist-change onClick={() => setEditing(true)} className="nd-press relative h-8 rounded-full bg-secondary px-3.5 text-detail font-extrabold after:absolute after:-inset-x-1 after:-inset-y-1.5">
              Change
            </button>
          )}
        </div>
        {editing && <TwistChooser leagueId={leagueId} t={t} words={words} inPanel times={times} onDone={() => setEditing(false)} />}
      </div>
    );
  }
  if (!n.youChoose && n.chosen)
    return (
      <p data-twist-later="sealed" className="mt-2 text-[14.5px] leading-snug">
        <b className="block text-foreground">
          {seal}
          {n.by?.name || "The top scorer"} has chosen {ep}&apos;s twist
        </b>
        <small className="mt-0.5 block text-detail text-muted-foreground">
          It shows when {ep} starts: {t.twist.of.map((o) => o.name.replace(/ points$/i, "").toLowerCase()).join(" or ")} points for everyone
        </small>
      </p>
    );
  return null;
}

/** Your group slots inside the lineup (the mock's state-more-tricks): under the starters, a row a slot: its pair's faces and names once
 *  held, or "No pair yet" with where to choose one (the slot block above, while it's open). */
export function SlotRows({ wg, group = null }: { wg: GameView; /** The show's word for a group ("tribe"): an empty slot is named in it. */ group?: string | null }) {
  const slots = wg.twists?.slots ?? null;
  if (!slots?.length) return null;
  const offered = wg.twists?.offered?.groups ?? [];
  const word = offered.length && offered.every((x) => x.size === 2) ? "pair" : (group ?? "group").toLowerCase();
  return (
    <>
      <p className="mb-1.5 mt-4 type-label text-muted-foreground">{word.charAt(0).toUpperCase() + word.slice(1)} slot{slots.length > 1 ? "s" : ""}</p>
      {slots.map((x) => {
        const held = x.status === "held" || x.status === "waiting";
        const members = x.members.length ? x.members : (offered.find((o) => o.id === x.groupId)?.members ?? []);
        const faces = members.map((id) => castOf(wg, id)).filter(Boolean);
        return (
          <div key={x.slot} data-slot-row={x.status} className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-x-2.5 border-t border-border py-2">
            {held && faces.length ? (
              <span aria-hidden className="relative h-11 w-11">
                {faces.slice(0, 2).map((c, i) => (
                  <Face key={c!.id} src={c!.photo} name={c!.name} className={`absolute top-0 size-8 rounded-[6px] ${i ? "bottom-0 right-0 top-auto shadow-[0_0_0_2px_var(--card)]" : "left-0"}`} />
                ))}
              </span>
            ) : (
              <span aria-hidden className="relative h-11 w-11">
                <i className="absolute left-0 top-0 size-8 rounded-[6px] outline-2 -outline-offset-2 outline-dashed outline-edge" />
                <i className="absolute bottom-0 right-0 size-8 rounded-[6px] bg-card outline-2 -outline-offset-2 outline-dashed outline-edge" />
              </span>
            )}
            <span className="min-w-0">
              <b className={`block truncate text-row ${held ? "" : "text-muted-foreground"}`}>{held ? (word === "pair" ? faces.map((c) => firstName(c!.name)).join(" & ") : null) || x.group || faces.map((c) => firstName(c!.name)).join(", ") || `Your ${word}` : offered.length ? `No ${word} yet` : `No ${word}`}</b>
              <small className="text-detail text-muted-foreground">
                {held
                  ? word === "pair" || !x.group ? `Scores the ${word === "pair" ? "two" : word}'s average` : `${plural(faces.length, "person", "people")} · scores their average`
                  : !offered.length
                    ? // BACKLOG 578.4: after the merge the show has no group to pick; "Choose one above" pointed at nothing.
                      `No ${word}s to pick now · it scores nothing`
                    : x.status === "dropped"
                      ? `Your ${word} broke up · choose one above`
                      : `Choose one above · no ${word}, it scores nothing`}
              </small>
            </span>
          </div>
        );
      })}
    </>
  );
}

// ---------- an Outlast (score.by place): a race to the end, each team its castaways in or out ----------

/** Someone who reached the end without winning it: a place, never "went home" (lib/game/exits.ts's rule). */
const finalist = (c: { won?: boolean; left: boolean; knocked: boolean; place: number | null }) => c.left && !c.won && !c.knocked && c.place != null;

/** An Outlast game: castaways score by how long they last (1 + every boot they outlast), so a team earns a point a boot for each
 *  of its castaways still in. */
export const outlastOf = (wg: GameView) => wg.page.facts.scoreBy === "place";

type OFace = GameView["cast"][number];
/** A person's team, still in first (most points first), then who went home, the latest out first. */
export function outlastTeam(wg: GameView, playerId: string): OFace[] {
  const ids = wg.table.find((r) => r.playerId === playerId)?.team ?? [];
  const faces = ids.map((id) => castOf(wg, id)).filter((c): c is OFace => !!c);
  // The show's winner first (they won it all: never "went home", BACKLOG 464's family), then still in, then the rest, the latest out first.
  return [...faces].sort((a, b) => Number(!!b.won) - Number(!!a.won) || Number(a.left) - Number(b.left) || (a.left ? (b.out ?? 0) - (a.out ?? 0) : (b.points ?? 0) - (a.points ?? 0)));
}
/** Gone home: left the show, and not as its winner. */
export const wentHome = (c: { left: boolean; won?: boolean }) => c.left && !c.won;
/** The most a team can still reach: its castaways still in as the last ones standing, the best of them outlasting every boot left. */
export function outlastReach(wg: GameView, total: number, stillIn: number): number {
  const onShow = wg.cast.filter((c) => !c.left).length;
  let more = 0;
  for (let j = 0; j < stillIn; j++) more += Math.max(0, onShow - 1 - j);
  return total + more;
}

/** One castaway in a team's strip: face over first name, gone home greyed with its episode (the name always goes with the face). */
function OutlastChip({ c, size = 40, place = null, onTap }: { c: OFace; size?: number; /** One from each: the tribe whose place they fill. */ place?: { word: string; colour?: string | null } | null; onTap: () => void }) {
  const gone = wentHome(c);
  return (
    <button type="button" data-outlast-face={c.won ? "won" : gone ? "out" : "in"} onClick={onTap} aria-label={`${c.name}${c.won ? ", won it all" : gone ? `, went home Ep ${c.out ?? ""}` : ", still in"}`} className="flex flex-col items-center text-center" style={{ width: size + 12 }}>
      <Face src={c.photo} name={c.name} className={`rounded-[8px] ${gone ? "opacity-40 grayscale" : ""}`} style={{ width: size, height: size }} />
      <b className={`mt-0.5 max-w-full text-[11.5px] leading-tight ${gone ? "font-semibold text-muted-foreground" : ""}`}>
        <FitLine sizes={[11.5, 10.5]}>{firstName(c.name)}</FitLine>
      </b>
      {place && <GroupTag word={place.word} colour={place.colour} />}
      {c.won ? <small className="text-[10.5px] font-bold leading-tight text-good">Won</small> : gone && <small className="text-[10.5px] leading-tight text-muted-foreground">{finalist(c) ? ord(c.place!) : `Ep ${c.out ?? "?"}`}</small>}
    </button>
  );
}

/** Standings for an Outlast (docs/design-round/outlast-page.md): the last boot and whose team it hit, first; then the race, a row a
 *  person, their team as faces (still in bright and first, gone home greyed with the episode), their total, and the race in its rate:
 *  how many still in (a point a boot each) and the most they could still reach. */
export function OutlastStandings({ show, wg, gl, drill }: { show: ShowData; wg: GameView; gl: GlanceM; drill: DrillState }) {
  const rev = !!wg.page.facts.reverse;
  const last = gl.through;
  const boot = wg.cast.filter((c) => c.left && c.out === last);
  const hit = (id: string) => gl.field.filter((p) => (wg.table.find((r) => r.playerId === p.playerId)?.team ?? []).includes(id));
  const whose = (id: string) => {
    const xs = hit(id);
    return xs.length ? `off ${andList(xs.map((x) => (x.you ? "your" : `${x.first}'s`)))} team${xs.length > 1 ? "s" : ""}` : "on nobody's team";
  };
  const cast = (id: string) => drill.open({ kind: "cast", id, episode: last });
  // The race (lane 3, l3-shape.md §C): an Outlast is a points race too, so its Standings lead with the season's line as the Ladder's
  // do (2+ episodes seen, while the season runs); each row's swatch by its total, the row's total tapped lights its line.
  const look = useLook();
  const [lit, setLit] = useState<string | null>(null);
  const firstEp = Math.max(1, wg.from ?? 1);
  const race =
    !wg.over && gl.field.length > 1
      ? seasonRaceOf({
          episodes: Array.from({ length: Math.max(0, wg.through - firstEp + 1) }, (_, i) => firstEp + i),
          rows: wg.plays.rows as Parameters<typeof seasonRaceOf>[0]["rows"],
          table: wg.table.map((r) => ({ playerId: r.playerId, userId: r.userId ?? null, name: r.name })),
          you: gl.you?.playerId ?? null,
        })
      : null;
  const toneOf = race ? raceTone(race.race, lit, (id) => look.colour(id)) : null;
  const [at, setAt] = useState<number | null>(null);
  const stepName = (i: number) => epName(show.words, firstEp + i - 1, "short");
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3" data-outlast-standings>
      {race && (
        <section className="rounded-[14px] bg-card px-3.5 pb-2 pt-1" data-standings-race style={{ "--race-ground": "var(--card)" } as CSSProperties}>
          <RaceChart race={race.race} caption="Points after each episode" unit="Points" top={race.top} xLabels={race.labels.map((l, i) => (l ? epName(show.words, firstEp + i, "short") : null))} lit={lit} onLit={setLit} at={at} onAt={setAt} aside={<ScrubStep at={at} n={race.race.steps.length} name={stepName} onAt={setAt} />} />
          {at != null && <ThenRows race={race.race} at={at} name={stepName(at)} gl={gl} say={num} onNow={() => setAt(null)} />}
        </section>
      )}
      {/* The last episode's departures shown, not told (lane 1 part 5, the main session's read: a paragraph of "went home, off Riley's
          team"): each castaway's face, the winner first and lit with "Won it all", who went home greyed; under each, whose team they
          were on as faces, or "nobody's". */}
      {last > 0 && at == null && (
        <section data-outlast-night aria-label={`${epName(show.words, last, "long")}: ${boot.length ? boot.map((c) => `${firstName(c.name)} ${c.won ? "won it all" : "went home"}, ${whose(c.id).replace(/^off /, "on ")}`).join("; ") : "nobody went home"}`}>
          <h3 className="mb-2 type-label text-muted-foreground">{epName(show.words, last, "long")}</h3>
          {boot.length ? (
            <div aria-hidden className="flex flex-wrap gap-x-3 gap-y-3">
              {[...boot.filter((c) => c.won), ...boot.filter((c) => !c.won)].map((c) => {
                const owners = hit(c.id);
                return (
                  <button key={c.id} type="button" onClick={() => cast(c.id)} className="nd-press flex w-[64px] flex-col items-center gap-1 text-center">
                    <span className="relative">
                      <Face src={c.photo} name={c.name} out={!c.won && !finalist(c)} className={`size-12 rounded-[3px] object-cover object-[50%_18%] ${c.won || finalist(c) ? "" : "grayscale"}`} />
                    </span>
                    <span className="w-full truncate text-[12.5px] font-semibold">{firstName(c.name)}</span>
                    <span className={`text-[10.5px] font-extrabold uppercase leading-none tracking-[0.04em] ${c.won ? "text-good" : finalist(c) ? "text-foreground" : "text-live"}`}>{c.won ? "Won it all" : finalist(c) ? `Finished ${ord(c.place!)}` : "Went home"}</span>
                    <span className="flex min-h-[18px] items-center justify-center gap-0.5">
                      {owners.length ? owners.slice(0, 3).map((o) => <PersonTile key={o.playerId} id={o.userId ?? o.playerId} name={o.name} size={18} you={o.you} bot={o.bot} />) : <span className="text-badge text-muted-foreground">nobody&apos;s</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-row text-muted-foreground">Nobody went home</p>
          )}
        </section>
      )}
      {at == null && <section className="rounded-[14px] bg-card px-3 py-1">
        {gl.byPlace.map((p) => {
          const team = outlastTeam(wg, p.playerId);
          const inn = team.filter((c) => !c.left).length;
          const champ = team.find((c) => c.won);
          // The best any of theirs did, once it's over.
          const top = wg.over ? (team.filter((c) => c.left && c.place != null).sort((a, b) => a.place! - b.place!)[0] ?? null) : null;
          return (
            <div key={p.playerId} data-outlast-row={p.you ? "you" : p.first} className={`-mx-3 border-t border-border px-3 py-2.5 first:border-t-0 ${p.you ? "chosen" : ""}`}>
              <div className="grid grid-cols-[30px_30px_minmax(0,1fr)_auto] items-center gap-x-2.5">
                <span className={`type-num text-center text-num-row ${p.you ? "text-foreground" : "text-muted-foreground"}`}>{ord(p.place)}</span>
                {/* Lit, its face is ringed in its line's colour (no swatch beside the total: the sports lane's settled fix). */}
                <span className="block rounded-[3px]" style={toneOf && !p.you && lit === (p.userId ?? p.playerId) ? { outline: `2px solid ${toneOf(p.userId ?? p.playerId).stroke}`, outlineOffset: 1 } : undefined}>
                  <PersonTile id={p.userId ?? p.playerId} name={p.name} size={30} you={p.you} bot={p.bot} />
                </span>
                <button type="button" onClick={() => (p.you ? drill.open({ kind: "person", playerId: p.playerId, episode: null }) : drill.open({ kind: "you-them", playerId: p.playerId }))} className="min-w-0 text-left">
                  <b className="block truncate text-body">{p.you ? "You" : p.first}</b>
                  <small className="block text-detail leading-snug text-muted-foreground">
                    {/* The rule once, under the rows; each row its count (lane 3 part 4's check: the rule four times over read as noise). */}
                    {champ ? `${firstName(champ.name)} won it all` : inn ? `${inn} still in` : top ? `${firstName(top.name)} went furthest · ${ord(top.place!)}` : "none still in"}
                    {!rev && inn > 0 ? ` · could reach ${num(p.value + reachLeft(wg, p.playerId))}` : ""}
                  </small>
                </button>
                {toneOf ? (
                  <button type="button" aria-pressed={lit === (p.userId ?? p.playerId)} aria-label={`${p.you ? "Your" : `${p.first}'s`} line on the race`} onClick={() => setLit((l) => (l === (p.userId ?? p.playerId) ? null : (p.userId ?? p.playerId)))} className="inline-flex items-center gap-2">
                    <b className="type-num text-right text-num-lead">{num(p.value)}</b>
                  </button>
                ) : (
                  <b className="type-num text-right text-num-lead">{num(p.value)}</b>
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-1 gap-y-1.5 pl-[54px]" data-outlast-team>
                {team.map((c) => (
                  <OutlastChip key={c.id} c={c} place={wg.season?.places?.[c.id]} onTap={() => cast(c.id)} />
                ))}
              </div>
            </div>
          );
        })}
      </section>}
    </div>
  );
}

/** Scores for an Outlast (an episode): the boot, and whose team it hit; then everyone's night, a row a person: their points for it
 *  (a point for each of theirs still in after it) and who's still in, the one they lost greyed. */
export function OutlastNight({ show, wg, gl, ep, drill }: { show: ShowData; wg: GameView; gl: GlanceM; ep: number; drill: Pick<DrillState, "open"> }) {
  const rows = playsOf(gl, wg, ep).sort((a, b) => b.total - a.total);
  const boot = wg.cast.filter((c) => c.left && c.out === ep);
  const teamAt = (pid: string) => outlastTeam(wg, pid).filter((c) => !c.left || (c.out ?? 0) >= ep);
  const rev = !!wg.page.facts.reverse;
  const holders = (id: string) => gl.field.filter((p) => (wg.table.find((r) => r.playerId === p.playerId)?.team ?? []).includes(id));
  const cast = (id: string) => drill.open({ kind: "cast", id, episode: ep });
  const places: number[] = [];
  rows.forEach((r, i) => places.push(i > 0 && r.total === rows[i - 1].total ? places[i - 1] : i + 1));
  // A row's number split where it holds more than its castaways' points (lane 3, l3-shape.md §B): "+2 still in · +4 side bets", from
  // who they held then (the grid's square) and the side bets that paid them that episode (kept as history since they were dropped,
  // BACKLOG 607: wg.bets, the lines the table counts); never a guess.
  const booted = boot.filter((c) => !c.won).length;
  const split = (pid: string, total: number): string | null => {
    const bets = wg.bets?.episodes.find((e) => e.episode === ep)?.points[pid] ?? 0;
    if (!bets || rev) return null;
    const q = wg.plays.rows[pid]?.find((x) => x.episode === ep);
    if (!q?.held) return null;
    const start = ep === Math.max(1, wg.from ?? 1) ? q.held.length : 0;
    const still = (q.held.length - (q.left?.length ?? 0)) * booted;
    if (start + still + bets !== total) return null;
    return [start ? `+${num(start)} to start` : null, still ? `+${num(still)} still in` : null, `${signed(bets)} side bets`].filter(Boolean).join(" · ");
  };
  return (
    <>
      {boot.length ? (
        boot.map((c) => {
          const hs = holders(c.id);
          return (
            <div key={c.id} data-outlast-boot className="mb-2 grid grid-cols-[56px_minmax(0,1fr)] items-center gap-3 rounded-[12px] bg-secondary p-2.5">
              <button type="button" aria-label={c.name} onClick={() => cast(c.id)}>
                <Face src={c.photo} name={c.name} className={`size-14 rounded-[10px] ${c.won ? "" : "grayscale"}`} />
              </button>
              <span className="min-w-0">
                <b className="block text-[16.5px]">
                  {c.won ? `${firstName(c.name)} won it all` : finalist(c) ? `${firstName(c.name)} finished ${ord(c.place!)}` : `${firstName(c.name)} went home${c.place ? ` · ${ord(c.place)}` : ""}`}
                </b>
                <small className="text-detail text-muted-foreground">
                  {hs.length ? `Off ${andList(hs.map((h) => (h.you ? "your" : `${h.first}'s`)))} team${hs.length > 1 ? "s" : ""}.` : "On nobody's team."} Everyone still in earned a point.
                </small>
              </span>
            </div>
          );
        })
      ) : (
        <p className="mb-2 text-[14.5px] text-muted-foreground">Nobody went home in {epName(show.words, ep, "short")}.</p>
      )}
      <div className="border-t border-border">
        {rows.map((r, i) => {
          const team = teamAt(r.person.playerId);
          return (
            <div key={r.person.playerId} data-outlast-night-row className={`grid grid-cols-[22px_30px_minmax(0,1fr)_auto] items-center gap-x-2.5 border-b border-border py-2 ${r.person.you ? "chosen -mx-3.5 px-3.5" : ""}`}>
              <span className="type-num text-center text-num-row text-muted-foreground">{places[i]}</span>
              <PersonTile id={r.person.userId ?? r.person.playerId} name={r.person.name} size={30} you={r.person.you} bot={r.person.bot} />
              <span className="min-w-0">
                <b className="block truncate text-row">{r.person.you ? "You" : r.person.first}</b>
                <span className="mt-1 flex flex-wrap gap-1">
                  {team.map((c) => (
                    <button key={c.id} type="button" aria-label={c.name} onClick={() => cast(c.id)} className="relative">
                      <Face src={c.photo} name={c.name} className={`size-8 rounded-[6px] ${c.out === ep ? "opacity-40 grayscale" : ""}`} />
                    </button>
                  ))}
                  {!team.length && <small className="text-detail text-muted-foreground">none still in</small>}
                </span>
                {split(r.person.playerId, r.total) && (
                  <small data-outlast-split className="mt-1 block text-detail leading-snug text-muted-foreground">
                    {split(r.person.playerId, r.total)}
                  </small>
                )}
              </span>
              <b className={`type-num text-right text-num ${r.total > 0 ? "" : "text-muted-foreground"}`}>{r.total ? signed(r.total) : "0"}</b>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-detail text-muted-foreground">A point for each of theirs still in after {epName(show.words, ep, "short")}. Tap a face for their season.</p>
    </>
  );
}

// ---------- a game played on a card of objectives (objectives, weeks won): docs/design-round/objectives-page.md ----------

type CardDay = NonNullable<NonNullable<GameView["card"]>["next"]>;

/** Who did a card's moment in an episode (castWeeks' moments: every moment, by its key), as faces. */
function didIt(wg: GameView, momentId: string, ep: number): GameView["cast"] {
  const m = wg.castWeeks?.moments;
  const i = wg.castWeeks?.episodes.indexOf(ep) ?? -1;
  if (!m || i < 0) return [];
  const at = m.keys.indexOf(momentId);
  if (at < 0) return [];
  return Object.entries(m.of)
    .filter(([, weeks]) => (weeks[i] ?? []).some((x) => x[0] === at && x[2] > 0))
    .map(([id]) => castOf(wg, id))
    .filter((c): c is GameView["cast"][number] => !!c);
}

/** An episode's card: its objectives, each with what ticking it is worth. Before the episode (My picks) a plain list with the card's
 *  whole worth; after it (Scores) each ticked or not, with who ticked it. */
export function CardStrip({ show, wg, day, played = false, onCast }: { show: ShowData; wg: GameView; day: CardDay; played?: boolean; onCast?: (id: string) => void }) {
  const ep = epName(show.words, day.episode, "short");
  const total = day.moments.reduce((n, m) => n + m.worth, 0);
  if (!day.moments.length)
    return <p data-card-strip="waiting" className="mt-2 rounded-[10px] bg-secondary px-3 py-2.5 text-detail text-muted-foreground">{ep}&apos;s goals show once they&apos;re chosen.</p>;
  // Every goal worth the same says so once (lane 8 part 4: five "+1"s and five numbered boxes).
  const same = day.moments.every((m) => m.worth === day.moments[0].worth);
  const rows = day.moments.map((m) => ({ m, who: played ? didIt(wg, m.id, day.episode) : [] }));
  const ticked = rows.filter((r) => r.who.length).length;
  return (
    <section data-card-strip={played ? "played" : "next"} className="mt-2.5 rounded-[12px] bg-secondary px-3 pb-1.5 pt-2.5">
      <div className="flex items-baseline justify-between gap-2.5">
        <b className="text-row">{ep}&apos;s goals</b>
        <small className="text-detail text-muted-foreground">{played ? `${ticked} of ${rows.length} happened` : same ? `${plural(day.moments[0].worth, "point")} each` : `up to ${plural(total, "point")}`}</small>
      </div>
      <ul className="mt-1.5">
        {rows.map(({ m, who }) => {
          const hit = who.length > 0;
          return (
            <li key={m.id} data-card-moment={m.id} data-ticked={played ? (hit ? "yes" : "no") : undefined} className="grid min-h-[36px] grid-cols-[24px_minmax(0,1fr)_auto_auto] items-center gap-x-2.5 border-t border-border/70 py-1 first:border-t-0">
              <span aria-hidden className={`grid size-6 place-items-center rounded-[6px] ${played ? (hit ? "bg-good text-good-foreground" : "shadow-[inset_0_0_0_1.5px_var(--edge)]") : ""}`}>
                {hit ? <Check className="size-4" strokeWidth={3} /> : !played && <i className="size-1 rounded-full bg-muted-foreground" />}
              </span>
              <span className={`min-w-0 text-[14.5px] leading-snug ${played && !hit ? "text-muted-foreground" : ""}`}>{m.label}</span>
              <span className="flex -space-x-1.5">
                {who.slice(0, 3).map((c) => (
                  <button key={c.id} type="button" aria-label={c.name} onClick={() => onCast?.(c.id)} className="relative">
                    <Face src={c.photo} name={c.name} className="size-7 rounded-[6px] shadow-[0_0_0_2px_var(--secondary)]" />
                  </button>
                ))}
              </span>
              {(played || !same) && <b className={`type-num text-right text-num-row ${played && !hit ? "text-muted-foreground" : ""}`}>+{num(m.worth)}</b>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}


// ---------- the draft board, kept after the draft (lane 3, docs/design-round/l3-shape.md §A) ----------

/** Who drafted best, from the board's columns (each seat's sum of what its picks have earned in this game since): the top seats and
 *  their sum, or null before anything has scored. */
export function draftedBest(sums: Map<string, number>): { ids: string[]; points: number } | null {
  const top = Math.max(0, ...sums.values());
  if (top <= 0) return null;
  return { ids: [...sums].filter(([, v]) => v === top).map(([id]) => id), points: top };
}

/**
 * The draft board kept (the user, 2026-12-19: "who drafted best"): the draft as it was made, a column a seat in draft order, a row a
 * round, each pick's face with what that castaway has earned in this game since (whoever held them: how the pick has done), grey with
 * "Out Ep 5" once gone home, "Dropped Ep 4" where its drafter let them go; each column's sum at its foot and the verdict over it; the
 * best single pick named under its face (ties to the later pick). On Standings after the draft, and under Final at the end.
 */
export function KeptBoard({ show, wg, gl, drill }: { show: ShowData; wg: GameView; gl: GlanceM; drill: Pick<DrillState, "open"> }) {
  const b = wg.board;
  if (!b || !b.picks.length) return null;
  const seats = b.order.map((id) => ({ id, person: gl.field.find((p) => p.playerId === id), picks: b.picks.filter((x) => x.playerId === id) })).filter((x) => x.person && x.picks.length);
  if (!seats.length) return null;
  // A market counts money: what each is worth now (lane 8 part 4's check: the auction praised points, which decide nothing there).
  const market = wg.market ?? null;
  const pts = (cid: string) => (market ? (market.price[cid]?.now ?? 0) : (castOf(wg, cid)?.points ?? 0));
  const sums = new Map(seats.map((x) => [x.id, x.picks.reduce((s, p) => s + pts(p.castawayId), 0)]));
  const best = draftedBest(sums);
  // An auction (lane 3 part 2, budget F): its rows are no rounds (each column dearest first, as the bids settled), each column's
  // spend at its foot, the verdict in money, and the best single pick is the best buy (most points a dollar, ties to the cheaper).
  const auction = b.picks.some((x) => typeof x.price === "number");
  const spent = (id: string) => wg.prices?.spent[id] ?? b.picks.filter((x) => x.playerId === id).reduce((s, x) => s + (x.price ?? 0), 0);
  const money = (n: number) => `$${num(n)}`;
  const who = (id: string) => {
    const p = gl.field.find((x) => x.playerId === id)!;
    return p.you ? "You" : p.first;
  };
  // Whose picks have earned most, a fact (lane 3 part 4's check: "Sam drafted best" beside 4th place read as a judgement against the
  // standings, which count only what was started or counted).
  const whose = (id: string) => (who(id) === "You" ? "Your" : `${who(id)}'s`);
  const verdict = market
    ? wg.over
      ? "What each went for"
      : best
        ? `${andWords([...best.ids].sort((a, b) => Number(who(b) === "You") - Number(who(a) === "You")).map(whose))} buys are worth most now · ${money(best.points)} for ${money(spent(best.ids[0]))}`
        : "What each went for"
    : !best
    ? "Whose picks earned most shows after the first results"
    : best.ids.length === 1
      ? `${whose(best.ids[0])} ${auction ? "buys" : "picks"} earned most · ${plural(best.points, "point")}${auction ? ` for ${money(spent(best.ids[0]))}` : ""}`
      : `${andWords([...best.ids].sort((a, b) => Number(who(b) === "You") - Number(who(a) === "You")).map(whose))} ${auction ? "buys" : "picks"} earned most · ${plural(best.points, "point")} each`;
  const steal = auction
    ? ([...b.picks].filter((x) => pts(x.castawayId) > 0 && (x.price ?? 0) > 0).sort((x, y) => pts(y.castawayId) / y.price! - pts(x.castawayId) / x.price! || x.price! - y.price!)[0] ?? null)
    : ([...b.picks].filter((x) => pts(x.castawayId) > 0).sort((x, y) => pts(y.castawayId) - pts(x.castawayId) || y.n - x.n)[0] ?? null);
  const rounded = b.logged && !auction;
  const rounds = Math.max(...seats.map((x) => x.picks.length));
  const wide = seats.length > 5;
  const col = wide ? "68px" : `minmax(0,1fr)`;
  const grid = { gridTemplateColumns: `${rounded ? "30px " : ""}repeat(${seats.length}, ${col})` };
  return (
    <section data-kept-board aria-label="The draft board" className="rounded-[14px] bg-card px-3 py-3">
      <h2 className="text-[17px] font-bold leading-tight">{auction ? "The auction" : b.dealt ? "The draft board · dealt at random" : "The draft board"}</h2>
      <p data-drafted-best className="mt-0.5 text-[14.5px] leading-snug text-muted-foreground">
        {verdict}
        {!b.logged && " · picks shown in no particular order"}
      </p>
      <div className={`mt-3 ${wide ? "-mx-3 overflow-x-auto px-3 [mask-image:linear-gradient(to_right,black_85%,transparent)]" : ""}`}>
        <div className="grid gap-x-1.5" style={grid}>
          {rounded && <span />}
          {seats.map((x) => (
            <span key={x.id} className={`flex flex-col items-center gap-1 rounded-t-[10px] pb-2 pt-1.5 ${x.person!.you ? "chosen border-t-2 border-foreground" : ""}`}>
              <PersonTile id={x.person!.userId ?? x.person!.playerId} name={x.person!.name} size={28} you={x.person!.you} bot={x.person!.bot} />
              <b className="max-w-full truncate text-[12.5px]">{x.person!.you ? "You" : x.person!.first}</b>
            </span>
          ))}
          {Array.from({ length: rounds }, (_, r) => (
            <BoardRow key={r} r={r} logged={rounded} seats={seats} wg={wg} steal={market && wg.over ? null : steal} worth={market ? pts : null} stealWord={auction ? "Best buy" : "Best pick"} onCast={(id) => drill.open({ kind: "cast", id, episode: gl.through })} words={show.words} />
          ))}
          {rounded && <span />}
          {seats.map((x) => (
            <span key={x.id} data-board-sum={x.person!.you ? "you" : x.person!.first} className={`flex flex-col items-center rounded-b-[10px] pb-2 pt-1.5 ${x.person!.you ? "chosen" : ""}`}>
              <b className="type-num text-num leading-none">{market ? money(sums.get(x.id) ?? 0) : num(sums.get(x.id) ?? 0)}</b>
              {/* What its picks earned, whoever started them: not the seat's standing (the check: "7 points" beside a standing of 14). */}
              <small className="text-[10.5px] text-muted-foreground">{market ? "now" : `from ${auction ? "buys" : "picks"}`}</small>
              {auction && <small data-board-spent className="text-[10.5px] text-muted-foreground">for {money(spent(x.id))}</small>}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

const andWords = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

function BoardRow({ r, logged, seats, wg, steal, worth = null, stealWord, onCast, words }: { r: number; logged: boolean; seats: { id: string; person?: GPerson; picks: NonNullable<GameView["board"]>["picks"] }[]; wg: GameView; steal: { castawayId: string } | null; /** A market: what each is worth now, in place of points. */ worth?: ((id: string) => number) | null; stealWord: string; onCast: (id: string) => void; words: ShowData["words"] }) {
  return (
    <>
      {logged && <span className="type-label self-center pb-5 text-muted-foreground">{seats.some((x) => x.picks[r]?.kept) && seats.every((x) => !x.picks[r] || x.picks[r].kept) ? "Kept" : ord(r + 1 - seats[0].picks.filter((p, i) => i < r && p.kept).length)}</span>}
      {seats.map((x) => {
        const pk = x.picks[r];
        const c = pk ? castOf(wg, pk.castawayId) : null;
        if (!pk || !c) return <span key={x.id} className={x.person?.you ? "chosen" : ""} />;
        const gone = c.left && !c.won && (pk.dropped == null || (c.out ?? 0) <= pk.dropped);
        const dropped = !gone && pk.dropped != null;
        const note = c.won ? "Won it all" : gone ? `Out ${epName(words, c.out ?? 0, "short")}` : dropped ? `Dropped ${epName(words, pk.dropped!, "short")}` : null;
        const isSteal = steal?.castawayId === c.id;
        return (
          <button key={x.id} type="button" data-board-pick={c.id} onClick={() => onCast(c.id)} aria-label={`${c.name}, ${num(c.points ?? 0)} points${typeof pk.price === "number" ? `, bought for $${num(pk.price)}` : ""}${note ? `, ${note}` : ""}${isSteal ? `, ${stealWord.toLowerCase()}` : ""}`} className={`nd-press flex min-w-0 flex-col items-center px-0.5 pb-2.5 text-center ${x.person?.you ? "chosen" : ""}`}>
            <Face src={c.photo} name={c.name} className={`size-11 rounded-[8px] object-cover object-[50%_18%] ${gone || dropped ? "opacity-40 grayscale" : ""}`} />
            <b className={`mt-1 max-w-full truncate text-[11.5px] leading-tight ${gone || dropped ? "font-semibold text-muted-foreground" : ""}`}>{firstName(c.name)}</b>
            <small className="text-badge leading-tight text-muted-foreground">
              {worth ? `now $${num(worth(c.id))}` : plural(c.points ?? 0, "point")}
            </small>
            {typeof pk.price === "number" && <small className="text-badge leading-tight text-muted-foreground">{worth ? "paid " : ""}${num(pk.price)}</small>}
            {pk.kept && <small className="text-badge leading-tight text-muted-foreground">Kept</small>}
            {note && <small className={`text-badge leading-tight ${c.won ? "font-bold text-good" : "text-muted-foreground"}`}>{note}</small>}
            {isSteal && <small data-best-pick className="text-badge font-bold leading-tight text-good">{stealWord}</small>}
          </button>
        );
      })}
    </>
  );
}
