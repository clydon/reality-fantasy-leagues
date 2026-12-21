"use client";

// The Tonight round's mock (docs/design-round/tonight-r2-*.md): the parts its four directions share, on the real reads (useShow, the
// season's episodes, the couch's marks, your games). Dev only: src/app/(new)/(in)/show/[seasonId]/tonight-round/ is its one door,
// and no production screen links to it. Nothing here writes.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, MessageCircle, Tv } from "lucide-react";
import { airTime, calm, dayDiff } from "../../clock";
import { useCouchOthers, type GameView } from "../../data";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { useShow } from "../../screens/show-space";
import { useMe } from "../../session";
import { Avatar, useNow } from "../../ui/bars";
import { Face } from "../../show/parts";
import { ordinal } from "../../games";
import type { CastFace } from "@/lib/game/game-view";
import type { EpisodeRow } from "@/lib/server/season-episodes";

export type Stage = "pre" | "mid" | "end";

/** Everything a direction reads, from the app's own reads. */
export function useNight(seasonId: string) {
  const show = useShow(seasonId);
  const me = useMe();
  const now = useNow(false);
  const couchId = show.couch?.id ?? null;
  const others = useCouchOthers(seasonId, couchId);
  const seen = show.seenThrough ?? 0;
  const total = show.header?.episodeCount ?? null;
  const rows = show.episodes?.episodes ?? [];
  // Every episode you've watched, newest first: the recap pager's cards (the server sends no write-up past your mark).
  const watched = rows.filter((e) => e.status === "seen" && e.number <= seen).sort((a, b) => b.number - a.number);
  const last = watched[0] ?? null;
  const play = show.play ?? [];
  const theirs = others.data?.games ?? [];
  const cast: CastFace[] = play.find((g) => g.cast?.length)?.cast ?? theirs.find((g) => g.cast?.length)?.cast ?? [];
  const stage: Stage = show.latestAired === 0 || seen === 0 ? "pre" : total && seen >= total ? "end" : "mid";
  const next = show.upNext && !show.upNext.live ? { n: show.upNext.number, at: show.upNext.airAt ? Date.parse(show.upNext.airAt) : null } : null;
  // The couch who watch it (a member who doesn't follow the show isn't on its night), you always.
  const people = (show.people ?? []).filter((p) => p.watching || p.userId === me.id).map((p) => ({ ...p, mark: p.userId === me.id ? seen : (p.seen ?? null), you: p.userId === me.id }));
  // A show nobody leaves (Below Deck): no leavers in anything you've watched and no cast leaving.
  const story = watched.length > 0 && watched.every((e) => !(e.out ?? []).length) && !cast.some((c) => c.left);
  const due = show.movesDue > 0 || !!show.episodes?.reveal;
  const airOf = (n: number) => {
    // The schedule read lists every episode with its airing (its type names only the next): else the episodes read's own.
    const listed = (show.space?.schedule as { episodes?: { number: number; airAt: string | null }[] } | undefined)?.episodes;
    const at = listed?.find((e) => e.number === n)?.airAt ?? rows.find((e) => e.number === n)?.airAt;
    return at ? Date.parse(at) : null;
  };
  return { show, me, now, seen, total, watched, last, play, theirs, cast, stage, next, people, due, story, airOf, couchId, seasonId };
}
export type Night = ReturnType<typeof useNight>;

/** "Wed, Dec 16". */
export const dated = (t: number | null) => (t == null ? "" : new Date(t).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }));
/** "Wednesday at 8 PM" for a coming airing, "tonight at 8 PM" on the day. */
export function whenAirs(t: number | null, now: number): string {
  if (t == null) return "";
  const d = dayDiff(t, now);
  const time = new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: t % 3_600_000 ? "2-digit" : undefined });
  if (d === 0) return `Tonight ${time}`;
  if (d === 1) return `Tomorrow ${time}`;
  return `${new Date(t).toLocaleDateString("en-US", { weekday: "short" })} ${time}`;
}
/** An episode's headline, else its write-up's first sentence (Below Deck's research has none for some), else its name. */
export function headlineOf(e: EpisodeRow, word: string): string {
  if (e.headline) return e.headline;
  const first = e.summary?.match(/^[^.!?]+/)?.[0]?.trim();
  if (!first) return `${word} ${e.number}`;
  // A long first sentence gives its first clause, whole ("Matt took Kaylee on a date"), never a cut word.
  return first.length > 64 ? first.split(/,\s|;\s/)[0] : first;
}
/** "in 2 days", "tomorrow"; inside the last day "in 10 hours", "in 40 minutes" (calm()'s ticking clock reads as a time beside an airtime). */
export function away(t: number | null, now: number): string {
  if (t == null) return "";
  const ms = t - now;
  if (ms > 864e5) return calm(t, now);
  if (ms <= 0) return "now";
  const h = Math.floor(ms / 36e5);
  return h >= 1 ? `in ${h} ${h === 1 ? "hour" : "hours"}` : `in ${Math.max(1, Math.round(ms / 6e4))} minutes`;
}

