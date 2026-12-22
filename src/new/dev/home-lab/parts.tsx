"use client";

// The home lab's shared parts (hub-r2-shape.md, "Parts all three share"): the mark, what I owe, talk, a closed episode, the one number,
// the couch so far, your shows, the first question, and something a friend's watching that you could start. Dev only.
import type { CSSProperties, ReactNode } from "react";
import { ChevronRight, Crown, Lock, Play, Plus } from "lucide-react";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { Avatar, useNow } from "../../ui/bars";
import { SectionHead } from "../../ui/parts";
import { ShowArt } from "../../ui/show-bar";
import { usePushedPage } from "../../ui/page";
import { openCouchSheet } from "../../couch/couch-sheets";
import { openWatching } from "../../watching/sheets";
import { openStartGame } from "../../couch/start-game";
import { airTime as airTimeOf, lockTime, dayDiff, dayOf, hourOf as hourAt } from "../../clock";
import { moveHref } from "../../hub/sections";
import { moveCard } from "../../show/moves";
import { useStatsPage } from "../../show/stats";
import { Photo } from "../../show/tonight/parts";
import { allSeen, andNames, lastWord, shortShow, splitAt, type Face, type HubModel, type HubShow, type Mark, type Story } from "./data";

/** A time never breaks across lines ("Wed 8 PM"). */
const whole = (s: string) => s.replace(/ /g, " ");
export const airTime = (t: number) => whole(airTimeOf(t));
export const hourOf = (t: number) => whole(hourAt(t));

/** Over art: the ground's own wash, so white type holds. */
export const WASH = "linear-gradient(180deg, rgba(11,14,21,.34) 0%, rgba(11,14,21,.1) 24%, rgba(11,14,21,.62) 62%, rgba(11,14,21,.96) 100%)";

export const inDays = (t: number, now: number) => {
  const d = dayDiff(t, now);
  return d === 0 ? (new Date(t).getHours() >= 17 ? "Tonight" : "Today") : d === 1 ? "Tomorrow" : d < 7 ? dayOf(t, true) : new Date(t).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
};
/** "Tomorrow at 8 PM", "Wednesday at 9:30 PM". */
export const whenLine = (t: number, now: number) => `${inDays(t, now)} at ${hourOf(t)}`;

export function Art({ show, className = "", position = "50% 28%" }: { show: HubShow; className?: string; position?: string }) {
  return <ShowArt seasonId={`lab-${show.seasonId}`} artUrl={show.backdrop || show.art} name={show.name} bare position={position} className={className} />;
}

/** "Ep 8": where someone is, the hub's one notation. */
export function Ep({ n, size, className = "", style }: { n: number; size?: number; className?: string; style?: CSSProperties }) {
  return n > 0 ? (
    <span className={`type-num whitespace-nowrap ${className}`} style={{ ...(size ? { fontSize: size } : {}), ...style }}>
      <small style={{ fontSize: "0.62em" }} className="mr-[0.34em]">
        Ep
      </small>
      {n}
    </span>
  ) : (
    <span className={`type-small ${className}`}>Not yet</span>
  );
}

/** A face with its ring when it's yours. */
export function Person({ id, name, you, size }: { id: string; name: string; you?: boolean; size: number }) {
  return (
    <span className={`flex-none rounded-[3px] ${you ? "outline-2 outline-offset-1 outline-white" : ""}`}>
      <Avatar id={id} name={name} size={size} />
    </span>
  );
}

const cardOf = (m: HubModel["moves"][number], show: HubShow) => moveCard(m, show.seasonId, false);

/** On a show night, the way in: with whoever is there already. The page's yellow once nothing's due. */
export function WatchTonight({ model, show, className = "" }: { model: HubModel; show: HubShow; className?: string }) {
  const here = model.watching.filter((w) => w.seasonId === show.seasonId).map((w) => w.name);
  return (
    <NavLink href={paths.watch(show.seasonId)} data-lab-watch className={`nd-press mx-4 flex h-[52px] items-center justify-center gap-2 rounded-[3px] type-button ${model.moves.length ? "bg-card outline-1 -outline-offset-1 outline-input" : "bg-chyron text-chyron-foreground"} ${className}`}>
      <Play className="size-4 fill-current" aria-hidden />
      {here.length ? `Watch along with ${andNames(here)}` : "Watch along"}
    </NavLink>
  );
}
/** The show of mine that's on tonight, from twelve hours before it. */
export const tonightOf = (model: HubModel, now: number) => (model.fresh ? null : (model.shows.find((s) => s.next?.at && s.next.at > now && s.next.at - now < 12 * 3600_000) ?? null));

