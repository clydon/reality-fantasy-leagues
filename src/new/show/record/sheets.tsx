"use client";

// Who says a result is so (docs/PLAN-episodes-tab.md), and a row that goes somewhere.
import { useState, type ReactNode } from "react";
import { ChevronRight, ExternalLink, type LucideIcon } from "lucide-react";
import { useEpisodeResults } from "../../data";
import { listed, sitesOf, type Moment } from "./moments";
import { type Ctx } from "./pieces";

export function Door({ icon: Icon, attr, onClick, children }: { icon: LucideIcon; attr: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" data-door={attr} onClick={onClick} className="nd-press type-row flex min-h-[56px] w-full items-center gap-3 border-b border-border text-left font-bold last:border-b-0">
      <Icon className="size-5 flex-none text-muted-foreground" aria-hidden />
      <span className="flex-1">{children}</span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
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
