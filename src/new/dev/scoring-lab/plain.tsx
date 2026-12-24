"use client";

import { Check, X } from "lucide-react";
import { PLAIN, nth, type PlainRow } from "./model";
import { Seat, Top, Who, type Page } from "./parts";

// A game that doesn't score by moments: the same page, shorter. What you do in one breath, then what pays and what doesn't in the same
// rows as a game of moments; the pool's run so far is its own last episode.

export function Plain({ p, which, d }: { p: Page; which: string; d: string }) {
  const g = PLAIN[which];
  const { w } = p;
  const run = which === "pool" ? (w.picks?.you ?? []) : [];
  const streak = (key: string) => (w.picks?.[key] ?? []).filter((x) => x.stayed).length;
  const row = (r: PlainRow) =>
    d === "worth" ? (
      <section key={r.words} className="sc-shelf" data-band={r.bad ? "cost" : r.worth === "0" ? "nil" : "good"}>
        <div className="sc-shelf-n">
          <b className="type-num">{r.worth}</b>
        </div>
        <ul>
          <li className="py-3 pl-3 pr-2">
            <span className="type-row block">{r.words}</span>
            {r.line && <small className="type-small block text-muted-foreground">{r.line}</small>}
          </li>
        </ul>
      </section>
    ) : d === "episode" ? (
      <div key={r.words} className="sc-row">
        <span className="min-w-0 flex-1">
          <span className="type-row block">{r.words}</span>
          {r.line && <small className="type-small block text-muted-foreground">{r.line}</small>}
        </span>
        <b className={`type-num text-num ${r.bad ? "text-(--sc-cost-ink)" : r.worth === "0" ? "text-muted-foreground" : "text-good"}`}>{r.worth}</b>
      </div>
    ) : (
      <li key={r.words}>
        <div className="sc-barrow w-full" data-band={r.bad ? "cost" : r.worth === "0" ? "nil" : "good"}>
          <b className="type-num">{r.worth}</b>
          <span className="type-row">{r.words}</span>
        </div>
        {r.line && <p className="sc-ownline type-small text-muted-foreground">{r.line}</p>}
      </li>
    );
  const yours = run.length > 0 && (
    <section className="px-4 pt-6">
      <h2 className="type-section">Your run: {streak("you")}</h2>
      <ul className="sc-run">
        {run.map((x) => (
          <li key={x.ep}>
            <Who w={w} id={x.who} size={40} />
            <small className="type-small">
              {x.stayed ? <Check className="size-3.5 text-good" strokeWidth={3} aria-label="Stayed" /> : <X className="size-3.5" strokeWidth={3} aria-label="Went home" />}
              {x.ep}
            </small>
          </li>
        ))}
      </ul>
      <ul className="mt-3">
        {[...w.people]
          .sort((a, b) => streak(b.key) - streak(a.key))
          .map((x) => (
            <li key={x.key} className="sc-seat">
              <b className="type-num w-7 text-num-row text-muted-foreground">{nth(1 + w.people.filter((y) => streak(y.key) > streak(x.key)).length)}</b>
              <Seat face={x.face} size={26} you={x.key === "you"} />
              <span className="type-row flex-1">{x.name}</span>
              <b className="type-num text-num">{streak(x.key)}</b>
            </li>
          ))}
      </ul>
    </section>
  );
  return (
    <div className="sc-page">
      <Top p={p} game={g.game} />
      {d === "episode" && yours}
      <p className="sc-breath">{g.breath}</p>
      {g.rows.length > 0 && (d === "worth" ? <div className="sc-shelves">{g.rows.map(row)}</div> : d === "episode" ? <div className="px-4">{g.rows.map(row)}</div> : <ul className="sc-bars mt-5">{g.rows.map(row)}</ul>)}
      {d !== "episode" && yours}
      {which === "last" && (
        <section className="px-4 pt-7">
          <h2 className="type-section">Still in</h2>
          <ul className="mt-2">
            {w.people.map((x) => (
              <li key={x.key} className="sc-seat min-h-14!">
                <Seat face={x.face} size={30} you={x.key === "you"} />
                <span className="type-row flex-1">{x.name}</span>
                <span className="flex gap-1.5">
                  {(w.lineups[x.key]?.[w.through] ?? [])
                    .filter((id) => !w.out[id] || w.out[id] > w.through)
                    .map((id) => (
                      <Who key={id} w={w} id={id} size={36} />
                    ))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="type-small px-4 pb-10 pt-6 text-muted-foreground">{which === "pickem" || which === "betting" ? "Settled from the official score." : "Our AI reads the recaps after each episode and says who went home. If it’s got it wrong, say so on the episode’s page."}</p>
    </div>
  );
}
