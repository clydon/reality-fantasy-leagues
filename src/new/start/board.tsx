"use client";

// The block for a game nobody's made yet (docs/design-round/game-board-shape.md, "Start a game"): the very one its settings page is afterwards (manage/board/view.tsx), on a game that's only on this
// phone (lib/game/start-board.ts `Making`). Whoever draws the page holds the game and hands it in; every tap hands back what it is then. Nothing is sent from here. Its cover, its name, how
// long, and Start it are the page's own (`top`, `without`, what's around it).
//
//   const on = o.wizard.board;                                        what the season and the couch are (Start a game's own read)
//   const [g, setG] = useState(() => making(spec, on));               the game, from the kind that was picked
//   <Steps of={stepsOf(g.spec, { part: on.season.part, sport: on.facts.sport })} />
//   <MakeBoard on={on} page={o.wizard.page} g={g} came={spec} onChange={setG} />
//   wizardApi.start(seasonId, couchId, { ...startWith(g), name })     and it's made (server/start-spec.ts checks it all again)
import { useMemo, useState, type ReactNode } from "react";
import * as C from "@/lib/game/start-gallery/index.js";
import type { BoardSeat, CellId, Spec } from "@/lib/game/game-board";
import { extrasOf, usualOf } from "@/lib/game/game-levers";
import { tapped, type BoardState, type Tap } from "@/lib/game/game-taps";
import { POINTS_NAMES } from "@/lib/game/scoring-worth";
import { changed, factsOf, linesOf, nextOf, onSet, openOf, ownFits, picturesOf, seatsOf, type Making, type OwnMoment, type StartBoard } from "@/lib/game/start-board";
import { hourOf } from "../clock";
import { toast } from "../ui/toast";
import { Advanced } from "../manage/board/advanced";
import { PartSheet } from "../manage/board/sheet";
import { useFacts } from "../manage/board/use-facts";
import { BoardView } from "../manage/board/view";
import type { PointLines } from "../manage/board/worth";
import { BotSettings } from "./bots";

type Page = Parameters<typeof C.pageFacts>[0];
/** The most of their own a start adds (server/own-moments.ts MAX_OWN). */
const MAX_OWN = 5;
/** The page with the bots beside you in it: they count as players (a game that needs four has you and three of them). */
const besides = (page: Page, bots: number): Page => ("ctx" in page && "pack" in page ? { ...page, ctx: withThem(page.ctx, bots) } : withThem(page, bots)) as Page;
const withThem = <T extends object>(ctx: T, bots: number): T => {
  const n = (ctx as { couch?: unknown }).couch;
  return typeof n === "number" && bots ? { ...ctx, couch: n + bots } : ctx;
};

