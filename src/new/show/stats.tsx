"use client";

import { useSearchParams } from "next/navigation";
import { ChevronRight, ListOrdered } from "lucide-react";
import { useSeasonStats, type CastStat, type GameView, type SeasonStats, type StatDef } from "../data";
import { NavLink } from "../nav";
import { paths } from "../routes";
import type { ShowData } from "../screens/show-space";
import { PushedPage, usePushedPage } from "../ui/page";
import { GuardChip } from "../ui/parts";
import { BoardRow, placeOf, placeWord, statColour } from "./cast-sheet";
import { goneHome } from "./finish";
import { useGameDrill } from "./game-sheets";
import { Face } from "./parts";
import { Mark } from "./chapters";
import { epName } from "@/lib/game/show-words";

// Cast stats, no game needed (the mock's stats.js; docs/PLAN-new-design.md step 3): Tonight's Stats card (the stat of
// the week, two short boards, then every stat), and the stats page it opens, "<Show> stats", every stat sorted (the
// one you came for with everyone, the rest top five each), which links into the Cast tab's Rank. By the numbers on
// the hub opens the same page for each show. Every number is counted on the server up to where you are
// (GET /api/seasons/[id]/stats, season-stats.ts); the Cast tab's explorer reads the same answer.

/** "1 time", "2 times": a unit's first word loses its s for one. */
export const unitFor = (unit: string, n: number) => (n === 1 ? unit.replace(/^(\w+?)s\b/, "$1") : unit);

/** A stat's value for one castaway, over the episodes the stats were counted for. */
export const statValue = (c: CastStat, key: string) => (key === "points" ? c.points : (c.counts[key] ?? 0));

/** A stat by its key, else Points. */
export const statOf = (d: SeasonStats, key: string | null | undefined): StatDef => d.stats.find((s) => s.key === key) ?? d.stats[0];

/** Everyone with at least one of a stat, most first (someone still in before someone out). */
export function statBoard(d: SeasonStats, key: string) {
  return d.cast
    .map((c) => ({ c, n: statValue(c, key) }))
    .filter((r) => r.n > 0)
    .sort((a, b) => b.n - a.n || Number(goneHome(a.c)) - Number(goneHome(b.c)));
}

/** The castaways on your teams here (Outlast's, Weekly Lineup's), by name: the explorer's "Your team". */
export function yourTeam(play: GameView[] | null): Set<string> {
  const out = new Set<string>();
  for (const g of play ?? []) {
    if (!g.you) continue;
    const names = new Map(g.cast.map((c) => [c.id, c.name]));
    for (const id of g.you.team) {
      const n = names.get(id);
      if (n) out.add(n);
    }
  }
  return out;
}

/** The stats page (?page=stats&stat=<key>, and &season=<id> over the hub), opened at a stat or at the top. */
export function useStatsPage() {
  const page = usePushedPage("stats", ["stat", "season"]);
  return {
    open: page.open,
    close: page.close,
    openAt: (stat?: string | null, season?: string) => page.showWith({ ...(stat ? { stat } : {}), ...(season ? { season } : {}) }),
  };
}

/** A short board: the top few, placed (ties share a place), each with its bar on one scale; a row opens that castaway's sheet when
 *  `onCast` is given. The stat's board's own row (cast-sheet.tsx BoardRow), so a ranking looks the same wherever it's shown. */
export function StatRows({ d, statKey, max = 3, onCast }: { d: SeasonStats; statKey: string; max?: number; onCast?: (name: string) => void }) {
  const rows = statBoard(d, statKey).slice(0, max);
  if (!rows.length) return <p className="text-detail text-muted-foreground">Nothing yet</p>;
  const values = d.cast.map((c) => statValue(c, statKey));
  const top = Math.max(1, ...values);
  const colour = statColour(d, statKey);
  return (
    <>
      {rows.map((r) => (
        <BoardRow key={r.c.name} c={r.c} v={r.n} place={placeWord(placeOf(values, r.n))} max={top} colour={colour} onTap={onCast ? () => onCast(r.c.name) : undefined} small />
      ))}
    </>
  );
}

// ---------- Tonight's stat of the week, and its Stats card ----------

