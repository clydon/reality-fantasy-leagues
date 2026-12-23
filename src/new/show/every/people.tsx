"use client";

// Castaways' Stats, by person (docs/PLAN-every-stat.md): someone whole (what they lead, their votes night by night, every stat with their place
// in it, and the way to their story), and two people side by side.
import { useState } from "react";
import { BookOpen, ChevronDown, ChevronRight, UsersRound } from "lucide-react";
import { bioLine, propsLine } from "@/lib/cast-props-words";
import { VOTES, allOf, leads, nightsOf, numberOf, placeWords, tellingOf, topOf, type Person, type Standing, type Stat } from "@/lib/stats/every";
import { listed } from "../record/moments";
import { useSeasonStats } from "../../data";
import { useNav } from "../../nav";
import { paths } from "../../routes";
import { FitLine, FitName } from "../../ui/fit-line";
import { Sheet } from "../../ui/sheet";
import { useGameDrill } from "../game-sheets";
import { upTo, useRanks } from "./home";
import { Door, FaceRow, Pic, SubBar, press, type Ctx } from "./pieces";
import { AFTER } from "./stat";

// ---------- a person, whole ----------

export function PersonPage({ ctx, p }: { ctx: Ctx; p: Person }) {
  const { book, seasonId, show } = ctx;
  const nav = useNav();
  const ranks = useRanks(ctx);
  const [picking, setPicking] = useState(false);
  // Their story: the castaway's sheet as every other screen opens it (who they are, what they hold, an episode at a time, who has them).
  // Something wrong on one of its episodes is fixed where the results are: that episode's page, on them (record/), once the sheets are down.
  const drill = useGameDrill(show, { onFlag: show.readOnly ? null : (episode, who) => setTimeout(() => nav.push(paths.episode(seasonId, episode, { who })), AFTER) });
  const about = useSeasonStats(seasonId, ctx.couchId).data;
  const them = about?.cast.find((c) => c.name === p.name);
  const mine = (s: Stat) => ranks.get(s.key)?.find((r) => r.name === p.name);
  const ways = book.parts.find((x) => x.id === "waysOut")?.stats ?? [];
  const best = tellingOf(book)
    .filter((s) => leads(s, ranks.get(s.key)!, p.name))
    .sort((a, b) => topOf(a, ranks.get(a.key)!).length - topOf(b, ranks.get(b.key)!).length || mine(b)!.v - mine(a)!.v)
    .slice(0, 3);
  const how = ways.find((s) => mine(s));
  const nights = allOf(p.last).filter((e) => book.wrote.get(e)?.some(([a, b]) => a === p.name || b === p.name) || book.by.get(VOTES.against)?.cell(p.name, e).k === "num");
  const open = (s: Stat) => nav.open(paths.stat(seasonId, s.key, { who: p.name }));
  return (
    <section data-every-stat="person" data-person-page={p.name} className="pb-6">
      <SubBar ctx={ctx} />
      <div className="relative isolate h-[172px] overflow-hidden bg-plate text-white">
        {/* Narrow enough that a headshot (two by three) is a whole face: at two thirds of the page it was cut at the nose. */}
        <Pic p={p} wide gone={p.grey} className="inset-y-0 right-0 w-[54%] [mask-image:linear-gradient(270deg,#000_60%,transparent)] [&>img]:object-[50%_12%]" />
        <span className="absolute inset-x-4 bottom-4 flex flex-col items-start gap-1.5">
          <h1 className="type-title w-[70%] text-headline [text-shadow:0_1px_10px_rgba(0,0,0,.55)]">
            <FitLine two="first" leading={0.86} sizes={[40, 36, 32, 28, 24]}>
              {p.first}
            </FitLine>
          </h1>
          <span className="type-row [text-shadow:0_1px_6px_rgba(0,0,0,.7)]">{how ? `${how.label}, ${ctx.episode} ${p.last}` : ctx.complete ? "" : "Still in"}</span>
        </span>
      </div>
      {best.length > 0 && (
        <div data-best className="flex flex-col gap-0.5 pt-0.5">
          {best.map((s) => (
            <button key={s.key} type="button" data-best-stat={s.key} onClick={() => open(s)} className={`${press} flex min-h-[68px] w-full items-center gap-3 bg-plate px-4 py-2.5 text-plate-foreground`}>
              <span className="min-w-0 flex-1">
                <b className="type-caption block text-num leading-none">{s.label}</b>
                <span className="type-small mt-1 block text-plate-muted">{[`${placeWords(s, ranks.get(s.key)!, p.name)}${upTo(s, ctx)}`, nightsOf(s, p, allOf(book.mark), ctx.ep)].filter(Boolean).join(" · ")}</span>
              </span>
              <b className="type-num flex-none text-headline-card [word-spacing:.12em]">{numberOf(s, mine(s)!)}</b>
            </button>
          ))}
        </div>
      )}
      <Door icon={UsersRound} attr="compare" onClick={() => setPicking(true)} className="px-4">{`Compare ${p.first} with someone`}</Door>
      <Door icon={BookOpen} attr="story" onClick={() => drill.open({ kind: "cast", name: p.name, lens: null })} line={bioLine(them?.bio) || propsLine(them?.props, about?.properties) || undefined} className="px-4">{`${p.first}’s story`}</Door>
      {nights.length > 0 && <TheirVotes ctx={ctx} p={p} nights={nights} onOpen={() => nav.open(paths.stat(seasonId, VOTES.chart, { who: p.name }))} />}
      {book.parts.map((part) => {
        const rows = part.stats.filter((s) => mine(s));
        if (!rows.length || part.id === "waysOut") return null;
        return (
          <section key={part.id} className="px-4 pt-6">
            <h2 className="type-label pb-1 text-muted-foreground">{part.label}</h2>
            {rows.map((s) => (
              <button key={s.key} type="button" data-their-stat={s.key} onClick={() => open(s)} className={`${press} -mx-4 flex min-h-[56px] w-[calc(100%+32px)] items-center gap-3 border-b border-border px-4 py-1.5`}>
                <span className="min-w-0 flex-1">
                  <span className="type-row block leading-tight">{s.label}</span>
                  <span className="type-small block text-muted-foreground">{s.secret ? s.def : `${placeWords(s, ranks.get(s.key)!, p.name)}${upTo(s, ctx)}`}</span>
                </span>
                <b className="type-num flex-none text-num [word-spacing:.12em]">{numberOf(s, mine(s)!)}</b>
                <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
              </button>
            ))}
          </section>
        );
      })}
      <PickPerson open={picking} onOpenChange={setPicking} title={`${p.first} and who?`} ctx={ctx} except={[p.name]} onPick={(name) => nav.push(paths.person(seasonId, p.name, name))} />
      {drill.sheets}
    </section>
  );
}