export interface MakeBoardProps {
  on: StartBoard;
  /** What the catalogue reads of the season and the couch (Start a game's `wizard.page`). */
  page: Page;
  g: Making;
  /** The game as it was picked: what Advanced says has been changed, and what Reset to default goes back to. */
  came: Spec;
  onChange: (g: Making) => void;
  /** Parts the page says somewhere else on it ("season": how long, picked on the wall). */
  without?: readonly CellId[];
  onInvite?: () => void;
  /** What else is in a part that isn't one of the catalogue's controls: a sport's, whose players there are to pick from. */
  also?: (id: CellId | "people") => ReactNode;
  /** The part that's open as it comes, one of its questions, and the row of Advanced that is. */
  starts?: { part?: CellId | "people"; ask?: number | "add"; row?: string };
  top?: ReactNode;
  /** After it all. */
  children?: ReactNode;
}
export function MakeBoard({ on, page, g, came, onChange, without, onInvite, also, starts, top, children }: MakeBoardProps) {
  const [at, setAt] = useState<CellId | "people" | "bot" | null>(starts?.part ?? null);
  const bots = g.bots?.n ?? 0;
  const league = on.facts.sport ?? null;
  const pages = useMemo(() => besides(page, bots), [page, bots]);
  const pg = useFacts(pages, on.season, g, league);
  const facts = useMemo(() => factsOf(on, g), [on, g]);
  const pictures = useMemo(() => picturesOf(on, g), [on, g]);
  const open = useMemo(() => openOf(on, g.spec), [on, g.spec]);
  const extras = useMemo(() => extrasOf(C, g.spec, pg).filter((id) => id !== "bot" || bots < C.MAX_BOTS), [g.spec, pg, bots]);
  // (As it came, for as many of you and as long as it is now: lives worked out again aren't a change of theirs.)
  const [wasBots] = useState(bots);
  const usual = useMemo(() => {
    const now = C.refit({ ...came, span: g.spec.span }, came, bots === wasBots ? pg : C.pageFacts(besides(page, wasBots)), pg);
    return { ...usualOf(C, { ...now, span: came.span }, pg), ...on.usual };
  }, [came, pg, on.usual, g.spec.span, bots, wasBots, page]);
  // How many of you there are (the computer's counted) and how long it is: what was worked out from those is worked out again.
  const fitted = (next: Making): Making => {
    const n = next.bots?.n ?? 0;
    return n === bots && next.spec.span === g.spec.span ? next : { ...next, spec: C.refit(next.spec, g.spec, pg, n === bots ? pg : C.pageFacts(besides(page, n))) };
  };
  // One made into something a bot can't play has nobody but you in it: said, since you'd asked for them.
  const put = (to: (was: BoardState) => BoardState) => {
    const next = fitted(changed(on, g, to(g)));
    const out = !!next.bots && !!C.botsFit(next.spec);
    onChange(out ? { ...next, bots: null } : next);
    if (out) toast.quiet(`Bots can’t play that, so ${next.bots!.n === 1 ? "yours is" : "yours are"} out`);
  };
  const tap = (t: Tap) => put((x) => tapped(C, x, t, pg));
  const drawn = { b: g, se: on.season, facts, pictures, open };
  const show = !facts.sport && !!facts.points?.set;
  const sets = !show
    ? null
    : {
        on: facts.points!.set!,
        list: [{ key: "show", name: POINTS_NAMES.show }, { key: "nominus", name: POINTS_NAMES.nominus }, ...on.saved.map((x) => ({ key: `saved:${x.id}`, name: x.name }))],
        pick: (key: string) => onChange(onSet(g, on.worth, on.saved, key)),
      };
  // Every number there is to change; one of their own, and the points are theirs, whichever set they were on.
  const line = (t: Tap) => onChange({ ...changed(on, g, tapped(C, g, t, pg)), saved: null });
  const some = Array.isArray(g.spec.score?.only) ? (g.spec.score.only as string[]) : null;
  // (A sport's are its sheet's own to change.)
  const lines = useMemo(() => (at === "points" && !league ? linesOf(on, g.spec) : []), [at, league, on, g.spec]);
  const points: PointLines | null = !lines.length
    ? null
    : {
        rows: lines,
        next: nextOf,
        set: (id, n) => line({ set: ["shows", "points", { id, points: n }] }),
        still: g.spec.score?.hits !== undefined,
        ...(some ? { tick: (id: string) => tap({ set: ["only", "of", some.includes(id) ? some.filter((x) => x !== id) : [...some, id]] }) } : {}),
        ...(on.hints && ownFits(g.spec) ? { own: { list: g.own, most: MAX_OWN, hints: on.hints, put: (own: OwnMoment[]) => onChange({ ...g, own }) } } : {}),
      };
  const part = at && at !== "bot" ? at : null;
  return (
    <BoardView
      {...drawn}
      at={part}
      onOpen={setAt}
      without={without}
      seats={seatsOf(on, g)}
      onPerson={(s: BoardSeat) => s.bot && setAt("bot")}
      acts={(s) => !!s.bot}
      onInvite={onInvite}
      extras={extras}
      onAdd={(id) => (id === "bot" ? onChange(fitted({ ...g, bots: { n: bots + 1, level: g.bots?.level ?? "normal" } })) : tap({ put: id }))}
      advanced={<Advanced b={g} se={on.season} facts={facts} page={pages} open={open} usual={usual} one={starts?.row} onTap={(taps) => put((x) => taps.reduce((y, t) => t.to(y), x))} />}
      top={top}
    >
      {children}
      {part && <PartSheet {...drawn} id={part} at={part === starts?.part ? starts.ask : undefined} page={pages} sets={sets} lines={points} came={came.ask as Spec[] | undefined} airs={on.airsAt ? hourOf(Date.parse(on.airsAt)) : null} onTap={(_, to) => put(to)} onClose={() => setAt(null)} also={also?.(part)} />}
      {at === "bot" && g.bots && <BotSettings bots={g.bots} onChange={(b) => (onChange(fitted({ ...g, bots: b })), b === null && setAt(null))} onClose={() => setAt(null)} />}
    </BoardView>
  );
}
