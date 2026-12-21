"use client";

// The Episodes round's lab (docs/design-round/episodes-*.md, 2026-12-21): three directions for a show's Episodes tab on its real reads
// (useShow, the season's stats, Score it's shapes, and the lab's own record: read.ts). Local development only; nothing a fix does here
// is sent anywhere.
//   /show/<seasonId>/episodes-lab?d=A|B|C[&ep=6][&view=season][&case=missing|checking|fixed|kept|opinions|looked]
// A case stages one of the round's real cases: Ep 6 as the bot's first look had it (Toka's win, no Dina), a fix on it being checked or
// done, Ep 12's reward kept, Ep 8's idol after someone's second opinion, and after another look took it out.
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { SHOW_TABS, paths } from "../../routes";
import { useNav } from "../../nav";
import { useShow, type ShowData } from "../../screens/show-space";
import { TabBar } from "../../ui/show-bar";
import { useNow } from "../../ui/bars";
import { scoreApi, useSeasonStats } from "../../data";
import { labOf, type Lab } from "../../show/tonight/data";
import { EpisodeFocus, SeasonStrip, useEpisodeFocus } from "../../show/tonight/strip";
import { ArtField, GlassBar } from "../../show/tonight/parts";
import { LookProvider } from "../../show/tonight/motion";
import { api } from "./client";
import { SaidProvider, type Ctx, type Said } from "./fix";
import type { Fact, SeasonRecord } from "./moments";
import { EpisodeRecord } from "./episode";
import { SeasonGrid } from "./season";

type Case = "missing" | "checking" | "fixed" | "kept" | "opinions" | "looked" | null;
type D = "A" | "B" | "C";
/** Stands in for the cast's own "goes by" name, which Tonight A 2.0's build adds (docs/PLAN-tonight-a2.md, fix 5). */
const GOES_BY: Record<string, string> = { "Danny Kilby": "Kilby" };
const DINA = ["Sharonda Cox", "Danny Kilby", "Lewis Kelly", "Eric Macksoud", "Cristian Chavez"];

export function EpisodesLab({ seasonId, titles }: { seasonId: string; titles: Record<number, string> }) {
  const params = useSearchParams();
  const show = useShow(seasonId);
  const now = useNow(false);
  const couchId = show.couch?.id ?? null;
  const stats = useSeasonStats(seasonId, couchId, null, show.known);
  const record = useQuery({ queryKey: ["episodes-lab", seasonId, couchId], queryFn: () => api.record(seasonId, couchId), enabled: show.known });
  const watching = !(show.play ?? []).some((g) => g.cast?.length);
  const lab = useMemo(() => {
    if (!show.header || !show.known || !stats.data) return null;
    const l = labOf(show, now, null, { stats: watching ? stats.data.cast : null, book: stats.data, titles });
    return { ...l, short: Object.fromEntries(Object.keys(l.short).map((n) => [n, GOES_BY[n] ?? stats.data.cast.find((c) => c.name === n)?.first ?? n])) };
  }, [show, now, watching, stats.data, titles]);
  const asked = params.get("case") as Case;
  const dina = asked === "checking" || asked === "fixed";
  const seed = useQuery({ queryKey: ["episodes-lab-seed", seasonId, couchId], queryFn: () => api.whatIf(seasonId, couchId, { ep: 6, out: [], in: DINA.map((name) => ({ name, type: "tribeImmunity" })) }), enabled: show.known && dina });
  const riley = show.people?.find((p) => /riley/i.test(p.name))?.userId;
  const start = useMemo((): Record<string, Said> | null => {
    if (dina && !seed.data) return null;
    if (asked === "checking") return { "6:tribeImmunity": { state: "checking", by: "You", says: "Dina won it too", moved: seed.data } };
    if (asked === "fixed") return { "6:tribeImmunity": { state: "fixed", by: "Riley", says: "Dina won it too", why: "Entertainment Weekly, Paramount+ and Inside Survivor agree.", moved: seed.data } };
    if (asked === "kept") return { "12:rewardWin:Jelly Loblack": { state: "kept", by: "Riley", says: "It was Devin", why: "Reddit’s episode thread says Jelly won." } };
    if (asked === "opinions")
      return {
        "8:idolPlayed:Kristin Flickinger": {
          opinions: riley ? [{ who: { id: riley, name: "Riley" }, text: "No. That was her Shot in the Dark.", no: true }] : [],
        },
      };
    if (asked === "looked") return { "8:idolPlayed:Kristin Flickinger": { state: "fixed", gone: true, by: "You", says: "Look it up again", why: "TVLine, Vulture and Entertainment Weekly say she played her Shot in the Dark, not an idol.", moved: { games: [] } } };
    return {};
  }, [asked, dina, seed.data, riley]);
  const facts = useMemo(() => {
    const all = record.data?.facts ?? [];
    return asked === "missing" || asked === "checking" ? all.filter((f) => !(f.ep === 6 && f.type === "tribeImmunity" && DINA.includes(f.name))) : all;
  }, [record.data, asked]);
  if (!show.header || !lab || !record.data || !start) return <div aria-busy className="h-[260px] animate-pulse bg-card" />;
  const d: D = params.get("d") === "A" ? "A" : params.get("d") === "C" ? "C" : "B";
  const open = Math.min(Number(params.get("ep")) || lab.mark, lab.mark) || null;
  const season = params.get("view") === "season" || (d === "C" && !params.get("ep"));
  return (
    <MotionConfig reducedMotion="user">
      <LookProvider id={`${seasonId}:episodes`} mark={lab.mark} stage={lab.stage} people={{}}>
        <EpisodeFocus start={open}>
          <SaidProvider start={start}>
            <Tab d={d} show={show} lab={lab} seasonId={seasonId} couchId={couchId} record={record.data} facts={facts} now={now} season={season} turns={stats.data?.turns ?? []} />
          </SaidProvider>
        </EpisodeFocus>
      </LookProvider>
    </MotionConfig>
  );
}

