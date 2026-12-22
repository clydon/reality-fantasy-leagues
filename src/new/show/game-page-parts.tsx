"use client";

import { weekFor } from "@/lib/sports/categories-view";
import { calledOf } from "@/lib/game/cast-name.js";
import { timesWords } from "@/lib/game/game-plays";
import { rowsShown } from "@/lib/game/people-named";
import { epName } from "@/lib/game/show-words";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Heart, Hourglass, Minus, MoreHorizontal, Settings } from "lucide-react";
import { LATE_SET, LateMark } from "./lineup-sheet";
import { useQueryClient } from "@tanstack/react-query";
import { chooseTwist, setGroupSlot, useAfterSave, useGameQuestions, type GameView, type LeagueTwist } from "../data";
import { NavLink, useNav } from "../nav";
import { paths } from "../routes";
import { type ShowData } from "../screens/show-space";
import { Avatar } from "../ui/bars";
import { ordinal } from "../games";
// A true minus, quarter points exact and thousands grouped, as everywhere on the page.
import { num } from "@/lib/game/glance";
import { toast } from "../ui/toast";
import { splitFrame, frameStyle } from "@/lib/art-frame";
import { type HeroM, type PageModel, type StripM, type Tone } from "@/lib/game/game-page/model";
import { nightKind, type Square } from "@/lib/game/game-plays";
import { openBingo } from "./bingo";
import { openCall } from "./calls";
import { GroupRows, groupShort } from "./dock";
import { openMoves } from "./moves";
import { Face } from "./parts";
import { useLookOrNull } from "./people-look";
import { answerComplete, answerWords, openSheet, QuestionsBody, savesOnTap } from "./questions";
import { PickedTeams } from "./answer-controls";
import { NightBadge, PersonBody, totalWords, type DrillState } from "./game-sheets";
import { runSaved } from "./moves-run-store";

// Today's game page's parts (moved out of game-page.tsx so the league page, league-page.tsx, draws the same ones in their new homes:
// docs/design-round/show-games-build.md, "Nothing today's page has is lost"). What each does is said on it.

export function TopBar({ onBack, show, game, onMenu, onManage }: { onBack: () => void; show: string; game?: string; onMenu?: () => void; onManage?: () => void }) {
  return (
    <div className="relative grid h-14 grid-cols-[auto_1fr_auto] items-center gap-1 px-2.5">
      <button type="button" onClick={onBack} data-game-back className="nd-press flex h-11 items-center gap-0.5 rounded-[3px] pl-1 pr-2 text-row font-semibold">
        <ChevronLeft className="size-5" aria-hidden />
        Games
      </button>
      <span className="min-w-0 text-center" data-game-name>
        {game && <small className="type-kicker block truncate text-foreground/70">{show}</small>}
        {(game ?? show) && <b className="type-bar-title block truncate leading-[1.05]">{game ?? show}</b>}
      </span>
      {onMenu ? (
        <span className="flex items-center">
          {/* The gear (settings Round 3a): Manage this game, for whoever runs it; the ⋯ stays things about the game. */}
          {onManage && (
            <button type="button" onClick={onManage} aria-label="Manage this game" data-game-manage className="nd-press grid size-11 place-items-center rounded-[3px]">
              <Settings className="size-5" aria-hidden />
            </button>
          )}
          <button type="button" onClick={onMenu} aria-label="About this game" data-game-menu-open className="nd-press grid size-11 place-items-center rounded-[3px]">
            <MoreHorizontal className="size-5" aria-hidden />
          </button>
        </span>
      ) : (
        <span className="size-11" />
      )}
    </div>
  );
}

// ---------- the top: the show's art behind This week ----------

/** The show's art in its own colours (the user, 2026-11-08), washed toward Night so the faces and numbers over it read. */
/** A sport's game with the couch's pictures for its teams: away "at" home (or the one team), a row of their own above the title, over
 *  the league's photo, so neither fights the title's words. */
export function Logos({ srcs }: { srcs: string[] }) {
  return (
    <div aria-hidden className="relative mx-4 mt-2 flex items-center gap-3" data-game-art="logos">
      {srcs.map((src, i) => (
        <span key={src} className="contents">
          {i === 1 && <span className="type-caption text-[17px] text-muted-foreground">at</span>}
          {/* eslint-disable-next-line @next/next/no-img-element -- a couch's own picture, served at its size */}
          <img src={src} alt="" className="size-14 rounded-[4px] object-contain shadow-[0_2px_10px_rgba(0,0,0,.35)]" />
        </span>
      ))}
    </div>
  );
}

export function Backdrop({ art, colour, position = null }: { art: string | null; colour: string | null; position?: string | null }) {
  const { src, frame } = splitFrame(art);
  if (!src)
    return colour ? (
      <span aria-hidden className="absolute inset-0" style={{ background: `radial-gradient(120% 70% at 50% 18%, color-mix(in srgb, ${colour} 26%, transparent), transparent 70%)` }} />
    ) : null;
  return (
    <span aria-hidden className="absolute inset-0">
      {/* eslint-disable-next-line @next/next/no-img-element -- art_url can be an arbitrary external URL */}
      <img src={src} alt="" className="size-full object-cover" style={frame ? frameStyle(frame) : { objectPosition: position ?? "center 25%" }} />
      <span className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,14,21,.28),rgba(11,14,21,.58)_40%,rgba(11,14,21,.88)_76%,var(--background))]" />
    </span>
  );
}

/** A game in stages: each stage that's over, in a line (where you finished it, its record or points). */
export function StagesDone({ games }: { games: GameView[] }) {
  const done = games.filter((x) => x.you);
  if (!done.length) return null;
  return (
    <p className="relative mx-4 mt-2 text-detail text-muted-foreground" data-game-stages-done>
      {done
        .map((x) => {
          const champ = x.table.find((r) => r.record?.champion);
          const who = champ ? (champ.you ? "you won it" : `${champ.name.split(" ")[0]} won it, you finished ${ordinal(x.you!.place)}`) : `you finished ${ordinal(x.you!.place)}`;
          return `${x.name.split(" · ").at(-1)}: ${who} · ${totalWords(x, x.you!)}`;
        })
        .join(". ")}
    </p>
  );
}

/** What the game's twists leave on you (a captain, a role, a handicap), and a co-op's lives. */
export function Notes({ hero }: { hero: HeroM }) {
  return (
    <div className="mx-4 mt-6 flex flex-col gap-1.5" data-game-notes>
      {hero.lives && (
        <div className="flex items-center gap-1.5" aria-label={`${hero.lives.left} of ${hero.lives.of} lives left`} data-game-hearts>
          {Array.from({ length: hero.lives.of }, (_, i) => (
            <Heart key={i} className={`size-5 ${i < hero.lives!.left ? "fill-foreground text-foreground" : "text-muted-foreground"}`} aria-hidden />
          ))}
          <span className="ml-1 text-detail text-muted-foreground">{hero.lives.left === 1 ? "1 life left" : hero.lives.left ? `${hero.lives.left} lives left` : "No lives left"}</span>
        </div>
      )}
      {hero.notes.map((n) => (
        <Plate key={n.tag + n.title} tag={n.tag} tone={n.tone} title={/^Group slot/.test(n.tag) ? (groupShort(n.title) ?? n.title) : n.title} line={n.line} size="xs" />
      ))}
    </div>
  );
}

// ---------- plates ----------

const TONE: Record<Tone, string> = {
  chy: "bg-chyron text-chyron-foreground",
  live: "bg-live text-live-foreground",
  good: "bg-good text-good-foreground",
  quiet: "bg-quiet-tag text-quiet-tag-foreground",
  show: "bg-[#5089c9] text-[#121018]",
  you: "bg-foreground text-background",
};

/** A caption plate: an angled tag in its tone, the title (a card title: a move is a sentence, never caps), a line under it; a face or
 *  a number on its end. */
export function Plate({
  tag,
  tone,
  title,
  line,
  size = "md",
  right,
  photo,
  chevron,
  tagStyle,
  dim,
  enter,
  className = "",
}: {
  tag: ReactNode;
  tone: Tone;
  title: ReactNode;
  line?: ReactNode;
  size?: "md" | "sm" | "xs";
  right?: ReactNode;
  photo?: string | null;
  chevron?: "right" | "down" | null;
  tagStyle?: CSSProperties;
  dim?: boolean;
  /** The page's one entrance: the tag slides in, the plate after it (the title plate, on open). */
  enter?: boolean;
  className?: string;
}) {
  const h = size === "md" ? "min-h-[60px]" : size === "sm" ? "min-h-[52px]" : "min-h-11";
  return (
    <div className={`flex ${h} overflow-hidden rounded-[3px] ${dim ? "bg-card text-muted-foreground" : "bg-plate text-plate-foreground shadow-plate"} ${className}`}>
      <span className={`tag-cut ${enter ? "gp-tag-in" : ""} type-caption flex flex-none items-center whitespace-nowrap py-1 pl-3 pr-[26px] text-body-small tracking-[0.04em] ${TONE[tone]}`} style={tagStyle}>
        {tag}
      </span>
      <span className={`tag-tuck flex min-w-0 flex-1 flex-col justify-center py-2 pl-[26px] pr-3 ${enter ? "gp-plate-in" : ""}`}>
        <b className="type-head [overflow-wrap:anywhere]">{title}</b>
        {line && <span className={`type-sub mt-[3px] ${dim ? "text-muted-foreground" : "text-plate-muted"}`}>{line}</span>}
      </span>
      {photo !== undefined && (photo ? <Face src={photo} className="w-11 flex-none self-stretch" /> : null)}
      {right != null && <span className="type-num flex-none self-center pl-1.5 pr-3.5 text-num">{right}</span>}
      {chevron && <span className="grid w-11 flex-none place-items-center">{chevron === "down" ? <ChevronDown className="size-[22px]" aria-hidden /> : <ChevronRight className="size-[22px]" aria-hidden />}</span>}
    </div>
  );
}

