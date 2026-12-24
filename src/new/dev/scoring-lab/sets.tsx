"use client";

import { useState } from "react";
import { MoreHorizontal, Plus, RotateCcw } from "lucide-react";
import { Btn } from "../../ui/parts";
import { Sheet } from "../../ui/sheet";
import { SETS, WAYS, effectOf, nth, pts, table, total, wayValue, type Moment, type Way } from "./model";
import { changed, dirty, effectLine, now, parted, saved, wayName, whoLine, type Page } from "./parts";

// Which points a game's on, as one thing with a name (the user, 2026-12-23: "a reset to default, clear all, then the ability to change
// scoring and save as a name. (On additional default is no negative points)"): the show's own, no negative points, and the ones people
// have saved. What's decided here, for the user to overturn:
//   whose      a saved one is its maker's to change; anybody on the couch can pick it
//   games      a game keeps the points it has: changing or deleting a saved one never moves a game that's using it
//   new things a season has something it never heard of: that scores what the saved one started from (the show's own points, or nothing
//              where it was built up from nothing), and the page says which they are
//   reset      one tap, Undo beside it; while a game's being played Save is what moves everybody's points, as for any change

/** The one row that says which points are on, with the way back to the show's own whenever they aren't it. */
export function WayRow({ p }: { p: Page }) {
  const n = changed(p).length;
  // What the game's saved on is the show's: Undo, in the bar, is the same thing, so Reset isn't said twice.
  const own = p.way === "show" && !n;
  const added = p.moments.filter((m) => m.own).length;
  const words = (
    <span className="min-w-0 flex-1 text-left">
      <b className="type-head block">
        {wayName(p.w, p.way)}
        {n && p.way !== "clear" ? `, ${n} changed` : ""}
        {added ? `, ${added} added` : ""}
      </b>
      <small className="type-small mt-0.5 block text-muted-foreground">{whoLine(p)}</small>
    </span>
  );
  if (p.as === "player")
    return (
      <div className="sc-way">
        {words}
        <button type="button" className="sc-small nd-press">
          Ask {p.w.runner}
        </button>
      </div>
    );
  return (
    <>
      <button type="button" className="sc-way nd-press" onClick={() => p.setSheet("ways")}>
        {words}
        <span className="sc-small">Pick another set</span>
      </button>
      {!own && p.was !== "show" && (
        <button type="button" onClick={() => p.setWay("show")} className="sc-why sc-reset nd-press">
          <RotateCcw className="size-[18px] flex-none" aria-hidden />
          <span className="type-row flex-1 text-left">Reset to the show’s points</span>
        </button>
      )}
      {p.fresh.length > 0 && SETS.has(p.way) && <Fresh p={p} />}
    </>
  );
}

