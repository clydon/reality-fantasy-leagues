"use client";

// One person's night, line by line, opened over an episode's page (docs/PLAN-episodes-tab.md): a line opens its moment about that person
// (moment-sheet.tsx), and Back goes to the night. And who says a result is so.
import { useState, type ReactNode } from "react";
import { ChevronRight, ExternalLink, UserRound, type LucideIcon } from "lucide-react";
import { TOLD_LATER } from "@/lib/game/told-later";
import { useEpisodeResults } from "../../data";
import { ordinal } from "../../games";
import { Sheet } from "../../ui/sheet";
import { Tag, useShowField } from "../tonight/parts";
import { broughtBy, heldOf, leaving, listed, pointsFor, signed, sitesOf, wayOf, type Moment } from "./moments";
import { newsOf } from "./fixes";
import { News } from "./fixing";
import { Num, Pic, type Ctx } from "./pieces";

export function Door({ icon: Icon, attr, onClick, children }: { icon: LucideIcon; attr: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" data-door={attr} onClick={onClick} className="nd-press type-row flex min-h-[56px] w-full items-center gap-3 border-b border-border text-left font-bold last:border-b-0">
      <Icon className="size-5 flex-none text-muted-foreground" aria-hidden />
      <span className="flex-1">{children}</span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** AI read the recaps for it (our bot, or a chat somebody asked); the rest were put in by hand. */
const lookedUp = (m: Moment) => m.facts.some((f) => f.pages.length > 0);

/** One person's one night: how much, what made it, and the door to their season. */
export function NightSheet({ ctx, name, night, onMoment, onSeason, onClose }: { ctx: Ctx; name: string; night: Moment[]; onMoment: (m: Moment) => void; onSeason: () => void; onClose: () => void }) {
  const field = useShowField(ctx.show);
  const called = ctx.call(name);
  const gone = night.find(leaving);
  const came = ctx.night ? broughtBy(ctx.night, name) : null;
  const held = heldOf(ctx.night, name);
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
                {!came.yours && !!ctx.night?.yours.length && <span className="type-small -mt-1 text-white/85">Not in your lineup</span>}
              </>
            ) : (
              <span className="type-head">{night.length === 1 ? "1 moment" : `${night.length} moments`}</span>
            )}
            {gone && <Tag tone="live">{wayOf(gone)}</Tag>}
          </span>
        </div>
        {!ctx.show.readOnly && rows.length > 0 && <h3 className="type-label pb-1 pt-4 text-muted-foreground">{rows.some(lookedUp) ? "Looked up by AI. Not right? Tap it" : "Not right? Tap it"}</h3>}
        {rows.map((x, i) => {
          const u = x.units.find((y) => y.people.includes(name));
          const points = pointsFor(x, ctx.night, name, ctx.facts);
          return (
            <button key={x.key} type="button" data-moment={x.key} onClick={() => onMoment(x)} className={`nd-press flex min-h-[52px] w-full items-center gap-3 py-2 text-left ${i ? "border-t border-border" : ctx.show.readOnly ? "mt-2" : ""}`}>
              <span className="min-w-0 flex-1">
                <span className="type-row block">{x.label}</span>
                {u?.group && <small className="type-small block text-muted-foreground">With {u.name}</small>}
                {x.kind === "elimination" && place && <small className="type-small block text-muted-foreground">Finished {ordinal(place)}</small>}
                {x.facts.some((f) => f.name === name && f.outIn) && <small className="type-small block text-muted-foreground">Doesn’t count in {ctx.rec.game?.name}</small>}
                <News f={newsOf(ctx.fixes, x)} ctx={ctx} className="mt-1" />
              </span>
              {ctx.night && x.kind !== "group" && <b className={`type-num flex-none text-num ${points ? "" : "text-muted-foreground"}`}>{signed(points)}</b>}
              <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
            </button>
          );
        })}
        {held !== 0 && (
          <p data-held className="type-row flex min-h-[52px] items-center justify-between gap-3 border-t border-border font-normal text-muted-foreground">
            {TOLD_LATER} <b className="type-num pr-7 text-num">{signed(held)}</b>
          </p>
        )}
        {came && came.times !== 1 && (
          <p className="type-row flex min-h-[52px] items-center justify-between border-t border-border">
            Counted for you <b className="type-num text-num">×{came.times}</b>
          </p>
        )}
        {!night.length && !held && <p className="type-row py-4 text-muted-foreground">Nothing recorded that night</p>}
        <div className="mt-1 border-t border-border">
          <Door icon={UserRound} attr="season" onClick={onSeason}>{`${called}’s season`}</Door>
        </div>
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
  const said = results.data?.people.flatMap((p) => p.results).find((r) => ids.has(r.id))?.line ?? null;
  // Put in by a fix: whoever settled it checked it. One that's here is never "Removed" (a result with no answer behind it).
  const fixed = ctx.fixes.find((f) => f.state === "fixed" && f.ep === mo.ep && (f.done?.puts ?? []).some((p) => p.type === mo.type && people.includes(p.name)));
  const line = fixed?.how === "bot" ? "Checked by our bot" : fixed?.how === "link" ? "Checked with ChatGPT" : said === "Removed" ? null : said === "Checked by an admin" ? "Checked by hand" : said;
  const only = facts.find((f) => f.only)?.only;
  const outIn = facts.find((f) => f.outIn)?.outIn;
  const by = [...new Set(facts.map((f) => f.by).filter((b): b is string => !!b))];
  return (
    <div>
      <h3 className="type-label text-muted-foreground">Who says so</h3>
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