// ---------- the strip: your move ----------

/** Where a move goes: Your moves on this game, a page over the show, a sheet, the move made in place. */
export function useStripGo(strip: StripM, g: GameView, show: ShowData) {
  const nav = useNav();
  const seasonId = show.header?.seasonId ?? "";
  return () => {
    const to = strip.go;
    if (!to) return;
    if ("tab" in to) return openMoves(to.tab, g.leagueId);
    if ("href" in to) return nav.push(to.href);
    if ("sheet" in to) {
      if (strip.inPlace) return document.getElementById("gp-move")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      return openSheet({ seasonId, leagueId: g.leagueId, episode: null, game: g.name || g.gameName, finale: g.sheet?.finale });
    }
    if ("bingo" in to) return openBingo({ seasonId, couchId: show.couch?.id ?? null, episode: to.bingo, label: show.header?.show.name ?? "", solo: show.solo });
    if ("twist" in to || "slots" in to) return document.getElementById("gp-move")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    if ("call" in to) return openCall({ seasonId, couchId: show.couch?.id ?? null, episode: to.call, label: show.header?.show.name ?? "", solo: show.solo });
  };
}

/** A move that isn't due, as one plain line (never the due plate's shape): optional swaps open, answers to look at again. */
export function OptionalLine({ strip, g, show }: { strip: StripM; g: GameView; show: ShowData }) {
  const go = useStripGo(strip, g, show);
  return (
    <div data-game-strip={strip.kind} data-game-due="no">
      <button type="button" data-week-optional onClick={go} className="mt-1 inline-flex min-h-11 items-center gap-1 text-left text-row font-semibold">
        <span>
          {strip.title} <span className="font-normal text-muted-foreground">· {strip.line}</span>
        </span>
        <ChevronRight className="size-4 flex-none" aria-hidden />
      </button>
    </div>
  );
}

export function Strip({ strip, g, show, className = "mx-4 mt-3" }: { strip: StripM; g: GameView; show: ShowData; className?: string }) {
  const go = useStripGo(strip, g, show);
  // A draft that hasn't started and isn't yours to start: coming, and not yours, an hourglass on its tag (the show tabs' strip's own).
  const tag = strip.tag === "Draft" && !strip.due ? (
    <span className="inline-flex items-center gap-1.5">
      <Hourglass className="size-4" strokeWidth={2.5} aria-hidden />
      Draft
    </span>
  ) : (
    strip.tag
  );
  const plate = <Plate tag={tag} tone={strip.tone} title={strip.title} line={strip.line} size={strip.due ? "md" : "sm"} chevron={strip.go ? (strip.inPlace ? "down" : "right") : null} />;
  return (
    <div className={className} data-game-strip={strip.kind} data-game-due={strip.due ? "yes" : "no"}>
      {strip.go ? (
        <button type="button" onClick={go} className="nd-press block w-full text-left">
          {plate}
        </button>
      ) : (
        plate
      )}
    </div>
  );
}

// ---------- a game in stages: each stage's own page ----------

export function Stages({ stages, seasonId }: { stages: NonNullable<HeroM["stages"]>; seasonId: string }) {
  return (
    <div className="relative mx-4 mt-1 flex gap-1.5" data-game-stages>
      {stages.map((s) =>
        s.leagueId ? (
          <NavLink key={s.name} href={paths.gamePage(seasonId, s.leagueId)} data-game-stage={s.leagueId} className="nd-press min-w-0 flex-1">
            <Plate tag={s.tag} tone={s.now ? "show" : "quiet"} title={s.name} size="xs" dim={!s.now} />
          </NavLink>
        ) : (
          <Plate key={s.name} tag={s.tag} tone={s.now ? "show" : "quiet"} title={s.name} size="xs" dim={!s.now} className="min-w-0 flex-1" />
        )
      )}
    </div>
  );
}

// ---------- the move, in place ----------

/** A game of questions answered on the page. Once every open question has your answer it folds to one line, your answers and
 *  "Change your answers" (as the twist chooser folds), so the season grid comes back into the first screen. */
export function InPlaceQuestions({ seasonId, g, onPlayer, inPanel = false, start = false, titledBy = null }: { seasonId: string; g: GameView; onPlayer?: (id: string, name: string) => void; inPanel?: boolean; start?: boolean; titledBy?: string | null }) {
  const r = useGameQuestions(seasonId, g.leagueId, null);
  const d = r.data;
  // `start`: open to choose even when every question has an answer (the finale's: an answer that went home is due again).
  const [editing, setEditing] = useState<boolean | null>(start ? true : null);
  const open = d?.questions.filter((q) => q.status === "open") ?? [];
  // A betting pool with bonus bets (the review of 2026-12-12: the form stayed open after saving unless the optional ticket was placed
  // too): its bets are placed once any has a stake, whatever's left unanswered.
  const bonusBank = d?.bank?.bonus ? d.bank : null;
  const stakeOn = (q: (typeof open)[number]) => (q.mine && typeof q.mine === "object" && typeof (q.mine as { stake?: unknown }).stake === "number" ? (q.mine as { stake: number }).stake : 0);
  const bets = bonusBank ? open.filter((q) => q.stakeRoom != null && stakeOn(q) > 0) : [];
  const done = bonusBank ? bets.length > 0 : open.length > 0 && open.every(answerComplete);
  // Whether it was all in when the page opened: a week's picks finished on this visit stay open, never folding away under the thumb
  // as the last pick saves (each saves on its tap: questions.tsx savesOnTap).
  const [doneAtStart, setDoneAtStart] = useState<boolean | null>(null);
  if (d && doneAtStart === null) setDoneAtStart(done);
  // A move's link lands here (`?to=move`: sheets.tsx toTheMove): "Make your picks" opens on the picks, not the page's head.
  const landed = useRef(false);
  useEffect(() => {
    if (!d || landed.current) return;
    landed.current = true;
    if (new URLSearchParams(window.location.search).get("to") === "move") requestAnimationFrame(() => document.getElementById("gp-move")?.scrollIntoView({ block: "start" }));
  }, [d]);
  if (d && bonusBank && done && editing !== true && (editing === false || doneAtStart === true)) {
    // Tonight's bets as placed: a row a bet (who or what, the stake, what it wins), then the bonus bets left and what's at risk, the
    // same figures the sheet's head counts (its markers too, so one read serves both).
    const cast = new Map(d.cast.map((c) => [c.id, c]));
    const staked = bets.reduce((n, q) => n + stakeOn(q), 0);
    // (Each bet's bonus share held to the most bonus bets on one bet when that's set: the server's own count, bankView.)
    const one = bonusBank.bonus!.one;
    const used = Math.min(bonusBank.bonus!.each, bets.reduce((n, q) => n + (one == null ? stakeOn(q) : Math.min(one, stakeOn(q))), 0));
    const left = Math.max(0, bonusBank.bonus!.each - used);
    const fromBank = Math.max(0, staked - used);
    // A split bet (two picks sharing the stake): its picks, so its row says "Cirie or Angelina" and what the right one wins.
    const splitOf = (q: (typeof open)[number]) => {
      const m = q.mine as { answer?: unknown };
      return q.split && Array.isArray(m.answer) && m.answer.length > 1 ? (m.answer as string[]) : null;
    };
    const said = (q: (typeof open)[number]) => {
      const m = q.mine as { answer?: unknown; legs?: unknown };
      if (Array.isArray(m.legs)) return `A ticket of ${m.legs.length}`;
      const two = splitOf(q);
      if (two) return two.map((id) => (calledOf(cast.get(id)) || id)).join(" or ");
      const a = typeof m.answer === "string" ? m.answer : "";
      return cast.get(a)?.name ?? a.charAt(0).toUpperCase() + a.slice(1);
    };
    const wins = (q: (typeof open)[number]) => {
      const m = q.mine as { legs?: unknown };
      const two = splitOf(q);
      if (two && q.split) return Math.round((stakeOn(q) / two.length) * (q.split.odds - 1) * 10) / 10;
      const times = Array.isArray(m.legs) && q.ticket ? (q.ticket.pays[m.legs.length - q.ticket.min] ?? 0) : (typeof q.odds === "number" ? q.odds : 2) - 1;
      return Math.round(stakeOn(q) * times * 10) / 10;
    };
    return (
      <section id="gp-move" className={`${inPanel ? "mt-2" : "mx-4 mt-4"} scroll-mt-4`} data-game-move="questions" data-questions-state="saved" data-sheet-episode={d.episode ?? ""}>
        <ul data-bets-placed>
          {bets.map((q) => (
            <li key={q.id} data-bet-placed={q.id} className="flex items-center justify-between gap-3 border-b border-border py-2.5">
              <span className="min-w-0">
                <b className="block truncate text-body">{said(q)}</b>
                <small className="block truncate text-detail text-muted-foreground">{q.ask}</small>
              </span>
              <span className="flex-none text-right text-detail text-muted-foreground">
                {/* A split reads like any bet: its whole stake and what the right pick wins (the name says "or"). */}
                <b className="type-num text-num-row text-foreground">{stakeOn(q)}</b> to win <b className="type-num text-num-row text-foreground">+{wins(q)}</b>
              </span>
            </li>
          ))}
        </ul>
        <p data-bank-bar data-bonus-left={left} data-from-bank={fromBank} data-bank-balance={bonusBank.balance} className="mt-2.5 text-detail leading-snug text-muted-foreground">
          <span data-bank-risk>
            {left > 0 ? `${left} bonus bets still to place` : `All ${bonusBank.bonus!.each} bonus bets placed`} · {fromBank ? `${fromBank} of your bank at risk` : "nothing at risk"}
          </span>
        </p>
        <button type="button" data-questions-change onClick={() => setEditing(true)} className="inline-flex min-h-11 items-center text-body-small font-semibold underline underline-offset-[3px]">
          {left > 0 ? "Place the rest" : "Change your bets"}
        </button>
      </section>
    );
  }
  if (d && done && editing !== true && (editing === false || doneAtStart === true)) {
    const cast = new Map([...d.cast, ...(d.groups ?? [])].map((c) => [c.id, c]));
    return (
      <section id="gp-move" className={`${inPanel ? "mt-2" : "mx-4 mt-4"} scroll-mt-4`} data-game-move="questions" data-questions-state="saved">
        {/* A week's picks as the teams' marks and names; any other answer in words. */}
        {open
          .filter((q) => q.each === "game")
          .map((q) => (
            <PickedTeams key={q.id} q={q} label={answerWords(q, q.mine, cast)} />
          ))}
        {open.some((q) => q.each !== "game") && (
          <p className="text-row font-semibold leading-snug">
            {open
              .filter((q) => q.each !== "game")
              .map((q) => answerWords(q, q.mine, cast))
              .join(" · ")}
          </p>
        )}
        <button type="button" data-questions-change onClick={() => setEditing(true)} className="inline-flex min-h-11 items-center text-body-small font-semibold underline underline-offset-[3px]">
          {d.bank ? "Change your bets" : "Change your answers"}
        </button>
      </section>
    );
  }
  return (
    // Clear of the page's sticky bar when a link lands here (`?to=move`) or the strip scrolls to it: its heading shows.
    <section id="gp-move" className={`${inPanel ? "mt-2" : "mx-4 mt-6"} scroll-mt-[72px]`} data-game-move="questions">
      {r.isPending ? (
        <div aria-busy className="h-48 animate-pulse rounded-[3px] bg-card" />
      ) : !d ? (
        <p className="text-sm text-muted-foreground">Couldn&apos;t load the questions. Try again in a moment.</p>
      ) : (
        <QuestionsBody key={JSON.stringify(d.questions.map((q) => [q.id, savesOnTap(q) ? null : q.mine, q.status]))} target={{ seasonId, leagueId: g.leagueId, episode: null, game: g.gameName }} d={d} onDone={() => setEditing(false)} place="page" onPlayer={onPlayer} titled={!!titledBy && open.length === 1 && open[0].ask === titledBy} />
      )}
    </section>
  );
}

