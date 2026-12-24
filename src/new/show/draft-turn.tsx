"use client";

// Whose turn it is in a draft, as the biggest thing on its page (docs/design-round/looks-show.md, 5): their face and "Your turn" or "Riley's turn",
// then how long till yours, as a number and as the faces before you in the order, and who was just taken. On your turn it's the room's one lit plate.
import type { ReactNode } from "react";
import type { DraftFace, DraftGame, DraftSeat } from "../data";
import { Avatar } from "../ui/bars";
import { FitLine } from "../ui/fit-line";
import { first } from "./moves";
import { Face } from "./parts";

/** The faces before yours that are drawn; past them the ones just before you go. */
const MOST = 5;

export function TurnCard({ game, tone, kick, line, until, last, note, children }: { game: DraftGame; /** Yours, somebody's, or somebody's that's dragging on. */ tone: "you" | "quiet" | "away"; kick: string; line: string; /** Picks until yours, 0 on your turn; -1: none to come. */ until: number; /** Who was just taken, and by whom ("Jordan took Eric"). */ last: { face: DraftFace | null; words: string } | null; /** With no more picks of yours: what to say instead. */ note?: string | null; /** What whoever runs it can do for them. */ children?: ReactNode }) {
  const seatOf = (id: string | undefined): DraftSeat | undefined => game.seats.find((s) => s.playerId === id);
  const turns = game.turns.slice(game.made);
  const up = seatOf(turns[0] ?? game.clock?.playerId);
  const way = until > 0 ? turns.slice(0, until + 1) : [];
  const shown = way.length > MOST ? [...way.slice(0, MOST - 2), null, way.at(-1)!] : way;
  const mine = tone === "you";
  return (
    <section data-clock={tone} className={`relative mx-4 mt-3 overflow-hidden rounded-[4px] bg-plate text-plate-foreground ${mine ? "nd-onclock" : ""}`}>
      <div className="flex items-center gap-3.5 p-3.5">
        <span className={`flex-none rounded-[3px] ${mine ? "shadow-[0_0_0_2px_var(--foreground)]" : ""}`}>
          <Avatar id={up?.userId ?? up?.playerId ?? "?"} name={up?.name ?? "?"} size={64} />
        </span>
        <span className="min-w-0 flex-1">
          {/* Two lines before it's smaller than the count under it (a long name at 320). */}
          <b data-clock-kick className="type-caption block leading-[.95]">
            <FitLine two least={22} leading={0.95} className="name-gap" sizes={[40, 36, 32]}>
              {kick}
            </FitLine>
          </b>
          <span className="type-small mt-1.5 block text-pretty text-plate-muted">{line}</span>
        </span>
      </div>
      {until > 0 && (
        <div data-until={until} className="flex items-center gap-3 border-t border-plate-foreground/10 px-3.5 py-3">
          <b className="type-num text-headline-card leading-none">{until}</b>
          <span className="type-row min-w-0 flex-1 leading-tight">{until === 1 ? "pick until yours" : "picks until yours"}</span>
          <ol className="flex flex-none items-center gap-1.5" aria-hidden>
            {shown.map((id, i) => {
              const s = id ? seatOf(id) : null;
              const you = !!s?.you;
              return id ? (
                <li key={`${id}-${i}`} className="flex w-9 flex-col items-center gap-1">
                  <span className={`rounded-[3px] ${you ? "shadow-[0_0_0_2px_var(--foreground)]" : ""}`}>
                    <Avatar id={s?.userId ?? id} name={s?.name ?? "?"} size={30} />
                  </span>
                  <small className={`block w-full truncate text-center text-badge font-semibold leading-none ${you ? "" : "text-plate-muted"}`}>{you ? "You" : first(s?.name ?? "")}</small>
                </li>
              ) : (
                <li key="gap" className="type-num text-num-row text-plate-muted">
                  …
                </li>
              );
            })}
          </ol>
        </div>
      )}
      {note && <p className="type-row border-t border-plate-foreground/10 px-3.5 py-3">{note}</p>}
      {last && (
        <p data-last-pick className="type-small flex min-h-11 items-center gap-2.5 border-t border-plate-foreground/10 px-3.5 py-1.5 text-plate-muted">
          {last.face && <Face src={last.face.photo} name={last.face.name} className="size-8 flex-none rounded-[2px] text-xs" />}
          {last.words}
        </p>
      )}
      {children && <div className="flex gap-2 border-t border-plate-foreground/10 p-3">{children}</div>}
    </section>
  );
}

/** "Riley's turn". */
export const turnWords = (name: string) => `${first(name)}’${/s$/i.test(first(name)) ? "" : "s"} turn`;
/** Two picks in a row, and why where the order says why: it turns round after each round, so whoever went last in it goes again. (A cold reader
 *  asked of "Riley's turn again": why does she get two?) Null when the last pick was somebody else's. */
export function againWords(game: Pick<DraftGame, "made" | "picks" | "seats" | "turns">, name: string): string | null {
  if (!game.made || game.picks.at(-1)?.playerId !== game.turns[game.made]) return null;
  return game.made % game.seats.length === 0 ? `${first(name)} went last, so picks twice` : `${first(name)} picks twice`;
}
