"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, RotateCcw } from "lucide-react";
import { spanName } from "@/lib/game/spans";
import { epName, type ShowWords } from "@/lib/game/show-words";
import { openStartGame } from "../couch/start-game";
import { useSeasonArchive, useStartOptions, type ArchivedGame, type SeasonRecord } from "../data";
import { ordinal } from "../games";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { seasonOver, type ShowData } from "../screens/show-space";
import { Avatar, usePersonColour } from "../ui/bars";
import { PushedPage } from "../ui/page";
import { Btn } from "../ui/parts";
import { season } from "./every/pieces";
import { first } from "./moves";
import { useMe } from "../session";
import { PlaceChip } from "../ui/place-chip";
import { ArtField } from "./tonight/parts";
import { byWords, joins, wonLine } from "./finished-words";
import { nextAfter, onAgain, resultWords, tally, WinnerFaces } from "./whats-on";

// Finished games (docs/design-round/looks-show.md, 8): a season's games as something won, a page pushed over the Games tab. How many you
// won leads, then who on the couch won the rest. Each game sits under the episode it ended with: one that ran longer than an episode is a
// card in its winner's colour (who won, by how much, your place, Play it again where there's something to play it on); an episode's own game
// is a line. A page at a time, as far as you've seen. The words are the game's own (server/season-games.ts archivedOf).

