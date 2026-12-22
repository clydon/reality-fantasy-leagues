"use client";

// A show's Episodes tab (docs/PLAN-episodes-tab.md; the design: docs/design-round/episodes-round2.md, section 8): one episode at a time,
// the one its header is on. Who left, at the size of the news; who won, in lower thirds; your team, then everyone, each with their night on
// their face; how they voted; then what else the night holds (foot.tsx). An episode you haven't seen says when it's on, or how to reveal it,
// and nothing else. A sport keeps its own tab (episodes.tsx).
import { useMemo, useState } from "react";
import { Clock, Eye, Tv } from "lucide-react";
import { called } from "@/lib/game/cast-name.js";
import type { EpisodeRow } from "@/lib/server/season-episodes";
import { airTime, airedAt } from "../../clock";
import { useEpisodeShapes, useFill, useResultsRecord, useSeasonStats } from "../../data";
import { midLine, useFinalLine } from "../../final-words";
import { knownMark } from "../../couch/where";
import { openWhere, type ShowData } from "../../screens/show-space";
import { Btn } from "../../ui/parts";
import { openEpisodeAsk } from "../episode-ask";
import { useGameDrill } from "../game-sheets";
import { EpisodesComing } from "../getting-ready";
import { paceReveal, usePaceReveal } from "../pace-plate";
import { RecapsCard } from "../recaps";
import { useOpenReveal } from "../reveal";
import { WatchedSheet } from "../reveal-ask";
import { rowReveal } from "../reveal-route";
import { SomethingWrong } from "../something-wrong";
import { useTonightLab } from "../tonight/header";
import { useOpenWatch } from "../watch-along";
import { Foot } from "./foot";
import { useEpisodeOn } from "./header";
import { ended, isOutcome, isVote, nightOf, partsOf, together, worthOf, type Moment } from "./moments";
import { FaceCard, Line, Num, Plate, Third, VoteBoard, type Ctx } from "./pieces";
import { MomentSheet, NightSheet } from "./sheets";

