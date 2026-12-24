"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useAthleteHistory, type PastSeason } from "../data";

/** The stat each sport's seasons are drawn by, where its lines have one: yards, points, home runs, goals. */
const KEY_STATS = ["YDS", "PTS", "HR", "G", "SV"];
const num = (v: string) => Number(v.replace(/,/g, ""));

/**
 * An athlete's past seasons (sports/history.ts; the user, 2026-11-15: "Sports it's important to get historical stats"): the last
 * three before this one. Their main kind of stats (the provider's first category: a quarterback's passing, a back's rushing) as
 * a bar per season on its key stat, then the table, every column the provider shows, a row per season (and per team, traded);
 * other kinds a tap open under it.
 */
export function PastSeasons({ seasonId, name, team = null }: { seasonId: string; name: string; team?: string | null }) {
  const read = useAthleteHistory(seasonId, name, true, team);
  const [more, setMore] = useState(false);
  if (read.isPending) return <div aria-busy className="mt-5 h-28 animate-pulse rounded-[3px] bg-card" />;
  const seasons = read.data?.seasons ?? [];
  if (!seasons.length) {
    return read.data?.unavailable ? <p className="mt-5 text-detail text-muted-foreground">Past seasons didn&apos;t load. Try again in a bit.</p> : null;
  }
  const cats: { key: string; name: string }[] = [];
  for (const s of seasons) for (const l of s.lines) if (!cats.some((c) => c.key === l.category)) cats.push({ key: l.category, name: l.name });
  const main = cats[0];
  return (
    <section data-past-seasons>
      <div className="mb-2 mt-5 flex items-baseline justify-between gap-2">
        <h4 className="type-label text-muted-foreground">Past seasons</h4>
        {read.data?.source && <small className="text-right text-detail text-muted-foreground">From {read.data.source}</small>}
      </div>
      <SeasonTable seasons={seasons} cat={main.key} title={main.name} chart />
      {cats.length > 1 &&
        (more ? (
          cats.slice(1).map((c) => <SeasonTable key={c.key} seasons={seasons} cat={c.key} title={c.name} />)
        ) : (
          <button type="button" data-past-more onClick={() => setMore(true)} className="mt-1 flex min-h-11 items-center gap-1.5 text-left text-body-small font-semibold text-muted-foreground">
            {cats.slice(1).map((c) => c.name).join(", ")}
            <ChevronDown className="size-4 flex-none" aria-hidden />
          </button>
        ))}
    </section>
  );
}

function SeasonTable({ seasons, cat, title, chart }: { seasons: PastSeason[]; cat: string; title: string; chart?: boolean }) {
  const rows = seasons.flatMap((s) => s.lines.filter((l) => l.category === cat).map((l) => ({ s, l })));
  if (!rows.length) return null;
  const labels = rows[0].l.labels;
  const key = labels.findIndex((x) => KEY_STATS.includes(x.toUpperCase()));
  const vals = key >= 0 ? rows.map((r) => num(r.l.values[key] ?? "0")) : [];
  const top = Math.max(1, ...vals.filter((v) => Number.isFinite(v)));
  return (
    <div className="mt-2" data-season-table={cat}>
      <p className="mb-1.5 text-detail font-semibold">{title}</p>
      {chart && key >= 0 && (
        <div className="mb-3 flex flex-col gap-1.5" aria-label={`${labels[key]} by season`} data-season-bars>
          {rows.map((r, i) => (
            <div key={`${r.s.season}-${r.l.team ?? i}`} className="flex items-center gap-2.5">
              <span className="type-num w-14 flex-none text-detail text-muted-foreground">{r.s.label}</span>
              <span className="relative h-3 flex-1" aria-hidden>
                <i className="absolute inset-y-0 left-0 rounded-[2px] bg-foreground" style={{ width: `${Math.max(2, ((Number.isFinite(vals[i]) ? vals[i] : 0) / top) * 100)}%` }} />
              </span>
              <b className="type-num w-[72px] flex-none text-right text-num-row">
                {r.l.values[key]} <small className="text-badge font-normal text-muted-foreground">{labels[key]}</small>
              </b>
            </div>
          ))}
        </div>
      )}
      <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:thin]">
        <table className="w-max min-w-full border-collapse text-detail">
          <thead>
            <tr className="text-badge uppercase tracking-[0.04em] text-muted-foreground">
              <th className="sticky left-0 bg-card pr-3 text-left font-semibold">Season</th>
              {labels.map((x, i) => (
                <th key={i} className={`px-2 text-right font-semibold ${i === key ? "text-foreground" : ""}`}>
                  {x}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={`${r.s.season}-${r.l.team ?? i}`} className="border-t border-border">
                <td className="sticky left-0 whitespace-nowrap bg-card py-1.5 pr-3 font-semibold">
                  {r.s.label}
                  {r.l.team && rows.filter((x) => x.s.season === r.s.season).length > 1 ? <small className="ml-1 font-normal text-muted-foreground">{r.l.team}</small> : null}
                </td>
                {r.l.values.map((v, k) => (
                  <td key={k} className={`type-num px-2 text-right ${k === key ? "font-bold" : ""}`}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