/** An episode named in full on this page: "Episode 8", never "Ep 8". */
const inFull = (w: ShowWords) => ({ ...w, ep: w.episode });
const pts = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString("en-US")} ${n === 1 ? "point" : "points"}`.replace("-", "−");
const dateOf = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : null);
const placeOf = (you: NonNullable<ArchivedGame["you"]>) => `${you.rank.startsWith("T") ? "Tied " : ""}${ordinal(you.place)}`;
/** First for you, alone or shared, in a game somebody won. */
const youWon = (a: ArchivedGame) => !!a.you && a.you.place === 1 && !a.level && !a.nobody;
/** Your number at the end, in the game's own measure: nothing where it isn't won on one (a win on 0 points is won some other way). */
const yours = (a: ArchivedGame) => (a.you && !a.nobody ? (a.yourEnd ?? (a.you.total !== 0 || a.you.place !== 1 ? pts(a.you.total) : null)) : null);
/** What became of it: who won; together, the whole line; nobody else in it, what you ended on. */
const saidOf = (a: ArchivedGame) => a.wonTogether ?? (a.players === 1 && a.you && !a.nobody ? pts(a.you.total) : resultWords(a));
const howOf = (a: ArchivedGame) => (a.wonTogether || a.players === 1 ? null : byWords(a.wonBy));

/** The next page's episodes, from the record (the server pages the same way: 20 games, ending on a whole episode). */
function nextRange(rec: SeasonRecord | undefined, before: number, size = 20): [number, number] | null {
  const left = (rec?.games ?? []).map((g) => g.ended).filter((e) => e < before).sort((a, b) => b - a);
  if (!left.length) return null;
  let n = Math.min(size, left.length);
  while (n < left.length && left[n] === left[n - 1]) n++;
  return [left[0], left[n - 1]];
}

type People = ReturnType<typeof tally>["people"];

/** Who's won how many: you, ringed, among the couch, most first. */
function Winners({ me, wins, people }: { me: { id: string; name: string }; wins: number; people: People }) {
  const all = [{ key: "you", id: me.id, name: "You", bot: false, n: wins, you: true }, ...people.map((p) => ({ key: p.key, id: p.id, name: first(p.name), bot: p.bot, n: p.firsts, you: false }))].sort((a, b) => b.n - a.n || Number(b.you) - Number(a.you) || Number(a.bot) - Number(b.bot));
  return (
    <ul data-archive-winners aria-label="Games won" className="flex flex-wrap gap-x-1 gap-y-3 px-3">
      {all.map((p) => (
        <li key={p.key} data-winner={p.key} aria-label={`${p.name}: ${p.n} won`} className="flex w-[66px] flex-col items-center">
          <span className={p.you ? "rounded-[3px] outline-2 outline-offset-2 outline-foreground" : ""}>
            <Avatar id={p.id} name={p.name} size={44} bot={p.bot} />
          </span>
          <b className={`type-num mt-2.5 text-num-lead ${p.n ? "" : "text-muted-foreground"}`}>{p.n}</b>
          <small className="type-small mt-0.5 max-w-full truncate text-muted-foreground">{p.name}</small>
        </li>
      ))}
    </ul>
  );
}

/** You against one of them: a bar on one scale for everybody (the most games shared is the full width), each count in its part. */
function RecordRow({ p, most }: { p: People[number]; most: number }) {
  const n = p.above + p.level + p.below;
  const part = (k: number) => (k ? `max(22px, ${(k / Math.max(1, n)) * 100}%)` : "0px");
  return (
    <div data-record-person={p.name} className="grid min-h-11 grid-cols-[28px_68px_minmax(0,1fr)] items-center gap-2.5 py-1.5">
      <Avatar id={p.id} name={p.name} size={28} bot={p.bot} />
      <span className="type-row truncate">{first(p.name)}</span>
      <span className="flex h-6" style={{ width: `${(n / most) * 100}%` }} aria-label={`You finished ahead in ${p.above}, level in ${p.level}, ${first(p.name)} ahead in ${p.below}`}>
        {p.above > 0 && <i className="type-num grid h-full place-items-start bg-foreground pl-1.5 text-detail leading-6 text-background" style={{ flex: `1 1 ${part(p.above)}` }}>{p.above}</i>}
        {p.level > 0 && <i className="type-num grid h-full place-items-center bg-input text-detail leading-6 text-foreground" style={{ flex: `1 1 ${part(p.level)}` }}>{p.level}</i>}
        {p.below > 0 && <i className="type-num grid h-full place-items-end bg-edge pr-1.5 text-detail leading-6 text-foreground" style={{ flex: `1 1 ${part(p.below)}` }}>{p.below}</i>}
      </span>
    </div>
  );
}

function Against({ people }: { people: People }) {
  const [open, setOpen] = useState(false);
  const most = Math.max(1, ...people.map((p) => p.above + p.level + p.below));
  return (
    <div className="mt-6 px-4">
      <button type="button" data-record-fold aria-expanded={open} onClick={() => setOpen(!open)} className="nd-press flex min-h-12 w-full items-center gap-2 border-y border-border text-left">
        <span className="type-row min-w-0 flex-1">You against each of them</span>
        <span className="type-small text-muted-foreground">{`${people.length} ${people.length === 1 ? "person" : "people"}`}</span>
        <ChevronDown className={`size-5 flex-none text-muted-foreground transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="pt-2">
          <p className="type-small ml-[116px] flex justify-between text-muted-foreground">
            <span>You ahead</span>
            <span>Them ahead</span>
          </p>
          {[...people]
            .sort((a, b) => Number(a.bot) - Number(b.bot) || b.above + b.level + b.below - (a.above + a.level + a.below) || a.name.localeCompare(b.name))
            .map((p) => (
              <RecordRow key={p.key} p={p} most={most} />
            ))}
        </div>
      )}
    </div>
  );
}