/** How someone left, in plain words with their place: "Voted out · 11th", "Lost fire · 4th", "Won the season". */
export function howLeft(o: { method?: string | null; place?: number | null }): string {
  const m = (o.method ?? "").toLowerCase();
  const said = m.includes("sole") ? "Won the season" : m.includes("fire") ? "Lost fire-making" : m.includes("jury") ? "Lost the jury vote" : m.includes("quit") ? "Quit" : m === "other" ? "Left the game" : m.includes("voted") ? "Voted out" : (o.method ?? "Left");
  return [said, o.place && !m.includes("sole") ? ordinal(o.place) : null].filter(Boolean).join(" · ");
}

// ---------- watch along ----------

/** Watch along, always saying when it opens (a button with no time reads as "now": the cold read). The screen's one yellow only inside
 *  the hour before airtime with nothing due; otherwise an outline, since watching along days ahead isn't the move now. */
export function WatchAlong({ night, compact }: { night: Night; compact?: boolean }) {
  const next = night.next;
  if (!next) return null;
  const soon = next.at != null && next.at - night.now < 36e5;
  const label = soon ? "Watch along" : `Watch along · opens ${whenAirs(next.at, night.now)}`;
  return (
    <button type="button" data-watch-along className={`nd-press flex items-center justify-center gap-2 rounded-[3px] type-button ${compact ? "h-11 flex-none px-3" : "h-12 w-full"} ${soon && !night.due ? "bg-chyron text-chyron-foreground" : "outline-1 -outline-offset-1 outline-edge"}`}>
      <Tv className={compact ? "size-4" : "size-5"} aria-hidden />
      {compact ? (soon ? "Watch along" : `Opens ${whenAirs(next.at, night.now)}`) : label}
    </button>
  );
}

// ---------- the recap ----------

