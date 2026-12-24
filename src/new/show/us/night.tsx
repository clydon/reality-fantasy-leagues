"use client";

// Tonight's episode on a show's Games tab (docs/design-round/show-games-tab-spec.md, 3 and 8), from the morning of its day: who's in, and "I'm in"; once it's on,
// Watch along, at the top of the page. The league's own card (couch/us/night-card.tsx) with the show's picture on it. Only for a couch, and only for somebody
// who's up to it: behind, what's next is the one before.

import { useState } from "react";
import { nightSays } from "@/lib/sports/us";
import { epName } from "@/lib/game/show-words";
import { dayDiff } from "../../clock";
import { NightCard, type NightPerson } from "../../couch/us/night-card";
import { openPlan } from "../../couch/watch-plans";
import { knownMark } from "../../couch/where";
import { plansApi, useSetPlans, useWatchCard } from "../../data";
import { useMe } from "../../session";
import { useNow } from "../../ui/bars";
import { secondTap } from "../../ui/busy";
import { ShowArt } from "../../ui/show-bar";
import { toast } from "../../ui/toast";
import { useStartWatch } from "../start-watch";
import { stripState } from "../strip";
import { clock } from "../tonight/words";
import type { ShowData } from "../use-show";
import { useOpenWatch } from "../watch-open";

/** The night there's a card for now, and whether it's on. Null: none. */
export function nightNow(show: ShowData, now: number): { n: number; at: number; on: boolean } | null {
  const up = show.upNext;
  const at = up?.airAt ? Date.parse(up.airAt) : NaN;
  if (!up || !Number.isFinite(at) || show.solo || show.readOnly || !show.couch || show.header?.show.kind === "sport") return null;
  if ((show.people ?? []).length < 2) return null;
  const seen = knownMark(show);
  if (seen !== null && seen >= up.number) return null;
  if ((seen ?? 0) < up.number - 1) return null;
  if (up.live) return { n: up.number, at, on: true };
  return at > now && dayDiff(at, now) === 0 ? { n: up.number, at, on: false } : null;
}

/** It's on: over everything on the tab but a move still to make. */
export function UsNightOn({ show }: { show: ShowData }) {
  const night = nightNow(show, 0);
  return night?.on ? (
    <div className="px-4 pt-4">
      <UsNight show={show} night={night} />
    </div>
  ) : null;
}

/** Before it starts: at the head of What's on, from the morning of its day. */
export function UsNightNext({ show }: { show: ShowData }) {
  const night = nightNow(show, useNow(false));
  return night && !night.on ? <UsNight show={show} night={night} /> : null;
}

function UsNight({ show, night }: { show: ShowData; night: NonNullable<ReturnType<typeof nightNow>> }) {
  const me = useMe().id;
  const now = useNow(false);
  const setPlans = useSetPlans();
  const openWatch = useOpenWatch();
  const watch = useStartWatch(show);
  const seasonId = show.header?.seasonId ?? "";
  const couchId = show.couch?.id ?? "";
  const plan = (show.home?.plans ?? []).find((p) => p.couchId === couchId && p.seasonId === seasonId && p.episode === night.n) ?? null;
  const watching = useWatchCard(seasonId, couchId, night.on).data?.now ?? [];
  // As tapped, at once, till the answer says the same; a refusal puts it back.
  const [tapped, setTapped] = useState<boolean | null>(null);
  const mine = tapped ?? (!!plan && (plan.you === "host" || plan.you === "in"));
  const members = show.couch?.members ?? [];
  const person = (id: string, was: string): NightPerson => ({ id, name: id === me ? "You" : (members.find((p) => p.userId === id)?.name ?? was), you: id === me });
  const in_ = [...(mine ? [person(me, "You")] : []), ...(plan?.people ?? []).filter((p) => p.answer === "in" && p.userId !== me).map((p) => person(p.userId, p.name))];
  const here = watching.filter((w) => w.episode === night.n && w.userId !== me).map((w) => person(w.userId, w.name));
  const at = plan && !night.on ? Date.parse(plan.startsAt) : night.at;
  const minutes = Math.max(0, Math.floor((now - night.at) / 60000));
  const [big, small] = night.on ? ["On now", minutes ? `${minutes} ${minutes === 1 ? "minute" : "minutes"} in` : "Just started"] : [clock(at), "Tonight"];
  const title = epName(show.words, night.n, "long");
  const tap = async () => {
    // A night you asked people to is called off on its own sheet.
    if (plan?.you === "host" && plan.people.some((p) => p.invited)) return openPlan({ kind: "plan", planId: plan.id });
    if (secondTap()) return;
    const next = !mine;
    setTapped(next);
    try {
      setPlans((await plansApi.mark(seasonId, couchId, night.n, next)).plans);
    } catch {
      toast.quiet(next ? "That didn’t go through. Try again." : "Still in: that didn’t go through.");
    }
    setTapped(null);
  };
  return (
    <>
      <NightCard
        id={`${seasonId}-${night.n}`}
        art={
          <span className="relative isolate flex h-[104px] w-full items-end overflow-hidden">
            <ShowArt seasonId={seasonId} artUrl={show.header?.show.backdropUrl || show.header?.show.artUrl || null} name={show.header?.show.name ?? ""} className="absolute inset-0 -z-[2] size-full" position="50% 25%" />
            <span aria-hidden className="absolute inset-0 -z-[1] bg-[linear-gradient(180deg,rgba(11,14,21,.1),rgba(11,14,21,.78))]" />
            <b className="type-caption px-3 pb-2.5 text-num text-white [text-shadow:0_1px_2px_rgba(0,0,0,.5)]">{title}</b>
            {/* The league's bug, at the right: a show's picture has somebody in the middle of it. */}
            <span className="absolute right-3 top-4 min-w-[104px] bg-background px-4 py-2 text-center shadow-[0_8px_20px_rgba(0,0,0,.45)] [clip-path:polygon(9px_0,100%_0,calc(100%_-_9px)_100%,0_100%)]">
              <span className="type-num block whitespace-nowrap text-num">{big}</span>
              <span className="mt-1 block whitespace-nowrap text-badge text-muted-foreground">{small}</span>
            </span>
          </span>
        }
        label={`${title}, ${small} ${big}`}
        onOpen={() => (night.on ? watch.start(night.n) : openWatch(night.n))}
        people={here.length ? here : in_}
        says={nightSays({ on: night.on, open: true, here: here.map((p) => p.name), said: in_.map((p) => p.name) })}
        mine={mine}
        onIn={() => void tap()}
        watch={night.on ? () => watch.start(night.n) : undefined}
        must={stripState(show)?.tone !== "due"}
      />
      {watch.node}
    </>
  );
}
