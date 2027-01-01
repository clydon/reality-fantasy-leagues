"use client";

// A show's Episodes tab (docs/PLAN-episodes-tab.md; the design: docs/design-round/episodes-round2.md, section 8): one episode at a time,
// the one its header is on, a swipe either way from the next (ui/swipe-pages.tsx, beside.tsx). Who left, at the size of the news; who won, in
// lower thirds; what was said, on each or by its minute (talk.tsx); your team, then everyone, each with their night on their face; how they
// voted; how it was; then what else the night holds (foot.tsx). An episode you haven't seen says when it's on, or how to reveal it, whose words
// wait on it, and nothing else. A sport keeps its own tab (episodes.tsx).
import { createContext, memo, useCallback, useContext, useDeferredValue, useEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Plus } from "lucide-react";
import { m } from "@/new/ui/motion";
import { Clock, Eye, Tv } from "lucide-react";
import { called } from "@/lib/game/cast-name.js";
import { VOTES_THROWN_OUT } from "@/lib/stats/vote-names";
import type { EpisodeRow } from "@/lib/server/season-episodes";
import type { SeasonStats, Turn } from "@/lib/server/season-stats";
import { dayDiff, lockTime } from "../../clock";
import { useAfterResults, useEpisodeShapes, useEpisodeTalk, useFill, useSayOnEpisode, useSeasonStats, type EpisodeTalk, type FixesRead, type FixView, type OpinionView } from "../../data";
import { midLine, useFinalLine } from "../../final-words";
import { knownMark } from "../../couch/where";
import { openWhere, type ShowData } from "../use-show";
import { useTuningIn } from "../../tune-in";
import { useNow } from "../../ui/bars";
import { useShown } from "../../ui/loaded";
import { Btn } from "../../ui/parts";
import { OnlyOnScreen, SwipePages, useOnScreen } from "../../ui/swipe-pages";
import { useGameDrill } from "../game-sheets";
import { looksUp, ResultsComing } from "../coming";
import { EpisodesComing } from "../getting-ready";
import { paceReveal, usePaceReveal } from "../pace-plate";
import { RecapsCard } from "../recaps";
import { latestSeen } from "../night";
import { useOpenReveal } from "../reveal";
import { WatchedSheet } from "../reveal-ask";
import { rowReveal } from "../reveal-route";
import type { Lab } from "../tonight/data";
import { useTonightLab } from "../tonight/header";
import { T } from "../tonight/motion";
import { useOpenWatch } from "../watch-open";
import { WatchOrSeen } from "../next-watch";
import { stripState } from "../strip";
import { Foot } from "./foot";
import { useEpisodeOn } from "./header";
import { useArrival, useHeldOrder, useLanding } from "./landing";
import { boardsOf, cameBack, ended, eventOf, isOutcome, isVote, nightOf, partsOf, together, wonWord, worthOf, type Moment, type ResultsRecord } from "./moments";
import { FaceCard, Line, Num, Plate, Third, VoteBoard, type Ctx } from "./pieces";
import { AddHost } from "./add-sheet";
import { AtTheEnd } from "./at-the-end";
import { NightBoard } from "./board";
import { useFirstReads } from "./ahead";
import { Neighbours, overPages, turning, UnderTheFold, useBeside, WholePage } from "./beside";
import { newsOf } from "./fixes";
import { LowerThird, News, useFixing, useLookedFixes } from "./fixing";
import type { Acts } from "../../face/card";
import { ShowFace } from "../../face/face";
import { LEFT } from "../../face/model";
import { openFace } from "../../face/open";
import { MomentSheet } from "./moment-sheet";
import { useLinkAsk } from "./pick";
import { StageBegins } from "./stage-begins";
import { InTheEpisode } from "../story/in-the-episode";
import { StillIn } from "./still-in";
import { votedFor } from "./votes";
import { WhatHappened } from "./what-happened";
import { WhoVoted } from "./who-voted";
import { EpisodeBox, HeldTalk, HowWasIt, OnTheWay, useTold, WithTalk } from "./talk";
import { useWaitsFor } from "./waits-for";
import { useSay } from "../say";

