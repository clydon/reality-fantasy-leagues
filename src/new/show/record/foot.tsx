"use client";

// Under an episode's page: what else today's episode page held, a row each (docs/PLAN-episodes-tab.md, part 0). What happened in words, your
// games that night, the couch's GIFs and talk, the waiver week it opened, its corrections, and the reveal again. A row with nothing in it
// isn't there.
import { useEffect, useRef, useState, type ComponentProps, type ReactNode, type Ref } from "react";
import { ChevronRight, FileText, Gamepad2, History, MessageCircle, Play, RotateCcw, Smile } from "lucide-react";
import type { EpisodeRow } from "@/lib/server/season-episodes";
import { useCouchMoments, useEpisodeResults, useSeasonWaivers, useShowChange } from "../../data";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { useShown } from "../../ui/loaded";
import { Sheet } from "../../ui/sheet";
import { useOnScreen } from "../../ui/swipe-pages";
import { BingoResults } from "../bingo";
import { CallResults } from "../calls";
import { CouchMomentsCard } from "../couch-moments";
import { openEpisodeAsk } from "../episode-ask";
import { GameLine, NoRecap } from "../episodes";
import { SheetResultRow } from "../questions";
import { writeUpOf } from "../tonight/words";
import { GifStack, openGif, showLabel, type GifTarget } from "../react";
import { useOpenReveal } from "../reveal";
import { ShowChangeCard } from "../show-change";
import { CallsOn, useCallsBefore } from "../show-calls";
import { CorrectionPlate, CorrectionsPlate } from "../something-wrong";
import { Neighbours } from "./beside";
import { fixedBy } from "./fixes";
import { Stands } from "./moment-sheet";
import type { Ctx } from "./pieces";
import { movesIn, playsWaivers, WaiverEpisodeRow } from "../waivers";
import { seasonTail } from "@/lib/game/season-name.js";

const ROW = "nd-press flex min-h-[52px] w-full items-center gap-3 border-b border-border text-left last:border-b-0";
function FootRow({ icon: Icon, small, end, children, ...rest }: { icon: typeof Play; small?: string | null; end?: ReactNode; children: ReactNode } & ComponentProps<"button">) {
  return (
    <button type="button" {...rest} className={ROW}>
      <RowInside icon={Icon} small={small} end={end}>{children}</RowInside>
    </button>
  );
}
function RowInside({ icon: Icon, small, end, children }: { icon: typeof Play; small?: string | null; end?: ReactNode; children: ReactNode }) {
  return (
    <>
      <Icon className="size-5 flex-none text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1 py-1.5">
        <span className="type-row block">{children}</span>
        {small && <small className="type-small line-clamp-2 text-muted-foreground">{small}</small>}
      </span>
      {end}
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </>
  );
}

type FootProps = { ctx: Ctx; e: EpisodeRow; /** Its changes are open. */ changes: boolean; setChanges: (open: boolean) => void; /** The last episode with a page. */ last: number; /** Its page was drawn beside another (page.tsx). */ beside: boolean };
/** Under the episode, and read after it: its place is held until all of it is in, so a row never moves under a thumb. */
export function Foot(props: FootProps) {
  const { place, reached } = useReached(props.beside, props.changes);
  return useShown() && reached ? <FootRows {...props} /> : <FootHeld ref={place} />;
}
/** A page swiped to asks for what's under it once you're on your way down there, or have stayed a moment: it's four reads, and one you only pass
 *  on the way to another asks for none of them. `now`: something of it has been opened from above. */
