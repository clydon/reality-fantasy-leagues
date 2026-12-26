"use client";

// What Castaways' Stats is drawn with (docs/PLAN-every-stat.md; the design: docs/design-round/every-stat.md): a face, a few faces, a page's
// own top with Back named for where you were, a row that goes somewhere; and what a page remembers while the app is open.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { called } from "@/lib/game/cast-name.js";
import type { Book, Person } from "@/lib/stats/every";
import type { ShowData } from "../../screens/show-space";
import { useCameFromAddress, useNav } from "../../nav";
import { isShowTab, paths } from "../../routes";
import { FitLine } from "../../ui/fit-line";
import { tabLabel } from "../../ui/show-bar";
import { seasonTail } from "@/lib/game/season-name.js";

/** What every page of it reads. */
export interface Ctx {
  seasonId: string;
  couchId: string | null;
  show: ShowData;
  book: Book;
  /** You've seen the season's last episode. */
  complete: boolean;
  /** What the season calls someone ("Kilby"). */
  call: (name: string) => string;
  /** "Ep", "Episode": the show's own words. */
  ep: string;
  episode: string;
}
export const press = "nd-press text-left";

export const season = (show: ShowData) => `${show.header!.show.name.replace(/^ZT\s+/, "")}${seasonTail(show.header!)}`;

// ---------- colour ----------

/** The app's green in five steps by lightness (validated as an ordered ramp on the night ground), each with the ink that reads on it. */
export const RAMP = ["#1d5a45", "#237458", "#2f9b75", "#39b98a", "#4fdba6"];
export const INK = ["#f3f6fb", "#f3f6fb", "#04130d", "#04130d", "#04130d"];
/** A night whose answer isn't in yet: grey, never a zero. */
export const UNKNOWN = "color-mix(in oklab, var(--muted-foreground) 26%, transparent)";
export const MISS = "inset 0 0 0 1.5px var(--edge)";

// ---------- faces ----------

/** Someone's photo, and nothing on it. `gone`: they've gone home and others are still in. `wide`: it fills the place it's in. */
export function Pic({ p, size, wide, gone, className = "", style }: { p: Person | undefined; size?: number; wide?: boolean; gone?: boolean; className?: string; style?: CSSProperties }) {
  return (
    <span className={`block overflow-hidden bg-secondary ${wide ? "absolute" : "relative flex-none rounded-[2px]"} ${className}`} style={{ ...(size ? { width: size, height: size } : {}), ...style }}>
      {p?.photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- the cast's own photos
        <img src={p.photo} alt="" className={`size-full object-cover ${wide ? "" : "object-top"} ${gone ? "opacity-70 grayscale" : ""}`} />
      ) : (
        <span className="type-caption grid size-full place-items-center text-muted-foreground">{p?.first.slice(0, 1)}</span>
      )}
    </span>
  );
}

/** A few faces overlapped. `on`: the ground they're on, for the ring between them. */
export function FaceRow({ people, size = 28, max = 5, on = "var(--background)", grey }: { people: Person[]; size?: number; max?: number; on?: string; grey?: boolean }) {
  return (
    <span className="flex flex-none items-center" aria-hidden>
      {people.slice(0, max).map((p, i) => (
        <span key={p.name} className="relative rounded-[2px]" style={{ marginLeft: i ? -size * 0.26 : 0, boxShadow: `0 0 0 2px ${on}`, zIndex: max - i }}>
          <Pic p={p} size={size} gone={grey ?? p.grey} />
        </span>
      ))}
    </span>
  );
}

// ---------- a page's top, and its rows ----------

/** The hub's pages a stat is opened from, by their name there (hub/couch-pages.tsx PAGES). */
const HUB_PAGES: Record<string, string> = { numbers: "By the numbers", previously: "Previously on" };
/** What the page behind this one is called, by its address: "Votes survived", "Devin", "Episodes", "By the numbers". The Episodes tab's Back says
 *  it too (record/header.tsx). */
