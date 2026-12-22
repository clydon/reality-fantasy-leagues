"use client";

// The Episodes tab's second round (docs/design-round/episodes-round2.md): one episode, four ways. The rundown (the show's parts as
// chapters), the scorecard (lower thirds, then everyone at once), the highlight reel (one moment at a time), and the remix that takes the
// best of each. Every one reads the same moments, opens the same sheet and carries the same fixes. Development only.
import { useMemo, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { ChevronRight, Gamepad2, List, PencilLine, Play, Plus, RotateCcw, Users } from "lucide-react";
import { AnimatePresence, m, useReducedMotion } from "@/components/motion";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { openEpisodeAsk } from "../../show/episode-ask";
import { useOpenReveal } from "../../show/reveal";
import { aired, type Lab } from "../../show/tonight/data";
import { ArtField, Tag, useShowField } from "../../show/tonight/parts";
import { EASE, T } from "../../show/tonight/motion";
import { Sheet } from "../../ui/sheet";
import { AddSheet, MomentSheet, type Ctx } from "./fix";
import { FaceCard, FaceRow, Line, LowerThird, News, Num, Pic, Plate, Rail, StateTag, Stepper, VoteBoard, Worth, chipOf, tribeField, tribePlate, wayOf } from "./pieces";
import { newsFor, newsOf, useFixes } from "./store";
import { ended, eventOf, finalist, nightOf, partsOf, pointsFor, signed, startedBy, sum, whoOf, worthOf, type Moment, type Part } from "./moments";

export type Direction = "rundown" | "scorecard" | "reel" | "remix";
export interface EpisodeProps {
  ctx: Ctx;
  lab: Lab;
  ep: number;
  turn: string | null;
  bar: ReactNode;
  onEpisode: (n: number) => void;
}

// ---------- the episode, read once ----------

const isVote = (ctx: Ctx, x: Moment) => x.kind === "event" && eventOf(ctx.sc, x.type).entry?.type === "votes";
const isOutcome = (ctx: Ctx, x: Moment) => x.kind === "event" && eventOf(ctx.sc, x.type).outcome;
const leaving = (x: Moment) => x.kind === "elimination" && !ended(x) && !finalist(x);

/** The same way out on one night is one plate ("Kristin and Kilby"); each still opens as itself. */
function together(moments: Moment[]): Moment[] {
  const by = new Map<string, Moment>();
  for (const x of moments) {
    const k = `${x.type}:${finalist(x)}:${ended(x)}`;
    const had = by.get(k);
    by.set(k, had ? { ...had, key: `${had.key}+`, units: [...had.units, ...x.units], sources: had.sources } : x);
  }
  return [...by.values()];
}

function useEpisode({ ctx, lab, ep, turn }: Pick<EpisodeProps, "ctx" | "lab" | "ep" | "turn">) {
  const { facts, sc, game } = ctx;
  return useMemo(() => {
    const parts = partsOf(facts, ep, sc, game, turn);
    const moments = parts.flatMap((p) => p.moments);
    const left = parts.find((p) => p.id === "left") ?? null;
    const mine = startedBy(game, ep);
    const night = (n: string) => moments.filter((x) => x.units.some((u) => u.people.includes(n)));
    const names = [...new Set([...sc.cast.map((c) => c.name), ...moments.flatMap((x) => x.units.flatMap((u) => u.people))])].filter((n) => night(n).length);
    const worth = (n: string) => (game ? nightOf(game, ep, n) : night(n).filter((x) => !x.minor).length);
    const by = (a: string, b: string) => worth(b) - worth(a) || night(b).length - night(a).length;
    const row = lab.seen.find((e) => e.number === ep);
    return {
      parts,
      moments,
      left,
      mine,
      night,
      yours: names.filter((n) => mine.includes(n)).sort(by),
      others: names.filter((n) => !mine.includes(n)).sort(by),
      total: game ? sum(mine.map((n) => nightOf(game, ep, n))) : null,
      title: lab.titles[ep] ?? `Episode ${ep}`,
      line: [`Episode ${ep}`, aired(row?.airAt)?.replace(",", ""), row?.stage === "early" ? "Early results" : null].filter(Boolean).join(" · "),
    };
  }, [facts, sc, game, ep, turn, lab]);
}
type Night = ReturnType<typeof useEpisode>;

/** What's open over the page: a moment, a person's night, or Add; and the moment opened from a night goes back to it. */
function useSheets(ctx: Ctx, ep: number, e: Night) {
  const [moment, setMoment] = useState<{ mo: Moment; who?: string } | null>(null);
  const [person, setPerson] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  // A plate of two who left together: whichever it's about is asked first.
  const open = (mo: Moment) => setMoment({ mo });
  const sheets = (
    <>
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
        person && <NightSheet ctx={ctx} name={person} ep={ep} night={e.night(person)} onMoment={(mo) => setMoment({ mo, who: person })} onClose={() => setPerson(null)} />
      )}
      {adding != null && <AddSheet ctx={ctx} ep={ep} seed={adding} onClose={() => setAdding(null)} />}
    </>
  );
  return {
    open,
    person: setPerson,
    add: (t = "") => setAdding(t),
    sheets: (
      <>
        {sheets}
        {!moment && !person && adding == null && <LowerThird ep={ep} onAdd={() => setAdding("")} />}
      </>
    ),
  };
}