function useReached(beside: boolean, now: boolean) {
  const here = useOnScreen();
  const place = useRef<HTMLDivElement>(null);
  const [reached, setReached] = useState(!beside);
  if (now && !reached) setReached(true);
  useEffect(() => {
    if (reached || !here) return;
    const yes = () => setReached(true);
    const near = new IntersectionObserver((seen) => seen.some((x) => x.isIntersecting) && yes(), { rootMargin: "0px 0px 500px 0px" });
    const look = setTimeout(() => place.current && near.observe(place.current), 500);
    const stayed = setTimeout(yes, 2500);
    return () => {
      clearTimeout(look);
      clearTimeout(stayed);
      near.disconnect();
    };
  }, [reached, here]);
  return { place, reached };
}
function FootHeld({ ref }: { ref?: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} data-foot-held aria-hidden className="mx-4 mt-3 rounded-[4px] bg-card px-3.5">
      {[84, 52, 52, 52, 52].map((h, i) => (
        <div key={i} className="flex items-center gap-3 border-b border-border last:border-b-0" style={{ height: h }}>
          <span className="size-5 flex-none rounded-[2px] bg-secondary" />
          <span className="h-3 w-36 rounded-[2px] bg-secondary" />
        </div>
      ))}
    </div>
  );
}
function FootRows({ ctx, e, changes, setChanges, last }: FootProps) {
  const show = ctx.show;
  const seasonId = show.header!.seasonId;
  const couchId = show.couch?.id ?? null;
  const n = e.number;
  const openReveal = useOpenReveal();
  const [open, setOpen] = useState<"story" | "games" | null>(null);
  const ro = !!show.readOnly;
  // One you've swiped on from stays drawn beside the next, and asks for nothing more.
  const here = useOnScreen();
  const results = useEpisodeResults(seasonId, couchId, n, here);
  const calls = useCallsBefore(seasonId, couchId, n);
  const moves = useSeasonWaivers(seasonId, couchId, playsWaivers(show) && !ro);
  const waivers = moves.data?.games ?? [];
  const target: GifTarget = { seasonId, couchId, episode: n, label: showLabel(show), solo: show.solo };
  const sheets = show.games.filter((g) => g.yourRole && g.gameType === "questions" && !g.archived);
  const lines = e.lines ?? [];
  const weeks = waivers.flatMap((w) => [
    ...w.runs.filter((r) => r.episode === n && movesIn(r) > 0).map((r) => ({ w, r })),
    ...(w.stage === "open" && w.period?.episode === n && (w.replace.length || w.swapsAllowed) ? [{ w, r: null }] : []),
  ]);
  const plays = !ro && show.games.some((g) => g.yourRole);
  const added = useCouchMoments(seasonId, couchId, n, plays && here);
  const change = useShowChange(seasonId, couchId, n, plays && here);
  const waiting = results.isLoading || added.isLoading || change.isLoading;
  // Here already (come back to, or kept on this phone), it's drawn at once and the calls join it: they're asked for each time.
  const [had] = useState(!waiting);
  const talk = !show.solo && !!couchId && !ro;
  // What's been changed here: the fixes, newest first, then what else the shared results changed, and any house ruling.
  const fixes = ctx.fixes.filter((f) => f.ep === n && f.state !== "back").reverse();
  const corrections = (results.data?.corrections ?? []).filter((c) => c.ruling || !fixedBy(ctx.fixes, c, ctx.sc));
  const going = fixes.filter((f) => f.state === "checking").length;
  const made = fixes.filter((f) => f.state === "fixed").length + corrections.length;
  const rulings = corrections.filter((c) => c.ruling).length;
  // What one save changed is said once.
  const saves = new Map<string, typeof corrections>();
  for (const c of corrections) {
    const k = c.ruling || c.hereOnly || !c.batch ? c.decisionId : c.batch;
    saves.set(k, [...(saves.get(k) ?? []), c]);
  }
  if (waiting || (!had && !calls.asked)) return <FootHeld />;
  const story = e.summary ? writeUpOf(e, (e.out ?? []).map((c) => c.name), "").sentence ?? e.summary : ro ? "No recap yet" : "No recap yet. Anyone here can get one";
  return (
    <>
      {/* The couch's own, only when there's something in them. */}
      <CallsOn seasonId={seasonId} couchId={couchId} n={n} title={`Ep ${n}`} calls={calls} />
      {plays && (
        <div className="px-4">
          <CouchMomentsCard seasonId={seasonId} couchId={couchId} episode={n} />
          <ShowChangeCard seasonId={seasonId} couchId={couchId} episode={n} seasonName={`${show.header!.show.name}${seasonTail(show.header)}`} />
        </div>
      )}
      <section data-foot className="mx-4 mt-3 rounded-[4px] bg-card px-3.5">
        <FootRow icon={FileText} data-foot-story small={story} onClick={() => (e.summary || ro ? setOpen("story") : openEpisodeAsk(n))}>
          What happened
        </FootRow>
        {plays && (
          <FootRow icon={Gamepad2} data-foot-games onClick={() => setOpen("games")}>
            Your games that night
          </FootRow>
        )}
        {!ro && (
          <FootRow icon={Smile} data-gif-row={n} end={<GifStack line={e.gifs} />} onClick={() => openGif(target)}>
            {e.gifs?.n ? (show.solo ? "Your GIF" : "The couch’s GIFs") : "How was it? Add a GIF"}
          </FootRow>
        )}
        {talk && (
          <NavLink href={paths.show(seasonId, "chat")} data-ep-discuss className={ROW}>
            <RowInside icon={MessageCircle}>Talk about Episode {n}</RowInside>
          </NavLink>
        )}
        {fixes.length + corrections.length > 0 && (
          <FootRow icon={History} data-foot-changes={fixes.length + corrections.length} small={[going && `${going} being checked`, made && `${made} ${made === 1 ? "change" : "changes"}`, rulings && `${rulings} ${rulings === 1 ? "house ruling" : "house rulings"}`].filter(Boolean).join(" · ") || "Nothing changed"} onClick={() => setChanges(true)}>
            Changes to this episode
          </FootRow>
        )}
        <FootRow icon={Play} data-replay-reveal onClick={() => openReveal(n, { replay: true })}>
          Replay the reveal
        </FootRow>
        {/* Over results already in: whoever runs a game here, for now (episode-ask.ts). */}
        {!ro && show.runs.length > 0 && (
          <FootRow icon={RotateCcw} data-ep-again onClick={() => openEpisodeAsk(n, { again: true })}>
            Check the whole episode again
          </FootRow>
        )}
      </section>
      {weeks.length > 0 && (
        <section data-foot-waivers className="mx-4 mt-3 rounded-[4px] bg-card px-3.5 [&>*:first-child]:border-t-0">
          {weeks.map(({ w, r }) => (
            <WaiverEpisodeRow key={`${w.leagueId}-${r?.periodId ?? "open"}`} seasonId={seasonId} week={w} run={r} many={waivers.length > 1} plain />
          ))}
        </section>
      )}
      {/* Once all that's over it is in, so it never moves under a thumb either. */}
      {!moves.isLoading && <Neighbours n={n} last={last} />}
      {changes && (
        <Sheet open onOpenChange={(o) => !o && setChanges(false)} title="Changes" subtitle={`Episode ${n}`}>
          <div data-changes className="flex flex-col gap-2.5 pb-2">
            {fixes.map((f) => (
              <Stands key={f.id} ctx={ctx} f={f} onDone={() => setChanges(false)} />
            ))}
            {[...saves].map(([k, list]) => (list[0].ruling || list[0].hereOnly ? <CorrectionPlate key={k} c={list[0]} /> : <CorrectionsPlate key={k} list={list} />))}
          </div>
        </Sheet>
      )}
      {open === "story" && (
        <Sheet open onOpenChange={(o) => !o && setOpen(null)} title="What happened" subtitle={`Episode ${n}`}>
          <div data-episode-story className="pb-2">
            {e.summary ? (
              <>
                {e.headline && <b className="type-head block leading-snug">{e.headline}</b>}
                <p className="type-body mt-2 leading-[1.5] text-foreground/90">{e.summary}</p>
              </>
            ) : ro ? (
              <p className="type-row text-muted-foreground">No recap yet</p>
            ) : (
              <NoRecap n={n} inCard />
            )}
          </div>
        </Sheet>
      )}
      {open === "games" && (
        <Sheet open onOpenChange={(o) => !o && setOpen(null)} title="Your games" subtitle={`Episode ${n}`}>
          <div data-episode-games className="pb-2 [&>a:first-child]:border-t-0">
            {lines.map((l) => (
              <GameLine key={`${l.leagueId}-${l.gameType}`} l={l} href={paths.game(seasonId, l.leagueId, n)} />
            ))}
            {!lines.length && <p className="type-row py-2 text-muted-foreground">None of your games played this one</p>}
            <CallResults target={target} />
            {sheets.map((g) => (
              <SheetResultRow key={g.leagueId} heading target={{ seasonId, leagueId: g.leagueId, episode: n, game: g.name }} />
            ))}
            <BingoResults target={target} />
          </div>
        </Sheet>
      )}
    </>
  );
}
