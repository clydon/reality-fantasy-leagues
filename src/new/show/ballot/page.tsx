"use client";

// A ballot's own pages, over the whole screen in place of a game's page (show/game-page.tsx): one award at a time, your ballot, and the stop after five (docs/design-round/award-shows-spec.md).
import { useCallback, useEffect, useMemo, useSyncExternalStore, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { useAfterBallot } from "../../data";
import { BallotHere, type BallotApp } from "./app";
import { AwardCard } from "./award";
import { useBallot, useNight, usePick } from "./data";
import { CouchAwards, End } from "./end";
import { FriendPage } from "./friend";
import type { Award } from "./model";
import { SendIt } from "./send";
import { Handed, WhoFor } from "./pass";
import { Covered, fresh, Tell, Winner } from "./night";
import { Press } from "./parts";
import { settling, usePlace } from "./place";
import { BusyBits, useAction } from "../../ui/busy";
import { YoureIn, YourBallot } from "./yours";

const noop = () => () => {};

export function BallotGame({ seasonId, leagueId, onBack, onMenu, onInvite, couch }: { seasonId: string; leagueId: string; onBack: () => void; onMenu: () => void; onInvite: (() => void) | null; couch: { id: string; name: string } | null }) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const { place, seat, go, instead, up, hand } = usePlace();
  const { b, failed, again } = useBallot(seasonId, leagueId, seat);
  const pick = usePick(seasonId, leagueId, seat);
  // What's on the other pages about it is read again as it's left, once, and not at every tap.
  const after = useAfterBallot();
  useEffect(() => () => after(seasonId), [after, seasonId]);
  const night = useNight(seasonId, leagueId);
  const page = b?.page ?? null;

  // It starts while you're on it: it's asked again right then, and what was open shuts.
  const startsAt = page?.night.startsAt && !page.night.begun ? Date.parse(page.night.startsAt) : null;
  useEffect(() => {
    if (startsAt === null) return;
    const ms = startsAt - Date.now();
    if (ms > 86_400_000) return;
    const t = setTimeout(again, Math.max(1_000, ms + 500));
    return () => clearTimeout(t);
  }, [startsAt, again]);

  const { state, id: busy, run } = useAction();
  const open = useCallback(async (a: Award) => { await night.open(a.key); fresh.add(a.key); go("winner", a.key); }, [night, go]);
  const app = useMemo<BallotApp | null>(
    () => b && { b, seasonId, leagueId, couch, go, up, instead, night, open, holder: seat ? b.you : null, hand, reveal: (a: Award) => void run(() => open(a)), leave: !seat ? onBack : () => (Object.keys(b.mine).length ? go("handed") : hand(null, "your-ballot")), menu: onMenu, invite: onInvite, pick, shut: (a: Award) => (b.page.ownPace ? !!a.won : b.page.night.begun) || !b.page.you },
    [b, seasonId, leagueId, couch, night, open, run, go, up, instead, seat, hand, onBack, onMenu, onInvite, pick]
  );

  // Where there's nothing to see yet, or any more (an old link, or Back to an award that's shut): the nearest place there is. Whoever's picked nothing goes straight to the first one.
  const at = ((): { at: string; id?: string } | null => {
    if (!app || !b) return null;
    const next = b.awards.find((a) => !a.pick && !app.shut(a));
    const a = b.byKey[place?.id ?? ""], covered = b.awards.filter((x) => x.covered).length, seen = b.awards.some((x) => x.won);
    // Nobody who hasn't watched is shown a board with one of them about to open under a thumb: what's in is all covered, and the page says so.
    const home = covered > 1 && !seen && !place?.id && (!page!.ownPace || Object.keys(b.mine).length) ? { at: "covered" } : Object.keys(b.mine).length || !next ? { at: "your-ballot" } : { at: "pick", id: next.key };
    // In somebody else's hands: their picks, then it's handed back.
    if (seat) return place?.at === "pick" && a && !app.shut(a) ? place : place?.at === "your-ballot" || place?.at === "handed" ? place : Object.keys(b.mine).length ? { at: "handed" } : home;
    if (!place) return home;
    if (place.at === "here") return !page!.night.begun && b.you ? place : home;
    if (place.at === "covered") return covered ? place : { at: "your-ballot" };
    if (place.at === "friend") return b.others.some((f) => f.id === place.id) ? place : { at: "your-ballot" };
    if (place.at === "tell") return a && page!.night.begun && b.you ? place : { at: "your-ballot" };
    if (place.at === "winner") return a?.won ? place : { at: "your-ballot" };
    if (place.at === "send") return Object.keys(b.mine).length ? place : home;
    if (place.at === "end" || place.at === "awards") return page!.ended && (place.at === "end" || page!.couchAwards.length) ? place : { at: "your-ballot" };
    if (place.at === "pick") return b.byKey[place.id ?? ""] && !app.shut(b.byKey[place.id!]) ? place : { at: "your-ballot" };
    if (place.at === "youre-in") return b.first.every((a) => a.pick) && !page?.night.begun ? place : home;
    return place.at === "your-ballot" ? place : { at: "your-ballot" };
  })();
  // (They're off this phone, or it's started: it's yours again.)
  useEffect(() => { if (seat && failed) hand(null, "your-ballot"); }, [seat, failed, hand]);
  const [to, id] = [at?.at, at?.id], here = place?.at === to && place?.id === id;
  useEffect(() => { if (to && !here) instead(to, id); }, [to, id, here, instead]);

  if (!mounted) return null;
  return createPortal(
    <div data-ballot={leagueId} onClickCapture={(e: MouseEvent) => { if (settling(e)) { e.stopPropagation(); e.preventDefault(); } }} className="nd-fixed-x fixed inset-y-0 z-[70] overflow-y-auto overscroll-contain bg-background text-foreground [scrollbar-width:none]">
      {state !== "idle" && <span className="pointer-events-none fixed inset-x-0 top-0 z-50 block h-1"><BusyBits state={state} id={busy} /></span>}
      {app && b && to ? (
        <BallotHere value={app}>{to === "pick" ? <AwardCard a={b.byKey[id!]} /> : to === "here" ? <WhoFor /> : to === "handed" ? <Handed /> : to === "youre-in" ? <YoureIn /> : to === "friend" ? <FriendPage key={id} f={b.others.find((f) => f.id === id)!} /> : to === "tell" ? <Tell key={id} a={b.byKey[id!]} /> : to === "winner" ? <Winner key={id} a={b.byKey[id!]} /> : to === "covered" ? <Covered /> : to === "end" ? <End /> : to === "awards" ? <CouchAwards /> : to === "send" ? <SendIt /> : <YourBallot />}</BallotHere>
      ) : failed ? (
        <div className="grid h-full place-content-center gap-4 px-8 text-center"><p className="type-body">Your ballot didn&rsquo;t load.</p><Press onClick={again}>Try again</Press><Press tone="plain" onClick={onBack}>Back</Press></div>
      ) : (
        <div aria-busy className="flex h-full flex-col gap-[3px] pt-[120px]">{[0, 1].map((i) => <div key={i} className="flex flex-1 gap-[3px]">{[0, 1, 2].map((k) => <span key={k} className="flex-1 animate-pulse bg-card" />)}</div>)}<span className="h-[68px]" /></div>
      )}
    </div>,
    document.body
  );
}
