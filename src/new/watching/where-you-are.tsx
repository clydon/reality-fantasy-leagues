"use client";

// Where everyone is on a season (the user, 2026-12-25, of the drawing: board-lab/where-everyone.tsx on `game-board`), one look with Add to my shows
// (add-it.tsx): the show's own picture for a head, a number an episode with everybody's face on theirs (season-grid.tsx), what the one you're on was, and
// under it the others by name with how far they've got. A tap on a number moves you, and the yellow says what that shows or hides before anything's saved.
// On a season you play there's no going back, and going on is its reveal.
//
// Every way to it is this: where you are on a show's own page (sheets.tsx), the couch's faces there (couch/where-sheet.tsx), and Home's (hub/channels/
// sheets.tsx, with what else Home has for each of them). A hook, as add-it.tsx is: it draws a sheet's own parts, its title, head, what scrolls and its foot.
import { useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { numbersOf, wideOf } from "@/lib/game/adding";
import { calledOf } from "@/lib/game/cast-name.js";
import { epName, isOneNight, nightWords } from "@/lib/game/show-words";
import { namesLine } from "../couch/where";
import { useAiredEpisodes, useOnNow } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { useMe } from "../session";
import { Avatar } from "../ui/bars";
import { Go, GoOn } from "../ui/go";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { whereCap } from "../way-in";
import { HeadArt } from "./add-it";
import { SeasonGrid, TALL_ROWS } from "./season-grid";
import type { WhereTarget } from "./sheets";
import { dayOf, type At } from "./where";
import { useSaveWhere } from "./where-save";
import { farWords, whereChange } from "./where-words";

const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
const NOBODY: At[] = [];

interface Doors {
  onPerson?: (userId: string) => void;
  /** Resolves once it's saved, or not. */
  onSave: (seen: number) => Promise<unknown>;
  /** Plays the results from the next episode of yours through the one tapped. */
  onReveal: (from: number, to: number) => void;
  /** On a season that isn't yours: Add to my shows. None: it isn't offered. */
  onAdd?: () => void;
  /** Under everybody: what else the page that opened it has. */
  under?: ReactNode;
  /** At the foot, till a number's tapped. */
  idle?: ReactNode;
}

/** Where everyone is, as a sheet. `t` null: nothing's drawn, and it's on its way out. */
export function WhereEveryone({ t, onOpenChange, onPerson, onAdd, under, idle }: { t: WhereTarget | null; onOpenChange: (o: boolean) => void } & Pick<Doors, "onPerson" | "onAdd" | "under" | "idle">) {
  const save = useSaveWhere();
  const nav = useNav();
  // The last one asked about, kept while the sheet slides away.
  const [shown, setShown] = useState(t);
  if (t && t !== shown) setShown(t);
  const at = t ?? shown;
  const it = useWhere(at, {
    onPerson,
    onAdd,
    under,
    idle,
    onSave: async (seen) => (await save(at!, seen)) && onOpenChange(false),
    onReveal: (from, to) => {
      onOpenChange(false);
      // (Opened with no show's page under it: Tonight's own reveal.)
      if (at!.openReveal) at!.openReveal(from, { through: to });
      else nav.push(paths.reveal(at!.seasonId, from, true));
    },
  });
  return (
    <Sheet open={!!t} onOpenChange={onOpenChange} title={it?.title ?? "Where everyone is"} hero={it?.hero} foot={it?.foot || undefined}>
      {it?.body}
    </Sheet>
  );
}

function useWhere(t: WhereTarget | null, o: Doors): { title: string; hero: { art: ReactNode; kicker: ReactNode; low: true }; body: ReactNode; foot: ReactNode } | null {
  const me = useMe();
  // Who's watching an episode of it this minute, on the couch.
  const now = useOnNow(t?.couchId ?? null).data?.now;
  // A show that's one night has no number to be on: it's seen or it isn't.
  const night = isOneNight({ episode: t?.episodeWord ?? "" });
  const people = (t?.people ?? NOBODY).map((p): At => {
    const on = now?.find((x) => x.userId === p.userId && x.seasonId === t!.seasonId);
    return on ? { ...p, line: night ? nightWords(0, true) : `Watching ${epName({ episode: t!.episodeWord ?? "Episode", names: t!.names }, on.episode)} now`, now: true } : p;
  });
  const yours = !!t && (t.following || t.plays);
  const start = t ? Math.min(t.seen, whereCap(t.begun ?? t.aired)) : 0;
  // Where you'd be, asked anew of each season, and once it's saved.
  const key = t ? `${t.seasonId}:${start}` : "";
  const [draft, setDraft] = useState({ key: "", seen: 0 });
  const read = useAiredEpisodes(t && !t.episodes && isUuid(t.seasonId) && t.aired !== 0 ? t.seasonId : null);
  if (!t) return null;

  const seen = draft.key === key ? draft.seen : start;
  const go = (n: number) => setDraft({ key, seen: n });
  const aired = t.aired ?? 0;
  // One whose day has begun and nobody has said the hour of can be said to be seen (day-only.js); nobody's behind on it.
  const far = t.plays ? aired : (t.begun ?? aired);
  const word = { episode: t.episodeWord ?? "Episode", ep: t.epWord ?? "Ep", names: t.names };
  const one = (n: number) => epName(word, n, "long");
  const words = { one, many: `${word.episode}s`, named: !!t.names, plays: t.plays, night };
  // As far as a tap may go: on a season you play, from where you are to the last episode whose results are in.
  const last = t.plays ? (t.reveal != null ? (t.revealTo ?? t.reveal) : start) : whereCap(far);
  const [from, to] = !yours ? [1, 0] : t.plays ? (last > start ? [Math.max(1, start), last] : [1, 0]) : [1, last];
  const moved = yours && seen !== start;
  const numbers = night ? null : numbersOf(far, t.total, { least: 1, rows: TALL_ROWS });

  // What the one you're on was: its day, and who left (else its title) only as far as you've seen: one can give an episode away.
  const e = (t.episodes ?? read.data?.episodes)?.find((x) => x.number === seen);
  const outs = seen <= start ? (t.outs?.[seen] ?? []) : [];
  const left = outs.length ? `${outs.map((c) => calledOf(c)).join(" and ")} left` : seen <= start && !t.names ? (e?.title ?? null) : null;
  const was = [t.names?.[seen] ? one(seen) : null, dayOf(e?.airAt)].filter(Boolean).join(", ");
  const moves = to > from || (to === from && to !== start);
  const waits = t.plays && last < aired ? night ? "The results aren’t in yet" : (last + 1 === aired ? `${one(aired)}’s results aren’t in yet` : `Results are in up to ${one(Math.max(1, last))}`) : null;
  const rows = [...people].sort((a, b) => Number(!!b.now) - Number(!!a.now) || b.seen - a.seen);
  const two = rows.some((p) => p.aside);
  // One tap says it, where it's one night: what that shows is on the button.
  const see = night && yours && !start && to > 0 && !moved ? { "data-where-see": true, line: whereChange(0, 1, words) } : null;

  return {
    title: people.length ? "Where everyone is" : "Where you are",
    hero: { art: <HeadArt key={t.seasonId} wide={wideOf({ ours: t.wideUrl, poster: t.artUrl })} id={t.seasonId} poster={t.artUrl} />, kicker: t.label, low: true },
    body: (
      <div data-where-ask data-where-plays={t.plays || undefined} data-where-at={yours ? seen : undefined} className="pt-4">
        {night && yours && far > 0 && (
          <div className="flex min-h-11 items-center justify-between gap-3 text-row">
            <p data-where-was aria-live="polite" className="min-w-0 text-pretty">
              <b className="font-bold">{seen ? "You’ve seen it" : "You haven’t seen it"}</b>
            </p>
            {!t.plays && start > 0 && seen > 0 && (
              <button type="button" data-where-none onClick={() => go(0)} className="nd-press relative flex-none text-body-small font-semibold text-foreground underline underline-offset-[3px] before:absolute before:-inset-x-2 before:-inset-y-3 before:content-['']">
                I haven’t seen it
              </button>
            )}
          </div>
        )}
        {numbers && (
          <>
            <SeasonGrid
              {...numbers}
              tall
              aired={far}
              seen={yours ? seen : 0}
              word={word.episode}
              names={t.names ? Object.fromEntries(Object.keys(t.names).map((n) => [n, one(Number(n))])) : undefined}
              people={people.map((p) => ({ id: p.userId, name: p.name, seen: p.seen }))}
              you={yours ? { id: me.id, name: me.name } : null}
              from={from}
              to={to}
              go={1}
              onSay={go}
            />
            <div className="mt-2.5 flex min-h-6 items-baseline justify-between gap-3 text-body-small font-semibold text-muted-foreground">
              <p data-where-was aria-live="polite" className="min-w-0 text-pretty">
                {!yours ? null : seen ? (
                  <>
                    <b className="font-bold text-foreground">
                      {word.episode} {seen}
                    </b>
                    {was && `, ${was}`}
                    {left && `. ${left}`}
                  </>
                ) : (
                  <b className="font-bold text-foreground">You haven’t started</b>
                )}
              </p>
              {/* The way back to before the first: there's no number for it. */}
              {yours && !t.plays && seen === 1 ? (
                <button type="button" data-where-none onClick={() => go(0)} className="nd-press relative flex-none text-foreground underline underline-offset-[3px] before:absolute before:-inset-x-2 before:-inset-y-3 before:content-['']">
                  Haven’t started
                </button>
              ) : (
                numbers.toCome > 0 && (
                  <span data-to-come className="flex-none">
                    <span className="type-num text-num-row">{numbers.toCome}</span> to come
                  </span>
                )
              )}
            </div>
          </>
        )}
        {rows.length > 0 && (
          <ul className={numbers ? "mt-3 border-t border-border" : night && yours && far > 0 ? "mt-2 border-t border-border" : ""}>
            {rows.map((p) => (
              <li key={p.userId} data-who-row={p.userId} className="flex items-center gap-2 border-b border-border last:border-b-0">
                <Person p={p} aired={night ? far : aired} night={night} two={two} onOpen={o.onPerson && (() => o.onPerson!(p.userId))} />
                {p.aside}
              </li>
            ))}
          </ul>
        )}
        {!!t.quiet?.length && (
          <p data-where-group="quiet" className="type-small mt-3 text-muted-foreground">
            {namesLine(t.quiet.map((n) => n.split(" ")[0]))} {t.quiet.length === 1 ? "plays" : "play"} here too, without saying where they are.
          </p>
        )}
        {o.under}
      </div>
    ),
    foot: moved ? (
      <div data-where-foot>
        {t.plays ? (
          <GoOn onClick={() => o.onReveal(start + 1, seen)} line={whereChange(start, seen, words)} data-where-reveal={seen}>
            I’ve seen {seen - start > 1 ? "them" : "it"}
          </GoOn>
        ) : (
          <Go action={() => o.onSave(seen)} line={whereChange(start, seen, words)} data-where-save>
            {night ? (seen ? "I’ve seen it" : "I haven’t seen it") : seen ? `I’m on ${seen}` : "Not started"}
          </Go>
        )}
      </div>
    ) : !yours ? (
      o.onAdd && (
        <GoOn onClick={o.onAdd} data-where-add>
          Add to my shows
        </GoOn>
      )
    ) : see ? (
      <div data-where-foot className="flex flex-col gap-2">
        {/* (Where watching it is the thing to do, this is the other answer.) */}
        {o.idle ? (
          <Btn wide data-where-see onClick={t.plays ? () => o.onReveal(1, 1) : undefined} action={t.plays ? undefined : () => o.onSave(1)}>
            I’ve seen it
          </Btn>
        ) : t.plays ? (
          <GoOn onClick={() => o.onReveal(1, 1)} {...see}>
            I’ve seen it
          </GoOn>
        ) : (
          <Go action={() => o.onSave(1)} {...see}>
            I’ve seen it
          </Go>
        )}
        {o.idle}
      </div>
    ) : night ? (
      (waits || o.idle) && (
        <>
          {waits && (
            <p data-where-hint className="flex min-h-11 items-center justify-center text-balance text-center text-body-small font-semibold text-muted-foreground">{waits}</p>
          )}
          {o.idle}
        </>
      )
    ) : (
      (moves || waits) && (
        <>
          <p data-where-hint className="flex min-h-11 items-center justify-center text-balance text-center text-body-small font-semibold text-muted-foreground">
            {[!moves ? null : t.plays ? "Seen another? Tap it" : "Somewhere else? Tap the last one you’ve seen", waits].filter(Boolean).join(". ")}
          </p>
          {o.idle}
        </>
      )
    ),
  };
}

/** One of the others: their face, their name, and what they've still to watch, or what they're watching now. `two`: with something to do beside them (Home's
 *  Ask, Leave a note), what's said of them goes under their name. */
function Person({ p, aired, night, two, onOpen }: { p: At; aired: number; night: boolean; two: boolean; onOpen?: () => void }) {
  const far = p.now && p.line ? p.line : [p.away && !night ? `${p.seen ? `On ${p.seen}` : "Not started"} when last here` : farWords(p.seen, aired, night), p.news].filter(Boolean).join(". ");
  const says = <span data-where-far className={`text-body-small font-semibold ${p.now ? "text-good" : "text-muted-foreground"} ${two ? "block" : "flex-none text-right"}`}>{far}</span>;
  const inside = (
    <>
      <Avatar id={p.userId} name={p.name} size={32} />
      <span className="min-w-0 flex-1">
        <b className="block truncate text-row font-bold">{p.name}</b>
        {two && says}
      </span>
      {!two && says}
      {onOpen && !p.aside && <ChevronRight className="-mr-1 size-4 flex-none text-muted-foreground" aria-hidden />}
    </>
  );
  const row = `flex min-w-0 flex-1 items-center gap-3 text-left ${two ? "min-h-[60px]" : "min-h-[50px]"}`;
  return onOpen ? (
    <button type="button" data-where-person={p.name} onClick={onOpen} className={`nd-press ${row}`}>
      {inside}
    </button>
  ) : (
    <div className={row}>{inside}</div>
  );
}
