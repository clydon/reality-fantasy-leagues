"use client";

// Channels' sheets (docs/design-round/hub-channels.md): everyone on one show, and the shelf of finished seasons.
import { memo, useState, type ReactNode } from "react";
import { ArrowUpRight, BarChart3, ChevronRight, History } from "lucide-react";
import { canAsk, canLeave, eps, factOf, outWords, stepAside, type Hub, type Note, type Person, type Watch } from "@/lib/hub/channels";
import { cap, finishedWords } from "@/lib/hub/words";
import type { Couch, CouchHub } from "../../data";
import { openCouchSheet } from "../../couch/couch-sheets";
import { ordinal } from "../../games";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { useOpenStats } from "../../show/every/pieces";
import { usePushedPage } from "../../ui/page";
import { Sheet } from "../../ui/sheet";
import { Between, type Leaving } from "./notes";
import { Face } from "./parts";
import { Poster } from "./row";
import { AskPill, type Asking } from "./talk";

export const WhoSheet = memo(function WhoSheet({ h, hub, couch, id, onClose, asking, seen, leave, read }: { leave: (x: Leaving) => void; read: (x: Note) => void; h: Hub; hub: CouchHub | undefined; couch: Couch | null; id: string | null; onClose: () => void; asking: Asking; /** I've seen the next one of a show I only watch. */ seen: (w: Watch, n: number) => void }) {
  // The show it was opened on stays in it as it goes.
  const [last, setLast] = useState(id);
  if (id && id !== last) setLast(id);
  const w = h.watches.find((x) => x.id === (id ?? last));
  const n = w?.who.length ?? 0;
  return (
    <Sheet open={!!id} onOpenChange={(o) => !o && onClose()} title={w?.name ?? ""} subtitle={w ? `${n > 1 ? `${n} of you watch` : w.who[0]?.p.you ? "You watch" : "One of you watches"} it · ${outWords(w)}` : ""}>
      {w && <Who h={h} hub={hub} couch={couch} w={w} close={onClose} asking={asking} seen={seen} leave={leave} read={read} />}
    </Sheet>
  );
});

/** Everyone on a show, furthest first; a tap opens them. Whoever's level with me can be asked; whoever's behind, left a note further on. */
function Who({ h, hub, couch, w, close, asking, seen, leave, read }: { leave: (x: Leaving) => void; read: (x: Note) => void; h: Hub; hub: CouchHub | undefined; couch: Couch | null; w: Watch; close: () => void; asking: Asking; seen: (w: Watch, n: number) => void }) {
  const openStats = useOpenStats();
  const story = usePushedPage("previously", ["show"]);
  const games = (hub?.games ?? []).filter((g) => g.seasonId === w.id && !g.archived && (g.fact || g.line)).sort((a, b) => Number(!!a.ended) - Number(!!b.ended) || (parseInt(a.chip ?? "", 10) || 99) - (parseInt(b.chip ?? "", 10) || 99));
  const me = w.mine;
  // My own row steps me on too, where the channel's bar does it on the spot.
  const act = h.row.find((c) => c.id === w.id)?.act;
  const next = act?.kind === "watch" && !act.seen ? act.n : null;
  const mine = (p: Person) => p.you && next != null;
  const rows = [...w.who].sort((a, b) => b.n - a.n || Number(b.p.you) - Number(a.p.you));
  const behind = (p: Person, n: number) => canLeave(h.leaves, w, p, n);
  const said = (p: Person, n: number, away?: boolean) => {
    // Whoever hasn't been on since the last one came out may well have seen it.
    if (away) return `${n ? `${w.word} ${n} when last on` : "Not started when last on"}, before ${w.word} ${w.out} came out`;
    if (n === 0) return "Not started";
    const gap = p.you || me == null ? null : n - me;
    const news = h.news.find((x) => x.p.id === p.id && x.w.id === w.id);
    return [`${w.word} ${n}`, gap == null ? null : gap === 0 ? "with you" : `${Math.abs(gap)} ${gap > 0 ? "ahead" : "behind"}`].filter(Boolean).join(", ") + (news ? `. Watched ${news.ago}` : "");
  };
  return (
    <div>
      <Season w={w} />
      <div className="mt-4">
        {rows.map(({ p, n, away }) => (
          <div key={p.id} data-who-row={p.id} className="flex items-center gap-3 border-t border-border first:border-t-0">
            <button
              type="button"
              // (On no couch there's only me, and nobody to be a sheet for.)
              disabled={!couch}
              onClick={() => {
                close();
                openCouchSheet({ kind: "person", couchId: couch!.id, userId: p.id });
              }}
              className="nd-press flex min-h-[64px] min-w-0 flex-1 items-center gap-3.5 text-left"
            >
              <Face p={p} size={40} ring={p.you ? "you" : "none"} />
              <span className="min-w-0 flex-1">
                <b className="block text-row font-bold">{p.you ? "You" : p.name}</b>
                <span className="block text-detail text-muted-foreground">{said(p, n, away)}</span>
              </span>
              {couch && !canAsk(p, w, n) && !mine(p) && !behind(p, n) && <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />}
            </button>
            {mine(p) && (
              <button type="button" data-who-seen={next} onClick={() => seen(w, next!)} className={PILL}>
                I&rsquo;ve seen {w.ep} {next}
              </button>
            )}
            {behind(p, n) ? (
              <button type="button" data-leave={p.id} aria-label={`Leave ${p.name} a note`} onClick={() => (close(), leave({ p, w, n }))} className={PILL}>
                Leave a note
              </button>
            ) : canAsk(p, w, n) && <AskPill short a={{ p, w, n }} asking={{ ...asking, ask: (a) => (close(), asking.ask(a)) }} className={PILL} />}
          </div>
        ))}
      </div>
      <Between h={h} w={w} couchId={couch?.id ?? null} read={(x) => (close(), read(x))} />
      {/* For whoever wants more than where we are: my place in the game on it, and the season's own numbers, up to my episode. */}
      {games.slice(0, 3).map((game) => (
        <NavLink key={game.leagueId} href={paths.gamePage(game.seasonId, game.leagueId)} data-who-game className="nd-press mt-2 flex min-h-[60px] items-center gap-3.5 border-t border-border">
          <More icon={<span className="type-num text-num">{game.rank ? ordinal(Number(game.rank.replace(/^T/, ""))) : ""}</span>} title={game.name} line={factOf(game)} />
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
          <More icon={<BarChart3 className="size-5" aria-hidden />} title="The season in numbers" line={`Everyone on it, up to ${w.word} ${me}`} />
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
          <More icon={<History className="size-5" aria-hidden />} title="The story so far" line={`What happened, up to ${w.word} ${me}`} />
        </button>
      )}
      {me != null && w.left > 0 && (
        <NavLink href={paths.watch(w.id, me + 1)} className="nd-press mt-4 flex h-[52px] items-center justify-center rounded-[3px] bg-foreground text-row font-bold text-background">
          Watch {w.word} {me + 1}
        </NavLink>
      )}
    </div>
  );
}

const PILL = "nd-press flex h-11 flex-none items-center rounded-full bg-foreground/10 px-3.5 text-body-small font-bold";

const More = ({ icon, title, line }: { icon: ReactNode; title: string; line: string }) => (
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
        <span className="mt-0.5 block text-detail text-muted-foreground">{w.finishedAt ? cap(finishedWords(w.finishedAt, now)) : `All ${eps(w, w.total)}`}</span>
      </NavLink>
    ))}
  </div>
);

