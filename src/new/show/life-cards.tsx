"use client";

// The game page's lifecycle cards (lane 1 of the game-type plan, part 5: docs/design-round/l1-views-shape.md §7, settled in
// l1-lifecycle-shape.md). Each sits under the title, above the tabs, in the lead's place (the plan's precedence: the move, then the
// lifecycle card, then the lead), so the plate's line never says it twice:
//   BeforeLine  before the start (part 6 folded the card into the plate: type-intent.md): "Starts with Ep 6 · Wed 8:00 PM" with who's
//               in as one row of faces, a door to Who's in; how it plays in Start a game's three pictures went to Rules;
//   FinaleCard  the finale next: what it hangs on, your people still in, with their faces (no finale scenarios reach the page yet);
//   EndCard     won, ended or archived: a sideways track of three cards (who won and your finish over the podium; the season on the
//               line; the season's bests), the next one peeking, dots under;
//   WhoIsInTab  Standings before the start: the game's own part at zero, then everyone and whom they hold; no places, no zeros.
// Nothing here is a result past the reader's mark: every card reads the page's own copy of the game (wg, the person's).

import { SendGame } from "../couch/ready/send-it";
import { useRef, useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import type { GameView } from "@/lib/game/game-view";
import { playoffRun } from "@/lib/game/playoff-runs";
import { epName, epTitle, isOneNight } from "@/lib/game/show-words";
import { firstName, type GlanceM } from "@/lib/game/glance";
import { lockTime } from "../clock";
import { oneNightStarts } from "./say";
import { useGameQuestions } from "../data";
import type { ShowData } from "../screens/show-space";
import { Draw, type HowPeople } from "../couch/gallery-bold/how-it-plays";
import { championsOf, episodeTimes, SeasonBest, YourSeason } from "./league-moments";
import { Face } from "./parts";
import { PersonTile } from "./people-look";
import { EndPodium, podiumsOf } from "./reveal-slides";
import { OwnBefore, WhoHolds } from "./own-part";
import type { Door } from "./game-sheets";
import type { StageStep } from "@/lib/game/slide-rows";
import { pageNeed } from "@/lib/game/page-parts";
import { seasonTail } from "@/lib/game/season-name.js";

/** The panel every lifecycle card is (Night Panel, 4 px corners, a 1 px Control Edge ring, 16 px in). */
const PANEL = "rounded-[4px] bg-card p-4 shadow-[inset_0_0_0_1px_var(--edge)]";
const HEAD = "type-head";

/** The faces Start a game's pictures draw for a move (the cast still in, alphabetical: never beside a result). */
function castFaces(wg: GameView): HowPeople {
  return wg.cast
    .filter((c) => !c.left)
    .map((c) => ({ name: c.name, photo: c.photo }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** How it plays in three pictures: the read's beats (explain.js), the last three once the draft's done (how you got them is past). */
export function threeBeats(wg: GameView) {
  const all = wg.how ?? [];
  const b = all.length > 3 ? all.filter((x) => x.when !== "start") : all;
  return b.length > 3 ? [...b.slice(0, 2), b[b.length - 1]] : b;
}

// ---------- before the start ----------

/** Before the start, in the lead's place: when it starts and who's in, never a place (nothing counts yet). */
export function BeforeLine({ show, wg, onWho }: { show: ShowData; wg: GameView; /** Opens Who's in. */ onWho: () => void }) {
  const from = Math.max(1, wg.from ?? (show.upNext?.number ?? 1));
  const at = show.upNext?.number === from && show.upNext.airAt && !wg.ownPace ? lockTime(Date.parse(show.upNext.airAt)) : null;
  const you = wg.you?.playerId;
  const people = [...wg.table.filter((r) => !r.bot && r.playerId === you), ...wg.table.filter((r) => !r.bot && r.playerId !== you), ...wg.table.filter((r) => r.bot)];
  const shown = people.slice(0, 4);
  const starts = isOneNight(show.words) ? oneNightStarts(show) : `Starts with ${epName(show.words, from, "short")}`;
  return (
    // The plate a started game's place sits on (YourLine's): the white rule only on a seat's own (white is yours).
    <button
      type="button"
      data-life-card="before"
      onClick={onWho}
      aria-label={`${starts}${at ? `, ${at}` : ""}. ${people.length} in: see who's in`}
      className={`nd-press relative mx-4 mt-2 flex min-h-[52px] w-[calc(100%-2rem)] items-center gap-3 bg-card py-2.5 pl-3 pr-5 text-left ${you ? "shadow-[inset_0_3px_0_var(--foreground)]" : ""} [clip-path:polygon(0_0,100%_0,calc(100%-14px)_100%,0_100%)]`}
    >
      <span data-life-in className="flex flex-none items-center gap-1">
        {shown.map((r) => (
          <PersonTile key={r.playerId} id={r.userId ?? r.playerId} name={r.name} size={26} you={r.playerId === you} bot={r.bot} />
        ))}
        {people.length > shown.length && <span className="type-num pl-0.5 text-num-row text-muted-foreground">+{people.length - shown.length}</span>}
      </span>
      <span className="min-w-0 flex-1 leading-[1.3]">
        <b className="block text-row">{starts}</b>
        {at && <span className="block text-detail text-muted-foreground">{at}</span>}
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** How it plays in Start a game's three pictures, a line under each (the Rules sheet's first section since part 6). */
export function HowItPlaysPictures({ wg }: { wg: GameView }) {
  const beats = threeBeats(wg);
  if (!beats.length) return null;
  const faces = castFaces(wg);
  return (
    <div data-life-how className="mt-3 grid gap-x-1" style={{ gridTemplateColumns: `repeat(${beats.length}, minmax(0, 1fr))` }}>
      {beats.map((b, i) => (
        <span key={i} className="flex min-w-0 flex-col items-center text-center">
          <span aria-hidden className="flex h-[52px] items-center justify-center gap-[3px] text-foreground">
            <Draw b={b} faces={faces} />
          </span>
          <span className="mt-1 text-detail font-semibold leading-tight [text-wrap:balance]">{b.words}</span>
        </span>
      ))}
    </div>
  );
}

/** Standings before the start: the game set out at zero (own-part.tsx), then who's in and whom they hold, no places; the couch's others not in
 *  yet under them (l8-p4-page-shape.md A2). */
export function WhoIsInTab({ show, wg, gl, stages, lines, drill }: { show: ShowData; wg: GameView; gl: GlanceM; /** A game in stages' track, and what each part is. */ stages: StageStep[]; lines: { key: string; name: string; line: string }[]; drill: { open: (d: Door) => void } }) {
  const inIds = new Set(wg.table.map((r) => r.userId).filter(Boolean) as string[]);
  const notIn = show.solo ? [] : (show.people ?? []).filter((p) => !inIds.has(p.userId));
  return (
    <div data-who-is-in-tab>
      <div className="grid gap-3">
        <OwnBefore show={show} wg={wg} gl={gl} stages={stages} lines={lines} drill={drill} />
        <WhoHolds wg={wg} gl={gl} drill={drill} />
      </div>
      {show.couch && (
        <div className="mt-4">
          <SendGame couchId={show.couch.id} leagueId={wg.leagueId} show={`${(show.header?.show.name ?? "").replace(/\s*\([^)]*\)\s*$/, "").replace(/^The /, "")}${seasonTail(show.header)}`} tone="optional" door />
        </div>
      )}
      {notIn.length > 0 && (
        <>
          <p className="mb-2 mt-5 type-label text-muted-foreground">Not in yet</p>
          <ul className="overflow-hidden rounded-[4px] bg-card">
            {notIn.map((p, i) => (
              <li key={p.userId} className={`flex min-h-[48px] items-center gap-3 px-3.5 text-muted-foreground ${i ? "border-t border-border" : ""}`}>
                <span className="opacity-60">
                  <PersonTile id={p.userId} name={p.name} size={28} />
                </span>
                <span className="truncate text-body">{p.name}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

// ---------- the finale ----------

/** A castaway inline in a sentence: the face at 28 px (its tribe's edge at the foot) and the first name. */
function Inline({ c }: { c: { name: string; photo: string | null; tribe?: { colour: string } | null } }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap align-middle font-semibold">
      <span className="relative inline-block size-7 flex-none overflow-hidden rounded-[3px] bg-secondary" style={c.tribe ? { boxShadow: `inset 0 -3px 0 ${c.tribe.colour}` } : undefined}>
        <Face src={c.photo} name={c.name} className="size-full object-cover object-[50%_18%]" />
      </span>
      {firstName(c.name)}
    </span>
  );
}

/** The seats that can still win a game you're out of, best first: a head to head's still in the bracket, else whoever isn't cut or out
 *  of lives. A team two people share is one seat already (the table's). */
export function stillPlaying(wg: Pick<GameView, "table" | "matchups">): GameView["table"] {
  const po = wg.matchups?.playoffs ?? null;
  return wg.table.filter((r) => !r.you && (po?.seeds ? playoffRun(po, r.side?.id ?? r.playerId)?.how === "in" : r.outAt == null && r.lives !== 0));
}

/** What the finale hangs on: your people still in (a team, a lineup's roster), a pool's finale pick; a watcher, the cast still in (the
 *  plate already says who leads). No finale scenarios reach the page yet (BACKLOG 576 (i)): never a guess at who wins. */
export function FinaleCard({ show, wg, gl }: { show: ShowData; wg: GameView; gl: GlanceM }) {
  const last = wg.lineup?.episode ?? wg.pick?.episode ?? wg.through + 1;
  const times = episodeTimes(show, wg);
  const castOf = (id: string) => wg.cast.find((c) => c.id === id) ?? null;
  let label: string;
  let faces: GameView["cast"] = [];
  // Someone who can't score any more (lane 7 part 12): who's still playing for it, never "Still in for you" over people whose points
  // can't move them. A head to head's final names its two.
  const rivals = wg.done ? stillPlaying(wg) : [];
  // A watcher, or a game that holds nobody (questions, calls, bets: lane 5's end, "None of yours are still in" on Long Game and Bank
  // Night): who's still in.
  if (!gl.you || (wg.page.get === "none" && !wg.lineup && !wg.pick)) {
    label = "Still in";
    faces = wg.cast.filter((c) => !c.left);
  } else if (wg.page.main === "ladder" && wg.pick) {
    // A pool's finale (A17): the move and its stake, "Pick who wins · your 12 in a row rides on it", or the lives you take in.
    const pick = wg.pick.pick ? castOf(wg.pick.pick) : null;
    const run = wg.pick.streak ?? 0;
    const lives = gl.you.lives;
    label = pick ? "Your pick" : lives != null ? `Pick who wins · ${lives} ${lives === 1 ? "life" : "lives"} left` : run > 1 ? `Pick who wins · your ${run} in a row rides on it` : "Pick who wins";
    faces = pick ? [pick] : [];
  } else {
    const ids = wg.lineup ? [...wg.lineup.starters, ...wg.lineup.roster.filter((id) => !wg.lineup!.starters.includes(id))] : (wg.table.find((r) => r.playerId === gl.you!.playerId)?.team ?? []);
    faces = ids.map(castOf).filter((c): c is NonNullable<typeof c> => !!c && !c.left);
    label = faces.length ? "Still in for you" : "None of yours are still in";
    // Nobody held (a ranking, a sheet: Sure Thing said "None of yours are still in"): who's still in.
    if (!ids.length) {
      label = "Still in";
      faces = wg.cast.filter((c) => !c.left);
    }
  }
  // (Five are five: "and 1 more" took a line to hide one name.)
  const shown = faces.length <= 5 ? faces : faces.slice(0, 4);
  const need = rivals.length ? null : pageNeed(wg, gl).line;
  // Your season call once it's made (lane 3 part 2, season-calls C): "Your pick to win: Linnea · still in". A call not made yet is the
  // move (Tonight, the strip, the Games row, the page's panel), never said twice here.
  const q = useGameQuestions(show.header?.seasonId ?? null, wg.leagueId, null, !!gl.you);
  const call = rivals.length ? undefined : (q.data?.questions ?? []).find((x) => x.asked === "once" && (x.settle as { take?: string } | undefined)?.take === "winner" && (x.pick ?? 1) === 1 && x.verdict?.state !== "known");
  const called = call ? castOf(([] as unknown[]).concat(call.mine).find((a): a is string => typeof a === "string") ?? "") : null;
  return (
    <section data-life-card="finale" className={PANEL}>
      <h2 className={HEAD}>
        Finale · {epTitle(show.words, last, "long")}
        {times > 1 && <span className="text-muted-foreground"> · counts {times === 2 ? "double" : `×${times}`}</span>}
        {/* When it airs, for someone with no lock left to say it (lane 7 part 12). */}
        {rivals.length > 0 && show.upNext?.number === last && show.upNext.airAt && <span className="text-muted-foreground"> · {lockTime(Date.parse(show.upNext.airAt))}</span>}
      </h2>
      {/* What makes you win comes first (l8-p4-page-shape.md A15), where it's sure. */}
      {need && (
        <p data-life-need className="type-body mt-2 font-semibold leading-snug [text-wrap:balance]">
          {need}
        </p>
      )}
      <div data-life-finale className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2 text-body">
        {rivals.length > 0 ? (
          <>
            <span>{wg.done === "playoffs" ? "Playing for it:" : "Still in:"}</span>
            {rivals.slice(0, 4).map((r) => (
              <span key={r.playerId} data-life-rival={r.playerId} className="inline-flex items-center gap-1.5 whitespace-nowrap align-middle font-semibold">
                <PersonTile id={r.userId ?? r.playerId} name={r.name} size={28} />
                {firstName(r.name)}
              </span>
            ))}
            {rivals.length > 4 && <span className="text-row text-muted-foreground">and {rivals.length - 4} more</span>}
          </>
        ) : (
          <>
            <span className="basis-full text-detail text-muted-foreground">{label}</span>
            {shown.map((c) => (
              <Inline key={c.id} c={c} />
            ))}
          </>
        )}
        {!rivals.length && faces.length > shown.length && <span className="text-row text-muted-foreground">and {faces.length - shown.length} more</span>}
      </div>
      {called && (
        <div data-life-call className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-2.5 text-body">
          <span>Your pick to win:</span>
          <Inline c={called} />
          <span className="text-row text-muted-foreground">{called.left ? `out ${epName(show.words, called.out ?? 0, "short")}` : "still in"}</span>
        </div>
      )}
    </section>
  );
}

// ---------- won, ended or archived ----------

/** Who won and your finish over the podium, your season on the line, the season's bests: a card each in a sideways track, the next
 *  one peeking, dots under. The first card always names the winner and your finish, so the dots hide nothing. */
export function EndCard({ show, wg, gl, archived }: { show: ShowData; wg: GameView; gl: GlanceM; archived: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const p = podiumsOf([wg], wg.through, {}, true)[0] ?? null;
  if (!p) return null;
  const champ = championsOf(wg, gl).list[0] ?? null;
  const season = gl.you ?? champ;
  // The season's best night, read the way SeasonBest reads it: a card of bests only where there's one to say.
  const bests = gl.field.some((x) => (x.row.weeks ?? []).some((w) => w.total > 0));
  const ended = wg.to ?? wg.last ?? wg.through;
  const cards: { key: string; label: string; node: ReactNode }[] = [
    // A stage of a game in stages says it's the stage that's over, not the game ("Stage over after Ep 4 · you were 4th").
    { key: "podium", label: "Who won", node: <EndPodium p={p} before={wg.stageOf ? `Stage over after ${epName(show.words, ended, "short")}` : archived ? `Ended ${epName(show.words, ended, "long")}` : null} /> },
    ...(season && !wg.coop ? [{ key: "line", label: "The season", node: <YourSeason show={show} wg={wg} gl={gl} who={season} inCard /> }] : []),
    ...(bests ? [{ key: "bests", label: "The season's bests", node: <SeasonBest show={show} wg={wg} gl={gl} champ={champ} inCard /> }] : []),
  ];
  return (
    <section data-life-card={archived ? "archived" : "end"} aria-label="How it ended" aria-roledescription="carousel">
      <div
        ref={track}
        data-end-track
        onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / ((e.currentTarget.firstElementChild as HTMLElement).offsetWidth + 8)))}
        className="flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain scroll-px-4 px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {cards.map((c, i) => (
          <div key={c.key} data-end-card={c.key} role="group" aria-roledescription="slide" aria-label={`${c.label}, ${i + 1} of ${cards.length}`} className={`${cards.length > 1 ? "w-[calc(100%-28px)]" : "w-full"} flex-none snap-start ${PANEL}`}>
            {c.node}
          </div>
        ))}
        {/* The last card's rest, so it can snap to the gutter. */}
        <span aria-hidden className="w-2 flex-none" />
      </div>
      {cards.length > 1 && (
        <div aria-hidden className="mt-2.5 flex justify-center gap-2" data-end-dots>
          {cards.map((c, i) => (
            <i key={c.key} className={`size-2 rounded-full ${i === at ? "bg-foreground" : "bg-edge"}`} />
          ))}
        </div>
      )}
    </section>
  );
}