/** Their votes, a night a row: whose name they wrote, and who wrote theirs. */
function TheirVotes({ ctx, p, nights, onOpen }: { ctx: Ctx; p: Person; nights: number[]; onOpen: () => void }) {
  const { book } = ctx;
  const [all, setAll] = useState(false);
  const shown = all || nights.length <= 8 ? nights : nights.slice(-6);
  return (
    <section data-their-votes className="px-4 pt-7">
      <button type="button" onClick={onOpen} className={`${press} flex min-h-11 w-full items-center gap-2`}>
        <h2 className="type-section min-w-0 flex-1 [overflow-wrap:anywhere]">{p.first}’s votes</h2>
        <span className="type-small text-muted-foreground">Everyone’s</span>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </button>
      <div className="type-small grid grid-cols-[34px_1fr_1fr] items-end gap-2 border-b border-border pb-1.5 text-muted-foreground">
        <span>{ctx.ep}</span>
        <span>Voted for</span>
        <span>Voted against {p.first}</span>
      </div>
      {shown.map((e) => {
        const wrote = book.wrote.get(e) ?? [];
        const to = book.who.get(wrote.find(([a]) => a === p.name)?.[1] ?? "");
        const by = [...new Set(wrote.filter(([, b]) => b === p.name).map(([a]) => a))].flatMap((n) => book.who.get(n) ?? []);
        const right = !!to && !!book.votedOut.get(e)?.includes(to.name);
        // The pages' own count, which can be more than the names they give.
        const count = book.by.get(VOTES.against)?.cell(p.name, e);
        const votes = count?.k === "num" ? count.v : by.length;
        return (
          <div key={e} data-their-vote={e} className="grid min-h-[52px] grid-cols-[34px_1fr_1fr] items-center gap-2 border-b border-border py-1">
            <b className="type-num text-num-row text-muted-foreground">{e}</b>
            <span className="flex min-w-0 items-center gap-2">
              {to ? (
                <>
                  <span className="relative block flex-none overflow-hidden rounded-[2px]">
                    <Pic p={to} size={36} />
                    {right && <i aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-good" />}
                  </span>
                  <span className="min-w-0">
                    <span className="type-row block leading-tight">
                      <FitName px={15}>{to.first}</FitName>
                    </span>
                    {right && <span className="block text-badge text-muted-foreground">Voted right</span>}
                  </span>
                </>
              ) : (
                <span className="type-small text-muted-foreground">Not known</span>
              )}
            </span>
            <span className="flex min-w-0 items-center gap-2">
              {by.length > 0 && <FaceRow people={by} size={28} max={4} grey={false} />}
              <b className="type-num text-num-row">{votes || ""}</b>
              {votes > 0 && !by.length && <span className="type-small text-muted-foreground">Not said who</span>}
            </span>
          </div>
        );
      })}
      {shown.length < nights.length && (
        <button type="button" data-all-votes onClick={() => setAll(true)} className="nd-press type-row flex min-h-11 w-full items-center gap-2 text-muted-foreground">
          All {nights.length} nights
          <ChevronDown className="size-4" aria-hidden />
        </button>
      )}
    </section>
  );
}

function PickPerson({ open, onOpenChange, title, ctx, except, onPick }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; ctx: Ctx; except: string[]; onPick: (name: string) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={title}>
      <div data-pick-person className="grid grid-cols-4 gap-x-2 gap-y-3 pb-5 pt-1">
        {ctx.book.people
          .filter((p) => !except.includes(p.name))
          .sort((a, b) => b.last - a.last || a.name.localeCompare(b.name))
          .map((p) => (
            <button
              key={p.name}
              type="button"
              data-pick={p.name}
              onClick={() => {
                onOpenChange(false);
                onPick(p.name);
              }}
              className="nd-press min-w-0 self-start text-center"
            >
              <Pic p={p} gone={p.grey} className="aspect-square w-full" />
              <span className="mt-1 block text-detail font-semibold">
                <FitName px={13}>{p.first}</FitName>
              </span>
            </button>
          ))}
      </div>
    </Sheet>
  );
}

