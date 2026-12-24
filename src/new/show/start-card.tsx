"use client";

import { called as firstOf } from "@/lib/game/cast-name.js";
import { useState } from "react";
import { epName } from "@/lib/game/show-words";
import { useWatchCard, type GameView } from "../data";
import { dayDiff, hourOf, lockTime } from "../clock";
import { airedWords } from "./tonight/words";
import { knownMark } from "../couch/where";
import { ordinal } from "../games";
import { gameMark } from "../ui/game-mark";
import { useNav } from "../nav";
import { paths } from "../routes";
import type { ShowData } from "../screens/show-space";
import { useNow } from "../ui/bars";
import { bingoEpisode, openBingo } from "./bingo";
import { isRequired } from "./moves";
import { placeOf, yourLine } from "./night";
import { paceReveal } from "./pace-plate";
import { useOpenReveal } from "./reveal";
import { showLabel } from "./react";
import { StepGuard } from "./step-through";
import { NightPlate, openAsk, type StripState } from "./strip";
import { askGroups, nightGroups, verbed, windowEpisode, type NightGroup } from "./strip-night";
import { upNextEpisode } from "./up-next";
import { resultsAsk, SeenItCard } from "./seen-it";
import { useOpenWatch } from "./watch-open";
import { CallsBeforeSheet, useCallsBefore } from "./show-calls";
import { GAME_NAMES } from "@/lib/server/league-season";
import { Tv } from "lucide-react";
import { SeenPair, WatchButton, watchingIt } from "./next-watch";
import { Mark, useArrival } from "./chapters";
import { colourField } from "../sports/team-field";
import { useShowColour } from "../tune-in";

// Tonight's way in (Round 2k: .impeccable/mocks/casual-r2g/ways.part.js tonight2, frames n-tonight, n-early-tonight, o-behind1,
// o-behind3, o-upto; decisions.md 2026-11-28 "The ways in and the end of the episode use the live view's look" and "Catching up
// has a results-only way"). On a night that has an episode for you (about to air, on now, or out and not seen) Tonight leads with
// its button, which says what it's for ("Watch Episode 8", the hub's words: the user, 2026-12-22, on "Catch up" and its play icon), and
// having seen it already under it, as plain ("I've seen it", "I've seen up to…" with more than one out), with Before you watch
// under them (the strip's plate, each game's place or streak added, a row for games with nothing to set). The user's picks,
// 2026-11-28, after the first build replaced too much: the timeline stays in the header (who's watching now as live faces on it),
// the plate is the one games list. One yellow: the plate holds it while something's due, else the button. Any other time (caught
// up with nothing on, a season at your own pace, a sport) Tonight is as it was.

/** How long before airtime the card says Watch live (n-early-tonight: "Airs at 8:00 PM · in 5 min"). */
const EARLY_MS = 60 * 60_000;