/** What I owe: one plate for all of it, a reveal before any move. The page's one yellow. Null when nothing's due. */
export function Owe({ model, className = "" }: { model: HubModel; className?: string }) {
  const now = useNow(false);
  // Until someone new has said how far they are, there's nothing to reveal: the question comes first.
  const reveal = model.fresh ? undefined : model.shows.find((s) => s.reveal != null);
  const withMoves = model.shows.filter((s) => s.moves.length);
  const all = withMoves.flatMap((s) => s.moves.map((m) => ({ m, s })));
  if (!reveal && !all.length) return null;
  const first = all[0];
  const by = first?.m.deadline ? Date.parse(first.m.deadline) : null;
  const one = all.length === 1;
  const tag = reveal ? `Ep ${reveal.reveal}` : one ? "To do" : `${all.length} to do`;
  const title = reveal ? "Reveal the results" : one ? cardOf(first.m, first.s).title : withMoves.length === 1 ? `Your ${withMoves[0].name.replace(/^The /, "")} games` : `Your games on ${withMoves.length} shows`;
  const line = reveal ? reveal.label : one ? [`Your ${first.s.name.replace(/^The /, "")} game`, by ? `by ${whole(lockTime(by, now))}` : null].filter(Boolean).join(" · ") : by ? `${all.length === 2 ? "Both" : "The first"} by ${whole(lockTime(by, now))}` : null;
  const to = reveal ? paths.reveal(reveal.seasonId, reveal.reveal!) : one ? moveHref(first.m, first.s.seasonId) : paths.show(first.s.seasonId);
  return (
    <NavLink href={to} data-lab-owe={all.length} className={`nd-press mx-4 flex min-h-[60px] items-stretch overflow-hidden rounded-[3px] bg-plate text-plate-foreground shadow-plate ${className}`}>
      <span className="type-caption tag-cut flex items-center bg-chyron pl-3 pr-6 text-body text-chyron-foreground">{tag}</span>
      <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 py-2 pl-2">
        <b className="type-row leading-tight">{title}</b>
        <small className="type-small text-plate-muted">{line}</small>
      </span>
      <ChevronRight className="mr-2.5 size-5 flex-none self-center" aria-hidden />
    </NavLink>
  );
}