/** The top scorer's twist, chosen on the page: each option a plate with its multiplier on the tag (the chosen one white, the rest
 *  dim), a named white confirm only while there's a change to save; once chosen it folds to one line, "Change it" opening it. */
export function TwistChooser({ leagueId, t, words, inPanel = false, times = 1, onDone }: { leagueId: string; t: LeagueTwist; words: ShowData["words"]; inPanel?: boolean; times?: number; onDone?: () => void }) {
  const qc = useQueryClient();
  const afterSave = useAfterSave();
  const [picked, setPicked] = useState<string | null>(t.next?.choice ?? null);
  const [saving, setSaving] = useState(false);
  // Opened from the chooser's Change (onDone given): the cards straight away, a Keep to close them unchanged.
  const [editing, setEditing] = useState(!t.next?.choice || !!onDone);
  const name = t.twist.of.find((o) => o.id === picked)?.name ?? null;
  const changed = picked !== (t.next?.choice ?? null);
  const save = async () => {
    if (!picked) return;
    setSaving(true);
    try {
      await chooseTwist(leagueId, picked);
      // The home's read too: a twist to choose is one of its moves (the strip, Home, the Games row).
      await Promise.all([qc.invalidateQueries({ queryKey: ["new-design", "twist", leagueId] }), afterSave()]);
      setEditing(false);
      // A step of the moves run says "Saved" itself.
      const ran = runSaved();
      onDone?.();
      if (!ran) toast(`${name}: it's set for ${epName(words, t.next?.episode ?? 0)}`);
    } catch (e) {
      toast.quiet(`Not saved: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  };
  if (!editing)
    return (
      <section id="gp-move" className={`${inPanel ? "mt-2" : "mx-4 mt-4"} scroll-mt-4`} data-game-move="twist" data-twist-state="chosen">
        <button type="button" data-twist-change onClick={() => setEditing(true)} className="inline-flex min-h-11 items-center text-body-small font-semibold underline underline-offset-[3px]">
          Change your twist
        </button>
      </section>
    );
  return (
    <section id="gp-move" className={`${inPanel ? "mt-3" : "mx-4 mt-6"} scroll-mt-4`} data-game-move="twist">
      <div className="flex flex-col gap-1.5" role="radiogroup" aria-label="The twist">
        {t.twist.of.map((o) =>
          inPanel ? (
            // The league page's chooser (slice 5): a card each, what it does to everyone (with the episode's own ×), a radio.
            <button key={o.id} type="button" role="radio" aria-checked={picked === o.id} data-twist-option={o.id} onClick={() => setPicked(o.id)} className={`nd-press grid w-full grid-cols-[52px_minmax(0,1fr)_32px] items-center gap-3 rounded-[12px] bg-secondary p-2.5 text-left ${picked === o.id ? "shadow-[inset_0_0_0_2px_var(--foreground)]" : ""}`}>
              <span className="type-num grid h-12 place-items-center rounded-[8px] bg-background text-num">×{o.times}</span>
              <span className="min-w-0">
                <b className="block text-[16.5px]">{o.name}</b>
                <small className="text-detail leading-snug text-muted-foreground">
                  Everyone&apos;s {epName(words, t.next?.episode ?? 0, "short")} points ×{o.times}
                  {times > 1 ? ` (×${o.times * times} with the episode's ×${times})` : ""}
                </small>
              </span>
              <i aria-hidden className={`grid size-7 place-items-center rounded-full ${picked === o.id ? "bg-foreground" : "shadow-[inset_0_0_0_2px_var(--edge)]"}`}>{picked === o.id && <i className="size-2.5 rounded-full bg-background" />}</i>
            </button>
          ) : (
            <button key={o.id} type="button" role="radio" aria-checked={picked === o.id} data-twist-option={o.id} onClick={() => setPicked(o.id)} className="nd-press block w-full text-left">
              <Plate tag={`×${o.times}`} tone={picked === o.id ? "you" : "quiet"} title={o.name} size="sm" dim={picked !== null && picked !== o.id} />
            </button>
          )
        )}
      </div>
      {inPanel ? (
        <button type="button" data-twist-save disabled={saving || !picked || (!changed && !onDone)} onClick={changed ? save : onDone} className={`nd-press mt-3 flex h-[50px] w-full items-center justify-center rounded-[10px] text-body font-extrabold disabled:opacity-100 ${picked && changed ? "bg-chyron text-chyron-foreground" : picked && onDone ? "bg-secondary text-foreground" : "bg-secondary text-muted-foreground"}`}>
          {saving ? "Saving…" : picked && changed ? `Choose ${name}` : picked && onDone ? `Keep ${name}` : "Choose one"}
        </button>
      ) : (
        picked &&
        changed && (
          <button type="button" data-twist-save disabled={saving} onClick={save} className="nd-press type-caption mt-3 grid min-h-[52px] w-full place-items-center rounded-[3px] bg-plate text-[20px] tracking-[0.02em] text-plate-foreground shadow-plate disabled:opacity-60">
            {saving ? "Saving…" : `Choose ${name}`}
          </button>
        )
      )}
    </section>
  );
}

/** Your group slots, picked on the page: the groups on offer, once, as plates; a tap puts that group in your next open slot (its
 *  tag says which) and saves it (the group-slots route), as a lineup's tap does in Your moves. */
