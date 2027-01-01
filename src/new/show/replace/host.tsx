"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { PickTurn } from "@/lib/game/pick-view";
import { epName, unbroken } from "@/lib/game/show-words";
import { replace as write, useAfterReplace, useReplacements, useSeasonWaivers } from "../../data";
import { failWords, secondTap } from "../../ui/busy";
import { EmptyState } from "../../ui/parts";
import { PushedPage, usePushedPage } from "../../ui/page";
import { Sheet } from "../../ui/sheet";
import { toast } from "../../ui/toast";
import type { ShowData } from "../use-show";
import { WhoCameIn } from "./came-in";
import { Compare } from "./compare";
import { whoOf } from "../cap/parts";
import { CapPick } from "../cap/pick";
import { closePick, openPick, usePickAsk, type PickAsk } from "./open";
import { CompareDoor, DoneBtn, PickBody, PickFoot, PickTitle, WhoGoes } from "./pick-someone";
import { freeFor, INSTEAD, placeFor, placesAsked, placesIn, placesLeft, placesWaiting, settle, tap, tapOn, tapsHeard, tapsVersion, turnKey, whenOf, withTaps } from "./turn";

// The pick where it's drawn: the tap, saved there and then (kept in order, taken back with why if the server won't), and the sheet it comes up in from the
// Games tab, a game's page, Home, a reminder and Replacements. The reveal's last slide draws the same parts (pick-beat.tsx).

// One at a time, in the order they were tapped: two taps never cross on the way.
let line: Promise<unknown> = Promise.resolve();
const inOrder = (job: () => Promise<unknown>) => void (line = line.then(job));

/** A turn with what's been tapped laid over it, whose place the next tap is for, and the tap. `read`: when the turn came from the server. */
export function useTurn(base: PickTurn | null | undefined, read: number, o: { leagueId: string; player?: string; swap?: string }) {
  useSyncExternalStore(tapsHeard, tapsVersion, () => 0);
  const after = useAfterReplace();
  const [last, setLast] = useState<string | null>(null);
  const turn = base ? withTaps(base, o.leagueId, read, o.swap) : null;
  // (Nothing's said of a tap that went: the headline, your team and the faces all have it, and a tap on them again takes them back.)
  const keep = (t: PickTurn, under: string, id: string | null, send: () => Promise<unknown>) => {
    const key = turnKey(o.leagueId, t);
    const n = tap(key, under, id, !o.player);
    inOrder(() =>
      send()
        .then(
          () => settle(key, under, n, true),
          (e) => {
            settle(key, under, n, false);
            toast.quiet(failWords(e));
          }
        )
        .then(() => void after())
    );
  };
  const onTap = (id: string) => {
    // A double tap is a pick, never a pick and a take-back; nor does the second of the one that brought the faces up land on whoever's under it.
    if (secondTap()) return;
    const to = turn && tapOn(turn, id, last, o.swap);
    if (!turn || !to) return;
    setLast(to.out);
    keep(turn, to.out, to.now, () => write.pick(o.leagueId, to.out, to.now, o.player ?? null));
  };
  // Who they'd have instead: said with one of the picks it's for.
  const onInstead = (id: string | null) => {
    if (secondTap()) return;
    const of = turn && placesWaiting(turn).find((p) => !p.swap);
    if (turn && of) keep(turn, INSTEAD, id, () => write.pick(o.leagueId, of.out.id, of.asked!.id, o.player ?? null, id));
  };
  return { turn, slot: (turn && placeFor(turn, last, o.swap)?.out.id) ?? null, onTap, onInstead };
}

