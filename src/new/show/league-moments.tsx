"use client";

import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, ChevronRight } from "lucide-react";
import type { WaiverMove, WaiverWeek } from "@/lib/game/waiver-view";
import { epName } from "@/lib/game/show-words";
import type { GameView } from "@/lib/game/game-view";
import { firstName, num, ord, plural, rec, signed, type GlanceM, type GPerson } from "@/lib/game/glance";
import { lockTime } from "../clock";
import { useGameQuestions, waivers as waiverApi } from "../data";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { StatTable } from "../stats/stat-table";
import type { ShowData } from "../screens/show-space";
import { episodesOf } from "../screens/show-space";
import type { DrillState } from "./game-sheets";
import { InPlaceQuestions } from "./game-page-parts";
import { Face } from "./parts";
import { PersonTile, useLook } from "./people-look";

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
export function FinalePanel({ show, wg, gl, picks, onPlayer }: { show: ShowData; wg: GameView; gl: GlanceM; picks: ReturnType<typeof useFinalePicks>; onPlayer: (id: string, name: string) => void }) {
  const seasonId = show.header?.seasonId ?? "";
  const ep = wg.lineup?.episode ?? gl.now.ep;
  const locks = picks.qs.map((q) => q.closesAt).filter((x): x is string => !!x)[0] ?? wg.lineup?.locksAt ?? wg.lineup?.airsAt ?? null;
  const you = gl.you;
  const lead = gl.byPlace[0];
  const second = gl.byPlace.find((p) => p !== lead);
  const standing = !you || !lead ? "" : lead.you ? `you lead by ${num(you.value - (second?.value ?? 0))}` : `${lead.first} leads by ${num(lead.value - you.value)}`;
  const due = picks.due.length > 0;
  return (
    <section data-mine-panel="finale" data-due={due ? "yes" : "no"} className={`rounded-[14px] bg-card p-3.5 ${due ? "shadow-[inset_0_0_0_2px_var(--chyron-line)]" : "shadow-[inset_0_0_0_1.5px_var(--edge)]"}`}>
      <div className="flex items-baseline justify-between gap-2.5">
        <b className="min-w-0 text-[17px]">
          {epName(show.words, ep, "short")} · the finale <X2 />
        </b>
        {locks && <span className={`flex-none whitespace-nowrap text-[13px] font-bold ${due ? "text-chyron-line" : "text-muted-foreground"}`}>Locks {lockTime(Date.parse(locks))}</span>}
      </div>
      <p data-finale-stakes className="mt-1 text-[13.5px] text-muted-foreground">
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
                  <b className="block text-[15.5px]">You said {andList(was.map((c) => firstName(c.name)))}</b>
                  <small className="text-[13px] text-muted-foreground">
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

/** The ×2 chip on a move's head (the finale counts double). */
export const X2 = () => (
  <span data-x2 className="ml-1.5 inline-grid h-[22px] place-items-center rounded-[4px] bg-foreground px-1.5 align-[2px] text-[13px] font-extrabold text-background">
    ×2
  </span>
);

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
  const unit = gl.design.value === "streak" ? "in a row" : gl.design.value === "weeks" ? "won" : "pts";
  for (const p of gl.byPlace) {
    if (p.place > 3) continue;
    const at = groups.find((x) => x[0] === p.place);
    if (at) at[1].push(p);
    else groups.push([p.place, [p], `${num(p.value)} ${unit}`]);
  }
  return { list, podium: groups.slice(0, 3) };
}

export const wonBy = (ps: GPerson[]) => andList(ps.map((p) => (p.you ? "You" : p.first)));
const placeWords = (p: GPerson) => (p.tied ? `tied ${ord(p.place)}` : ord(p.place));

/** The header's line once it's over: the winner's tile, "Final · Sam won", and you. */
export function FinalLine({ gl, champs }: { gl: GlanceM; champs: Champs }) {
  const you = gl.you;
  const youWon = champs.list.some((p) => p.you);
  return (
    <div data-your-line data-final-line className="relative mx-4 mt-2 flex min-h-[52px] items-center gap-2.5 rounded-[12px] bg-card px-3 py-2.5">
      {champs.list.slice(0, 2).map((p) => (
        <PersonTile key={p.playerId} id={p.userId ?? p.playerId} name={p.name} size={30} you={p.you} bot={p.bot} />
      ))}
      <span className="min-w-0 text-[14.5px] leading-[1.3] text-muted-foreground">
        <b className="text-[15.5px] text-foreground">Final · {wonBy(champs.list)} won</b>
        {youWon ? (champs.list.length > 1 ? " · a tie" : "") : you ? ` · you ${placeWords(you)} of ${gl.field.length}` : ""}
      </span>
    </div>
  );
}

/** Final, the first tab once the game is over: the podium, your season as a picture, the season's best, your season picks. */
export function FinalTab({ show, wg, gl, drill, again }: { show: ShowData; wg: GameView; gl: GlanceM; drill: DrillState; again: ReactNode }) {
  const champs = championsOf(wg, gl);
  return (
    <div data-final-tab>
      <Podium podium={champs.podium} onPerson={(id) => drill.open({ kind: "you-them", playerId: id })} />
      {gl.you && <YourSeason show={show} wg={wg} gl={gl} />}
      <SeasonBest show={show} wg={wg} gl={gl} champ={champs.list[0] ?? null} />
      <YourSeasonPicks show={show} wg={wg} />
      <div className="mt-4">{again}</div>
    </div>
  );
}

function Podium({ podium, onPerson }: { podium: [number, GPerson[], string][]; onPerson: (id: string) => void }) {
  const [p1, p2, p3] = podium;
  const col = (x: [number, GPerson[], string] | undefined, step: 1 | 2 | 3) => {
    if (!x) return <span />;
    const [place, ps, words] = x;
    const shown = ps.length > 2 ? [...ps.filter((p) => p.you), ...ps.filter((p) => !p.you)].slice(0, 2) : ps;
    const size = step === 1 ? (ps.length > 1 ? 44 : 60) : ps.length > 1 ? 34 : 46;
    const name = ps.length > 2 ? `${shown.map((p) => (p.you ? "You" : p.first)).join(", ")} and ${ps.length - 2} more` : wonBy(ps);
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
          <b className="mt-2 block max-w-full truncate text-[16px]">{name}</b>
        )}
        <small className="mt-0.5 block text-[13px] text-muted-foreground">{words}</small>
        <span className={`type-num mt-2 grid w-full place-items-center rounded-t-[8px] text-[26px] ${step === 1 ? "h-[84px] bg-foreground text-background" : step === 2 ? "h-[58px] bg-secondary text-muted-foreground" : "h-[40px] bg-secondary text-muted-foreground"}`}>
          {ps.length > 1 ? `T${place}` : ord(place)}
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

/** Your season as a picture: a points game's place after each episode (everyone's faint, yours in your colour, the best and worst
 *  nights marked); head to head's points each episode and where your playoff ended; a pool's picks as faces. */
function YourSeason({ show, wg, gl }: { show: ShowData; wg: GameView; gl: GlanceM }) {
  const look = useLook();
  const you = gl.you!;
  const T = wg.through;
  const N = gl.field.length;
  const rows = wg.plays.rows as Record<string, { episode: number; points?: number | null; total?: number | null; pick?: { id: string; correct: boolean | null } | null }[]>;
  const pointsOf = (pid: string) => Array.from({ length: T }, (_, i) => rows[pid]?.find((s) => s.episode === i + 1)?.points ?? 0);
  const mine = pointsOf(you.playerId);
  const best = mine.indexOf(Math.max(...mine));
  const worst = mine.indexOf(Math.min(...mine));
  const epW = (i: number) => (i + 1 === T && wg.over ? "the finale" : epName(show.words, i + 1, "short"));
  const head = (b: ReactNode, line?: ReactNode) => (
    <>
      <b className="block text-[17px]">{b}</b>
      {line && <p className="mt-1 text-[13.5px] text-muted-foreground">{line}</p>}
    </>
  );
  if (gl.design.value === "streak") {
    const picks = you.picks.filter((k) => k.correct !== null).slice(-12);
    return (
      <section data-your-season className="mt-3 rounded-[14px] bg-card p-3.5">
        {head(`Your season · ${placeWords(you)} · ${num(you.value)} in a row`, `Your picks · ${you.picks.filter((k) => k.correct).length} of your ${you.picks.length} stayed`)}
        <div className="mt-2.5 grid gap-1" style={{ gridTemplateColumns: `repeat(${Math.max(6, Math.min(12, picks.length))}, minmax(0,1fr))` }}>
          {picks.map((k) => {
            const c = castOf(wg, k.castawayId);
            return (
              <span key={k.episode} role="img" aria-label={`${epName(show.words, k.episode, "long")}: ${c?.name ?? ""}, ${k.correct ? "stayed" : "went home"}`} className="relative">
                <Face src={c?.photo ?? null} name={c?.name} className="aspect-square w-full rounded-[6px]" />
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
      <section data-your-season className="mt-3 rounded-[14px] bg-card p-3.5">
        {head(`Your season · ${placeWords(you)} · ${rec(you.record)}`, exitOf(wg, gl))}
        <div className="mt-3 flex items-stretch gap-[3px]" role="img" aria-label={`Your points each episode: ${mine.map(signed).join(", ")}`}>
          {mine.map((p, i) => (
            <span key={i} className="flex min-w-0 flex-1 flex-col items-center">
              <span className="flex h-10 w-full items-end justify-center">{p > 0 && <i className="block w-full max-w-[14px] rounded-t-[2px] bg-foreground" style={{ height: `${Math.round((p / top) * 38) + 2}px` }} />}</span>
              <span className="flex h-4 w-full items-start justify-center border-t border-edge">{p < 0 && <i className="block w-full max-w-[14px] rounded-b-[2px] bg-muted-foreground" style={{ height: `${Math.round((-p / bot) * 14) + 2}px` }} />}</span>
              <small className="text-[10.5px] text-muted-foreground">{i + 1}</small>
            </span>
          ))}
        </div>
        <p className="mt-1.5 text-[13px] text-muted-foreground">
          Your points each episode · best {epW(best)}, {signed(mine[best])} · worst {epW(worst)}, {signed(mine[worst])}
        </p>
      </section>
    );
  }
  // A points game: everyone's place after each episode (the ladder as it stood), yours drawn over theirs.
  const cum = gl.field.map((p) => Array.from({ length: T }, (_, i) => rows[p.playerId]?.find((s) => s.episode === i + 1)?.total ?? 0));
  const placeAt = (pi: number, e: number) => 1 + cum.filter((c, qi) => qi !== pi && c[e] > cum[pi][e]).length;
  const W = 326, H = 128, L = 30, R = 34, Tp = 10, B = 22;
  const x = (e: number) => L + (e * (W - L - R)) / Math.max(1, T - 1);
  const y = (pl: number) => Tp + ((pl - 1) * (H - Tp - B)) / Math.max(1, N - 1);
  const yi = gl.field.indexOf(you);
  const line = (pi: number) => cum[pi].map((_, e) => `${x(e).toFixed(1)},${y(placeAt(pi, e)).toFixed(1)}`).join(" ");
  const before = T > 1 ? placeAt(yi, T - 2) : null;
  const end = placeAt(yi, T - 1);
  const story = before !== null && before !== end ? `${ord(before)} going into the finale · ${end > before ? "it dropped you" : "it lifted you"} to ${ord(end)}` : "Your place after each episode";
  const colour = look.colour(you.userId ?? you.playerId);
  return (
    <section data-your-season className="mt-3 rounded-[14px] bg-card p-3.5">
      {head(`Your season · ${placeWords(you)} of ${N} · ${plural(you.value, "pt")}`, story)}
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Your place after each episode: ${cum[yi].map((_, e) => ord(placeAt(yi, e))).join(", ")}`} className="mt-2 text-[11px]">
        {[1, N].map((pl) => (
          <text key={pl} x={L - 8} y={y(pl) + 4} textAnchor="end" className="fill-muted-foreground">
            {ord(pl)}
          </text>
        ))}
        {Array.from({ length: T }, (_, e) => (
          <text key={e} x={x(e)} y={H - 4} textAnchor="middle" className="fill-muted-foreground">
            {e + 1}
          </text>
        ))}
        {gl.field.map((p, pi) => (pi === yi ? null : <polyline key={p.playerId} points={line(pi)} fill="none" stroke="var(--edge)" strokeWidth={1.2} strokeOpacity={0.45} />))}
        <polyline points={line(yi)} fill="none" stroke={colour} strokeWidth={3} strokeLinejoin="round" />
        {cum[yi].map((_, e) => (
          <circle key={e} cx={x(e)} cy={y(placeAt(yi, e))} r={e === best || e === worst ? 5.5 : 3} fill={e === best ? "var(--good)" : e === worst ? "var(--live)" : colour} stroke="var(--card)" strokeWidth={e === best || e === worst ? 2 : 0} />
        ))}
        <text x={x(T - 1) + 8} y={y(placeAt(yi, T - 1)) + 4} className="fill-foreground font-extrabold">
          {ord(end)}
        </text>
      </svg>
      <p className="mt-1 text-[13px] text-muted-foreground">
        <i className="mr-1 inline-block size-2.5 rounded-full bg-good align-[-1px]" />
        Best night {epW(best)}, {signed(mine[best])} · <i className="mr-1 inline-block size-2.5 rounded-full bg-live align-[-1px]" />
        worst {epW(worst)}, {signed(mine[worst])}
      </p>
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
        return `${bestRec}out in the ${ri === po.bracket.length - 1 ? "final" : "semifinal"} to ${name(them)}, ${num(mine ?? 0)} to ${num(theirs ?? 0)}`.replace(/^./, (c) => c.toUpperCase());
      }
  return "Champion";
}

/** The season's best, three at most: the best night, the best call (the season picks settled), who carried the winner. */
function SeasonBest({ show, wg, gl, champ }: { show: ShowData; wg: GameView; gl: GlanceM; champ: GPerson | null }) {
  const seasonId = show.header?.seasonId ?? "";
  const q = useGameQuestions(seasonId, wg.leagueId, null, true);
  const out: [string, string, string][] = [];
  let bn: { p: GPerson; ep: number; total: number } | null = null;
  for (const p of gl.field) for (const w of p.row.weeks ?? []) if (!bn || w.total > bn.total) bn = { p, ep: w.episode, total: w.total };
  if (bn && bn.total > 0) out.push(["good", "Best night", `${bn.p.you ? "Your" : `${bn.p.first}'s`} ${epName(show.words, bn.ep, "short")}: ${signed(bn.total)}`]);
  const settled = (q.data?.questions ?? []).filter((x) => x.asked === "once" && x.verdict?.state === "known");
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
    <section data-season-best className="mt-5">
      <p className="mb-2 text-[12px] font-extrabold uppercase tracking-[0.06em] text-muted-foreground">The season&apos;s best</p>
      {out.slice(0, 3).map(([tone, tag, text]) => (
        <p key={tag} className="mb-2 flex items-baseline gap-2.5 text-[15px]">
          <span className={`flex-none rounded-[4px] px-2 py-0.5 text-[11.5px] font-extrabold uppercase tracking-[0.06em] ${tone === "good" ? "bg-good/20 text-good" : "bg-secondary text-muted-foreground"}`}>{tag}</span>
          <span className="min-w-0">{text}</span>
        </p>
      ))}
    </section>
  );
}

/** Your season picks, settled: "Who wins? You said Lewis: out Ep 6", "Final three: none right". */
function YourSeasonPicks({ show, wg }: { show: ShowData; wg: GameView }) {
  const q = useGameQuestions(show.header?.seasonId ?? "", wg.leagueId, null, true);
  const settled = (q.data?.questions ?? []).filter((x) => x.asked === "once" && x.verdict?.state === "known" && x.mine != null);
  if (!settled.length) return null;
  const finalists = new Set(rightOf(settled.find((x) => (x.pick ?? 1) > 1)?.verdict));
  return (
    <section data-season-picks className="mt-4">
      <p className="mb-1.5 text-[12px] font-extrabold uppercase tracking-[0.06em] text-muted-foreground">Your season picks</p>
      {settled.map((x) => {
        const ids = ([] as unknown[]).concat(x.mine).filter((a): a is string => typeof a === "string");
        const right = new Set(rightOf(x.verdict));
        const me = (x.people ?? []).find((p) => p.you);
        const pts = me?.earned ?? 0;
        let words: string;
        if ((x.pick ?? 1) === 1) {
          const c = castOf(wg, ids[0]);
          words = `You said ${firstName(c?.name)}: ${right.has(ids[0]) ? `right, ${signed(pts)}` : finalists.has(ids[0]) ? "made the final three" : c?.out ? `out ${epName(show.words, c.out, "short")}` : "not it"}`;
        } else {
          const hit = ids.filter((i) => right.has(i)).length;
          words = `${andList(ids.map((i) => firstName(castOf(wg, i)?.name)))}: ${hit ? `${hit} right, ${signed(pts)}` : "none right"}`;
        }
        return (
          <p key={x.id} className="mb-1 text-[15px]">
            <b>{x.ask}</b> <span className="text-muted-foreground">{words}</span>
          </p>
        );
      })}
    </section>
  );
}

// ---------- a waiver window: the block on My team, the claim sheet, the run's sheet ----------

const ordW = (n: number) => ["1st", "2nd", "3rd"][n - 1] ?? `${n}th`;

/** The waiver block (the lifecycle's section 1, "A waiver window"): above the lineup while a window is open, one of three states, one
 *  line and one action each. Owed: who went home, "Replace <name>" (the chyron) and the safety line; claimed: "Your claim's in" and
 *  Change; run: "You got Maggie" and everyone's moves. Null when the window has nothing of yours to say. */
export function WaiverBlock({ show, wg, wk, onClaim, onRun }: { show: ShowData; wg: GameView; wk: WaiverWeek; onClaim: () => void; onRun: () => void }) {
  const seasonId = show.header?.seasonId ?? "";
  const ep = (n: number) => epName(show.words, n, "short");
  const when = (iso: string | null | undefined) => (iso ? lockTime(Date.parse(iso)) : null);
  const faceOf = (id: string) => wk.team.find((f) => f.id === id) ?? wk.free.find((f) => f.id === id) ?? null;
  const box = (tone: "due" | "good" | "calm", kids: ReactNode, data: string) => (
    <section data-waiver-block={data} className={`mb-3 rounded-[14px] bg-card p-3.5 ${tone === "due" ? "shadow-[inset_0_0_0_2px_var(--chyron-line)]" : tone === "good" ? "shadow-[inset_0_0_0_2px_var(--good)]" : "shadow-[inset_0_0_0_1.5px_var(--edge)]"}`}>
      {kids}
    </section>
  );
  const head = (f: { photo: string | null; name: string } | null, title: string, line: string, grey = false) => (
    <div className="flex items-center gap-2.5">
      {f && <Face src={f.photo} name={f.name} out={grey} className={`size-11 flex-none rounded-[8px] ${grey ? "grayscale" : ""}`} />}
      <span className="min-w-0">
        <b className="block text-[17px] leading-tight">{title}</b>
        <small className="text-[13.5px] text-muted-foreground">{line}</small>
      </span>
    </div>
  );
  const swaps =
    wk.stage === "open" && wk.swapsLeft > 0 ? (
      <NavLink href={`${paths.showPage(seasonId, "waivers")}?game=${wg.leagueId}`} data-waiver-swap className="nd-press mt-3 flex min-h-11 items-center gap-2.5 border-t border-border pt-2.5 text-[14px] font-semibold text-muted-foreground">
        <ArrowLeftRight className="size-4 flex-none" aria-hidden />
        <span className="min-w-0 flex-1">Optional · {plural(wk.swapsLeft, "change")}: one of yours for a free castaway</span>
        <ChevronRight className="size-4 flex-none" aria-hidden />
      </NavLink>
    ) : null;
  if (wk.revealFirst) return box("calm", head(null, `Reveal ${ep(wk.revealFirst)} first`, "Who went home decides who you can replace"), "reveal");
  // The run: what you got, and free agency after it.
  const mine = wk.stage === "processed" ? (wk.run?.moves ?? []).filter((m) => m.you && m.add) : [];
  if (wk.stage === "processed" && wk.run) {
    const m = mine[0];
    return box(
      "good",
      <>
        {m ? head(m.add, `You got ${firstName(m.add!.name)}`, `${m.choice && m.choice > 1 ? `Your ${ordW(m.choice)} choice` : "Your 1st choice"}${m.drop ? `, for ${firstName(m.drop.name)}` : ""} · on your bench`) : head(null, "Waivers ran", "Nothing of yours changed")}
        {wk.freeAgency && wk.period?.until && <p className="mt-2.5 text-[14px] text-muted-foreground">Free agency until {when(wk.period.until)}: first come, first served</p>}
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
  if (!out) return swaps ? box("calm", <><b className="block text-[16px]">Waivers are open{wk.period?.due ? ` until ${when(wk.period.due)}` : ""}</b>{swaps}</>, "open") : null;
  if (wk.nobodyFree) return box("calm", head(out, `${firstName(out.name)} went home in ${ep(out.out ?? wg.through)}`, "Nobody's free to come in: everyone still in is on a team", true), "nobody");
  const claim = wk.spots.find((x) => x.dropId === dropId)?.addIds ?? [];
  const pos = wk.order.findIndex((o) => o.you) + 1;
  const safety = [wk.period?.due ? `Claims run ${when(wk.period.due)}` : null, !wk.shared && pos > 0 ? `you claim ${ordW(pos)} of ${wk.order.length}` : null].filter(Boolean).join(" · ");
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
            <b className="block text-[16px] leading-tight">Your claim&apos;s in: {names.join(", then ")}</b>
            <small className="text-[13px] text-muted-foreground">For {firstName(out.name)}{safety ? ` · ${safety}` : ""}</small>
          </span>
          <button type="button" data-waiver-change onClick={onClaim} className="nd-press h-9 flex-none rounded-full bg-secondary px-3.5 text-[14px] font-extrabold">
            Change
          </button>
        </div>
        {swaps}
      </>,
      "claimed"
    );
  }
  return box(
    "due",
    <>
      {head(out, `${firstName(out.name)} went home in ${ep(out.out ?? wg.through)}`, "You're owed a replacement", true)}
      <button type="button" data-waiver-claim onClick={onClaim} className="nd-press mt-3 flex h-[50px] w-full items-center justify-center rounded-[10px] bg-chyron text-[17px] font-extrabold text-chyron-foreground">
        Replace {firstName(out.name)}
      </button>
      <p className="mt-2.5 text-[13.5px] leading-snug text-muted-foreground">
        {safety}
        {wk.fallback ? `${safety ? ". " : ""}No claim by then? You get the free castaway with the most points.` : ""}
      </p>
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
        <button type="button" data-claim-save disabled={!now.length || busy || (chosen === null && saved.length > 0)} onClick={save} className="nd-press mt-4 flex h-[50px] w-full items-center justify-center rounded-[10px] bg-chyron px-3 text-[16px] font-extrabold text-chyron-foreground disabled:bg-secondary disabled:text-muted-foreground">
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
        <b className="block text-[15px]">
          {m.you ? "You" : firstName(m.name)} {m.add ? `got ${firstName(m.add.name)}` : "got nobody"}
          {m.drop ? ` for ${firstName(m.drop.name)}` : ""}
        </b>
        <small className="text-[13px] text-muted-foreground">{m.why}</small>
      </span>
    </div>
  );
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title={`Moves after ${epName(show.words, run.episode, "short")}`} subtitle="In picking order">
      <div data-run-sheet>
        {run.moves.map(line)}
        {run.freeAgency.length > 0 && (
          <>
            <p className="mb-1 mt-4 text-[12px] font-extrabold uppercase tracking-[0.06em] text-muted-foreground">Free agency since</p>
            {run.freeAgency.map(line)}
          </>
        )}
      </div>
    </Sheet>
  );
}