export function SlotPicker({ g, seasonId }: { g: GameView; seasonId: string }) {
  const qc = useQueryClient();
  const [saving, setSaving] = useState<string | null>(null);
  const offered = g.twists.offered;
  const open = (g.twists.slots ?? []).filter((s) => s.status === "empty" || s.status === "dropped");
  if (!offered || !open.length) return null;
  const taken = new Set((g.twists.slots ?? []).map((s) => s.groupId).filter(Boolean));
  const pick = async (slot: number, groupId: string, name: string) => {
    setSaving(`${slot}:${groupId}`);
    try {
      await setGroupSlot(g.leagueId, offered.epId, g.playerId, slot, groupId);
      await qc.invalidateQueries({ queryKey: ["new-design", "games", seasonId] });
      toast(`${name} is in your group slot${(g.twists.slots ?? []).length > 1 ? ` ${slot + 1}` : ""}`);
    } catch (e) {
      toast.quiet(`Not saved: ${(e as Error).message}`);
    } finally {
      setSaving(null);
    }
  };
  const s = open[0];
  return (
    <section id="gp-move" className="mx-4 mt-6 scroll-mt-4" data-game-move="slots">
      <p className="mb-1.5 text-detail text-muted-foreground">{`Group slot${(g.twists.slots ?? []).length > 1 ? ` ${s.slot + 1}` : ""}${s.status === "dropped" ? " · its group ended" : ""} · a tap puts a group in it`}</p>
      <div className="rounded-[3px] bg-card p-1.5">
        <GroupRows g={g} picked={null} taken={taken} busy={saving?.split(":")[1] ?? null} onPick={(id) => pick(s.slot, id, groupShort(offered.groups.find((x) => x.id === id)?.name) ?? "The group")} />
      </div>
    </section>
  );
}

// ---------- the couch, framed: the season grid ----------

export function Label({ children }: { children: ReactNode }) {
  return <h2 className="type-caption mx-4 mb-2.5 mt-8 text-[24px]">{children}</h2>;
}

/** After a reveal the grid's rows restack: each slides from where it was to its new place (FLIP, transform only). A row is three
 *  cells (its name, its squares, its total), all keyed by the seat, so they move together. */
