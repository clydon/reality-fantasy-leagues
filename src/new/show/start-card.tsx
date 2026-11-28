"use client";

import { useState } from "react";
import { Lock, Plus } from "lucide-react";
import { epName } from "@/lib/game/show-words";
import { runtimeText, watcherAt } from "@/lib/game/watch-along";
import { useWatchCard, type GameView } from "../data";
import { airTime, dayDiff } from "../clock";
import { openCouchSheet } from "../couch/couch-sheets";
import { knownMark } from "../couch/where";
import { useNav } from "../nav";
import { paths } from "../routes";
import { openWhere, type ShowData } from "../screens/show-space";
import { Avatar, useNow } from "../ui/bars";
import { bingoEpisode, openBingo } from "./bingo";
import { isRequired, openMoves } from "./moves";
import { placeOf } from "./night";
import { paceReveal } from "./pace-plate";
import { useOpenReveal } from "./reveal";
import { showLabel } from "./react";
import { StepGuard } from "./step-through";
import { nightGroups, type NightFace, type NightGroup } from "./strip-night";
import { upNextEpisode } from "./up-next";
import { useOpenWatch } from "./watch-along";
import { Face } from "./parts";
import { GAME_NAMES } from "@/lib/server/league-season";

// Tonight's way in (Round 2k: .impeccable/mocks/casual-r2g/ways.part.js tonight2, frames n-tonight, n-early-tonight, o-behind1,
// o-behind3, o-upto; decisions.md 2026-11-28 "The ways in and the end of the episode use the live view's look" and "Catching up
// has a results-only way"). On a night that has an episode for you (about to air, on now, or out and not seen) Tonight leads with
// the episode and one yellow Start watching (Catch up when you're several behind), who on the couch is on it, then your games
// tonight: each named as its card names it, with what you've picked, a lock only where picks lock, and where you stand going in.
// It takes the place of the progress control and the strip's night plate on Tonight; any other time (caught up, nothing on yet, a
// season at your own pace, a sport) Tonight is as it was.

/** How long before airtime the card says Watch live (n-early-tonight: "Airs at 8:00 PM · in 5 min"). */
const EARLY_MS = 60 * 60_000;

export interface StartSit {
  kind: "early" | "live" | "one" | "several";
  /** The episode Start watching (or Catch up) opens. */
  n: number;
  /** The last one you've seen. */
  seen: number;
  /** What's aired (counting one on now). */
  latest: number;
}

/** The night's way in, or null (Tonight as it was). Pure but for the clock. */
export function startSituation(show: ShowData, now: number): StartSit | null {
  if (show.readOnly || !show.header || show.header.show.kind === "sport") return null;
  if (!show.following && !show.plays) return null;
  // At your own pace (a streaming drop, own-pace games): the control's reveal is the way through it.
  if (show.ownPace || show.dropAt != null || paceReveal(show)) return null;
  const seen = knownMark(show);
  if (seen == null) return null;
  const up = show.upNext;
  const latest = show.latestAired;
  if (up?.live) {
    if (seen >= up.number) return null;
    return seen === up.number - 1 ? { kind: "live", n: up.number, seen, latest } : { kind: "several", n: seen + 1, seen, latest };
  }
  if (seen < latest) return seen === latest - 1 ? { kind: "one", n: latest, seen, latest } : { kind: "several", n: seen + 1, seen, latest };
  const t = up?.airAt ? Date.parse(up.airAt) : null;
  if (up && t != null && now >= t - EARLY_MS && now < t + EARLY_MS) return { kind: "early", n: up.number, seen, latest };
  return null;
}

/** The situation, the clock read once a minute (the early card comes an hour before airtime). */
export function useStartSituation(show: ShowData): StartSit | null {
  const now = useNow(false);
  return startSituation(show, now);
}

/** "Season 51 · you're up to Episode 5": the tall bar's line under the name while the card leads (its door: Where you are). */
export function SeasonLine({ show, sit }: { show: ShowData; sit: StartSit }) {
  const openReveal = useOpenReveal();
  const n = show.header?.seasonNumber;
  return (
    <>
      {n ? `Season ${n} · ` : ""}
      <button type="button" data-start-mark onClick={() => openWhere(show, openReveal)} className="nd-press font-[inherit]">
        {sit.seen > 0 ? `you're up to ${epName(show.words, sit.seen)}` : "not started yet"}
      </button>
    </>
  );
}

