"use client";

// The Episodes round's lab, second round (docs/design-round/episodes-round2.md): a show's Episodes tab four ways and Castaways' season by
// episode two ways, with the doors between them, on the show's real reads (useShow, the season's stats, Score it's shapes, and the lab's own
// record: read.ts). Local development only; nothing a fix does here is sent anywhere. (Round 1's A, B and C are in git: 0ada2afe.)
//   /show/<seasonId>/episodes-lab?d=rundown|scorecard|reel|remix[&ep=8][&hold=1][&case=missing|kept|opinions|fixed]
//   /show/<seasonId>/episodes-lab?tab=cast&v=both|grid|lines[&by=totals|episode][&view=faces][&who=Danny Kilby]     round 2's season view
//   /show/<seasonId>/episodes-lab?tab=cast[&page=stat|person|two|table][&id=votes:stayed][&by=episode][&who=Devin Way][&b=...][&view=faces]
//     every stat (docs/design-round/every-stat.md)
// A case stages a real one: Ep 6 as the bot's first look had it (Toka's win, no Dina), Ep 12's reward kept, Ep 8's idol after someone's
// second opinion, and Ep 8 once the idol is off the two who only played a Shot in the Dark. `hold`: a sent fix stays Being checked.
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Gamepad2, List, MessageCircle, Tv, Users } from "lucide-react";
import { MotionConfig } from "motion/react";
import { SHOW_TABS, paths, type ShowTab } from "../../routes";
import { NavLink, useNav } from "../../nav";
import { useShow, type ShowData } from "../../screens/show-space";
import { ShowBar } from "../../ui/show-bar";
import { useNow } from "../../ui/bars";
import { scoreApi, useSeasonStats, type SeasonStats } from "../../data";
import { markWords } from "../../show/tonight/words";
import { labOf, type Lab } from "../../show/tonight/data";
import { GlassBar } from "../../show/tonight/parts";
import { LookProvider } from "../../show/tonight/motion";
import { api } from "./client";
import type { Ctx } from "./fix";
import type { Change, SeasonRecord } from "./moments";
import { FixesProvider, applyFixes, useFixes, type Asked, type Fixing } from "./store";
import { LowerThird } from "./pieces";
import { Reel, Remix, Rundown, Scorecard, type Direction, type EpisodeProps } from "./episodes";
import { CastTab } from "./castaways";
import { StatPage, StatsHome, useScrollBack, type Go, type Page } from "./every-stat";
import { PersonPage, TablePage, TwoPage } from "./every-stat-people";
import { bookOf } from "./stats";

const DIRECTIONS: Record<Direction, (p: EpisodeProps) => React.ReactNode> = { rundown: Rundown, scorecard: Scorecard, reel: Reel, remix: Remix };
/** Stands in for the cast's own "goes by" name (season_cast.goes_by), which this copy of the season doesn't hold yet. */
const GOES_BY: Record<string, string> = { "Danny Kilby": "Kilby" };
const DINA = ["Sharonda Cox", "Danny Kilby", "Lewis Kelly", "Eric Macksoud", "Cristian Chavez"];
const WIN = DINA.map((name) => ({ name, type: "tribeImmunity" }));
/** The real mistake in Ep 8: both were down for an idol as well as the Shot in the Dark they played (the user, 2026-12-21). */
const PAIR = ["Kristin Flickinger", "Cristian Chavez"].map((name) => ({ name, type: "idolPlayed" }));

