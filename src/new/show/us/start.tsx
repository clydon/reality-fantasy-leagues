"use client";

// A show's Start a game (docs/design-round/show-games-tab-spec.md, 8), out of the parts any Games tab has (couch/us/start-by-length.tsx): how long first, one
// episode, a few or to the finale; then what, a line each; then the app's own Start a game on it, already made. Only what this show can play for that long,
// by the catalog's own check, and every other kind is a tap on. It asks the server for nothing till it's open, and for what the card asks for next anyway.

import { useMemo, useState } from "react";
import { ChevronRight, Plus, RotateCcw, type LucideIcon } from "lucide-react";
import * as Gallery from "@/lib/game/start-gallery/index.js";
import { wayName } from "@/lib/game/start-gallery/menu.js";
import { epName } from "@/lib/game/show-words";
import { byEpisode } from "../../couch/ready/ready";
import { howLongOf, inputOf, type HowLong, type Input } from "../../couch/gallery-bold/model";
import { openStartGame } from "../../couch/start-game";
import { StartByLength, type StartLength } from "../../couch/us/start-by-length";
import { useHome, useStartOptions, useWizardOptions, type WizardOptions } from "../../data";
import { ownName } from "../../games";
import { Sheet } from "../../ui/sheet";
import { seasonOver, type ShowData } from "../use-show";
import { useOpenWatch } from "../watch-open";

/** What's offered first for each length: the catalog's own kinds, each with what you do in it. */
const KINDS: Record<HowLong["id"], { id: string; line: string }[]> = {
  next: [
    { id: "onemoment", line: "Pick three. Only one thing scores, like crying" },
    { id: "draft", line: "Three people each. What they do scores" },
    { id: "bingo", line: "Tick things off as they happen" },
    { id: "sheet", line: "A few guesses before it starts" },
    { id: "bank", line: "Everybody gets 500 points to bet" },
  ],
  few: [
    { id: "picks", line: "Pick one person a week. Their points are yours" },
    { id: "race", line: "First to 50 points wins" },
    { id: "bounty", line: "Pick three. Vote a friend’s out, steal points" },
  ],
  rest: [
    { id: "fantasy", line: "Set a lineup each week" },
    { id: "pool", line: "Pick one who stays" },
    { id: "outlast", line: "Pick a team. See who lasts" },
    { id: "draft", line: "Three people each. What they do scores" },
    { id: "h2h", line: "Face a friend each week" },
    { id: "seasonpred", line: "Guess who wins it all" },
    { id: "coop", line: "All of you against the show" },
  ],
};
const SAID: Record<HowLong["id"], string> = { next: "One episode", few: "A few", rest: "All season" };
type Page = Parameters<typeof Gallery.galleryFor>[0];

/** What can be started here for each length, by the show's own page of the wizard's read: a length nothing plays for isn't offered. */
export function startLengths(o: WizardOptions, input: Input, words: { episode: string; episodes: string }): { key: HowLong["id"]; label: string; covers: string; kinds: { id: string; name: string; line: string }[] }[] {
  const pg = Gallery.pageFacts(o.wizard!.page as never, { show: o.label } as never) as unknown as Page & { bots?: number };
  const verdicts = new Map(Gallery.galleryFor(pg, { from: input.from, to: null }).map((v) => [v.id, v]));
  return howLongOf(input).options.flatMap((run) => {
    const kinds = KINDS[run.id].flatMap((k) => {
      const [b, v] = [Gallery.BASES.find((x) => x.id === k.id), verdicts.get(k.id)];
      // (One this couch is too small for plays with bots making up the count, as the card itself opens it.)
      const bots = v?.state === "small" ? ((v as { bots?: number }).bots ?? 0) : 0;
      if (!b || !v || !(v.state === "plays" || bots)) return [];
      const spec = Gallery.baseSpec(b, run.span as never, pg);
      if (!spec || !Gallery.check(spec, { ...pg, bots } as never).ok) return [];
      return [{ id: k.id, name: wayName(k.id) ?? b.name, line: input.ownPace ? byEpisode(k.line, words.episode.toLowerCase()) : k.line }];
    });
    if (!kinds.length) return [];
    const finale = run.id === "next" && input.total === run.span.from;
    return [{ key: run.id, label: finale ? "The finale" : SAID[run.id], covers: run.id === "few" ? `${words.episodes} ${run.span.from} to ${run.span.to}` : run.line.replace(/^Just (.)/, (_, c: string) => c.toUpperCase()).split(" · ")[0], kinds }];
  });
}

