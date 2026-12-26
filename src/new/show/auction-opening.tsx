"use client";

import { useEffect, useState } from "react";
import type { AuctionLot } from "@/lib/game/draft-view";
import type { DraftGame } from "../data";
import { colourAsField } from "@/lib/people";
import { colourField } from "../sports/team-field";
import { Avatar } from "../ui/bars";
import { FitName } from "../ui/fit-line";
import { Btn } from "../ui/parts";
import { usePeopleLook } from "./people-look";
import { Face } from "./parts";

// The auction as it opens (lane 7 part 15; docs/design-round/l7-p15-auction-shape.md A11 to A14): one castaway a beat, dearest first, the
// winner landing on their own colour with the price, then the bids it beat. A tap goes on at any moment (the left edge back), said till the
// first one; Skip goes to the teams. Whoever went for the lowest price with nobody else after them, and the places no bid filled, are one
// last beat together (a tap each, they ran the end down: the check). `only`: one castaway's, from the teams. Everything's on the read (draft-view.ts auctionLots): nothing here is worked out.

const money = (n: number) => `$${n.toLocaleString("en-US")}`;
const LAND = 420;
const REST = 720;
/** Past this many players won, only the dearest TOLD are told one at a time. */
const LONG = 40;
const TOLD = 10;
const WHY = { full: "had a full team by then", spent: "had spent too much by then", behind: "a backup, not needed", place: "had no place left there" };