export function EpisodesLab({ seasonId, titles }: { seasonId: string; titles: Record<number, string> }) {
  const params = useSearchParams();
  const show = useShow(seasonId);
  const now = useNow(false);
  const couchId = show.couch?.id ?? null;
  const stats = useSeasonStats(seasonId, couchId, null, show.known);
  const record = useQuery({ queryKey: ["episodes-lab", seasonId, couchId], queryFn: () => api.record(seasonId, couchId), enabled: show.known });
  const asked = params.get("case");
  const pair = useQuery({ queryKey: ["episodes-lab-pair", seasonId, couchId], queryFn: () => api.whatIf(seasonId, couchId, { ep: 8, out: PAIR, in: [] }), enabled: show.known && asked === "fixed" });
  const watching = !(show.play ?? []).some((g) => g.cast?.length);
  const lab = useMemo(() => {
    if (!show.header || !show.known || !stats.data) return null;
    const l = labOf(show, now, null, { stats: watching ? stats.data.cast : null, book: stats.data, titles });
    return { ...l, short: Object.fromEntries(Object.keys(l.short).map((n) => [n, GOES_BY[n] ?? stats.data.cast.find((c) => c.name === n)?.first ?? n])) };
  }, [show, now, watching, stats.data, titles]);
  // Ep 6 before Dina's win was in: the record, and every fix priced, from there.
  const base = useMemo(() => (record.data && asked === "missing" ? applyFixes(record.data, [{ id: 0, ep: 6, out: WIN, in: [] }]) : (record.data ?? null)), [record.data, asked]);
  const riley = show.people?.find((p) => /riley/i.test(p.name))?.userId;
  const start = useMemo((): { fixes: Fixing[]; asked: Asked[] } | null => {
    if (asked === "fixed" && !pair.data) return null;
    const one = (f: Partial<Fixing>): Fixing => ({ id: -1, ep: 8, type: "idolPlayed", people: PAIR.map((c) => c.name), state: "fixed", landed: true, by: "You", says: "", label: "Played an idol or advantage", out: [], in: [], ...f });
    if (asked === "fixed") return { fixes: [one({ says: "Kristin and Cristian", struck: true, out: PAIR, moved: pair.data, why: "Inside Survivor, Pop Heist and Yahoo have them playing only a Shot in the Dark." })], asked: [] };
    if (asked === "kept") return { fixes: [one({ ep: 12, type: "rewardWin", people: ["Jelly Loblack", "Devin Way"], state: "kept", landed: false, says: "It was Jelly", label: "Won Reward", why: "Only Reddit covers it, and it says Jelly won." })], asked: [] };
    if (asked === "opinions") return { fixes: [], asked: riley ? [{ ep: 8, type: "idolPlayed", about: "Kristin Flickinger", who: { id: riley, name: "Riley" }, text: "No, just a Shot in the Dark.", no: true }] : [] };
    return { fixes: [], asked: [] };
  }, [asked, pair.data, riley]);
  if (!show.header || !lab || !base || !start || !stats.data) return <Held />;
  const d = params.get("d") as Direction | null;
  const ep = Math.max(1, Math.min(Number(params.get("ep")) || lab.mark, lab.mark));
  return (
    <MotionConfig reducedMotion="user">
      <LookProvider id={`${seasonId}:episodes2`} mark={lab.mark} stage={lab.stage} people={{}}>
        <FixesProvider start={start.fixes} asked={start.asked} hold={params.get("hold") === "1"}>
          <Frame
            show={show}
            lab={lab}
            stats={stats.data}
            seasonId={seasonId}
            couchId={couchId}
            record={base}
            without={asked === "missing" ? WIN : undefined}
            now={now}
            d={d && DIRECTIONS[d] ? d : "remix"}
            start={{ tab: params.get("tab") === "cast" ? "cast" : "episodes", ep, who: params.get("who"), page: { k: (params.get("page") as Page["k"]) ?? "stats", id: params.get("id") ?? undefined, by: params.get("by") === "episode" ? "episode" : "totals", name: params.get("who") ?? undefined, b: params.get("b") ?? undefined, view: params.get("view") === "faces" ? "faces" : "stats" }, y: 0 }}
            version={(["both", "grid", "lines"] as const).find((v) => v === params.get("v")) ?? "every"}
            by={params.get("by") === "totals" ? "totals" : "episode"}
            view={params.get("view") === "faces" ? "faces" : "stats"}
          />
        </FixesProvider>
      </LookProvider>
    </MotionConfig>
  );
}

/** Where you are in the lab, and how far down: what Back goes to. */
interface At {
  tab: "episodes" | "cast";
  ep: number;
  who: string | null;
  page: Page;
  y: number;
}