/** What a saved set never heard of, on a season that has it: said, and what each scores. */
function Fresh({ p }: { p: Page }) {
  const list = p.moments.filter((m) => p.fresh.includes(m.id));
  return (
    <section className="sc-fresh">
      <p className="type-head">{list.length === 1 ? "1 thing" : `${list.length} things`} {wayName(p.w, p.way)} has never seen</p>
      <p className="type-small mt-0.5 text-muted-foreground">{SETS.get(p.way)?.base === "clear" ? "They score nothing until you say" : "They score what the show gives them"}</p>
      <ul className="mt-1.5">
        {list.map((m) => (
          <li key={m.id}>
            <button type="button" onClick={() => p.setOpen(m.id)} className="sc-row nd-press">
              <span className="min-w-0 flex-1 text-left">
                <span className="type-row block font-medium">{m.label}</span>
                {now(p)(m) !== m.points && <small className="type-small block text-muted-foreground">{`${pts(m.points)} on the show. ${wayName(p.w, p.way)} takes no points off`}</small>}
              </span>
              <b className="type-num text-num">{pts(now(p)(m))}</b>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** After Clear all: everything that could score, the show's best first. A tap counts it, at the show's own number, to change from there. */
export function PickList({ p, d }: { p: Page; d: "board" | "episode" | "worth" }) {
  if (p.way !== "clear") return null;
  const { nil } = parted(p);
  const list = [...nil].sort((a, b) => Number(a.end) - Number(b.end) || b.points - a.points);
  const n = p.moments.filter((m) => now(p)(m) !== 0).length;
  const take = (m: Moment) => p.edit(m.id, m.points || 1);
  const words = (m: Moment) => (m.points ? pts(m.points) : "+1");
  return (
    <section>
      <div className="px-4 pb-3 pt-6">
        <h2 className="type-section">{n ? "Count anything else" : "Nothing scores yet"}</h2>
        <p className="type-sub mt-1.5 text-muted-foreground">Tap something to count it. It starts with the show’s number.</p>
      </div>
      {d === "worth" ? (
        <div className="bg-card">
          <ul className="px-4">
            {list.map((m) => (
              <li key={m.id} className="border-t border-border first:border-t-0">
                <button type="button" onClick={() => take(m)} className="sc-item nd-press">
                  <Plus className="mr-2 size-5 flex-none" strokeWidth={2.4} aria-hidden />
                  <span className="type-row min-w-0 flex-1 text-left">{m.label}</span>
                  <b className="type-num text-num text-muted-foreground">{words(m)}</b>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ul className={d === "board" ? "sc-bars" : "px-4"}>
          {list.map((m) => (
            <li key={m.id}>
              {d === "board" ? (
                <button type="button" onClick={() => take(m)} className="sc-barrow nd-press w-full" data-band="nil">
                  <b className="type-num">
                    <Plus className="size-7" strokeWidth={2.6} aria-hidden />
                  </b>
                  <span className="type-row">{m.label}</span>
                  <em className="type-num self-center pr-6 text-num text-muted-foreground">{words(m)}</em>
                </button>
              ) : (
                <button type="button" onClick={() => take(m)} className="sc-row nd-press">
                  <Plus className="size-5 flex-none" aria-hidden />
                  <span className="type-row min-w-0 flex-1 text-left font-medium">{m.label}</span>
                  <b className="type-num text-num text-muted-foreground">{words(m)}</b>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Save, Undo and keeping it with a name, once something's different: the page's one yellow. */
export function SaveBar({ p }: { p: Page }) {
  const n = dirty(p);
  if (p.as === "player" || (!n && p.as !== "start")) return null;
  const e = n ? effectOf(p.w, p.moments, saved(p), now(p)) : null;
  const none = p.way === "clear" && !p.moments.some((m) => now(p)(m) !== 0);
  return (
    <div className="sc-bar">
      {e && !p.open && !none && (
        <p className="type-row">
          {effectLine(p.w, e)}
          {e.place !== e.from ? `. You’d be ${nth(e.place)}, not ${nth(e.from)}` : ""}
        </p>
      )}
      <SaveButtons p={p} none={none} />
    </div>
  );
}
/** What saving does to everybody else, and the way back, before the tap. */
const undoLine = (p: Page) => (p.w.kind === "stats" ? "You can undo this. Everyone’s told what changed." : `You can undo this until ${p.w.unit} ${p.w.through + 1} airs. Everyone’s told what changed.`);
export function SaveButtons({ p, none }: { p: Page; none?: boolean }) {
  const n = dirty(p);
  const name = changed(p).length > 0 && !none;
  return (
    <div data-sheet-save className="grid gap-2">
      <div className="flex gap-2">
        {n && (
          <Btn className="w-[34%]" onClick={p.drop}>
            Undo
          </Btn>
        )}
        <Btn tone="must" className="flex-1" disabled={none} onClick={p.commit}>
          {none ? "Count at least one thing" : p.as === "start" ? "Looks good" : "Save"}
        </Btn>
      </div>
      {name && (
        <button type="button" onClick={() => (p.setOpen(null), p.setSheet("name"))} className="sc-name nd-press">
          {SETS.has(p.way) && !SETS.get(p.way)!.unnamed ? `Save them in ${wayName(p.w, p.way)} too, or with a new name` : "Save them with a name, to use again"}
        </button>
      )}
      {n && !none && p.w.through > 0 && <small className="type-small block text-muted-foreground">{undoLine(p)}</small>}
    </div>
  );
}

/** The ways it can be scored: the show's own, no negative points, the saved ones, or from nothing. Each with what it'd do to this game. */
export function WaysSheet({ p, menu: startMenu }: { p: Page; menu?: string }) {
  const [menu, setMenu] = useState<string | null>(startMenu ?? null);
  const you = (way: Way) => table(p.w, p.moments, (m) => wayValue(way, m)).find((r) => r.key === "you")!;
  const base = p.w.through ? you(p.was) : null;
  const does = (id: Way) => {
    if (base && id === p.was) return `You’re ${nth(base.place)}, with ${total(base.total, p.w)}`;
    if (!base) return `${p.moments.filter((m) => wayValue(id, m) !== 0).length} things score`;
    const y = you(id);
    return `You’d be ${nth(y.place)}, with ${total(y.total, p.w)}`;
  };
  const sets = p.w.kind === "stats" ? [] : [...SETS.values()].filter((x) => !x.unnamed);
  const option = (id: Way, name: string, line: string, more?: boolean) => {
    const on = id === p.way;
    return (
      <li key={id}>
        <div className={`flex items-stretch ${on ? "chosen" : ""}`}>
          <button type="button" role="radio" aria-checked={on} onClick={() => (p.setWay(id), p.setSheet(null))} className="sc-opt nd-press">
            <span className="min-w-0 flex-1 text-left">
              <b className="type-head block">{name}</b>
              <small className="type-small block text-muted-foreground">{line}</small>
              {does(id) && <small className="type-small mt-1 block font-semibold">{does(id)}</small>}
            </span>
            {id === p.was && <em className="sc-yours">Now</em>}
          </button>
          {more && (
            <button type="button" aria-label={`Rename or delete ${name}`} aria-expanded={menu === id} onClick={() => setMenu(menu === id ? null : id)} className="grid w-12 flex-none place-items-center text-muted-foreground">
              <MoreHorizontal className="size-5" aria-hidden />
            </button>
          )}
        </div>
        {menu === id && (
          <div className="sc-menu">
            <div className="flex gap-2">
              <button type="button" className="sc-small nd-press">
                Rename
              </button>
              <button type="button" className="sc-small nd-press text-live">
                Delete
              </button>
            </div>
            <small className="type-small mt-2.5 block text-muted-foreground">Games already using it keep their points either way.</small>
          </div>
        )}
      </li>
    );
  };
  return (
    <Sheet open={p.sheet === "ways"} onOpenChange={(o) => !o && p.setSheet(null)} title="Which points to use" subtitle={p.as === "start" ? "Pick one, then change anything you like" : "Look around. Nothing changes until you save"}>
      <ul className="sc-group" role="radiogroup" aria-label="Which points to use">
        {WAYS.map((x) => option(x.id, wayName(p.w, x.id), x.line))}
      </ul>
      {sets.length > 0 && (
        <>
          <p className="type-label mb-1.5 mt-5 text-muted-foreground">Saved</p>
          <ul className="sc-group" role="radiogroup" aria-label="Saved ways">
            {sets.map((x) => option(x.id, x.name, `Saved by ${x.by === "You" ? "you" : x.by}. ${p.moments.filter((m) => wayValue(x.id, m) !== 0).length} things score`, x.by === "You"))}
          </ul>
        </>
      )}
      <button type="button" onClick={() => (p.setWay("clear"), p.setSheet(null))} className="sc-clear nd-press">
        <span className="min-w-0 flex-1 text-left">
          <b className="type-head block">Clear all</b>
          <small className="type-small block text-muted-foreground">Start from nothing and count only what you like</small>
        </span>
      </button>
    </Sheet>
  );
}

/** Keep these points under a name, or in the saved set they came from. */
export function NameSheet({ p }: { p: Page }) {
  const from = SETS.get(p.way);
  const set = from?.unnamed ? undefined : from;
  const [name, setName] = useState(p.typed ?? "");
  const [as, setAs] = useState<"same" | "new">(set ? "same" : "new");
  return (
    <Sheet
      open={p.sheet === "name"}
      onOpenChange={(o) => !o && p.setSheet(null)}
      title={set ? "Save these points" : "Save with a name"}
      subtitle={`${wayName(p.w, p.way)}, ${changed(p).length} changed`}
      foot={
        <div className="grid gap-2">
          <Btn tone="must" wide disabled={as === "new" && name.trim().length < 2} onClick={() => p.keep(as === "same" ? set!.name : name.trim())}>
            {as === "same" ? `Save ${set!.name}` : "Save it"}
          </Btn>
          {p.w.through > 0 && <small className="type-small block text-muted-foreground">This game gets them too. {undoLine(p)}</small>}
        </div>
      }
    >
      {set && (
        <div className="sc-group mb-4" role="radiogroup" aria-label="Where to save them">
          {(
            [
              ["same", `Change ${set.name}`, "Your other games using it keep the points they have"],
              ["new", "Give them a new name", `${set.name} stays as it was`],
            ] as const
          ).map(([k, t, l]) => (
            <button key={k} type="button" role="radio" aria-checked={as === k} onClick={() => setAs(k)} className={`sc-opt nd-press border-t border-border first:border-t-0 ${as === k ? "chosen" : ""}`}>
              <span className="min-w-0 flex-1 text-left">
                <b className="type-head block">{t}</b>
                <small className="type-small block text-muted-foreground">{l}</small>
              </span>
            </button>
          ))}
        </div>
      )}
      {as === "new" && (
        <label className="block">
          <span className="type-label block text-muted-foreground">What to call them</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Type a name" maxLength={24} className="sc-field" />
        </label>
      )}
      {as === "new" && <p className="type-small mt-3 text-muted-foreground">{`Pick them again for any ${p.w.short} game, this season or the next. Your friends here can use them too. Only you can change them.`}</p>}
    </Sheet>
  );
}