/** One watched episode's card: its tag and date, headline, who left (none, one or several), the write-up whole, its moments. */
export function RecapCard({ night, e, tone = "panel", lean, children }: { night: Night; e: EpisodeRow; tone?: "panel" | "bare"; lean?: boolean; children?: ReactNode }) {
  // `lean`: the write-up alone, where the page shows who left and the moments beside it already (C's box score).
  const out = lean ? [] : (e.out ?? []).filter((o) => !/sole/i.test(o.method ?? ""));
  const won = lean ? undefined : (e.out ?? []).find((o) => /sole/i.test(o.method ?? ""));
  const word = night.show.words.episode;
  return (
    <article data-recap={e.number} className={`flex flex-col gap-3 ${tone === "panel" ? "rounded-[4px] bg-card p-4" : ""}`}>
      <header className="flex items-baseline gap-2">
        <span className="type-caption tag-cut bg-quiet-tag py-[3px] pl-1.5 pr-3 text-detail text-quiet-tag-foreground">{`${word.slice(0, 2)} ${e.number}`}</span>
        <span className="text-detail text-muted-foreground">{dated(night.airOf(e.number))}</span>
      </header>
      <h3 className="type-caption text-headline-card italic leading-[0.95] [text-wrap:balance]">{headlineOf(e, word)}</h3>
      {won && <Leaver o={won} wide />}
      {out.length > 0 && (
        <div className={`grid gap-2 ${out.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
          {out.map((o) => (
            <Leaver key={o.id} o={o} wide={out.length === 1} />
          ))}
        </div>
      )}
      {e.summary && <p className="type-body text-foreground/90">{e.summary}</p>}
      {!lean && (e.happened ?? []).length > 0 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-2" aria-label="What happened">
          {(e.happened ?? []).map((h) => (
            <li key={h.label} className="flex items-center gap-2">
              <span className="type-label">{h.label}</span>
              <span className="flex -space-x-1.5">
                {h.winners.slice(0, 4).map((w) => (
                  <Face key={w.name} src={w.face?.photo ?? null} name={w.name} className="size-7 rounded-full ring-2 ring-card" />
                ))}
              </span>
              <span className="text-detail text-muted-foreground">{h.winners.map((w) => w.name).join(", ")}</span>
            </li>
          ))}
        </ul>
      )}
      {children}
    </article>
  );
}

/** Someone who left: their photo wearing the red tag of leaving, their whole name, how and their place. */
export function Leaver({ o, wide }: { o: { id: string; name: string; photo: string | null; method?: string | null; place?: number | null }; wide?: boolean }) {
  const won = /sole/i.test(o.method ?? "");
  return (
    <div data-leaver={o.name} className="flex min-w-0 items-center gap-2.5">
      <Face src={o.photo} name={o.name} className={`${wide ? "size-14" : "size-12"} flex-none rounded-[3px]`} />
      <span className="min-w-0">
        <b className="block text-row font-bold leading-tight">{o.name}</b>
        <small className={`block text-detail ${won ? "text-good" : "text-live"}`}>{howLeft(o)}</small>
      </span>
    </div>
  );
}

/** The recap pager: every episode you've watched, newest first, one swipe back each; the next card's edge shows its episode, a count
 *  and arrows say where you are. Never past your mark: the server sends nothing further. */
export function RecapPager({ night, tone = "panel", lean, foot }: { night: Night; tone?: "panel" | "bare"; lean?: boolean; foot?: (e: EpisodeRow) => ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const cards = night.watched;
  useEffect(() => {
    const b = box.current;
    if (!b) return;
    const on = () => setAt(Math.round(b.scrollLeft / Math.max(1, b.clientWidth - 40)));
    b.addEventListener("scroll", on, { passive: true });
    return () => b.removeEventListener("scroll", on);
  }, []);
  const go = (i: number) => {
    const b = box.current;
    if (b) b.scrollTo({ left: i * (b.clientWidth - 40), behavior: "smooth" });
  };
  if (!cards.length) return null;
  const word = night.show.words.ep;
  const older = cards[at + 1];
  return (
    <div data-recap-pager={cards.length}>
      <div ref={box} className="flex snap-x snap-mandatory items-start gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {cards.map((e) => (
          <div key={e.number} className="w-[calc(100%-40px)] flex-none snap-start scroll-ml-4">
            <RecapCard night={night} e={e} tone={tone} lean={lean}>
              {foot?.(e)}
            </RecapCard>
          </div>
        ))}
        <span aria-hidden className="w-2 flex-none" />
      </div>
      <div className="mt-2 flex items-center justify-between px-4">
        <span className="type-num text-num-row text-muted-foreground">
          {`${word} ${cards[at]?.number ?? ""}`} <span className="font-normal not-italic">of {cards.length} watched</span>
        </span>
        <span className="flex gap-1">
          <button type="button" aria-label="Newer episode" disabled={at === 0} onClick={() => go(at - 1)} className="nd-press grid size-11 place-items-center rounded-[3px] text-foreground disabled:text-muted-foreground/40">
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <button type="button" aria-label={older ? `Back to ${word} ${older.number}` : "No earlier episode"} disabled={!older} onClick={() => go(at + 1)} className="nd-press flex h-11 items-center gap-1 rounded-[3px] px-2 text-row font-semibold disabled:text-muted-foreground/40">
            {older ? `${word} ${older.number}` : null}
            <ChevronRight className="size-5" aria-hidden />
          </button>
        </span>
      </div>
    </div>
  );
}

/** The recap card's two doors: the talk about it, and the episode's own page. */
export function RecapDoors({ night, n }: { night: Night; n: number }) {
  const s = night.seasonId;
  const ep = `${night.show.words.ep} ${n}`;
  return (
    <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
      {!night.show.solo && (
        <NavLink href={paths.show(s, "chat")} className="nd-press flex h-11 items-center justify-center gap-1.5 rounded-[3px] text-row font-semibold outline-1 -outline-offset-1 outline-edge">
          <MessageCircle className="size-4" aria-hidden />
          Discuss {ep}
        </NavLink>
      )}
      <NavLink href={`${paths.show(s, "episodes")}?page=ep${n}`} className="nd-press flex h-11 items-center justify-center gap-1 rounded-[3px] text-row font-semibold outline-1 -outline-offset-1 outline-edge">
        Full recap
        <ChevronRight className="size-4" aria-hidden />
      </NavLink>
    </div>
  );
}

// ---------- the couch ----------

/** The couch, one row: each face with where they are ("Ep 8", "Ep 6 · 2 behind", "Finale"), you first. */
export function CouchRow({ night, compact }: { night: Night; compact?: boolean }) {
  const word = night.show.words.ep;
  const top = Math.max(0, ...night.people.map((p) => p.mark ?? 0));
  const people = [...night.people].sort((a, b) => Number(b.you) - Number(a.you) || (b.mark ?? -1) - (a.mark ?? -1));
  const where = (m: number | null) => (m == null ? "Private" : m === 0 ? "Not started" : night.total && m >= night.total ? "Finished" : `${word} ${m}`);
  return (
    <ul data-couch-row={people.length} className={`flex gap-3 overflow-x-auto px-4 [scrollbar-width:none] ${compact ? "" : "pb-1"}`}>
      {people.map((p) => (
        <li key={p.userId} className="flex w-[64px] flex-none flex-col items-center gap-1 text-center">
          <span className={p.you ? "rounded-[3px] outline-2 outline-offset-1 outline-foreground" : ""}>
            <Avatar id={p.userId} name={p.name} size={compact ? 36 : 44} />
          </span>
          <b className="w-full truncate text-detail font-semibold">{p.you ? "You" : p.name}</b>
          <small className={`-mt-1 text-badge leading-tight ${p.mark != null && p.mark < top ? "text-foreground" : "text-muted-foreground"}`}>
            {where(p.mark)}
            {p.mark != null && p.mark > 0 && p.mark < top ? <span className="block text-muted-foreground">{top - p.mark} behind</span> : null}
          </small>
        </li>
      ))}
    </ul>
  );
}

/** The couch in words, grouped by where they are: "You, Riley, Jordan and Casey are on Ep 8 · Sam is on Ep 6". */
export function whoWhere(night: Night): string {
  const word = night.show.words.ep;
  const at = new Map<number, string[]>();
  for (const p of [...night.people].sort((a, b) => Number(b.you) - Number(a.you))) if (p.mark != null) at.set(p.mark, [...(at.get(p.mark) ?? []), p.you ? "You" : p.name]);
  const and = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
  return [...at]
    .sort((a, b) => b[0] - a[0])
    .map(([m, who]) => `${and(who)} ${who.length === 1 && who[0] !== "You" ? "is" : "are"} ${m === 0 ? "waiting for the premiere" : night.total && m >= night.total ? "finished" : `on ${word} ${m}`}`)
    .join(" · ");
}

// ---------- the season ----------

/** The season's leavers in order, a row of small faces (first out first), then who's still in. */
export function BootOrder({ night, size = 30 }: { night: Night; size?: number }) {
  const cast = night.cast;
  const left = cast.filter((c) => c.left && !c.won);
  const still = cast.filter((c) => !c.left || c.won);
  // The order they left, from the episodes you've watched (oldest first).
  const order = [...night.watched].reverse().flatMap((e) => (e.out ?? []).filter((o) => !/sole/i.test(o.method ?? "")).map((o) => o.name));
  const byOrder = [...left].sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
  return (
    <div className="flex flex-col gap-3">
      {still.length > 0 && (
        <div>
          <p className="type-label mb-1.5">{night.stage === "end" ? "Won it" : `Still in · ${still.length}`}</p>
          <div className="flex flex-wrap gap-1.5">
            {still.map((c) => (
              <Face key={c.id} src={c.photo} name={c.name} className="rounded-[3px]" style={{ width: size + 6, height: size + 6 }} />
            ))}
          </div>
        </div>
      )}
      {byOrder.length > 0 && (
        <div>
          <p className="type-label mb-1.5">Gone, in order · {byOrder.length}</p>
          <div className="flex flex-wrap gap-1">
            {byOrder.map((c) => (
              <Face key={c.id} src={c.photo} name={c.name} out className="rounded-[2px] opacity-80" style={{ width: size, height: size }} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Before the premiere: the cast by their starting group, faces with first names. */
export function CastWall({ night, cols = 5 }: { night: Night; cols?: number }) {
  const groups = new Map<string, CastFace[]>();
  for (const c of night.cast) {
    const k = c.tribe?.name ?? "";
    groups.set(k, [...(groups.get(k) ?? []), c]);
  }
  return (
    <div className="flex flex-col gap-4">
      {[...groups].map(([name, people]) => {
        const colour = people[0]?.tribe?.colour ?? "transparent";
        return (
          <div key={name}>
            {name && <p className="type-label mb-2">{name} · {people.length}</p>}
            <div className="grid gap-x-2 gap-y-2.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
              {people.map((c) => (
                <div key={c.id} className="flex min-w-0 flex-col items-center gap-1">
                  <span className="relative block aspect-square w-full overflow-hidden rounded-[3px]">
                    <Face src={c.photo} name={c.name} className="size-full" />
                    <i className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: colour }} />
                  </span>
                  <small className="w-full truncate text-center text-badge font-semibold">{c.name.split(" ")[0]}</small>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** After the finale: the winner, and the finalists with how each finished. */
export function finale(night: Night) {
  const fin = night.watched.find((e) => e.number === night.total) ?? night.last;
  const out = fin?.out ?? [];
  const winner = out.find((o) => /sole/i.test(o.method ?? "")) ?? null;
  const rest = out.filter((o) => o !== winner).sort((a, b) => (a.place ?? 99) - (b.place ?? 99));
  return { fin, winner, rest };
}

// ---------- your games, one line ----------

const placeOf = (g: GameView) => (g.you ? Number(String(g.you.rank).replace(/\D/g, "")) || g.you.place : null);

/** Your games as one outcome line ("1st in 3 of your 5 games · 2nd in Best Ball Bash"), opening Games; a watcher's names what the
 *  couch plays. */
export function gamesLine(night: Night): { big: string; small: string } {
  const mine = night.play.filter((g) => !g.archived && g.you);
  const name = (g: GameView) => g.name?.trim() || g.gameName;
  if (!mine.length) {
    const n = night.theirs.length;
    return n ? { big: `The couch plays ${n} ${n === 1 ? "game" : "games"}`, small: "See them, or join one" } : { big: "Make it a game", small: "Start one for the couch" };
  }
  if (night.stage === "pre") {
    const due = night.show.movesDue;
    return { big: `${mine.length} games start with ${night.show.words.ep} 1`, small: due ? `${due} ${due === 1 ? "move" : "moves"} to make before then` : "Every team set" };
  }
  const firsts = mine.filter((g) => placeOf(g) === 1);
  const others = mine.filter((g) => placeOf(g) !== 1);
  if (night.stage === "end") {
    const won = firsts.map(name);
    return {
      big: won.length ? `You won ${won.length === 1 ? won[0] : `${won.length} of your ${mine.length} games`}` : `Your ${mine.length} games are over`,
      small: [won.length > 1 ? won.join(", ") : null, ...others.map((g) => `${ordinal(placeOf(g) ?? 0)} in ${name(g)}`)].filter(Boolean).join(" · "),
    };
  }
  return {
    big: firsts.length ? `1st in ${firsts.length} of your ${mine.length} games` : `Your ${mine.length} games`,
    small: others.map((g) => `${ordinal(placeOf(g) ?? 0)} in ${name(g)}`).join(" · ") || "Leading everywhere",
  };
}

export function GamesLine({ night }: { night: Night }) {
  const l = gamesLine(night);
  return (
    <NavLink href={`${paths.show(night.seasonId, "games")}?round=1`} data-games-line className="nd-press mx-4 flex min-h-14 items-center gap-3 rounded-[4px] bg-card px-3.5 py-2">
      <span className="min-w-0 flex-1">
        <b className="block text-row font-bold leading-snug">{l.big}</b>
        {l.small && <small className="block text-detail text-muted-foreground">{l.small}</small>}
      </span>
      <span className="text-detail font-semibold text-muted-foreground">Games</span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </NavLink>
  );
}

/** The show's art behind a block, under the ground's wash (DESIGN.md: .28 to .58 to .88 to solid). */
export function Art({ night, className = "", children, strength = "normal" }: { night: Night; className?: string; children?: ReactNode; strength?: "normal" | "deep" }) {
  const art = night.show.header?.show.backdropUrl || night.show.header?.show.artUrl || null;
  const wash = strength === "deep" ? "linear-gradient(180deg, rgb(11 14 21 / .45), rgb(11 14 21 / .72) 45%, rgb(11 14 21 / .94) 80%, var(--background))" : "linear-gradient(180deg, rgb(11 14 21 / .28), rgb(11 14 21 / .58) 45%, rgb(11 14 21 / .88) 80%, var(--background))";
  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {art && <img src={art} alt="" className="absolute inset-0 size-full object-cover object-[center_20%]" />}
      <div className="absolute inset-0" style={{ background: wash }} />
      <div className="relative">{children}</div>
    </div>
  );
}

/** A section's name on the ground. */
export const Head = ({ children, aside }: { children: ReactNode; aside?: ReactNode }) => (
  <div className="mb-3 flex items-baseline justify-between px-4">
    <h2 className="type-section">{children}</h2>
    {aside ? <span className="text-detail text-muted-foreground">{aside}</span> : null}
  </div>
);

export { airTime };