function Frame({ show, lab, stats, seasonId, couchId, record, without, now, d, start, version, by, view }: { show: ShowData; lab: Lab; stats: SeasonStats; seasonId: string; couchId: string | null; record: SeasonRecord; without?: Change[]; now: number; d: Direction; start: At; version: "both" | "grid" | "lines" | "every"; by: "totals" | "episode"; view: "faces" | "stats" }) {
  const nav = useNav();
  const { fixes } = useFixes();
  const [at, setAt] = useState(start);
  const [past, setPast] = useState<At[]>([]);
  const [lately, setLately] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  /** Somewhere new, over where you are now. */
  const goTo = (next: Partial<At>) => {
    setMoves((m) => m + 1);
    setPast((p) => [...p, { ...at, y: scrollY }]);
    setAt({ ...at, y: 0, ...next });
  };
  const goBack = () => {
    const was = past.at(-1);
    setMoves((m) => m + 1);
    setPast((p) => p.slice(0, -1));
    setAt(was ?? { ...at, tab: "cast", page: { k: "stats" }, y: 0 });
  };
  useScrollBack(at.y, String(moves));
  const sc = useQuery({ queryKey: ["episodes-lab-shapes", seasonId, couchId, at.ep], queryFn: () => scoreApi.shapes(seasonId, couchId, at.ep), staleTime: Infinity });
  // The record with every settled fix in it: every number on the page is worked out from this one.
  const settled = useMemo(() => applyFixes(record, fixes.filter((f) => f.landed && (f.out.length || f.in.length))), [record, fixes]);
  const book = useMemo(() => bookOf(settled, stats.cast, lab.stage === "complete"), [settled, stats.cast, lab.stage]);
  const see = (id: string) => setLately((l) => [id, ...l.filter((x) => x !== id)]);
  const ctx: Ctx | null = sc.data
    ? {
        seasonId,
        couchId,
        show,
        record: settled,
        facts: settled.facts,
        sc: sc.data,
        game: settled.games[0],
        without,
        statName: version === "every" ? (type) => book.statOf(type)?.label : undefined,
        call: (n) => lab.short[n] ?? n.split(" ")[0],
        go: (to) => {
          if (version !== "every") {
            setAt((o) => (to.tab === "episodes" ? { ...o, tab: "episodes", ep: to.ep } : { ...o, tab: "cast", who: to.name ?? null }));
            return scrollTo(0, 0);
          }
          if (to.tab === "stat") see(book.statOf(to.id)?.key ?? to.id);
          goTo(to.tab === "episodes" ? { tab: "episodes", ep: to.ep } : to.tab === "stat" ? { tab: "cast", page: { k: "stat", id: book.statOf(to.id)?.key ?? to.id, by: "episode", name: to.name } } : { tab: "cast", page: { k: "person", name: to.name } });
        },
      }
    : null;
  const h = show.header!;
  const season = `${h.show.name.replace(/^ZT\s+/, "")}${h.seasonNumber ? ` ${h.seasonNumber}` : ""}`;
  const Direction = DIRECTIONS[d];
  const was = past.at(-1);
  const nameOf = (a: At) => (a.tab === "episodes" ? `Episode ${a.ep}` : a.page.k === "stat" ? (book.by.get(a.page.id ?? "")?.label ?? "Stats") : a.page.k === "person" ? (lab.short[a.page.name!] ?? "Back") : a.page.k === "two" ? `${lab.short[a.page.name!]} and ${lab.short[a.page.b!]}` : a.page.k === "table" ? "The table" : a.page.view === "faces" ? "Faces" : "Stats");
  const home = { label: "Home", onClick: () => nav.back(paths.home) };
  const back = was && at.tab === "episodes" ? { label: nameOf(was), onClick: goBack } : home;
  const go: Go = {
    to: (page) => {
      if (page.k === "stat" && page.id) see(page.id);
      goTo({ page });
    },
    patch: (page) => {
      if (page.id && at.page.k === "stat") see(page.id);
      setAt((o) => ({ ...o, page: { ...o.page, ...page } }));
    },
    back: goBack,
    from: was ? nameOf(was) : "Stats",
    lately,
  };
  const Pages = { stats: StatsHome, stat: StatPage, person: PersonPage, two: TwoPage, table: TablePage };
  return (
    <div data-episodes-lab={at.tab === "cast" ? version : d} data-ready={ctx ? "" : undefined}>
      <main style={{ paddingBottom: (d === "reel" && at.tab === "episodes") || (at.tab === "cast" && at.page.k === "table") ? "66px" : "calc(150px + env(safe-area-inset-bottom, 0px))" }}>
        {!ctx ? (
          <Held />
        ) : at.tab === "cast" && version === "every" ? (
          <>
            {at.page.k === "stats" && <ShowBar show={{ seasonId, name: h.show.name.replace(/^ZT\s+/, ""), seasonNumber: h.seasonNumber, seasonCalled: h.seasonCalled, artUrl: h.show.artUrl, backdropUrl: h.show.backdropUrl }} back={home} menu={null} />}
            {(() => {
              const View = Pages[at.page.k];
              return <View key={`${at.page.k}:${moves}`} ctx={ctx} lab={lab} stats={stats} book={book} page={at.page} go={go} mark={markWords(lab.mark, show.latestAired ?? lab.mark, lab.show.total)} />;
            })()}
          </>
        ) : at.tab === "cast" ? (
          <>
            <ShowBar show={{ seasonId, name: h.show.name.replace(/^ZT\s+/, ""), seasonNumber: h.seasonNumber, seasonCalled: h.seasonCalled, artUrl: h.show.artUrl, backdropUrl: h.show.backdropUrl }} back={back} menu={null} />
            <p className="type-row flex h-12 items-center border-b border-border px-4">{markWords(lab.mark, show.latestAired ?? lab.mark, lab.show.total)}</p>
            <CastTab key={at.who ?? ""} ctx={ctx} lab={lab} stats={stats} version={version === "every" ? "both" : version} view={view} at={at.who} by={by} />
          </>
        ) : (
          <Direction ctx={ctx} lab={lab} ep={at.ep} turn={stats.turns.find((t) => t.from === at.ep)?.label ?? null} bar={<GlassBar title={season} back={back} />} onEpisode={(ep) => setAt((o) => ({ ...o, ep }))} />
        )}
      </main>
      {at.tab === "cast" && <LowerThird ep={at.ep} />}
      <Tabs show={show} seasonId={seasonId} tab={at.tab} onTab={(tab) => (setPast([]), setAt((o) => ({ ...o, tab, page: { k: "stats", view: o.page.view }, y: 0 })), scrollTo(0, 0))} />
      <span hidden>{now}</span>
    </div>
  );
}

