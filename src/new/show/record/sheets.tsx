"use client";

// What opens over an episode's page (docs/PLAN-episodes-tab.md): one person's night, line by line, and one moment, with who says so. A
// night's line opens its moment about that person, and Back goes to the night.
import { useState, type ReactNode } from "react";
import { ChevronRight, ExternalLink, Users } from "lucide-react";
import { useEpisodeResults } from "../../data";
import { ordinal } from "../../games";
import { Sheet } from "../../ui/sheet";
import { Tag, useShowField } from "../tonight/parts";
import { broughtBy, leaving, listed, pointsFor, signed, sitesOf, wayOf, whoOf, type Moment } from "./moments";
import { Num, Pic, Plate, type Ctx } from "./pieces";

export function Door({ icon: Icon, attr, onClick, children }: { icon: typeof Users; attr: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" data-door={attr} onClick={onClick} className="nd-press type-row flex min-h-[56px] w-full items-center gap-3 border-b border-border text-left font-bold last:border-b-0">
      <Icon className="size-5 flex-none text-muted-foreground" aria-hidden />
      <span className="flex-1">{children}</span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** One person's one night: how much, what made it, and the door to their season. */
export function NightSheet({ ctx, name, night, onMoment, onSeason, onClose }: { ctx: Ctx; name: string; night: Moment[]; onMoment: (m: Moment) => void; onSeason: () => void; onClose: () => void }) {
  const field = useShowField(ctx.show);
  const called = ctx.call(name);
  const gone = night.find(leaving);
  const came = ctx.night ? broughtBy(ctx.night, name) : null;
  const place = (ctx.show.episodes?.episodes.find((e) => e.number === ctx.ep)?.out ?? []).find((o) => o.name === name)?.place ?? null;
  const rows = night.slice().sort((a, b) => Number(b.kind === "elimination") - Number(a.kind === "elimination") || Number(a.minor) - Number(b.minor));
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={called} subtitle={[name !== called ? name : null, `Episode ${ctx.ep}`].filter(Boolean).join(" · ")}>
      <div data-record-night={name}>
        <div className="relative -mx-4 h-[132px] overflow-hidden text-white" style={{ background: gone ? "#171c28" : field.rest }}>
          <span className="absolute inset-y-0 right-0 w-[56%] [mask-image:linear-gradient(270deg,#000_55%,transparent)]">
            <Pic name={name} ctx={ctx} gone={!!gone} className="!size-full !rounded-none [&>img]:object-[50%_18%]" />
          </span>
          <span className="absolute inset-y-0 left-4 flex flex-col items-start justify-center gap-1.5">
            {came ? (
              <>
                <Num v={came.points} className="type-score text-headline" />
                <span className="type-small">{came.yours ? "for you " : ""}in {ctx.rec.game!.name}</span>
              </>
            ) : (
              <span className="type-head">{night.length === 1 ? "1 moment" : `${night.length} moments`}</span>
            )}
            {gone && <Tag tone="live">{wayOf(gone)}</Tag>}
          </span>
        </div>
        {rows.map((x, i) => {
          const u = x.units.find((y) => y.people.includes(name));
          const points = pointsFor(x, ctx.night, name, ctx.facts);
          return (
            <button key={x.key} type="button" data-moment={x.key} onClick={() => onMoment(x)} className={`nd-press flex min-h-[52px] w-full items-center gap-3 py-2 text-left ${i ? "border-t border-border" : "mt-2"}`}>
              <span className="min-w-0 flex-1">
                <span className="type-row block">{x.label}</span>
                {u?.group && <small className="type-small block text-muted-foreground">With {u.name}</small>}
                {x.kind === "elimination" && place && <small className="type-small block text-muted-foreground">Finished {ordinal(place)}</small>}
              </span>
              {ctx.night && x.kind !== "group" && <b className={`type-num flex-none text-num ${points ? "" : "text-muted-foreground"}`}>{signed(points)}</b>}
              <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
            </button>
          );
        })}
        {came && came.times !== 1 && (
          <p className="type-row flex min-h-[52px] items-center justify-between border-t border-border">
            Counted for you <b className="type-num text-num">×{came.times}</b>
          </p>
        )}
        {!night.length && <p className="type-row py-4 text-muted-foreground">Nothing recorded that night</p>}
        <div className="mt-1 border-t border-border">
          <Door icon={Users} attr="season" onClick={onSeason}>{`${called}’s season`}</Door>
        </div>
      </div>
    </Sheet>
  );
}

/** One moment: who and what, and who says so. `who`: opened from one person's night, so it's about them. */
export function MomentSheet({ ctx, moment: mo, who, onBack, onClose }: { ctx: Ctx; moment: Moment; who?: string; onBack?: () => void; onClose: () => void }) {
  const mine = who ? mo.units.filter((u) => !u.group && u.people.includes(who)) : [];
  const units = mine.length ? mine : mo.units;
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={mo.label} subtitle={`Episode ${mo.ep}`} back={onBack ? { label: "Back", onClick: onBack } : undefined}>
      <div data-moment-sheet="main" className="flex flex-col gap-4 pt-1">
        <div className="-mx-4 -mt-2">
          <Plate mo={{ ...mo, units }} ctx={ctx} h={168} still foot={false} />
        </div>
        {mine.length > 0 && mo.units.length > mine.length && <p className="type-small -mt-2 text-muted-foreground">Also {whoOf(mo.units.filter((u) => !mine.includes(u)), ctx.call)}</p>}
        {units.some((u) => u.group) && <p className="type-small -mt-2 text-muted-foreground">{units.flatMap((u) => u.people).map(ctx.call).join(", ")}</p>}
        <WhoSaysSo ctx={ctx} mo={mo} people={units.flatMap((u) => u.people)} />
      </div>
    </Sheet>
  );
}