export interface StartSit {
  kind: "early" | "live" | "one" | "several";
  /** The episode its button opens. */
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

const dayOf = (t: number) => new Date(t).toLocaleString("en-US", { weekday: "short" });

/** The card and your games under it. `bare` (Tonight A 2.0, docs/PLAN-tonight-a2.md part 1): its Before you watch first (Due: the
 *  strip stays off under a Start card, as today), then its actions alone: the header's answer says the episode and when, and the
 *  season strip what's left to watch. */
export function StartCard({ show, sit, bare = false }: { show: ShowData; sit: StartSit; bare?: boolean }) {
  const header = show.header!;
  const arriving = useArrival(header.seasonId, true);
  const couchId = show.couch?.id ?? null;
  const card = useWatchCard(header.seasonId, couchId, true);
  const openWatch = useOpenWatch();
  const openReveal = useOpenReveal();
  // An episode out that you haven't started (on now, or behind): the couch's calls on it, answered before you start.
  const behindCalls = sit.kind === "one" || sit.kind === "several" || sit.kind === "live";
  const calls = useCallsBefore(behindCalls ? header.seasonId : null, couchId, behindCalls ? sit.n : null);
  const [callsOpen, setCallsOpen] = useState(false);
  const up = show.upNext;
  // The episodes read (in before the card shows) has its air time too, so the kicker never says "Out now" and then its day once the
  // watch card's read lands (check-flashes.js games-tonight, night world: Tonight shows past a slow read's 4 s).
  const t =
    (card.data?.episode === sit.n ? card.data.airAt : null) ??
    (up?.number === sit.n ? up.airAt : null) ??
    show.episodes?.episodes.find((e) => e.number === sit.n)?.airAt ??
    (show.episodes?.waiting?.episode === sit.n ? show.episodes.waiting.airAt : null);
  const air = t ? Date.parse(t) : null;
  const now = useNow(sit.kind === "early");
  // I've seen it, I've seen up to…: the app's one at a time (step-through.tsx), when there's a reveal or a recap to show.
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
          : up
            ? `${epName(show.words, up.number)} ${up.live ? "on now" : up.airAt ? `airs ${dayOf(Date.parse(up.airAt))}` : "next"}`
            : `${left} to go`;
  const nav = useNav();
  const plate = plateOf(show, sit, {
    game: (leagueId) => nav.push(paths.gamePage(header.seasonId, leagueId)),
    ask: (leagueId) => openAsk(show, leagueId, nav.push),
    bingo: (n) => openBingo({ seasonId: header.seasonId, couchId, episode: n, label: showLabel(show), solo: show.solo }),
  });
  // One yellow (the design round's step 3): while something's still to set, Before you watch holds it and the button is white.
  // Playing together with the newest one's results in, "Seen it?" asks above (seen-it.tsx), so this one's own "I've seen it" steps aside
  // until Not yet. The yellow stays here (partway-spec.md: never on what gives it away) unless they've said they're watching it.
  const asked = resultsAsk(show) != null;
  const mid = watchingIt(show, sit.n);
  const yellow = plate?.tone !== "due" && !mid;
  // Seen on the TV, last night: it, or up to a later one (with more than one out; one on now isn't out to have seen).
  const saysSeen = !!action && behind && !asked && (sit.kind === "several" || sit.kind === "one");
  const more = sit.latest - (up?.live ? 1 : 0) > sit.n;
  const before = plate && <NightPlate show={show} s={plate} settled={false} seasonId={header.seasonId} lockable={windowEpisode(show) === sit.n} />;
  const first = bare && sit.kind !== "live" && plate?.tone === "due";
  return (
    <>
      <section data-start-card={sit.kind} data-start-bare={bare || undefined} className={bare ? "px-4 pt-3" : "mx-4 mt-3 rounded-[10px] bg-card px-4 pb-3 pt-3.5"}>
        {/* Led by the timeline's mark for its episode (docs/PLAN-tonight-e.md): outlined, ringed red while it's on. "Tonight" only
            when it airs tonight; otherwise it's what's up next for you. */}
        {!bare && (
        <div className="flex items-center gap-[13px]">
          <Mark kind="next" n={sit.n} live={sit.kind === "live"} arriving={arriving} />
          <div className="min-w-0">
            <p className={`flex items-center gap-1.5 text-[12px] font-extrabold uppercase tracking-[.08em] ${sit.kind === "live" ? "text-live" : "text-muted-foreground"}`}>
              {sit.kind === "live" && <i className="size-2 flex-none rounded-full bg-live" aria-hidden />}
              <span className="truncate">
                {sit.kind === "live" || sit.kind === "early" ? "Tonight" : "Up next"}
                {sit.kind === "several" ? "" : ` · ${kicker}`}
              </span>
            </p>
            <h2 className="type-caption mt-1 text-[40px] leading-[.9]">{epName(show.words, sit.n)}</h2>
          </div>
        </div>
        )}
        {sit.kind === "several" && !bare && <EpisodeDots from={sit.n} to={sit.latest} />}
        {/* What's due "before you watch" comes before the way to watch (games-due-spec.md): the hour before it airs, when that can't be opened yet,
            and on an episode that's out, where the pick was under the fold and starting would have closed it. While it's on, the way in leads. */}
        {first && <div className="-mx-4 -mt-3 pb-3">{before}</div>}
        <WatchButton
          show={show}
          n={sit.n}
          yellow={yellow}
          round={bare ? "rounded-[4px]" : "mt-3 rounded-[10px]"}
          data={{ "data-start-go": sit.n, "data-start-yellow": yellow || undefined }}
          side={sit.kind === "early" && air != null ? (bare ? `Opens at ${hourOf(air)}` : `Score it opens at ${hourOf(air).replace(/\s?[AP]M$/, "")}`) : null}
          onClick={() => openWatch(sit.n)}
        />
        {/* The newest one's results just in: having seen it is asked in so many words, with a Not yet that puts the question away. */}
        {bare && !action && <SeenItCard show={show} flush />}
        {bare && asked && <SeenItCard show={show} play flush />}
        {saysSeen && (
          <SeenPair
            show={show}
            n={sit.n}
            yellow={mid && plate?.tone !== "due"}
            round={bare ? "rounded-[4px]" : "rounded-[10px]"}
            one={{ run: () => setGuard("one"), data: { "data-start-seen": sit.n } }}
            upTo={more ? { run: () => setGuard("pick"), data: { "data-start-upto": sit.latest } } : null}
          />
        )}
        {/* On Tonight the way in leads and Before you watch follows it (the check: "ON NOW" over a first view of homework, the button off
            the phone's end; what's still to set keeps the yellow, right under it, and the start screen shows it too). */}
        {bare && !first && <div className="-mx-4">{before}</div>}
        {/* Show calls, behind: the couch's calls from its night on this episode, waiting on you before you start. */}
        {behindCalls && calls.waiting.length > 0 && (
          <button type="button" data-start-calls={calls.waiting.length} onClick={() => setCallsOpen(true)} className={`nd-press mt-2 flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left outline-[1.5px] -outline-offset-[1.5px] outline-chyron-line ${bare ? "rounded-[4px]" : "rounded-[10px]"}`}>
            <span className="min-w-0 flex-1">
              <b className="block text-row font-bold">
                {calls.waiting.length} {calls.waiting.length === 1 ? "call" : "calls"} from the couch on {epName(show.words, sit.n, "short")}
              </b>
              <small className="block text-detail leading-snug text-muted-foreground">Answer before you start, or at their moment in the live view</small>
              <span className="mt-1.5 flex flex-wrap gap-1.5">
                {calls.waiting.slice(0, 3).map((v) => (
                  <span key={v.id} className="rounded-[5px] bg-secondary px-2 py-0.5 text-[12.5px] font-bold">
                    {v.question}
                  </span>
                ))}
              </span>
            </span>
          </button>
        )}
        {behindCalls && callsOpen && (
          <CallsBeforeSheet open onClose={() => setCallsOpen(false)} seasonId={header.seasonId} couchId={couchId} n={sit.n} title={epName(show.words, sit.n)} before={calls} />
        )}
        {/* Show calls: a game on the episode once it's aired (a call needs your point in it: the live view opens with the sheet). */}
        {sit.kind !== "early" && (
          <button type="button" data-start-make={sit.n} onClick={() => openWatch(sit.n, { make: true })} className={`nd-press mt-2 flex min-h-14 w-full items-center gap-3 px-3 text-left outline-[1.5px] -outline-offset-[1.5px] outline-edge ${bare ? "rounded-[4px]" : "rounded-[10px]"}`}>
            <span className="grid size-9 flex-none place-items-center rounded-[8px] bg-secondary text-[20px] font-bold" aria-hidden>
              +
            </span>
            <span className="min-w-0 flex-1">
              <b className="block text-row font-bold">Make a game on {epName(show.words, sit.n, "short")}</b>
              <small className="block truncate text-detail text-muted-foreground">Call what happens next, with the couch</small>
            </span>
          </button>
        )}
      </section>
      {!bare && before}
      {action && behind && (
        <StepGuard
          open={guard != null}
          onOpenChange={(o) => !o && setGuard(null)}
          show={show}
          seasonId={header.seasonId}
          seen={sit.seen}
          latest={up?.live ? sit.latest - 1 : sit.latest}
          play={action.play}
          onReveal={(n, through) => openReveal(n, { through })}
          picker={guard === "pick"}
        />
      )}
    </>
  );
}

/**
 * Caught up with nothing on yet (docs/PLAN-tonight-e.md): the episode up next as a short card in the Start card's place, so the
 * page opens on the next episode every night. Null whenever the Start card shows, and wherever it never would (a sport, your own
 * pace, a streaming drop, read-only).
 */
export function upNextCardFor(show: ShowData, sit: StartSit | null, now: number): { n: number; at: number | null; today: boolean } | null {
  if (sit || show.readOnly || !show.header || show.header.show.kind === "sport") return null;
  if (!show.following && !show.plays) return null;
  if (show.ownPace || show.dropAt != null || paceReveal(show)) return null;
  const up = show.upNext;
  const seen = knownMark(show);
  if (!up || up.live || seen == null || seen < show.latestAired) return null;
  const at = up.airAt ? Date.parse(up.airAt) : null;
  return { n: up.number, at, today: at != null && dayDiff(at, now) === 0 };
}

export function UpNextCard({ show }: { show: ShowData }) {
  const sit = useStartSituation(show);
  const now = useNow(false);
  const openWatch = useOpenWatch();
  const card = upNextCardFor(show, sit, now);
  const arriving = useArrival(show.header?.seasonId ?? null, !!card);
  const field = colourField(useShowColour(show.header?.seasonId ?? "", show.header?.show.backdropUrl || show.header?.show.artUrl || null), "rest");
  if (!card) return null;
  const d = card.at != null ? dayDiff(card.at, now) : null;
  // One time in one form on every surface (round e3r §8: clock.ts lockTime, as the strip, the sheet and the game page say it; E3 found
  // "Tomorrow 2:50 AM" here beside "Wed 2:50 AM" under it). Today it's the time alone.
  const when = card.at == null || d == null ? null : d === 0 ? hourOf(card.at) : `${lockTime(card.at, now)}${d > 1 && d < 7 ? ` · in ${d} days` : ""}`;
  return (
    // The show's colour as the card's field from its leading edge (Prime Time: the next episode on the show's own colour, as a game
    // stands on its teams'); white type holds on the field's rest step.
    <section data-up-next-card={card.n} className="mx-4 mt-3 rounded-[10px] bg-card px-4 pb-3 pt-3.5" style={{ background: `linear-gradient(100deg, ${field} 0%, color-mix(in oklab, ${field} 55%, var(--card)) 48%, var(--card) 85%)` }}>
      <div className="flex items-center gap-[13px]">
        <Mark kind="next" n={card.n} arriving={arriving} />
        <div className="min-w-0">
          <p className="truncate text-[12px] font-extrabold uppercase tracking-[.08em] text-foreground/75">
            {card.today ? "Tonight" : "Up next"}
            {when ? ` · ${when}` : ""}
          </p>
          <h2 className="type-caption mt-1 text-[40px] leading-[.9]">{epName(show.words, card.n)}</h2>
        </div>
      </div>
      <button
        type="button"
        data-up-next-watch={card.n}
        onClick={() => openWatch(card.n)}
        className="nd-press mt-3 flex h-14 w-full items-center gap-2.5 rounded-[10px] px-4 outline-[1.5px] -outline-offset-[1.5px] outline-input"
      >
        <span className="grid size-[30px] flex-none place-items-center rounded-full bg-secondary">
          <Tv className="size-4" aria-hidden />
        </span>
        {/* The action alone (E3: its time ran past the edge at 390; the line above says when, once). */}
        <span className="type-caption whitespace-nowrap text-[24px]">Watch along</span>
      </button>
    </section>
  );
}

/** o-behind3's dots: the episodes to go, the next one lit; a long run shows its first few and how many more. */
function EpisodeDots({ from, to }: { from: number; to: number }) {
  const n = to - from + 1;
  const shown = Math.min(n, n > 5 ? 4 : 5);
  return (
    <p data-start-dots className="ml-[59px] mt-2 flex items-center gap-1.5 text-detail text-muted-foreground">
      {Array.from({ length: shown }, (_, i) => (
        <b key={i} className={`grid size-7 place-items-center rounded-full text-detail ${i ? "bg-secondary text-foreground" : "bg-foreground text-background"}`}>
          {from + i}
        </b>
      ))}
      {n > shown && <b className="text-detail text-foreground">+{n - shown}</b>}
      <span className="ml-1">{n} to go, at your pace</span>
    </p>
  );
}

/**
 * Before you watch, for the card's episode (the user's pick, 2026-11-28: the strip's plate kept, with each game's place or streak
 * added, and the games with nothing to set as rows too): its moves (nightGroups: a lineup, a pick, a replacement owed) and, for a
 * game without one, its line ("Jenna and Lewis still in", your card). Tone: due while anything's unset, locked when every move is.
 */
export function plateOf(show: ShowData, sit: StartSit, open: { game: (leagueId: string) => void; bingo: (n: number) => void; ask: (leagueId: string) => void }): StripState | null {
  const play = (show.play ?? []).filter((g) => !g.stageOf && !g.archived && !g.over);
  if (!play.length) return null;
  const moves = show.moves.filter(isRequired);
  const due = new Set(moves.filter((m) => m.kind !== "pickup" && m.episode === sit.n).map((m) => m.leagueId));
  const replace = moves.filter((m) => m.kind === "pickup").map((m) => ({ leagueId: m.leagueId, drop: m.drop }));
  // (An answer isn't in a game's lineup or pick: asked beside them, so the plate's count is the strip's.)
  const night = [...verbed(show, nightGroups(show, sit.n, due, replace), moves), ...askGroups(show, sit.n, moves).map((g) => ({ ...g, go: () => open.ask(g.leagueId) }))];
  const bingo = bingoEpisode(show);
  const groups: NightGroup[] = [];
  for (const g of play) {
    const place = placeOf(g);
    const stat = g.gameType === "pickem" ? { big: String(g.you?.week ?? 0), of: "in a row" } : place === "—" ? null : { big: place.replace(/^T(\d+)$/, (_, n) => `Tied ${ordinal(Number(n))}`), of: `of ${g.players}` };
    const mine = night.filter((x) => x.leagueId === g.leagueId);
    if (mine.length) {
      mine.forEach((x, i) => groups.push(i ? x : { ...x, stat }));
      // Behind in a game played together, this week locked and a later lineup still open (E3, BACKLOG 448): its deadline under it, to the
      // game page (whose row asks before showing who's still in).
      if (g.ahead) {
        const a = g.ahead;
        groups.push({
          key: `ahead-${g.leagueId}`,
          leagueId: g.leagueId,
          name: `${epName(show.words, a.episode, "short")} lineup`,
          colour: gameMark(g.leagueId, g.name).color,
          tab: "lineup",
          kind: "none",
          faces: [],
          open: 0,
          due: false,
          locked: false,
          note: `Locks ${a.locksAt ? lockTime(Date.parse(a.locksAt)) : "when it airs"} · ${a.has ? "your lineup carries over" : "nothing set yet"}`,
          stat: null,
          go: () => open.game(g.leagueId),
        });
      }
      continue;
    }
    const team = (g.you?.team ?? []).map((id) => g.cast.find((c) => c.id === id)).filter((c): c is GameView["cast"][number] => !!c && !c.knocked);
    const isBingo = g.gameType === "weekly-bingo";
    groups.push({
      key: `none-${g.leagueId}`,
      leagueId: g.leagueId,
      name: g.name || (GAME_NAMES[g.gameName] ?? g.gameName),
      colour: gameMark(g.leagueId, g.name).color,
      tab: "lineup",
      kind: "none",
      faces: isBingo ? [] : team.map((c) => ({ id: c.id, name: c.name, photo: c.photo ?? null })),
      open: 0,
      due: false,
      locked: false,
      note: isBingo ? (bingo === sit.n ? "Your card is ready" : "Your card") : team.length ? `${listOf(team.map((c) => c.name))} still in` : yourLine(g),
      stat,
      go: () => (isBingo && bingo != null ? open.bingo(bingo) : open.game(g.leagueId)),
    });
  }
  const movesOnly = groups.filter((g) => g.kind !== "none");
  const unset = groups.some((g) => g.kind !== "none" && !g.locked && (g.due || g.open > 0));
  // Nothing asked of you isn't something done: no tick (strip.tsx "clear").
  const tone = unset ? "due" : !movesOnly.length ? "clear" : movesOnly.every((g) => g.locked) ? "locked" : "set";
  const up = show.upNext;
  // By when, while it's still to air; after that it waits for you to start, which is what the plate's name says.
  const by = sit.kind === "early" && up?.airAt && !(show.play ?? []).every((g) => g.ownPace) ? `by ${lockTime(Date.parse(up.airAt))}` : undefined;
  return { tone, by, tag: epName(show.words, sit.n, "tag"), title: "Before you watch", line: null, night: { groups, episode: sit.n, onAir: !!up?.live && up.number === sit.n, name: epName(show.words, sit.n) } };
}

const listOf = (xs: string[]) => {
  const f = xs.map(firstOf).filter(Boolean);
  return f.length < 3 ? f.join(" and ") : `${f.slice(0, -1).join(", ")} and ${f.at(-1)}`;
};