const hourOf = (t: number) => new Date(t).toLocaleString("en-US", { hour: "numeric", minute: "2-digit" });
const dayOf = (t: number) => new Date(t).toLocaleString("en-US", { weekday: "short" });

/** When it aired, calmly: "Aired tonight at 8:00 PM", "Aired last night", "Aired Wed". */
function airedWords(t: number, now: number): string {
  const d = dayDiff(t, now);
  if (d === 0) return `Aired ${new Date(t).getHours() >= 17 ? "tonight" : "today"} at ${hourOf(t)}`;
  if (d === -1) return new Date(t).getHours() >= 17 ? "Aired last night" : "Aired yesterday";
  if (d >= -6) return `Aired ${dayOf(t)}`;
  return `Aired ${new Date(t).toLocaleString("en-US", { month: "short", day: "numeric" })}`;
}

/** The card and your games under it. */
export function StartCard({ show, sit }: { show: ShowData; sit: StartSit }) {
  const header = show.header!;
  const couchId = show.couch?.id ?? null;
  const card = useWatchCard(header.seasonId, couchId, true);
  const openWatch = useOpenWatch();
  const openReveal = useOpenReveal();
  const up = show.upNext;
  const t = (card.data?.episode === sit.n ? card.data.airAt : null) ?? (up?.number === sit.n ? up.airAt : null);
  const air = t ? Date.parse(t) : null;
  const now = useNow(sit.kind === "early");
  // Already watched it? Seen some already? The app's one at a time (step-through.tsx), when there's a reveal or a recap to show.
  const action = upNextEpisode(show);
  const [guard, setGuard] = useState<"one" | "pick" | null>(null);
  const behind = sit.seen < sit.latest - (up?.live ? 1 : 0);
  const left = sit.latest - sit.seen;
  const kicker =
    sit.kind === "live"
      ? `Airs now${air != null ? ` · ${hourOf(air)}` : ""}`
      : sit.kind === "early"
        ? air != null
          ? `Airs at ${hourOf(air)} · ${air > now ? `in ${Math.max(1, Math.ceil((air - now) / 60_000))} min` : "any minute"}`
          : "Airs soon"
        : sit.kind === "one"
          ? air != null
            ? airedWords(air, now)
            : "Out now"
          : `${left} behind${up ? ` · ${epName(show.words, up.number)} ${up.live ? "on now" : up.airAt ? `airs ${dayOf(Date.parse(up.airAt))}` : "next"}` : ""}`;
  const go = sit.kind === "several" ? "Catch up" : sit.kind === "early" ? "Watch live" : "Start watching";
  // A show you only watch has recaps, not results: the question alone.
  const alt = !action || !behind ? null : sit.kind === "several" ? `Watched some already?${action.play ? " Show results" : ""}` : sit.kind === "one" ? `Already watched it?${action.play ? " Show the results" : ""}` : null;
  return (
    <>
      <section data-start-card={sit.kind} className="mx-4 mt-3 rounded-[10px] bg-card px-4 pb-3 pt-3.5">
        <p className="flex items-center gap-1.5 text-[12px] font-extrabold uppercase tracking-[.08em] text-muted-foreground">
          {sit.kind === "live" && <i className="size-2 flex-none animate-pulse rounded-full bg-live" aria-hidden />}
          {kicker}
        </p>
        <h2 className="type-caption mt-1 text-[40px] leading-[.9]">{epName(show.words, sit.n)}</h2>
        {sit.kind === "several" && <EpisodeDots from={sit.n} to={sit.latest} />}
        <button
          type="button"
          data-start-go={sit.n}
          onClick={() => openWatch(sit.n)}
          className="nd-press mt-3 flex h-14 w-full items-center gap-2.5 rounded-[10px] bg-chyron px-4 text-chyron-foreground"
        >
          <span className="grid size-[30px] flex-none place-items-center rounded-full bg-chyron-foreground text-chyron">
            <svg viewBox="0 0 24 24" className="ml-0.5 size-[15px] fill-current" aria-hidden>
              <path d="M7 4.5v15l12.5-7.5z" />
            </svg>
          </span>
          <span className="type-caption whitespace-nowrap text-[24px]">{go}</span>
          {sit.kind === "early" && air != null && <small className="ml-auto whitespace-nowrap text-[13px] font-semibold">Score it opens at {hourOf(air).replace(/\s?[AP]M$/, "")}</small>}
        </button>
        {alt && (
          <button
            type="button"
            data-start-alt={sit.kind}
            onClick={() => setGuard(sit.kind === "several" ? "pick" : "one")}
            className="nd-press mt-2 h-10 w-full rounded-[10px] text-[14.5px] font-bold outline-1 -outline-offset-1 outline-border"
          >
            {alt}
          </button>
        )}
        <Watchers show={show} sit={sit} />
      </section>
      <YourGames show={show} sit={sit} air={air} />
      {action && behind && (
        <StepGuard
          open={guard != null}
          onOpenChange={(o) => !o && setGuard(null)}
          show={show}
          seasonId={header.seasonId}
          seen={sit.seen}
          latest={up?.live ? sit.latest - 1 : sit.latest}
          play={action.play}
          onReveal={openReveal}
          picker={guard === "pick"}
        />
      )}
    </>
  );
}

