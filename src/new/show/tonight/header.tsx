"use client";

// Tonight A 2.0's header (docs/PLAN-tonight-a2.md part 1; the design: docs/design-round/tonight-a2/, the homes: frame-shape.md): over
// the show's art, the glass bar (Back, the show's name, the ⋯), the answer (what's next for you at the title's size,
// then your mark as the door to Where you are), the season strip at the art's foot, and the couch in words under it. It takes the tall
// show bar's and the progress control's place on a show's Tonight (a sport's keeps them). Its frame paints from the first frame on
// the cached show; the answer and the strip hold their places until the page is known, never a guess.
import { useMemo, type ReactNode } from "react";
import { couchPeople, type ShowData } from "../use-show";
import { latestSeen } from "../night";
import { useSeasonWins } from "../../won/door";
import { useSeasonStats } from "../../data";
import { useMe } from "../../session";
import { Avatar, useNow } from "../../ui/bars";
import { openCouchSheet } from "../../couch/couch-sheets";
import { knownMark, marksOf } from "../../couch/where";
import { labOf, stageOf, type Lab } from "./data";
import { ArtField, GlassBar, MarkDoor, RollWords } from "./parts";
import { useOpenReveal } from "../reveal";
import { WaitBar } from "../wait-bar";
import { SeasonStrip, useWatchingNow } from "./strip";
import { Enter, Rise, useLook } from "./motion";
import { answerOf, couchWords } from "./words";
import { facesShown } from "@/lib/game/people-named";
import { seasonTail } from "@/lib/game/season-name.js";

const NO_TITLES: Record<number, string> = {};

/** Tonight's one read of the show (data.ts labOf), once your games and the episodes are in; a watcher's cast and every episode's
 *  moments come from the season's stats (read only while `on`: a show's Tonight; asked for beside the games, not after them). Null until
 *  then; a stats read that failed costs its own sections, never the page. */
export function useTonightLab(show: ShowData, on = true, titles: Record<number, string> = NO_TITLES): Lab | null {
  const now = useNow(false);
  const watching = show.known && !(show.play ?? []).some((g) => g.cast?.length);
  const stats = useSeasonStats(show.header?.seasonId ?? "", show.couch?.id ?? null, null, on && !!show.header);
  // (`isFetched`, not `isError`: asking again clears the error, and the page would go back to loading.)
  const asked = !!stats.data || stats.isFetched;
  // The season over: how many of your games here you've won, as Who's won counts them.
  const wins = useSeasonWins(show.header?.seasonId ?? "", show.couch?.id ?? null, latestSeen(show) ?? 0, on && !!show.header && show.known && stageOf(show, now) === "complete");
  const [won, of] = [wins?.won ?? 0, wins?.of ?? 0];
  return useMemo(
    () => (on && show.header && show.known && (!watching || asked) ? labOf(show, now, null, { stats: watching ? (stats.data?.cast ?? null) : null, book: stats.data ?? null, titles, wins: of ? { won, of } : null }) : null),
    // `now` moves once a minute at most (useNow(false)); the lab is the show's, read again as its reads land.
    [on, show, now, watching, stats.data, asked, titles, won, of]
  );
}

/** The answer's inputs from the lab and the show: a streaming drop still to come, a season at your own pace with nothing to air, and when
 *  the first one you haven't seen aired (the episodes read has every one that's out, with its day). */
export function answerFor(show: ShowData, lab: Lab, now: number) {
  const outAt = show.episodes?.episodes.find((e) => e.number === lab.mark + 1)?.airAt;
  return answerOf({ mark: lab.mark, total: lab.show.total, complete: lab.stage === "complete", next: lab.next, dropAt: show.dropAt, aired: show.latestAired, allOut: show.ownPace && !show.upNext, outAt: outAt ? Date.parse(outAt) : null, word: show.words.episode, night: show.header?.show.kind === "awards" && lab.show.total <= 1 }, now);
}