export function AuctionOpening({ game, name, only = null, onDone }: { game: DraftGame; name: (n: string | null | undefined) => string; only?: string | null; onDone: () => void }) {
  const lots = game.auction?.lots ?? [];
  const floor = game.auction?.floor ?? 1;
  const quiet = (l: AuctionLot) => l.filled || (l.price <= floor && !l.others.length);
  // One of those alone is its own beat; more go together.
  const together = lots.filter(quiet).length > 1 || lots.some((l) => l.filled);
  // A sport's sixty and more: the ten dearest, then the teams, where a face opens its own bids (l7-p21-sheet-shape.md B19).
  const long = game.size * game.seats.length > LONG;
  const fought = lots.filter((l) => !quiet(l));
  const told = (together || long) && (!long || fought.length) ? fought : lots;
  const won = long ? (only ? lots.filter((l) => l.castawayId === only) : told.slice(0, TOLD)) : told;
  const rest = together && !long ? lots.filter(quiet) : [];
  const short = game.auction?.short ?? [];
  const beats = won.length + (rest.length > 0 || (short.length > 0 && !long) ? 1 : 0);
  const [at, setAt] = useState(() => {
    const i = only ? won.findIndex((l) => l.castawayId === only) : 0;
    return i >= 0 ? i : won.length;
  });
  const [tapped, setTapped] = useState(!!only);
  const seat = (id: string) => game.seats.find((s) => s.playerId === id);
  const face = (id: string) => game.cast.find((c) => c.id === id);
  const idOf = (id: string) => seat(id)?.userId ?? id;
  const called = (id: string) => (seat(id)?.you ? "You" : (seat(id)?.name.split(" ")[0] ?? "Someone"));
  const look = usePeopleLook(game.seats.map((s) => ({ id: s.userId ?? s.playerId, name: s.name })));
  const go = (by: number) => {
    setTapped(true);
    if (at + by >= beats) onDone();
    else setAt(Math.max(0, at + by));
  };
  const last = at + 1 >= beats;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "Escape") onDone();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const lot: AuctionLot | undefined = won[at];
  const c = lot ? face(lot.castawayId) : null;
  const others = Math.min(5, Math.max(0, game.seats.length - 1));
  return (
    <div data-auction-opening={at + 1} role="dialog" aria-modal aria-label={`${game.name}: the bids are open`} className="nd-fixed-x dark fixed inset-y-0 z-50 flex flex-col bg-background pt-[env(safe-area-inset-top,0px)] text-foreground">
      <div aria-hidden className="h-[3px] flex-none bg-foreground/15">
        <span className="block h-full origin-left bg-foreground transition-transform duration-300 motion-reduce:transition-none" style={{ transform: `scaleX(${(at + 1) / Math.max(1, beats)})` }} />
      </div>
      <div className="flex h-12 flex-none items-center justify-between pl-4">
        <b className="type-head">{game.name}</b>
        {(only || !last) && (
          <button type="button" data-auction-skip onClick={onDone} className="nd-press h-11 px-4 text-row font-semibold text-muted-foreground">
            {only ? "Close" : "Skip"}
          </button>
        )}
      </div>

      <div key={at} className="relative flex min-h-0 flex-1 flex-col pb-[calc(16px+env(safe-area-inset-bottom,0px))]">
        {lot ? (
          <>
            <div className="nd-rise relative isolate mx-4 min-h-0 flex-1 overflow-hidden rounded-[4px]">
              <Face src={c?.photo ?? null} name={c?.name} className="absolute inset-0 -z-10 size-full" />
              <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(transparent_55%,rgba(6,8,12,.88))]" />
              <b className="type-caption absolute inset-x-4 bottom-3 text-headline italic leading-[0.95] text-white [text-shadow:0_2px_16px_rgba(0,0,0,.6)]">{name(c?.name)}</b>
            </div>
            <div
              data-auction-winner={called(lot.playerId)}
              className={`nd-rise flex flex-none items-center gap-3 px-4 py-3 ${seat(lot.playerId)?.you ? "shadow-[inset_0_2px_0_#fff]" : ""}`}
              style={{ animationDelay: `${LAND}ms`, background: `linear-gradient(90deg, ${colourField(colourAsField(look.colour(idOf(lot.playerId))), "lit")} 20%, transparent)` }}
            >
              <Avatar id={idOf(lot.playerId)} name={called(lot.playerId)} size={56} colour={look.colour(idOf(lot.playerId))} />
              <span className="min-w-0 flex-1">
                <b className="type-caption block truncate text-headline-card leading-none">{called(lot.playerId)}</b>
                {lot.tied && <small className="mt-1 block text-detail text-white/80">Tied at {money(lot.price)} · drawn at random</small>}
              </span>
              <b className="type-score text-headline">{money(lot.price)}</b>
            </div>
            {/* The bids it beat: room for everyone else's, so the photo keeps its size from beat to beat. */}
            <div className="mx-4 flex-none" style={{ height: others * 44 + (game.seats.length > 6 ? 30 : 8) }}>
              {lot.others.length ? (
                <ul className="nd-rise" style={{ animationDelay: `${REST}ms` }}>
                  {lot.others.slice(0, 5).map((o) => (
                    <li key={o.playerId} data-auction-other={called(o.playerId)} className="flex h-11 items-center gap-2.5 border-b border-border last:border-b-0">
                      <Avatar id={idOf(o.playerId)} name={called(o.playerId)} size={28} colour={look.colour(idOf(o.playerId))} />
                      <span className="min-w-0 flex-1 truncate text-row font-semibold">
                        {called(o.playerId)}
                        {o.why && <small className="ml-2 text-detail font-normal text-muted-foreground">{WHY[o.why]}</small>}
                      </span>
                      <b className="type-num text-num text-muted-foreground">{money(o.bid)}</b>
                    </li>
                  ))}
                  {lot.others.length > 5 && <li data-auction-more className="pt-1 text-body-small text-muted-foreground">and {lot.others.length - 5} more bid less</li>}
                </ul>
              ) : (
                <p className="nd-rise pt-3 text-body-small text-muted-foreground" style={{ animationDelay: `${REST}ms` }}>
                  Nobody else bid
                </p>
              )}
            </div>
            <span className="sr-only" aria-live="polite">
              {`${c?.name}: ${called(lot.playerId)}, ${money(lot.price)}${lot.others.map((o) => `, ${called(o.playerId)} bid ${money(o.bid)}`).join("")}`}
            </span>
          </>
        ) : (
          <div data-auction-left className="flex min-h-0 flex-1 flex-col justify-center px-4">
            <b className="type-caption nd-rise block text-headline italic leading-[0.95] [text-wrap:balance]">{rest.length ? `The last ones, ${money(floor)} each` : "Places left empty"}</b>
            <p className="type-sub nd-rise mt-2 text-muted-foreground" style={{ animationDelay: "80ms" }}>
              {!rest.length ? "No bid won these places" : rest.some((l) => !l.filled) ? (rest.some((l) => l.filled) ? "Nobody else bid on them, or nobody bid at all and they were drawn at random" : "Nobody else bid on them") : "Nobody bid on them, so they were drawn at random"}
            </p>
            <ul className="mt-5">
              {game.seats
                .filter((s) => rest.some((l) => l.playerId === s.playerId) || short.includes(s.playerId))
                .map((s, i) => {
                  const mine = rest.filter((l) => l.playerId === s.playerId);
                  return (
                    <li key={s.playerId} className="nd-rise flex min-h-16 items-center gap-3 border-t border-border py-2" style={{ animationDelay: `${160 + i * 90}ms` }}>
                      <Avatar id={idOf(s.playerId)} name={s.name} size={36} colour={look.colour(idOf(s.playerId))} />
                      <b className="type-row min-w-0 flex-1 truncate">{called(s.playerId)}</b>
                      {mine.length ? (
                        <span className="flex gap-2">
                          {mine.slice(0, 4).map((l) => (
                            <span key={l.castawayId} className="w-[54px] text-center">
                              <Face src={face(l.castawayId)?.photo ?? null} name={face(l.castawayId)?.name} className="mx-auto size-11 rounded-[3px]" />
                              <small className="block text-badge leading-tight text-muted-foreground">
                                <FitName px={11}>{name(face(l.castawayId)?.name)}</FitName>
                              </small>
                            </span>
                          ))}
                        </span>
                      ) : (
                        <span className="text-detail text-muted-foreground">Short of a full team</span>
                      )}
                    </li>
                  );
                })}
            </ul>
          </div>
        )}
        {/* How it goes on, till it's been done once; the last one's way out is a button of its own. */}
        <div className="flex-none px-4 pt-2">
          {last ? (
            <Btn data-auction-teams wide onClick={onDone} className="relative z-30">
              {only ? "Back to the teams" : "See the teams"}
            </Btn>
          ) : (
            <p data-auction-hint={tapped ? undefined : ""} className="grid h-7 place-items-center text-detail text-muted-foreground">{tapped ? "" : "Tap for the next one"}</p>
          )}
        </div>
        {/* The whole stage goes on, its left edge back: over the picture, under Skip. */}
        <button type="button" data-auction-next aria-label={last ? "See the teams" : "Next"} onClick={() => go(1)} className="absolute inset-0 z-10" />
        {at > 0 && <button type="button" data-auction-back aria-label="Back one" onClick={() => go(-1)} className="absolute inset-y-0 left-0 z-20 w-[22%]" />}
      </div>
    </div>
  );
}