/** What the couch said about an episode: a GIF whole beside the words, or the words alone; two lines at most, the newest. */
export function Talk({ show, story, max = 2, skip, className = "" }: { show: HubShow; story: Story; max?: number; skip?: string; className?: string }) {
  const gif = story.gifs.find((g) => !g.who.you) ?? story.gifs[0];
  // (`skip`: the line the page has said already.)
  const lines = story.talk.filter((l) => l.id !== skip).slice(-max);
  if (!gif && !lines.length) return null;
  return (
    <NavLink href={paths.show(show.seasonId, "chat")} data-lab-talk={story.n} className={`nd-press flex items-start gap-3 text-left ${className}`}>
      {gif && (
        <span className="w-[104px] flex-none overflow-hidden rounded-[3px] bg-card">
          {/* eslint-disable-next-line @next/next/no-img-element -- KLIPY's own picture */}
          <img src={gif.url} alt={`${gif.who.name}'s GIF: ${gif.title}`} className="block h-[92px] w-full object-cover" />
          <span className="flex h-7 items-center gap-1.5 px-1.5 text-detail font-semibold">
            <Avatar id={gif.who.id} name={gif.who.name} size={18} />
            {gif.who.name}
          </span>
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-2.5">
        {lines.map((l) => (
          <span key={l.id} className="flex items-start gap-2.5">
            <Avatar id={l.who.id} name={l.who.name} size={30} />
            <span className="min-w-0 flex-1 type-row font-normal leading-snug">
              <b className="block text-detail font-semibold text-muted-foreground">{l.who.you ? "You" : l.who.name}</b>
              {l.text}
            </span>
          </span>
        ))}
      </span>
    </NavLink>
  );
}

/** A field's shape that opens the show's chat, on the episode. */
export function Say({ show, n, className = "" }: { show: HubShow; n: number; className?: string }) {
  return (
    <NavLink href={paths.show(show.seasonId, "chat")} data-lab-say={show.seasonId} className={`nd-press flex h-11 items-center rounded-[4px] bg-card px-3.5 type-row font-normal text-muted-foreground outline-1 -outline-offset-1 outline-input ${className}`}>
      Say something about Episode {n}
    </NavLink>
  );
}

/** Who has seen an episode and who hasn't got there, by name ("You and Jordan have seen it. Casey is on Ep 6."). */
export function SeenBy({ show, n, className = "", ahead = false }: { show: HubShow; n: number; className?: string; ahead?: boolean }) {
  const { seen, behind } = splitAt(show, n);
  const them = ahead ? seen.filter((m) => !m.you) : seen;
  const rest = behind.filter((m) => !m.you);
  const have = them.length === 1 ? (them[0].you ? null : `${them[0].name} has seen it`) : them.length ? `${andNames(them.map((m) => m.name))} have seen it` : ahead ? "Nobody on the couch has seen it yet" : null;
  const where = rest.length && rest.length <= 2 ? rest.map((m) => `${m.name} is ${m.seen ? `on Ep ${m.seen}` : "yet to start"}`).join(", ") : rest.length ? `${rest.length} are behind it` : null;
  return (
    <span className={`type-small ${className}`} data-lab-seen={n}>
      {[have, where].filter(Boolean).join(". ") || "Only you so far"}
    </span>
  );
}

const waitWords = (n: number) => `${n} ${n === 1 ? "message waits" : "messages wait"} for you`;

/** Episodes out that you haven't seen: closed, who has, what waits, and Watch. One row a show. */
export function Ready({ shows, title = "Ready to watch" }: { shows: HubShow[]; title?: string }) {
  if (!shows.length) return null;
  return (
    <section className="mt-7" data-lab-ready={shows.length}>
      <SectionHead title={title} />
      <div className="flex flex-col gap-2.5 px-4">
        {shows.map((s) => (
          <Closed key={s.seasonId} show={s} />
        ))}
      </div>
    </section>
  );
}

export function Closed({ show, tall = false }: { show: HubShow; tall?: boolean }) {
  const r = show.ready!;
  const have = splitAt(show, r.n).seen.filter((m) => !m.you);
  const last = r.n + r.count - 1;
  return (
    <div data-lab-closed={show.seasonId} className={`dark relative isolate flex items-stretch overflow-hidden rounded-[4px] text-white ${tall ? "min-h-[136px]" : "min-h-[116px]"}`}>
      <Art show={show} className="absolute inset-0 -z-[2] size-full opacity-60" />
      <span aria-hidden className="absolute inset-0 -z-[1] bg-[linear-gradient(90deg,rgba(11,14,21,.95)_0%,rgba(11,14,21,.86)_56%,rgba(11,14,21,.5)_100%)]" />
      <NavLink href={paths.show(show.seasonId)} channel className="nd-press flex min-w-0 flex-1 flex-col justify-center gap-1 py-3 pl-3.5">
        <b className="type-caption text-num">{show.label}</b>
        <span className="type-row">
          {r.count === 1 ? `Episode ${r.n}` : r.count === 2 ? `Episodes ${r.n} and ${last}` : `Episodes ${r.n} to ${last}`} {r.count === 1 ? "is" : "are"} out
        </span>
        {(have.length > 0 || show.waits > 0) && (
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 type-small text-white/80">
            {have.length > 0 && <SeenBy show={{ ...show, marks: have }} n={r.n} ahead />}
            {show.waits > 0 && (
              <span className="flex items-center gap-1.5">
                <Lock className="size-3.5 flex-none" aria-hidden />
                {waitWords(show.waits)}
              </span>
            )}
          </span>
        )}
      </NavLink>
      <NavLink href={paths.watch(show.seasonId)} aria-label={`Watch along with ${show.label}, Episode ${r.n}`} className="nd-press grid w-[92px] flex-none place-items-center">
        <span className="grid place-items-center gap-1 text-detail font-bold">
          <span className="grid size-11 place-items-center rounded-full bg-[rgba(11,14,21,.72)] outline-1 -outline-offset-1 outline-white/50">
            <Play className="ml-0.5 size-5 fill-current" aria-hidden />
          </span>
          Watch along
        </span>
      </NavLink>
    </div>
  );
}

/** The one number, up to where you are: the leader's face, the stat, and the three who lead it on one scale; it opens that stat. */
export function OneNumber({ show, className = "" }: { show: HubShow; className?: string }) {
  const s = show.stat;
  // The stats page opens over the hub (couch-pages.tsx HubStatsPage), on this stat: Back is the hub.
  const page = useStatsPage();
  if (!s) return null;
  return (
    <button type="button" onClick={() => page.openAt(s.key, show.seasonId)} data-lab-number={s.key} className={`nd-press flex items-stretch overflow-hidden rounded-[4px] bg-card text-left ${className}`}>
      <Photo c={{ name: s.who.name, photo: s.who.photo, tribe: s.who.colour ? { name: "", colour: s.who.colour } : null }} className="w-[92px] flex-none rounded-none" />
      <span className="min-w-0 flex-1 px-3.5 py-3">
        <b className="block type-row leading-tight">{s.name.charAt(0).toUpperCase() + s.name.slice(1)}</b>
        <small className="mt-0.5 block type-small text-muted-foreground">
          {show.label}, to Ep {show.seen}
        </small>
        <span className="mt-2 grid grid-cols-[auto_1fr_auto] items-center gap-x-2.5 gap-y-1">
          {s.top.map((t, i) => (
            <span key={t.short} className="contents">
              <span className={`type-small ${i ? "text-muted-foreground" : "font-semibold"}`}>{t.short}</span>
              <span className="h-2 rounded-[1px] bg-secondary">
                <i aria-hidden className={`block h-2 rounded-[1px] ${i ? "bg-foreground/40" : "bg-foreground"}`} style={{ width: `${(t.n / s.n) * 100}%` }} />
              </span>
              <b className={`type-num ${i ? "text-num-row text-muted-foreground" : "text-num"}`}>{t.n}</b>
            </span>
          ))}
        </span>
      </span>
      <ChevronRight className="mr-2 size-4 flex-none self-center text-muted-foreground" aria-hidden />
    </button>
  );
}

/** The last thing a friend said, on an episode you've seen: one line, opening the chat. */
export function Word({ model, className = "" }: { model: HubModel; className?: string }) {
  const w = lastWord(model.shows);
  if (!w || model.fresh) return null;
  return (
    <NavLink href={paths.show(w.show.seasonId, "chat")} data-lab-word={w.line.id} className={`nd-press mx-4 flex min-h-[52px] items-start gap-3 ${className}`}>
      <Avatar id={w.line.who.id} name={w.line.who.name} size={36} />
      <span className="min-w-0 flex-1">
        <span className="block type-row font-normal leading-snug">
          <b className="font-bold">{w.line.who.name}</b> {w.line.text}
        </span>
        <small className="block type-small text-muted-foreground">
          {w.show.label}, Episode {w.show.story!.n}
        </small>
      </span>
    </NavLink>
  );
}

/** The couch so far: a column a person, its titles and its points; then my games in one line. Opens the tables behind it. */
export function SoFar({ model, className = "" }: { model: HubModel; className?: string }) {
  const ranks = usePushedPage("rankings");
  const shelf = usePushedPage("trophies");
  const hub = model.hub;
  const rows = hub?.rankings ? (hub.rankings.year ?? hub.rankings.all) : [];
  const titles = new Map<string, number>();
  for (const p of hub?.trophies?.plaques ?? []) for (const w of p.winners) if (w.userId) titles.set(w.userId, (titles.get(w.userId) ?? 0) + 1);
  const few = rows.slice(0, 4);
  const games = model.fresh ? [] : (hub?.games ?? []).filter((g) => !g.archived && (g.chip || g.fact));
  const shared = allSeen(model);
  if (!few.length && !games.length && !shared) return null;
  return (
    <section className={`mt-8 ${className}`} data-lab-sofar>
      <SectionHead title="The couch so far" />
      <div className="mx-4 overflow-hidden rounded-[4px] bg-card">
        {shared > 0 && (
          <p className="flex items-center gap-3.5 border-b border-border px-3.5 py-3.5" data-lab-shared={shared}>
            <b className="type-score" style={{ fontSize: 44 }}>
              {shared}
            </b>
            <span className="min-w-0 type-row leading-tight">episodes {model.people.length === 2 ? "you've both" : `all ${model.people.length === 3 ? "three" : model.people.length === 4 ? "four" : model.people.length} of you have`} seen</span>
          </p>
        )}
        {few.length > 1 && (
          <button type="button" onClick={ranks.show} className="nd-press block w-full text-left" aria-label="Couch points: who joins in most">
            <span className="flex items-end px-1 pt-3.5">
              {few.map((r) => (
                <span key={r.userId} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                  <Person id={r.userId} name={r.name} you={r.userId === model.me.id} size={36} />
                  <span className="text-detail font-semibold">{r.userId === model.me.id ? "You" : r.name.split(" ")[0]}</span>
                  <b className="type-num text-num-lead">{r.total}</b>
                </span>
              ))}
            </span>
            <span className="flex items-center justify-center gap-1 pb-3 pt-1 type-small text-muted-foreground">
              Couch points, for joining in{rows.length > few.length ? ` · ${rows.length} on the table` : ""}
              <ChevronRight className="size-4" aria-hidden />
            </span>
          </button>
        )}
        {titles.size > 0 && (
          <button type="button" onClick={shelf.show} className="nd-press flex min-h-12 w-full items-center gap-2.5 border-t border-border px-3.5 text-left">
            <Crown className="size-[18px] flex-none text-muted-foreground" aria-hidden />
            <span className="min-w-0 flex-1 type-row">
              {[...titles].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, n]) => `${id === model.me.id ? "You" : (model.people.find((p) => p.id === id)?.name ?? "")} ${n}`).join(" · ")}
              <small className="ml-1.5 type-small font-normal text-muted-foreground">{[...titles.values()].reduce((a, b) => a + b, 0) === 1 ? "game won" : "games won"}</small>
            </span>
            <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
          </button>
        )}
        {games.length > 0 && (
          <NavLink href={games.length === 1 || new Set(games.map((g) => g.seasonId)).size === 1 ? paths.show(games[0].seasonId, "games") : paths.home} className="nd-press flex min-h-12 items-center gap-2.5 border-t border-border px-3.5 py-2">
            <span className="min-w-0 flex-1 type-row">
              {games.slice(0, 3).map((g) => `${g.name} ${g.chip ?? g.fact}`).join(" · ")}
              <small className="block type-small font-normal text-muted-foreground">{games.length === 1 ? "Your game" : games.length > 3 ? `Your games, and ${games.length - 3} more` : "Your games"}</small>
            </span>
            <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
          </NavLink>
        )}
      </div>
    </section>
  );
}