/** The season as one line, everyone's face at the last one they've seen, by share of its width (any phone's). */
export function Season({ w, size = 30 }: { w: Watch; size?: number }) {
  const groups = new Map<number, Watch["who"]>();
  for (const x of w.who) groups.set(x.n, [...(groups.get(x.n) ?? []), x]);
  const total = Math.max(1, w.total);
  const pct = (n: number) => (Math.min(n, total) / total) * 100;
  // A crowd: one face a stop, its count on it, so two episodes side by side are two faces.
  const crowd = w.who.length > 5;
  const stops = [...groups.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([n, xs]) => {
      const few = crowd ? [xs.find((x) => x.p.you) ?? xs[0]] : xs.length > 3 ? [...xs].sort((a, b) => Number(b.p.you) - Number(a.p.you)).slice(0, 2) : xs;
      return { n, xs, few, wide: size + (few.length - 1) * (size * 0.6) + (xs.length > few.length && !crowd ? 22 : 0) };
    });
  const aside = stepAside(stops.map((s) => pct(s.n) / 100), stops.map((s) => s.wide), size < 30 ? 270 : 300);
  return (
    <span className="relative block h-[52px]" role="img" aria-label={w.who.map((x) => `${x.p.you ? "You" : x.p.name} on ${w.word} ${x.n}`).join("; ")}>
      <span className="absolute inset-x-0 bottom-[18px] h-[2px] rounded-full bg-foreground/20" />
      <span className="absolute bottom-[18px] left-0 h-[2px] rounded-full bg-foreground/80" style={{ width: `${pct(w.out)}%` }} />
      {pct(Math.max(...groups.keys())) < 90 && <span className="type-num absolute bottom-0 right-0 text-num-row leading-none text-muted-foreground">{w.total}</span>}
      {stops.map(({ n, xs, few, wide }, k) => {
        return (
          // Its middle on the episode, held inside the line at either end, and clear of the next one's.
          <span key={n} className="absolute bottom-0 flex flex-col items-center" style={{ left: `calc(clamp(0px, calc(${pct(n)}% - ${wide / 2}px), calc(100% - ${wide}px)) + ${aside[k]}px)`, width: wide, zIndex: xs.some((x) => x.p.you) ? 2 : 1 }}>
            <span className="flex items-center">
              {few.map((x, j) => (
                <Face key={x.p.id} p={x.p} size={size} className={`${j ? "-ml-3" : ""} ${x.p.you ? "z-[1]" : ""}`} />
              ))}
              {xs.length > few.length && (crowd ? <span className="type-num absolute -right-1.5 -top-1 z-[2] grid h-[17px] min-w-[17px] place-items-center rounded-full bg-foreground px-1 text-badge text-background">{xs.length}</span> : <span className="type-num ml-1 text-detail">+{xs.length - few.length}</span>)}
            </span>
            <span className="type-num mt-[5px] text-num-row leading-none">{n}</span>
          </span>
        );
      })}
    </span>
  );
}