/** Only some kinds of game: one word until it's tapped, and each kind's count. */
function Kinds({ kinds, chosen, onChoose }: { kinds: { kind: string; n: number }[]; chosen: string | null; onChoose: (k: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const all = kinds.reduce((n, k) => n + k.n, 0);
  const chip = (on: boolean) => `nd-press inline-flex h-11 flex-none items-center gap-1.5 rounded-[3px] px-3 text-body-small font-semibold ${on ? "chosen" : "bg-card"}`;
  return (
    <div className="mt-2 px-4">
      <button type="button" data-archive-filter={chosen ?? ""} aria-expanded={open} onClick={() => setOpen(!open)} className="nd-press type-row flex min-h-12 items-center gap-1.5">
        {chosen ?? "All games"}
        <b className="type-num text-num-row text-muted-foreground">{chosen ? kinds.find((k) => k.kind === chosen)?.n : all}</b>
        <ChevronDown className={`size-4 flex-none transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div data-archive-kinds role="radiogroup" aria-label="Show only" className="flex flex-wrap gap-1.5 pb-1">
          <button type="button" role="radio" aria-checked={chosen === null} onClick={() => onChoose(null)} className={chip(chosen === null)}>
            All games <small className="type-num text-num-row text-muted-foreground">{all}</small>
          </button>
          {kinds.map((k) => (
            <button key={k.kind} type="button" role="radio" aria-checked={chosen === k.kind} onClick={() => onChoose(chosen === k.kind ? null : k.kind)} className={chip(chosen === k.kind)}>
              {k.kind} <small className="type-num text-num-row text-muted-foreground">{k.n}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Where a finished game can be played again: the show's next season once this one's over, else the season's next episode while the same
 *  kind of game isn't on already. */
type Again = { seasonId: string; on: string };

/** A game that ran longer than an episode: in its winner's colour, their face the biggest thing on it. */
function WonCard({ a, show, again }: { a: ArchivedGame; show: ShowData; again: Again | null }) {
  const seasonId = show.header?.seasonId ?? "";
  const one = a.winners.length === 1 && !a.nobody && !a.level ? a.winners[0] : null;
  const colour = usePersonColour(one?.id ?? "");
  const won = youWon(a);
  const said = saidOf(a);
  const by = howOf(a);
  const to = a.to ?? a.ended;
  // Its own episodes, where it wasn't the season.
  const span = a.from !== null && a.from > 1 ? spanName(a.from, to, { singular: show.words.ep, plural: `${show.words.ep}s` }) : null;
  return (
    <article
      data-result-row={a.leagueId}
      data-result-won={won ? "you" : undefined}
      className="relative overflow-hidden rounded-[6px] bg-card"
      style={one && !one.bot ? { backgroundImage: `linear-gradient(100deg, color-mix(in oklab, ${colour} 34%, transparent) 0%, transparent 62%)` } : undefined}
    >
      <NavLink href={paths.gamePage(seasonId, a.leagueId)} aria-label={`${a.name}: ${said}${by ? ` ${by}` : ""}. See how it went`} className="nd-press absolute inset-0" />
      <div className="pointer-events-none flex items-center gap-3.5 p-3.5">
        <span className="flex w-[72px] flex-none justify-center">
          <WinnerFaces a={a} size={one ? 72 : a.nobody ? 56 : 44} />
        </span>
        <span className="min-w-0 flex-1">
          {/* One sentence, its news first: "Riley won" "Charter League by 6 points". */}
          <b className="type-section block [overflow-wrap:anywhere] [text-wrap:balance]">{said}</b>
          <span className="type-row mt-1.5 block text-pretty font-normal">
            {a.name}
            {by && (
              <span data-won-by={by}>
                {joins(by) ? " " : ", "}
                {by}
              </span>
            )}
          </span>
          {span && <small className="type-small block text-muted-foreground">{span}</small>}
        </span>
        <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
      </div>
      {(a.you || again) && (
        <div className="pointer-events-none flex min-h-14 items-center gap-2.5 border-t border-foreground/10 py-1.5 pl-3.5 pr-1.5">
          {a.you && !a.nobody && a.players > 1 ? (
            // Where you came, unless the card has just said you won it.
            <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
              {!(won && one) && (
                <span className="type-row">
                  You {won ? "shared" : "came"} <b className={`type-num ml-0.5 text-num ${won ? "text-good" : ""}`}>{won ? "1st" : placeOf(a.you)}</b>
                  <span className="font-normal text-muted-foreground"> of {a.players}</span>
                </span>
              )}
              {yours(a) && <small className="type-small text-muted-foreground">{won && one ? `With ${yours(a)}` : yours(a)}</small>}
            </span>
          ) : (
            <span className="flex-1" />
          )}
          {again && (
            <button
              type="button"
              data-archive-again={a.leagueId}
              aria-label={`Play ${a.name} again ${again.on}`}
              onClick={() => openStartGame({ seasonId: again.seasonId, couchId: show.couch?.id ?? null, again: a.leagueId })}
              className="nd-press type-row pointer-events-auto relative flex h-11 flex-none items-center gap-1.5 rounded-[3px] px-2.5"
            >
              <RotateCcw className="size-4 flex-none" aria-hidden />
              <span className="text-left leading-tight">
                Play it again
                <small className="type-small block font-normal text-muted-foreground">{again.on}</small>
              </span>
            </button>
          )}
        </div>
      )}
    </article>
  );
}

/** A game of one episode: a line, the same facts in the same order. */
function WonLine({ a, seasonId }: { a: ArchivedGame; seasonId: string }) {
  const won = youWon(a);
  return (
    <NavLink href={paths.gamePage(seasonId, a.leagueId)} data-result-row={a.leagueId} data-result-won={won ? "you" : undefined} className="nd-press flex min-h-16 items-center gap-3 border-t border-border py-2 first:border-t-0">
      <span className="flex w-[54px] flex-none">
        <WinnerFaces a={a} size={36} />
      </span>
      <span className="min-w-0 flex-1">
        <b className="type-row block">{wonLine(saidOf(a), howOf(a))}</b>
        <small className="type-small block truncate text-muted-foreground">{a.kind}</small>
      </span>
      {a.you && !a.nobody && a.players > 1 && (
        <span className="flex flex-none flex-col items-end">
          <PlaceChip form={placeOf(a.you)} tone={won ? "good" : "ink"} />
          {yours(a) && <small className="type-small text-muted-foreground">{yours(a)}</small>}
        </span>
      )}
    </NavLink>
  );
}

export function ArchivePage({ show, open, onClose }: { show: ShowData; open: boolean; onClose: () => void }) {
  const me = useMe();
  const h = show.header;
  const seasonId = h?.seasonId ?? "";
  const couchId = show.couch?.id ?? null;
  const [kind, setKind] = useState<string | null>(null);
  const all = useSeasonArchive(seasonId, couchId, null, open && !!seasonId);
  const some = useSeasonArchive(seasonId, couchId, kind, open && !!seasonId);
  // Every game stays where it is until a kind's own are in: nothing blinks out.
  const q = some.data || some.isError ? some : all;
  const over = !!h && (h.status === "completed" || (seasonOver(show) && !show.upNext));
  const next = useStartOptions(seasonId || null, couchId, null, open && over && !show.readOnly).data?.nextSeason ?? null;
  const pages = q.data?.pages ?? [];
  const rec = pages[0]?.record;
  const kinds = all.data?.pages[0]?.kinds ?? [];
  const t = rec ? tally(rec) : null;
  const games = pages.flatMap((p) => p.games);
  const byEp = new Map<number, ArchivedGame[]>();
  for (const g of games) byEp.set(g.ended, [...(byEp.get(g.ended) ?? []), g]);
  const cursor = pages.at(-1)?.next ?? null;
  const range = q.hasNextPage && cursor !== null ? nextRange(rec, cursor) : null;
  const words = inFull(show.words);
  const total = h?.episodeCount ?? null;
  const airedOn = (n: number) => dateOf(show.episodes?.episodes.find((e) => e.number === n)?.airAt);
  const quick = (a: ArchivedGame) => a.from !== null && a.from === (a.to ?? a.ended);
  const againFor = (a: ArchivedGame): Again | null => {
    if (show.readOnly) return null;
    if (next) return { seasonId: next.seasonId, on: `on ${next.label}` };
    const n = over || a.to === null ? null : nextAfter(show, a.to);
    return n === null || onAgain(show, a.kind, a.to as number) ? null : { seasonId, on: `from ${epName(show.words, n, "long")}` };
  };
  // What leads: how many you won; one game alone, who won it; none won, how many there were.
  const lead = !q.data
    ? null
    : !t || !t.played
      ? games.length
        ? `${games.length} finished`
        : "Finished games"
      : t.played === 1 && games[0]
        ? saidOf(games[0])
        : t.firsts && t.people.length
          ? `You won ${t.firsts} of ${t.played}`
          : `${t.played} finished`;
  return (
    <PushedPage
      open={open}
      onClose={onClose}
      title="Finished games"
      back="Games"
      head={
        h ? (
          <ArtField show={show} wash="side" className="flex min-h-[196px] flex-col justify-end px-4 pb-5 pt-16">
            {lead ? (
              <h1 tabIndex={-1} data-archive-lead className="type-title outline-none [text-shadow:0_2px_20px_rgba(0,0,0,.45)] [text-wrap:balance]">
                {lead}
              </h1>
            ) : (
              <span aria-hidden className="block h-[42px] w-[64%] rounded-[3px] bg-white/10" />
            )}
            <p className="type-row mt-2 text-white/85">{lead === "Finished games" ? season(show) : `Finished games · ${season(show)}`}</p>
          </ArtField>
        ) : undefined
      }
    >
      <div data-archive className="pb-16">
        {q.isError ? (
          <div className="px-4 pt-4" data-archive-error>
            <p className="type-body">Your finished games didn&apos;t load.</p>
            <Btn className="mt-3" action={() => q.refetch()}>
              Try again
            </Btn>
          </div>
        ) : !q.data ? (
          <div aria-busy role="status" aria-label="Loading" className="animate-pulse px-4 pt-4 motion-reduce:animate-none">
            <span className="flex gap-6">
              {[0, 1, 2, 3].map((i) => (
                <i key={i} className="size-11 rounded-[3px] bg-card" />
              ))}
            </span>
            <span className="mt-16 block h-36 rounded-[6px] bg-card" />
            <span className="mt-2.5 block h-36 rounded-[6px] bg-card" />
          </div>
        ) : !games.length ? (
          <p data-archive-none className="type-body px-4 pt-4 text-muted-foreground">
            When a game here ends, who won it and by how much is kept here.
          </p>
        ) : (
          <>
            {t && t.played > 0 && t.people.length > 0 && (
              <section data-record={t.firsts} className="pt-4">
                {t.played > 1 && (
                  <>
                    <h2 className="type-label px-4 pb-4 text-muted-foreground">Games won</h2>
                    <Winners me={{ id: me?.id ?? "", name: "You" }} wins={t.firsts} people={t.people} />
                  </>
                )}
              </section>
            )}
            {kinds.length > 1 && (all.data?.pages[0]?.record?.games.length ?? 0) > 5 && <Kinds kinds={kinds} chosen={kind} onChoose={setKind} />}
            {[...byEp].map(([n, list]) => {
              const long = list.filter((a) => !quick(a));
              const short = list.filter(quick);
              return (
                <section key={n} className="mt-6 px-4" data-archive-ep={n}>
                  <h2 className="type-label mb-2 flex items-baseline gap-2 text-muted-foreground">
                    <span>{over && total !== null && n >= total ? "The finale" : epName(words, n, "tag")}</span>
                    <span className="font-semibold normal-case tracking-normal">{airedOn(n)}</span>
                  </h2>
                  <div className="flex flex-col gap-2.5">
                    {long.map((a) => (
                      <WonCard key={a.leagueId} a={a} show={show} again={againFor(a)} />
                    ))}
                    {short.length > 0 && (
                      <div className="rounded-[6px] bg-card px-3.5 py-1">
                        {short.map((a) => (
                          <WonLine key={a.leagueId} a={a} seasonId={seasonId} />
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
            {q.hasNextPage && (
              <div className="px-4 pt-5">
                <button type="button" data-archive-more disabled={q.isFetchingNextPage} onClick={() => q.fetchNextPage()} className="nd-press type-row grid h-12 w-full place-items-center rounded-[4px] bg-card disabled:opacity-60">
                  {q.isFetchingNextPage ? "Loading…" : range ? (range[0] === range[1] ? epName(words, range[0], "tag") : show.words.names ? `${epName(show.words, range[0], "tag")} to ${epName(show.words, range[1], "tag")}` : `${show.words.episodes} ${range[0]} to ${range[1]}`) : "Older games"}
                </button>
              </div>
            )}
            {/* Who won what is the page; how you've done against each of them is after it. */}
            {t && t.played > 0 && t.people.length > 0 && <Against people={t.people} />}
          </>
        )}
      </div>
    </PushedPage>
  );
}
