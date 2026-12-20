"use client";

// The game page's lifecycle cards (lane 1 of the game-type plan, part 5: docs/design-round/l1-views-shape.md §7, settled in
// l1-lifecycle-shape.md). Each sits under the title, above the tabs, in the lead's place (the plan's precedence: the move, then the
// lifecycle card, then the lead), so the plate's line never says it twice:
//   BeforeCard  before the start: "Starts Episode 6", who's in as faces, how it plays in Start a game's three pictures;
//   FinaleCard  the finale next: what it hangs on, your people still in, with their faces (no finale scenarios reach the page yet);
//   EndCard     won, ended or archived: a sideways track of three cards (who won and your finish over the podium; the season on the
//               line; the season's bests), the next one peeking, dots under;
//   WhoIsInTab  Standings before the start, for every kind: faces and names, no places, no zeros.
// Nothing here is a result past the reader's mark: every card reads the page's own copy of the game (wg, the person's).

import { useRef, useState, type ReactNode } from "react";
import { Bot, ChevronRight } from "lucide-react";
import type { GameView } from "@/lib/game/game-view";
import { epName } from "@/lib/game/show-words";
import { firstName, type GlanceM } from "@/lib/game/glance";
import { lockTime } from "../clock";
import type { ShowData } from "../screens/show-space";
import { Draw, type HowPeople } from "../couch/gallery-bold/how-it-plays";
import { championsOf, episodeTimes, SeasonBest, YourSeason } from "./league-moments";
import { Face } from "./parts";
import { PersonTile } from "./people-look";
import { podiumsOf, WinnerSlide } from "./reveal-slides";

/** The panel every lifecycle card is (Night Panel, 4 px corners, a 1 px Control Edge ring, 16 px in). */
const PANEL = "rounded-[4px] bg-card p-4 shadow-[inset_0_0_0_1px_var(--edge)]";
const HEAD = "type-caption text-[19px] font-black italic uppercase leading-none tracking-[0.01em]";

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

export function BeforeCard({ show, wg, onRules, move = null }: { show: ShowData; wg: GameView; onRules: () => void; /** A move the first tab doesn't draw in place: the card's one yellow. */ move?: { label: string; go: () => void } | null }) {
  const from = Math.max(1, wg.from ?? (show.upNext?.number ?? 1));
  const at = show.upNext?.number === from && show.upNext.airAt && !wg.ownPace ? lockTime(Date.parse(show.upNext.airAt)) : null;
  const people = wg.table.filter((r) => !r.bot);
  const bots = wg.table.filter((r) => r.bot);
  const beats = threeBeats(wg);
  const faces = castFaces(wg);
  return (
    <section data-life-card="before" aria-label={`Starts ${epName(show.words, from, "long")}`} className={PANEL}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={HEAD}>Starts {epName(show.words, from, "long")}</h2>
        {at && <span className="flex-none text-[13px] font-semibold text-muted-foreground">{at}</span>}
      </div>
      {/* Who's in: four a row, the name under each face (yours ringed in the ink, a computer player marked). */}
      <ul aria-label={`${people.length + bots.length} playing`} className="mt-4 grid grid-cols-4 gap-x-2 gap-y-3" data-life-in>
        {[...people.filter((r) => r.playerId === wg.you?.playerId), ...people.filter((r) => r.playerId !== wg.you?.playerId), ...bots].map((r) => (
          <li key={r.playerId} className="flex min-w-0 flex-col items-center gap-1">
            <PersonTile id={r.userId ?? r.playerId} name={r.name} size={32} you={r.playerId === wg.you?.playerId} bot={r.bot} />
            <span className="flex w-full items-center justify-center gap-0.5 truncate text-[13px] font-semibold">
              {r.bot && <Bot className="size-3.5 flex-none text-muted-foreground" aria-label="computer player" />}
              <span className="truncate">{r.playerId === wg.you?.playerId ? "You" : firstName(r.name)}</span>
            </span>
          </li>
        ))}
      </ul>
      {/* How it plays: Start a game's own drawings, a line each; the row opens the rules. */}
      {beats.length > 0 && (
        <button type="button" data-life-how onClick={onRules} aria-label={`How it plays: ${beats.map((b) => b.words).join(", ")}. Opens the rules`} className="nd-press mt-4 grid w-full gap-x-1 border-t border-border pt-3.5" style={{ gridTemplateColumns: `repeat(${beats.length}, minmax(0, 1fr))` }}>
          {beats.map((b, i) => (
            <span key={i} className="flex min-w-0 flex-col items-center text-center">
              <span aria-hidden className="flex h-[52px] items-center justify-center gap-[3px] text-foreground">
                <Draw b={b} faces={faces} />
              </span>
              <span className="mt-1 text-[13px] font-semibold leading-tight [text-wrap:balance]">{b.words}</span>
            </span>
          ))}
        </button>
      )}
      {move && (
        <button type="button" data-life-move onClick={move.go} className="nd-press mt-4 h-11 w-full rounded-[3px] bg-chyron px-4 text-[15px] font-extrabold text-chyron-foreground">
          {move.label}
        </button>
      )}
    </section>
  );
}

