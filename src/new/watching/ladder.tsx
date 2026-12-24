"use client";

// Where everybody is on a season (docs/design-round/looks-show.md, 4), one look for both sheets that say it (Where you are, watching/sheets.tsx;
// Where everyone is, couch/where-sheet.tsx) and for "Seen up to which?" (show/step-through.tsx): the season strip stood up. An episode a row, the
// latest first, so whoever's caught up leads; in its own box ("Ep 4", over who left, greyed, once you've seen it), then who's there and how many
// they've still to watch, and their faces, yours ringed in white. (Two rounds of cold readers took the big bare numbers for places in a league.) A tap on a
// row puts you there, your face with it; nothing's saved until the foot says what that does.
import { useId, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { calledOf } from "@/lib/game/cast-name.js";
import { epName } from "@/lib/game/show-words";
import { m } from "@/new/ui/motion";
import type { StepEpisode } from "../data";
import { namesLine } from "../couch/where";
import { Avatar } from "../ui/bars";
import type { WhereSeason } from "./where";

/** Somebody on it. */
export interface At {
  userId: string;
  name: string;
  you?: boolean;
  /** The last episode they've seen; 0: not started. */
  seen: number;
  /** Said of them where their row is opened: "Watching Episode 9 now", "Plays Couch Cup". */
  line?: string;
  now?: boolean;
}

const nameOf = (s: Pick<WhereSeason, "episodeWord" | "epWord" | "names">, n: number, form: "long" | "short" = "long") => epName({ episode: s.episodeWord ?? "Episode", ep: s.epWord ?? "Ep", names: s.names }, n, form);
export const dayOf = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) : null);
/** With more than this out, a run of episodes nobody's on is one row, open on a tap. */
const FEW = 6;