/**
 * The stat of the week, in Tonight's Last time (the user, 2026-11-21: "should that be moved up?"): it's picked from your latest
 * episode (cast-stats.ts featured: a stat with one clear leader that moved in it), so it's part of what happened last time, for
 * everyone who follows the show. A plate: the leader's face, the stat, how many; it opens the stats page at that stat.
 */
export function StatOfTheWeek({ seasonId, show, className = "" }: { seasonId: string; show: ShowData; className?: string }) {
  const { data: d } = useSeasonStats(seasonId, show.couch?.id ?? null);
  const page = useStatsPage();
  if (!d || !d.through || !d.featured.length) return null;
  const lead = statOf(d, d.featured[0]);
  const top = statBoard(d, lead.key)[0];
  if (!top) return null;
  return (
        <button type="button" data-stat-week={lead.key} onClick={() => page.openAt(lead.key)} className={`nd-press flex w-full items-center gap-3 rounded-[4px] bg-plate p-2.5 text-left text-plate-foreground ${className}`}>
          <Face src={top.c.photo} name={top.c.first} className="size-14 flex-none rounded-[3px]" />
          <span className="min-w-0">
            <span className="type-kicker inline-block bg-plate-foreground py-[3px] pl-1.5 pr-3 text-plate [clip-path:polygon(0_0,100%_0,calc(100%_-_7px)_100%,0_100%)]">
              Stat of the week
            </span>
            {/* A step under who left's name (19 px): in Last time the Out plate leads. */}
            <b className="type-caption mt-1 block text-[18px] leading-tight">{lead.name}</b>
            <small className="block text-detail text-plate-muted">
              {top.c.first} · {top.n} {unitFor(lead.unit, top.n) || (show.header?.show.kind === "sport" ? "" : top.n === 1 ? "time" : "times")}
            </small>
          </span>
        </button>
  );
}