// ---------- two, side by side ----------

export function TwoPage({ ctx, a, b }: { ctx: Ctx; a: Person; b: Person }) {
  const { book, seasonId } = ctx;
  const nav = useNav();
  const ranks = useRanks(ctx);
  const [swap, setSwap] = useState<"a" | "b" | null>(null);
  const at = (s: Stat, p: Person): Standing => ranks.get(s.key)?.find((r) => r.name === p.name) ?? { ...p, v: 0, tries: 0 };
  // How often they wrote the same name, of the nights both votes are known.
  const both = [...book.wrote.values()].map((w) => [w.find(([by]) => by === a.name)?.[1], w.find(([by]) => by === b.name)?.[1]]).filter(([x, y]) => x && y);
  const together = both.filter(([x, y]) => x === y).length;
  const said = [
    [a, b],
    [b, a],
  ]
    .map(([x, y]) => ({ x, y, eps: [...book.wrote].filter(([, w]) => w.some(([by, to]) => by === x.name && to === y.name)).map(([e]) => e).sort((p, q) => p - q) }))
    .filter((r) => r.eps.length);
  const ways = book.parts.find((x) => x.id === "waysOut")?.stats ?? [];
  const wayFor = (p: Person) => ways.find((s) => ranks.get(s.key)?.some((r) => r.name === p.name))?.label ?? (ctx.complete ? "" : "Still in");
  const head = (p: Person, side: "a" | "b") => (
    <button type="button" data-swap={side} onClick={() => setSwap(side)} aria-label={`${p.first}, ${wayFor(p)}. Pick someone else`} className="nd-press relative block h-[164px] min-w-0 flex-1 overflow-hidden bg-plate text-left text-white">
      <Pic p={p} wide gone={p.grey} className="inset-0 [&>img]:object-[50%_38%]" />
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-3/5 bg-[linear-gradient(180deg,transparent,rgba(8,10,16,.86))]" />
      <span className={`absolute inset-x-3 bottom-2.5 flex items-center gap-1.5 ${side === "b" ? "flex-row-reverse" : ""}`}>
        <span className={`min-w-0 ${side === "b" ? "text-right" : ""}`}>
          <b className="type-caption block text-headline-card leading-[.94]">
            <FitLine two="first" leading={0.94} className="name-gap" sizes={[30, 27, 24, 21, 18]}>
              {p.first}
            </FitLine>
          </b>
          <span className="type-small mt-1 block truncate leading-none">{wayFor(p)}</span>
        </span>
        <ChevronDown className="size-4 flex-none opacity-80" aria-hidden />
      </span>
    </button>
  );
  return (
    <section data-every-stat="two" className="pb-6">
      <SubBar ctx={ctx} />
      <h1 className="sr-only">
        {a.first} and {b.first}, side by side
      </h1>
      <div className="flex gap-0.5">
        {head(a, "a")}
        {head(b, "b")}
      </div>
      {both.length > 0 && (
        <div data-together className="border-b border-border px-4 py-3.5">
          <span className="flex items-baseline gap-2.5">
            <b className="type-num text-headline-card [word-spacing:.12em]">
              {together} of {both.length}
            </b>
            <span className="type-row">votes the same</span>
          </span>
          {said.map((r) => (
            <span key={r.x.name} className="type-small mt-1 block text-muted-foreground">
              {r.x.first} voted for {r.y.first} in {ctx.ep} {listed(r.eps.map(String), 9)}
            </span>
          ))}
        </div>
      )}
      {book.parts.map((part) => {
        const rows = part.stats.filter((s) => s.unit !== "faces" && part.id !== "waysOut" && (at(s, a).v || at(s, b).v));
        if (!rows.length) return null;
        return (
          <section key={part.id} className="px-4 pt-5">
            <h2 className="type-label pb-1 text-center text-muted-foreground">{part.label}</h2>
            {rows.map((s) => (
              <Versus key={s.key} s={s} say={`${s.label}${upTo(s, ctx)}`} x={at(s, a)} y={at(s, b)} top={s.unit === "share" ? 1 : Math.max(1, ...ranks.get(s.key)!.map((r) => r.v))} onOpen={() => nav.open(paths.stat(seasonId, s.key))} />
            ))}
          </section>
        );
      })}
      <PickPerson open={!!swap} onOpenChange={(o) => !o && setSwap(null)} title="Pick someone" ctx={ctx} except={[a.name, b.name]} onPick={(name) => setTimeout(() => nav.replace(swap === "a" ? paths.person(seasonId, name, b.name) : paths.person(seasonId, a.name, name)), AFTER)} />
    </section>
  );
}