function useRestack(keys: string[]) {
  const box = useRef<HTMLDivElement>(null);
  const last = useRef<Map<string, number> | null>(null);
  const order = keys.join(",");
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const now = new Map<string, number>();
    for (const c of el.querySelectorAll<HTMLElement>("[data-restack]")) now.set(c.dataset.restack!, c.getBoundingClientRect().top);
    const before = last.current;
    last.current = now;
    if (!before || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const c of el.querySelectorAll<HTMLElement>("[data-restack]")) {
      const from = before.get(c.dataset.restack!);
      const to = now.get(c.dataset.restack!);
      if (from == null || to == null || from === to) continue;
      c.animate([{ transform: `translateY(${from - to}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.16,1,.3,1)" });
    }
  }, [order]);
  return box;
}

const ROW = "h-[50px]";
const VISIBLE = 7;
/** A big couch (or a public game's top and you): the top rows and yours, the rest behind All N. */
const BIG = 8;

/** What a square holds, in a line under the grid. */
/** Round e3f: whose squares are outlined (not settled) and why: "Outlined: Fan still plays Ep 12 and 13, and can change those lineups
 *  until then." (Lane 1 part 6, the main session's catch: the key said "Dashed" where a head to head grid drew nothing dashed, and the
 *  user dislikes dashes: a hollow outline, every kind.) */
/** A projected total as the column says it: to one place, a dash for nobody projected. */
const fmtProj = (n: number | null | undefined) => (n == null ? "–" : String(Math.round(n * 10) / 10));

function provisionalKey(g: GameView, words: ShowData["words"]): string | null {
  // A playoff round a seat isn't in is no week it still plays (round e3n: "Fan still plays Wk 17" for a seat out of the championship).
  const po = g.matchups?.playoffs ?? null;
  const inIt = (id: string, e: number) => !po || e < po.from || !!po.bracket.find((x) => x.episode === e)?.games.some((x) => x.a === id || x.b === id);
  const who = g.table.map((r) => ({ ...r, toPlay: r.toPlay?.filter((e) => inIt(r.playerId, e)) })).filter((r) => r.toPlay?.length && !r.you);
  if (!who.length) return null;
  const eps = (e: number[]) => (e.length === 1 ? epName(words, e[0], "short") : e.length === 2 ? `${epName(words, e[0], "short")} and ${e[1]}` : `${epName(words, e[0], "short")} to ${e[e.length - 1]}`);
  const parts = who.map((r) => `${r.name.split(/\s+/)[0]} still plays ${eps(r.toPlay!)}`);
  // A game with no weekly move (Outlast) has nothing to change there: its standings just aren't settled until they've watched (E3's
  // Outlast review: "can change those lineups" on a game without lineups).
  if (!g.lineup && !g.pick) return `Not settled yet: ${parts.join("; ")}.`;
  const move = g.plays.kind === "pick" ? "picks" : "lineups";
  return `Outlined: ${parts.join("; ")}, and can change those ${move} until then.`;
}

/** The league's table as the season grid, framed in its panel (the user's pick, C): a row a person, a column an episode, a square by
 *  kind, the next episode only Set, Due or –; your row lit; every name, square and episode a door. */
export function SeasonGrid({ g, m, words, due, drill, tiles = false, onPerson, held = null, chart = null, every: everyPick = false, one = false }: { g: GameView; m: PageModel; words: ShowData["words"]; due: boolean; drill: DrillState; tiles?: boolean; onPerson?: (playerId: string) => void; held?: string | null; chart?: ReactNode; one?: boolean; every?: boolean }) {
  // `tiles`: the league page's repaint (round 1's "the season grid's repaint", the mock's sgrid): a tile a square, the night's best in
  // bone, the latest five in view, your name in the chyron line rather than a lit row, in standings order (the caller's), a name opening
  // you and them (`onPerson`). Today's page keeps its own look.
  // A week being played has no next column: its lineups locked at kickoff, "Set" for everyone said nothing (lane 6 part 10's cold
  // read: "SET" while live); the table's totals carry it.
  const p0 = g.early != null && g.plays.next?.episode === g.early ? { ...g.plays, next: null } : g.plays;
  // A pool's Every pick on Picks (lane 4, part 3, l4-shape.md A7): the faces alone, names whole, no glyphs; the next episode is the
  // page above it and the streak Standings', so neither column.
  const every = everyPick && tiles && p0.kind === "pick";
  // Lane 5, C10: a game of questions has no next column (who's answered is Answers' next page, C7: a tick means right) and no boxed
  // "Top that episode": the episode's top is its square's figure in full ink, the rest muted.
  const said = g.page.get === "none" && p0.kind !== "pick" && p0.kind !== "result";
  const p = every || said ? { ...p0, next: null } : p0;
  // In the table's order: the podium holds you beside its three, so seventh of twelve stood fourth here (lane 6 part 65).
  const at = new Map(g.table.map((x, i) => [x.playerId, i]));
  const both = [...m.couch.podium, ...m.couch.rows];
  const placed = tiles ? both : [...both].sort((a, b) => (at.get(a.playerId) ?? 0) - (at.get(b.playerId) ?? 0));
  // Held, the rows say no order either (lane 6 part 64: "–" beside each name, the names as they finished): you, then by name.
  const all = held ? [...placed].sort((a, b) => Number(b.you) - Number(a.you) || a.name.localeCompare(b.name)) : placed;
  const [open, setOpen] = useState(false);
  const big = all.length > BIG;
  // Folded, the six a glance shows (people-named.ts): who leads, and you with whoever is either side of you; a break where some are left out.
  const rows = !big || open ? all : tiles ? all.filter((s, i) => i < BIG - 2 || s.you) : rowsShown(all, (s) => s.you, BIG - 2);
  const place = rows.map((s) => all.indexOf(s));
  const skipAt = (i: number) => !tiles && i > 0 && place[i] !== place[i - 1] + 1;
  const latest = p.episodes.at(-1) ?? null;
  // A sport's one game has one column, its points the total beside it, headed with a team ("BUF 24.8" over a team of three Chiefs: lane 6
  // part 59's critique): the total alone.
  const eps = one && !tiles && p.kind === "points" && g.last != null && g.from === g.last ? [] : p.episodes;
  const cols = eps.length + (p.next ? 1 : 0);
  // A categories season is its categories, so a week's square says how many they took, never a W a lower place had more of (lane 6 part
  // 64's critique: three W's sat under two).
  const catsTook = p.kind === "result" && g.categories?.by === "categories" ? new Map(all.flatMap((s) => eps.flatMap((n) => ((w) => (w ? [[`${s.playerId}|${n}`, String(w.won)] as const] : []))(weekFor(g.categories!, s.playerId, n))))) : null;
  const many = cols > (every ? 5 : tiles ? 6 : VISIBLE + 1);
  // The tiles fill the room exactly, so a scrolled grid never shows a sliver of a column at its edge.
  const [room, setRoom] = useState<number | null>(null);
  // An episode whose points multiply (lane 4, A19): its column head says so under its number, so the head grows a line. "Double" at
  // 11 px is about 36 px, past a 30 px column, so the grid says "2×" (its aria the words); the page's header and Scores' head say it
  // in words.
  const times = !tiles && p.times && eps.some((n) => p.times![n]) ? p.times : null;
  const HH = times ? "h-[40px]" : "h-[26px]";
  const shown = Math.min(cols, every ? 5 : 6);
  const tileW = room ? (room - 3 * (shown - 1)) / shown : 34;
  const tmpl = many ? `repeat(${cols}, ${tiles ? tileW : 30}px)` : `repeat(${cols}, minmax(0, 1fr))`;
  // A pool's tiles carry the pick's first name under its face (faces always with names: piece 6's check), so their rows are as tall as
  // the tallest one's names: Every pick draws a counted second pick's under the first's (lane 4 part 5), and a name of two words too long
  // for its column takes two lines ("Johnny Bananas").
  const linesOf = (id: string | null | undefined) => {
    const n = calledOf(g.cast.find((f) => f.id === id));
    return n.length > 8 && /\s/.test(n) ? 2 : 1;
  };
  const nameLines = p.kind !== "pick" ? 1 : Math.max(1, ...all.flatMap((s) => (p.rows[s.playerId] ?? []).map((x) => linesOf(x.pick?.id) + (every && x.pick?.second && !x.pick.second.void ? linesOf(x.pick.second.id) : 0))));
  const RH = tiles ? (p.kind === "pick" ? ["h-[50px]", "h-[64px]", "h-[75px]", "h-[86px]"][nameLines - 1] : "h-[38px]") : ROW;
  const line = tiles ? "" : "border-t border-border";
  const box = useRestack(rows.map((s) => s.playerId));
  // On the league page, everyone in the colour the rest of the page gives them.
  const look = useLookOrNull();
  const scroller = useRef<HTMLDivElement>(null);
  // A long season opens on its latest columns; earlier ones scroll in from the left, the names pinned.
  useLayoutEffect(() => {
    const c = scroller.current;
    if (c && many) c.scrollLeft = c.scrollWidth;
  }, [many, cols, room]);
  useLayoutEffect(() => {
    const c = scroller.current;
    if (!c || !tiles) return;
    const fit = () => setRoom(c.clientWidth);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(c);
    return () => ro.disconnect();
  }, [tiles]);
  const rowOf = new Map(g.table.map((r) => [r.playerId, r]));
  const person = (playerId: string, episode: number | null) => drill.open({ kind: "person", playerId, episode });
  const name = (playerId: string) => (onPerson ? onPerson(playerId) : person(playerId, latest));
  const square = (playerId: string, episode: number) => (p.kind === "result" ? drill.open({ kind: "matchup", playerId, episode }) : person(playerId, episode));
  const po = p.kind === "result" ? g.matchups?.playoffs : null;
  const cut = m.couch.cutAfter ?? (po && all.length > po.teams ? po.teams : null);
  // A sport's playoff cut, as its spec has it (round e3n): the line, not a heading over the seats under it.
  const cutLabel = m.couch.cutLabel ?? (po ? (g.lineup?.games || g.lineup?.eachGame ? "Playoff line" : po.seeds?.length ? "Missed" : "Playoffs") : null);
  const cutAt = (i: number) => cut !== null && i > 0 && (tiles ? cut === i : place[i - 1] < cut && cut <= place[i]);
  // BACKLOG 471 (the user, 2026-12-13: projections "before a game starts, even during"): before it, the column is each seat's projected
  // points (PROJ, quiet); while it's played, its points so far with the projection under; after, the points alone.
  const projected = !held && g.table.some((r) => r.projected != null);
  const projBefore = projected && m.phase === "before" && g.early == null;
  // "of 118.4" under a total only where the total is that week's points (a one-week game): never under a record ("8-1 of 113.3") or a
  // season's points (lane 6 part 10's cold read).
  const projDuring = projected && g.early != null && g.last != null && g.early === g.last && g.from === g.last && p.kind !== "result";
  const unit = projBefore ? "Proj" : m.couch.unit === "Points" ? "Points" : p.kind === "result" && g.categories?.by === "categories" ? "Cats" : p.kind === "result" && g.table.some((r) => r.record?.ties) ? "W-L-T" : g.weeksWon ? "Won" : m.couch.unit;
  const lives = p.lives;
  // The episodes a game's rule changed (lane 8 part 4, A10): a mark under the number, its line in What changed.
  const turned = new Set(tiles ? (g.season?.changes ?? []).filter((x) => !/: nobody gained$/.test(x.line)).flatMap((x) => x.episodes) : []);
  // The marks the next column draws (NextCell), named in the key under the tiles.
  const marks = new Set(tiles && p.next ? rows.filter((s) => rowOf.has(s.playerId)).map((s) => (s.you && due && !p.next!.set[s.playerId] ? "due" : p.next!.set[s.playerId] == null ? "" : p.next!.set[s.playerId] ? "set" : "not")).filter(Boolean) : []);
  // The night's best is outlined only where it stands out: fewer than half the rows share it (PFD 8: 13 of 20 squares were ringed).
  const lone = new Set(said ? [] : eps.filter((n) => {
    const best = all.filter((s) => p.rows[s.playerId]?.some((x) => x.episode === n && x.best)).length;
    return best > 0 && best * 2 < all.length;
  }));
  return (
    <section className={tiles ? "rounded-[14px] bg-card px-3.5 pb-3 pt-3" : "mx-2 mt-6 rounded-[14px] bg-card px-4 pb-3.5 pt-4"} data-game-couch={m.couch.unit} data-game-grid={p.kind} data-grid-look={tiles ? "tiles" : "page"}>
      {!tiles && (
        <div className="mb-2.5 flex items-baseline justify-between gap-2">
          <h2 className="type-head">{g.last != null && g.from === g.last ? "Standings" : "The season"}</h2>
        </div>
      )}
      {/* A sport's race week by week under the heading, over the grid it draws (lane 6 part 3: sports/season-race.tsx). */}
      {chart}
      {m.couch.teams && !tiles && <p className="mb-2 text-detail text-muted-foreground">{m.couch.teams}</p>}
      <div ref={box} className="flex">
        {/* The names, pinned. */}
        {/* Names whole (round e3r §4: "Drive-…", "Forge…" at 390 while the cells had room): the column fits the longest first name. */}
        <div className="flex-none" style={{ width: Math.min(108, Math.max(tiles ? 80 : 84, 30 + 8.4 * Math.max(...rows.map((s) => (s.you ? 3 : s.name.split(" ")[0].length))))) }}>
          <div className={HH} />
          {rows.map((s, i) => (
            <div key={s.playerId}>
              {skipAt(i) && <SkipRow dots />}
              {cutAt(i) && <CutRow label={cutLabel ?? "The cut"} />}
              <button
                type="button"
                data-restack={s.playerId}
                data-player={s.name}
                data-door-person={s.playerId}
                onClick={() => name(s.playerId)}
                className={`nd-press flex ${RH} items-center gap-1.5 ${line} text-left ${s.you && !tiles ? "-ml-2 w-[calc(100%+8px)] rounded-l-[3px] bg-secondary pl-2" : "w-full"}`}
              >
                <Avatar id={s.userId ?? s.playerId} name={s.name} size={20} colour={look?.colour(s.userId ?? s.playerId)} />
                <span className={`min-w-0 truncate text-body-small ${tiles ? "font-bold" : "font-semibold"} ${s.out && p.kind !== "result" ? "text-muted-foreground" : tiles && s.you ? "text-foreground font-extrabold" : ""}`}>{s.you ? "You" : s.name.split(" ")[0]}</span>
              </button>
            </div>
          ))}
          {lives && <div className={`flex ${RH} items-center ${line} text-detail font-semibold text-muted-foreground`}>Lives</div>}
        </div>
        {/* The episodes: the latest seven in view, earlier ones a scroll away. */}
        <div ref={scroller} className={`min-w-0 flex-1 ${many ? "overflow-x-auto [scrollbar-width:none]" : ""}`}>
          <div style={{ width: many ? "max-content" : undefined }}>
            <div className={`grid ${HH}`} style={{ gridTemplateColumns: tmpl, columnGap: tiles ? 3 : undefined }}>
              {eps.map((n) => (
                <button key={n} type="button" data-door-episode={n} aria-label={`${epName(words, n)}${times?.[n] ? `, ${timesWords(times[n]).toLowerCase()}` : ""}`} onClick={() => drill.open({ kind: "episode", episode: n })} className={tiles ? `relative grid h-[26px] place-items-center whitespace-nowrap text-badge font-extrabold ${n === latest ? "text-foreground" : "text-muted-foreground"}` : `type-caption grid ${HH} content-center justify-items-center rounded-t-[3px] text-detail ${n === latest ? "bg-secondary/60 text-foreground" : "text-muted-foreground"}`}>
                  {/* Bare numbers once the row is busy (round e3r check: "Ep 10Ep 11" ran together at 390). */}
                  {epName(words, n, tiles && eps.length < 5 ? "short" : "col")}
                  {turned.has(n) && <i aria-hidden data-col-turned className="absolute bottom-0 left-1/2 h-[3px] w-3 -translate-x-1/2 rounded-[1px] bg-muted-foreground" />}
                  {times?.[n] ? <span data-col-times className="text-badge font-extrabold not-italic text-foreground" aria-hidden>{`${times[n]}×`}</span> : null}
                </button>
              ))}
              {p.next && <span className={tiles ? "grid h-[26px] place-items-center whitespace-nowrap text-badge font-extrabold text-muted-foreground" : `type-caption grid ${HH} place-items-center text-detail text-muted-foreground`}>{epName(words, p.next.episode, tiles ? "short" : "col")}</span>}
            </div>
            {rows.map((s, i) => {
              const cut = g.season?.cutAt?.[s.playerId] ?? null;
              const sq = (eps.length ? (p.rows[s.playerId] ?? []) : []).map((x) => (cut != null && x.episode > cut ? { ...x, points: null, total: null, best: false } : x));
              return (
                <div key={s.playerId}>
                  {skipAt(i) && <SkipRow />}
                  {cutAt(i) && <CutRow />}
                  <div data-restack={s.playerId} data-row-out={s.out && p.kind !== "result" ? "" : undefined} className={`grid ${RH} ${line} ${s.you && !tiles ? "bg-secondary" : ""} ${tiles ? "items-center" : ""} ${s.out && p.kind !== "result" ? "[&>*]:opacity-55" : ""}`} style={{ gridTemplateColumns: tmpl, columnGap: tiles ? 3 : undefined }}>
                    {sq.map((x) => (
                      <button key={x.episode} type="button" data-square={`${s.playerId}:${x.episode}`} data-late={x.late ? "" : undefined} aria-label={`${s.name}, ${epName(words, x.episode, "long")}${x.result ? `: ${x.result.r === "W" ? "won" : x.result.r === "L" ? "lost" : "tied"}` : x.pick?.id ? `: picked ${g.cast.find((c) => c.id === x.pick!.id)?.name ?? "someone"}${x.pick.correct === true ? ", stayed" : x.pick.correct === false ? ", went home" : ""}` : x.points !== null && x.points !== undefined ? `: ${num(x.points)} points` : ""}${x.late ? `. ${LATE_SET}` : ""}`} onClick={() => square(s.playerId, x.episode)} className={`nd-press relative grid place-items-center ${!tiles && x.episode === latest ? (s.you ? "bg-input/45" : "bg-secondary/60") : ""}`}>
                        {tiles ? <Tile g={g} x={x} lone={lone.has(x.episode)} bare={every} lines={nameLines} ink={said} /> : <Cell g={g} x={x} says={catsTook?.get(`${s.playerId}|${x.episode}`)} />}
                        {x.late && <LateMark className="right-px top-px" />}
                      </button>
                    ))}
                    {p.next && <span className="grid place-items-center">{rowOf.has(s.playerId) && !(po?.seeds?.length && !rowOf.get(s.playerId)?.record?.alive) && <NextCell set={p.next.set[s.playerId]} you={s.you} due={due} />}</span>}
                  </div>
                </div>
              );
            })}
            {lives && (
              <div className={`grid ${RH} ${line} ${tiles ? "items-center" : ""}`} style={{ gridTemplateColumns: tmpl, columnGap: tiles ? 3 : undefined }} data-game-lives>
                {eps.map((n) => (
                  <span key={n} className="type-num grid place-items-center text-num-row text-muted-foreground">
                    {lives.after[n] ?? "–"}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
        {/* The totals, pinned. */}
        {!every && <div className={`${unit.length > 4 ? "w-[60px]" : p.kind === "result" ? (rows.some((x) => String(x.value).length > 6) ? "w-[70px]" : "w-[52px]") : projected ? "w-[48px]" : "w-[40px]"} flex-none`}>
          <div aria-label={unit === "Cats" ? "Categories won, lost and tied" : undefined} className={`type-label flex ${HH} items-center justify-end text-muted-foreground`}>{unit}</div>
          {rows.map((s, i) => (
            <div key={s.playerId}>
              {skipAt(i) && <SkipRow />}
              {cutAt(i) && <CutRow />}
              <div data-restack={s.playerId} className={`flex ${RH} flex-col items-end justify-center ${line} ${s.you && !tiles ? "-mr-2 w-[calc(100%+8px)] rounded-r-[3px] bg-secondary pr-2" : ""}`}>
                {/* Round e3x: a result waiting for you to show it: no total yet, never a 0 that reads as a tie. */}
                <b className={`type-num whitespace-nowrap ${tiles ? "text-[18px]" : "text-[20px]"} leading-none ${held || projBefore || (s.out && p.kind !== "result") ? "text-muted-foreground" : ""}`}>{held ? "–" : projBefore ? fmtProj(rowOf.get(s.playerId)?.projected) : s.value}</b>
                {projDuring && rowOf.get(s.playerId)?.projected != null && <span data-row-proj className="mt-1 text-badge leading-none text-muted-foreground">{`${fmtProj(rowOf.get(s.playerId)?.projected)} proj`}</span>}
                {p.kind === "result" ? (
                  rowOf.get(s.playerId)?.record?.champion ? (
                    <span className="type-kicker mt-1 rounded-[2px] bg-good px-1 text-good-foreground">Champ</span>
                  ) : rowOf.get(s.playerId)?.record?.seed ? (
                    <span className="mt-0.5 text-badge font-semibold text-muted-foreground">Seed {rowOf.get(s.playerId)!.record!.seed}</span>
                  ) : null
                ) : (
                  s.out && !g.over && <span className="type-kicker mt-1 rounded-[2px] bg-live px-1 text-live-foreground">Out</span>
                )}
              </div>
            </div>
          ))}
          {lives && (
            <div className={`flex ${RH} items-center justify-end ${line}`}>
              <b className={`type-num ${tiles ? "text-[18px]" : "text-[20px]"}`}>{m.couch.coop?.lives ?? lives.of}</b>
            </div>
          )}
        </div>}
      </div>
      {big && (
        <button type="button" data-grid-all onClick={() => setOpen((o) => !o)} className="mt-1 inline-flex min-h-11 items-center gap-0.5 text-body-small font-semibold">
          {open ? "Show fewer" : `All ${all.length}`}
          <ChevronDown className={`size-4 ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>
      )}
      <p className="mt-2.5 text-detail leading-[1.4] text-muted-foreground">
        {held ? held : catsTook ? `How many categories each took. The most over the season wins; a tie counts half.${g.early != null ? ` This ${words.episode.toLowerCase()} counts once its final box scores are in.` : ""}` : projBefore ? "Projected points: each player's projected stats at this game's scoring." : g.early != null && g.last != null && g.early === g.last ? `Points so far, as the plays come in: the final box score settles them.${projDuring ? " Under each, what they were projected." : ""}` : p.episodes.length || p.kind === "staged" ? null : m.phase === "before" ? `It fills in from the first ${words.episode.toLowerCase()} with results, as far as you've watched.` : "Nothing counted yet, as far as you've watched."}
        {[m.couch.note, m.couch.players > all.length ? `${m.couch.players} playing` : null].filter(Boolean).map((x) => ` ${x}.`)}
        {provisionalKey(g, words) && (
          <span data-provisional-key className="mt-1 block">
            {provisionalKey(g, words)}
          </span>
        )}
        {g.waiting?.length > 0 && p.kind === "result" && (
          <span data-waiting-key className="mt-1 block">
            {g.waiting.map((w) => `${epName(words, w.episode, "long")}: waiting on ${w.name}'s ${p.blocks.some((b) => b === "pick" || b === "picks") ? "pick" : "lineup"}.`).join(" ")}
          </span>
        )}
        {!every && nightKey(g).length > 0 && (
          <span data-night-key className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            {nightKey(g)}
          </span>
        )}
        {/* The tiles' marks said once, under them, only those the grid shows (lane 3 part 5: a boxed square and a red dot went
            unexplained in the cold read). */}
        {tiles && (said || lone.size > 0 || g.weeksWon || turned.size > 0 || marks.size > 0 || rows.some((s) => p.rows[s.playerId]?.some((x) => x.left?.length))) && (
          <span data-grid-key className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
            {g.weeksWon && (
              <span className="inline-flex items-center gap-1.5">
                <i aria-hidden className="block size-3.5 rounded-[2px] bg-good" />
                Won it
              </span>
            )}
            {turned.size > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <i aria-hidden className="block h-[3px] w-3 rounded-[1px] bg-muted-foreground" />
                A rule changed it
              </span>
            )}
            {said && (
              <span className="inline-flex items-center gap-1.5">
                <b className="type-num text-detail text-foreground">+4</b>
                Top that {words.episode.toLowerCase()}
              </span>
            )}
            {lone.size > 0 && !g.weeksWon && (
              <span className="inline-flex items-center gap-1.5">
                <i aria-hidden className="type-num inline-grid h-4 place-items-center rounded-[2px] bg-foreground/15 px-1 text-badge font-black not-italic text-foreground shadow-[inset_0_0_0_1.5px_var(--foreground)]">{p.kind === "race" ? "14" : "+4"}</i>
                Top that {words.episode.toLowerCase()}
              </span>
            )}
            {/* The next column's marks (lane 4 part 5's cold read: the ring and the dash read as one thing). */}
            {marks.has("set") && (
              <span className="inline-flex items-center gap-1">
                <Check aria-hidden className="size-3.5 text-foreground" strokeWidth={3} />
                In
              </span>
            )}
            {marks.has("due") && (
              <span className="inline-flex items-center gap-1.5">
                <i aria-hidden className="block size-3 rounded-full shadow-[inset_0_0_0_2px_var(--foreground)]" />
                Your move
              </span>
            )}
            {marks.has("not") && <span>– Not in yet</span>}
            {rows.some((s) => p.rows[s.playerId]?.some((x) => x.left?.length)) && (
              <span className="inline-flex items-center gap-1.5">
                <i aria-hidden className="inline-block size-1.5 rounded-full bg-live" />
                One of theirs went home
              </span>
            )}
          </span>
        )}
        {rows.some((s) => p.rows[s.playerId]?.some((x) => x.late)) && (
          <span data-late-key className="mt-1 flex items-center gap-1.5">
            <Clock className="size-3 flex-none" aria-hidden />
            {LATE_SET}.
          </span>
        )}
      </p>
    </section>
  );
}

