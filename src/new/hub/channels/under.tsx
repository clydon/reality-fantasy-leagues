"use client";

// The page under Channels' first view (docs/design-round/hub-channels.md): the sports as today's Home has them (until slice 4 gives a team
// its channel), where everyone is on everything, the couch's talk (today's feed, until slice 2), a new couch's first steps, and the hub's
// other pages, each with what's in it now. All at once when its reads are in (ui/loaded.tsx): it starts under the fold.
import { memo, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import type { Hub } from "@/lib/hub/channels";
import { dayOf } from "../../clock";
import type { Couch, CouchHub, Home } from "../../data";
import { openCouchSheet } from "../../couch/couch-sheets";
import { openStartGame } from "../../couch/start-game";
import { Loaded } from "../../ui/loaded";
import { usePushedPage } from "../../ui/page";
import { openWatching } from "../../watching/sheets";
import { LeagueCard, useLeagueCards } from "../league-cards";
import { ScoresStrip } from "../scores-strip";
import { Feed } from "../sections";
import { SoloWays } from "../solo-hub";
import { YourSportGames } from "../your-sport-games";
import { sized } from "./parts";
import { Season } from "./sheets";

export const Under = memo(function Under({ home, couch, hub, h, onWho }: { home: Home; couch: Couch | null; hub: CouchHub | undefined; h: Hub; onWho: (id: string) => void }) {
  return (
    <Loaded fallback={<UnderLoading />}>
      {/* The first thing under the row shows its head at the screen's foot: there's more below. */}
      <div className="[&>:first-child]:!mt-0 [&>:first-child]:!pt-2">
      {home.sports !== false && (
        <>
          <ScoresStrip home={home} couch={couch} />
          <YourSportGames home={home} />
        </>
      )}
      <Everyone h={h} onWho={onWho} />
      {couch && <Feed hub={hub} sports={home.shows.some((s) => s.show.kind === "sport")} />}
      <StartHere h={h} couch={couch} />
      {!couch && <SoloWays home={home} />}
      {home.sports !== false && <Leagues home={home} couch={couch} hub={hub} />}
      <More home={home} hub={hub} h={h} />
      </div>
    </Loaded>
  );
});

const UnderLoading = () => (
  <div aria-hidden className="animate-pulse px-4 pt-2 motion-reduce:animate-none">
    <div className="h-8 w-52 rounded-[3px] bg-foreground/10" />
    {[0, 1, 2].map((k) => (
      <div key={k} className="mt-5 flex gap-4">
        <div className="h-[63px] w-[42px] rounded-[3px] bg-foreground/10" />
        <div className="mt-3 h-6 flex-1 rounded-[3px] bg-foreground/10" />
      </div>
    ))}
  </div>
);

/** Every show with somebody on it, its season as a line and us along it. Not for one show, nor for someone on their own: it's said above. */
function Everyone({ h, onWho }: { h: Hub; onWho: (id: string) => void }) {
  const rows = h.row.map((c) => c.w).filter((w) => w.out > 0 && w.who.length > 0);
  if (!h.friends.length || rows.length < 2) return null;
  return (
    <section data-everyone className="px-4 pt-12">
      <h2 className="type-section ch-head">Where everyone is</h2>
      <div className="mt-2">
        {rows.map((w) => (
          <button key={w.id} type="button" data-show-row={w.id} onClick={() => onWho(w.id)} className="nd-press flex min-h-[84px] w-full items-center gap-4 text-left">
            <span className={`h-[63px] w-[42px] flex-none overflow-hidden rounded-[3px] bg-card ${w.yours ? "" : "opacity-60"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- the season's own poster */}
              {w.poster && <img src={sized(w.poster, 154)} alt="" loading="lazy" draggable={false} className="size-full object-cover" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-detail font-semibold text-foreground/80">{w.name}</span>
              <Season w={w} size={26} />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** Your leagues' cards, as today's Your shows ends with them (docs/PLAN-sports-couch.md A2), until a league has its line (slice 4). */
function Leagues({ home, couch, hub }: { home: Home; couch: Couch | null; hub: CouchHub | undefined }) {
  const cards = useLeagueCards(home, couch, hub);
  if (!cards?.length) return null;
  return (
    <section data-leagues className="px-4 pt-12">
      <h2 className="type-section ch-head">Your leagues</h2>
      <div className="mt-4 flex flex-col gap-2.5">
        {[...cards]
          .sort((a, b) => a.name.localeCompare(b.name) || a.league.localeCompare(b.league))
          .map((c) => (
            <LeagueCard key={c.league} card={c} />
          ))}
      </div>
    </section>
  );
}

/** A new couch's first steps: what makes the page fill up. Gone once there's a second show, or a game. */
function StartHere({ h, couch }: { h: Hub; couch: Couch | null }) {
  const mine = h.row.filter((c) => !c.theirs);
  if (!couch || couch.games.length || mine.length + h.finished.length > 1) return null;
  const steps = [
    { k: "add", title: "Add what you watch", line: "A show or a team", go: () => openWatching({ kind: "add" }) },
    { k: "invite", title: "Invite someone", line: "They see where you are, you see them", go: () => openCouchSheet({ kind: "invite", couchId: couch.id }) },
    { k: "game", title: "Make it a game", line: `Something to play on ${mine[0]?.w.name ?? "a show"}`, go: () => openStartGame({ couchId: couch.id, seasonId: mine[0]?.id ?? null }) },
  ];
  return (
    <section data-get-going className="px-4 pt-12">
      <h2 className="type-section ch-head">Start here</h2>
      <div className="mt-2">
        {steps.map((s) => (
          <button key={s.k} type="button" data-go-step={s.k} onClick={s.go} className="nd-press flex min-h-[68px] w-full items-center gap-4 border-t border-border text-left first:border-t-0">
            <span className="min-w-0 flex-1">
              <b className="block text-body font-bold">{s.title}</b>
              <span className="block text-body-small text-muted-foreground">{s.line}</span>
            </span>
            <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
          </button>
        ))}
      </div>
    </section>
  );
}

// ---------- the rest of the hub ----------

function Way({ k, title, line, onClick, guide }: { k: string; title: string; line: ReactNode; onClick: () => void; guide?: boolean }) {
  return (
    <button type="button" data-way={k} data-guide={guide || undefined} onClick={onClick} className="nd-press flex min-h-[60px] w-full items-center gap-4 border-t border-border text-left first:border-t-0">
      <b className="type-caption ch-more flex-none">{title}</b>
      <span className="min-w-0 flex-1 text-right text-body-small leading-snug text-muted-foreground">{line}</span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}
function PageWay({ k, title, line }: { k: string; title: string; line: string }) {
  const page = usePushedPage(k);
  return <Way k={k} title={title} line={line} guide={k === "guide"} onClick={() => page.show()} />;
}

/** Each of the hub's own pages with what's in it now, once it has something. Games has its place at the top of the page. */
function More({ home, hub, h }: { home: Home; hub: CouchHub | undefined; h: Hub }) {
  const r = hub?.rankings;
  const top = r ? (r.year ?? r.all)[0] : null;
  const t = hub?.trophies;
  const week = h.watches.filter((w) => w.next?.at != null && w.next.at > h.now && w.next.at < h.now + 7 * 86_400_000).sort((a, b) => a.next!.at! - b.next!.at!).slice(0, 2);
  const started = home.shows.filter((s) => s.following && s.seenThrough !== 0).length;
  return (
    <section data-more-couch className="px-4 pt-12">
      <h2 className="type-section ch-head">More</h2>
      <div className="mt-2">
        <PageWay k="guide" title="TV guide" line={week.length ? week.map((w) => `${w.name} ${dayOf(w.next!.at!)}`).join(", ") : "The week, on every channel"} />
        <Way k="add" title="Add a show" line="Or a team" onClick={() => openWatching({ kind: "add" })} />
        {r && <PageWay k="rankings" title="Couch points" line={top?.total ? `${top.userId === h.you.id ? "You lead" : `${top.name} leads`} with ${top.total}` : "Who joins in most"} />}
        {started > 0 && <PageWay k="previously" title="Previously on" line="The story, up to where you are" />}
        <PageWay k="numbers" title="By the numbers" line="Who leads every stat" />
        {t && <PageWay k="trophies" title="Trophies" line={`${t.titles} ${t.titles === 1 ? "title" : "titles"}`} />}
      </div>
    </section>
  );
}