export function ShowEpisodes({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const lab = useTonightLab(show);
  const [n, pick, last] = useEpisodeOn(seasonId, show, lab);
  const mark = lab?.mark ?? latestSeen(show) ?? 0;
  const rows = show.episodes?.episodes;
  const rowOf = (k: number) => rows?.find((e) => e.number === k) ?? null;
  // Seen: with results, or (a show nobody plays) aired and watched with none in yet.
  const seen = (k: number) => {
    const row = rowOf(k);
    return row?.status === "seen" || (row?.status === "aired" && !!row.watched) || k <= mark;
  };
  const season = useSeason(seasonId, show, n, seen(n));
  const beside = useBeside({ seasonId, couchId: show.couch?.id ?? null, n, last, mark, seen, record: !!season.rec, on: useShown() && !!lab, talk: !show.readOnly });
  useArrowKeys(n);
  // Add goes with the episode it was opened on; Fix stays on from one to the next, and goes with the tab.
  const { closeAdd, setOn } = useFixing();
  useEffect(() => closeAdd, [n, closeAdd]);
  useEffect(() => () => setOn(false), [setOn]);
  const [fixed, setFixed] = useState<HTMLElement | null>(null);
  // The episodes or your games didn't come back: said, with a way on, never a wait for something that isn't coming.
  if (!lab) return show.stuck ? <Failed retry={async () => show.retry()} /> : <Held />;
  return (
    <Fixed.Provider value={fixed}>
      <SwipePages
        ref={turning}
        count={last}
        index={n - 1}
        onIndex={(i) => {
          beside.turned(i + 1);
          pick(i + 1);
        }}
        drawn={(i) => beside.drawn(i + 1)}
        onWant={(i) => beside.want(i + 1)}
        onTurning={(i) => beside.toward(i + 1)}
        over={overPages}
        still={!beside.slides}
        page={(i) => (
          <WholePage value={beside.whole(i + 1)}>
            {/* (Another page once it's seen: opened, not drawn beside, whichever this one was.) */}
            <EpisodePage key={seen(i + 1) ? "seen" : "not"} seen={seen(i + 1)} seasonId={seasonId} show={show} n={i + 1} last={last} row={rowOf(i + 1)} lab={lab} season={season} />
          </WholePage>
        )}
      />
      <div ref={setFixed} />
      <Said n={n} title={(n <= lab.mark && lab.titles[n]) || null} />
    </Fixed.Provider>
  );
}

/** What's fixed to the screen stands outside the pages, which move. */
const Fixed = createContext<HTMLElement | null>(null);
function FixedToScreen({ children }: { children: ReactNode }) {
  const place = useContext(Fixed);
  return place && createPortal(children, place);
}

/** What every episode's page is drawn from, read once for all that are drawn. */
interface Season {
  rec: ResultsRecord | null;
  /** The results didn't come back; and asking for them again. */
  failed: boolean;
  again: () => Promise<unknown>;
  turns: Turn[];
  /** Whoever's with each of them and isn't playing for themselves, by name. */
  mate: (name: string) => string | null;
  /** What each of them who's left was, on a show with secret roles. */
  was: (name: string) => string | null;
  /** A story's: its people as far as you've seen, told in words and never counted; null on any other show. */
  story: SeasonStats | null;
  fix: FixesRead | null;
  fixes: FixView[];
}
function useSeason(seasonId: string, show: ShowData, n: number, seen: boolean): Season {
  const { rec, fixes } = useFirstReads(seasonId, show, n, seen);
  const stats = useSeasonStats(seasonId, show.couch?.id ?? null).data;
  // A settled fix has changed the record (and every game's screens): read again as one lands, its word a beat after its numbers.
  const refresh = useAfterResults();
  const { refetch } = rec;
  const said = useLanding(fixes.data?.fixes, useCallback(() => refetch({ cancelRefetch: false }), [refetch]), refresh);
  const [data, failed, fix] = [rec.data ?? null, !!rec.error && !rec.data, fixes.data ?? null];
  return useMemo(() => {
    const mates = new Map((stats?.cast ?? []).flatMap((c) => (c.bio?.partner ? [[c.name, c.bio.partner.name] as const] : [])));
    const roles = new Map((stats?.cast ?? []).map((c) => [c.name, c.role]));
    return { rec: data, failed, again: refetch, turns: stats?.turns ?? [], mate: (name: string) => mates.get(name) ?? null, was: (name: string) => roles.get(name) ?? null, story: stats?.story ? stats : null, fix, fixes: said };
  }, [data, failed, refetch, stats, fix, said]);
}

/** The arrow keys turn the page on a computer, one for each press: not in a box being typed in, on something with arrows of its own, or under
 *  anything over the page. */
function useArrowKeys(n: number) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!by || e.repeat || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if ((e.target as Element).closest?.("input, textarea, select, [contenteditable], [role=dialog], [role=tablist], [role=radiogroup], [role=slider]")) return;
      if (document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest("[data-swipe-pages], .nd-showbar") == null) return;
      e.preventDefault();
      turning.current?.go(n - 1 + by, true);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [n]);
}

/** The episode it has turned to, for whoever hears the page. */
function Said({ n, title }: { n: number; title: string | null }) {
  const say = useSay();
  const [was, setWas] = useState({ n, turned: false });
  if (was.n !== n) setWas({ n, turned: true });
  return (
    <p aria-live="polite" data-said className="sr-only">
      {was.turned && `${say.Ep(n)}${title ? `: ${title}` : ""}`}
    </p>
  );
}

function Failed({ retry }: { retry: () => Promise<unknown> }) {
  const say = useSay();
  return (
    <div role="alert" data-record-error className="px-4 pt-8">
      <b className="type-section block">Couldn&rsquo;t load {say.one ? "the show" : "this episode"}</b>
      <p className="type-row mt-2 text-muted-foreground">Check your connection, then try again.</p>
      <Btn wide className="mt-4" action={retry}>
        Try again
      </Btn>
    </div>
  );
}

// ---------- an episode you've seen ----------

