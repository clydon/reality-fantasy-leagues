"use client";

import { useState } from "react";
import { ChevronRight, X } from "lucide-react";
import { epName, unbroken } from "@/lib/game/show-words";
import { lockTime } from "../clock";
import { likesApi, useAfterCouch, useLikes, useSeasonWaivers, waivers, type Like, type WaiverWeek } from "../data";
import { NavLink, useNav } from "../nav";
import { paths } from "../routes";
import type { ShowData } from "../screens/show-space";
import { useAction } from "../ui/busy";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { openCall } from "./calls";
import { showLabel } from "./react";
import { openPick } from "./replace/open";
import { placesLeft, whenOf } from "./replace/turn";
import { openTrivia } from "./trivia";
import { playsWaivers } from "./waivers";

// If you like (docs/design-round/games-due-spec.md; the user, 2026-12-23: "that includes optional things like waivers. We just don't want things
// to become noise so optional things could maybe be disposable"). What you may do and lose nothing by leaving, in one line under what's due: no
// fill, no colour, no count of its own, never a push. Its × puts it away for that window, on your account, everywhere it's said, with Undo; the
// game's own card has it then, and its Waivers page always does. The next window brings it back; three put away in a row with none used, and it
// stops coming up by itself until you use one (season-waivers.ts `window.away`, likes.ts putAway). A place of yours that's empty is never here:
// that's due.
//
// One line whatever's in it (BACKLOG 869): an optional swap, this week's trivia, the next episode's calls. Two or more, it says how many and
// which, and the tap lists them, each with its own ×. Trivia and calls only for somebody who's done one here, or whose couch has done this one.

/** The optional swaps to say over the games: open now, yours to use, not put away, and nothing due in that game's waivers. */
export const likes = (games: WaiverWeek[]) => games.filter((g) => g.window?.left && !g.window.away && g.closes && g.revealFirst === null && !g.replace.length);

/** The same in a game that replaces as you go: a swap of yours left, nothing of yours to fill, not put away. */
export const swapsNow = (games: WaiverWeek[]) => games.filter((g) => g.turn?.open && g.turn.swaps?.left && !g.turn.swaps.away && !placesLeft(g.turn).length);

/** The line's words: what, how many games when it's more than one, a reason for somebody who uses it, until when. */
export function likeWords(open: WaiverWeek[]): { what: string; why: string | null; until: string } {
  const until = lockTime(Math.min(...open.map((g) => Date.parse(g.closes!))));
  const one = open.length === 1 ? open[0] : null;
  const what = one ? `swap a player in ${one.name}` : `swap a player in ${open.length} games`;
  // Somebody who has swapped before hears what makes it worth a look: who's free with more points than their lowest still in.
  const better = open.flatMap((g) => {
    if (!g.window?.uses) return [];
    const low = g.team.filter((f) => f.out == null).sort((a, b) => a.points - b.points)[0];
    const n = low ? g.free.filter((f) => f.points > low.points).length : 0;
    return low && n ? [{ low, n }] : [];
  })[0];
  return { what, why: better ? `${better.n} free ${better.n === 1 ? "has" : "have"} more points than ${better.low.name.split(" ")[0]}` : null, until };
}

/** Trivia and calls, in the line on their own, among others, and in the list. */
export function likeSays(l: Pick<Like, "kind" | "episode">, words: ShowData["words"]): { what: string; short: string; title: string } {
  const ep = l.episode == null ? null : epName(words, l.episode, "short");
  if (l.kind === "calls") return { what: `call what happens in ${ep}`, short: `${ep} calls`, title: `Call what happens in ${ep}` };
  return ep ? { what: `trivia on ${ep}`, short: `trivia on ${ep}`, title: `Trivia on ${ep}` } : { what: "this week’s trivia", short: "this week’s trivia", title: "This week’s trivia" };
}

