"use client";

import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import type { LiveGames, LiveSeen, ScoreIt } from "../data";
import { FoldMark, gameMark } from "../ui/fold";
import { CastFace, whatOf } from "./live-view";
import { tonightOf } from "./live-cast-card";
import { gameLine, useGameChanges } from "./live-cards";

// The watch along's layout round (docs/design-round/wa-layout-shape.md): the parts the three layouts share and the ones each has.
// A · the dock (two rows of fixed height over the chat: your games as chips, the newest moment), B · the stream (the chips small as
// one ribbon; a moment as a card in the chat), C · tabs (one connected strip: Chat, Tonight, Games). Development only, until the
// user picks one (src/new/watch-layout.tsx).

type Game = LiveGames["games"][number];

/** How long a change keeps its "+1.5" (and a game behind the token its place in the row). */
const CHANGED_MS = 8000;
/** At most this many games' chips; the rest behind one "+N More" token (PFD R3: a count beyond what fits is one token). */
const SHOWN = 3;

export type ChipChange = { plus: string | null; key: string };
/**
 * Each game's change for 8 s, once its place or total moves for you (the check: "a score that moves you is silent"): the chip's
 * number rolls and says "+1.5"; the moment line says which game ("LL +1.5"). The chips never move (the eye learns where each lives).
 */
export function useChipChanges(games: Game[], sc: ScoreIt | null) {
  const changes = useGameChanges(games, sc);
  const keys = games.map((g) => `${g.leagueId}=${changes.get(g.leagueId)?.key ?? ""}`).join("|");
  const [was, setWas] = useState<{ keys: string; fresh: Record<string, ChipChange>; last: string | null }>({ keys, fresh: {}, last: null });
  if (was.keys !== keys) {
    const before = new Map(was.keys.split("|").map((x) => x.split("=") as [string, string]));
    const moved = games.filter((g) => {
      const k = changes.get(g.leagueId)?.key ?? "";
      return !!k && before.has(g.leagueId) && before.get(g.leagueId) !== k;
    });
    const fresh = { ...was.fresh };
    for (const g of moved) fresh[g.leagueId] = { plus: changes.get(g.leagueId)?.plus ?? null, key: changes.get(g.leagueId)!.key };
    setWas({ keys, fresh, last: moved.length ? moved[moved.length - 1].leagueId : was.last });
  }
  const any = Object.keys(was.fresh).length > 0;
  useEffect(() => {
    if (!any) return;
    const t = window.setTimeout(() => setWas((w) => ({ ...w, fresh: {}, last: null })), CHANGED_MS);
    return () => window.clearTimeout(t);
  }, [any, was.fresh]);
  const last = was.last ? games.find((g) => g.leagueId === was.last) : null;
  const plus = was.last ? was.fresh[was.last]?.plus : null;
  return { fresh: was.fresh, gain: last && plus ? `${gameMark(last.leagueId, last.name).letters} ${plus}` : null };
}

/** The cast's chip: two of who's still in and how many, tonight's leavers taken off. */
function CastChip({ sc, results, onOpen, small }: { sc: ScoreIt; results: LiveSeen[]; onOpen: () => void; small?: boolean }) {
  const left = tonightOf(results, sc).left;
  const still = sc.cast.filter((c) => !left.has(c.name));
  return (
    <button
      type="button"
      data-wa-chip="cast"
      onClick={onOpen}
      aria-label={`The cast: ${still.length} still in`}
      className={`nd-press flex flex-none items-center gap-2 px-2.5 ${small ? "h-9" : "h-[52px]"}`}
    >
      <span className="flex">
        {still.slice(0, small ? 1 : 2).map((c, i) => (
          <span key={c.name} className={i ? "-ml-2" : ""}>
            <CastFace name={c.name} sc={sc} size={small ? 22 : 26} />
          </span>
        ))}
      </span>
      <span className="flex flex-col items-start leading-none">
        <b className={`type-num ${small ? "text-[17px]" : "text-[22px]"}`}>{still.length}</b>
        {!small && <small className="mt-1 whitespace-nowrap text-[11px] font-bold uppercase tracking-[0.04em] text-muted-foreground">Still in</small>}
      </span>
    </button>
  );
}