/** The next cut's line across the grid, in each of its three columns: the label on the names' side. */
export function CutRow({ label }: { label?: string }) {
  return (
    <div aria-hidden={!label} data-game-cut={label ? "" : undefined} className="type-label flex h-[18px] items-center gap-1.5 whitespace-nowrap text-muted-foreground after:flex-1 after:border-t after:border-dashed after:border-edge after:content-['']">
      {/* (The label runs past the names into the squares' column: its backing stops that column's dashes at it.) */}
      {label ? <span className="relative z-[1] bg-card pr-1.5">{label}</span> : null}
    </div>
  );
}

/** Where a folded table leaves people out: three dots under the faces, a gap in the other columns. */
function SkipRow({ dots = false }: { dots?: boolean }) {
  return (
    <div aria-hidden data-game-skip={dots || undefined} className="flex h-[18px] flex-col justify-center gap-[3px] pl-[9px]">
      {dots && [0, 1, 2].map((k) => <i key={k} className="block size-[2.5px] rounded-full bg-muted-foreground" />)}
    </div>
  );
}

/** One square as a tile (the league page's grid, the mock's sgrid .sc): the night's best in bone, a won week in teal, a loss in muted
 *  ink (red is for leaving), a pick's face with its tick or cross, W or L, a running total, who's left; nothing, a quiet dash. */
