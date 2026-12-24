"use client";

// Tonight's episode on a show's Games tab (docs/design-round/show-games-tab-spec.md, 3 and 8), from the morning of its day: who's in, and "I'm in"; once it's on,
// Watch along, at the top of the page. Only for a couch, and only for somebody who's up to it: behind, what's next is the one before it.

import { epName } from "@/lib/game/show-words";
import { dayDiff } from "../../clock";
import { NightCard } from "../../couch/us/night-card";
import { openPlan } from "../../couch/watch-plans";
import { knownMark } from "../../couch/where";
import { plansApi, useSetPlans, useWatchCard } from "../../data";
import { useMe } from "../../session";
import { useNow } from "../../ui/bars";
import { ShowArt } from "../../ui/show-bar";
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

/** It's on: over everything on the tab, what's due included. */
export function UsNightOn({ show }: { show: ShowData }) {
  const night = nightNow(show, 0);
  return night?.on ? (
    <div className="px-4 pt-4">
      <UsNight show={show} night={night} />
    </div>
  ) : null;
}

export function UsNight({ show, night }: { show: ShowData; night: NonNullable<ReturnType<typeof nightNow>> }) {
  const me = useMe().id;
  const now = useNow(false);
  const setPlans = useSetPlans();
  const openWatch = useOpenWatch();
  const watch = useStartWatch(show);
  const seasonId = show.header?.seasonId ?? "";
  const couchId = show.couch?.id ?? "";
  const plan = (show.home?.plans ?? []).find((p) => p.couchId === couchId && p.seasonId === seasonId && p.episode === night.n) ?? null;
  // Who's in the watch along now, once it's on.
  const card = useWatchCard(seasonId, couchId, night.on);
  const people = show.couch?.members ?? [];
  const called = (id: string, was: string) => (id === me ? "You" : (people.find((p) => p.userId === id)?.name ?? was));
  const mine = !!plan && (plan.you === "host" || plan.you === "in");
  const there = night.on
    ? (card.data?.now ?? []).filter((w) => w.episode === night.n && w.userId !== me).map((w) => ({ id: w.userId, name: called(w.userId, w.name) }))
    : (plan?.people ?? []).filter((p) => p.answer === "in").sort((a, b) => Number(b.userId === me) - Number(a.userId === me)).map((p) => ({ id: p.userId, name: called(p.userId, p.name) }));
  const at = plan && !night.on ? Date.parse(plan.startsAt) : night.at;
  const minutes = Math.max(0, Math.floor((now - night.at) / 60000));
  const art = show.header?.show.backdropUrl || show.header?.show.artUrl || null;
  const say = async () => {
    // A night you asked people to is called off on its own sheet.
    if (mine && plan!.you === "host" && plan!.people.some((p) => p.invited)) return openPlan({ kind: "plan", planId: plan!.id });
    setPlans((await plansApi.mark(seasonId, couchId, night.n, !mine)).plans);
  };
  return (
    <>
      <NightCard
        picture={<ShowArt seasonId={seasonId} artUrl={art} name={show.header?.show.name ?? ""} className="size-full object-cover object-[50%_25%]" />}
        title={epName(show.words, night.n, "long")}
        big={night.on ? "On now" : clock(at)}
        small={night.on ? (minutes ? `${minutes} ${minutes === 1 ? "minute" : "minutes"} in` : "Just started") : "Tonight"}
        on={night.on}
        people={there}
        mine={mine}
        onOpen={() => (night.on ? watch.start(night.n) : openWatch(night.n))}
        onMine={say}
        watch={night.on ? { must: stripState(show)?.tone !== "due", go: () => watch.start(night.n) } : undefined}
      />
      {watch.node}
    </>
  );
}