export function Ladder({
  s,
  seen,
  named,
  episodes,
  people = [],
  you,
  fixed,
  upTo = Infinity,
  toggle = false,
  onChange,
  onPerson,
  from = 1,
  open = false,
}: {
  s: WhereSeason;
  /** Where your face is now (a draft, until it's saved). */
  seen: number;
  /** Titles and who left only up to here: your saved mark (one can give an episode away). */
  named: number;
  episodes?: StepEpisode[];
  /** Everybody else on it. */
  people?: At[];
  you: { id: string; name: string } | null;
  /** A season you play: you go on, as far as `upTo` (the last whose results are in), and never back. */
  fixed?: boolean;
  upTo?: number;
  /** A tap on the row you're on takes it back one (Seen up to which?). */
  toggle?: boolean;
  onChange?: (n: number) => void;
  /** Opens somebody's own sheet; the faces on a row open who they are. */
  onPerson?: (userId: string) => void;
  /** The first row: Seen up to which? lists only what's out past your mark. */
  from?: number;
  /** Every episode from the start: a show being added, where the one to tap could be any of them. */
  open?: boolean;
}) {
  const id = useId();
  const aired = s.aired ?? 0;
  const [all, setAll] = useState(open);
  const [who, setWho] = useState<number | null>(null);
  const at = (n: number): At[] => [...(you && n === seen ? [{ userId: you.id, name: you.name, you: true, seen }] : []), ...people.filter((p) => Math.min(p.seen, aired) === n)];
  // On a season you play you go on from here, once an episode's results are in.
  const can = (n: number) => !!onChange && (!fixed || (n > 0 && n >= named && n <= upTo && upTo > named));
  // Picking what you've seen since (`from`), the next one leads instead.
  const picking = from > 1;
  const order = Array.from({ length: Math.max(0, aired - from + 1) }, (_, i) => (picking ? from + i : aired - i));
  const stays = (n: number) => all || picking || aired <= FEW || n === seen || n === named || n === named + 1 || at(n).length > 0;
  const rows: { from: number; to: number; run: boolean }[] = [];
  for (const n of order) {
    // One you've seen with nobody on it and nothing to tap (on a season you play there's no going back) is only a line about nobody.
    if (people.length > 0 && !picking && n < named && !can(n) && !at(n).length) continue;
    const last = rows.at(-1);
    if (last?.run && !stays(n)) last.from = n;
    else rows.push({ from: n, to: n, run: !stays(n) });
  }
  const row = (n: number) => {
    const here = at(n);
    const mine = n === seen;
    const others = here.filter((p) => !p.you);
    const names = here.length ? namesLine(here.map((p) => (p.you ? "You" : p.name.split(" ")[0])), 3) : null;
    const e = episodes?.find((x) => x.number === n);
    // A title, or who left, only as far as your saved mark: one can give an episode away.
    const known = n <= named;
    const outs = known ? (s.outs?.[n] ?? []) : [];
    const day = dayOf(e?.airAt);
    // Which one it is in words, past its number: a team's game by name, else its title, who left, or when it aired.
    const which = n === 0 ? "Not started" : ((s.names ? nameOf(s, n) : known ? e?.title : null) ?? (outs.length ? `${outs.map((c) => calledOf(c)).join(" and ")} left` : null) ?? day ?? nameOf(s, n));
    const now = here.find((p) => p.now);
    // As the show's own top says it, of anybody: never "2 behind" (at your own pace nobody's late).
    const far = n === 0 ? null : n >= aired ? "All caught up" : `${aired - n} to watch`;
    const waits = !!fixed && n > upTo && n > named;
    const watching = now?.line ? (here.length === 1 ? now.line : `${now.name.split(" ")[0]} is ${now.line[0].toLowerCase()}${now.line.slice(1)}`) : null;
    const line = !names ? (waits ? "Results aren’t in yet" : which === day || n === 0 ? null : day) : picking || n === 0 ? which : (watching ?? far);
    const opens = !!onPerson && others.length > 0;
    const moves = can(n);
    const flip = () => setWho(who === n ? null : n);
    const faces = <Faces id={id} here={here} />;
    const words = (
      <>
        <Box word={n === 0 ? "–" : s.names ? String(n) : `${s.epWord ?? "Ep"} ${n}`} mine={mine} seen={n <= seen} photo={outs[0]?.photo ?? null} name={outs[0]?.name} />
        {/* Who's there, then how far they've got: the faces are what's looked for. With nobody on it, only which. */}
        <span className="min-w-0 flex-1">
          <b className={`type-row block leading-snug ${names ? "" : "font-normal text-foreground/85"}`}>{names ?? which}</b>
          {line && <small className={`type-small block text-pretty ${names && !picking && watching ? "font-semibold text-good" : "text-muted-foreground"}`}>{line}</small>}
        </span>
      </>
    );
    const chevron = <ChevronDown className={`size-4 flex-none text-muted-foreground transition-transform motion-reduce:transition-none ${who === n ? "rotate-180" : ""}`} aria-hidden />;
    const group = { "data-where-group": n, "aria-expanded": who === n, "aria-label": `${namesLine(here.map((p) => (p.you ? "you" : p.name)), 9)}, ${far ?? "not started"}: see who`, onClick: flip };
    const left = "flex min-h-[60px] min-w-0 flex-1 items-center gap-3 py-1.5 pl-2 text-left";
    return (
      <div key={n} className="border-t border-border first:border-t-0">
        <div data-ledger-here={mine ? n : undefined} className={`flex items-stretch pr-2 ${mine ? "chosen" : ""}`}>
          {!moves && opens ? (
            // Nowhere to move to: the whole row says who's there.
            <button type="button" data-ledger-row={n || undefined} data-ledger-seen={n > 0 && n <= seen ? true : undefined} {...group} className={`nd-press ${left}`}>
              {words}
              <span className="flex flex-none items-center gap-1">
                {faces}
                {chevron}
              </span>
            </button>
          ) : (
            <>
              {moves ? (
                <button type="button" data-ledger-row={n || undefined} data-ledger-seen={n > 0 && n <= seen ? true : undefined} aria-pressed={mine} onClick={() => onChange?.(toggle && mine ? n - 1 : n)} className={`nd-press ${left}`}>
                  {words}
                </button>
              ) : (
                <div data-ledger-row={n || undefined} data-ledger-seen={n > 0 && n <= seen ? true : undefined} className={left}>
                  {words}
                </div>
              )}
              {opens ? (
                <button type="button" {...group} className="nd-press flex min-w-11 flex-none items-center justify-end gap-1 pl-2">
                  {faces}
                  {chevron}
                </button>
              ) : (
                here.length > 0 && <span className="flex flex-none items-center pl-2 pr-1">{faces}</span>
              )}
            </>
          )}
        </div>
        {who === n && onPerson && (
          <ul className="pb-2 pl-2">
            {others.map((p) => (
              <li key={p.userId}>
                <button type="button" data-where-person={p.name} onClick={() => onPerson(p.userId)} className="nd-press flex min-h-[52px] w-full items-center gap-3 py-1.5 text-left">
                  <Avatar id={p.userId} name={p.name} size={34} />
                  <span className="min-w-0 flex-1">
                    <b className="type-row block">{p.name}</b>
                    {p.line && <small className={`type-small block ${p.now ? "font-semibold text-good" : "text-muted-foreground"}`}>{p.line}</small>}
                  </span>
                  <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };
  return (
    <div data-ledger className="relative max-h-[min(56dvh,520px)] overflow-y-auto overscroll-contain">
      {rows.map((r) =>
        r.run && r.from < r.to ? (
          <button key={`run-${r.to}`} type="button" data-ledger-older={r.from} aria-expanded={false} onClick={() => setAll(true)} className="nd-press flex min-h-11 w-full items-center gap-3 border-t border-border py-1.5 pl-2 text-left text-muted-foreground first:border-t-0">
            <span className="grid w-12 flex-none place-items-center">
              <ChevronDown className="size-4" aria-hidden />
            </span>
            <span className="type-small">{s.names ? `${nameOf(s, r.from, "short")} to ${nameOf(s, r.to, "short")}` : `${s.episodeWord ?? "Episode"}s ${r.from} to ${r.to}`}</span>
          </button>
        ) : (
          row(r.to)
        )
      )}
      {/* Nobody's seen anything yet, or you haven't: a place of its own. */}
      {!picking && (seen === 0 || at(0).length > 0 || (!fixed && !!onChange && (all || aired <= FEW))) && row(0)}
    </div>
  );
}

/** An episode's box, as the season strip draws it: who left, greyed, "Ep 8" over their foot; one you haven't seen, its name alone. */
function Box({ word, mine, seen, photo, name }: { word: string; mine: boolean; seen?: boolean; photo?: string | null; name?: string }) {
  return (
    <span className={`relative grid size-12 flex-none place-items-center overflow-hidden rounded-[2px] ${mine ? "shadow-[0_0_0_2px_var(--foreground)]" : ""} ${seen ? "bg-secondary" : "outline-1 -outline-offset-1 outline-edge"}`}>
      {photo && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- the cast's own photos */}
          <img src={photo} alt={name ? `${name} left` : ""} className="absolute inset-0 size-full object-cover object-top opacity-70 grayscale" />
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-3/5 bg-[linear-gradient(180deg,transparent,rgba(8,10,16,.9))]" />
        </>
      )}
      <b className={`type-caption relative text-row leading-none ${photo ? "self-end pb-1 text-white" : seen ? "" : "text-muted-foreground"}`}>{word}</b>
    </span>
  );
}

/** Who's on a row: you first and ringed in white, your face going with you as you move; three, or two and how many more. */
function Faces({ id, here }: { id: string; here: At[] }) {
  if (!here.length) return null;
  const shown = here.length > 3 ? here.slice(0, 2) : here;
  return (
    <span className="flex items-center" aria-hidden>
      {shown.map((p, i) => {
        const face = <Avatar id={p.userId} name={p.name} size={28} />;
        const cls = `relative block rounded-[3px] ${p.you ? "z-[3] shadow-[0_0_0_2px_var(--foreground)]" : "shadow-[0_0_0_2px_var(--card)]"} ${i ? "-ml-1" : ""}`;
        return p.you ? (
          <m.span key={p.userId} layoutId={`where-${id}`} transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }} className={cls}>
            {face}
          </m.span>
        ) : (
          <span key={p.userId} className={cls}>
            {face}
          </span>
        );
      })}
      {here.length > shown.length && <b className="type-num ml-1.5 text-num-row text-muted-foreground">+{here.length - shown.length}</b>}
    </span>
  );
}