function Tile({ g, x, lone = true, bare = false, lines = 1, ink = false }: { g: GameView; x: Square; lone?: boolean; bare?: boolean; lines?: number; ink?: boolean }) {
  const k = g.plays.kind;
  const frame = `type-num relative grid ${k === "pick" ? ["h-[44px]", "h-[58px]", "h-[69px]", "h-[80px]"][lines - 1] : "h-[30px]"} w-full place-items-center rounded-[2px]`;
  const base = `${frame} text-[12.5px]`;
  // A long number a step smaller to fit (BACKLOG 601: the 12.5px beside the 11px always won, so it never shrank).
  const fit = (w: string) => (w.length > 4 ? `${frame} text-[11px]` : base);
  const quiet = <span className={`${base} bg-secondary/45 text-muted-foreground`}>–</span>;
  if (k === "pick") {
    if (!x.pick) return quiet;
    // The face, then its first name: one long word is cut to the square (a 33px column can't hold "Sharonda": games-pfd's named gap),
    // two take a line each.
    const c = x.pick.id ? g.cast.find((f) => f.id === x.pick!.id) : null;
    // A second pick that counted, on Every pick (W7; lane 4 part 5's check: its pip lay over the name, and "two picks" showed one
    // face): both faces, the second tucked under the first's edge, and both names.
    const two = bare && x.pick.second && !x.pick.second.void ? x.pick.second : null;
    const c2 = two ? (g.cast.find((f) => f.id === two.id) ?? null) : null;
    const nm = (name: string) => `type-caption name-gap block max-w-full text-[9.5px] not-italic tracking-[0.02em] text-muted-foreground ${/\s/.test(name) ? "text-center leading-[1.1]" : bare ? "whitespace-nowrap" : "truncate"}`;
    if (two && c2) {
      return (
        <span className={`${base} content-center gap-[3px] bg-secondary px-0.5`}>
          <span className="flex">
            <NightCell g={g} pk={{ ...x.pick, second: undefined }} tile bare />
            <Face src={c2.photo} name={c2.name} className={`-ml-2.5 size-6 rounded-[2px] text-badge shadow-[0_0_0_1.5px_var(--secondary)] ${two.correct === false ? "opacity-50 grayscale" : ""}`} />
          </span>
          <span className="leading-[1.15]">
            {c && <small className={nm(calledOf(c))}>{calledOf(c)}</small>}
            <small className={nm(calledOf(c2))}>{calledOf(c2)}</small>
          </span>
        </span>
      );
    }
    return (
      <span className={`${base} content-center gap-[3px] bg-secondary px-0.5`}>
        <NightCell g={g} pk={x.pick} tile bare={bare} />
        {c && <small className={nm(calledOf(c))}>{calledOf(c)}</small>}
      </span>
    );
  }
  if (k === "result") {
    if (!x.result) return quiet;
    // A week its seat hasn't played yet (behind): unplayed, a hollow square, never a settled W or L (the main session's catch).
    if (x.provisional) return <b data-provisional aria-label="not played yet" className={`${base} shadow-[inset_0_0_0_1.5px_var(--edge)]`} />;
    if (x.waiting) return <b data-waiting className={`${base} border border-dashed border-edge text-muted-foreground`}>…</b>;
    return <b className={`${base} ${x.result.r === "W" ? "bg-good text-good-foreground" : "bg-secondary text-foreground"}`}>{x.result.r}</b>;
  }
  // An Outlast's square is the episode's points (lane 3, l3-shape.md §B: the number Scores and the race show, so a row sums to its
  // total; the count still in is the row's), the red dot for one of theirs gone home.
  if (g.plays.blocks.includes("boots") && x.held && x.points !== null) {
    const v = x.points;
    return (
      <b className={`${base} ${x.best && lone ? "bg-foreground/15 font-black text-foreground shadow-[inset_0_0_0_1.5px_var(--foreground)]" : "bg-secondary text-foreground"}`}>
        {v > 0 ? `+${num(v)}` : v < 0 ? `−${num(-v)}` : "0"}
        {!!x.left?.length && <i aria-label="one went home" className="absolute right-1 top-1 size-1.5 rounded-full bg-live" />}
      </b>
    );
  }
  if (x.points === null) return quiet;
  const v = k === "race" ? (x.total ?? 0) : x.points;
  const say = (n: number) => (g.page.facts.bank != null ? Math.round(n).toLocaleString("en-US") : num(n));
  const words = k === "race" ? num(v) : v > 0 ? `+${say(v)}` : v < 0 ? `−${say(-v)}` : "0";
  // Round e3f: an episode its seat still has to play: the figure as its lineup stands, in a hollow outline, muted: not settled.
  if (x.provisional) return <b data-provisional className={`${fit(words)} shadow-[inset_0_0_0_1.5px_var(--edge)] text-muted-foreground`}>{words}</b>;
  // A game of questions (lane 5, C10): the episode's top in full ink, the rest muted, nothing boxed.
  if (ink) return <b data-top={x.best ? "yes" : undefined} className={`${fit(words)} bg-secondary ${x.best ? "font-black text-foreground" : "text-muted-foreground"}`}>{words}</b>;
  // The night's best on the grey lift with a bone edge, never a white plate (round e3r check); a long number a step smaller to fit.
  return <b className={`${fit(words)} ${x.won ? "bg-good text-good-foreground" : x.best && lone ? "bg-foreground/15 font-black text-foreground shadow-[inset_0_0_0_1.5px_var(--foreground)]" : v < 0 ? "bg-secondary text-muted-foreground" : "bg-secondary text-foreground"}`}>{words}</b>;
}

/** One square, by kind: a pick's face (right or wrong), W or L, the points (the week's best bright), a running total, who's left. */
function Cell({ g, x, says }: { g: GameView; x: Square; /** What it says in place of W or L (a categories week: how many they took). */ says?: string }) {
  const k = g.plays.kind;
  if (k === "pick") return x.pick ? <NightCell g={g} pk={x.pick} /> : <span className="text-detail text-muted-foreground">–</span>;
  if (k === "result") {
    if (!x.result) return <span className="text-detail text-muted-foreground">–</span>;
    // Waiting on a late move (someone playing at their own pace): not won or lost yet.
    if (x.waiting) return <b data-waiting className="type-num grid size-6 place-items-center rounded-[2px] border border-dashed border-edge text-num-row text-muted-foreground">…</b>;
    return <b className={`type-num grid size-6 place-items-center rounded-[2px] text-num-row ${x.result.r === "W" ? "bg-good text-good-foreground" : "bg-input text-foreground"}`} aria-label={says ? `${x.result.r === "W" ? "won" : x.result.r === "L" ? "lost" : "tied"}, took ${says}` : undefined}>{says ?? x.result.r}</b>;
  }
  if (g.plays.blocks.includes("boots") && x.held && x.points !== null) {
    return (
      <span className="relative">
        <b className={`type-num text-num-row ${x.best ? "text-foreground" : "text-muted-foreground"}`}>{num(x.points)}</b>
        {!!x.left?.length && <i aria-label="one went home" className="absolute -right-1.5 top-0 size-1.5 rounded-full bg-live" />}
      </span>
    );
  }
  if (x.points === null) return <span className="text-detail text-muted-foreground">–</span>;
  const v = k === "race" ? (x.total ?? 0) : x.points;
  if (x.provisional) return <b data-provisional className="type-num rounded-[2px] px-1 text-num-row text-muted-foreground shadow-[inset_0_0_0_1.5px_var(--edge)]">{num(v)}</b>;
  return <b className={`type-num text-num-row ${x.won ? "rounded-[2px] bg-good px-1 text-good-foreground" : x.best ? "text-foreground" : "text-muted-foreground"}`}>{num(v)}</b>;
}