/**
 * Your games as chips, one connected panel that never scrolls: each game's mark, your place in the italic numerals (26 px) and its
 * colour along the chip's foot (A); the ribbon's small form (B). One game is one wide chip with its name and line. Three at most, then
 * "+N More" (the stack in a sheet); a game behind it that just changed takes the third place for its 8 s. The cast's chip last (it's
 * the least personal number), and only while there's room (three games or fewer: beyond, it's the stack's first card). `onOpen`:
 * "cast", "more" or the game's fold id ("g:<league>").
 */
export function GameChips({ games, sc, n, results, onOpen, fresh, small = false }: { games: Game[]; sc: ScoreIt | null; n: number; results: LiveSeen[]; onOpen: (id: string) => void; fresh: Record<string, ChipChange>; small?: boolean }) {
  const wide = games.length === 1 && !small;
  let shown = games.length > SHOWN ? games.slice(0, SHOWN) : games;
  const behind = games.slice(SHOWN).find((g) => fresh[g.leagueId]);
  if (behind) shown = [...games.slice(0, SHOWN - 1), behind];
  const more = games.length - shown.length;
  return (
    <div data-wa-chips={games.length} role="group" aria-label="Your games" className="flex min-w-0 [&>*+*]:border-l [&>*+*]:border-border">
      {shown.map((g) => {
        const line = gameLine(g, sc, n);
        const { letters, color } = gameMark(g.leagueId, g.name);
        const ch = fresh[g.leagueId];
        const place = line.place;
        const streak = place?.small === "in a row";
        // The number rolls only when it changed (nothing plays on first paint).
        const num = place ? (
          <b key={ch?.key ?? "at-rest"} className={`type-num leading-none ${ch ? "motion-safe:animate-[count-roll_.2s_cubic-bezier(.16,1,.3,1)_both]" : ""} ${small ? "text-[17px]" : "text-[26px]"}`}>
            {place.big}
          </b>
        ) : (
          <b className={`type-num leading-none text-muted-foreground ${small ? "text-[15px]" : "text-[20px]"}`}>{g.rows.length}</b>
        );
        const gain = ch?.plus ? <small data-wa-plus className="type-num text-[13px] text-good">{ch.plus}</small> : null;
        const label = `${g.name}: ${place ? `${place.big}${place.small ? ` ${place.small}` : ""}` : line.fact}${ch?.plus ? `, ${ch.plus}` : ""}`;
        if (wide)
          return (
            <button key={g.leagueId} type="button" data-wa-chip={g.leagueId} aria-label={label} onClick={() => onOpen(`g:${g.leagueId}`)} className="nd-press relative flex h-[52px] min-w-0 flex-1 items-center gap-2.5 px-2.5 text-left">
              <FoldMark color={color}>{letters}</FoldMark>
              <span className="min-w-0 flex-1 leading-tight">
                <b className="block truncate text-[15px] font-semibold">{g.name}</b>
                <small className="block truncate text-[13px] text-muted-foreground">{line.fact}</small>
              </span>
              <span className="flex flex-none flex-col items-end">
                <span className="flex items-baseline gap-1">
                  {gain}
                  {num}
                </span>
                {place?.small && <small className="type-num text-[11px] text-muted-foreground">{place.small}</small>}
              </span>
              <i aria-hidden className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: color }} />
            </button>
          );
        return (
          <button
            key={g.leagueId}
            type="button"
            data-wa-chip={g.leagueId}
            aria-label={label}
            onClick={() => onOpen(`g:${g.leagueId}`)}
            className={`nd-press relative flex items-center justify-center gap-1.5 px-2 ${small ? "h-9 flex-none" : "h-[52px] min-w-0 flex-1"}`}
          >
            <span aria-hidden className={`grid flex-none place-items-center rounded-[2px] font-extrabold text-chyron-foreground ${small ? "size-5 text-[11px]" : "size-[22px] text-[11px]"}`} style={{ background: color }}>
              {letters}
            </span>
            <span className="flex flex-col items-start leading-none">
              <span className="flex items-baseline gap-1">
                {num}
                {gain}
              </span>
              {streak && !small && <small className="mt-0.5 whitespace-nowrap text-[11px] font-bold uppercase text-muted-foreground">in a row</small>}
            </span>
            {!small && <i aria-hidden className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: color }} />}
          </button>
        );
      })}
      {more > 0 && (
        <button type="button" data-wa-more={more} aria-label={`${more} more games`} onClick={() => onOpen("more")} className={`nd-press flex flex-none flex-col items-center justify-center leading-none ${small ? "h-9 w-12" : "h-[52px] w-16"}`}>
          <b className={`type-num ${small ? "text-[15px]" : "text-[22px]"}`}>+{more}</b>
          {!small && <small className="mt-1 text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground">More</small>}
        </button>
      )}
      {sc && games.length <= SHOWN && <CastChip sc={sc} results={results} small={small} onOpen={() => onOpen("cast")} />}
    </div>
  );
}