const ICONS = { tonight: Tv, episodes: List, games: Gamepad2, cast: Users, chat: MessageCircle } satisfies Record<ShowTab, typeof Tv>;
/** The app's tab bar (ui/show-bar.tsx TabBar) with Episodes' list icon, its two tabs here moving inside the lab. */
function Tabs({ show, seasonId, tab: current, onTab }: { show: ShowData; seasonId: string; tab: "episodes" | "cast"; onTab: (t: "episodes" | "cast") => void }) {
  const tabs = show.solo ? SHOW_TABS.filter((t) => t !== "chat") : SHOW_TABS;
  const labels: Record<ShowTab, string> = { tonight: "Tonight", episodes: show.words.episodesTab, games: "Games", cast: show.words.peopleTab, chat: "Chat" };
  const cls = "relative flex flex-col items-center justify-center gap-[5px] text-badge font-semibold";
  return (
    <nav aria-label="Show" className="nd-tabbar nd-fixed-x fixed bottom-0 z-30 grid h-[calc(66px+env(safe-area-inset-bottom,0px))] border-t border-border bg-panel-menu/94 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-[14px]" style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }}>
      {tabs.map((t) => {
        const Icon = ICONS[t];
        const on = t === current;
        const body = (
          <>
            <Icon className={`size-5 ${on ? "-translate-y-0.5 text-chyron-line" : ""}`} aria-hidden />
            {labels[t]}
            {on && <i aria-hidden className="absolute -top-px left-[30%] h-[3px] w-[40%] rounded-b-[2px] bg-chyron-line" />}
          </>
        );
        return t === "episodes" || t === "cast" ? (
          <button key={t} type="button" data-tab={t} aria-current={on ? "page" : undefined} onClick={() => onTab(t)} className={`${cls} ${on ? "text-foreground" : "text-muted-foreground"}`}>
            {body}
          </button>
        ) : (
          <NavLink key={t} href={paths.show(seasonId, t)} className={`${cls} text-muted-foreground`}>
            {body}
          </NavLink>
        );
      })}
    </nav>
  );
}

/** The tab while its reads are out: its own frame at its own heights, with nothing in it that could turn out wrong (memory: the hub's
 *  speed standard). */
function Held() {
  return (
    <div aria-busy data-held>
      <div className="flex h-[52px] items-end px-2">
        <span className="h-11 w-[84px] rounded-[3px] bg-card" />
      </div>
      <div className="mt-4 flex gap-1.5 overflow-hidden px-4">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <span key={i} className="h-[58px] w-12 flex-none rounded-[2px] bg-card" />
        ))}
      </div>
      <span className="mx-4 mt-6 block h-7 w-[220px] rounded-[3px] bg-card" />
      <div className="mt-6 h-[260px] bg-card" />
    </div>
  );
}