/**
 * Round 5 (B2): a pool's night on the grid. The face is the pick; its badge is the night's outcome, a wrong second
 * pick that counted included: stayed (a tick), went home (a cross), forgiven (a shield, quiet), bought back (an arrow, the chyron's
 * line); a skipped night is a dash, never a miss; a second pick that counted is a pip at the square's foot. One glyph a square, so
 * it reads at 30 columns.
 */
function NightCell({ g, pk, tile = false, bare = false }: { g: GameView; pk: NonNullable<Square["pick"]>; tile?: boolean; bare?: boolean }) {
  const kind = nightKind(pk);
  if (kind === "skipped") return <Minus data-night="skipped" className="size-4 text-muted-foreground" aria-label="skipped: nobody left to pick" />;
  const deciding = pk.correct !== false && pk.second && !pk.second.void && pk.second.correct === false ? pk.second.id : pk.id;
  const c = deciding ? g.cast.find((f) => f.id === deciding) : undefined;
  return (
    <span className="relative block size-6" data-night-cell={kind ?? "waiting"}>
      {c ? <Face src={c.photo} name={c.name} className={`size-6 rounded-[2px] text-[10px] ${kind && kind !== "stayed" ? "opacity-50 grayscale" : ""}`} /> : <span aria-label="No pick" className={`block size-6 rounded-[2px] ${bare ? "bg-background/40" : "border border-dashed border-edge"}`} />}
      {/* Every pick (A7): the dim says went home; no tick or cross (the cell's sheet says it in words). */}
      {kind && !bare && <NightBadge kind={kind} cost={pk.boughtBack} className={tile ? "absolute -bottom-[3px] -right-[7px] size-3" : "absolute -right-[5px] -top-[5px] size-3.5"} />}
      {pk.second && !pk.second.void && <i role="img" data-night-second aria-label="a second pick counted" className="absolute -bottom-[5px] left-1/2 h-[3px] w-3 -translate-x-1/2 rounded-full bg-foreground" />}
    </span>
  );
}

/** Round 5 (B2): the marks a pool's grid uses, named once under it. */
function nightKey(g: GameView): ReactNode[] {
  if (g.plays.kind !== "pick") return [];
  const all = Object.values(g.plays.rows).flat().map((s) => s.pick).filter((p): p is NonNullable<Square["pick"]> => !!p);
  const out: ReactNode[] = [];
  if (all.some((p) => nightKind(p) === "forgiven")) out.push(<span key="f" className="inline-flex items-center gap-1"><NightBadge kind="forgiven" className="size-3.5" />wrong, forgiven</span>);
  if (all.some((p) => nightKind(p) === "missed")) out.push(<span key="m" className="inline-flex items-center gap-1"><NightBadge kind="missed" className="size-3.5" />no pick, missed</span>);
  if (all.some((p) => nightKind(p) === "bought")) out.push(<span key="b" className="inline-flex items-center gap-1"><NightBadge kind="bought" className="size-3.5" />out of lives, bought back in</span>);
  if (all.some((p) => p.skipped)) out.push(<span key="s" className="inline-flex items-center gap-1"><Minus className="size-3" aria-hidden />skipped: nobody left to pick</span>);
  if (all.some((p) => p.second && !p.second.void)) out.push(<span key="2" className="inline-flex items-center gap-1"><i aria-hidden className="h-[3px] w-3 rounded-full bg-foreground" />a second pick counted</span>);
  return out;
}

/**
 * Round 5 (B2, Designs needed 21): how the couch does against the bot, as far as you've seen: a row a person, the questions they
 * beat it on against those it beat them on, on one scale (Round 3's record bar), and the bot's own right calls in the heading.
 */
export function AgainstTheBot({ g }: { g: GameView }) {
  const bot = g.bot;
  if (!bot || !bot.called) return null;
  const rows = g.table.filter((r) => !r.bot).map((r) => ({ r, level: 0, ...(bot.vs[r.playerId] ?? { beat: 0, beaten: 0 }) }));
  const most = Math.max(1, ...rows.map((x) => x.beat + x.beaten + (x.level ?? 0)));
  const part = (k: number, n: number) => (k ? `max(72px, ${(k / Math.max(1, n)) * 100}%)` : "0px");
  return (
    <section className="mx-4 mt-6" data-against-bot>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <h2 className="type-caption text-[24px]">Against the bot</h2>
        <small className="text-detail text-muted-foreground">
          The bot: {bot.right} of {bot.called} right
        </small>
      </div>
      {rows.map(({ r, beat, beaten, level = 0 }) => {
        const n = beat + beaten + level;
        const who = r.you ? "You" : r.name.split(" ")[0];
        return (
          <div key={r.playerId} data-bot-person={r.name} className="grid min-h-11 grid-cols-[26px_52px_minmax(0,1fr)] items-center gap-2.5 border-t border-border py-1.5">
            <Avatar id={r.userId ?? r.playerId} name={r.name} size={26} />
            <span className="truncate text-row font-semibold">{r.you ? "You" : r.name.split(" ")[0]}</span>
            {n ? (
              <span role="img" className="flex h-6 min-w-0 gap-px" style={{ width: `max(${[beat, level, beaten].filter(Boolean).length * 76}px, ${(n / most) * 100}%)` }} aria-label={`${who}: beat the bot on ${beat}, level on ${level}, the bot won on ${beaten}`}>
                {beat > 0 && <i className="type-num grid h-full place-items-center whitespace-nowrap bg-foreground px-1.5 text-detail not-italic leading-6 text-background" style={{ flex: `1 1 ${part(beat, n)}` }}>{`beat it ${beat}`}</i>}
                {level > 0 && <i className="type-num grid h-full place-items-center whitespace-nowrap bg-secondary px-1.5 text-detail not-italic leading-6 text-foreground" style={{ flex: `1 1 ${part(level, n)}` }}>{`level ${level}`}</i>}
                {beaten > 0 && <i className="type-num grid h-full place-items-center whitespace-nowrap bg-input px-1.5 text-detail not-italic leading-6 text-foreground" style={{ flex: `1 1 ${part(beaten, n)}` }}>{`it won ${beaten}`}</i>}
              </span>
            ) : (
              <span className="text-detail text-muted-foreground">Even so far</span>
            )}
          </div>
        );
      })}
      <p className="mt-2 text-detail leading-snug text-muted-foreground">Beat it: you were right and the bot wasn&apos;t. Level: you both were, so nobody scored. It won: the bot was right and you weren&apos;t.</p>
    </section>
  );
}

/** The next episode: yours Due (white, never yellow: the strip above is the one yellow), Set, or –; anyone else's Set or –. */
export function NextCell({ set, you, due }: { set: boolean | null | undefined; you: boolean; due: boolean }) {
  // Lane 4, A20: marks, not "DUE" and "SET" boxes (caps codes; words don't fit the 30 px column): a tick once it's in (a tick means one
  // thing everywhere: done), an open ring for your own still to make, a dash for someone else's not in yet.
  if (you && due && !set) return <i data-next="due" role="img" aria-label="Your move, not made yet" className="block size-[14px] rounded-full shadow-[inset_0_0_0_2px_var(--foreground)]" />;
  if (set === undefined || set === null) return null;
  return set ? <Check data-next="set" role="img" aria-label="In" className="size-4 text-foreground" strokeWidth={3} /> : <span data-next="not" aria-label="Not yet" className="text-detail text-muted-foreground">–</span>;
}

// ---------- You ----------

/** You, the page itself under a big header (the couch framed above): your place, your sheet's door, what's yours of the twists, then
 *  your own sheet's strip and latest episode. */
export function YouSection({ g, m, show, seasonId, drill }: { g: GameView; m: PageModel; show: ShowData; seasonId: string; drill: DrillState }) {
  const r = g.you!;
  const [episode, setEpisode] = useState<number | null>(null);
  const place = r.rank.startsWith("T") ? `Tied ${ordinal(Number(r.rank.slice(1)))}` : ordinal(r.place);
  return (
    <section className="mt-8" data-game-you>
      <div className="mx-4 flex items-center gap-3">
        <Avatar id={r.userId ?? r.playerId} name={r.name} size={40} />
        <div className="min-w-0">
          <b className="type-caption block text-[28px] leading-none">You</b>
          <small className="mt-1 block text-detail text-muted-foreground">
            {/* Lane 6 part 22: nothing counted as far as you've seen (a result hidden, a game to come): who's playing, never "Tied 1st
                of 3 · 0 points" over a table of dashes. */}
            {g.plays.episodes.length || g.early != null ? `${place} of ${g.players} · ${totalWords(g, r)}` : `${g.players} playing`}
          </small>
        </div>
        <button type="button" data-door-you onClick={() => drill.open({ kind: "person", playerId: r.playerId, episode })} className="ml-auto inline-flex min-h-11 flex-none items-center gap-0.5 text-body-small font-semibold">
          Your sheet
          <ChevronRight className="size-4" aria-hidden />
        </button>
      </div>
      <div className={`mx-4 mt-4 ${g.plays.kind === "staged" ? "hidden" : ""}`}>
        <PersonBody g={g} show={show} seasonId={seasonId} rules={m.rules} r={r} episode={episode} onEpisode={setEpisode} go={drill} onClose={() => {}} compact />
      </div>
    </section>
  );
}