/** Every show in one place, a tile each, its people where they are said by the page above: art and name; Add at the end. */
export function YourShows({ model, className = "" }: { model: HubModel; className?: string }) {
  return (
    <section className={`mt-8 ${className}`} data-lab-shows>
      <SectionHead title="Your shows" />
      <div className="grid grid-cols-3 gap-2 px-4">
        {model.shows.map((s) => (
          <NavLink key={s.seasonId} href={paths.show(s.seasonId)} channel className="nd-press min-w-0">
            <span className="relative block aspect-[4/3] overflow-hidden rounded-[4px] bg-card">
              <Art show={s} className="absolute inset-0 size-full" />
            </span>
            <span className="mt-1.5 block type-small font-semibold leading-tight">{s.label}</span>
            <span className="block type-small text-muted-foreground">{s.over ? "Finished" : s.next?.at ? airTime(s.next.at) : ""}</span>
          </NavLink>
        ))}
        <button type="button" onClick={() => openWatching({ kind: "add" })} className="nd-press min-w-0 text-left">
          <span className="grid aspect-[4/3] place-items-center rounded-[4px] bg-card text-muted-foreground">
            <Plus className="size-6" aria-hidden />
          </span>
          <span className="mt-1.5 block type-small font-semibold leading-tight">Add a show or team</span>
        </button>
      </div>
    </section>
  );
}