/** Tonight's Stats: two short boards (the stats after the week's, which Last time shows) and the way to every stat. */
export function StatsCard({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const { data: d } = useSeasonStats(seasonId, show.couch?.id ?? null);
  const page = useStatsPage();
  const drill = useGameDrill(show);
  if (!d || !d.through || !d.featured.length) return null;
  const two = d.featured.slice(1, 3).map((k) => statOf(d, k));
  const count = d.stats.length - 1;
  return (
    <section data-stats-card id="tonight-season" className="mx-4 mb-2 mt-[26px]">
      {/* The season so far (docs/PLAN-tonight-e.md): headed by the timeline's own run, from 1 to the episode its numbers count to. */}
      <div className="mb-3.5 flex items-center gap-[13px]">
        <Mark kind="run" span={d.through > 1 ? `1–${d.through}` : "1"} />
        <span>
          <h2 className="type-caption text-[30px] leading-none">Stats</h2>
          <small className="mt-[3px] block text-detail text-muted-foreground">The season so far · up to {epName({ ...show.words, ep: show.words.episode }, d.through, "tag")}</small>
        </span>
      </div>
      {two.length > 0 && (
        <div className="grid grid-cols-2 gap-3.5">
          {two.map((s) => (
            <div key={s.key} className="min-w-0">
              <span className="type-label mb-1 line-clamp-2 block min-h-[29px] text-muted-foreground">{s.name}</span>
              <StatRows d={d} statKey={s.key} onCast={(name) => drill.open({ kind: "cast", name, lens: null })} />
            </div>
          ))}
        </div>
      )}
      <button type="button" data-all-stats onClick={() => page.openAt()} className="mt-2.5 flex h-11 w-full items-center justify-center gap-1 rounded-[3px] font-bold outline-1 -outline-offset-1 outline-input">
        All {count} {count === 1 ? "stat" : "stats"} <ChevronRight className="size-4" aria-hidden />
      </button>
      {drill.sheets}
    </section>
  );
}

// ---------- the stats page: every stat, sorted ----------

/** The page's body: the stat you came for (`focus`) with everyone, then every other stat's top five. */
function StatsBody({ d, seasonId, focus, fromHub, onCast }: { d: SeasonStats; seasonId: string; focus: string | null; fromHub?: boolean; onCast?: (name: string) => void }) {
  const focused = focus && d.stats.some((s) => s.key === focus) ? focus : null;
  const order = [...d.stats.filter((s) => s.key === focused), ...d.stats.filter((s) => s.key !== focused && s.key !== "points")];
  const refocus = (key: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set("stat", key);
    window.history.replaceState(null, "", url);
    document.querySelector("[data-stats-page]")?.closest("[role=dialog]")?.scrollTo({ top: 0, behavior: "smooth" });
  };
  if (!d.through) {
    return <p className="mt-4 text-sm leading-normal text-muted-foreground">Nothing counted yet. Stats fill in as you watch, up to the episode you&apos;re on.</p>;
  }
  return (
    <>
      {focused && (
        <NavLink
          href={`${paths.show(seasonId, "cast")}?rank=${encodeURIComponent(focused)}`}
          replace={!fromHub}
          data-rank-link
          className="mt-3 flex h-11 items-center justify-center gap-2 rounded-[3px] font-bold outline-1 -outline-offset-1 outline-input"
        >
          <ListOrdered className="size-[18px]" aria-hidden />
          See everyone ranked by this
        </NavLink>
      )}
      <p className="mb-1.5 mt-3 text-detail leading-normal text-muted-foreground">
        Counted from each episode&apos;s results, up to Episode {d.through}. Nothing past where you are.
      </p>
      {order.map((s) => {
        const on = s.key === focused;
        return (
          <section key={s.key} data-stat-section={s.key} data-focused={on || undefined} className="mt-4">
            <button type="button" disabled={on} onClick={() => refocus(s.key)} className="mb-1.5 flex w-full items-baseline justify-between gap-3 text-left">
              <h2 className={`type-caption ${on ? "text-[26px]" : "text-[20px]"} leading-tight`}>{s.name}</h2>
              <span className="flex-none text-xs text-muted-foreground">{on ? "Sorted by this · everyone" : s.unit || "Top five"}</span>
            </button>
            <StatRows d={d} statKey={s.key} max={on ? 99 : 5} onCast={onCast} />
          </section>
        );
      })}
    </>
  );
}

function StatsPageFrame({ title, d, seasonId, focus, fromHub, open, onClose, onCast }: { title: string; d: SeasonStats | undefined; seasonId: string | null; focus: string | null; fromHub?: boolean; open: boolean; onClose: () => void; onCast?: (name: string) => void }) {
  return (
    <PushedPage open={open} onClose={onClose} title={title}>
      <div data-stats-page className="px-4 pb-12 pt-3">
        {d && seasonId ? (
          <>
            <GuardChip seenThrough={d.seenThrough} />
            <StatsBody d={d} seasonId={seasonId} focus={focus} fromHub={fromHub} onCast={onCast} />
          </>
        ) : (
          <div className="mt-2 h-64 animate-pulse rounded-[4px] bg-card" aria-busy />
        )}
      </div>
    </PushedPage>
  );
}

/** The stats page over a show space (mounted by its frame): a row opens that castaway's sheet over the page. */
export function ShowStatsPage({ seasonId, couchId, name, show }: { seasonId: string; couchId: string | null; name: string; show: ShowData }) {
  const page = useStatsPage();
  const focus = useSearchParams().get("stat");
  const { data } = useSeasonStats(seasonId, couchId, null, page.open);
  const drill = useGameDrill(show);
  return (
    <>
      <StatsPageFrame title={`${name} stats`} d={data} seasonId={seasonId} focus={focus} open={page.open} onClose={page.close} onCast={(c) => drill.open({ kind: "cast", name: c, lens: null })} />
      {drill.sheets}
    </>
  );
}

/** The stats page over the hub (By the numbers opens it for one of your shows: &season=<id>). */
export function HubStatsPage({ couchId, names }: { couchId: string | null; names: Map<string, string> }) {
  const page = useStatsPage();
  const params = useSearchParams();
  const seasonId = params.get("season");
  const { data } = useSeasonStats(seasonId ?? "", couchId, null, page.open && !!seasonId);
  return (
    <StatsPageFrame
      title={`${(seasonId && names.get(seasonId)) || "Show"} stats`}
      d={data}
      seasonId={seasonId}
      focus={params.get("stat")}
      fromHub
      open={page.open}
      onClose={page.close}
    />
  );
}
