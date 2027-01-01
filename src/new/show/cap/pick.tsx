"use client";

// Picking three for $100, changing one, and somebody new for whoever went home: one page, over whatever screen it's asked for from (replace/open.ts openPick). The money is at
// the top with who it's in; under it everybody there is to have, the dearest first, with what they cost and what they've made; what's next is at the foot. A tap is
// saved there and then, and every number on here is the server's answer to it (src/lib/server/cap.ts).
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import type { GameView } from "@/lib/game/game-view";
import type { CapOne, CapTurn } from "@/lib/game/cap-view";
import { cash, linesOf, list, num } from "@/lib/game/cap/page";
import { useAfterReplace, useCapTap, type CapMove } from "../../data";
import { useNav } from "../../nav";
import { paths } from "../../routes";
import { failWords } from "../../ui/busy";
import { FitLine, FitName } from "../../ui/fit-line";
import { PushedPage } from "../../ui/page";
import { Btn } from "../../ui/parts";
import { useSheetHistory } from "../../ui/sheet-history";
import { toast } from "../../ui/toast";
import { Peek } from "../../face/peek";
import { Face } from "../parts";
import { itsName } from "../next-watch";
import type { ShowData } from "../use-show";
import { useGoing } from "../watch-return";
import { Plate, still, Tag, type Share, type Who } from "./parts";

const COUNT = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
/** What there is to do, as its button and its page say it. */
export function pickWords(turn: Pick<CapTurn, "first" | "need" | "places" | "team">): string {
  if (turn.first) return turn.team.length && turn.need ? `Pick ${turn.need} more` : `Pick your ${COUNT[turn.places] ?? turn.places}`;
  return turn.need > 1 ? `Pick ${turn.need} new people` : turn.need ? "Pick somebody new" : "Change one";
}
/** How long the page takes no second tap: in the same place, it isn't for whoever's just come under it. */
const HOLD = 380;

/** Who's out and who's in, once every place is filled. */
export function Swap({ who, out, into }: { who: Who; out: string[]; into: string[] }) {
  const names = (l: string[]) => list(l.map((id) => who.cast(id).name));
  const faces = (l: string[], gone: boolean, size: string) => <span className="flex flex-none gap-1">{l.map((id) => <Face key={id} src={who.cast(id).photo} name={who.cast(id).name} out={gone} className={`${size} rounded-[3px]`} />)}</span>;
  if (out.length === 1 && into.length === 1)
    return (
      <p data-swap className="cap-land mb-3 flex items-center gap-2 text-body font-semibold leading-tight">
        {faces(out, true, "size-10")}
        <ArrowRight className="size-5 flex-none text-muted-foreground" aria-hidden />
        {faces(into, false, "size-10")}
        <span className="min-w-0 pl-1"><span className="text-muted-foreground">{`${names(out)} out, `}</span><span className="inline-block">{`${names(into)} in`}</span></span>
      </p>
    );
  const line = (l: string[], gone: boolean) => <p className={`flex items-center gap-2.5 ${gone ? "text-muted-foreground" : ""}`}>{faces(l, gone, l.length > 3 ? "size-7" : "size-8")}<span className="min-w-0 flex-1"><FitName px={16} least={12}>{`${names(l)} ${gone ? "out" : "in"}`}</FitName></span></p>;
  return <div data-swap className="cap-land mb-3 grid gap-1.5 text-body font-semibold leading-tight">{out.length > 0 && line(out, true)}{line(into, false)}</div>;
}

export interface CapPickProps {
  show: ShowData;
  seasonId: string;
  g: GameView;
  turn: CapTurn;
  who: Who;
  /** A friend's, for whoever runs the game. */
  player?: string;
  name?: string;
  /** Somebody of theirs to change: they're out as it opens, and stay if it's left there. */
  swap?: string;
  /** One of a run of moves: what's next comes as this is done. */
  bar?: React.ReactNode;
  open: boolean;
  onClose: (left: number, made: boolean) => void;
}

