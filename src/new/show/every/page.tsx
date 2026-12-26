"use client";

// Castaways' own pages (docs/PLAN-every-stat.md): /show/[id]/cast/stats/<stat>, /people/<name>/with/<name> and /table, inside the
// tab, each on the one read of the season (useEveryStat).
import { useEffect, useMemo, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { called } from "@/lib/game/cast-name.js";
import { bookOf, type EveryStat } from "@/lib/stats/every";
import { useEveryStat } from "../../data";
import { NavLink, useNav } from "../../nav";
import { paths } from "../../routes";
import { useShow, type ShowData } from "../use-show";
import { stageOf } from "../tonight/data";
import { TwoPage } from "./people";
import { SubBar, type Ctx } from "./pieces";
import { StatPage } from "./stat";
import { TablePage } from "./table";

/** What the pages read, once it's in. `on`: not before it's wanted (Tonight's boards, once they're near). */
export function useEvery(seasonId: string, show: ShowData, on = true): { ctx: Ctx | null; /** The read itself, for what isn't counted (a story's). */ read: EveryStat | null; error: Error | null; retry: () => void } {
  const couchId = show.couch?.id ?? null;
  // Which couch's games is known with the home: a first read without it would be a watcher's.
  const read = useEveryStat(seasonId, couchId, on && !!show.header && (!!show.home || !!show.readOnly));
  const complete = !!show.header && stageOf(show) === "complete";
  const book = useMemo(() => (read.data ? bookOf(read.data, complete) : null), [read.data, complete]);
  const { words, header } = show;
  const ctx = useMemo((): Ctx | null => (book && header ? { seasonId, couchId, show, book, complete, call: (name) => book.who.get(name)?.first ?? called(name), ep: words.ep, episode: words.episode } : null), [book, header, seasonId, couchId, show, complete, words]);
  return { ctx, read: read.data ?? null, error: read.error as Error | null, retry: () => void read.refetch() };
}

/** The page the address names: its frame shows it (screens/show-space.tsx), whether a tap or a link opened it. */
export function CastPage({ seasonId }: { seasonId: string }) {
  const path = usePathname().split("/").slice(4).map(decodeURIComponent);
  const show = useShow(seasonId);
  const { ctx, error, retry } = useEvery(seasonId, show);
  if (!ctx) return error || (!show.header && show.error) ? <Failed seasonId={seasonId} show={show} retry={retry} /> : <Held seasonId={seasonId} show={show} table={path[0] === "table"} />;
  const { book } = ctx;
  if (!book.all.length || !book.mark) return <Nothing ctx={ctx} title="Nothing counted yet" line={`Stats fill in as you watch, up to the ${ctx.episode.toLowerCase()} you’re on.`} to={`See the ${show.words.people.toLowerCase()}`} />;
  const [kind, first, , second] = path;
  if (kind === "table") return <TablePage ctx={ctx} />;
  if (kind === "stats") {
    const s = book.statOf(first ?? "");
    if (s) return <StatPage key={s.key} ctx={ctx} s={s} />;
  }
  if (kind === "people") {
    const [a, b] = [book.who.get(first ?? ""), book.who.get(second ?? "")];
    if (a && b && a !== b) return <TwoPage ctx={ctx} a={a} b={b} />;
    if (a) return <ToCard seasonId={seasonId} name={a.name} />;
  }
  // A link to a stat its rulebook dropped, or one that only shows once you've watched further.
  return <Nothing ctx={ctx} title="Not here yet" line="It may not have happened yet, as far as you’ve watched." />;
}

/** The page somebody had before the card: a link kept from then opens Castaways with their card over it (face/face-host.tsx). It takes this
 *  address's place, so Back never comes to it. */
function ToCard({ seasonId, name }: { seasonId: string; name: string }) {
  const nav = useNav();
  useEffect(() => nav.replace(paths.person(seasonId, name)), [seasonId, name]); // eslint-disable-line react-hooks/exhaustive-deps -- once, as the link opens
  return null;
}

function Nothing({ ctx, title, line, to = "See every stat" }: { ctx: Ctx; title: string; line: string; to?: string }) {
  return (
    <section data-every-stat="none">
      <SubBar ctx={ctx} />
      <Said title={title} line={line}>
        <NavLink href={paths.castStats(ctx.seasonId)} replace className="nd-press type-button mt-4 inline-flex h-12 items-center rounded-[3px] px-4 outline-1 -outline-offset-1 outline-edge">
          {to}
        </NavLink>
      </Said>
    </section>
  );
}
function Failed({ seasonId, show, retry }: { seasonId: string; show: ShowData; retry: () => void }) {
  return (
    <div role="alert" data-every-stat="failed">
      <SubBar ctx={{ seasonId, show }} />
      <Said title="Couldn’t load the stats" line="Check your connection, then try again.">
        <button type="button" onClick={retry} className="nd-press type-button mt-4 flex h-12 items-center rounded-[3px] px-4 outline-1 -outline-offset-1 outline-edge">
          Try again
        </button>
      </Said>
    </div>
  );
}
const Said = ({ title, line, children }: { title: string; line: string; children: ReactNode }) => (
  <div className="px-4 pt-8">
    <b className="type-section block">{title}</b>
    <p className="type-row mt-2 font-normal text-muted-foreground">{line}</p>
    {children}
  </div>
);

/** The tab itself while its reads are out: its switch, then its rows' places. */
export function HeldTab() {
  return (
    <div aria-busy data-held>
      <div className="flex min-h-14 items-center px-4 pt-2">
        <span className="h-9 w-[188px] rounded-[8px] bg-card" />
      </div>
      <HeldRows />
    </div>
  );
}

/** A page while its read is out: its own bar, and its rows' places. */
function Held({ seasonId, show, table }: { seasonId: string; show: ShowData; table: boolean }) {
  return (
    <section aria-busy data-held>
      <SubBar ctx={{ seasonId, show }} />
      {!table && <span className="mx-4 mt-4 block h-8 w-[220px] rounded-[3px] bg-card" />}
      <HeldRows />
    </section>
  );
}
export function HeldRows({ n = 8 }: { n?: number }) {
  return (
    <div aria-hidden className="mt-4 flex animate-pulse flex-col gap-0.5 motion-reduce:animate-none">
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className="h-[66px] bg-card" />
      ))}
    </div>
  );
}
