"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Segmented } from "../../settings/controls";

// Every setting a game has, in one list (docs/design-round/replacements-spec.md): what it is, how it's set, and, only where it isn't how such a game is usually
// set, what's usual. The data lover's page, one tap past the sentences; the same rows and words in Start a game. A setting opens in place to its choices.

export interface Setting {
  id: string;
  name: string;
  value: string;
  /** What's usual, where this isn't. */
  usually?: string | null;
  /** What opens under it; none, and it's a fact. */
  change?: ReactNode;
  /** Its own page. */
  page?: boolean;
}
export interface SettingGroup {
  name: string;
  settings: Setting[];
}

const FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";

function SettingRow({ s, open, onOpen }: { s: Setting; open: boolean; onOpen: () => void }) {
  const can = !!s.change || !!s.page;
  const body = (
    <>
      <span className="type-row min-w-0 flex-1 text-pretty font-medium">{s.name}</span>
      <span className="max-w-[56%] flex-none text-right">
        <span data-setting-value className={`block text-pretty text-row ${can ? "font-semibold" : "text-muted-foreground"}`}>
          {s.value}
        </span>
        {s.usually && <small className="block text-detail text-muted-foreground">usually {s.usually}</small>}
      </span>
      {s.change ? (
        <ChevronDown className={`-mr-1 size-[18px] flex-none text-muted-foreground transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
      ) : s.page ? (
        <ChevronRight className="-mr-1 size-[18px] flex-none text-muted-foreground" aria-hidden />
      ) : null}
    </>
  );
  const row = "flex min-h-[48px] w-full items-center gap-2.5 px-3.5 py-2 text-left";
  return (
    <div data-setting={s.id} data-unusual={s.usually ? "yes" : undefined} className="border-t border-border first:border-t-0">
      {can ? (
        <button type="button" aria-expanded={s.change ? open : undefined} onClick={onOpen} className={`nd-press ${row} ${FOCUS}`}>
          {body}
        </button>
      ) : (
        <div className={row}>{body}</div>
      )}
      {open && s.change && <div className="nd-unfold px-3.5 pb-3.5 pt-0.5">{s.change}</div>}
    </div>
  );
}

export function EverySetting({ groups, start = null, only = false, settled }: { groups: SettingGroup[]; /** One open as it's drawn. */ start?: string | null; /** On "Changed" as it's drawn. */ only?: boolean; /** Why what's grey is grey, said once: "What's in grey was settled when you drafted". */ settled?: string | null }) {
  const [open, setOpen] = useState<string | null>(start);
  const [changed, setChanged] = useState(only);
  const all = groups.flatMap((g) => g.settings);
  const odd = all.filter((s) => s.usually).length;
  const shown = changed ? groups.map((g) => ({ ...g, settings: g.settings.filter((s) => s.usually) })).filter((g) => g.settings.length) : groups;
  return (
    <div data-every-setting={all.length} className="flex flex-col gap-4">
      {odd > 0 && (
        <Segmented
          label="Which settings"
          options={[
            { id: "all" as const, title: `All ${all.length}` },
            { id: "odd" as const, title: `Changed, ${odd}` },
          ]}
          value={changed ? "odd" : "all"}
          attrs={(id) => ({ "data-which": id })}
          onPick={(id) => setChanged(id === "odd")}
        />
      )}
      {settled && !changed && <p className="type-small px-3.5 text-muted-foreground">{settled}</p>}
      {shown.map((g) => (
        <section key={g.name}>
          <h2 className="type-label mb-2 px-3.5 text-muted-foreground">{g.name}</h2>
          <div className="overflow-hidden rounded-[6px] bg-card">
            {g.settings.map((s) => (
              <SettingRow key={s.id} s={s} open={open === s.id} onOpen={() => setOpen(open === s.id ? null : s.id)} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
