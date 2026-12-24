"use client";

import { Plus } from "lucide-react";
import { Btn } from "../../ui/parts";
import { Sheet } from "../../ui/sheet";
import { pts, type Moment } from "./model";
import { AI_LINE, EffectBox, HowOften, Ideas, Near, OwnLine, Steps, Where, WhoDidIt, canChange, dirty, now, saved, isChanged, useAdd, whoseLine, type AddState, type Page } from "./parts";
import { SaveButtons } from "./sets";

// One moment: what it's worth (and changing it), what that would have done, who's done it. The last level: nothing opens from it but
// the episode.

export function MomentSheet({ p }: { p: Page }) {
  const m = p.moments.find((x) => x.id === p.open);
  if (!m) return null;
  const may = canChange(p);
  return (
    <Sheet open onOpenChange={(o) => !o && p.setOpen(null)} title={m.label} subtitle={whoseLine(p, m)} foot={!may ? <AskFoot p={p} /> : dirty(p) ? <SaveButtons p={p} /> : undefined}>
      <MomentBody p={p} m={m} />
    </Sheet>
  );
}
/** Somebody who can't: whose it is, and asking them, where they'd look for the buttons. */
export function AskFoot({ p }: { p: Page }) {
  return (
    <div className="flex items-center gap-3">
      <span className="type-row min-w-0 flex-1">Only {p.w.runner} can change this</span>
      <button type="button" className="sc-small nd-press">
        Ask {p.w.runner}
      </button>
    </div>
  );
}
export function MomentBody({ p, m }: { p: Page; m: Moment }) {
  const v = now(p);
  const may = canChange(p);
  return (
    <div>
      {may ? <Steps p={p} m={m} big /> : <b className="type-score sc-steps-n block">{pts(v(m))}</b>}
      <div className={may ? "mt-2 text-center" : "mt-2"}>
        {isChanged(p, m) && p.way !== "clear" && <p className="type-small text-muted-foreground">It was {pts(saved(p)(m))}</p>}
        {(m.per ?? 1) > 1 && <p className="type-small text-muted-foreground">{`That’s ${Math.round((v(m) / m.per!) * 1000) / 1000} for each yard, so odd yards count too`}</p>}
        {may && <Near p={p} worth={v(m)} not={m.id} />}
      </div>
      {m.own && (
        <div className="mt-3">
          <OwnLine p={p} m={m} />
        </div>
      )}
      <EffectBox p={p} />
      <p className="type-label mb-1 mt-5 text-muted-foreground">Who’s done it</p>
      <WhoDidIt p={p} m={m} />
      {m.own && may && (
        <button type="button" onClick={() => p.takeOut(m.id)} className="mt-3 min-h-11 text-row font-bold text-live">
          Take it out
        </button>
      )}
    </div>
  );
}

/** Add your own, in a sheet: what happens, how often, what it's worth, where it counts. */
export function AddSheet({ p }: { p: Page }) {
  const s = useAdd();
  return (
    <Sheet open={p.sheet === "add"} onOpenChange={(o) => !o && p.setSheet(null)} title="Add your own" subtitle="Something anyone watching could see happen" foot={<AddFoot p={p} s={s} />}>
      <label className="block">
        <span className="type-label block text-muted-foreground">What happens</span>
        <input value={s.label} onChange={(e) => s.setLabel(e.target.value)} placeholder="Type anything that happens" maxLength={60} className="sc-field" />
      </label>
      {!s.label && <Ideas s={s} />}
      <AddRest p={p} s={s} />
    </Sheet>
  );
}
/** The rest of the form, the same on a bar or in a sheet. */
export function AddRest({ p, s }: { p: Page; s: AddState }) {
  return (
    <>
      <p className="type-label mb-1.5 mt-4 text-muted-foreground">How often it scores</p>
      <HowOften s={s} />
      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="min-w-0 flex-1">
          <b className="type-row block">What it’s worth</b>
          <Near p={p} worth={s.points} not="" />
        </span>
        <span className="flex flex-none items-center gap-2">
          <button type="button" aria-label="Worth less" onClick={() => s.setPoints(s.points - 0.5 || -0.5)} className="sc-step nd-press size-11">
            <span aria-hidden>−</span>
          </button>
          <b className="type-num w-11 text-center text-num-lead">{pts(s.points)}</b>
          <button type="button" aria-label="Worth more" onClick={() => s.setPoints(s.points + 0.5 || 0.5)} className="sc-step nd-press size-11">
            <Plus className="size-5" aria-hidden />
          </button>
        </span>
      </div>
      <Where p={p} s={s} />
      <p className="type-small mt-3 text-muted-foreground">{AI_LINE}</p>
    </>
  );
}
export function AddFoot({ p, s }: { p: Page; s: AddState }) {
  return (
    <Btn tone="must" wide disabled={s.label.trim().length < 3} onClick={() => p.add({ label: s.label.trim(), counted: s.counted, points: s.points })}>
      Add it
    </Btn>
  );
}
