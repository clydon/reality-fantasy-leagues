"use client";

// Head to head's card in an episode's reveal (docs/design-round/h2h-spec.md, "The other sizes"): how it went, the two of you, where it was won or lost, the rest
// of the league, and where it leaves you. The page's own parts off the reveal's own read (episode-view.ts `duel`), so it's the same game on both.
import { useMemo } from "react";
import { ordinal } from "@/lib/game/modules";
import { dress, levelSaid, rowsOf, said, type DuelNight, type People } from "@/lib/game/h2h/match";
import { Alone, waits } from "./page";
import { Group, MatchHead, MatchRow, Record, Scaled, Sides, Title } from "./parts";

/** Whoever it's about, off the read itself: a reveal can be open before the game's own page is. */
function peopleOf(d: DuelNight): People {
  const seats = new Map(d.seats.map((s) => [s.id, s]));
  const cast = new Map(d.cast.map((c) => [c.id, c]));
  return {
    me: d.me,
    seat: (id) => { const s = seats.get(id); return { name: s?.name ?? "Somebody", face: s?.face ?? id, bot: !!s?.bot }; },
    cast: (id) => { const c = cast.get(id); return { name: c?.name ?? "Somebody", photo: c?.photo ?? null, nights: [] }; },
  };
}

/** How it went, in a line: its row's in the list of your games. */
export const duelSaid = (d: DuelNight): string => said(dress(d.match, peopleOf(d)));

/** `news`: what the playoffs did to you tonight, in the night's own words (episode-view.ts nightOf: you're out of them, or missed them). */
export function DuelCard({ d, news = null }: { d: DuelNight; news?: string | null }) {
  const people = useMemo(() => peopleOf(d), [d]);
  const m = useMemo(() => dress(d.match, people), [d, people]);
  const rest = useMemo(() => rowsOf({ rows: d.rows }, d.week, people).filter((x) => x.a.id !== m.a.id && x.b?.id !== m.a.id), [d, people, m]);
  const mine = d.rows.find((r) => r.id === d.me);
  const { was, is, of } = d.place;
  const how = levelSaid(m.by);
  // ("You’re out in the semifinal" has said which one it was.)
  const told = [m.round && !news?.toLowerCase().includes(m.round.toLowerCase()) ? m.round : null, news?.replace(/'/g, "’")].filter(Boolean).join(" · ");
  return (
    <Scaled page={[m, ...rest]} whole={[m]}>
      <div data-reveal-duel={m.b?.id ?? "nobody"} className="pb-6">
        <p data-h2h-said className="type-caption text-balance text-headline italic leading-[0.95]">{said(m)}</p>
        {m.soFar ? <p className="type-sub mt-1.5 text-muted-foreground">{waits(m)}</p> : m.level && m.by ? <p className="type-sub mt-1.5 text-muted-foreground">{how.charAt(0).toUpperCase() + how.slice(1)}</p> : null}
        {told && <p data-h2h-news className="type-body mt-1.5 font-semibold">{told}</p>}
        <div className="-mx-4 mt-4"><MatchHead m={m} /></div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 pt-4">
          {m.b ? <Sides m={m} bench={false} /> : <Alone m={m} />}
          {rest.length > 0 && <section><Title>The rest of the league</Title><Group>{rest.map((x) => <MatchRow key={x.a.id} m={x} still className="border-t border-border px-3 py-2.5 first:border-t-0" />)}</Group></section>}
          {/* (Two of you: who's first is the two records, and they're on the head.) */}
          {of > 2 && is !== null && mine && !m.soFar && !m.round && (
            <p className="type-body flex flex-wrap items-center justify-between gap-x-3">
              <span>{was === null ? `${ordinal(is)} of ${of}` : was === is ? `Still ${ordinal(is)} of ${of}` : `${is < was ? "Up" : "Down"} to ${ordinal(is)} of ${of}`}</span>
              <Record rec={mine.rec} className="text-muted-foreground" />
            </p>
          )}
        </div>
      </div>
    </Scaled>
  );
}