export function ShowEpisodes({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const lab = useTonightLab(show);
  const [n] = useEpisodeOn(seasonId, show, lab);
  const row = show.episodes?.episodes.find((e) => e.number === n) ?? null;
  // The episodes or your games didn't come back: said, with a way on, never a wait for something that isn't coming.
  if (!lab) return show.stuck ? <Failed retry={async () => show.retry()} /> : <Held />;
  // Seen: with results, or (a show nobody plays) aired and watched with none in yet.
  const seen = row?.status === "seen" || (row?.status === "aired" && !!row.watched) || n <= lab.mark;
  return seen ? <SeenEpisode key={n} seasonId={seasonId} show={show} n={n} row={row} /> : <NotSeen key={n} seasonId={seasonId} show={show} n={n} row={row} mark={lab.mark} />;
}

function Failed({ retry }: { retry: () => Promise<unknown> }) {
  return (
    <div role="alert" data-record-error className="px-4 pt-8">
      <b className="type-section block">Couldn&rsquo;t load this episode</b>
      <p className="type-row mt-2 text-muted-foreground">Check your connection, then try again.</p>
      <Btn wide className="mt-4" action={retry}>
        Try again
      </Btn>
    </div>
  );
}

// ---------- an episode you've seen ----------


function SeenEpisode({ seasonId, show, n, row }: { seasonId: string; show: ShowData; n: number; row: EpisodeRow | null }) {
  const couchId = show.couch?.id ?? null;
  const rec = useResultsRecord(seasonId, couchId);
  const shapes = useEpisodeShapes(seasonId, n);
  const stats = useSeasonStats(seasonId, couchId);
  const turn = stats.data?.turns.find((t) => t.from === n)?.label ?? null;
  const e: EpisodeRow = row ?? { number: n, airAt: null, status: "seen", stage: null };
  if ((rec.error && !rec.data) || (shapes.error && !shapes.data)) return <Failed retry={() => Promise.all([rec.refetch(), shapes.refetch()])} />;
  if (!rec.data || !shapes.data) return <Held />;
  const ctx: Ctx = { seasonId, couchId, show, rec: rec.data, facts: rec.data.facts, sc: shapes.data, ep: n, night: rec.data.game?.nights[n] ?? null, call: called, play: false };
  return <Record ctx={ctx} e={e} turn={turn} />;
}

function Record({ ctx, e, turn }: { ctx: Ctx; e: EpisodeRow; turn: string | null }) {
  const { show, sc, facts, night, ep } = ctx;
  const ro = !!show.readOnly;
  const read = useMemo(() => {
    const parts = partsOf(facts, ep, sc, night, turn);
    const moments = parts.flatMap((p) => p.moments);
    const nightBy = (name: string) => moments.filter((x) => x.units.some((u) => u.people.includes(name)));
    const names = [...new Set([...sc.cast.map((c) => c.name), ...moments.flatMap((x) => x.units.flatMap((u) => u.people))])].filter((x) => nightBy(x).length);
    const mine = new Map((night?.yours ?? []).map(([name, points]) => [name, points]));
    const big = (x: string) => (night ? (mine.get(x) ?? nightOf(night, x)) : nightBy(x).filter((m) => !m.minor).length);
    const by = (a: string, b: string) => big(b) - big(a) || nightBy(b).length - nightBy(a).length;
    return { parts, moments, nightBy, yours: [...new Set([...names.filter((x) => mine.has(x)), ...mine.keys()])].sort(by), others: names.filter((x) => !mine.has(x)).sort(by) };
  }, [facts, ep, sc, night, turn]);
  const [moment, setMoment] = useState<{ mo: Moment; who?: string } | null>(null);
  const [person, setPerson] = useState<string | null>(null);
  const drill = useGameDrill(show);
  const filling = useFill(ctx.seasonId, !ro && !!show.header?.filling).data;

  const { parts, moments } = read;
  const ends = together(parts.find((p) => p.id === "left")?.moments ?? []);
  const won = moments.filter((x) => isOutcome(sc, x));
  const moved = moments.filter((x) => x.kind === "group");
  const votes = moments.filter((x) => isVote(sc, x));
  // Nobody left and nothing was won (Below Deck): the night's biggest moment leads instead.
  const size = (m: Moment) => Math.abs(worthOf(m, night, facts) ?? 0);
  const rest = moments.filter((x) => !x.minor && x.kind === "event" && !won.includes(x)).sort((a, b) => size(b) - size(a) || a.units.length - b.units.length);
  const lead = ends.length ? ends : won.length ? [] : rest.slice(0, 1);
  // Said on a show people leave, never on one where nobody does (Below Deck).
  const nobody = !ends.length && ctx.rec.nobody.includes(ep) && facts.some((f) => f.kind === "elimination");
  const open = (mo: Moment) => setMoment({ mo });
  const partOf = (m: Moment) => parts.find((p) => p.id === m.part)!.name;
  const board = "grid grid-cols-3 gap-1.5";
  const card = (name: string, i: number) => <FaceCard key={name} i={i} name={name} night={read.nightBy(name)} ctx={ctx} onOpen={() => setPerson(name)} />;
  const roGame = ro ? show.play?.find((g) => g.leagueId === show.readOnly!.leagueId) : undefined;
  const coming = filling?.status === "going" && filling.steps.some((s) => s.key === "episodes") ? <EpisodesComing f={filling} /> : !ro ? <RecapsCard seasonId={ctx.seasonId} show={show} eps={show.episodes} /> : null;
  return (
    <div data-record={ep}>
      {/* The desk's read-only look: whether the game that's open counted it. */}
      {roGame && <p className="type-small px-4 py-3 text-muted-foreground">{roGame.from === null || ep < roGame.from ? `Before ${roGame.name} started` : roGame.to !== null && ep > roGame.to ? `After ${roGame.name} ended` : `Scored in ${roGame.name}`}</p>}
      {!moments.length && coming}
      <div className="flex flex-col gap-0.5">
        {lead.map((x, i) => (
          <Plate key={x.key} mo={x} ctx={ctx} h={i ? 148 : ended(x) ? 300 : 196} big={!i} onOpen={() => open(x)} />
        ))}
        {nobody && <p data-nobody-left className="type-row flex min-h-[52px] items-center bg-card px-4 text-muted-foreground">Nobody left this episode</p>}
        {won.map((x, i) => (
          <Third key={x.key} i={i} mo={x} ctx={ctx} word={partOf(x)} onOpen={() => open(x)} />
        ))}
        {/* Early results are who left and no more: nobody's missing from the rest yet. */}
        {e.stage !== "early" && parts.filter((p) => p.gap).map((p) => (
          <p key={p.id} data-gap={p.gap!.type} className="type-row flex min-h-[56px] items-center bg-card px-4 font-normal text-muted-foreground">
            {p.name}: no winner recorded
          </p>
        ))}
      </div>
      {moved.length > 0 && (
        <section className="px-4 pt-8">
          <h2 className="type-section mb-2">{parts.find((p) => p.id === "moved")?.name}</h2>
          {moved.map((x, i) => (
            <Line key={x.key} mo={x} ctx={ctx} onOpen={() => open(x)} first={!i} />
          ))}
        </section>
      )}
      {/* Only who left in so far (early results): they're above, and nobody else has a night yet. */}
      {(read.yours.length > 0 || moments.some((x) => x.kind !== "elimination")) && (
        <section data-everyone className="px-4 pt-8">
          {read.yours.length > 0 && (
            <>
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <h2 className="type-section">Your team</h2>
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className="type-small min-w-0 text-right text-muted-foreground">{ctx.rec.game!.name}</span>
                  <b data-your-total>
                    <Num v={night!.total} className="type-num text-num-lead" />
                  </b>
                </span>
              </div>
              <div className={board}>{read.yours.map(card)}</div>
            </>
          )}
          <h2 className={`type-section mb-3 ${read.yours.length ? "mt-7" : ""}`}>{read.yours.length ? "Everyone else" : "Everyone"}</h2>
          <div className={board}>{read.others.map(card)}</div>
        </section>
      )}
      {votes.length > 0 && (
        <section className="px-4 pt-8">
          <h2 className="type-section mb-3">How they voted</h2>
          <VoteBoard moments={votes} ctx={ctx} onOpen={open} />
        </section>
      )}
      {!moments.length && (
        <div data-record-empty className="px-4 pt-8">
          <b className="type-row block">No results for this episode yet</b>
          {!ro && show.ready && (
            <Btn wide className="mt-4" onClick={() => openEpisodeAsk(ep)}>
              Get them
            </Btn>
          )}
        </div>
      )}
      <div className="pt-8">
        <Foot show={show} e={e} />
      </div>
      {!!moments.length && coming}
      {!ro && (
        <div className="px-4">
          <SomethingWrong seasonId={ctx.seasonId} couchId={ctx.couchId} episode={ep} />
        </div>
      )}
      {moment ? (
        <MomentSheet
          ctx={ctx}
          moment={moment.mo}
          who={moment.who}
          onBack={moment.who ? () => setMoment(null) : undefined}
          onClose={() => {
            setMoment(null);
            setPerson(null);
          }}
        />
      ) : (
        person && (
          <NightSheet
            ctx={ctx}
            name={person}
            night={read.nightBy(person)}
            onMoment={(mo) => setMoment({ mo, who: person })}
            onSeason={() => {
              const name = person;
              setPerson(null);
              // Their season opens as this sheet goes (one sheet at a time, as the drill's own do).
              setTimeout(() => drill.open({ kind: "cast", name }), 230);
            }}
            onClose={() => setPerson(null)}
          />
        )
      )}
      {drill.sheets}
    </div>
  );
}

// ---------- one you haven't ----------

/** "3 of 4 lineups set · 2 of 4 picked": who's set for the next episode in your games here, a line per kind. */
function progressLine(show: ShowData): string | null {
  const seen = new Set<string>();
  const parts = (show.play ?? [])
    .map((g) => g.progress)
    .filter((p) => !!p && !seen.has(p.label) && !!seen.add(p.label))
    .map((p) => `${p!.done} of ${p!.of} ${p!.label}`);
  return parts.length ? parts.join(" · ") : null;
}

/** Past your mark: what may be said of it, and the one thing to do. Never who, what, or a title. */
function NotSeen({ seasonId, show, n, row, mark }: { seasonId: string; show: ShowData; n: number; row: EpisodeRow | null; mark: number }) {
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
  const s: { icon: typeof Eye; big: string; small: string | null; act?: { label: string; yellow?: boolean; run: () => void } } = hidden
    ? {
        icon: Eye,
        big: row?.stage === "early" ? "Early results are in" : "Results are in",
        small: n > first ? `Hidden until you’ve revealed Episode ${first}` : row?.stage === "early" && final ? `Hidden until you reveal · ${midLine(final)}` : "Hidden until you reveal",
        act: { label: `Reveal Episode ${first}`, yellow: true, run: reveal },
      }
    : row?.status === "waiting"
      ? { icon: Clock, big: "Waiting for results", small: row.airAt ? `Aired ${airedAt(Date.parse(row.airAt))}` : "It’s out", act: ro ? undefined : { label: "Get them", run: () => openEpisodeAsk(n) } }
      : up?.live
        ? { icon: Tv, big: "On now", small: progressLine(show), act: ro ? undefined : { label: "Watch along", run: () => openWatch(n) } }
        : out
          ? {
              icon: Eye,
              big: "You haven’t seen this one",
              small: n === mark + 1 ? "What happened shows here once you have" : `Episode ${mark + 1} comes first`,
              act: ro || !(show.following || show.plays) ? undefined : { label: `I’ve watched Episode ${mark + 1}`, run: () => setAsking({ n: mark + 1, play: false }) },
            }
          : { icon: Clock, big: at != null ? `${show.streaming ? "Drops" : "Airs"} ${airTime(at)}` : "Date to come", small: progressLine(show) };
  const Icon = s.icon;
  return (
    <div data-not-seen={hidden ? "hidden" : (row?.status ?? (out ? "aired" : "next"))} className="px-4 pt-8">
      <Icon className="size-8 text-muted-foreground" aria-hidden />
      <h2 className="type-section mt-3">{s.big}</h2>
      {s.small && <p className="type-row mt-1.5 text-muted-foreground">{s.small}</p>}
      {s.act && (
        <Btn wide tone={s.act.yellow ? "must" : "optional"} data-not-seen-act data-reveal-plate={hidden || undefined} className="mt-5" onClick={s.act.run}>
          {s.act.label}
        </Btn>
      )}
      {out && !ro && knownMark(show) != null && (
        <button type="button" data-where-door onClick={() => openWhere(show, openReveal)} className="nd-press type-row mt-3 flex min-h-11 items-center font-semibold text-muted-foreground underline decoration-border underline-offset-4">
          {mark ? `You’re on Episode ${mark}. Change it` : "You haven’t started. Change it"}
        </button>
      )}
      {paced.node}
      {asking && <WatchedSheet open onOpenChange={(o) => !o && setAsking(null)} show={show} seasonId={seasonId} n={asking.n} play={asking.play} onReveal={() => openReveal(asking.n)} />}
    </div>
  );
}

/** The page while its reads are out: its parts' places, with nothing in them that could turn out wrong. */
export function Held() {
  return (
    <div aria-busy data-record-held>
      <div className="h-[196px] bg-card" />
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
