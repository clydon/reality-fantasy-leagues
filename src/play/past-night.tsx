"use client";

// A night that's over, drawn from what was written down of it (src/lib/party.ts Night) with the last page's own parts: on the phone it was played on, once its
// room's gone (room/past.tsx), and in the app, kept (src/new/party/page.tsx).
import type { ReactNode } from "react";
import { faceFrom } from "../lib/faces";
import type { NightRow } from "../lib/sports/call-points";
import { isOver, type Night } from "../lib/party";
import { YOU } from "./alone";
import type { Me } from "./keep";
import { FacesContext, MeContext } from "./pet";
import { LongShot, Podium } from "./podium";
import { Table } from "./table";

/** "Sun, Dec 20", with the year where it isn't this one. */
export const dayOf = (t: number) => new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", ...(new Date(t).getFullYear() !== new Date().getFullYear() && { year: "numeric" }) }).format(t);
export const teamsOf = (n: Night) => n.teams.map((t) => t[0]).join(" at ");
export const youIn = (n: Night) => n.people.find((p) => p.you)!;

/** Its people as the party's own parts have them: you as you, everybody else by where they are in the list. */
function castOf(n: Night) {
  const y = youIn(n);
  const me: Me = { name: y.name, face: faceFrom(y), colour: y.colour };
  const faces = new Map(n.people.map((p, i) => [`p${i}`, { face: faceFrom(p), colour: p.colour }]));
  const rows = n.people.map((p, i): NightRow => ({ who: p.you ? YOU : `p${i}`, name: p.name, you: !!p.you, bank: p.points, place: p.place, right: p.you ? n.right : 0, of: p.you ? n.of : 0 }));
  return { me, faces, rows };
}
function Cast({ n, children }: { n: Night; children: (rows: NightRow[], me: Me) => ReactNode }) {
  const { me, faces, rows } = castOf(n);
  return (
    <MeContext value={me}>
      <FacesContext value={faces}>{children(rows, me)}</FacesContext>
    </MeContext>
  );
}

const HOW = { final: "Final", early: "Ended early", off: "Called off", left: "As you left" };
/** Who won, and where you came. */
export function PastWon({ n }: { n: Night }) {
  return (
    <Cast n={n}>
      {(rows, me) => (
        <Podium rows={rows} me={me} colour={n.people[0].colour} what={n.mode === "live" ? "the night" : "this one"} left={!isOver(n)} game={{ how: HOW[n.end], teams: [n.teams[0][0], n.teams[1][0]], score: n.score }} played={n.played} room />
      )}
    </Cast>
  );
}
/** When it was, your best answer, and everybody's points. */
export function PastRest({ n }: { n: Night }) {
  return (
    <Cast n={n}>
      {(rows, me) => (
        <>
          <p className="text-body font-semibold" data-night-day>
            {dayOf(n.started)}
            {n.mode === "back" && ` · the game of ${dayOf(n.starts).replace(/^\w+, /, "")}, played back`}
          </p>
          {n.best && (
            <div className="text-white">
              <LongShot best={n.best} />
            </div>
          )}
          <h2 className="type-section mb-2 mt-8">Everyone</h2>
          <Table rows={rows} me={me} room notes={new Map(rows.filter((r) => r.place == null && rows[0].place != null).map((r) => [r.who, "watched"]))} />
        </>
      )}
    </Cast>
  );
}
