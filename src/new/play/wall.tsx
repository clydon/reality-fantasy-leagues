"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Pause, Play, RotateCcw } from "lucide-react";
import type { PlayWall } from "@/lib/server/play-wall";
import { useCouchForSeason, useHome, type HomeShow } from "../data";
import { deskGet, deskSend, useDesk } from "../desk/data";
import { DeskHeader, Section } from "../desk/parts";
import { paths } from "../routes";
import { useShow, type ShowData } from "../screens/show-space";
import { LookProvider, usePeopleLook } from "../show/people-look";
import { Btn, Chip, EmptyState } from "../ui/parts";
import { RunCard, useRun, type Run } from "./run-card";

// Find › The wall (docs/PLAN-play.md slice 2; docs/design-round/wall-shape.md): every kind of game, playing on a season the admin watches,
// each on the Games tab's own card with its line. For flipping through on a phone and saying what looks old; and what a release's check
// opens (scripts/dev-test/check-wall.js). The runs are made ahead of time by a process of their own (src/lib/server/play-wall.ts).

type Kind = PlayWall["games"][number];
type Form = "few" | "many";
type Filter = "all" | "picture" | "none" | "stuck";

const TIME = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const DAY = new Intl.DateTimeFormat("en-US", { weekday: "long" });
/** "today, 4:12 PM", "Sunday, 4:12 PM", "Nov 15". */
const madeAt = (iso: string) => {
  const d = new Date(iso), days = (Date.now() - d.getTime()) / 864e5;
  if (d.toDateString() === new Date().toDateString()) return `today, ${TIME.format(d)}`;
  return days < 6 ? `${DAY.format(d)}, ${TIME.format(d)}` : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

export function WallPage() {
  const { data: home } = useHome();
  const router = useRouter();
  const asked = useSearchParams().get("season");
  // A show you've seen some of: the one furthest along on your phone, unless one was asked for.
  const seen = (s: HomeShow) => Math.min(s.seenThrough ?? s.latestAired, s.latestAired);
  const shows = (home?.shows ?? []).filter((s) => s.show.kind !== "sport" && s.ready !== false && seen(s) > 0);
  const on = shows.find((s) => s.seasonId === asked) ?? [...shows].sort((a, b) => Number(b.status === "airing") - Number(a.status === "airing") || seen(b) - seen(a))[0];
  return (
    <div className="pb-16" data-wall-page>
      <DeskHeader title="The wall" back={{ label: "Find", href: paths.desk("find") }} />
      {!home ? (
        <Section>
          <div aria-busy className="h-72 animate-pulse rounded-[4px] bg-card" />
        </Section>
      ) : !on ? (
        <EmptyState title="Nothing to play them on" line="Every kind of game plays on a show you've seen at least one episode of." />
      ) : (
        <>
          {shows.length > 1 && (
            <div role="group" aria-label="Which show" className="mt-3 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
              {shows.map((s) => (
                <Chip key={s.seasonId} on={s === on} data-wall-show={s.seasonId} onClick={() => router.replace(paths.deskWall(s.seasonId), { scroll: false })} className="h-11 flex-none">
                  {s.seasonName ?? s.show.name}
                </Chip>
              ))}
            </div>
          )}
          <Wall key={on.seasonId} seasonId={on.seasonId} />
        </>
      )}
    </div>
  );
}

function Wall({ seasonId }: { seasonId: string }) {
  const at = `/wall?season=${encodeURIComponent(seasonId)}`;
  const { data: wall, error, refetch } = useDesk<PlayWall>(at);
  const { data: home } = useHome();
  const couch = useCouchForSeason(home, seasonId);
  const look = usePeopleLook((couch?.members ?? []).map((x) => ({ id: x.userId, name: x.name })));
  const show = useShow(seasonId);
  const client = useQueryClient();
  const [only, setOnly] = useState<Filter>("all");
  const [form, setForm] = useState<Form>("few");
  const list = useRef<HTMLDivElement>(null);
  const kept = useRef<{ el: Element; top: number } | null>(null);
  // While it's being played, a look every few seconds.
  const playing = wall?.state === "playing";
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => void refetch(), 3000);
    return () => clearInterval(id);
  }, [playing, refetch]);
  // The kind you were on stays where it was as every card above it changes height.
  const turn = (to: Form) => {
    const el = [...(list.current?.querySelectorAll("[data-kind]") ?? [])].find((x) => x.getBoundingClientRect().bottom > 160);
    kept.current = el ? { el, top: el.getBoundingClientRect().top } : null;
    setForm(to);
  };
  useLayoutEffect(() => {
    const k = kept.current;
    kept.current = null;
    if (k) window.scrollBy(0, k.el.getBoundingClientRect().top - k.top);
  }, [form]);

  const play = async () => {
    await deskSend("/wall", { season: seasonId });
    // The process writes its first line as it starts; until then what's kept is the last one's.
    for (let i = 0; i < 20; i++) {
      await new Promise((f) => setTimeout(f, 500));
      const now = await deskGet<PlayWall>(at);
      if (now.state === "playing" || now.at !== wall?.at) return void client.setQueryData(["new-design", "desk", at], now);
    }
  };
  if (error && !wall)
    return (
      <Section>
        <p className="text-body text-muted-foreground">This couldn&apos;t be read just now. Try again in a minute.</p>
      </Section>
    );
  if (!wall)
    return (
      <Section>
        <div aria-busy className="h-72 animate-pulse rounded-[4px] bg-card" />
      </Section>
    );
  if (wall.state === "none")
    return (
      <EmptyState
        title="Nothing played yet"
        line={`${wall.of} kinds of game, played on this season as far as you've seen it, with your couch in them. It takes a few minutes, and you can leave while it does.`}
        action={
          <Btn tone="must" wide action={play} data-wall-play>
            Play every kind
          </Btn>
        }
      />
    );

  const done = wall.games.filter((g) => g.ok !== null).length;
  const has = wall.games.filter((g) => g.ok && g.picture), none = wall.games.filter((g) => g.ok && !g.picture), stuck = wall.games.filter((g) => g.ok === false);
  const cards = only === "picture" ? has : only === "none" ? none : only === "stuck" ? [] : wall.games.filter((g) => g.ok);
  const filters: [Filter, string, number][] = [
    ["all", "All", wall.games.length],
    ["picture", "With a picture", has.length],
    ["none", "No picture", none.length],
    ["stuck", "Can't play", stuck.length],
  ];
  const made = wall.at ? madeAt(wall.at) : "";
  return (
    <LookProvider look={look}>
      <div className="mt-3 flex items-center gap-3 px-4" data-wall-state={wall.state}>
        <p className="min-w-0 flex-1 text-detail leading-snug text-muted-foreground" role="status">
          {playing ? (
            <>
              <b className="font-semibold text-foreground">{done} of {wall.of} played.</b> You can leave; it carries on.
            </>
          ) : wall.state === "stopped" ? (
            <>
              <b className="font-semibold text-foreground">It stopped at {done} of {wall.of}.</b> Play them all again to get the rest.
            </>
          ) : wall.behind ? (
            <>
              Played {made}, through Episode {wall.through}. <b className="font-semibold text-foreground">You&apos;ve seen more since.</b>
            </>
          ) : (
            <>
              Played {made}, through Episode {wall.through}.
            </>
          )}
        </p>
        {!playing && (
          <Btn action={play} data-wall-play className="h-11 flex-none px-3.5">
            Play them all again
          </Btn>
        )}
      </div>
      {/* Always in reach: the card's two forms, so one kind can be seen both ways where you are. What can't play has no card. */}
      <div className="sticky top-[calc(56px+env(safe-area-inset-top,0px))] z-10 mt-2 border-b border-border bg-background">
        <div role="group" aria-label="How the cards are drawn" className={`items-center gap-2 px-4 pt-2 ${playing ? "pb-2" : ""} ${only === "stuck" ? "hidden" : "flex"}`}>
          {(
            [
              ["few", "Full cards", "3 games or fewer"],
              ["many", "Short cards", "4 games or more"],
            ] as const
          ).map(([k, label, when]) => (
            <Chip key={k} on={form === k} data-wall-form={k} onClick={() => turn(k)} className="h-12 flex-1 flex-col justify-center px-2 leading-tight">
              {label}
              <span className="text-badge font-medium text-muted-foreground">{when}</span>
            </Chip>
          ))}
        </div>
        <div role="group" aria-label="Which kinds" className={`gap-1 overflow-x-auto px-2.5 [scrollbar-width:none] ${playing ? "hidden" : "flex"}`}>
          {filters.map(([k, label, n]) => (
            <button key={k} type="button" data-wall-filter={k} aria-pressed={only === k} onClick={() => setOnly(k)} className={`nd-press flex h-11 flex-none items-center gap-1.5 px-1.5 text-detail font-semibold ${only === k ? "" : "text-muted-foreground"}`}>
              <span className={only === k ? "underline decoration-2 underline-offset-[5px]" : ""}>{label}</span> <span className="type-num text-num-row">{n}</span>
            </button>
          ))}
        </div>
      </div>
      <div ref={list} data-wall={wall.of} className="mt-5 grid gap-x-7 gap-y-9 px-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,358px),1fr))]">
        {cards.map((g) => (
          <KindCard key={`${g.id}:${wall.at && !playing ? wall.at : ""}`} g={g} at={at} made={playing ? "" : (wall.at ?? "")} show={show} form={form} />
        ))}
      </div>
      {(only === "all" || only === "stuck") && stuck.length > 0 && (
        <Section title="Can't play yet" className={only === "stuck" ? "" : "mt-12"}>
          <ul>
            {stuck.map((g) => (
              <li key={g.id} data-kind={g.id} data-stuck className="border-t border-border py-3 first:border-t-0 first:pt-0">
                <b className="block text-row font-semibold leading-snug">{g.name}</b>
                <Line g={g} />
                <p className="mt-1 text-detail leading-snug text-muted-foreground">{g.why}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </LookProvider>
  );
}

const Line = ({ g }: { g: Kind }) => (
  <p data-line={g.line ? "yes" : "no"} className={`mt-1 text-body-small leading-snug ${g.line ? "" : "text-live"}`}>
    {g.line ?? "No line written yet"}
  </p>
);

/** One kind: its name, its line, and its season playing on the card once you reach it. */
function KindCard({ g, at, made, show, form }: { g: Kind; at: string; made: string; show: ShowData; form: Form }) {
  const ref = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    // Read a screen or so before you get there; played once most of it is in sight.
    const soon = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "1200px 0px" });
    const here = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { threshold: 0.6 });
    soon.observe(ref.current);
    here.observe(ref.current);
    return () => (soon.disconnect(), here.disconnect());
  }, []);
  const { data: run, isError } = useDesk<Run>(near ? `${at}&kind=${g.id}&made=${encodeURIComponent(made)}` : null);
  return (
    <section ref={ref} data-kind={g.id} data-picture-kind={g.picture ?? "none"} className="relative min-w-0 scroll-mt-44">
      <h2 className="type-section pr-12">{g.name}</h2>
      <Line g={g} />
      {run && show.header && show.space ? (
        <Playing run={run} show={show} on={on} form={form} />
      ) : isError ? (
        <p className="mt-2.5 rounded-[4px] bg-card px-3.5 py-5 text-detail text-muted-foreground">This one couldn&apos;t be read. Play them again.</p>
      ) : (
        <div aria-busy className={`mt-2.5 animate-pulse rounded-[4px] bg-card ${form === "few" ? "h-[300px]" : "h-[170px]"}`} />
      )}
      {g.why && <p className="mt-2 text-detail leading-snug text-muted-foreground">{g.why}</p>}
    </section>
  );
}

function Playing({ run, show, on, form }: { run: Run; show: ShowData; on: boolean; form: Form }) {
  // As the tab has it: nothing held over the card (that's Play's).
  const r = useRun(run, on, false);
  const Icon = r.done ? RotateCcw : r.held ? Play : Pause;
  return (
    <>
      <button type="button" data-replay aria-label={r.done ? "Play it again" : r.held ? "Carry on" : "Stop here"} onClick={r.done ? r.again : r.hold} className="nd-press absolute -right-3 -top-3 grid size-11 place-items-center text-muted-foreground">
        <Icon className="size-4" aria-hidden />
      </button>
      <RunCard run={run} show={show} r={r} as={form} className="mt-2.5" />
    </>
  );
}
