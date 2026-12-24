"use client";

import { ChevronRight } from "lucide-react";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { Btn } from "../ui/parts";
import { toast } from "../ui/toast";
import { deskSend, useAfterDesk, useDesk, type LibraryPage, type ImportedRow } from "./data";
import { DeskHeader, Section } from "./parts";

// Imported shows on the desk (docs/PLAN-show-library.md, "It stays fresh"), from Find: what's on now, what's coming and what's over of the
// seasons brought in whole, how far each is, and where an import says otherwise than the site. Bringing more in is done on the PC, by a Claude
// session (docs/IMPORT-A-SHOW.md): the page says when it's time and what to say. Server: src/lib/server/library/fresh.ts.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (iso: string | null) => (iso ? `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}` : "no date yet");
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function lineOf(r: ImportedRow): string {
  const far = r.depth === "whole" ? `results for ${plural(r.episodes, "episode", "episodes")}` : r.depth === "ready" ? (r.status === "upcoming" ? "ready to play" : "ready to play, no results yet") : "how it’s played is still to come";
  return [r.status === "upcoming" ? `Starts ${day(r.premiere)}` : null, r.people ? plural(r.people, "person", "people") : "nobody announced", far].filter(Boolean).join(" · ");
}

export function ImportsPage() {
  const q = useDesk<LibraryPage>("/imports");
  const p = q.data;
  const groups = [
    { key: "airing", title: "On now" },
    { key: "upcoming", title: "Coming" },
    { key: "completed", title: "Finished" },
  ] as const;
  return (
    <div className="pb-16" data-desk-imports>
      <DeskHeader title="Imported shows" back={{ label: "Find", href: paths.desk("find") }} />
      {!p ? (
        q.error ? (
          <p className="px-4 pt-6 text-row text-muted-foreground">This didn&rsquo;t load. Try again in a moment.</p>
        ) : (
          <div aria-busy className="mx-4 mt-6 h-64 animate-pulse rounded-[4px] bg-card" />
        )
      ) : (
        <>
          {p.due && (
            <section data-import-due={p.due.why} className="mx-4 mt-4 rounded-[4px] bg-card px-4 py-3.5">
              <h2 className="text-body font-bold">{p.due.title}</h2>
              <p className="mt-1 text-row leading-snug text-muted-foreground">{p.due.line}.</p>
              <p className="mt-2 text-row leading-snug">
                On the PC, ask Claude: &ldquo;Find what&rsquo;s new and coming on TV and bring it into the show library, by docs/IMPORT-A-SHOW.md.&rdquo; You choose from its list before anything is made.
              </p>
            </section>
          )}
          {!p.rows.length && <p className="px-4 pt-6 text-row leading-snug text-muted-foreground">No show has been imported yet. Shows people added themselves are under Shows.</p>}
          {groups.map(({ key, title }) => {
            const rows = p.rows.filter((r) => (r.status ?? "completed") === key);
            return rows.length ? (
              <Section key={key} title={title} aside={rows.length}>
                {rows.map((r) => (
                  <Row key={r.id} r={r} />
                ))}
              </Section>
            ) : null;
          })}
        </>
      )}
    </div>
  );
}

function Row({ r }: { r: ImportedRow }) {
  const after = useAfterDesk();
  const keep = async () => {
    await deskSend("/imports", { looked: r.seasonId });
    await after();
    toast("Kept as it is here");
  };
  return (
    <div data-import={r.label} className="border-t border-border first:border-t-0">
      <NavLink href={paths.deskItem("season", r.seasonId!)} className="nd-press flex min-h-[64px] items-center gap-3 py-2.5">
        <span className="min-w-0 flex-1">
          <b className="block text-row font-semibold leading-snug">{r.label}</b>
          <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">{lineOf(r)}</small>
        </span>
        <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
      </NavLink>
      {r.differs.length > 0 && (
        <div data-import-differs className="mb-3 rounded-[4px] bg-card px-3.5 py-3">
          <b className="block text-row font-semibold">The import says otherwise</b>
          <ul className="mt-1">
            {r.differs.map((d, i) => (
              <li key={i}>
                {d.episode ? (
                  <NavLink href={paths.deskEpisode(r.seasonId!, d.episode)} className="nd-press flex min-h-11 items-center gap-2 text-detail leading-snug text-muted-foreground">
                    <span className="flex-1">{d.line}</span>
                    <ChevronRight className="size-4 flex-none" aria-hidden />
                  </NavLink>
                ) : (
                  <span className="block py-1.5 text-detail leading-snug text-muted-foreground">{d.line}</span>
                )}
              </li>
            ))}
          </ul>
          <Btn action={keep} tone="optional" wide className="mt-2 h-11" data-import-looked>
            Keep it as it is here
          </Btn>
        </div>
      )}
    </div>
  );
}
