"use client";

// Tonight A 2.0's Games tab (docs/design-round/tonight-a2/): the game cards Tonight gives up, one card a game (the blind review: the
// same games were listed twice, the night's board and then the season cards). A card: the game, your place, the gap in words ("1
// behind Riley", "2 ahead of Jordan", "Tied with Sam": never a minus sign or "+4.5 to +4.5"), your team as faces with whole names, and
// the whole card a door to the game's page. Due moves stay the strip's, above. Dev only (the lab).
import { ChevronRight, Plus } from "lucide-react";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import type { GameView } from "../../data";
import type { ShowData } from "../../screens/show-space";
import { first, nth, type Lab } from "../../show/tonight/data";
import { Head, Photo } from "../../show/tonight/parts";

const num = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Your place and the gap to the nearest seat, in words. */
function standing(g: GameView): { place: string; gap: string | null } {
  const you = g.you;
  if (!you) return { place: "–", gap: null };
  const pool = /pool|survival/i.test(g.gameType);
  const unit = (n: number) => (pool ? `${num(n)} in a row` : `${num(n)} ${n === 1 ? "point" : "points"}`);
  const others = g.table.filter((r) => !r.you);
  // Tied on the total, whatever place the table gives (the check: "3rd · 0 behind Jordan" where the score was level).
  const tied = others.filter((r) => r.total === you.total);
  const best = Math.min(you.place, ...tied.map((r) => r.place));
  const place = g.over ? (best === 1 ? "Won" : `Finished ${nth(best)}`) : `${tied.length ? "Tied " : ""}${nth(best)}`;
  if (tied.length) return { place, gap: `${unit(you.total)} · tied with ${tied.map((r) => first(r.name)).join(" and ")}` };
  const above = others.filter((r) => r.total > you.total).sort((a, b) => a.total - b.total)[0];
  if (above) {
    const d = Math.abs(above.total - you.total);
    return { place, gap: `${unit(you.total)} · ${pool ? `${num(d)} short of` : `${num(d)} behind`} ${first(above.name)}` };
  }
  const below = others.filter((r) => r.total < you.total).sort((a, b) => b.total - a.total)[0];
  if (below) return { place, gap: `${unit(you.total)} · ${num(Math.abs(you.total - below.total))} ahead of ${first(below.name)}` };
  return { place, gap: unit(you.total) };
}

export function A2Games({ show, lab }: { show: ShowData; lab: Lab }) {
  const seasonId = show.header!.seasonId;
  const games = (show.play ?? []).filter((g) => g.you);
  const short = (name: string) => lab.short[name] ?? first(name);
  return (
    <section className="mt-6 px-4" data-a2-games>
      <Head aside={games.length ? `${games.length} ${games.length === 1 ? "game" : "games"}` : undefined}>Your games</Head>
      {!games.length && <p className="mt-2 type-small text-muted-foreground">You&apos;re not in a game on this show yet.</p>}
      <ul className="mt-3 flex flex-col gap-2.5">
        {games.map((g) => {
          const s = standing(g);
          const ids = new Set(g.you!.team);
          const team = g.cast.filter((c) => ids.has(c.id)).sort((a, b) => Number(a.left) - Number(b.left));
          const left = team.filter((c) => !c.left).length;
          return (
            <li key={g.leagueId}>
              <NavLink href={paths.game(seasonId, g.leagueId)} className="nd-press block rounded-[4px] bg-card px-3.5 pb-3 pt-3 outline-1 -outline-offset-1 outline-border" data-a2-game={g.name}>
                <span className="flex items-baseline gap-3">
                  <b className="min-w-0 flex-1 type-row font-bold">{g.name}</b>
                  <span className={`type-num text-num leading-none ${s.place === "Won" ? "text-good" : ""}`}>{s.place}</span>
                  <ChevronRight className="size-4 flex-none self-center text-muted-foreground" aria-hidden />
                </span>
                {s.gap && <small className="mt-0.5 block type-small text-muted-foreground">{s.gap}</small>}
                {team.length > 0 && (
                  <span className="mt-2.5 flex flex-wrap gap-x-2 gap-y-1.5" aria-label={`Your team: ${left} of ${team.length} still in`}>
                    {team.slice(0, 6).map((c) => (
                      <span key={c.id} className="flex min-w-[46px] flex-col items-start">
                        <Photo c={c} size={36} gone={c.left && !c.won} />
                        <span className={`mt-0.5 block whitespace-nowrap text-badge font-semibold leading-tight ${c.left && !c.won ? "text-muted-foreground" : ""}`}>{short(c.name)}</span>
                      </span>
                    ))}
                    {team.length > 6 && <span className="self-center type-small text-muted-foreground">and {team.length - 6} more</span>}
                  </span>
                )}
              </NavLink>
            </li>
          );
        })}
      </ul>
      <NavLink href="/start" className="nd-press mt-3 flex min-h-[56px] items-center gap-3 text-left">
        <span className="grid size-10 flex-none place-items-center rounded-[3px] bg-secondary">
          <Plus className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <b className="block type-row">Start a game</b>
          <small className="block type-small text-muted-foreground">For one episode, a run of them, or the season</small>
        </span>
        <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
      </NavLink>
    </section>
  );
}