/** "a swap, trivia on Ep 5 and your calls". */
const listed = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : xs[0]);
const untilOf = (iso: string | null) => (iso ? `until ${lockTime(Date.parse(iso))}`.replace(/(\d) ([AP]M)/, "$1 $2") : null);

interface Item {
  key: string;
  what: string;
  short: string;
  title: string;
  /** The game it's in, a reason to look, until when. */
  line: (string | null)[];
  href?: string;
  go?: () => void;
  away: (on: boolean) => Promise<unknown>;
}

export function IfYouLike({ show, className = "px-4 pt-2", swapsOnly = false }: { show: ShowData; className?: string; /** On Waivers' own row: its swaps, and nothing else. */ swapsOnly?: boolean }) {
  const seasonId = show.header?.seasonId ?? "";
  const couchId = show.couch?.id ?? null;
  const nav = useNav();
  const plays = playsWaivers(show);
  const wv = useSeasonWaivers(seasonId, couchId, plays);
  const more = !swapsOnly && !!seasonId && show.header?.show.kind !== "sport" && !show.readOnly;
  const lk = useLikes(seasonId, couchId, more);
  const [list, setList] = useState(false);
  // Put away in the list: it stays there, to be put back, till the list closes (a toast over it hid the next one).
  const [gone, setGone] = useState<string[]>([]);
  const after = useAfterCouch();
  const close = () => {
    setList(false);
    if (gone.length) void after().then(() => setGone([]));
  };
  // Drawn once, whole: never one that turns into two as the second read lands.
  if ((plays && wv.isPending) || (more && lk.isPending)) return null;
  const items: Item[] = [];
  const swaps = likes(wv.data?.games ?? []);
  if (swaps.length) {
    const w = likeWords(swaps);
    items.push({
      key: "swap",
      what: w.what,
      short: "a swap",
      title: "Swap a player",
      line: [swaps.length < 3 ? listed(swaps.map((g) => g.name)) : `${swaps.length} games`, w.why, `until ${w.until}`.replace(/(\d) ([AP]M)/, "$1 $2")],
      href: `${paths.showPage(seasonId, "waivers")}${swaps.length === 1 ? `?game=${swaps[0].leagueId}` : ""}`,
      away: (on) => waivers.away(seasonId, swaps.map((g) => ({ leagueId: g.leagueId, periodId: g.period!.id })), on),
    });
  }
  // As you go (replace/): one of yours for somebody free, right here: who goes, then who comes in.
  for (const g of swapsNow(wv.data?.games ?? []))
    items.push({
      key: "swap",
      what: `swap a player in ${g.name}`,
      short: "a swap",
      title: "Swap a player",
      line: [g.name, `until ${whenOf(g.turn!, show.words).until}`.replace(/(\d) ([AP]M)/, "$1 $2")],
      go: () => openPick({ leagueId: g.leagueId, swap: true }),
      away: (on) => waivers.away(seasonId, [{ leagueId: g.leagueId, periodId: `swap:${g.turn!.after}` }], on),
    });
  for (const l of more ? (lk.data?.likes ?? []) : []) {
    // In a game that scores the calls they're its move, and due.
    if (l.kind === "calls" && show.games.some((g) => g.yourRole && g.gameType === "weekly-calls")) continue;
    items.push({
      key: l.what,
      ...likeSays(l, show.words),
      line: [untilOf(l.until)],
      go: () => (l.kind === "calls" ? openCall({ seasonId, couchId, episode: l.episode!, label: showLabel(show), solo: show.solo }) : openTrivia({ seasonId, couchId: show.solo ? null : couchId })),
      away: (on) => likesApi.away(seasonId, l.what, on),
    });
  }
  if (!items.length) return null;
  const one = items.length === 1 ? items[0] : null;
  const body = (
    <>
      <span className="type-small min-w-0 text-pretty text-muted-foreground">
        {one ? "If you like: " : `${items.length} if you like: `}
        <b className="font-semibold text-foreground">{unbroken(one ? one.what : listed(items.map((x) => x.short)))}</b>
        {/* (Its game's in the words already.) */}
        {one && [...(one.key === "swap" ? one.line.slice(1) : one.line)].filter(Boolean).map((x) => unbroken(` · ${x}`))}
      </span>
      <ChevronRight className="ml-1 size-4 flex-none text-muted-foreground" aria-hidden />
    </>
  );
  const line = "nd-press flex min-h-11 min-w-0 flex-1 items-center py-1.5 text-left";
  return (
    <section data-if-you-like={items.length} className={className}>
      <div className="flex items-center">
        {one?.href ? (
          <NavLink href={one.href} className={line}>
            {body}
          </NavLink>
        ) : (
          <button type="button" onClick={() => (one ? one.go!() : setList(true))} className={line}>
            {body}
          </button>
        )}
        <Away items={items} />
      </div>
      <Sheet open={list && items.length > 1} onOpenChange={(o) => !o && close()} title="If you like">
        <div data-like-list className="pb-1">
          {items.map((x) => (
            <div key={x.key} data-like={x.key} className="flex items-center border-t border-border first:border-t-0">
              <button
                type="button"
                onClick={() => {
                  close();
                  if (x.href) nav.push(x.href);
                  else x.go!();
                }}
                className={`nd-press min-h-14 min-w-0 flex-1 py-2.5 text-left ${gone.includes(x.key) ? "text-muted-foreground" : ""}`}
              >
                <b className="type-row flex items-center gap-1 font-bold">
                  <span className="min-w-0 text-pretty">{x.title}</span>
                  <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
                </b>
                <small className="type-small mt-0.5 block text-pretty text-muted-foreground">{x.line.filter(Boolean).join(" · ").replace(/^until/, "Open until")}</small>
              </button>
              {/* Said, not another ×: the sheet's own is right above them. */}
              <PutAway item={x} gone={gone.includes(x.key)} onDone={(on) => setGone((g) => (on ? [...g, x.key] : g.filter((k) => k !== x.key)))} />
            </div>
          ))}
        </div>
      </Sheet>
    </section>
  );
}