interface PageProps {
  seasonId: string;
  show: ShowData;
  n: number;
  /** The last episode with a page. */
  last: number;
  row: EpisodeRow | null;
  lab: Lab;
  season: Season;
  /** Drawn beside another page, not opened: it's still, follows no link, and asks for what's under it once you're on your way there. */
  beside: boolean;
}
/** An episode's page keeps what it was drawn as when it changes places: going on screen, or off, draws nothing in it again. What changes meanwhile (a
 *  fix landing, the show read again) is drawn on the page you're looking at first, and on one beside it when the phone has a moment. */
function EpisodePage({ seen, ...now }: Omit<PageProps, "beside"> & { seen: boolean }) {
  const here = useOnScreen();
  const [beside] = useState(!here);
  const later = useDeferredValue(now);
  const page = here ? now : later;
  return seen ? <SeenEpisode {...page} beside={beside} /> : <NotSeen {...page} beside={beside} />;
}

const SeenEpisode = memo(function SeenEpisode({ seasonId, show, n, last, row, lab: { mark, short }, season, beside }: PageProps) {
  // (Asked for by the tab, for the one on screen, or beside.tsx, for the next.)
  const shapes = useEpisodeShapes(seasonId, n, false);
  const talk = useEpisodeTalk(seasonId, show.couch?.id ?? null, n, false);
  const waits = useWaitsFor(talk);
  const { rec } = season;
  const e: EpisodeRow = row ?? { number: n, airAt: null, status: "seen", stage: null };
  if (season.failed || (shapes.error && !shapes.data)) return <Failed retry={() => Promise.all([season.again(), shapes.refetch()])} />;
  // (Asked for with them. The page is drawn without it where it couldn't be read, where there's no signal to read it by, and where it's slow.)
  if (!rec || !shapes.data || (waits && !show.readOnly)) return <Held />;
  const ctx: Ctx = { seasonId, couchId: show.couch?.id ?? null, show, rec, facts: rec.facts, sc: shapes.data, ep: n, night: rec.game?.nights[n] ?? null, call: (name) => short[name] ?? called(name), mate: season.mate, was: season.was, play: false, fixes: season.fixes, fix: season.fix };
  return <Record ctx={ctx} e={e} turn={season.turns.find((t) => t.from === n) ?? null} mark={mark} last={last} beside={beside} story={season.story} talk={show.readOnly ? undefined : talk.data} />;
});