/** Fix something, in sight on every episode: the page then asks for the thing that's wrong (the cold read: nothing said you could). */
function FixButton() {
  const { fixing, setFixing } = useFixes();
  return (
    <button type="button" data-fix-something aria-pressed={fixing} onClick={() => setFixing(!fixing)} className="nd-press type-row flex h-11 flex-none items-center gap-1.5 rounded-[3px] bg-[rgba(16,14,21,.6)] pl-2.5 pr-3.5 font-bold text-white outline-1 -outline-offset-1 outline-white/45">
      <PencilLine className="size-[18px]" aria-hidden />
      Fix
    </button>
  );
}

/** One person's one night: how much, what made it (each a tap from its fix), and the door to their season. */
export function NightSheet({ ctx, name, ep, night, onMoment, onClose, stepper, toEpisode, noSeason }: { ctx: Ctx; name: string; ep: number; night: Moment[]; onMoment: (m: Moment) => void; onClose: () => void; stepper?: ComponentProps<typeof Sheet>["stepper"]; /** From Castaways: the whole episode. */ toEpisode?: boolean; /** Opened from their season already. */ noSeason?: boolean }) {
  const { game, facts, call } = ctx;
  const field = useShowField(ctx.show);
  const { fixes } = useFixes();
  const f = newsFor(fixes, ep, name);
  const gone = night.find(leaving);
  const rows = night.slice().sort((a, b) => Number(b.kind === "elimination") - Number(a.kind === "elimination") || Number(a.minor) - Number(b.minor));
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={call(name)} subtitle={`Episode ${ep}`} stepper={stepper}>
      <div data-night-sheet={name}>
        <div className="relative -mx-4 h-[132px] overflow-hidden text-white" style={{ background: gone ? "#171c28" : field.rest }}>
          <span className="absolute inset-y-0 right-0 w-[56%] [mask-image:linear-gradient(270deg,#000_55%,transparent)]">
            <Pic name={name} ctx={ctx} gone={!!gone} className="!size-full !rounded-none [&>img]:object-[50%_18%]" />
          </span>
          <span className="absolute inset-y-0 left-4 flex flex-col items-start justify-center gap-1.5">
            {game ? (
              <>
                <Num v={nightOf(game, ep, name)} className="type-score text-headline" />
                <span className="type-small">in {game.name}</span>
              </>
            ) : (
              <span className="type-head">{night.length} moments</span>
            )}
            {gone && <Tag tone="live">{wayOf(gone)}</Tag>}
            {f && <StateTag state={f.state} />}
          </span>
        </div>
        {night.length > 0 && <p className="type-label pb-1 pt-4 text-muted-foreground">Not right? Tap it</p>}
        {rows.map((x, i) => {
          const u = x.units.find((y) => y.people.includes(name));
          return (
            <button key={x.key} type="button" data-moment={x.key} onClick={() => onMoment(x)} className={`nd-press flex min-h-[52px] w-full items-center gap-3 py-2 text-left ${i ? "border-t border-border" : ""}`}>
              <span className="min-w-0 flex-1">
                <span className="type-row block">{x.label}</span>
                {u?.group && <small className="type-small block text-muted-foreground">With {u.name}</small>}
                <News f={f?.type === x.type ? f : undefined} className="mt-1" />
              </span>
              {game && <NightPoints n={sum(pointsFor(x, game, name, facts))} />}
              <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
            </button>
          );
        })}
        {!night.length && <p className="type-row py-4 text-muted-foreground">Nothing recorded that night</p>}
        <div className="mt-1 border-t border-border">
          {toEpisode && <Door icon={List} attr="episode" onClick={() => ctx.go({ tab: "episodes", ep })}>{`All of Episode ${ep}`}</Door>}
          {!(toEpisode && noSeason) && <Door icon={Users} attr="season" onClick={() => ctx.go({ tab: "cast", name })}>{`${call(name)}’s season`}</Door>}
        </div>
      </div>
    </Sheet>
  );
}
function Door({ icon: Icon, attr, onClick, children }: { icon: typeof Play; attr: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" data-door={attr} onClick={onClick} className="nd-press type-row flex min-h-[56px] w-full items-center gap-3 border-b border-border text-left font-bold last:border-b-0">
      <Icon className="size-5 flex-none text-muted-foreground" aria-hidden />
      <span className="flex-1">{children}</span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}
const NightPoints = ({ n }: { n: number }) => <b className={`type-num flex-none text-num ${n ? "" : "text-muted-foreground"}`}>{signed(n)}</b>;

// ---------- what every direction ends on ----------

function FootRow({ icon: Icon, children, ...rest }: { icon: typeof Play; children: ReactNode } & ComponentProps<"button">) {
  return (
    <button type="button" {...rest} className="nd-press flex min-h-[52px] w-full items-center gap-3 border-b border-border text-left last:border-b-0">
      <Icon className="size-5 flex-none text-muted-foreground" aria-hidden />
      <span className="type-row flex-1">{children}</span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}
function Foot({ ctx, ep, onAdd }: { ctx: Ctx; ep: number; onAdd: () => void }) {
  const openReveal = useOpenReveal();
  return (
    <section data-foot className="mx-4 mt-8">
      <button type="button" data-add-moment onClick={onAdd} className="nd-press type-button flex h-[52px] w-full items-center justify-center gap-2 rounded-[3px] bg-card outline-1 -outline-offset-1 outline-edge">
        <Plus className="size-5" aria-hidden />
        Add something missing
      </button>
      <div className="mt-3 rounded-[4px] bg-card px-3.5">
        {ctx.game && (
          <NavLink href={paths.game(ctx.seasonId, ctx.game.id, ep)} className="nd-press flex min-h-[52px] items-center gap-3 border-b border-border">
            <Gamepad2 className="size-5 flex-none text-muted-foreground" aria-hidden />
            <span className="type-row flex-1">Your games that night</span>
            <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
          </NavLink>
        )}
        <FootRow icon={Play} onClick={() => openReveal(ep, { replay: true })}>Replay the reveal</FootRow>
        <FootRow icon={RotateCcw} onClick={() => openEpisodeAsk(ep, { again: true })}>Check the whole episode again</FootRow>
      </div>
    </section>
  );
}

/** Your night, as a door to your game: the sum of your people's numbers under it, in every state. */
function YourNight({ ctx, ep, total, className = "" }: { ctx: Ctx; ep: number; total: number | null; className?: string }) {
  if (!ctx.game || total == null) return null;
  return (
    <NavLink href={paths.game(ctx.seasonId, ctx.game.id, ep)} data-your-night className={`nd-press flex min-h-11 items-center gap-2 ${className}`}>
      <span className="type-row flex-1 font-medium">You in {ctx.game.name}</span>
      <b data-your-total>
        <Num v={total} className="type-num text-num-lead" />
      </b>
      <ChevronRight className="size-4 flex-none opacity-70" aria-hidden />
    </NavLink>
  );
}

/** A part of the night with nobody in it: a place for a missing winner to be missing from. */
function Gap({ p, onAdd, className = "" }: { p: Part; onAdd: (t: string) => void; className?: string }) {
  return (
    <button type="button" data-gap={p.gap!.type} onClick={() => onAdd(`won ${p.gap!.label.toLowerCase()}`)} className={`nd-press flex min-h-[56px] w-full items-center gap-3 bg-card px-4 text-left ${className}`}>
      <span className="type-row min-w-0 flex-1 font-normal text-muted-foreground">{p.name}: no winner recorded</span>
      <span className="type-row flex items-center gap-1.5 font-bold">
        <Plus className="size-[18px]" aria-hidden />
        Add
      </span>
    </button>
  );
}

function Everyone({ ctx, ep, e, onPerson, className = "" }: { ctx: Ctx; ep: number; e: Night; onPerson: (n: string) => void; className?: string }) {
  const card = (n: string, i: number) => <FaceCard key={n} i={i} name={n} night={e.night(n)} points={ctx.game ? nightOf(ctx.game, ep, n) : null} ctx={ctx} ep={ep} yours={e.mine.includes(n)} onOpen={() => onPerson(n)} />;
  const board = "grid grid-cols-3 gap-1.5";
  return (
    <section data-everyone className={`px-4 ${className}`}>
      {e.yours.length > 0 && (
        <>
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h3 className="type-section">Your team</h3>
            <span className="flex items-baseline gap-2">
              <span className="type-small text-muted-foreground">{ctx.game!.name}</span>
              <b data-your-total>
                <Num v={e.total ?? 0} className="type-num text-num-lead" />
              </b>
            </span>
          </div>
          <div className={board}>{e.yours.map(card)}</div>
        </>
      )}
      <h3 className={`type-section mb-3 ${e.yours.length ? "mt-7" : ""}`}>{e.yours.length ? "Everyone else" : "Everyone"}</h3>
      <div className={board}>{e.others.map(card)}</div>
    </section>
  );
}

// ---------- the rundown ----------

export function Rundown(p: EpisodeProps) {
  const { ctx, lab, ep, bar, onEpisode } = p;
  const e = useEpisode(p);
  const s = useSheets(ctx, ep, e);
  // The show's own order, and who left last, as the show does it.
  const run = [...e.parts.filter((x) => x.id !== "left"), ...(e.left ? [e.left] : [])];
  const along = run.findIndex((x) => x.id === "along");
  const tribal = run.findIndex((x) => x.moments.some((y) => isVote(ctx, y)));
  if (along > tribal && tribal >= 0) run.splice(tribal, 0, ...run.splice(along, 1));
  return (
    <div data-direction="rundown">
      <ArtField show={ctx.show} className="pb-5">
        {bar}
        <div className="mt-3">
          <Rail lab={lab} ep={ep} onPick={onEpisode} />
        </div>
        <div className="px-4 pt-[92px]">
          <h2 className="type-title text-headline [text-wrap:balance]">{e.title}</h2>
          <span className="mt-2 flex items-center justify-between gap-3">
            <p className="type-row font-medium text-white/85">{e.line}</p>
            <FixButton />
          </span>
          <YourNight ctx={ctx} ep={ep} total={e.total} className="mt-2 border-t border-white/25" />
        </div>
      </ArtField>
      {run.map((part) => {
        const big = part.id === "left" ? together(part.moments) : part.moments.filter((x) => isOutcome(ctx, x) || x.kind === "group");
        const votes = part.moments.filter((x) => isVote(ctx, x));
        const small = part.id === "left" ? [] : part.moments.filter((x) => !big.includes(x) && !votes.includes(x));
        return (
          <section key={part.id} data-part={part.id} className="pt-8">
            <h3 className="type-section mb-3 px-4">{part.name}</h3>
            {part.gap && <Gap p={part} onAdd={s.add} />}
            <div className="flex flex-col gap-0.5">
              {big.map((x) => (
                <Plate key={x.key} mo={x} ctx={ctx} h={part.id === "left" ? 264 : 188} big={part.id === "left"} onOpen={() => s.open(x)} />
              ))}
            </div>
            <VoteBoard moments={votes} ctx={ctx} onOpen={s.open} className="mx-4" />
            {small.length > 0 && (
              <div className={`px-4 ${big.length || votes.length ? "pt-1" : ""}`}>
                {small.map((x, i) => (
                  <Line key={x.key} mo={x} ctx={ctx} onOpen={() => s.open(x)} first={!i} />
                ))}
              </div>
            )}
          </section>
        );
      })}
      <Foot ctx={ctx} ep={ep} onAdd={() => s.add()} />
      {s.sheets}
    </div>
  );
}

// ---------- the scorecard ----------

/** One result as a lower third: what it was on the slanted tag, the faces, the names, what it was worth. */
function Third({ mo, ctx, word, onOpen, i }: { mo: Moment; ctx: Ctx; word: string; onOpen: () => void; i: number }) {
  const { fixes } = useFixes();
  const calm = useReducedMotion();
  const out = leaving(mo);
  const tone = out ? "bg-live text-live-foreground" : ended(mo) ? "bg-good text-good-foreground" : "bg-quiet-tag text-quiet-tag-foreground";
  return (
    <m.button type="button" data-moment={mo.key} onClick={onOpen} initial={calm ? false : { x: -32, opacity: 0.3 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: T.standard, delay: 0.08 + i * 0.07, ease: EASE }} className="nd-press flex min-h-[68px] w-full items-stretch overflow-hidden bg-plate text-left text-plate-foreground">
      <span className={`type-caption relative z-[1] -mr-3 flex flex-none items-center pl-4 pr-5 leading-[1.05] [clip-path:polygon(0_0,100%_0,calc(100%_-_14px)_100%,0_100%)] ${tone} ${word.length > 11 ? "w-[132px] text-detail" : "w-[104px] text-body"}`}>{word}</span>
      {mo.units.every((u) => u.group) ? (
        // A tribe: its colour with its name on it, its people beside it.
        <span className="flex min-w-0 flex-1 flex-col">
          {mo.units.map((u) => (
            <span key={u.name} className="flex min-h-[34px] flex-1 items-center gap-2.5 pl-6 pr-2 text-white" style={{ background: `linear-gradient(90deg, ${tribeField(ctx, u.name)} 40%, transparent)` }}>
              <b className="type-caption w-[52px] flex-none text-num leading-none">{u.name}</b>
              <FaceRow names={u.people} ctx={ctx} size={26} max={5} on="var(--plate)" />
            </span>
          ))}
          <News f={newsOf(fixes, mo.ep, mo.type)} className="py-1.5 pl-6" />
        </span>
      ) : (
        <>
          <span className="flex flex-none">
            {mo.units.slice(0, 3).map((u) => (
              <span key={u.name} className="relative block w-14 overflow-hidden">
                <Pic name={u.name} ctx={ctx} gone={out} className="!absolute inset-0 !rounded-none" />
              </span>
            ))}
          </span>
          <span className="flex min-w-0 flex-1 flex-col justify-center gap-1 py-2 pl-3">
            <b className="type-caption text-num leading-[.98]">{mo.units.length > 3 ? `${mo.units.length} people` : mo.units.length > 2 ? whoOf(mo.units, ctx.call, 2) : mo.units.map((u) => <span key={u.name} className="block">{ctx.call(u.name)}</span>)}</b>
            <News f={newsOf(fixes, mo.ep, mo.type)} />
          </span>
        </>
      )}
      <span className="flex flex-none items-center gap-1 pr-3">
        <Worth mo={mo} ctx={ctx} />
      </span>
    </m.button>
  );
}

export function Scorecard(p: EpisodeProps) {
  const { ctx, lab, ep, bar, onEpisode } = p;
  const e = useEpisode(p);
  const s = useSheets(ctx, ep, e);
  const top = [
    ...together(e.left?.moments ?? []).map((x) => ({ x, word: ended(x) ? "Winner" : finalist(x) ? "Finalist" : wayOf(x) })),
    ...e.moments.filter((x) => isOutcome(ctx, x)).map((x) => ({ x, word: e.parts.find((q) => q.id === x.part)!.name })),
  ];
  // Nobody left and nothing to win: the night's biggest moments.
  const lead = top.length ? top : e.moments.filter((x) => !x.minor).slice(0, 3).map((x) => ({ x, word: chipOf(x, ctx) }));
  const votes = e.moments.filter((x) => isVote(ctx, x));
  return (
    <div data-direction="scorecard">
      <ArtField show={ctx.show} wash="side" className="pb-4">
        {bar}
        <div className="pt-5">
          <Stepper lab={lab} ep={ep} onPick={onEpisode}>
            <span className="block text-center">
              <h2 className="type-title text-headline">Episode {ep}</h2>
              <span className="type-row mt-1.5 block font-medium text-white/85">{e.title}</span>
            </span>
          </Stepper>
        </div>
        <div className="mt-3 flex justify-end px-4">
          <FixButton />
        </div>
        <div className="mt-3 flex flex-col gap-0.5">
          {lead.map(({ x, word }, i) => (
            <Third key={x.key} i={i} mo={x} ctx={ctx} word={word} onOpen={() => s.open(x)} />
          ))}
        </div>
      </ArtField>
      {e.parts.filter((x) => x.gap).map((x) => <Gap key={x.id} p={x} onAdd={s.add} className="border-t border-border" />)}
      <Everyone ctx={ctx} ep={ep} e={e} onPerson={s.person} className="pt-4" />
      {votes.length > 0 && (
        <section className="px-4 pt-8">
          <h3 className="type-section mb-3">How they voted</h3>
          <VoteBoard moments={votes} ctx={ctx} onOpen={s.open} />
        </section>
      )}
      <Foot ctx={ctx} ep={ep} onAdd={() => s.add()} />
      {s.sheets}
    </div>
  );
}

// ---------- the highlight reel ----------

/** One moment, the whole screen: its picture, who, what, who says so, what it was worth, and the one question. */
function ReelCard({ mo, ctx, part, onOpen }: { mo: Moment; ctx: Ctx; part: string; onOpen: () => void }) {
  const { fixes } = useFixes();
  const field = useShowField(ctx.show);
  const ns = mo.units.flatMap((u) => u.people);
  const out = leaving(mo);
  const tribes = mo.units.every((u) => u.group);
  const f = newsOf(fixes, mo.ep, mo.type);
  const cols = ns.length === 1 ? "" : ns.length === 2 ? "grid-cols-2" : ns.length === 4 ? "grid-cols-2" : ns.length <= 9 ? "grid-cols-3" : "grid-cols-4";
  return (
    <article data-reel-card={mo.key} className="relative flex h-full w-[calc(100%-44px)] flex-none snap-center flex-col overflow-hidden rounded-[4px] bg-card">
      <span className="relative block min-h-0 flex-1 overflow-hidden" style={{ background: out ? "#171c28" : field.rest }}>
        {tribes ? (
          <span className="absolute inset-0 flex flex-col">
            {mo.units.map((u, i) => (
              <span key={u.name} className={`flex min-h-0 flex-1 flex-col justify-end gap-3 px-4 ${i === mo.units.length - 1 ? "pb-12" : "pb-5"}`} style={{ background: tribePlate(ctx, u.name) }}>
                <b className="type-caption text-headline leading-[.9] text-white">{u.name}</b>
                <FaceRow names={u.people} ctx={ctx} size={48} max={8} on="rgba(0,0,0,.25)" />
              </span>
            ))}
          </span>
        ) : (
          <span className={`absolute inset-0 grid gap-px ${cols}`}>
            {ns.map((n) => (
              <span key={n} className="relative min-h-0">
                <Pic name={n} ctx={ctx} gone={out} className="!absolute inset-0 !rounded-none" />
                {ns.length > 2 && <b className="type-caption absolute inset-x-0 bottom-0 truncate bg-[linear-gradient(180deg,transparent,rgba(8,10,16,.85))] px-2 pb-1.5 pt-5 text-body-small text-white">{ctx.call(n)}</b>}
              </span>
            ))}
          </span>
        )}
        {(tribes || ns.length < 3) && <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-[linear-gradient(180deg,transparent,var(--card))]" />}
        <Tag tone={out ? "live" : "quiet"} className="absolute left-0 top-4 !py-1.5 !pl-3.5 !pr-5">{out ? wayOf(mo) : part}</Tag>
      </span>
      <span className={`relative block px-4 pb-4 ${!tribes && ns.length > 2 ? "" : "-mt-8"}`}>
        {!tribes && ns.length <= 2 && <b className="type-caption block text-headline leading-[.92] [text-wrap:balance]">{whoOf(mo.units, ctx.call)}</b>}
        <span className="type-head mt-2 block">{mo.label}</span>
        <span className="mt-2 flex min-h-9 items-center justify-between gap-3">
          <span className="type-small min-w-0 text-muted-foreground">{mo.sources.length ? `${mo.sources[0].name}${mo.sources.length > 1 ? ` and ${mo.sources.length - 1} more` : ""}` : "Added by hand"}</span>
          <Worth mo={mo} ctx={ctx} />
        </span>
        <News f={f} className="mt-1" />
        <button type="button" data-moment={mo.key} onClick={onOpen} className="nd-press type-button mt-3 flex h-12 w-full items-center justify-center rounded-[3px] outline-1 -outline-offset-1 outline-edge">
          Not right?
        </button>
      </span>
    </article>
  );
}

export function Reel(p: EpisodeProps) {
  const { ctx, lab, ep, bar, onEpisode } = p;
  const e = useEpisode(p);
  const s = useSheets(ctx, ep, e);
  const rail = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const order = [...e.parts.filter((x) => x.id !== "left"), ...(e.left ? [e.left] : [])];
  const cards = order.flatMap((part) => (part.id === "left" ? together(part.moments) : part.moments.filter((x) => !isVote(ctx, x) && !x.minor)).map((mo) => ({ mo, part: part.name })));
  const votes = e.moments.filter((x) => isVote(ctx, x));
  const n = cards.length + 1;
  const read = () => {
    const el = rail.current;
    if (el) setAt(Math.round(el.scrollLeft / (el.firstElementChild as HTMLElement).offsetWidth));
  };
  return (
    <div data-direction="reel" className="flex h-[calc(100svh-66px)] flex-col">
      <ArtField show={ctx.show} wash="side" className="flex-none pb-3">
        {bar}
        <div className="pt-3">
          <Stepper lab={lab} ep={ep} onPick={onEpisode}>
            <span className="block text-center">
              <h2 className="type-section">Episode {ep}</h2>
              <span className="type-small mt-1 block text-white/85">{e.title}</span>
            </span>
          </Stepper>
        </div>
        <span className="type-small mt-3 block px-4 text-white/85">{at < cards.length ? `Moment ${at + 1} of ${cards.length}` : "Your night"}</span>
        <span aria-hidden className="mt-1.5 flex gap-1 px-4">
          {Array.from({ length: n }, (_, i) => (
            <i key={i} className="relative h-[3px] flex-1 overflow-hidden bg-white/25">
              <m.i className="absolute inset-0 origin-left bg-white" initial={false} animate={{ scaleX: i <= at ? 1 : 0 }} transition={{ duration: T.standard, ease: EASE }} />
            </i>
          ))}
        </span>
      </ArtField>
      <div ref={rail} onScroll={read} data-reel role="group" aria-label={`Episode ${ep}, ${n} cards`} className="flex min-h-0 flex-1 snap-x snap-mandatory gap-2.5 overflow-x-auto px-[22px] pb-4 pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {cards.map(({ mo, part }) => (
          <ReelCard key={`${mo.type}${mo.key.includes("individual") ? mo.key : ""}`} mo={mo} ctx={ctx} part={part} onOpen={() => s.open(mo)} />
        ))}
        <article data-reel-card="end" className="flex h-full w-[calc(100%-44px)] flex-none snap-center flex-col overflow-y-auto rounded-[4px] bg-card pb-4 pt-5">
          <YourNight ctx={ctx} ep={ep} total={e.total} className="px-4" />
          {votes.length > 0 && (
            <>
              <h3 className="type-section px-4 pt-4">How they voted</h3>
              <VoteBoard moments={votes} ctx={ctx} onOpen={s.open} />
            </>
          )}
          <Foot ctx={ctx} ep={ep} onAdd={() => s.add()} />
        </article>
      </div>
      {s.sheets}
    </div>
  );
}