export function nameOf(address: string | null, seasonId: string, show: ShowData, book: Book | null): string {
  const [path, query] = (address ?? "").split("?");
  const p = path.split("/").filter(Boolean).map(decodeURIComponent);
  if (p[0] === "home") return HUB_PAGES[new URLSearchParams(query).get("page") ?? ""] ?? "Home";
  if (p[0] !== "show" || p[1] !== seasonId) return "Stats";
  if (p[2] === "cast") {
    // Named by the read this page is waiting for.
    if (p[3] && !book) return "Back";
    const call = (name: string) => book?.who.get(name)?.first ?? called(name);
    if (p[3] === "stats" && p[4]) return book?.statOf(p[4])?.label ?? "Stats";
    if (p[3] === "people" && p[4]) return p[6] ? `${call(p[4])} and ${call(p[6])}` : call(p[4]);
    if (p[3] === "table") return "The table";
    return readView() === "faces" ? "Faces" : "Stats";
  }
  if (p[2] === "game") return show.games.find((g) => g.leagueId === p[3])?.name ?? "Games";
  return isShowTab(p[2] ?? "") ? tabLabel(p[2] as "games", { episodes: show.words.episodesTab, cast: show.words.peopleTab }) : "Stats";
}

/** Back's words beside its arrow, whole: a smaller size, then two lines ("Johnny Bananas and Cara Maria", "Most votes survived in a night"). */
export const BackName = ({ children }: { children: string }) => (
  <span className="min-w-0 text-left">
    <FitLine two sizes={[15, 14, 13, 12]}>
      {children}
    </FitLine>
  </span>
);

/** The bar of a page inside the tab: Back, by the name of where you were, and the show. There while the page's read is still out. */
/** Set where one of these stands over a game or a card, as a sheet's own level (game-sheets.tsx, "two" and "stat"), and isn't a page somebody's gone to: its doors
 *  open more levels, and the sheet has the way back (the user, 2026-12-26: Back from two side by side went past where they'd asked for it). */
export const OverContext = createContext<{ stat: (key: string) => void; swapStat: (key: string) => void; two: (a: string, b: string) => void; /** Whose row a stat was opened from. */ who?: string } | null>(null);

export function SubBar({ ctx: { seasonId, show, book = null } }: { ctx: Pick<Ctx, "seasonId" | "show"> & { book?: Book | null } }) {
  const over = useContext(OverContext);
  const nav = useNav();
  const address = useCameFromAddress();
  const from = address?.split("?")[0] ?? null;
  // Anywhere of this show, or the hub: that's where Back goes. From a link, or nowhere this visit knows: Stats.
  const known = !!from && (from === paths.home || from.startsWith(`/show/${seasonId}/`));
  if (over) return null;
  return (
    <div className="sticky top-0 z-30 flex h-[calc(52px+env(safe-area-inset-top,0px))] items-center gap-1 border-b border-border bg-background px-1.5 pt-[env(safe-area-inset-top,0px)]">
      <button type="button" data-back onClick={() => nav.back(paths.castStats(seasonId), (p) => known && p === from)} className="nd-press flex h-11 min-w-0 max-w-[66%] flex-none items-center gap-0.5 rounded-[3px] pl-1 pr-2.5 text-row font-semibold">
        <ChevronLeft className="size-5 flex-none" aria-hidden />
        <BackName>{known ? nameOf(address, seasonId, show, book) : "Stats"}</BackName>
      </button>
      <span className="type-small min-w-0 flex-1 truncate pr-2.5 text-right text-muted-foreground">{show.header ? season(show) : ""}</span>
    </div>
  );
}

