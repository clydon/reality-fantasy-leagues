"use client";

// Channels' sheets (docs/design-round/hub-channels.md): everyone on one show, and the shelf of finished seasons.
import { memo, useMemo, useState, type ReactNode } from "react";
import { ArrowUpRight, BarChart3, History } from "lucide-react";
import { canAsk, canLeave, epIn, eps, factOf, nowOf, awardNight, type Hub, type Note, type Watch } from "@/lib/hub/channels";
import { cap, finishedWords } from "@/lib/hub/words";
import { useSeasonEpisodes, type Couch, type CouchHub } from "../../data";
import { openCouchSheet } from "../../couch/couch-sheets";
import { ordinal } from "../../games";
import { NavLink, useNav } from "../../nav";
import { paths } from "../../routes";
import { useOpenStats } from "../../show/every/pieces";
import { useGoing } from "../../show/watch-return";
import { usePushedPage } from "../../ui/page";
import { Btn } from "../../ui/parts";
import { Sheet } from "../../ui/sheet";
import type { WhereTarget } from "../../watching/sheets";
import { resultsOf, type At } from "../../watching/where";
import { WhereEveryone } from "../../watching/where-you-are";
import { Between, type Leaving } from "./notes";
import { Poster } from "./row";
import { AskPill, type Asking } from "./talk";

/** Where everyone is on a show (watching/where-you-are.tsx), from Home: whoever's level with me can be asked, whoever's further back left a note, and what else
 *  Home has of it is under them. */
export const WhoSheet = memo(function WhoSheet({ h, hub, couch, id, onClose, asking, leave, read }: { leave: (x: Leaving) => void; read: (x: Note) => void; h: Hub; hub: CouchHub | undefined; couch: Couch | null; id: string | null; onClose: () => void; asking: Asking }) {
  // The show it was opened on stays in it as it goes.
  const [last, setLast] = useState(id);
  if (id && id !== last) setLast(id);
  const w = h.watches.find((x) => x.id === (id ?? last));
  const nav = useNav();
  const toWatch = w && w.left > 0 ? nowOf(w) : null;
  const going = useGoing(w?.id ?? "", toWatch);
  // (Whose results are in, and who left in each I've seen: asked for as it's opened.)
  const plays = !!w?.games.length;
  const episodes = useSeasonEpisodes(w?.id ?? "", couch?.id ?? null, !!id && !!w).data;
  const t = useMemo<WhereTarget | null>(() => {
    if (!w) return null;
    const people = w.who.filter((x) => !x.p.you).map(({ p, n, away }): At => {
      const news = h.news.find((x) => x.p.id === p.id && x.w.id === w.id);
      const done = () => onClose();
      const aside = canLeave(h.leaves, w, p, n) ? (
        <button type="button" data-leave={p.id} aria-label={`Leave ${p.name} a note`} onClick={() => (done(), leave({ p, w, n }))} className={PILL}>
          Leave a note
        </button>
      ) : canAsk(p, w, n) ? (
        <AskPill short a={{ p, w, n }} asking={{ ...asking, ask: (a) => (done(), asking.ask(a)) }} className={PILL} />
      ) : undefined;
      return { userId: p.id, name: p.name, seen: n, away, news: news && !away ? `Watched ${news.ago}` : undefined, aside };
    });
    return {
      seasonId: w.id,
      label: w.full,
      show: w.name,
      artUrl: w.poster,
      artPosition: "center",
      wideUrl: w.home?.show.backdropUrl ?? w.art?.src ?? null,
      aired: w.out,
      total: w.total || null,
      status: w.over ? "completed" : "airing",
      premiere: null,
      seen: w.mine ?? 0,
      following: w.yours,
      plays,
      episodeWord: w.word,
      epWord: w.ep,
      names: w.home?.gameNames ?? null,
      couchId: couch?.id ?? null,
      people,
      ...resultsOf(episodes, plays),
    };
  }, [w, h, plays, episodes, couch, asking, leave, onClose]);
  return (
    <WhereEveryone
      t={id ? t : null}
      onOpenChange={(o) => !o && onClose()}
      onPerson={couch ? (userId) => (onClose(), openCouchSheet({ kind: "person", couchId: couch.id, userId })) : undefined}
      idle={
        w &&
        toWatch != null && (
          <Btn tone="must" wide data-who-watch data-watch-rejoin={going ? toWatch : undefined} className="w-full" onClick={() => (going ? going.rejoin() : nav.push(paths.watch(w.id, toWatch)))}>
            {going ? "Rejoin" : "Watch"} {epIn(w, toWatch)}
            {going && <small className="text-detail font-semibold tabular-nums">{going.word}</small>}
          </Btn>
        )
      }
      under={w && <More h={h} hub={hub} couch={couch} w={w} close={onClose} read={read} />}
    />
  );
});