/** What someone on the couch is partway through that you could start: the one with the most of the couch on it, on or over. */
export function StartOne({ model, className = "" }: { model: HubModel; className?: string }) {
  const s = [...model.theirs].filter((x) => x.latest > 0).sort((a, b) => Math.max(...b.marks.map((m) => (m.seen < b.total ? 1 : 0)), 0) - Math.max(...a.marks.map((m) => (m.seen < a.total ? 1 : 0)), 0) || Number(b.over) - Number(a.over) || b.marks.length - a.marks.length)[0];
  if (!s) return null;
  const on = s.marks;
  return (
    <section className={`mt-7 ${className}`} data-lab-startone={s.seasonId}>
      <SectionHead title={on.length === 1 ? `${on[0].name} is watching` : `${andNames(on.map((m) => m.name))} are watching`} />
      <button type="button" onClick={() => openWatching({ kind: "add" })} className="dark nd-press relative isolate mx-4 flex min-h-[132px] w-[calc(100%-32px)] items-end overflow-hidden rounded-[4px] p-3.5 text-left text-white">
        <Art show={s} className="absolute inset-0 -z-[2] size-full" />
        <span aria-hidden className="absolute inset-0 -z-[1]" style={{ background: WASH }} />
        <span className="min-w-0 flex-1">
          <b className="block type-caption text-num-lead">{s.label}</b>
          <span className="mt-1 block type-small text-white/85">
            {on.map((m) => `${m.name} is on Ep ${m.seen}`).join(", ")}
            {s.total ? ` of ${s.total}` : ""}
          </span>
        </span>
        <span className="flex h-10 flex-none items-center gap-1 rounded-[3px] bg-[rgba(11,14,21,.72)] px-3 type-button outline-1 -outline-offset-1 outline-white/50">
          <Plus className="size-4" aria-hidden />
          Watch it too
        </span>
      </button>
    </section>
  );
}