// ---------- the remix ----------

/**
 * The best of the three: who left first, at the rundown's size; what was won as the scorecard's lower thirds, so your team is in the first view;
 * everyone's night on their face with what each thing scored (nothing small is a row, and two lines that can't both be true sit together); the
 * vote as a board; and the reel's plain question, Not right?, on whatever you open.
 */
export function Remix(p: EpisodeProps) {
  const { ctx, lab, ep, bar, onEpisode } = p;
  const e = useEpisode(p);
  const s = useSheets(ctx, ep, e);
  const calm = useReducedMotion();
  const ends = together(e.left?.moments ?? []);
  const won = e.moments.filter((x) => isOutcome(ctx, x));
  const moved = e.moments.filter((x) => x.kind === "group");
  const gaps = e.parts.filter((x) => x.gap);
  const votes = e.moments.filter((x) => isVote(ctx, x));
  // Nobody left and nothing won (Below Deck): the night's biggest moment leads instead.
  const rest = e.moments.filter((x) => !x.minor && !won.includes(x) && x.kind === "event");
  const lead = ends.length ? ends : won.length ? [] : rest.sort((a, b) => Math.abs(worthOf(b, ctx.game, ctx.facts) ?? 0) - Math.abs(worthOf(a, ctx.game, ctx.facts) ?? 0) || a.units.length - b.units.length).slice(0, 1);
  return (
    <div data-direction="remix">
      <ArtField show={ctx.show} wash="side" className="pb-4">
        {bar}
        <div className="mt-3">
          <Rail lab={lab} ep={ep} onPick={onEpisode} />
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <m.div key={ep} className="px-4 pt-5" initial={calm ? { opacity: 0 } : { y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: T.standard, ease: EASE }}>
            <h2 className="type-title text-headline-card [text-wrap:balance]">{e.title}</h2>
            <span className="mt-1.5 flex items-center justify-between gap-3">
              <p className="type-row font-medium text-white/85">{e.line}</p>
              <FixButton />
            </span>
          </m.div>
        </AnimatePresence>
      </ArtField>
      <div key={ep} className="flex flex-col gap-0.5">
        {lead.map((x, i) => (
          <Plate key={x.key} mo={x} ctx={ctx} h={i ? 148 : ended(x) ? 300 : 196} big={!i} onOpen={() => s.open(x)} />
        ))}
        {won.map((x, i) => (
          <Third key={x.key} i={i} mo={x} ctx={ctx} word={e.parts.find((q) => q.id === x.part)!.name} onOpen={() => s.open(x)} />
        ))}
        {gaps.map((x) => <Gap key={x.id} p={x} onAdd={s.add} />)}
      </div>
      {moved.length > 0 && (
        <section className="px-4 pt-8">
          <h3 className="type-section mb-2">{e.parts.find((x) => x.id === "moved")?.name}</h3>
          {moved.map((x, i) => (
            <Line key={x.key} mo={x} ctx={ctx} onOpen={() => s.open(x)} first={!i} />
          ))}
        </section>
      )}
      <Everyone key={`all${ep}`} ctx={ctx} ep={ep} e={e} onPerson={s.person} className="pt-8" />
      {votes.length > 0 && (
        <section className="px-4 pt-8">
          <h3 className="type-section mb-3">How they voted</h3>
          <VoteBoard moments={votes} ctx={ctx} onOpen={s.open} />
        </section>
      )}
      <Foot ctx={ctx} ep={ep} onAdd={() => s.add()} />
      {s.sheets}
    </div>
  );
}