/** One of the list's, put away or put back. */
function PutAway({ item, gone, onDone }: { item: Item; gone: boolean; onDone: (on: boolean) => void }) {
  const { state, run } = useAction();
  const put = async () => {
    try {
      await item.away(!gone);
      onDone(!gone);
    } catch (e) {
      toast.quiet((e as Error).message);
    }
  };
  return (
    <button type="button" data-like-away data-gone={gone || undefined} data-busy={state === "busy" || undefined} aria-label={`${gone ? "Put back" : "Put away"}: ${item.title}`} aria-busy={state === "busy" || undefined} onClick={() => void run(put)} className={`nd-press type-small -mr-2 min-h-11 flex-none px-2 font-semibold ${gone ? "text-foreground" : "text-muted-foreground"}`}>
      {gone ? "Put back" : "Put away"}
    </button>
  );
}

/** The ×: this one, or every one the line says, till each one's next. */
function Away({ items }: { items: Item[] }) {
  const after = useAfterCouch();
  const { state, run } = useAction();
  const away = async (on: boolean) => {
    try {
      await Promise.all(items.map((x) => x.away(on)));
      await after();
      if (on) toast("Put away till the next one", { undo: () => void away(false) });
    } catch (e) {
      toast.quiet((e as Error).message);
    }
  };
  return (
    <button type="button" data-like-away data-busy={state === "busy" || undefined} aria-label={items.length > 1 ? "Put these away" : `Put this away: ${items[0].title}`} aria-busy={state === "busy" || undefined} onClick={() => void run(() => away(true))} className="nd-press -mr-3 grid size-11 flex-none place-items-center text-muted-foreground">
      <X className="size-[18px]" aria-hidden />
    </button>
  );
}
