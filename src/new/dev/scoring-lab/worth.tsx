"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { AddRow } from "./episode";
import { Fold } from "./board";
import { AddSheet, MomentSheet } from "./moment-sheet";
import { pts, shelves, type Moment } from "./model";
import { ExactSwitch, Foot, OwnLine, Top, band, canChange, labelWords, now, parted, wasWords, worthOf, type Page } from "./parts";
import { WhyRow } from "./receipt";
import { NameSheet, PickList, SaveBar, WayRow, WaysSheet } from "./sets";

// Way 3, By worth: each number said once, big, with everything worth that much beside it: ten numbers to read, not thirty-three rows.
// Changing one moves it to another number. "See why" is your own episode, added up by person (way 2's receipt).

export function Worth({ p, menu }: { p: Page; menu?: string }) {
  const { w } = p;
  const [end, setEnd] = useState(false);
  const [nil, setNil] = useState(false);
  const v = now(p);
  const { shown, own, end: last, nil: none } = parted(p);
  const all = [...own, ...shown];
  const shelf = (list: Moment[]) => (
    <div className="sc-shelves">
      {shelves(list, worthOf(p)).map(({ worth, list: ms }) => (
        <section key={worth} className="sc-shelf" data-band={band(v(ms[0]))}>
          <div className="sc-shelf-n">
            <b className="type-num">{pts(worth, true, p.exact)}</b>
          </div>
          <ul>
            {ms.map((m) => (
              <li key={m.id}>
                <button type="button" data-moment={m.id} onClick={() => p.setOpen(m.id)} className="sc-item nd-press">
                  <span className="min-w-0 flex-1 text-left">
                    <span className="type-row block">{labelWords(m, p.exact)}</span>
                    {wasWords(p, m) && <small className="type-small block text-muted-foreground">{wasWords(p, m)}</small>}
                  </span>
                  <ChevronRight className="size-4 flex-none text-muted-foreground opacity-60" aria-hidden />
                </button>
                {m.own && (
                  <div className="pb-3 pr-2">
                    <OwnLine p={p} m={m} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
  const pays = all.filter((m) => v(m) > 0);
  const costs = all.filter((m) => v(m) <= 0);
  return (
    <div className="sc-page">
      <Top p={p} />
      <WayRow p={p} />
      <WhyRow p={p} />
      <ExactSwitch p={p} />
      {pays.length > 0 && (
        <>
          <h2 className="type-section sc-h">Earns points</h2>
          {shelf(pays)}
        </>
      )}
      {costs.length > 0 && (
        <>
          <h2 className="type-section sc-h">Costs points</h2>
          {shelf(costs)}
        </>
      )}
      <PickList p={p} d="worth" />
      <div className="mt-6 px-4">
        {canChange(p) && w.kind === "moments" && <AddRow p={p} />}
        {last.length > 0 && <Fold title="At the end of the season" line={`${last.length} more, for whoever gets that far`} open={end} onOpen={() => setEnd(!end)} />}
      </div>
      {end && shelf(last)}
      <div className="px-4">{none.length > 0 && p.way !== "clear" && <Fold title={`${none.length} that score nothing here`} line={canChange(p) ? "Give any of them points" : "They happen, and nobody gets points"} open={nil} onOpen={() => setNil(!nil)} />}</div>
      {nil && shelf(none)}
      <Foot p={p} />
      <WaysSheet p={p} menu={menu} />
      <NameSheet p={p} />
      <MomentSheet p={p} />
      <AddSheet p={p} />
      <SaveBar p={p} />
    </div>
  );
}