/** o-behind3's dots: the episodes to go, the next one lit; a long run shows its first few and how many more. */
function EpisodeDots({ from, to }: { from: number; to: number }) {
  const n = to - from + 1;
  const shown = Math.min(n, n > 5 ? 4 : 5);
  return (
    <p data-start-dots className="mt-2.5 flex items-center gap-1.5 text-[13px] text-muted-foreground">
      {Array.from({ length: shown }, (_, i) => (
        <b key={i} className={`grid size-7 place-items-center rounded-full text-[13px] ${i ? "bg-secondary text-foreground" : "bg-foreground text-background"}`}>
          {from + i}
        </b>
      ))}
      {n > shown && <b className="text-[13px] text-foreground">+{n - shown}</b>}
      <span className="ml-1">{n} to go, at your pace</span>
    </p>
  );
}

/** Who on the couch is on it ("Riley watching live", "Riley 12:40 in"), then who's seen it already; a tap: Where everyone is. */
function Watchers({ show, sit }: { show: ShowData; sit: StartSit }) {
  const header = show.header!;
  const couchId = show.couch?.id ?? null;
  const card = useWatchCard(header.seasonId, couchId, !show.solo);
  const openReveal = useOpenReveal();
  const now = useNow(false);
  // Catching up, who's seen an old episode isn't news (o-behind3 has no line).
  if (show.solo || sit.kind === "several") return null;
  const on = (card.data?.now ?? [])
    .filter((w) => w.episode === sit.n)
    // Before airtime someone in it is waiting with you (n-early-tonight: "Riley is in").
    .map((w) => ({ id: w.userId, name: w.name, what: sit.kind === "early" ? "is in" : w.mode === "live" ? "watching live" : `${runtimeText(watcherAt(w, Math.max(0, now - card.dataUpdatedAt)))} in` }));
  const onIds = new Set(on.map((w) => w.id));
  const seen = (show.people ?? []).filter((p) => p.seen != null && p.seen >= sit.n && !onIds.has(p.userId)).map((p) => ({ id: p.userId, name: p.name, what: "watched it" }));
  // Who's on it live leads (n-tonight), then who's on at their own clock, then who's seen it.
  const all = [...on.filter((w) => w.what === "watching live"), ...on.filter((w) => w.what !== "watching live"), ...seen];
  if (!all.length) return null;
  const shown = all.slice(0, 2);
  const more = all.length - shown.length;
  const open = () => (couchId ? openCouchSheet({ kind: "where", couchId, seasonId: header.seasonId }) : openWhere(show, openReveal));
  return (
    <button type="button" data-start-watchers onClick={open} className="nd-press mt-2.5 flex min-h-8 w-full items-center gap-2 text-left text-[13.5px] text-muted-foreground">
      <span className="flex flex-none">
        {shown.map((w, i) => (
          <span key={w.id} className={i ? "-ml-1 rounded-full shadow-[0_0_0_2px_var(--card)]" : ""}>
            <Avatar id={w.id} name={w.name} size={22} />
          </span>
        ))}
      </span>
      <span className="min-w-0 truncate">
        {shown.map((w, i) => (
          <span key={w.id}>
            {i ? " · " : ""}
            <b className="font-bold text-foreground">{w.name}</b> {w.what}
          </span>
        ))}
        {more > 0 && ` · ${more} more`}
      </span>
    </button>
  );
}

