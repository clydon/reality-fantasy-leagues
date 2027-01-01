"use client";

// "Three people for $100. Change one each episode.", its page (docs/design-round/salary-cap-spec.md): what you made, who made it and what they were for, then everybody else.
// Whatever there is to do is at the foot, always in the same place: an empty place is yours to fill, a change is an offer beside the yellow one, and with neither it's the
// next episode. Nobody's told they haven't done anything.
import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { GameView } from "@/lib/game/game-view";
import { gapWords, linesOf, list, nightsOf, num, standing, whyWords, type CapLine, type CapRead } from "@/lib/game/cap/page";
import { epName } from "@/lib/game/show-words";
import { lockTime } from "../../clock";
import { useNav } from "../../nav";
import { paths } from "../../routes";
import { FitLine, FitName } from "../../ui/fit-line";
import { Btn } from "../../ui/parts";
import { itsName, WatchOrSeen } from "../next-watch";
import { Face } from "../parts";
import { openPick } from "../replace/open";
import type { ShowData } from "../use-show";
import { useGoing } from "../watch-return";
import { Plate, Table, Tag, TheirThree, type Who } from "./parts";
import { pickWords } from "./pick";

export interface CapPageProps {
  show: ShowData;
  g: GameView;
  cap: CapRead;
  who: Who;
  onCast: (id: string) => void;
}

/** One of yours: the face, what was paid, the name and, where the night's been, what they made and what it was for. */
function Card({ c, paid, l, home, onCast }: { c: ReturnType<Who["cast"]>; /** Null once it's been handed back: it's at the foot. */ paid: number | null; l?: CapLine; home?: boolean; onCast: (id: string) => void }) {
  return (
    <button type="button" data-cap-card={c.id} data-made={l?.points} data-gone={home || undefined} onClick={() => onCast(c.id)} className="nd-press flex min-w-0 flex-col overflow-hidden rounded-[4px] bg-card text-left">
      <span className="relative block w-full">
        <Face src={c.photo} name={c.name} out={home} className={`aspect-square w-full text-headline-card ${home ? "opacity-60" : ""}`} />
        {paid !== null && <Tag n={paid} size="s" className="absolute bottom-1.5 right-1.5" />}
        {home && <b className="type-caption absolute left-0 top-0 max-w-full bg-[rgba(8,10,16,.86)] px-2 py-1.5 text-live"><FitName px={16} least={12}>Went home</FitName></b>}
      </span>
      <span className="block w-full px-2 pb-2.5 pt-2">
        <b className="block text-body font-semibold leading-tight"><FitName px={16} least={11}>{c.name}</FitName></b>
        {l && (
          <>
            <b className="type-num mt-1.5 flex h-8 items-center text-headline-card" aria-label={`${num(l.points)} points`}>{num(l.points)}</b>
            <span className="mt-1 block text-body-small leading-[1.28] text-plate-muted">{whyWords(l.why).map((w) => <span key={w} className="block">{w}</span>)}</span>
          </>
        )}
      </span>
    </button>
  );
}

/** Back and on through the episodes there've been. */
function Step({ at, eps, name, onAt }: { at: number; eps: number[]; name: (n: number) => string; onAt: (n: number) => void }) {
  const i = eps.indexOf(at), btn = "nd-press grid size-11 place-items-center rounded-[3px] disabled:text-edge";
  if (eps.length < 2) return <b className="type-row flex-none text-muted-foreground">{name(at)}</b>;
  return (
    <span data-cap-step={at} className="-mr-2.5 flex flex-none items-center">
      <button type="button" aria-label="An episode earlier" disabled={i <= 0} onClick={() => onAt(eps[i - 1])} className={btn}><ChevronLeft className="size-6" aria-hidden /></button>
      <b aria-live="polite" className="min-w-12 text-center text-body font-semibold tabular-nums">{name(at)}</b>
      <button type="button" aria-label="An episode later" disabled={i >= eps.length - 1} onClick={() => onAt(eps[i + 1])} className={btn}><ChevronRight className="size-6" aria-hidden /></button>
    </span>
  );
}