/** A row that goes somewhere else. */
export function Door({ icon: Icon, attr, onClick, line, children, className = "" }: { icon: LucideIcon; attr: string; onClick: () => void; line?: string; children: ReactNode; className?: string }) {
  return (
    <button type="button" data-door={attr} onClick={onClick} className={`${press} flex min-h-[56px] w-full items-center gap-3 border-b border-border py-2 ${className}`}>
      <Icon className="size-5 flex-none text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="type-row block">{children}</span>
        {line && <span className="type-small block truncate text-muted-foreground">{line}</span>}
      </span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

// ---------- what a page remembers ----------

/** Where you are on one page, kept while the app is open, so Back finds it as you left it. */
export interface Seat {
  by?: "totals" | "episode";
  who?: "all" | "in";
  span?: [number, number];
  /** Someone's sheet on this stat, on a night (null: their latest or biggest). */
  /** The table's column, the search on the way in, Faces or Stats. */
  sort?: string;
  q?: string;
  side?: CastView;
}
const seats = new Map<string, Seat>();
const listeners = new Set<() => void>();
const NOWHERE: Seat = {};
const keepSeat = (key: string, next: Partial<Seat>, start: Seat = NOWHERE) => {
  seats.set(key, { ...(seats.get(key) ?? start), ...next });
  listeners.forEach((l) => l());
};
/** This address's own memory, and changing it. `start`: what a first visit begins with. */
export function useSeat(key: string, start: Seat = NOWHERE): [Seat, (next: Partial<Seat>) => void] {
  const kept = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => seats.get(key),
    () => undefined
  );
  const seat = kept ?? start;
  return [seat, (next) => keepSeat(key, next, start)];
}
/** This page's address with what it was asked, as one key. */
export const useSeatKey = (path: string) => `${path}?${useSearchParams()}`;

// Conveniences of this phone: Faces or Stats, Totals or By episode, the stats you opened last. Never needed: storage can be blocked.
const VIEW = "gys_cast_view";
const BY = "gys_stat_by";
const LATELY = "gys_stats_lately";
const stored = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const store = (key: string, v: string) => {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* storage blocked: it just won't be remembered */
  }
};
export type CastView = "faces" | "stats";
export const readView = (): CastView => (stored(VIEW) === "stats" ? "stats" : "faces");
export const keepView = (v: CastView) => store(VIEW, v);
/** Castaways on its Stats side, from anywhere in the app (a link from outside says ?view=stats): the side kept on the phone, and the one this
 *  visit left the tab on. */
export function useOpenStats(): (seasonId: string) => void {
  const nav = useNav();
  return (seasonId) => {
    keepView("stats");
    keepSeat(sideKey(seasonId), { side: "stats" });
    nav.push(paths.show(seasonId, "cast"));
  };
}
/** Which side of Castaways it's on, for the page and its top alike: a link's ?view=, else the last one used on this phone, which is read on the
 *  phone (the server's render shows Faces). A link's side holds until you turn it yourself: Back to here finds the side you left. */
export function useCastView(seasonId: string): [CastView, (v: CastView) => void] {
  const asked = useSearchParams().get("view");
  const [seat, setSeat] = useSeat(sideKey(seasonId, asked));
  const kept = useSyncExternalStore(() => () => {}, readView, () => "faces" as CastView);
  return [
    seat.side ?? (asked === "stats" || asked === "faces" ? asked : kept),
    (v) => {
      setSeat({ side: v });
      keepView(v);
    },
  ];
}
/** Where the tab's side is remembered, by what its link asked for. */
export const sideKey = (seasonId: string, asked: string | null = null) => `${seasonId}:side:${asked}`;
export const readBy = (): "totals" | "episode" => (stored(BY) === "episode" ? "episode" : "totals");
export const keepBy = (v: "totals" | "episode") => store(BY, v);
export const readLately = (seasonId: string): string => stored(`${LATELY}:${seasonId}`) ?? "";
/** Keeps a stat as the last one opened on this season (the latest first, a few). */
export const keepLately = (seasonId: string, key: string) => store(`${LATELY}:${seasonId}`, [key, ...readLately(seasonId).split(" ").filter((k) => k && k !== key)].slice(0, 6).join(" "));

// ---------- measuring ----------

export { useWidth } from "../../ui/use-width";
/** A table's rows gliding to their new places when what it's sorted by changes (the app's restack, 420 ms), whatever order they were in. */
export function useGlide(sortedBy: string | undefined) {
  const box = useRef<HTMLTableSectionElement>(null);
  const was = useRef<Map<Element, number> | null>(null);
  const last = useRef(sortedBy);
  useLayoutEffect(() => {
    const rows = [...(box.current?.children ?? [])] as HTMLElement[];
    const now = new Map<Element, number>(rows.map((r) => [r, r.offsetTop]));
    if (last.current !== sortedBy && was.current && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      for (const r of rows) {
        const by = (was.current.get(r) ?? now.get(r)!) - now.get(r)!;
        if (by) r.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.16,1,.3,1)" });
      }
    was.current = now;
    last.current = sortedBy;
  });
  return box;
}
/** Brings a row to the middle once, as the page opens on it. */
export function useBring(on: boolean) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!on) return;
    // After the page's own scroll to the top.
    const t = setTimeout(() => ref.current?.scrollIntoView({ block: "center" }), 80);
    return () => clearTimeout(t);
  }, [on]);
  return ref;
}