/** One stat, both numbers on one scale from a shared middle: whoever's ahead is lit. */
function Versus({ s, say, x, y, top, onOpen }: { s: Stat; say: string; x: Standing; y: Standing; top: number; onOpen: () => void }) {
  // More of a setback is nobody's win: neither side is lit.
  const lit = (r: Standing, o: Standing) => !s.bad && n(r) >= n(o);
  const n = (r: Standing) => (s.unit === "share" ? (r.tries ? r.v / r.tries : 0) : Math.max(0, r.v));
  const side = (r: Standing, o: Standing, right: boolean) => (
    <span className={`flex min-w-0 flex-1 items-center gap-2 ${right ? "" : "flex-row-reverse"}`}>
      <span aria-hidden className={`flex h-2 flex-1 ${right ? "" : "justify-end"}`}>
        <i className={`block h-full ${right ? "rounded-r-[1px]" : "rounded-l-[1px]"}`} style={{ width: `${(n(r) / top) * 100}%`, background: lit(r, o) ? "var(--foreground)" : "var(--edge)" }} />
      </span>
      <b className={`type-num min-w-[34px] flex-none whitespace-nowrap text-num [word-spacing:.12em] ${right ? "text-right" : ""} ${lit(r, o) ? "" : `font-normal ${s.bad ? "" : "text-muted-foreground"}`}`}>{s.unit === "share" && !r.tries ? "–" : numberOf(s, r)}</b>
    </span>
  );
  return (
    <button type="button" data-two-stat={s.key} onClick={onOpen} aria-label={`${s.label}: ${x.first} ${numberOf(s, x)}, ${y.first} ${numberOf(s, y)}`} className="nd-press block min-h-[56px] w-full border-b border-border py-2">
      <span className="type-small block text-center font-medium leading-tight">{say}</span>
      <span className="mt-1 flex items-center gap-1">
        {side(x, y, false)}
        {side(y, x, true)}
      </span>
    </button>
  );
}
