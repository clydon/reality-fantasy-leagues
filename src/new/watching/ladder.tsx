"use client";

// Where everybody is on a season (docs/design-round/looks-show.md, 4), one look for both sheets that say it (Where you are, watching/sheets.tsx;
// Where everyone is, couch/where-sheet.tsx) and for "Seen up to which?" (show/step-through.tsx): the season strip stood up. An episode a row, in
// its own box (who left, greyed, once you've seen it), what it's called or when it aired, and everybody's face on the one they're up to, yours
// ringed in white. A tap on a row puts you there, your face with it; nothing's saved until the foot says what that does.
import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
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
/** Rows of what you've seen kept in view behind yours; the ones before them are one row, open on a tap. */
const BEHIND = 2;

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
}) {
  const id = useId();
  const aired = s.aired ?? 0;
  const [old, setOld] = useState(false);
  const [who, setWho] = useState<number | null>(null);
  const start = named - BEHIND;
  const folds = from === 1 && start > 2 && !old;
  const first = folds ? start : from;
  const at = (n: number): At[] => [...(you && n === seen ? [{ userId: you.id, name: you.name, you: true, seen }] : []), ...people.filter((p) => Math.min(p.seen, aired) === n)];
  const toAir = s.next && s.next.number > aired ? s.next : null;
  const more = s.total && s.total > aired ? s.total - aired - (toAir ? 1 : 0) : 0;
  const row = (n: number, title: string, line: ReactNode, box: ReactNode, can: boolean) => {
    const here = at(n);
    const mine = n === seen;
    const others = here.filter((p) => !p.you);
    const names = here.length ? namesLine(here.map((p) => (p.you ? "You" : p.name.split(" ")[0])), 3) : null;
    const Row = can ? "button" : "div";
    const faces = <Faces id={id} here={here} />;
    return (
      <div key={n} className="border-t border-border first:border-t-0">
        <div data-ledger-here={mine ? n : undefined} className={`flex items-stretch pr-2 ${mine ? "chosen" : ""}`}>
          <Row
            {...(can ? { type: "button" as const, onClick: () => onChange?.(toggle && mine ? n - 1 : n), "aria-pressed": mine } : {})}
            data-ledger-row={n || undefined}
            data-ledger-seen={n > 0 && n <= seen ? true : undefined}
            className={`flex min-h-[60px] min-w-0 flex-1 items-center gap-3 py-1.5 pl-2 text-left ${can ? "nd-press" : ""}`}
          >
            {box}
            {/* Who's there, then which one it is: the faces are what's looked for. With nobody on it, only which. */}
            <span className="min-w-0 flex-1">
              <b className={`type-row block leading-snug ${names ? "" : "font-normal"} ${n <= seen || names ? "" : "text-foreground/85"}`}>{names ?? title}</b>
              {(names || line) && <small className="type-small block text-pretty text-muted-foreground">{names ? [title, n === aired && n > 0 ? "the latest" : line].filter(Boolean).join(n === aired ? ", " : " · ") : line}</small>}
            </span>
          </Row>
          {here.length > 0 &&
            (onPerson && others.length > 0 ? (
              <button type="button" data-where-group={n} aria-expanded={who === n} aria-label={`${namesLine(here.map((p) => (p.you ? "you" : p.name)), 9)}: see who`} onClick={() => setWho(who === n ? null : n)} className="nd-press flex min-w-11 flex-none items-center justify-end gap-0.5 pl-2">
                {faces}
                <ChevronDown className={`size-4 text-muted-foreground transition-transform motion-reduce:transition-none ${who === n ? "rotate-180" : ""}`} aria-hidden />
              </button>
            ) : (
              <span className="flex flex-none items-center pl-2 pr-1">{faces}</span>
            ))}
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
      {/* Nobody's seen anything yet, or you haven't: a place of its own. */}
      {from === 1 && !folds && (seen === 0 || at(0).length > 0 || (!fixed && old) || (!fixed && named > 0 && named <= BEHIND + 1)) && row(0, "Not started", null, <Box n={null} mine={seen === 0} />, !fixed && !!onChange)}
      {folds && (
        <div className="flex items-stretch pr-2">
          <button type="button" data-ledger-older={first - 1} aria-expanded={false} onClick={() => setOld(true)} className="nd-press flex min-h-[52px] min-w-0 flex-1 items-center gap-3 py-1.5 pl-2 text-left">
            <span className="grid w-11 flex-none place-items-center">
              <ChevronDown className="size-5 rotate-180 text-muted-foreground" aria-hidden />
            </span>
            <span className="type-row min-w-0 flex-1 font-normal text-muted-foreground">{`${s.names ? nameOf(s, 1, "short") : `${s.episodeWord ?? "Episode"}s 1`} to ${s.names ? nameOf(s, first - 1, "short") : first - 1}`}</span>
          </button>
          <span className="flex flex-none items-center pr-1">
            <Faces id={id} here={people.filter((p) => p.seen < first)} />
          </span>
        </div>
      )}
      {Array.from({ length: Math.max(0, aired - first + 1) }, (_, i) => first + i).map((n) => {
        const e = episodes?.find((x) => x.number === n);
        const known = n <= named;
        const title = known ? (e?.title ?? null) : null;
        const outs = known ? (s.outs?.[n] ?? []) : [];
        const day = dayOf(e?.airAt);
        // On a season you play you go on from here, once an episode's results are in.
        const can = !!onChange && (!fixed || (n >= named && n <= upTo && upTo > named));
        return row(
          n,
          nameOf(s, n),
          fixed && n > upTo && n > named ? "Results aren’t in yet" : (title ?? (outs.length ? `${outs.map((c) => calledOf(c)).join(" and ")} left` : day)),
          <Box n={n} mine={n === seen} seen={n <= seen} photo={outs[0]?.photo ?? null} name={outs[0]?.name} />,
          can
        );
      })}
      {(toAir || more > 0) && (
        <div data-ledger-next={toAir?.number} className="flex min-h-[52px] items-center gap-3 border-t border-border py-1.5 pl-2 text-muted-foreground">
          <span className="type-num w-11 flex-none text-center text-num">{toAir?.number ?? ""}</span>
          <span className="min-w-0 flex-1">
            {toAir && <span className="type-row block font-normal">{nameOf(s, toAir.number)}</span>}
            <small className="type-small block">{[toAir ? (dayOf(toAir.airAt) ?? "Date to come") : null, more > 0 ? `${toAir ? "then " : ""}${more} more` : null].filter(Boolean).join(", ")}</small>
          </span>
        </div>
      )}
    </div>
  );
}

/** An episode's box, as the season strip draws it: who left, greyed, its number over their foot; one you haven't seen, its number alone. */
function Box({ n, mine, seen, photo, name }: { n: number | null; mine: boolean; seen?: boolean; photo?: string | null; name?: string }) {
  return (
    <span className={`relative grid h-12 w-11 flex-none place-items-center overflow-hidden rounded-[2px] ${mine ? "shadow-[0_0_0_2px_var(--foreground)]" : ""} ${seen ? "bg-secondary" : "outline-1 -outline-offset-1 outline-edge"}`}>
      {photo && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- the cast's own photos */}
          <img src={photo} alt={name ? `${name} left` : ""} className="absolute inset-0 size-full object-cover object-top opacity-70 grayscale" />
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-3/5 bg-[linear-gradient(180deg,transparent,rgba(8,10,16,.9))]" />
        </>
      )}
      <b className={`type-num relative text-num leading-none ${photo ? "self-end pb-0.5 text-white" : seen ? "" : "text-muted-foreground"}`}>{n ?? "–"}</b>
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