/** The newest moment you've seen tonight, as the feed draws it in a line: when, a face, what. */
export function newestOf(results: LiveSeen[]): LiveSeen | null {
  return results.reduce<LiveSeen | null>((a, r) => (!a || r.at > a.at ? r : a), null);
}

/** A result in a line's words ("Aaliyah won Immunity"), its face's name, who scored it. */
function said(r: LiveSeen, sc: ScoreIt) {
  const w = whatOf(r.result!, sc);
  const what = w.what && !w.who.toLowerCase().includes(w.what.toLowerCase()) ? `${w.who} · ${w.what}` : w.who;
  const by = r.research ? "research" : r.mine ? (r.by.length > 1 ? `you and ${r.by.length - 1} more` : "you") : r.names.length > 1 ? `${r.names[0]} and ${r.names.length - 1} more` : (r.names[0] ?? "");
  return { what, face: r.result!.people[0] ?? null, by, stage: w.what };
}

/**
 * The dock's second row (A): the newest moment and how many tonight, a tap from the feed; a call waiting on you takes its place
 * until it's answered; nothing scored yet, the night's stages as doors (`empty`).
 */
export function MomentRow({ results, sc, time, call, gain, onTonight, onCall, empty }: { results: LiveSeen[]; sc: ScoreIt | null; time: (ms: number) => string; call: { id: string; who: string; ask: string } | null; gain: string | null; onTonight: () => void; onCall: (id: string) => void; empty: React.ReactNode }) {
  if (call)
    return (
      <button type="button" data-wa-moment="call" onClick={() => onCall(call.id)} className="nd-press flex h-11 w-full items-center gap-2.5 px-3 text-left">
        <i aria-hidden className="size-2 flex-none rounded-full bg-chyron-line" />
        <span className="min-w-0 flex-1 truncate text-[15px]">
          <b className="font-semibold">{call.who} asks</b> <span className="text-muted-foreground">{call.ask}</span>
        </span>
        <span className="flex h-8 flex-none items-center rounded-[2px] px-2.5 text-[12.5px] font-bold uppercase italic tracking-[0.03em] outline-1 -outline-offset-1 outline-border">Answer</span>
      </button>
    );
  const r = newestOf(results);
  if (!r || !sc) return <div data-wa-moment="empty" className="flex h-11 items-center overflow-x-auto px-2 [scrollbar-width:none]">{empty}</div>;
  const s = r.covered || !r.result ? null : said(r, sc);
  return (
    <button type="button" data-wa-moment={r.id} onClick={onTonight} className="nd-press flex h-11 w-full items-center gap-2 px-3 text-left">
      <span className="type-num flex-none text-[14px] text-muted-foreground">{time(r.at)}</span>
      {s?.stage && <span className="flex-none rounded-[2px] bg-quiet-tag px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground">{s.stage}</span>}
      {s?.face ? <CastFace name={s.face} sc={sc} size={24} /> : <span aria-hidden className="held-hatch size-6 flex-none rounded-[3px]" />}
      <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">
        {s ? whatOf(r.result!, sc).who : <span className="text-muted-foreground">A result · covered</span>}
        {gain && <span data-wa-gain className="type-num ml-1.5 font-normal text-good">· {gain}</span>}
      </span>
      <span className="flex flex-none items-center gap-0.5 text-[13px] font-bold text-muted-foreground">
        Tonight <span className="type-num text-[15px] text-foreground">{results.length}</span>
        <ChevronRight className="size-4" aria-hidden />
      </span>
    </button>
  );
}