interface Row {
  key: string;
  name: string;
  faces: NightFace[];
  /** A pick or lineup not made: its empty place, dashed (the strip's). */
  empty: boolean;
  what: string;
  lock: { words: string; tone: "due" | "open" | "done" } | null;
  big: string | null;
  of: string;
  go: () => void;
}

const first = (name: string) => name.split(" ")[0];
const listOf = (faces: NightFace[]) => faces.map((f) => first(f.name)).filter(Boolean).join(", ");

/** Your games, as each stands going in (n-tonight's "Your games tonight"; o-behind3's "while you catch up"). */
function YourGames({ show, sit, air }: { show: ShowData; sit: StartSit; air: number | null }) {
  const nav = useNav();
  const seasonId = show.header!.seasonId;
  const play = (show.play ?? []).filter((g) => !g.stageOf && !g.archived && !g.over);
  if (!play.length) return null;
  const open = show.moves.filter(isRequired);
  const due = new Set(open.filter((m) => m.kind !== "pickup" && m.episode === sit.n).map((m) => m.leagueId));
  const pickups = open.filter((m) => m.kind === "pickup");
  const replace = pickups.map((m) => ({ leagueId: m.leagueId, href: m.href }));
  const groups = nightGroups(show, sit.n, due, replace);
  const bingo = bingoEpisode(show);
  const twin = (g: GameView) => play.filter((x) => x.gameType === g.gameType).length > 1;
  const rows: Row[] = play.map((g) => {
    const mine = groups.filter((x) => x.leagueId === g.leagueId);
    const main = mine.find((x) => x.kind !== "replace") ?? null;
    const rep = mine.find((x) => x.kind === "replace") ?? null;
    const name = twin(g) && g.name !== g.gameName ? g.name : (GAME_NAMES[g.gameName] ?? g.gameName);
    const team = (g.you?.team ?? []).map((id) => g.cast.find((c) => c.id === id)).filter((c) => !!c && !c.knocked) as GameView["cast"];
    const faces = main?.faces.length ? main.faces : !main && team.length ? team.map((c) => ({ id: c.id, name: c.name, photo: c.photo ?? null })) : [];
    let what = main ? (main.faces.length ? listOf(main.faces) : main.kind === "pick" ? "No pick yet" : "Not set yet") : team.length ? `${listOf(faces)} still in` : "";
    if (!main && g.gameType === "weekly-bingo") what = bingo === sit.n ? "Your card is ready" : "";
    if (rep) what = `${rep.left ?? "Someone"} left · pick who comes in`;
    const by = pickups.find((m) => m.leagueId === g.leagueId)?.deadline ?? null;
    const lock = rowLock(show, g, main, rep ? { by } : null, sit, air);
    const pick = g.gameType === "pickem";
    const place = placeOf(g);
    const go = () => {
      if (rep?.href) return nav.push(rep.href);
      if (main) return openMoves(main.tab, g.leagueId);
      if (g.gameType === "weekly-bingo" && bingo != null) return openBingo({ seasonId, couchId: show.couch?.id ?? null, episode: bingo, label: showLabel(show), solo: show.solo });
      nav.push(paths.game(seasonId, g.leagueId));
    };
    return { key: g.leagueId, name, faces, empty: !!main && !main.locked && main.open > 0 && !main.faces.length, what, lock, big: pick ? String(g.you?.week ?? 0) : place === "—" ? null : place, of: pick ? "in a row" : `of ${g.players}`, go };
  });
  // The games whose picks lock lead (n-tonight: the Lineup and the Pool, then the rest), what's due first.
  const order = (r: Row) => (!r.lock ? 3 : r.lock.tone === "due" ? 0 : r.lock.tone === "open" ? 1 : 2);
  rows.sort((a, b) => order(a) - order(b));
  return (
    <section data-start-games className="px-4 pt-5">
      <h2 className="type-caption text-[19px] text-muted-foreground">{sit.kind === "several" ? "Your games while you catch up" : "Your games tonight"}</h2>
      <ul>
        {rows.map((r) => (
          <li key={r.key}>
            <button type="button" data-start-game={r.name} onClick={r.go} className="nd-press grid w-full grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-border py-2.5 text-left">
              <Faces faces={r.faces} empty={r.empty} />
              <span className="flex min-w-0 flex-col">
                <b className="text-[15px] font-bold leading-snug">{r.name}</b>
                {r.what && <small className="line-clamp-2 text-[13.5px] leading-snug text-muted-foreground">{r.what}</small>}
                {r.lock && (
                  <span data-start-lock={r.lock.tone} className={`mt-0.5 inline-flex items-center gap-1 text-[12px] font-bold ${r.lock.tone === "done" ? "text-muted-foreground" : "text-chyron"}`}>
                    <Lock className="size-3.5" aria-hidden />
                    {r.lock.words}
                  </span>
                )}
              </span>
              {r.big != null ? (
                <span className="flex flex-col items-end">
                  <b className="type-num text-[26px] leading-none">{r.big}</b>
                  <small className="text-[12px] text-muted-foreground">{r.of}</small>
                </span>
              ) : (
                <span />
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A row's lock line: only where picks lock (the Lineup, the Pool), never on a game nothing waits on. */
function rowLock(show: ShowData, g: GameView, main: NightGroup | null, rep: { by: string | null } | null, sit: StartSit, air: number | null): Row["lock"] {
  // A replacement owed keeps its own time (a waiver claim isn't closed by watching).
  if (rep) return { words: rep.by ? `Claim by ${airTime(Date.parse(rep.by))}` : "Claim a replacement", tone: "due" };
  if (!main) return null;
  if (main.open > 0 && !main.locked) return { words: main.kind === "pick" ? "Pick before you start" : "Set it before you start", tone: "due" };
  // Catching up, an old episode's lock is history (o-behind3 shows none).
  if (main.locked && sit.kind === "several") return null;
  if (main.locked) return { words: g.watching === sit.n ? "locked in" : air != null ? `locked at ${hourOf(air)}` : "locked", tone: "done" };
  // A move whose own lock is airtime (a strict game) says so; the rest lock as you start.
  const m = show.moves.find((x) => x.leagueId === g.leagueId && x.episode === sit.n && x.deadline);
  if (sit.kind === "early" && air != null && m?.deadline && Date.parse(m.deadline) <= air + 60_000) return { words: `locks at ${hourOf(air)}`, tone: "open" };
  return { words: "locks as you start", tone: "open" };
}

/** Up to three faces, overlapping in the row's 56px; a move not made, its dashed place. */
function Faces({ faces, empty }: { faces: NightFace[]; empty?: boolean }) {
  if (empty)
    return (
      <span className="grid size-[30px] place-items-center rounded-[6px] text-muted-foreground outline-[1.5px] -outline-offset-[1.5px] outline-dashed outline-muted-foreground" aria-hidden>
        <Plus className="size-4" />
      </span>
    );
  const shown = faces.slice(0, 3);
  const step = shown.length > 1 ? Math.min(20, (56 - 30) / (shown.length - 1)) : 0;
  return (
    <span className="relative block h-[30px] w-14" aria-hidden>
      {shown.map((f, i) => (
        <span key={f.id} className="absolute top-0 size-[30px] overflow-hidden rounded-[6px] shadow-[0_0_0_2px_var(--background)]" style={{ left: i * step }}>
          <Face src={f.photo} name={f.name} className="size-full" />
        </span>
      ))}
    </span>
  );
}