const Head = ({ children, end }: { children: string; end?: ReactNode }) => (
  <div className="mb-3 flex min-h-11 items-center justify-between gap-2">
    <h2 className="type-caption min-w-0 flex-1 italic tabular-nums"><FitLine sizes={[36, 32, 28, 24, 21]}>{children}</FitLine></h2>
    {end}
  </div>
);

/** `at`: the episode it opens on. `title`: what's over the faces where it isn't the page's first thing (at the end). `all`: the way to everybody, where they're too many for here. */
export function CapHome({ show, g, cap, who, onCast, at, ended = false, all }: CapPageProps & { at: number | null; ended?: boolean; all: ReactNode }) {
  const eps = nightsOf(g.table), last = eps.at(-1) ?? null;
  const [asked, setAsked] = useState(at);
  const n = asked !== null && eps.includes(asked) ? asked : last;
  const short = (x: number) => epName(show.words, x, "short"), long = (x: number) => epName(show.words, x, "long");
  // (Somebody who joined partway wasn't in it yet, on a night before they start.)
  const me = g.table.find((r) => r.you) ?? null, you = me && !(n !== null && cap.start !== null && n < cap.start) ? me : null, night = you?.weeks.find((w) => w.episode === n) ?? null;
  const turn = cap.turn, back = new Set(turn?.owed && n === last ? turn.gone.map((x) => x.id) : []), next = cap.next, to = next?.n ?? turn?.from ?? null;
  const pick = () => openPick({ leagueId: g.leagueId });
  const coming = (team: { id: string; cost: number }[]) => <div data-cap-next={to} className="grid grid-cols-3 gap-2">{team.map((h) => <Card key={h.id} c={who.cast(h.id)} paid={h.cost} onCast={onCast} />)}</div>;
  // Before you've an episode of it behind you: who you've got for your first, or the money and the places there are.
  const first = !me || night || ended ? null : turn?.need ? (
    <>
      <Head>{`For ${long(turn.from)}`}</Head>
      <button type="button" data-cap-open onClick={pick} aria-label={pickWords(turn)} className="nd-press block w-full overflow-hidden rounded-[4px] text-left">
        <Plate of={turn.team.map((h) => ({ id: h.id, cost: h.cost, name: who.cast(h.id).name, photo: who.cast(h.id).photo }))} total={turn.total} open={turn.need} />
      </button>
    </>
  ) : next ? (
    <>
      <Head>{`For ${long(next.n)}`}</Head>
      {coming(next.team)}
    </>
  ) : cap.start !== null && (last === null || cap.start > last) ? (
    <Head>{`You start with ${long(cap.start)}`}</Head>
  ) : null;
  const was = new Set(night?.started.map((l) => l.id) ?? []), moved = !ended && n === last && !!night && !!next && !turn?.need && next.team.some((h) => !was.has(h.id));
  const stood = n === null ? [] : standing(you ? g.table : g.table.filter((r) => r !== me), n, g.through), gap = gapWords(stood, who.seat, n !== last);
  const late = (r: GameView["table"][number]) => (r.toPlay?.length ? `${r.toPlay.length > 1 ? r.toPlay.length : short(r.toPlay[0])} to watch` : null);
  return (
    <div data-cap-home={n ?? 0}>
      {first}
      {n !== null && (
        <section className={first ? "mt-6" : ""}>
          {(night || !first || eps.length > 1) && <Head end={<Step at={n} eps={eps} name={short} onAt={setAsked} />}>{night ? `You made ${num(night.total)}` : (!you && gap) || long(n)}</Head>}
          {night && you && <div data-cap-night={night.total} className="grid grid-cols-3 gap-2">{linesOf(cap, you, n).map((l) => <Card key={l.id} c={who.cast(l.id)} paid={back.has(l.id) ? null : l.paid} l={l} home={who.cast(l.id).out === n} onCast={onCast} />)}</div>}
          {moved && (
            <div className="pt-5">
              <h3 className="type-section mb-2.5">{`For ${long(next!.n)}`}</h3>
              <TheirThree cap={cap} who={who} team={next!.team} onCast={onCast} />
            </div>
          )}
          {/* (At the end, how it finished is over this already.) */}
          {g.table.length > 1 && !(ended && n === last) && (
            <div className={you ? "pt-5" : ""}>
              {you && <h3 className="type-section mb-2.5"><FitName px={21} least={15}>{gap ?? `After ${long(n)}`}</FitName></h3>}
              <Table cap={cap} standing={stood} n={n} who={who} late={n === last ? late : undefined} rest={all} onCast={onCast} />
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export type Reveal = { busy: boolean; go: () => void } | null;
/** What there is to do, at the foot of every one of its pages. `starting`: come here from the page before an episode starts, which is where watching it is. */
export function CapFoot({ show, g, cap, who, reveal, starting, onBack }: Omit<CapPageProps, "onCast"> & { reveal: Reveal; starting: number | null; onBack: () => void }) {
  const nav = useNav(), seasonId = show.header?.seasonId ?? "", turn = cap.turn, n = starting ?? g.through + 1;
  const going = useGoing(seasonId, n);
  const pick = () => openPick({ leagueId: g.leagueId });
  const watches = starting !== null || !!reveal, need = (turn?.owed ?? 0) > 0, can = !!turn && !need && (turn.canChange || turn.backs > 0);
  if (!need && !can && !watches) return null;
  const seen = { "data-week-reveal": true };
  const change = turn?.first ? "Change" : "Change one", until = turn?.until && !watches ? `Until ${lockTime(Date.parse(turn.until))}` : null;
  // (As they stand over it, in their cards.)
  const you = g.table.find((r) => r.you), cards = you ? linesOf(cap, you, g.through).map((l) => l.id) : [];
  const gone = turn && need ? [...turn.gone].sort((a, b) => cards.indexOf(a.id) - cards.indexOf(b.id)) : [];
  const watch = (yellow: boolean) => (starting !== null ? <Btn tone={yellow ? "must" : "optional"} wide data-back-to-start={n} className="!px-2" onClick={onBack}>Watch {itsName(show, n)}</Btn> : <Btn tone={yellow || going ? "must" : "optional"} data-watch-next={n} className="!px-2 w-full" onClick={() => (going ? going.rejoin() : nav.push(paths.watch(seasonId, n)))}>{going ? "Rejoin" : "Watch"} {itsName(show, n)}</Btn>);
  const saw = reveal && starting === null && <button type="button" {...seen} disabled={reveal.busy} onClick={reveal.go} className="nd-press mx-auto mt-1 block h-11 px-6 text-body font-semibold text-muted-foreground disabled:opacity-60">I&rsquo;ve seen it</button>;
  return (
    <div data-cap-foot data-toast-floor className="sticky bottom-0 z-[3] mt-auto border-t border-border bg-background px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">
      {gone.length > 0 && (
        <div data-back-to-you className="mb-3 flex min-h-[52px] items-center gap-3">
          {gone.length < 3 && <span className="flex flex-none gap-1">{gone.map((l) => <Face key={l.id} src={who.cast(l.id).photo} name={who.cast(l.id).name} out className="size-12 rounded-[3px] opacity-60" />)}</span>}
          <span className="min-w-0">
            <b className="block text-balance text-body font-semibold leading-tight">{`${list(gone.map((l) => who.cast(l.id).name))} went home`}</b>
            <span className="mt-1.5 flex items-center gap-1.5 whitespace-nowrap text-body">{gone.map((l) => <Tag key={l.id} n={l.cost} />)}back to you</span>
          </span>
        </div>
      )}
      {need ? (
        <>
          <Btn tone="must" wide data-cap-pick-open onClick={pick}>{pickWords({ ...turn!, need: turn!.owed })}</Btn>
          {/* (Watching it is a tap away, on Tonight: here it's the one thing they came for.) */}
          {starting !== null && <div className="mt-2">{watch(false)}</div>}
        </>
      ) : can ? (
        <>
          <div className={watches ? "grid grid-cols-[2fr_3fr] gap-2" : ""}>
            <Btn wide data-cap-change className="!px-2" onClick={pick}>{change}</Btn>
            {watches && watch(true)}
          </div>
          {saw}
        </>
      ) : starting !== null ? (
        watch(true)
      ) : (
        <WatchOrSeen show={show} n={n} yellow onSeen={reveal!.go} seen={seen} busy={reveal!.busy} />
      )}
      {until && <small data-cap-until className="mt-1.5 block text-center text-body-small text-muted-foreground">{until}</small>}
    </div>
  );
}
