"use client";

// Castaways' Stats, two people side by side (docs/PLAN-every-stat.md). One of them alone is their card (src/new/face).
import { useContext, useState } from "react";
import { ChevronDown } from "lucide-react";
import { numberOf, type Person, type Standing, type Stat } from "@/lib/stats/every";
import { listed } from "../record/moments";
import { useNav } from "../../nav";
import { paths } from "../../routes";
import { FitLine, FitName } from "../../ui/fit-line";
import { Sheet } from "../../ui/sheet";
import { upTo, useRanks } from "./home";
import { OverContext, Pic, SubBar, type Ctx } from "./pieces";
import { AFTER } from "./stat";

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
  const over = useContext(OverContext);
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
              <Versus key={s.key} s={s} say={`${s.label}${upTo(s, ctx)}`} x={at(s, a)} y={at(s, b)} top={s.unit === "share" ? 1 : Math.max(1, ...ranks.get(s.key)!.map((r) => r.v))} onOpen={() => (over ? over.stat(s.key) : nav.open(paths.stat(seasonId, s.key)))} />
            ))}
          </section>
        );
      })}
      <PickPerson open={!!swap} onOpenChange={(o) => !o && setSwap(null)} title="Pick someone" ctx={ctx} except={[a.name, b.name]} onPick={(name) => {
        const [x, y] = swap === "a" ? [name, b.name] : [a.name, name];
        if (over) over.two(x, y);
        else setTimeout(() => nav.replace(paths.two(seasonId, x, y)), AFTER);
      }} />
    </section>
  );
}

/** One stat, both numbers on one scale from a shared middle: whoever has more of it is lit, every time, and both where they're level (the user, 2026-12-26). It says
 *  who has more and never who's better: with some lit and some not, votes against looked like a mistake. */
function Versus({ s, say, x, y, top, onOpen }: { s: Stat; say: string; x: Standing; y: Standing; top: number; onOpen: () => void }) {
  const lit = (r: Standing, o: Standing) => n(r) >= n(o);
  // (Where they came: the lower the better, so the longer bar is still the better one's.)
  const n = (r: Standing) => (s.unit === "share" ? (r.tries ? r.v / r.tries : 0) : s.low ? (r.v ? top + 1 - r.v : 0) : Math.max(0, r.v));
  const side = (r: Standing, o: Standing, right: boolean) => (
    <span className={`flex min-w-0 flex-1 items-center gap-2 ${right ? "" : "flex-row-reverse"}`}>
      <span aria-hidden className={`flex h-2 flex-1 ${right ? "" : "justify-end"}`}>
        <i className={`block h-full ${right ? "rounded-r-[1px]" : "rounded-l-[1px]"}`} style={{ width: `${(n(r) / top) * 100}%`, background: lit(r, o) ? "var(--foreground)" : "var(--edge)" }} />
      </span>
      <b className={`type-num min-w-[34px] flex-none whitespace-nowrap text-num [word-spacing:.12em] ${right ? "text-right" : ""} ${lit(r, o) ? "" : "font-normal text-muted-foreground"}`}>{s.unit === "share" && !r.tries ? "–" : numberOf(s, r)}</b>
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