export function TonightHeader({
  show,
  lab,
  back,
  menu,
  chip,
  line,
}: {
  show: ShowData;
  lab: Lab | null;
  back: { label: string; onClick: () => void };
  menu?: ReactNode;
  /** Getting it ready (getting-ready.tsx ReadyChip): in the bar in the title's place, and its line (ReadyLine) under the bar. */
  chip?: ReactNode;
  line?: ReactNode;
}) {
  const now = useNow(true);
  const { play } = useLook();
  const h = show.header!;
  const a = lab ? answerFor(show, lab, now) : null;
  const title = `${h.show.name.replace(/^ZT\s+/, "")}${seasonTail(h)}`;
  return (
    // The art's room: at least the phone's height less Due, the one action and the tab bar (so on a tall phone the first view ends at
    // the one action, the art filling the rest), never less than its content (fix 1: on a short phone the art band is its content,
    // and the strip's boxes shorten, so the strip, Due and the one action stay in the first view).
    // `nd-showbar`: the show's header on every tab, which the Tune in bumper folds into (and lifts off, going back) and a tab move morphs.
    <ArtField show={show} wash="side" className="nd-showbar flex min-h-[min(calc(100svh-300px),560px)] flex-col pb-3">
      <GlassBar title={title} back={back} under={chip} menu={menu} />
      {line && <div className="px-4 pt-2">{line}</div>}
      <div key={`answer${play}`} className="px-4 pt-4" data-a2-answer>
        {a ? (
          <>
            {/* The answer first, at the title's size (PFD R1): the next episode and when, or how many wait for you. */}
            <h1 className="type-title [text-shadow:0_2px_20px_rgba(0,0,0,.45)]">
              <Rise delay={0.05}>{a.big}</Rise>
            </h1>
            <Enter delay={0.16} y={6} className="mt-1 flex flex-wrap items-center gap-x-2">
              {a.after && <span className="type-row text-white/85">{a.after.replace(/^./, (c) => c.toUpperCase())} ·</span>}
              <MarkDoor show={show} className="text-white">
                <RollWords text={a.door} delay={0.3} />
              </MarkDoor>
            </Enter>
          </>
        ) : (
          // Held until the page is known (the user, 2026-12-18: never a guessed answer that changes): the answer's line as a quiet shape,
          // and the old control's wait under it (wait-bar.tsx: a light sweeping it, "Loading what's next…" after 5 s, Try again after 20
          // or once a read has failed), at the answer's height, so nothing moves as it lands.
          <div aria-busy={!show.stuck} className="flex min-h-[105px] flex-col justify-end" data-tonight-held={!show.stuck || undefined} data-tonight-stuck={show.stuck || undefined}>
            {!show.stuck && <span aria-hidden className="block h-[42px] w-[78%] rounded-[3px] bg-white/10" />}
            <WaitBar stuck={show.stuck} onRetry={show.retry} />
          </div>
        )}
      </div>
      <div key={`strip${play}`} className="mt-auto">
        {lab ? (
          <>
            {/* One night has no season to walk along: its box would only say Ep 1. */}
            {!(show.header?.show.kind === "awards" && lab.show.total <= 1) && <SeasonStrip show={show} lab={lab} now={now} />}
            <CouchWords show={show} lab={lab} />
          </>
        ) : (
          <HeldStrip />
        )}
      </div>
    </ArtField>
  );
}

/** The strip's place while the page comes: its boxes as faint outlines, at their size, so nothing moves when it lands. */
function HeldStrip() {
  return (
    // (With room under it for each box's number and date, and the couch in words: what stands above them never drops as they land.)
    <div aria-hidden className="mt-5 flex gap-2 overflow-hidden px-4 pb-[98px] pt-7">
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="h-[120px] w-[96px] flex-none rounded-[2px] bg-white/[.04] outline-1 -outline-offset-1 outline-white/15 [@media(max-height:700px)]:h-[96px]" />
      ))}
    </div>
  );
}