/** Something else to start here: a game on an episode that's out, the same again on the next season. */
function Also({ icon: Icon = Plus, data, title, sub, onClick }: { icon?: LucideIcon; data: string; title: string; sub: string; onClick: () => void }) {
  return (
    <button type="button" data-start-row={data} onClick={onClick} className="nd-press mb-3 flex min-h-[60px] w-full items-center gap-3 rounded-[4px] bg-secondary px-3 py-1.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
      <span className="grid size-10 flex-none place-items-center rounded-[3px] bg-foreground/[0.08]">
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <b className="type-row block">{title}</b>
        <span className="mt-0.5 block text-pretty text-detail text-muted-foreground">{sub}</span>
      </span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

export function StartShow({ show, open, onOpenChange }: { show: ShowData; open: boolean; onOpenChange: (o: boolean) => void }) {
  const h = show.header;
  const seasonId = h?.seasonId ?? null;
  const couchId = show.couch?.id ?? null;
  const home = useHome().data;
  const openWatch = useOpenWatch();
  const [at, setAt] = useState<string>("next");
  const wiz = useWizardOptions(seasonId, couchId, open, false, "here");
  const input = useMemo(() => (wiz.data ? inputOf(wiz.data, home, couchId, Gallery as never) : null), [wiz.data, home, couchId]);
  const over = !!h && (h.status === "completed" || (seasonOver(show) && !show.upNext));
  const next = useStartOptions(seasonId, couchId, null, open && over).data?.nextSeason ?? null;
  const finished = (show.play ?? []).find((g) => !g.solo);
  // The episode on now, or the first one out you haven't seen: a game on it, from your point.
  const live = show.upNext?.live ? show.upNext.number : null;
  const mine = (show.seenThrough ?? show.latestAired) + 1;
  const out = live ?? (!over && mine <= show.latestAired ? mine : null);
  const leave = (then: () => void) => (onOpenChange(false), then());
  const start = (o: { ready?: string; length?: "next" | "few" | null }) => leave(() => openStartGame({ seasonId, couchId, ...o, back: () => onOpenChange(true) }));

  const lengths = useMemo<StartLength[]>(
    () => (!input || !wiz.data?.wizard ? [] : startLengths(wiz.data, input, show.words).map((l) => ({ ...l, kinds: l.kinds.map((k) => ({ ...k, icon: k.id, onPick: () => start({ ready: k.id, length: l.key === "rest" ? null : l.key }) })) }))),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `start` is made anew each time, and always does the same
    [input, wiz.data, show.words]
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Start a game">
      <div data-start-show>
        {out !== null && (
          <Also
            data="make"
            title={`Make a game on ${epName(show.words, out, "short")}`}
            sub={`${live ? "On now" : "Out now"}. From your point on, and anyone on the couch can join`}
            onClick={() => leave(() => openWatch(out, { make: true }))}
          />
        )}
        {next && <Also icon={RotateCcw} data="again" title={`Play it again on ${next.label}`} sub={`${finished ? ownName(finished) : "The same game"}, from its first episode. The couch hears about it`} onClick={() => leave(() => openStartGame({ seasonId: next.seasonId, couchId, again: finished?.leagueId ?? null }))} />}
        {lengths.length ? (
          <StartByLength lengths={lengths} at={lengths.some((l) => l.key === at) ? at : lengths[0].key} onAt={setAt} every={{ label: "Every kind of game", onOpen: () => start({}) }} />
        ) : wiz.data || wiz.isError ? (
          // Nothing it can offer by itself: the app's own Start a game says why, or has what there is.
          <button type="button" data-start-every onClick={() => start({})} className="nd-press mb-3 flex min-h-12 w-full items-center justify-between gap-2 rounded-[4px] bg-secondary px-3 text-left text-row font-semibold">
            Every kind of game
            <ChevronRight className="size-4 flex-none" aria-hidden />
          </button>
        ) : (
          <div aria-busy className="flex animate-pulse flex-col gap-3 pb-3 motion-reduce:animate-none">
            <div className="h-[50px] rounded-[3px] bg-secondary" />
            <div className="h-[256px] rounded-[4px] bg-secondary" />
          </div>
        )}
      </div>
    </Sheet>
  );
}