/** The pick as a sheet: the faces, and Compare one tap further in the same sheet. A swap nobody's been named for asks who goes first. */
function PickSheet({ show, seasonId, base, read, leagueId, game, ask, bar, open, onClose }: { show: ShowData; seasonId: string; base: PickTurn; read: number; leagueId: string; game: string; ask?: PickAsk; bar?: ReactNode; open: boolean; onClose: (left: number, made: boolean) => void }) {
  const asks = ask?.swap === true;
  const [goes, setGoes] = useState<string | undefined>(asks ? undefined : (ask?.swap as string | undefined));
  const { turn, slot, onTap, onInstead } = useTurn(base, read, { leagueId, player: ask?.player, swap: goes });
  const [compare, setCompare] = useState(false);
  const [made, setMade] = useState(false);
  if (!turn || !(turn.places.length || asks)) return null;
  const whose = ask?.player ? ask.name : undefined;
  const when = whenOf(turn, show.words, whose);
  // What it's about: all your places, or the swap they came to make (their team still shows the rest).
  const asked = { ...turn, places: placesAsked(turn, goes) };
  const left = placesLeft(asked);
  const close = () => onClose(placesLeft(turn).length, made);
  if (asks && !goes)
    return (
      <Sheet
        open={open}
        onOpenChange={(o) => !o && close()}
        title={<PickTitle places={[]} />}
        subtitle={game}
        bar={bar}
        foot={<SwapsFoot n={turn.swaps?.left ?? 0} until={when.until} />}
      >
        <WhoGoes turn={turn} seasonId={seasonId} leagueId={leagueId} onTap={(id) => !secondTap() && setGoes(id)} />
      </Sheet>
    );
  const picks = (id: string) => (setMade(true), onTap(id));
  const waits = placesWaiting(asked).some((p) => !p.swap);
  const out = (left[0] ?? asked.places.at(-1) ?? turn.places.at(-1)!).out;
  const free = freeFor(turn, slot);
  return (
    <Sheet
      open={open}
      onOpenChange={(o) => !o && close()}
      title={compare ? `Replace ${out.name}` : <PickTitle places={asked.places} whose={whose} />}
      subtitle={compare ? undefined : turn.fills ? `${game}, ${turn.fills}` : game}
      back={compare ? { label: "Back to the faces", onClick: () => setCompare(false) } : asks && !made ? { label: "Somebody else", onClick: () => setGoes(undefined) } : undefined}
      bar={bar}
      foot={!compare && <PickFoot turn={asked} when={when} whose={whose} end={left.length ? free.length > 1 && <CompareDoor onClick={() => setCompare(true)} /> : <DoneBtn onClick={close} />} />}
    >
      {compare ? (
        <Compare free={free} out={out} chosen={[...placesIn(turn).map((p) => p.now!.id), ...placesWaiting(turn).map((p) => p.asked!.id)]} seasonId={seasonId} leagueId={leagueId} episodes={[turn.after - out.weeks.length + 1, turn.after]} onPick={(id) => (picks(id), setCompare(false))} />
      ) : (
        <PickBody turn={turn} left={left.length} seasonId={seasonId} leagueId={leagueId} when={when} whose={whose} slot={slot} onTap={picks} onInstead={waits ? onInstead : undefined} />
      )}
    </Sheet>
  );
}

/** How many swaps they've left, and till when. */
const SwapsFoot = ({ n, until }: { n: number; until: string }) => (
  <p className="flex min-h-11 items-center border-t border-border pt-3 text-detail leading-tight text-muted-foreground">
    {n === 1 ? "1 swap left" : `${n} swaps left`} · until {unbroken(until)}
  </p>
);

interface Own {
  show: ShowData;
  seasonId: string;
  leagueId: string;
  ask?: PickAsk;
  bar?: ReactNode;
  open?: boolean;
  onClose: (left: number, made: boolean) => void;
}
/** Your own, whichever way the game has it: three people for so much, or whoever's free. */
export function OwnPick(p: Own) {
  const game = p.show.play?.find((g) => g.leagueId === p.leagueId);
  return game?.cap ? <OwnCap {...p} /> : <OwnFree {...p} />;
}

/** Three for $100: the turn's on the game itself. None (it's started, or the next one's come out while this was up), and it's shut. */
function OwnCap({ show, seasonId, leagueId, ask, bar, open = true, onClose }: Own) {
  const g = show.play!.find((x) => x.leagueId === leagueId)!, turn = g.cap!.turn;
  const shut = useRef(onClose), none = open && !turn;
  useEffect(() => void (shut.current = onClose));
  useEffect(() => void (none && shut.current(0, false)), [none]);
  if (!turn) return null;
  return <CapPick key={turn.after} show={show} seasonId={seasonId} g={g} turn={turn} who={whoOf(g)} swap={typeof ask?.swap === "string" ? ask.swap : undefined} bar={bar} open={open} onClose={onClose} />;
}