/** What else Home has of a show, under everybody on it. */
function More({ h, hub, couch, w, close, read }: { read: (x: Note) => void; h: Hub; hub: CouchHub | undefined; couch: Couch | null; w: Watch; close: () => void }) {
  const openStats = useOpenStats();
  const story = usePushedPage("previously", ["show"]);
  const games = (hub?.games ?? []).filter((g) => g.seasonId === w.id && !g.archived && (g.fact || g.line)).sort((a, b) => Number(!!a.ended) - Number(!!b.ended) || (parseInt(a.chip ?? "", 10) || 99) - (parseInt(b.chip ?? "", 10) || 99));
  const me = w.mine;
  return (
    <div className="border-t border-border">
      <Between h={h} w={w} couchId={couch?.id ?? null} read={(x) => (close(), read(x))} />
      {/* For whoever wants more than where we are: my place in the game on it, and the season's own numbers, up to my episode. */}
      {games.slice(0, 3).map((game) => (
        <NavLink key={game.leagueId} href={paths.gamePage(game.seasonId, game.leagueId)} data-who-game className="nd-press mt-2 flex min-h-[60px] items-center gap-3.5 border-t border-border">
          <Line icon={<span className="type-num text-num">{game.rank ? ordinal(Number(game.rank.replace(/^T/, ""))) : ""}</span>} title={game.name} line={factOf(game)} />
        </NavLink>
      ))}
      {(me ?? 0) > 0 && (
        <button
          type="button"
          onClick={() => {
            close();
            openStats(w.id);
          }}
          className="nd-press flex min-h-[60px] w-full items-center gap-3.5 border-t border-border text-left"
        >
          <Line icon={<BarChart3 className="size-5" aria-hidden />} title={awardNight(w) ? "The show in numbers" : "The season in numbers"} line={`Everyone on it, up to ${epIn(w, me ?? 0)}`} />
        </button>
      )}
      {/* Back to it after a while: what happened up to where I stopped. */}
      {(me ?? 0) > 0 && (
        <button
          type="button"
          data-who-story
          onClick={() => {
            close();
            story.showWith({ show: w.id });
          }}
          className="nd-press flex min-h-[60px] w-full items-center gap-3.5 border-t border-border text-left"
        >
          <Line icon={<History className="size-5" aria-hidden />} title="The story so far" line={`What happened, up to ${epIn(w, me ?? 0)}`} />
        </button>
      )}
    </div>
  );
}

const PILL = "nd-press flex h-11 flex-none items-center rounded-full bg-foreground/10 px-3.5 text-body-small font-bold";

const Line = ({ icon, title, line }: { icon: ReactNode; title: string; line: string }) => (
  <>
    <span className="grid w-10 flex-none place-items-center">{icon}</span>
    <span className="min-w-0 flex-1">
      <b className="block text-row font-bold">{title}</b>
      <span className="block text-detail text-muted-foreground">{line}</span>
    </span>
    <ArrowUpRight className="size-[18px] flex-none text-muted-foreground" aria-hidden />
  </>
);

export function ShelfSheet({ watches, now, open, onOpenChange }: { watches: Watch[]; now: number; open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Finished" subtitle="One comes back to your row when somebody starts it">
      <Shelf watches={watches} now={now} />
    </Sheet>
  );
}
/** Finished seasons, three across: each its poster, its name, and when. */
export const Shelf = ({ watches, now }: { watches: Watch[]; now: number }) => (
  <div className="grid grid-cols-3 gap-x-3 gap-y-5">
    {watches.map((w) => (
      <NavLink key={w.id} href={paths.show(w.id)} data-shelf={w.id} className="nd-press block">
        <span className="relative block aspect-[2/3] overflow-hidden rounded-[4px] bg-card">
          <Poster w={w} />
        </span>
        <span className="mt-2 block text-row font-semibold leading-tight">{w.full}</span>
        <span className="mt-0.5 block text-detail text-muted-foreground">{w.finishedAt ? cap(finishedWords(w.finishedAt, now)) : awardNight(w) ? "All of it" : `All ${eps(w, w.total)}`}</span>
      </NavLink>
    ))}
  </div>
);