/** Standings before the start (every kind): who's in, a row each, no place and no number; the couch's others not in yet under them. */
export function WhoIsInTab({ show, wg, onPerson }: { show: ShowData; wg: GameView; onPerson: (playerId: string) => void }) {
  const rows = [...wg.table].sort((a, b) => Number(!!a.bot) - Number(!!b.bot) || Number(b.playerId === wg.you?.playerId) - Number(a.playerId === wg.you?.playerId) || a.name.localeCompare(b.name));
  const inIds = new Set(rows.map((r) => r.userId).filter(Boolean) as string[]);
  const notIn = show.solo ? [] : (show.people ?? []).filter((p) => !inIds.has(p.userId));
  const from = Math.max(1, wg.from ?? 1);
  return (
    <div data-who-is-in-tab>
      <p className="mb-2 text-[13.5px] text-muted-foreground">No places until {epName(show.words, from, "long")} counts</p>
      <ul className="overflow-hidden rounded-[4px] bg-card">
        {rows.map((r, i) => {
          const you = r.playerId === wg.you?.playerId;
          return (
            <li key={r.playerId} className={i ? "border-t border-border" : ""}>
              <button type="button" disabled={you || r.bot} onClick={() => onPerson(r.playerId)} className={`nd-press flex min-h-[52px] w-full items-center gap-3 px-3.5 text-left ${you ? "chosen" : ""}`}>
                <PersonTile id={r.userId ?? r.playerId} name={r.name} size={32} you={you} bot={r.bot} />
                <span className="min-w-0 flex-1">
                  <b className={`block truncate text-[15px] ${you ? "font-extrabold" : "font-semibold"}`}>{you ? "You" : r.name}</b>
                  {r.bot && <small className="text-[12.5px] text-muted-foreground">Computer player</small>}
                </span>
                {!you && !r.bot && <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />}
              </button>
            </li>
          );
        })}
      </ul>
      {notIn.length > 0 && (
        <>
          <p className="mb-2 mt-5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted-foreground">Not in yet</p>
          <ul className="overflow-hidden rounded-[4px] bg-card">
            {notIn.map((p, i) => (
              <li key={p.userId} className={`flex min-h-[48px] items-center gap-3 px-3.5 text-muted-foreground ${i ? "border-t border-border" : ""}`}>
                <span className="opacity-60">
                  <PersonTile id={p.userId} name={p.name} size={28} />
                </span>
                <span className="truncate text-[15px]">{p.name}</span>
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
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap align-middle">
      <span className="relative inline-block size-7 flex-none overflow-hidden rounded-[3px] bg-secondary" style={c.tribe ? { boxShadow: `inset 0 -3px 0 ${c.tribe.colour}` } : undefined}>
        <Face src={c.photo} name={c.name} className="size-full object-cover object-[50%_18%]" />
      </span>
      {firstName(c.name)}
    </span>
  );
}

/** What the finale hangs on: your people still in (a team, a lineup's roster), a pool's finale pick; a watcher, the cast still in (the
 *  plate already says who leads). No finale scenarios reach the page yet (BACKLOG 576 (i)): never a guess at who wins. */
export function FinaleCard({ show, wg, gl }: { show: ShowData; wg: GameView; gl: GlanceM }) {
  const last = wg.lineup?.episode ?? wg.pick?.episode ?? wg.through + 1;
  const times = episodeTimes(show, wg);
  const castOf = (id: string) => wg.cast.find((c) => c.id === id) ?? null;
  let label: string;
  let faces: GameView["cast"] = [];
  if (!gl.you) {
    label = "Still in";
    faces = wg.cast.filter((c) => !c.left);
  } else if (gl.design.value === "streak" && wg.pick) {
    const pick = wg.pick.pick ? castOf(wg.pick.pick) : null;
    label = pick ? "Your pick" : "One pick left for your run";
    faces = pick ? [pick] : [];
  } else {
    const ids = wg.lineup ? [...wg.lineup.starters, ...wg.lineup.roster.filter((id) => !wg.lineup!.starters.includes(id))] : (wg.table.find((r) => r.playerId === gl.you!.playerId)?.team ?? []);
    faces = ids.map(castOf).filter((c): c is NonNullable<typeof c> => !!c && !c.left);
    label = faces.length ? "Still in for you" : "None of yours are still in";
  }
  const shown = faces.slice(0, 4);
  return (
    <section data-life-card="finale" className={PANEL}>
      <h2 className={HEAD}>
        Finale · {epName(show.words, last, "long")}
        {times > 1 && <span className="text-muted-foreground"> · counts {times === 2 ? "double" : `×${times}`}</span>}
      </h2>
      <div data-life-finale className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[17px] font-semibold">
        <span>
          {label}
          {shown.length ? ":" : ""}
        </span>
        {shown.map((c) => (
          <Inline key={c.id} c={c} />
        ))}
        {faces.length > shown.length && <span className="text-[15px] text-muted-foreground">and {faces.length - shown.length} more</span>}
      </div>
    </section>
  );
}

// ---------- won, ended or archived ----------

/** Who won and your finish over the podium, your season on the line, the season's bests: a card each in a sideways track, the next
 *  one peeking, dots under. The first card always names the winner and your finish, so the dots hide nothing. */
export function EndCard({ show, wg, gl, archived }: { show: ShowData; wg: GameView; gl: GlanceM; archived: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const p = podiumsOf([wg], wg.through)[0] ?? null;
  if (!p) return null;
  const champ = championsOf(wg, gl).list[0] ?? null;
  const season = gl.you ?? champ;
  // The season's best night, read the way SeasonBest reads it: a card of bests only where there's one to say.
  const bests = gl.field.some((x) => (x.row.weeks ?? []).some((w) => w.total > 0));
  const ended = wg.to ?? wg.last ?? wg.through;
  const cards: { key: string; label: string; node: ReactNode }[] = [
    { key: "podium", label: "Who won", node: <WinnerSlide p={p} inCard before={archived ? `Ended ${epName(show.words, ended, "long")}` : null} /> },
    ...(season ? [{ key: "line", label: "The season", node: <YourSeason show={show} wg={wg} gl={gl} who={season} inCard /> }] : []),
    ...(bests ? [{ key: "bests", label: "The season's bests", node: <SeasonBest show={show} wg={wg} gl={gl} champ={champ} inCard /> }] : []),
  ];
  const STEP = 330 + 8;
  return (
    <section data-life-card={archived ? "archived" : "end"} aria-label="How it ended" aria-roledescription="carousel">
      <div
        ref={track}
        data-end-track
        onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / STEP))}
        className="flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain scroll-px-4 px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {cards.map((c, i) => (
          <div key={c.key} data-end-card={c.key} role="group" aria-roledescription="slide" aria-label={`${c.label}, ${i + 1} of ${cards.length}`} className={`w-[330px] flex-none snap-start ${PANEL}`}>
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