/** The turn that comes with the season's waivers. Nothing till it's read, or with nothing open. */
function OwnFree({ show, seasonId, leagueId, ask, bar, open = true, onClose }: Own) {
  const wv = useSeasonWaivers(seasonId, show.couch?.id ?? null, true);
  const week = wv.data?.games.find((g) => g.leagueId === leagueId);
  // Read, and there's nothing to choose (a friend picked for them a moment ago): never a sheet that's open and can't be seen.
  const none = !!wv.data && !wv.isFetching && open && !(week?.turn?.open && (week.turn.places.length || ask?.swap));
  const shut = useRef(onClose);
  useEffect(() => void (shut.current = onClose));
  useEffect(() => {
    if (none) shut.current(0, false);
  }, [none]);
  if (!week?.turn?.open) return null;
  return <PickSheet show={show} seasonId={seasonId} base={week.turn} read={wv.dataUpdatedAt} leagueId={leagueId} game={week.name} ask={ask} bar={bar} open={open} onClose={onClose} />;
}

/** A friend's, for whoever runs the game: read as it's opened. */
function FriendPick({ show, seasonId, ask, open }: { show: ShowData; seasonId: string; ask: PickAsk; open: boolean }) {
  const r = useReplacements(seasonId, show.couch?.id ?? null, ask.leagueId, ask.player!, open);
  const game = show.play?.find((g) => g.leagueId === ask.leagueId);
  if (game?.cap) return r.data?.cap ? <CapPick key={r.data.cap.after} show={show} seasonId={seasonId} g={game} turn={r.data.cap} who={whoOf(game)} player={ask.player} name={ask.name} open={open} onClose={closePick} /> : null;
  if (!r.data?.turn?.open) return null;
  return <PickSheet show={show} seasonId={seasonId} base={r.data.turn} read={r.dataUpdatedAt} leagueId={ask.leagueId} game={game?.name ?? ""} ask={ask} open={open} onClose={closePick} />;
}

/** Whatever's asked for (openPick), over the screen it's asked from. */
export function PickHost({ show, seasonId }: { show: ShowData; seasonId: string }) {
  const { ask, open } = usePickAsk();
  if (!ask) return null;
  const key = `${ask.leagueId}:${ask.player ?? ""}:${ask.swap ?? ""}`;
  return ask.player ? <FriendPick key={key} show={show} seasonId={seasonId} ask={ask} open={open} /> : <OwnPick key={key} show={show} seasonId={seasonId} leagueId={ask.leagueId} ask={ask} open={open} onClose={closePick} />;
}

export const useReplacementsPage = () => usePushedPage("replacements");

/** Everybody the game's replaced, over its page: who came in for whom, by episode; and for whoever runs it, Pick for Rose and Undo. */
export function ReplacementsPage({ show, seasonId, leagueId, back }: { show: ShowData; seasonId: string; leagueId: string; back: string }) {
  const page = useReplacementsPage();
  const after = useAfterReplace();
  const r = useReplacements(seasonId, show.couch?.id ?? null, leagueId, null, page.open);
  return (
    <PushedPage open={page.open} onClose={page.close} title="Replacements" back={back}>
      <div className="px-4 pb-10 pt-4">
        {r.data ? (
          r.data.list.length ? (
            <WhoCameIn
              list={r.data.list}
              lasts={r.data.lasts}
              episode={(n) => epName(show.words, n, "long")}
              onPick={(x) => openPick(x.whose.you ? { leagueId } : { leagueId, player: x.whose.playerId, name: x.whose.name })}
              onUndo={(x) =>
                write.undo(leagueId, x.id).then(
                  () => void after(),
                  (e) => {
                    void after();
                    throw e;
                  }
                )
              }
            />
          ) : (
            <EmptyState title="Nobody yet" line="Somebody goes home, and whoever comes in for them is here." />
          )
        ) : r.error ? (
          <EmptyState title="Couldn’t load this" line={failWords(r.error)} />
        ) : (
          <div aria-busy className="h-40 animate-pulse rounded-[6px] bg-card" />
        )}
      </div>
    </PushedPage>
  );
}