/** B: a moment as a card in the chat at its time: the stage in quiet caps, the face, what happened, who scored it. */
export function MomentCard({ r, sc, when, onTap }: { r: LiveSeen; sc: ScoreIt; when: string; onTap?: () => void }) {
  const s = said(r, sc);
  return (
    <li data-chat-result={r.id} data-chat-moment className="motion-safe:animate-[chat-in_.22s_cubic-bezier(.2,.8,.3,1)_both]">
      <button type="button" onClick={onTap} disabled={!onTap} className="nd-press grid w-full grid-cols-[auto_1fr_auto] items-center gap-2.5 rounded-[4px] bg-plate px-2.5 py-2 text-left">
        {s.face ? <CastFace name={s.face} sc={sc} size={36} /> : <span aria-hidden className="size-9" />}
        <span className="min-w-0">
          <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
            <span className="type-num text-[12px] normal-case tracking-normal">{when}</span>
            {s.stage && <span className="truncate">{s.stage}</span>}
          </span>
          <b className="block truncate text-[15px] font-semibold">{whatOf(r.result!, sc).who}</b>
          <small className="block truncate text-[12.5px] text-muted-foreground">Scored by {s.by}</small>
        </span>
        {onTap && <ChevronRight className="size-4 text-muted-foreground" aria-hidden />}
      </button>
    </li>
  );
}

/** C: one connected strip of tabs (the game page's): the one you're on lifted with the ink's rule; a count or a place after a label,
 *  the needs-you dot in the chyron's line. */
export function WaTabs<T extends string>({ tabs, on, onTab }: { tabs: { id: T; label: string; value?: string | null; dot?: boolean }[]; on: T; onTab: (id: T) => void }) {
  return (
    <div role="tablist" aria-label="The watch along" data-wa-tabs className="mx-4 mt-2 grid flex-none auto-cols-fr grid-flow-col gap-[3px] rounded-[3px] bg-card p-[3px]">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={on === t.id}
          data-wa-tab={t.id}
          onClick={() => onTab(t.id)}
          className={`relative flex h-10 items-center justify-center gap-1.5 rounded-[2px] text-[16px] font-black uppercase italic tracking-[0.01em] [font-stretch:62%] ${on === t.id ? "chosen" : "text-muted-foreground"}`}
        >
          {t.label}
          {t.value && <span className="type-num text-[15px] not-italic text-foreground">{t.value}</span>}
          {t.dot && <i aria-label="Needs you" className="absolute right-2 top-2 size-2 rounded-full bg-chyron-line" />}
        </button>
      ))}
    </div>
  );
}

/** The dock's panel (A): two rows on one panel with a hairline between, its height the same whatever the count. */
export function Dock({ top, bottom }: { top: React.ReactNode; bottom?: React.ReactNode }) {
  return (
    <section data-wa-dock aria-label="Your games and tonight" className="mx-4 mt-2 flex-none overflow-hidden rounded-[4px] bg-card [&>*+*]:border-t [&>*+*]:border-border">
      <div>{top}</div>
      {bottom && <div>{bottom}</div>}
    </section>
  );
}