export function CapPick({ show, seasonId, g, turn, who, player, name, swap, bar, open, onClose }: CapPickProps) {
  const couchId = show.couch?.id ?? null;
  const send = useCapTap(seasonId, couchId, g.leagueId, player ?? null), after = useAfterReplace(), nav = useNav();
  const [nudge, setNudge] = useState(0);
  const [tapped, setTapped] = useState<CapMove | null>(null);
  const [held, setHeld] = useState(true);
  // What's been done on this visit, so one taken out and nobody picked is as good as never touched. (A visit cut short left one that way: it goes on from there.)
  const half = turn.need > turn.owed && turn.backs > 0 && !turn.team.some((h) => h.fresh);
  const done = useRef<("out" | "other")[]>(half ? ["out"] : []), [justOut, setJustOut] = useState(half), busy = useRef(false), made = useRef(false), now = useRef(turn), leaving = useRef(false);
  useEffect(() => void (now.current = turn), [turn]);
  const you = player ? null : g.table.find((r) => r.you), cards = you ? linesOf(g.cap!, you, g.through).map((l) => l.id) : [];
  const gone = [...turn.gone].sort((a, b) => cards.indexOf(a.id) - cards.indexOf(b.id));
  // Whoever's gone home is still in the bar for a moment, then they're the money they were.
  const [paying, setPaying] = useState(() => !still() && gone.length > 0 && turn.need > 0 && !turn.team.some((h) => h.fresh));
  useEffect(() => {
    if (!paying || !open) return;
    const t = setTimeout(() => setPaying(false), 740);
    return () => clearTimeout(t);
  }, [paying, open]);
  useEffect(() => {
    if (!held) return;
    const t = setTimeout(() => setHeld(false), HOLD);
    return () => clearTimeout(t);
  }, [held]);

  const act = async (move: CapMove): Promise<CapTurn | null> => {
    if (busy.current) return null;
    busy.current = true;
    const was = now.current;
    setTapped(move);
    try {
      const next = await send(move, was.after);
      now.current = next;
      made.current = true;
      if ("back" in move) done.current.pop();
      else done.current.push("out" in move && was.team.some((h) => h.id === move.out && !h.fresh) ? "out" : "other");
      setJustOut(done.current.at(-1) === "out");
      return next;
    } catch (e) {
      toast.quiet(failWords(e));
      void after().catch(() => {});
      return null;
    } finally {
      busy.current = false;
      setTapped(null);
      setHeld(true);
    }
  };
  const tap = (move: CapMove) => void (!held && !paying && act(move));
  /** Left with one of theirs taken out and nobody picked for them: they stay. */
  const settle = async () => {
    while (done.current.at(-1) === "out" && now.current.need > 0 && now.current.backs > 0) if (!(await act({ back: now.current.backs }))) break;
    if (made.current) void after().catch(() => {});
  };
  const leave = () => {
    if (leaving.current) return;
    leaving.current = true;
    const left = now.current.owed;
    onClose(left, made.current);
    void settle();
  };
  useSheetHistory(open, leave);
  useEffect(() => void (open && (leaving.current = false)), [open]);
  // (Gone any other way, to watch it: what everything else says of the game is read again.)
  const last = useRef(after);
  useEffect(() => void (last.current = after));
  useEffect(() => () => void (made.current && last.current().catch(() => {})), []);
  const asked = useRef(false);
  useEffect(() => {
    if (!swap || asked.current || !turn.team.some((h) => h.id === swap && h.out)) return;
    asked.current = true;
    void act({ out: swap });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as it opens
  }, []);

  // Everybody in sight costs too much? It goes down to the first who doesn't: never a screen of gray faces and nobody to tap.
  const body = useRef<HTMLDivElement>(null), first = useRef(true), team = turn.team.map((h) => h.id).join(), more = turn.need;
  useLayoutEffect(() => {
    const el = body.current, box = el?.closest<HTMLElement>("[role=dialog]");
    if (!el || !box || !open) return;
    const top = el.querySelector("[data-plate]")?.getBoundingClientRect().bottom ?? 0, foot = el.querySelector("[data-foot]")?.getBoundingClientRect().top ?? innerHeight;
    const can = [...el.querySelectorAll("[data-buy]:not([data-off]):not([aria-pressed=true])")].map((e) => e.getBoundingClientRect());
    const seen = can.some((b) => b.top + b.height / 3 > top && b.bottom <= foot);
    if (more && can.length && !seen) box.scrollBy({ top: can[0].top - top - 12, behavior: first.current || still() ? "instant" : "smooth" });
    first.current = false;
  }, [more, team, open]);

  const share = (h: CapOne): Share => ({ id: h.id, cost: h.cost, name: who.cast(h.id).name, photo: who.cast(h.id).photo });
  const mine = new Map(turn.team.map((h) => [h.id, h]));
  // (Somebody taken out is going from the moment they're tapped.)
  const leaves = tapped && "out" in tapped ? tapped.out : null;
  const shares: Share[] = [...turn.team.map((h) => ({ ...share(h), gone: h.id === leaves, onDrop: h.out && h.id !== leaves ? () => tap({ out: h.id }) : undefined })), ...(paying ? gone.map((x) => ({ ...share(x), gone: true })) : [])];
  const fresh = turn.team.filter((h) => h.fresh), full = more === 0, stay = turn.took.length === 1 && !full && justOut ? turn.took[0] : null;
  const scored = turn.market.some((m) => m.points !== 0);
  // The episode it's for, where it's the next one you've to watch: on to it from here.
  const going = useGoing(seasonId, turn.from), watch = !player && !bar && full && (g.through + 1 === turn.from) && (show.latestAired ?? 0) >= turn.from;
  const title = player ? `Pick for ${name ?? "them"}` : turn.first ? `Pick your ${COUNT[turn.places] ?? turn.places}` : gone.length ? (gone.length > 1 ? `Pick ${gone.length} new people` : "Pick somebody new") : "Change one";
  return (
    <PushedPage
      open={open}
      onClose={leave}
      title={title}
      end={
        turn.backs > 0 && (
          <button type="button" data-cap-undo onClick={() => tap({ back: turn.backs })} className="nd-press h-11 flex-none rounded-[3px] px-2.5 text-row font-semibold">
            Undo
          </button>
        )
      }
    >
      <div ref={body} data-cap-pick={turn.from} className="flex min-h-[calc(100dvh-56px)] flex-col">
        <div className="sticky top-14 z-[2]">
          {bar}
          <Plate of={shares} total={paying ? Math.max(turn.total, 0) : turn.money + turn.team.reduce((t, h) => t + h.cost, 0)} open={paying ? 0 : more} nudge={nudge} turn={paying ? 0 : 1} />
        </div>
        <div className={`grid grid-cols-4 gap-x-1.5 gap-y-2.5 px-3 pb-5 pt-3 ${paying || held || tapped ? "pointer-events-none" : ""}`} data-shop>
          {turn.market.map(({ id, cost, points, can }) => {
            const c = who.cast(id), at = tapped && "buy" in tapped && tapped.buy === id, on = mine.has(id) || !!at, dear = !on && !can && more > 0;
            return (
              <div key={id} className="relative min-w-0">
              <button
                type="button"
                data-buy={id}
                data-off={(!on && !can) || undefined}
                aria-pressed={on}
                aria-label={`${c.name}, ${cash(cost)}${scored ? `, ${num(points)} points` : ""}${dear ? ", costs too much" : ""}`}
                onClick={() => (mine.has(id) ? tap({ out: id }) : can ? tap({ buy: id }) : setNudge((x) => x + 1))}
                className={`block w-full min-w-0 rounded-[3px] p-1 pb-1.5 text-left ${on ? "chosen" : ""}`}
              >
                <span className="relative block">
                  <Face src={c.photo} name={c.name} className={`aspect-square w-full rounded-[2px] text-headline-card transition-[filter,opacity] duration-300 ${dear ? "opacity-30 grayscale" : !on && !can ? "opacity-60" : ""}`} />
                  <Tag n={cost} off={dear} className={`absolute -bottom-1 -right-1 ${!on && !can && !dear ? "opacity-70" : ""}`} />
                </span>
                <b className={`mt-2 block text-body font-semibold leading-tight ${on || can ? "" : "text-muted-foreground"}`}><FitName px={16} least={12}>{c.name}</FitName></b>
                {scored && <span className="block text-body-small leading-tight text-muted-foreground">{`${num(points)} ${Math.abs(points) === 1 ? "point" : "points"}`}</span>}
              </button>
              <Peek seasonId={seasonId} who={c} called={c.name} game={g.leagueId} choose={{ label: on ? `Take ${c.name} out` : `Pick ${c.name}`, note: cash(cost), quiet: on, off: !on && !can, onChoose: () => tap(on ? { out: id } : { buy: id }) }} />
              </div>
            );
          })}
        </div>
        <div data-foot className={`sticky bottom-0 z-[2] mt-auto border-t border-border bg-background px-4 pb-[calc(14px+env(safe-area-inset-bottom))] pt-3 ${held || paying || tapped ? "pointer-events-none" : ""}`}>
          {full ? (
            <>
              {!turn.first && fresh.length > 0 && <Swap who={who} out={[...gone, ...turn.took].map((h) => h.id)} into={fresh.map((h) => h.id)} />}
              {watch ? (
                <div className="grid grid-cols-[2fr_3fr] gap-2">
                  <Btn data-cap-done onClick={leave}>Done</Btn>
                  <Btn tone="must" data-cap-watch={turn.from} className="!px-2" onClick={() => (leave(), going ? going.rejoin() : nav.push(paths.watch(seasonId, turn.from)))}>{going ? "Rejoin" : "Watch"} {itsName(show, turn.from)}</Btn>
                </div>
              ) : (
                <Btn tone="must" wide data-cap-done onClick={leave}>Done</Btn>
              )}
            </>
          ) : (
            <div className={`grid gap-2 ${stay ? "grid-cols-2" : ""}`}>
              {stay && <Btn className="!px-2" data-cap-keep onClick={() => tap({ back: turn.backs })}><span className="min-w-0 flex-1 text-center"><FitLine two sizes={[16, 15, 14, 13]}>{`Keep ${who.cast(stay.id).name}`}</FitLine></span></Btn>}
              <Btn wide data-cap-fill onClick={() => tap({ fill: true })}>Pick for me</Btn>
            </div>
          )}
        </div>
      </div>
    </PushedPage>
  );
}
