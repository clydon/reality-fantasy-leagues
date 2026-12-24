"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Fold } from "./board";
import { AddSheet, MomentSheet } from "./moment-sheet";
import { pts, scoreOf, total, type Moment } from "./model";
import { ExactSwitch, Foot, OwnLine, Top, Who, canChange, labelWords, now, parted, saved, wasWords, worthOf, type Page } from "./parts";
import { EpSteps, Receipt } from "./receipt";
import { NameSheet, PickList, SaveBar, WayRow, WaysSheet } from "./sets";

// Way 2, Your episode: the page starts with your own last episode, added up; a line opens its moment, and a change moves the total.
// Under it, everything that scores in the order an episode goes, yours lit.

export function Episode({ p, menu }: { p: Page; menu?: string }) {
  const { w } = p;
  const [ep, setEp] = useState(w.through);
  const [end, setEnd] = useState(false);
  const [nil, setNil] = useState(false);
  const v = now(p);
  const { shown, own, end: last, nil: none } = parted(p);
  const groups = [...new Set(shown.map((m) => m.group))].map((g) => ({ g, list: shown.filter((m) => m.group === g) }));
  const mine = (m: Moment) => m.did.filter((d) => d.ep === ep && w.lineups.you?.[ep]?.includes(d.who));
  const n = w.through ? scoreOf(w, p.moments, "you", ep, v) : 0;
  const was = w.through ? scoreOf(w, p.moments, "you", ep, saved(p)) : 0;
  const row = (m: Moment) => (
    <li key={m.id}>
      <button type="button" data-moment={m.id} onClick={() => p.setOpen(m.id)} className={`sc-row nd-press ${m.own ? "border-b-0!" : ""}`}>
        <span className="min-w-0 flex-1 text-left">
          <span className="type-row block font-medium">{labelWords(m, p.exact)}</span>
          {wasWords(p, m) && <small className="type-small block text-muted-foreground">{wasWords(p, m)}</small>}
        </span>
        <span className="flex flex-none gap-1">
          {mine(m)
            .slice(0, 3)
            .map((d) => (
              <Who key={d.who} w={w} id={d.who} size={26} round={w.kind === "stats"} />
            ))}
        </span>
        <b className={`type-num w-14 text-right text-num ${v(m) < 0 ? "text-(--sc-cost-ink)" : v(m) > 0 ? "text-good" : "text-muted-foreground"}`}>{pts(worthOf(p)(m), true, p.exact)}</b>
      </button>
      {m.own && (
        <div className="-mt-1 pb-3">
          <OwnLine p={p} m={m} />
        </div>
      )}
    </li>
  );
  return (
    <div className="sc-page">
      <Top p={p} />
      <WayRow p={p} />
      {w.through > 0 && !(p.way === "clear" && !shown.length) && (
        <section className="sc-ep">
          <div className="flex items-end gap-3">
            <b key={n} className="type-score sc-ep-n">
              {total(n, w)}
            </b>
            <span className="min-w-0 flex-1 pb-1.5">
              <b className="type-head block">{w.kind === "stats" ? "Your points" : `${w.unit} ${ep}`}</b>
              <small className="type-small block text-muted-foreground">{n !== was ? `It was ${total(was, w)}` : w.kind === "stats" ? "In this game" : "Your points"}</small>
            </span>
            <EpSteps ep={ep} last={w.through} onEp={setEp} />
          </div>
          <Receipt p={p} ep={ep} onLine={(m) => p.setOpen(m.id)} />
        </section>
      )}
      {(shown.length > 0 || own.length > 0) && <h2 className="type-section sc-h">Everything that scores</h2>}
      <ExactSwitch p={p} />
      <PickList p={p} d="episode" />
      <div className="px-4">
        {own.length > 0 && (
          <section>
            <h3 className="type-label sc-gh">Your own</h3>
            <ul>{own.map(row)}</ul>
          </section>
        )}
        {groups.map(({ g, list }) => (
          <section key={g}>
            <h3 className="type-label sc-gh">{g}</h3>
            <ul>{list.map(row)}</ul>
          </section>
        ))}
        <div className="mt-5">
          {canChange(p) && w.kind === "moments" && <AddRow p={p} />}
          {last.length > 0 && <Fold title="At the end of the season" line={`${last.length} more, for whoever gets that far`} open={end} onOpen={() => setEnd(!end)} />}
          {end && <ul>{last.map(row)}</ul>}
          {none.length > 0 && p.way !== "clear" && <Fold title={`${none.length} that score nothing here`} line={canChange(p) ? "Give any of them points" : "They happen, and nobody gets points"} open={nil} onOpen={() => setNil(!nil)} />}
          {nil && <ul>{none.map(row)}</ul>}
        </div>
      </div>
      <Foot p={p} />
      <WaysSheet p={p} menu={menu} />
      <NameSheet p={p} />
      <MomentSheet p={p} />
      <AddSheet p={p} />
      <SaveBar p={p} />
    </div>
  );
}

export function AddRow({ p }: { p: Page }) {
  return (
    <button type="button" onClick={() => p.setSheet("add")} className="sc-fold nd-press">
      <span className="min-w-0 flex-1 text-left">
        <b className="type-row block">Add your own</b>
        <small className="type-small block text-muted-foreground">Anything that happens. Our AI looks for it every episode</small>
      </span>
      <Plus className="size-5 flex-none" aria-hidden />
    </button>
  );
}