function Tab({ d, show, lab, seasonId, couchId, record, facts, now, season, turns }: { d: D; show: ShowData; lab: Lab; seasonId: string; couchId: string | null; record: SeasonRecord; facts: Fact[]; now: number; season: boolean; turns: { label: string; from: number }[] }) {
  const nav = useNav();
  const focus = useEpisodeFocus();
  const [view, setView] = useState<"episode" | "season">(season ? "season" : "episode");
  const ep = focus.at;
  // The strip opens on your episode; one asked for by its address, or picked in the season, is brought into its view.
  useEffect(() => {
    if (view === "episode" && ep != null && ep !== lab.mark) focus.set(ep, "pager");
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  const sc = useQuery({ queryKey: ["episodes-lab-shapes", seasonId, couchId, ep], queryFn: () => scoreApi.shapes(seasonId, couchId, ep!), enabled: ep != null });
  const ctx: Ctx | null = sc.data ? { seasonId, couchId, show, record, facts, sc: sc.data, game: record.games[0], call: (n) => lab.short[n] ?? n.split(" ")[0] } : null;
  const h = show.header!;
  const tabs = show.solo ? SHOW_TABS.filter((t) => t !== "chat") : SHOW_TABS;
  const views = d === "C" ? (["season", "episode"] as const) : (["episode", "season"] as const);
  return (
    <div data-episodes-lab={d} data-view={view} data-ready={ctx ? "" : undefined}>
      <main style={{ paddingBottom: "calc(112px + env(safe-area-inset-bottom, 0px))" }}>
        <ArtField show={show} wash="side" className="pb-3">
          <GlassBar title={`${h.show.name.replace(/^ZT\s+/, "")}${h.seasonNumber ? ` ${h.seasonNumber}` : ""}`} back={{ label: "Home", onClick: () => nav.back(paths.home) }} />
          {view === "episode" ? <SeasonStrip show={show} lab={lab} now={now} /> : <div className="h-3" />}
        </ArtField>
        <div role="tablist" aria-label="The record" className="mx-4 mt-3 grid grid-cols-2 rounded-[3px] bg-card p-[3px]">
          {views.map((v) => (
            <button key={v} type="button" role="tab" data-view-tab={v} aria-selected={view === v} onClick={() => setView(v)} className={`nd-press type-tab h-10 rounded-[2px] ${view === v ? "chosen" : "text-muted-foreground"}`}>
              {v === "episode" ? "This episode" : "The season"}
            </button>
          ))}
        </div>
        {!ctx || ep == null ? (
          <div aria-busy className="mx-4 mt-6 h-[360px] animate-pulse rounded-[4px] bg-card" />
        ) : view === "season" ? (
          <SeasonGrid
            ctx={ctx}
            lab={lab}
            onEpisode={(n) => {
              focus.set(n, "pager");
              setView("episode");
              scrollTo(0, 0);
            }}
          />
        ) : (
          <EpisodeRecord key={ep} ctx={ctx} lab={lab} ep={ep} rows={d === "A" ? "people" : "moments"} turn={turns.find((t) => t.from === ep)?.label ?? null} />
        )}
      </main>
      <TabBar seasonId={seasonId} tabs={tabs} current="episodes" badges={{ tonight: show.movesDue + (show.episodes?.reveal ? 1 : 0) }} labels={{ episodes: show.words.episodesTab, cast: show.words.peopleTab }} />
    </div>
  );
}
