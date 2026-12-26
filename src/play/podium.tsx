"use client";

// Who won, and whoever came near on their steps (docs/design-round/guests-shape.md, the podium): the last page of a game, and of a night kept from one
// (src/new/party). Whose each face is, is whoever's drawing it to say (pet.tsx's contexts).
import type { ReactNode } from "react";
import { colourAsField } from "../lib/people";
import type { NightRow } from "../lib/sports/call-points";
import { colourField } from "../new/sports/team-field";
import { wonWords, YOU } from "./alone";
import type { Me } from "./keep";
import { calledOf } from "./me";
import { Fit, ordinal } from "./parts";
import { Pet } from "./pet";
import { standsOf } from "./stands";

export function Podium({ rows: table, me, colour, what, game, played, room, note, left = false }: {
  /** Everybody, as the table has them. */
  rows: NightRow[];
  me: Me | null;
  /** Whoever won's own. */
  colour: string | null;
  /** What's been won: "the night". */
  what: string;
  game: { /** "Final". */ how: string; /** Away first. */ teams: [string, string]; score: [number, number] };
  /** You answered at least one. */
  played: boolean;
  room: boolean;
  /** Said under who won: what could still change it. */
  note?: string | null;
  /** A night you left before anybody had won it: who was in front, and where you were. */
  left?: boolean;
}) {
  const you = table.find((r) => r.you)!;
  const { stands, more } = standsOf(table);
  const ranked = table.filter((r) => r.place != null).length;
  const field = colourAsField(colour ?? "#39435a");
  const name = (r: NightRow) => (r.you ? calledOf(me) : r.name);
  const front = table.filter((r) => r.place === 1).length;
  const said = ((w) => (left && w.line ? { ...w, line: front === 1 ? "was in front" : "were in front" } : w))(wonWords(table, name, what));
  const tied = you.place != null && table.some((r) => !r.you && r.place === you.place);
  return (
    <section data-podium className="relative isolate flex min-h-[min(calc(100svh-84px),660px)] flex-col overflow-hidden px-4 pb-4 pt-[calc(28px+env(safe-area-inset-top,0px))]">
      <span aria-hidden className="absolute inset-0 -z-10" style={{ background: `linear-gradient(170deg, ${colourField(field, "lit")}, ${colourField(field, "rest")} 62%, #06080c)` }} />
      <h1 className="type-title">
        <Fit max={104}>{said.big}</Fit>
        {said.line && <span className="gl-44 mt-1.5 block">{said.line}</span>}
      </h1>
      <p className="mt-3 text-body font-semibold text-white/85" data-final={game.score.join("-")}>
        {game.how}: {game.teams[0]} {game.score[0]}, {game.teams[1]} {game.score[1]}
      </p>
      {note && (
        <p role="status" data-end-note className="mt-2 text-body-small font-semibold text-white/85">
          {note}
        </p>
      )}
      <div data-stands={stands.length} className="mx-auto mt-auto flex w-full items-end gap-1.5 pt-6" aria-hidden>
        {stands.map((s) => (
          <div key={s.row.who} data-stand={s.first ? 1 : (s.row.place ?? "")} className="flex min-w-0 flex-col items-center overflow-hidden pt-1.5" style={{ flex: `${s.wide} 1 0%` }}>
            <span className="gl-rise flex w-full flex-col items-center" style={{ animationDelay: `${s.delay}ms` }}>
              <span data-stand-face className={`play-face block rounded-[3px] ${s.row.you ? "outline-[3px] outline-offset-2 outline-white" : ""}`}>
                <Pet id={s.row.who} size={s.face} />
              </span>
              {/* One winner's name is the headline over all of it. */}
              {!s.alone && <b className="mt-2.5 max-w-full truncate text-body font-bold">{name(s.row)}</b>}
              <span data-stand-step className={`flex w-full flex-col items-center bg-[rgba(6,8,12,.5)] pt-2.5 ${s.alone ? "mt-3" : "mt-2"} ${s.first ? "shadow-[inset_0_3px_0_#fff]" : ""}`} style={{ height: s.h + 44 }}>
                <b className={s.alone ? "type-score gl-44" : s.first && stands.length < 4 ? "type-score gl-34" : stands.length < 4 ? "type-num gl-30" : "type-num gl-22"}>{s.row.bank}</b>
              </span>
            </span>
          </div>
        ))}
        {more > 0 && (
          <div data-stand-more={more} className="flex min-w-0 flex-1 flex-col items-center pb-3 text-center">
            <b className="type-num gl-30">+{more}</b>
            <span className="text-body-small font-semibold">more</span>
          </div>
        )}
      </div>
      <p className="mt-3 flex min-h-[58px] items-center gap-3 border-t-[3px] border-white bg-[rgba(6,8,12,.55)] px-3" data-came-in={you.place ?? ""}>
        <Pet id={YOU} size={34} />
        <b className="gl-20 min-w-0 flex-1 font-bold leading-tight">{!played ? (room ? "You watched this one" : "You let them all go by") : you.place === 1 && !tied && !left ? "That’s you" : you.place ? `${left ? (tied ? "You were level in" : "You were") : tied ? "You tied for" : "You came"} ${ordinal(you.place)} of ${ranked}` : "Everyone finished level"}</b>
        {(you.place !== 1 || tied || left) && (
          <b className="type-num gl-30" data-final-bank>
            {you.bank}
          </b>
        )}
      </p>
    </section>
  );
}

export interface Shot {
  what: string;
  said: string;
  pc: number;
  win: number;
}
/** Your best answer, in words. */
export function LongShot({ best, id, children }: { best: Shot; id?: string; /** Who else had it. */ children?: ReactNode }) {
  return (
    <div className="mt-5 border-t border-white/20 pt-5" data-best={id ?? ""}>
      <h3 className="text-body font-semibold text-white/80">The longest shot you had right</h3>
      <b className="gl-20 mt-1.5 block font-bold leading-snug">{best.what}</b>
      <span className="mt-1.5 block text-body text-white/85">
        You said {best.said}, a {best.pc}% chance{best.win ? `, for +${best.win}` : ""}.{children}
      </span>
    </div>
  );
}