/**
 * The couch in words under the strip (PFD R4: once as a picture, once in words): who's with you in one sentence, a line for each person
 * elsewhere ("Sam · Ep 6 · 2 behind"), and how many play here without sharing; the whole is the door to who's seen what (the old
 * ruler's). Solo: "Watching solo". Read-only (the desk): the couch and the game, as the old frame's line said.
 */
function CouchWords({ show, lab }: { show: ShowData; lab: Lab }) {
  const me = useMe();
  const watching = useWatchingNow(show);
  const openReveal = useOpenReveal();
  if (show.readOnly)
    return (
      <p className="mt-2.5 px-4 type-small text-white/85" data-a2-couch>
        {show.readOnly.couch} · {show.readOnly.name}
      </p>
    );
  const tags = show.streaming || !show.ready ? <Tags show={show} /> : null;
  if (show.solo)
    return (
      <p className="mt-2.5 flex flex-wrap items-center gap-2 px-4 type-small text-white/85" data-a2-couch>
        Watching solo{tags}
      </p>
    );
  const { known, quiet } = marksOf(couchPeople(show, me.id), { id: me.id, name: me.name, seen: knownMark(show) });
  const others = known.filter((w) => !w.you && w.seen != null).map((w) => ({ id: w.userId, name: w.name, seen: w.seen ?? 0, now: watching.get(w.userId) === (w.seen ?? 0) + 1 ? (w.seen ?? 0) + 1 : null }));
  const w = couchWords(others, lab.mark, { complete: lab.stage === "complete", quiet: quiet.length, night: show.header?.show.kind === "awards", aired: show.latestAired > 0, name: (n) => n.split(" ")[0] });
  if (!w.together && !w.elsewhere.length && !w.quiet) return tags ? <p className="mt-2.5 flex gap-2 px-4">{tags}</p> : null;
  const seasonId = show.header!.seasonId;
  const couchId = show.couch?.id ?? null;
  const body = (
    <>
      {w.together && <span className="block type-small text-white/85">{w.together}</span>}
      {w.elsewhere.length > 0 && (
        <span className="mt-1 flex flex-col gap-1">
          {w.elsewhere.map((p) => (
            <span key={p.ids.join()} className="flex items-center gap-2 type-small text-white/85">
              <span className="flex flex-none">
                {facesShown(p.ids).faces.map((id, i) => (
                  <span key={id} className={`rounded-[3px] ${p.live ? "shadow-[0_0_0_1.5px_var(--live)]" : "shadow-[0_0_0_2px_rgba(11,14,21,.9)]"} ${i ? "-ml-1.5" : ""}`} style={{ zIndex: 10 - i }}>
                    <Avatar id={id} name={p.name} size={20} />
                  </span>
                ))}
              </span>
              <span>
                <b className="font-semibold text-white">{p.name}</b> · {p.line}
              </span>
            </span>
          ))}
        </span>
      )}
      {(w.quiet || tags) && (
        <span className="mt-1 flex flex-wrap items-center gap-2 type-small text-white/70">
          {w.quiet}
          {tags}
        </span>
      )}
    </>
  );
  return (
    <Enter delay={0.7} y={4} className="mt-1.5 px-2">
      {couchId ? (
        <button type="button" data-a2-couch onClick={() => openCouchSheet({ kind: "where", couchId, seasonId, openReveal })} className="nd-press flex min-h-11 w-full flex-col justify-center rounded-[3px] px-2 py-1 text-left">
          {body}
          <span className="sr-only">: where everyone is</span>
        </button>
      ) : (
        <div data-a2-couch className="px-2 py-1">{body}</div>
      )}
    </Enter>
  );
}

/** Streaming (the old couch line's tag). That a show isn't a game is said where games are, never on the night you watch it. */
function Tags({ show }: { show: ShowData }) {
  if (!show.streaming) return null;
  return <span data-streaming className="type-kicker rounded-[2px] px-[7px] py-[2px] outline-1 -outline-offset-1 outline-white/60">Streaming</span>;
}