/** "Alex and Jordan are on Ep 8", "Alex is on Ep 8, Jordan is on Ep 3"; past three, the furthest. */
export function whereAll(marks: Mark[]): string {
  const at = [...new Set(marks.map((m) => m.seen))].sort((a, b) => b - a).slice(0, 2);
  return at.map((n) => ((xs) => `${andNames(xs)} ${xs.length > 1 || xs[0] === "You" ? "are" : "is"} on Ep ${n}`)(marks.filter((m) => m.seen === n).map((m) => m.name))).join(", ");
}

/** Someone new: the one question that opens everything else. */
export function HowFar({ model, className = "" }: { model: HubModel; className?: string }) {
  const show = model.guestGame?.show ?? model.shows[0];
  if (!show) return null;
  const others = show.marks.filter((m) => !m.you);
  const g = model.guestGame;
  const ask = () => openWatching({ kind: "where", target: { seasonId: show.seasonId } as never });
  return (
    <section className={`dark relative isolate overflow-hidden text-white ${className}`} data-lab-howfar>
      <Art show={show} className="absolute inset-x-0 top-0 -z-[2] h-[300px] w-full" />
      <span aria-hidden className="absolute inset-x-0 top-0 -z-[1] h-[300px]" style={{ background: "linear-gradient(180deg, rgba(11,14,21,.3) 0%, rgba(11,14,21,.5) 40%, var(--background) 100%)" }} />
      <div className="px-4 pb-1 pt-[132px]">
        {g && <p className="mb-2 type-row">You&apos;re in {g.name} with {andNames(g.with)}</p>}
        <h1 className="type-title" style={{ fontSize: 40 }}>
          How far are you on {show.label}?
        </h1>
        <p className="mt-2.5 type-body text-white/85">
          {show.latest} episodes are out. {others.length ? `${whereAll(others)}.` : ""} You&apos;ll never see past the one you pick.
        </p>
        <div className="mt-4 overflow-hidden rounded-[4px] bg-card text-foreground">
          {[
            ["I haven't started", "Begin with Episode 1"],
            ["I'm up to date", `Through Episode ${show.latest}`],
            ["Somewhere in between", "Pick the last one you watched"],
          ].map(([a, b], i) => (
            <button key={a} type="button" onClick={ask} className={`nd-press flex min-h-[60px] w-full items-center gap-3 px-3.5 text-left ${i ? "border-t border-border" : ""}`}>
              <span className="min-w-0 flex-1">
                <b className="block type-row">{a}</b>
                <small className="block type-small text-muted-foreground">{b}</small>
              </span>
              <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

/** What the page offers a new couch once the question's asked: bring people. */
export function Bring({ model }: { model: HubModel }) {
  if (!model.fresh || !model.couch) return null;
  const id = model.couch.id;
  return (
    <section className="mt-8 px-4" data-lab-bring>
      <button type="button" onClick={() => openCouchSheet({ kind: "invite", couchId: id })} className="nd-press flex min-h-[64px] w-full items-center gap-3 rounded-[4px] bg-card px-3.5 text-left">
        <span className="flex -space-x-1.5">
          {model.people.map((p) => (
            <span key={p.id} className="rounded-[3px] shadow-[0_0_0_2px_var(--card)]">
              <Avatar id={p.id} name={p.name} size={32} />
            </span>
          ))}
        </span>
        <span className="min-w-0 flex-1">
          <b className="block type-row">Bring someone else</b>
          <small className="block type-small text-muted-foreground">
            {andNames(model.people.map((p) => (p.you ? "You" : p.name)))} so far
          </small>
        </span>
        <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
      </button>
    </section>
  );
}

/** A story's picture: the faces it's about, side by side and edge to edge; one face beside the show's art; none, the art. */
export function Cover({ show, faces, className = "", crown = false }: { show: HubShow; faces: Face[]; className?: string; crown?: boolean }) {
  const with_ = faces.filter((f) => f.photo).slice(0, 4);
  return (
    <span className={`relative flex overflow-hidden bg-card ${className}`}>
      {with_.length === 0 && <Art show={show} className="absolute inset-0 size-full" />}
      {with_.length === 1 && (
        <>
          <Art show={show} className="absolute inset-0 size-full opacity-55" />
          <span className="relative ml-auto block h-full w-[62%]">
            {/* eslint-disable-next-line @next/next/no-img-element -- the cast's own photos */}
            <img src={with_[0].photo!} alt="" className="size-full object-cover object-top [mask-image:linear-gradient(90deg,transparent,#000_34%)]" />
          </span>
        </>
      )}
      {with_.length > 1 &&
        with_.map((f) => (
          <span key={f.name} className="relative block h-full min-w-0 flex-1 border-l border-background first:border-l-0">
            {/* eslint-disable-next-line @next/next/no-img-element -- the cast's own photos */}
            <img src={f.photo!} alt="" className="size-full object-cover object-top" />
          </span>
        ))}
      {crown && <Crown className="absolute right-3 top-3 size-7 text-white" aria-hidden />}
    </span>
  );
}

/** One line of presence for a sport, for someone who doesn't follow it; a show's is said where its show is. */
export function SportPresence({ model, className = "" }: { model: HubModel; className?: string }) {
  const w = model.watching.filter((x) => x.kind === "sport");
  if (!w.length) return null;
  return (
    <p className={`mx-4 mt-3 flex min-h-11 items-center gap-2.5 type-row font-normal ${className}`} data-lab-sport-presence>
      <Avatar id={w[0].userId} name={w[0].name} size={30} />
      <span>
        <b className="font-semibold">{w[0].name}</b> is watching {model.home.sports ? w[0].what : `the ${w[0].league?.split("/").pop()?.toUpperCase()}`}
      </span>
    </p>
  );
}

/** Start a game on a show the couch watches with none on it, said small. */
export function gameless(model: HubModel): HubShow | null {
  return model.shows.find((s) => !s.over && s.marks.length > 1 && !model.couch?.games.some((g) => g.seasonId === s.seasonId)) ?? null;
}
export const startOn = (model: HubModel, s: HubShow) => openStartGame({ seasonId: s.seasonId, couchId: model.couch?.id ?? null });

export const showName = (s: HubShow) => shortShow(s.name);
export type { Mark };
export const Foot = ({ children }: { children: ReactNode }) => <div className="mt-8">{children}</div>;