function Record({ ctx: read0, e, turn, mark, last, beside, story, talk }: { ctx: Ctx; e: EpisodeRow; turn: Turn | null; mark: number; last: number; beside: boolean; story: SeasonStats | null; talk: EpisodeTalk | undefined }) {
  const { show, sc, facts, night, ep } = read0;
  const ro = !!show.readOnly;
  // A link may name someone (?who=: a castaway's story, a stat's night), a question (?asked=) or open Add (?add=1: "When did Drew go home?").
  const link = useLinkAsk(ep, beside);
  // Its parts arrive once, the first time it's news to you; never under a sheet or the Tune in, where nobody would see it.
  const tuning = useTuningIn(read0.seasonId);
  const arrival = useArrival({ seasonId: read0.seasonId, ep, mark, early: e.stage === "early", off: ro || !!link || tuning || beside });
  const ctx: Ctx = { ...read0, play: arrival.play };
  // (Early results are who left and no more: nobody's missing from the rest yet.)
  const early = e.stage === "early";
  const read = useMemo(() => {
    const parts = partsOf(facts, ep, sc, night, turn?.label, early);
    const moments = parts.flatMap((p) => p.moments);
    const nightBy = (name: string) => moments.filter((x) => x.units.some((u) => u.people.includes(name)));
    const names = [...new Set([...sc.cast.map((c) => c.name), ...moments.flatMap((x) => x.units.flatMap((u) => u.people))])].filter((x) => nightBy(x).length);
    const mine = new Map((night?.yours ?? []).map(([name, points]) => [name, points]));
    const big = (x: string) => (night ? (mine.get(x) ?? nightOf(night, x)) : nightBy(x).filter((m) => !m.minor).length);
    const by = (a: string, b: string) => big(b) - big(a) || nightBy(b).length - nightBy(a).length;
    return { parts, moments, nightBy, yours: [...new Set([...names.filter((x) => mine.has(x)), ...mine.keys()])].sort(by), others: names.filter((x) => !mine.has(x)).sort(by) };
  }, [facts, ep, sc, night, turn, early]);
  const yours = useHeldOrder(read.yours);
  const others = useHeldOrder(read.others);
  const [moment, setMoment] = useState<{ mo: Moment; who?: string; asked?: OpinionView } | null>(null);
  const [person, setPerson] = useState<string | null>(() => (link?.who && !link.add ? ([...sc.cast, ...sc.gone].find((c) => c.name === link.who)?.name ?? null) : null));
  const openAdd = useFixing((s) => s.openAdd);
  const [changes, setChanges] = useState(false);
  useEffect(() => {
    if (link?.add && !ro) openAdd(link.who ? `${read0.call(link.who)} ` : "");
    // The link is followed once, as the episode opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const filling = useFill(ctx.seasonId, !ro && !!show.header?.filling).data;
  // What's under the episode is read once the episode is there to see, never what it waits for.
  const shown = useShown();

  const { parts, moments } = read;
  const votes = moments.filter((x) => isVote(sc, x));
  // The judges' scores, the order in: whatever the show puts everybody in order by that night.
  const boards = useMemo(() => boardsOf(facts, ep, sc), [facts, ep, sc]);
  // Who voted for whom, where the pages say; and whoever a vote that sends nobody home itself put up for it.
  const voted = useMemo(() => {
    const puts = new Set(Object.values(sc.parts ?? {}).flatMap((p) => (p.vote === "up" && p.puts ? [p.puts] : [])));
    return votedFor(ctx.rec.votes?.find((v) => v.ep === ep), new Set(moments.filter((x) => puts.has(x.type)).flatMap((x) => x.units.flatMap((u) => u.people))));
  }, [ctx.rec, ep, sc, moments]);
  // Votes thrown out that night, and by whose idol.
  const { cancelled, saves } = useMemo(() => {
    const by = moments.map((x) => ({ x, full: eventOf(sc, x.type).full })).filter(({ full }) => VOTES_THROWN_OUT.test(full));
    return { cancelled: by.length > 0, saves: new Map(by.flatMap(({ x, full }) => { const what = /\b(idol|advantage)\b/i.exec(full)?.[1].toLowerCase(); return what ? x.units.flatMap((u) => u.people).map((name) => [name, what] as const) : []; })) };
  }, [moments, sc]);
  const { ends, won, moved, lead, elsewhere, all } = useMemo(() => {
    const ends = together(parts.find((p) => p.id === "left")?.moments ?? []);
    // (Whoever came first in something everybody's put in order by is the top of its board.)
    const won = moments.filter((x) => isOutcome(sc, x) && !boards.some((b) => b.part === x.part));
    const moved = moments.filter((x) => x.kind === "group");
    // Nobody left and nothing was won (Below Deck): the night's biggest moment leads instead.
    const size = (m: Moment) => Math.abs(worthOf(m, night, facts) ?? 0);
    // (With no game to weigh them, whoever did best before whoever came last: a race led with "Last in the Pit Stop" over its first.)
    const low = (m: Moment) => Number(/^(last|lost|late|failed|missed)\b/i.test(m.label));
    const rest = moments.filter((x) => !x.minor && x.kind === "event" && !won.includes(x)).sort((a, b) => size(b) - size(a) || low(a) - low(b) || a.units.length - b.units.length);
    // Somebody back in the game leads, but for the night somebody wins it all.
    const back = moments.filter(cameBack);
    // (A story has only big ones: each at that size, and who's in it after.)
    const lead = story ? [...back, ...ends, ...rest.filter((x) => !cameBack(x))] : ends.length || back.length ? (ends.some(ended) ? [...ends, ...back] : [...back, ...ends]) : won.length || boards.length ? [] : rest.slice(0, 1);
    // What has no row of its own here: it's on somebody's face, or in the vote.
    const elsewhere = moments.filter((x) => x.kind === "event" && !won.includes(x) && !lead.includes(x));
    return { ends, won, moved, lead, elsewhere, all: [...elsewhere, ...moved, ...won, ...lead] };
  }, [parts, moments, sc, night, facts, boards, story]);
  // What was said on it, each line at what it was about (told-night.ts).
  const { told, at } = useTold(all, talk);
  const { say, unsay } = useSayOnEpisode(ctx.seasonId, ctx.couchId, ep);
  const [lit, setLit] = useState<string | null>(null);
  const [box, setBox] = useState(0);
  const fixingOn = useFixing((s) => s.on);
  // (Where it couldn't be read, the box is there still: the server says who may.)
  const canSay = !ro && (!talk || ("lines" in talk && talk.canSay));
  // Said on a show people leave, never on one where nobody does (Below Deck).
  const nobody = !ends.length && ctx.rec.nobody.includes(ep) && facts.some((f) => f.kind === "elimination");
  const open = (mo: Moment) => setMoment({ mo });
  // A second opinion asked of you here, still to answer (its moment may have been fixed since: then there's nothing to say).
  const about = (o: OpinionView) => moments.find((x) => x.type === o.type && x.units.some((u) => u.name === o.name || u.people.includes(o.name)));
  const asked = (ctx.fix?.opinions ?? []).filter((o) => o.ep === ep && o.who.you && !o.answer && about(o)).at(-1) ?? null;
  // A notice's link to one (?asked=): its moment open, on the question while it's still yours to answer. Followed once, when it's here.
  const [followed, setFollowed] = useState(false);
  const [allOf, setAllOf] = useState(false);
  const linkedAsk = !followed && !ro && link?.asked ? (ctx.fix?.opinions.find((o) => o.id === link.asked) ?? null) : null;
  if (linkedAsk) {
    setFollowed(true);
    const mo = about(linkedAsk);
    if (mo) setMoment({ mo, who: linkedAsk.name, asked: linkedAsk.who.you && !linkedAsk.answer ? linkedAsk : undefined });
  }
  const settled = ctx.fixes.filter((f) => f.ep === ep && f.state === "fixed").map((f) => f.id).join();
  // A fix opens on its moment; one whose moment is gone, in the episode's changes.
  const openFix = (f: FixView) => {
    const mo = moments.find((x) => newsOf(ctx.fixes, x)?.id === f.id);
    const names = [...new Set([...f.takes, ...f.puts].map((c) => c.name))];
    if (mo) setMoment({ mo, who: names.length === 1 ? names[0] : undefined });
    else setChanges(true);
  };
  const partOf = (m: Moment) => wonWord(m, parts.find((p) => p.id === m.part)!, sc);
  const board = "grid grid-cols-3 gap-1.5";
  const card = (name: string, i: number) => <FaceCard key={name} i={i} name={name} night={read.nightBy(name)} ctx={ctx} onOpen={() => setPerson(name)} />;
  // Two rows of faces are as far down as any phone's first screen goes: the rest is drawn after it, where the page was drawn beside another.
  const top = Math.max(0, 6 - yours.length);
  // A night dozens had something happen to (Beast Games: everybody put at risk at once): the first few, and the rest when asked for.
  const many = others.length > SOME + 6;
  const roGame = ro ? show.play?.find((g) => g.leagueId === show.readOnly!.leagueId) : undefined;
  // What the season's still getting, all of it at once where it can be; `or`: only this episode's results on their way.
  const coming = (or: ReactNode = null) => (filling?.status === "going" && filling.steps.some((s) => s.key === "episodes") ? <EpisodesComing f={filling} /> : !ro ? <RecapsCard seasonId={ctx.seasonId} show={show} eps={show.episodes} or={or} /> : or);
  return (
    // With less motion asked for, an arrival is one short fade.
    <m.div data-record={ep} className="[&_button]:scroll-mb-[164px] [&_button]:scroll-mt-16" data-arrives={arrival.play || undefined} initial={arrival.fade ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: T.quick }}>
      {/* The desk's read-only look: whether the game that's open counted it. */}
      {roGame && <p className="type-small px-4 py-3 text-muted-foreground">{roGame.from === null || ep < roGame.from ? `Before ${roGame.name} started` : roGame.to !== null && ep > roGame.to ? `After ${roGame.name} ended` : `Scored in ${roGame.name}`}</p>}
      {/* The story in words first, then the night's own news. */}
      {(moments.length > 0 || !!e.summary) && <WhatHappened ctx={ctx} e={e} ask={!ro && show.ready && looksUp(show)} />}
      {turn?.stage && <StageBegins turn={turn} moved={moved} ctx={ctx} onOpen={open} onFace={setPerson} />}
      {/* A story's has who's in it, in place of everybody's night (below); and nothing it waits on, but its own words. */}
      {story && !moments.length && !e.summary && <div data-record-empty>{coming()}</div>}
      {!story && !moments.length && <div data-record-empty>{coming(<ResultsComing show={show} n={ep} stage="waiting" airAt={e.airAt} finalAt={e.finalAt ?? null} ask={!ro && show.ready} />)}</div>}
      <div className="flex flex-col gap-0.5">
        {lead.map((x, i) => (
          <WithTalk key={x.key} said={told.at.get(x.key)} unsay={unsay}>
            {x.finish === "end" && x.units.length > 2 ? (
              <AtTheEnd mo={x} ctx={ctx} onFace={setPerson} />
            ) : (
              <Plate mo={x} ctx={ctx} h={i ? 148 : ended(x) ? 300 : x.kind === "event" && !cameBack(x) ? 128 : 196} big={!i && (x.kind !== "event" || cameBack(x))} onOpen={() => open(x)} />
            )}
          </WithTalk>
        ))}
        {nobody && show.header?.show.kind !== "awards" && <p data-nobody-left className="type-row flex min-h-[52px] items-center bg-card px-4 text-muted-foreground">Nobody left this episode</p>}
        {won.map((x, i) => (
          <WithTalk key={x.key} said={told.at.get(x.key)} unsay={unsay}>
            <Third i={i} mo={x} ctx={ctx} word={partOf(x)} onOpen={() => open(x)} />
          </WithTalk>
        ))}
        {!early && parts.filter((p) => p.gap).map((p) => (
          <button key={p.id} type="button" data-gap={p.gap!.type} disabled={ro} onClick={() => openAdd(`won ${p.gap!.label.toLowerCase()}`, p.gap!.type)} className="nd-press flex min-h-[56px] w-full items-center gap-3 bg-card px-4 text-left">
            <span className="type-row min-w-0 flex-1 font-normal text-muted-foreground">{p.name}: no winner recorded</span>
            {!ro && (
              <span className="type-row flex items-center gap-1.5 font-bold">
                <Plus className="size-[18px]" aria-hidden />
                Add
              </span>
            )}
          </button>
        ))}
      </div>
      {story && <InTheEpisode ctx={ctx} d={story} onOpen={setPerson} />}
      {boards.map((b) => (
        <NightBoard key={b.part} b={b} ctx={ctx} left={ends} onFace={setPerson} />
      ))}
      <OnTheWay told={told} moments={elsewhere} at={at} ctx={ctx} onOpen={open} unsay={unsay} />
      {!turn?.stage && moved.length > 0 && (
        <section className="px-4 pt-8">
          <h2 className="type-section mb-2">{parts.find((p) => p.id === "moved")?.name}</h2>
          {moved.map((x, i) => (
            <WithTalk key={x.key} said={told.at.get(x.key)} unsay={unsay}>
              <Line mo={x} ctx={ctx} onOpen={() => open(x)} first={!i} />
            </WithTalk>
          ))}
        </section>
      )}
      {/* The vote says why who left did: under the news, before everybody's night. With no names known, how it went, as it's counted. */}
      {(voted || votes.length > 0) && (
        <section data-the-vote className="px-4 pt-8">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="type-section">The vote</h2>
            {voted && <span className="type-small text-muted-foreground">{`${voted.reduce((n, r) => n + r.votes, 0)} votes`}</span>}
          </div>
          {voted ? <WhoVoted rows={voted} moments={votes} ctx={ctx} cancelled={cancelled} saves={saves} onFace={setPerson} onOpen={open} /> : <VoteBoard moments={votes} ctx={ctx} onOpen={open} />}
        </section>
      )}
      {/* Only who left in so far (early results): they're above, and nobody else has a night yet. */}
      {(read.yours.length > 0 || (!story && moments.some((x) => x.kind !== "elimination"))) && (
        <section data-everyone className="px-4 pt-8">
          {read.yours.length > 0 && (
            <>
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <h2 className="type-section">Your team</h2>
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className="type-small min-w-0 text-right text-muted-foreground">{ctx.rec.game!.name}</span>
                  <b data-your-total className="flex-none">
                    <Num v={night!.total} className="type-num text-num-lead" />
                  </b>
                  <span className="type-small flex-none text-muted-foreground">{Math.abs(night!.total) === 1 ? "point" : "points"}</span>
                </span>
              </div>
              <div className={board}>{yours.map(card)}</div>
            </>
          )}
          <div className={`mb-3 flex items-baseline justify-between gap-3 ${read.yours.length ? "mt-7" : ""}`}>
            <h2 className="type-section">{read.yours.length ? "Everyone else" : "Everyone"}</h2>
            {night && <span className="type-small text-right text-muted-foreground">Points in {ctx.rec.game!.name}</span>}
          </div>
          <div className={board}>
            {others.slice(0, top).map(card)}
            <UnderTheFold>{others.slice(top, many && !allOf ? SOME : undefined).map((name, i) => card(name, i + top))}</UnderTheFold>
          </div>
          {many && !allOf && (
            <Btn wide className="mt-3 h-11" data-everyone-all onClick={() => setAllOf(true)}>
              All {others.length}
            </Btn>
          )}
        </section>
      )}
      <UnderTheFold>
        {!ro && <HowWasIt ctx={ctx} e={e} told={told} lit={lit} unsay={unsay} />}
        <div className="pt-8">
          {!ro && (moments.length > 0 || !!story) && (
            <div className="px-4 pb-3">
              <button type="button" data-add-moment onClick={() => openAdd()} className="nd-press type-button flex h-[52px] w-full items-center justify-center gap-2 rounded-[3px] border border-edge bg-card">
                <Plus className="size-5" aria-hidden />
                Add something missing
              </button>
            </div>
          )}
          <Foot ctx={ctx} e={e} changes={changes} setChanges={setChanges} last={last} beside={beside} />
        </div>
        {!!moments.length && !story && shown && coming()}
      </UnderTheFold>
      {/* Room under the last row for the box, and the lower third on it. */}
      {!ro && <div aria-hidden style={{ height: 76 + (canSay ? box : 0) }} />}
      <OnlyOnScreen>
        {!ro && <Looked settled={settled} landed={beside ? arrival.landed : undefined} />}
        {!ro && (
          <FixedToScreen>
            {canSay && !fixingOn && <EpisodeBox show={show} n={ep} mark={mark} say={async (text) => setLit((await say(text)).id)} onHeight={setBox} />}
            <LowerThird ctx={ctx} over={canSay ? box : 0} asked={asked} onAnswer={(o) => setMoment({ mo: about(o)!, who: o.name, asked: o })} onOpen={openFix} />
          </FixedToScreen>
        )}
        {!ro && <AddHost ctx={ctx} />}
        {moment ? (
          <MomentSheet
            ctx={ctx}
            moment={moment.mo}
            who={moment.who}
            asked={moment.asked}
            onBack={moment.who && person ? () => setMoment(null) : undefined}
            onNight={(name) => {
              setMoment(null);
              setPerson(name);
            }}
            onClose={() => {
              setMoment(null);
              setPerson(null);
            }}
          />
        ) : (
          <NightFace ctx={ctx} name={person} night={person ? read.nightBy(person) : []} onMoment={(mo) => setMoment({ mo, who: person! })} onClose={() => setPerson(null)} />
        )}
      </OnlyOnScreen>
    </m.div>
  );
}

const lookedUp = (m: Moment) => m.facts.some((f) => f.pages.length > 0);

/** Somebody's card, open at this episode, where a moment of it that's wrong is put right. */
function NightFace({ ctx, name, night, onMoment, onClose }: { ctx: Ctx; name: string | null; night: Moment[]; onMoment: (mo: Moment) => void; onClose: () => void }) {
  const drill = useGameDrill(ctx.show);
  // Kept while it slides away.
  const [last, setLast] = useState(name);
  if (name && name !== last) setLast(name);
  const from = useMemo(() => ({ night: ctx.ep }), [ctx.ep]);
  const of = (type: string) => night.find((x) => (type === LEFT ? x.kind === "elimination" : x.type === type));
  const fixing: Acts["fixing"] = ctx.show.readOnly
    ? undefined
    : { night: ctx.ep, ai: night.some(lookedUp), onMoment: (type) => { const mo = of(type); if (mo) onMoment(mo); }, news: (type) => { const mo = of(type); return mo ? <News f={newsOf(ctx.fixes, mo)} ctx={ctx} className="mt-1" /> : null; } };
  return (
    <>
      {last && <ShowFace key={last} show={ctx.show} seasonId={ctx.seasonId} name={last} from={from} fixing={fixing} go={drill} open={!!name} onOpenChange={(o) => !o && onClose()} />}
      {drill.sheets}
    </>
  );
}

/** What being on screen settles: its fixes are on this page, so Tonight has no need to say them (tonight/fixed-line.tsx); and it's news no more. */
function Looked({ settled, landed }: { settled: string; landed?: () => void }) {
  const [, looked] = useLookedFixes();
  useEffect(() => {
    if (settled) looked(settled.split(","));
  }, [settled, looked]);
  useEffect(() => landed?.(), [landed]);
  return null;
}

// ---------- one you haven't ----------

/** "All 4 lineups are set · nobody has picked yet": who's set for the next episode in your games here, a line per kind. */
function progressLine(show: ShowData): string | null {
  const seen = new Set<string>();
  const parts = (show.play ?? [])
    .map((g) => g.progress)
    .filter((p) => !!p && !seen.has(p.label) && !!seen.add(p.label))
    .map((p) => {
      const { done, of, label } = p!;
      const some = `${done} of ${of}`;
      if (label === "picked") return done ? (done === of ? "everyone has picked" : `${some} have picked`) : "nobody has picked yet";
      return label === "lineups set" && done === of ? `all ${of} lineups are set` : `${some} ${label}`;
    });
  const line = parts.join(" · ");
  return line ? line[0].toUpperCase() + line.slice(1) : null;
}

/** Past your mark: what may be said of it, and the one thing to do; then who's still in it, as far as you've seen. Never what happened, or a
 *  title (one can give it away). */
const NotSeen = memo(function NotSeen({ seasonId, show, n, last: ends, row, lab }: PageProps) {
  const say = useSay();
  const { mark } = lab;
  const now = useNow(false);
  const openReveal = useOpenReveal();
  const openWatch = useOpenWatch();
  const pace = paceReveal(show);
  const paced = usePaceReveal(show, pace);
  const [asking, setAsking] = useState<{ n: number; play: boolean } | null>(null);
  const final = useFinalLine(row?.stage, row?.finalAt);
  const ro = !!show.readOnly;
  const up = show.upNext?.number === n ? show.upNext : null;
  const at = up?.airAt ? Date.parse(up.airAt) : null;
  // At your own pace the episodes your game waits on aren't in the season's list; they reveal through that game's own ask.
  const hidden = row?.status === "hidden" || (!!pace && n >= pace.n && n <= show.latestAired && !row);
  const first = show.episodes?.reveal?.episode ?? pace?.n ?? n;
  const reveal = () => {
    if (ro) return openReveal(first);
    const to = rowReveal(show.episodes?.reveal?.episode ?? null, pace?.n ?? null, n);
    if ("pace" in to) paced.start();
    else setAsking({ n: to.ask, play: true });
  };
  const out = n <= show.latestAired;
  // What's known of one still to air: that it's the last, how long until it's on, and who's set for it.
  const last = !!show.header?.episodeCount && n === show.header.episodeCount;
  const ahead = [last && n > 1 ? "The finale" : null, at != null && at > now ? soon(at, now) : null, progressLine(show)].filter(Boolean).join(" · ");
  const onceSeen = looksUp(show) ? "What happened shows here once you have" : "Who won waits till you have";
  // Not watched yet, however far its results are: the next one to watch, and I've seen it beside it (partway-spec.md), never a yellow Reveal.
  const s: { icon: typeof Eye; big: string; small: string | null; act?: { label: string; yellow?: boolean; run: () => void }; watch?: { n: number; seen: () => void } } | null = hidden
    ? {
        icon: Eye,
        big: "You haven’t seen this one",
        small: n > first ? `${say.Ep(first)} comes first` : row?.stage === "early" && final ? `What happened shows here once you have · ${midLine(final)}` : onceSeen,
        ...(ro ? { act: { label: `Reveal ${say.ep(first)}`, run: reveal } } : { watch: { n: first, seen: reveal } }),
      }
    : row?.status === "waiting"
      ? null
      : up?.live
        ? { icon: Tv, big: "On now", small: progressLine(show), act: ro ? undefined : { label: "Watch along", run: () => openWatch(n) } }
        : out
          ? {
              icon: Eye,
              big: "You haven’t seen this one",
              small: n === mark + 1 ? onceSeen : `${say.Ep(mark + 1)} comes first`,
              watch: ro || !(show.following || show.plays) ? undefined : { n: mark + 1, seen: () => setAsking({ n: mark + 1, play: false }) },
            }
          : { icon: Clock, big: at != null ? `${show.streaming ? "Drops" : "Airs"} ${lockTime(at, now)}` : "Date to come", small: ahead || null };
  // Who goes into it: the one after yours, or one nobody has seen. Further on, the ones between come first.
  const faces = n === mark + 1 || !out;
  // Whose words wait on it: asked for only by the page you're looking at, and what's under it waits for the answer, so nothing moves.
  const here = useOnScreen();
  const waits = out && !ro && !show.solo && !!show.couch;
  const held = useEpisodeTalk(seasonId, show.couch?.id ?? null, n, waits && here, false);
  const told = !useWaitsFor(held, waits && here);
  return (
    <>
    {/* Its results are on their way: what's in and what's to come, as everywhere (show/coming.tsx). */}
    {!s && row && <ResultsComing show={show} n={n} stage="waiting" airAt={row.airAt} finalAt={row.finalAt ?? null} ask={!ro} />}
    <div data-not-seen={hidden ? "hidden" : (row?.status ?? (out ? "aired" : "next"))} className={`px-4 ${s ? "pt-8" : "pt-2"}`}>
      {s && <s.icon className="size-8 text-muted-foreground" aria-hidden />}
      {s && <h2 className="type-section mt-3">{s.big}</h2>}
      {s?.small && <p className="type-row mt-1.5 text-muted-foreground">{s.small}</p>}
      {s?.act && (
        <Btn wide tone={s.act.yellow ? "must" : "optional"} data-not-seen-act data-reveal-plate={hidden || undefined} className="mt-5" onClick={s.act.run}>
          {s.act.label}
        </Btn>
      )}
      {s?.watch && <WatchOrSeen show={show} n={s.watch.n} yellow={stripState(show)?.tone !== "due"} className="mt-5" seen={{ "data-not-seen-act": true, ...(hidden ? { "data-reveal-plate": true } : {}) }} busy={paced.busy} onSeen={s.watch.seen} />}
      {out && !ro && knownMark(show) != null && (
        <button type="button" data-where-door onClick={() => openWhere(show, openReveal)} className="nd-press type-row mt-3 flex min-h-11 items-center font-semibold text-muted-foreground underline decoration-border underline-offset-4">
          {show.header?.show.kind === "awards" ? (mark ? "You’ve seen it. Change it" : "You haven’t seen it. Change it") : mark ? `You’re on ${say.ep(mark)}. Change it` : "You haven’t started. Change it"}
        </button>
      )}
      {paced.node}
      {asking && <WatchedSheet open onOpenChange={(o) => !o && setAsking(null)} show={show} seasonId={seasonId} n={asking.n} play={asking.play} onReveal={() => openReveal(asking.n)} />}
    </div>
    {waits && held.data && "held" in held.data && held.data.held && <HeldTalk held={held.data.held} n={n} />}
    {faces && told && <StillIn show={show} lab={lab} open={(name) => openFace(seasonId, name)} />}
    <div className="pt-6">
      <Neighbours n={n} last={ends} />
    </div>
    </>
  );
});
/** "In 3 days", "Tomorrow", "In 9 hours", "In 40 minutes": how long until it's on. */
/** How many people a night shows before "All 90". */
const SOME = 24;
const soon = (at: number, now: number) => {
  const d = dayDiff(at, now);
  if (d) return d === 1 ? "Tomorrow" : `In ${d} days`;
  const [h, min] = [Math.round((at - now) / 3_600_000), Math.max(1, Math.round((at - now) / 60_000))];
  return `In ${min < 60 ? `${min} ${min === 1 ? "minute" : "minutes"}` : `${h} ${h === 1 ? "hour" : "hours"}`}`;
};

/** The page while its reads are out: its parts' places, with nothing in them that could turn out wrong. */
export function Held() {
  return (
    <div aria-busy data-record-held>
      <div className="h-[300px] bg-card" />
      <div className="mt-0.5 h-[68px] bg-plate/60" />
      <div className="mt-0.5 h-[68px] bg-plate/60" />
      <div className="grid grid-cols-3 gap-1.5 px-4 pt-[72px]">
        {[0, 1, 2].map((i) => (
          <span key={i} className="aspect-[3/4] rounded-[3px] bg-card" />
        ))}
      </div>
    </div>
  );
}
