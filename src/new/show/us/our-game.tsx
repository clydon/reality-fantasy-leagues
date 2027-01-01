"use client";

// One of our games under What's on, with everybody's faces under its name (docs/design-round/show-games-tab-spec.md, 4, B): a line a person, yours first and
// larger, whose they have and what the last episode gave them; once it's over, who they ended with and what they finished on. All of it is the way to its
// page: nothing opens in between, so there's nothing to miss.

import { ChevronRight } from "lucide-react";
import { askedOnce, glanceOf, YET } from "@/lib/game/glance";
import { apartFrom, apartOf, counting, usIn, type Night } from "@/lib/game/show-us";
import { unbroken } from "@/lib/game/show-words";
import { Seat } from "../../couch/us/seat";
import type { GameView } from "../../data";
import { recordSaid } from "@/lib/game/h2h/match";
import { NavLink } from "../../nav";
import { gameLine } from "../board";
import { DuelTile, hasTile } from "../matchup/small";
import { BookTag, isBookGame } from "../story/book-tag";
import type { ShowData } from "../use-show";
import { Hands } from "./hands";
import { NightMark } from "./marks";
import { bestNight, lineOfSeat, nightNum, nightOf } from "./table";

/** This many of us at most; past it, you and the best two, and how many more. */
const MOST = 4;

/** What they finished on, bare ("160", "$140"), out of the table's words for it ("160 points"). */
const finalOf = (cell: string | undefined): Night | null => ((m) => (m ? { text: m[0], mark: null, say: cell! } : null))(/[−-]?\$?\d[\d.,]*/.exec(cell ?? ""));

/** `ep`: the last episode you've seen. `says`: how it stands in words that aren't how far apart you are: it hasn't started, or it's over. */
export function OurGame({ show, g, name, me, ep, href, nameFor, says }: { show: ShowData; g: GameView; name: string; me: string; ep: number | null; href: string; nameFor: (id: string, was: string) => string; says: string | null }) {
  const ended = g.over && counting(g);
  // Head to head, and you're in it: who you've got next, and both your teams, in place of a line a person.
  const duel = says === null && hasTile(g) ? g : null;
  const people = !duel && (says === null || ended) ? [...usIn(g)].sort((a, b) => Number(b.userId === me) - Number(a.userId === me) || a.place - b.place).map((r) => ({ id: r.userId!, name: r.userId === me ? "You" : nameFor(r.userId!, r.name), you: r.userId === me })) : [];
  const shown = people.length > MOST ? people.slice(0, MOST - 1) : people;
  const line = new Map(shown.map((p) => [p.id, lineOfSeat(show, g, p.id)] as const));
  const nights = new Map(people.map((p) => [p.id, ended ? finalOf(line.get(p.id)?.cell || undefined) : ep === null ? null : nightOf(g, p.id, ep)] as const));
  const best = bestNight([...nights.values()]);
  const l = says === null ? gameLine(show, g, false) : null;
  // (Nobody has a point yet: that, never how far apart.)
  const apart = () => ((gl) => (gl.yet && gl.design.value === "total" && g.page.facts.bank == null && gl.you?.lives == null) ? YET[askedOnce(g.page) ? "once" : "each"] : apartOf(gl.design.value, gl.field.map((f) => ({ ...f, name: f.userId ? nameFor(f.userId, f.name) : f.name }))))(glanceOf(g));
  // (Who's next is under it, head to head.)
  const won = duel?.h2h.rows.find((r) => r.id === duel.h2h.me && r.place !== null);
  const stands = duel ? (won ? recordSaid(won.rec) : "") : says ?? (l && (apartFrom(l.fact, g.table) ?? apart() ?? l.fact));
  const go = <ChevronRight className="mt-[3px] size-4 flex-none text-muted-foreground" aria-hidden />;
  return (
    <NavLink id={`game-${g.leagueId}`} href={href} data-our-game={g.leagueId} className="nd-press block w-full border-t border-border px-3.5 py-2.5 text-left first:border-t-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
      {/* On one line where they fit, how it stands under the name where they don't. */}
      <span className={`flex items-start gap-2 ${people.length || duel ? "" : "min-h-9 items-center"}`}>
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
          <b className="type-row text-pretty [overflow-wrap:anywhere]">{name}</b>
          <span data-our-stands className={`text-pretty text-detail text-muted-foreground ${people.length || duel ? "" : "basis-full"}`}>{stands && unbroken(stands)}</span>
        </span>
        {go}
      </span>
      {isBookGame(g) && <BookTag small className="mt-1.5" />}
      {duel && <span className="mt-1 block"><DuelTile show={show} g={duel} /></span>}
      {people.length > 0 && (
        <span data-our-lines={shown.length} className="mt-2 grid gap-1">
          {shown.map((p) => {
            const x = line.get(p.id);
            const night = nights.get(p.id) ?? null;
            return (
              <span key={p.id} data-our-line={p.id} className="flex items-center gap-2.5">
                <span className="grid w-[30px] flex-none place-items-center">
                  <Seat id={p.id} name={p.name} you={p.you} size={p.you ? 28 : 22} />
                </span>
                <span className="min-w-0 flex-1">{x?.held.length ? <Hands g={x.on} held={x.held} size={p.you ? 34 : 24} /> : <span className="text-body-small font-semibold">{p.name}</span>}</span>
                <NightMark x={night} lit={best === null || nightNum(night) === best} size={p.you ? "text-num" : "text-num-row"} />
              </span>
            );
          })}
          {people.length > shown.length && <span className="pl-10 text-detail text-muted-foreground">{`and ${people.length - shown.length} more`}</span>}
        </span>
      )}
    </NavLink>
  );
}