/** The pages that reported it, each a link; else who entered it. And, on a couch, how sure the shared check is. */
export function WhoSaysSo({ ctx, mo, people }: { ctx: Ctx; mo: Moment; people: string[] }) {
  const [open, setOpen] = useState(false);
  const facts = mo.facts.filter((f) => people.includes(f.name));
  const sites = sitesOf([...new Set(facts.flatMap((f) => f.pages))].map((i) => ctx.rec.pages[i]));
  const results = useEpisodeResults(ctx.seasonId, ctx.couchId, mo.ep);
  const ids = new Set(facts.map((f) => f.id));
  const line = results.data?.people.flatMap((p) => p.results).find((r) => ids.has(r.id))?.line ?? null;
  const only = facts.find((f) => f.only)?.only;
  const outIn = facts.find((f) => f.outIn)?.outIn;
  const by = [...new Set(facts.map((f) => f.by).filter((b): b is string => !!b))];
  return (
    <div>
      <h4 className="type-label text-muted-foreground">Who says so</h4>
      {sites.length ? (
        <button type="button" data-pages onClick={() => setOpen((v) => !v)} aria-expanded={open} className="nd-press flex min-h-11 w-full items-center gap-2 text-left">
          <span className="type-row min-w-0 flex-1">{listed(sites.map((p) => p.name), 2)}</span>
          <ChevronRight className={`size-5 flex-none text-muted-foreground transition-transform ${open ? "rotate-90" : ""}`} aria-hidden />
        </button>
      ) : (
        <p className="type-row flex min-h-11 items-center">{only ? `Only ${only} has it` : by.length ? `${listed(by)} added it by hand` : "Added by hand"}</p>
      )}
      {line && !(sites.length > 1 && /^1 source$/.test(line)) && <p className="type-small -mt-1.5 text-muted-foreground">{line}</p>}
      {outIn && <p className="type-small mt-1 text-muted-foreground">It doesn’t count in {outIn}: a house ruling</p>}
      {open && (
        <ul className="pb-1 pt-1">
          {sites.map((p) => (
            <li key={p.name}>
              <a href={p.url} target="_blank" rel="noreferrer" className="type-row flex min-h-11 items-center gap-2 border-t border-border font-normal">
                <span className="flex-1">{p.name}</span>
                <ExternalLink className="size-4 text-muted-foreground" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
