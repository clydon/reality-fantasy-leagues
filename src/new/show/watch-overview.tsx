"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronRight, X } from "lucide-react";
import { fullLines } from "@/lib/game/bingo";
import { useEpisodeBingo, useEpisodeCalls, type CallQuestion, type LiveGames, type LiveSeen, type ScoreIt } from "../data";
import { FoldMark, gameMark } from "../ui/fold";
import { Hearts } from "../ui/hearts";
import { CastFace, firstOf, whatOf } from "./live-view";
import { useGameChanges } from "./live-cards";
import { CardMini, squaresToLine } from "./bingo";

// The watch along's overview (docs/design-round/wa-overview-intent.md, -pfd.md, -shape.md; the user, 2026-12-19: "a quick reference
// up (show what our picks were, our lineup, predictions, etc) ... With shows it's also very important to have the cast quick
// reference component"): over the split's seam, Yours (a chip a game with your place, a Calls chip pinned at the end, then the chosen
// game's people as faces with names and tonight's points) above the reference (the cast rail; a sport's field). The chips never move
// and nothing chooses for you; a change for you lands on its chip, on the face and as a card in the chat. The face book carries no
// game marks (the user, 2026-12-02: "don't mark players at all").

type Game = LiveGames["games"][number];

/** A call as the overview reads it (show-calls.ts CallView): yours, its stage's word, and how it came out as far as you've seen. */
export type YourCall = {
  id: string;
  question: string;
  yours: string | null;
  openness: string;
  segmentName: string | null;
  decision: { answer: string | null; covered: boolean } | null;
};

/** How long a change keeps its "+1.5" and the green rule along its chip's foot. */
const CHANGED_MS = 8000;

export type ChipChange = { plus: string | null; key: string };
/**
 * Each game's change for 8 s, once your place or total moves (the chip's place rolls and "+1.5" rises out of it). `line`: the
 * newest change said once for a screen reader ("Lineup League: up 1.5, now 1st").
 */
export function useChipChanges(games: Game[], sc: ScoreIt | null) {
  const changes = useGameChanges(games, sc);
  const keys = games.map((g) => `${g.leagueId}=${changes.get(g.leagueId)?.key ?? ""}`).join("|");
  const [was, setWas] = useState<{ keys: string; fresh: Record<string, ChipChange>; line: string | null }>({ keys, fresh: {}, line: null });
  if (was.keys !== keys) {
    const before = new Map(was.keys.split("|").map((x) => x.split("=") as [string, string]));
    const moved = games.filter((g) => {
      const k = changes.get(g.leagueId)?.key ?? "";
      return !!k && before.has(g.leagueId) && before.get(g.leagueId) !== k;
    });
    const fresh = { ...was.fresh };
    for (const g of moved) fresh[g.leagueId] = { plus: changes.get(g.leagueId)?.plus ?? null, key: changes.get(g.leagueId)!.key };
    const said = moved.map((g) => {
      const plus = changes.get(g.leagueId)?.plus;
      const chip = changes.get(g.leagueId)?.chip;
      return `${g.name}: ${[plus ? `up ${plus.replace(/^\+/, "")}` : null, chip ? chip.toLowerCase() : null].filter(Boolean).join(", ") || "changed"}.`;
    });
    setWas({ keys, fresh, line: said.length ? said.join(" ") : was.line });
  }
  const any = Object.keys(was.fresh).length > 0;
  useEffect(() => {
    if (!any) return;
    const t = window.setTimeout(() => setWas((w) => ({ ...w, fresh: {} })), CHANGED_MS);
    return () => window.clearTimeout(t);
  }, [any, was.fresh]);
  return { fresh: was.fresh, line: was.line };
}

const num = (x: number) => String(Math.round(x * 10) / 10);

/** The chosen chip as kept on this phone per season (a league's id or "calls"); `lensOf` reads it against the chips there are. */
export function useLens(seasonId: string | null): [string | null, (id: string) => void] {
  const key = seasonId ? `gys-wa-lens:${seasonId}` : null;
  const [kept, setKept] = useState<{ key: string | null; id: string | null }>(() => ({ key, id: readLens(key) }));
  if (kept.key !== key) setKept({ key, id: readLens(key) });
  const choose = (id: string) => {
    setKept({ key, id });
    try {
      if (key) localStorage.setItem(key, id);
    } catch {
      // A private window: the choice lasts the visit.
    }
  };
  return [kept.id, choose];
}
function readLens(key: string | null): string | null {
  try {
    return key ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}
/** The chosen chip: the kept one while it's still there, else your first game. Nothing ever chooses for you. */
export const lensOf = (kept: string | null, ids: string[]): string | null => (kept && ids.includes(kept) ? kept : (ids[0] ?? null));

/** A game's word for its chip: the first word of its name that says something ("Lineup" League, "Pool" Party, "Fire" Tokens Cup). */
export function chipWord(name: string): string {
  const words = name.replace(/[^\p{L}\p{N}\s'-]/gu, "").split(/\s+/).filter(Boolean);
  return words.find((w) => !/^(the|a|an|my|our|zt)$/i.test(w)) ?? words[0] ?? name;
}

/** The chip's name tag: its word in condensed caps (the game's colour runs along the chip's foot: `Foot`); the full name is its label.
 *  `square`: the colour before the word instead (the moment card's tags, where there's no chip to carry it). */
export function Tag({ id, name, on = false, square = false }: { id: string; name: string; on?: boolean; square?: boolean }) {
  const { color } = gameMark(id, name);
  const word = chipWord(name);
  // A long word a step smaller, so six games' words fit whole at 390 (never a cut word: "BLINDSI…" read as nothing).
  const size = word.length > 8 ? "text-[9.5px]" : word.length > 6 ? "text-[10px]" : "text-badge";
  return (
    <span aria-hidden className="flex min-w-0 max-w-full items-center justify-center gap-1 px-0.5">
      {square && <i className="size-[7px] flex-none rounded-[1px]" style={{ background: color }} />}
      <span className={`min-w-0 whitespace-nowrap ${size} font-extrabold uppercase leading-none tracking-[0.01em] [font-stretch:70%] ${on ? "text-foreground" : "text-muted-foreground"}`}>{word}</span>
    </span>
  );
}

/**
 * Row 1: your games as chips, one connected strip (a tablist): the game's tag over your place, the chosen one lifted. One game is
 * one wide chip with its whole name. The Calls chip is pinned at the end (your right calls tonight, the needs-you dot while one waits
 * on you). Past what fits at 44 px a chip, the games scroll under a fade; Calls stays put. A change: the place rolls, "+1.5" rises,
 * a green rule along the chip's foot for 8 s.
 */
export function GameChips({ games, calls, chosen, onChoose, fresh, waiting }: { games: Game[]; calls: { right: number; decided: number } | null; chosen: string | null; onChoose: (id: string) => void; fresh: Record<string, ChipChange>; waiting: boolean }) {
  const ids = [...games.map((g) => g.leagueId), ...(calls ? ["calls"] : [])];
  // Changed chips you haven't chosen since (the quiet dot): a change lands, its chip keeps the dot until you choose it.
  // Kept as the chip changes do (useChipChanges): worked out in render when a change or the choice moves, never in an effect.
  const freshKeys = Object.entries(fresh).map(([id, c]) => `${id}=${c.key}`).join("|");
  const [dots, setDots] = useState<{ keys: string; chosen: string | null; ids: string[] }>({ keys: freshKeys, chosen, ids: [] });
  if (dots.keys !== freshKeys || dots.chosen !== chosen) {
    const landed = freshKeys && dots.keys !== freshKeys ? freshKeys.split("|").map((x) => x.split("=")[0]) : [];
    setDots({ keys: freshKeys, chosen, ids: [...new Set([...dots.ids, ...landed])].filter((id) => id !== chosen) });
  }
  const unseen = new Set(dots.ids);
  const box = useRef<HTMLDivElement>(null);
  // The chosen chip in view on open (at 8 games the strip scrolls).
  useEffect(() => {
    box.current?.querySelector<HTMLElement>("[aria-selected=true]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, []);
  const key = (e: React.KeyboardEvent) => {
    const at = ids.indexOf(chosen ?? "");
    const to = e.key === "ArrowRight" ? at + 1 : e.key === "ArrowLeft" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? ids.length - 1 : null;
    if (to == null || to < 0 || to >= ids.length) return;
    e.preventDefault();
    onChoose(ids[to]);
    requestAnimationFrame(() => box.current?.parentElement?.querySelector<HTMLElement>(`[data-wa-chip="${CSS.escape(ids[to])}"]`)?.focus());
  };
  const wide = games.length === 1;
  const chip = (g: Game) => {
    const me = g.rows.find((r) => r.you) ?? null;
    const ch = fresh[g.leagueId];
    const on = chosen === g.leagueId;
    // The lead's chip form over the season at your moment (the game-type plan: "2nd", "2 lives", "New", "Won"), never tonight's alone.
    const form = chipForm(g);
    const label = `${g.name}, ${g.life?.line ?? g.lead.line}${ch?.plus ? `, up ${ch.plus.replace(/^\+/, "")} tonight` : ""}`;
    const rise = ch?.plus ? (
      <small key={ch.key} aria-hidden data-wa-plus className="type-num pointer-events-none absolute right-1 top-0.5 text-[12px] leading-none text-good motion-safe:animate-[chat-in_.3s_cubic-bezier(.16,1,.3,1)_both] [--rise:6px]">
        {ch.plus}
      </small>
    ) : null;
    // A change you haven't looked at keeps a quiet dot until you choose its chip (the user: "dot yes, no buzz").
    const foot = unseen.has(g.leagueId) && !on ? <i aria-hidden data-wa-unseen className="absolute right-1 top-1 size-1.5 rounded-full bg-good" /> : null;
    const roll = ch ? "motion-safe:animate-[count-roll_.2s_cubic-bezier(.16,1,.3,1)_both]" : "";
    // A pool on lives (A13): its hearts, up to four; past four the number ("5 lives").
    const hearts = !form.word && /^li(fe|ves)$/.test(form.unit) && Number(form.num) >= 1 && Number(form.num) <= 4 ? Number(form.num) : null;
    const numeral = hearts ? (
      <b key={ch?.key ?? "at-rest"} data-wa-hearts className={`flex items-center leading-none ${roll}`}>
        <Hearts left={hearts} of={hearts} size={wide ? 12 : 10} />
      </b>
    ) : form.word ? (
      <b key={ch?.key ?? "at-rest"} className={`type-caption whitespace-nowrap leading-none ${roll} ${form.tone === "good" ? "text-good" : form.tone === "muted" ? "text-muted-foreground" : ""} text-row`}>
        {form.word}
      </b>
    ) : (
      <b key={ch?.key ?? "at-rest"} className={`flex items-baseline gap-0.5 leading-none ${roll}`}>
        <span className={`type-num ${me ? "" : "text-muted-foreground"} ${wide ? "text-[22px]" : "text-[20px]"}`}>{form.num}</span>
        {form.unit && <small className="text-badge font-bold text-muted-foreground">{form.unit}</small>}
      </b>
    );
    if (wide)
      return (
        <button
          key={g.leagueId}
          type="button"
          role={calls ? "tab" : undefined}
          aria-selected={calls ? on : undefined}
          tabIndex={calls && !on ? -1 : 0}
          data-wa-chip={g.leagueId}
          aria-label={label}
          onClick={() => onChoose(g.leagueId)}
          className={`nd-press relative flex h-12 min-w-0 flex-1 items-center gap-2.5 px-3 text-left ${calls && on ? "chosen" : ""}`}
        >
          <i aria-hidden className="size-[9px] flex-none rounded-[1px]" style={{ background: gameMark(g.leagueId, g.name).color }} />
          <b className="min-w-0 flex-1 truncate text-row font-semibold">{g.name}</b>
          <span className="flex flex-none items-baseline gap-1">{numeral}</span>
          {rise}
          {foot}
        </button>
      );
    return (
      <button
        key={g.leagueId}
        type="button"
        role="tab"
        aria-selected={on}
        tabIndex={on ? 0 : -1}
        data-wa-chip={g.leagueId}
        aria-label={label}
        onClick={() => onChoose(g.leagueId)}
        className={`nd-press relative flex h-12 min-w-11 flex-1 shrink-0 basis-auto snap-start flex-col px-1.5 items-center justify-center gap-[3px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${on ? "chosen" : ""}`}
      >
        <Tag id={g.leagueId} name={g.name} on={on} square />
        {numeral}
        {rise}
        {foot}
      </button>
    );
  };
  // Each chip at least its word's width (lane 3 part 5: at eleven games "GUILLOTINE" ran into the next chip); few fill the row.
  const callsOn = chosen === "calls";
  return (
    <div className="flex min-w-0" role={wide && !calls ? undefined : "tablist"} aria-label="Your games" onKeyDown={key}>
      <div
        ref={box}
        data-wa-chips={games.length}
        className="flex min-w-0 flex-1 snap-x overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>*+*]:border-l [&>*+*]:border-border"
        style={games.length * 44 + (calls ? 56 : 0) > 356 ? { maskImage: "linear-gradient(to right, #000 calc(100% - 24px), transparent)", WebkitMaskImage: "linear-gradient(to right, #000 calc(100% - 24px), transparent)" } : undefined}
      >
        {games.map(chip)}
      </div>
      {calls && (
        <button
          type="button"
          role="tab"
          aria-selected={callsOn}
          tabIndex={callsOn ? 0 : -1}
          data-wa-chip="calls"
          aria-label={`Tonight's calls, ${calls.right} right${waiting ? ", one waits for your answer" : ""}`}
          onClick={() => onChoose("calls")}
          className={`nd-press relative flex h-12 w-14 flex-none flex-col items-center justify-center gap-[3px] border-l border-border focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${callsOn ? "chosen" : ""}`}
        >
          <small className="text-[10px] font-extrabold uppercase tracking-[0.06em] text-muted-foreground">Calls</small>
          {calls.decided ? (
            <b className="type-num flex items-center gap-0.5 text-num leading-none">
              <Check className="size-3 text-good" strokeWidth={3} aria-hidden />
              {calls.right}
            </b>
          ) : (
            <b aria-hidden className="h-5" />
          )}
          {waiting && <i aria-hidden data-wa-waiting className="absolute right-1 top-1 size-[7px] rounded-full bg-chyron-line motion-safe:animate-[chat-in_.2s_ease-out_both] [--rise:0px]" />}
        </button>
      )}
    </div>
  );
}

/** One of yours in the row: the face (a green rule along its top once it came true; the whole row is yours, so no rule otherwise), the
 *  first name, a second line. */
function Person({ name, sc, second, tone = "rest", onOpen, label }: { name: string; sc: ScoreIt; second: React.ReactNode; tone?: "rest" | "out" | "gone" | "right" | "wrong"; onOpen: () => void; label: string }) {
  const rule = tone === "right" ? "bg-good" : "bg-transparent";
  return (
    <button type="button" data-wa-person={name} aria-label={label} onClick={onOpen} className={`nd-press relative flex h-11 flex-none items-center gap-1.5 pr-1 text-left ${tone === "wrong" ? "opacity-55" : ""}`}>
      <span className={`relative ${tone === "out" || tone === "gone" ? "grayscale" : ""}`}>
        <CastFace name={name} sc={sc} size={28} mark={<i aria-hidden className={`absolute inset-x-0 top-0 h-[2px] ${rule}`} />} />
        {(tone === "out" || tone === "gone") && <i aria-hidden className="absolute inset-0 rounded-[4px] bg-card/55" />}
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <b className="block max-w-[52px] truncate text-[12.5px] font-semibold">{firstOf(sc, name)}</b>
        <span className="block text-[12px]">{second}</span>
      </span>
    </button>
  );
}

/** Where the watch along is, for a game whose night lives outside its state (lane 5: Weekly Calls' calls, Bingo Night's card): the
 *  show, the couch, and what's happened at your moment (who left tonight, which moments came up). */
export type OwnNight = { seasonId: string; couchId: string | null; left: Set<string>; happened: Set<string> };

/** A call at your moment (lane 5, C20): right once what it asks about is in at your moment (who left; a moment that came up), wrong
 *  once someone else left; a moment that hasn't come up yet is still open (it's settled with the results). */
function callAtMoment(q: CallQuestion, yours: string, night: OwnNight): boolean | null {
  if (q.kind === "cast") {
    if (!night.left.size) return null;
    const name = q.options.find((o) => o.key === yours)?.label ?? "";
    return night.left.has(name);
  }
  const moment = q.key.replace(/^m:/, "");
  if (night.happened.has(moment)) return yours === "yes";
  return null;
}

/** Weekly Calls' row (lane 5, C20): your calls tonight, a face for Who goes home? and the moment in words ("Journey? · No"), each
 *  wearing its mark once your clock reaches it (the Win Green tick lands; a wrong one fades with the muted cross). */
function CallsTonight({ n, sc, night, onFace }: { n: number; sc: ScoreIt | null; night: OwnNight; onFace: (name: string) => void }) {
  const c = useEpisodeCalls(night.seasonId, night.couchId, n);
  const d = c.data;
  if (!d) return <span className="flex h-11 items-center text-detail text-muted-foreground">{c.isPending ? "" : "Couldn't load your calls"}</span>;
  const mine = d.questions.filter((q) => d.mine[q.key]);
  if (!mine.length) return <span className="flex h-11 items-center text-detail text-muted-foreground">No calls from you for Ep {n}</span>;
  return (
    <>
      {mine.map((q) => {
        const yours = d.mine[q.key];
        const ok = callAtMoment(q, yours, night);
        const label = q.options.find((o) => o.key === yours)?.label ?? yours;
        if (q.kind === "cast" && sc)
          return (
            <Person
              key={q.key}
              name={label}
              sc={sc}
              tone={ok === true ? "right" : ok === false ? "wrong" : "rest"}
              second={
                <span className="flex items-center gap-1 text-muted-foreground">
                  {ok === true ? <Check className="size-3 text-good" strokeWidth={3} aria-hidden /> : ok === false ? <X className="size-3" strokeWidth={3} aria-hidden /> : null}
                  Goes home
                </span>
              }
              onOpen={() => onFace(label)}
              label={`Your call: ${label} goes home${ok === true ? ", right" : ok === false ? ", wrong" : ""}`}
            />
          );
        return (
          <span key={q.key} data-wa-call-own={q.key} aria-label={`Your call: ${q.what ?? q.lead} · ${label}${ok === true ? ", right" : ok === false ? ", wrong" : ""}`} className={`flex h-11 flex-none items-center gap-1.5 pr-1 ${ok === false ? "opacity-55" : ""}`}>
            <span className="flex min-w-0 flex-col leading-tight">
              <b className="block max-w-[150px] truncate text-detail font-semibold">{q.what ?? q.lead}</b>
              <span className="flex items-center gap-1 text-badge text-muted-foreground">
                {ok === true ? <Check className="size-3 text-good motion-safe:animate-[chip-land_.24s_cubic-bezier(.16,1,.3,1)_both]" strokeWidth={3} aria-hidden /> : ok === false ? <X className="size-3" strokeWidth={3} aria-hidden /> : null}
                {label}
              </span>
            </span>
          </span>
        );
      })}
    </>
  );
}

/** Bingo Night's row (lane 5, C22): your card as a mini and how far from a line. */
function CardTonight({ n, night }: { n: number; night: OwnNight }) {
  const q = useEpisodeBingo(night.seasonId, night.couchId, n);
  const b = q.data;
  if (!b || b.status === "none" || !b.squares.length) return <span className="flex h-11 items-center text-detail text-muted-foreground">{q.isPending ? "" : "No card for this episode"}</span>;
  const left = squaresToLine(b.squares, b.ticked);
  const lines = b.calls ? b.called.length : fullLines(b.squares, new Set(b.ticked)).length;
  return (
    <span data-wa-card={n} className="flex h-11 flex-none items-center gap-2.5">
      <CardMini squares={b.squares} ticked={b.ticked} />
      <span className="type-small text-muted-foreground">
        {lines ? `${lines} ${lines === 1 ? "line" : "lines"}${b.calls ? " called" : ""}` : b.status === "ready" ? "Ticks open at airtime" : left === 1 ? "1 square from a line" : `${left} squares from a line`}
      </span>
    </span>
  );
}

/** A chip's form (the game-type plan's chip form): a place ("2nd"), a number with its unit ("2 lives"), or a word ("New", "Won",
 *  "Starts"). The finale keeps the place on the chip; the row says "Finale". */
export function chipForm(g: Pick<Game, "lead" | "life">): { word: string | null; num: string; unit: string; tone: "ink" | "good" | "muted" } {
  const life = g.life && g.life.state !== "final" ? g.life : null;
  const form = (life?.chip || g.lead.chip || "–").trim();
  const tone = form === "Won" ? "good" : form === "Out" || form === "Starts" ? "muted" : "ink";
  const m = /^(\d+(?:\.\d+)?)(st|nd|rd|th)?(?: (.+))?$/.exec(form);
  if (!m) return { word: form, num: "", unit: "", tone };
  return { word: null, num: m[2] ? `${m[1]}${m[2]}` : m[1], unit: m[3] ?? "", tone };
}

/** The row's fact (the lead's words less the place, which the chip says), or the lifecycle's line. Never "N playing". */
export const factOf = (g: Pick<Game, "lead" | "life">) => g.life?.line ?? g.lead.fact;

/** Words for where you stand against the nearest seat ("level with Jordan", "1.5 ahead of Riley", "2 behind Jordan"). */
export function gapWords(g: Game): string | null {
  const me = g.rows.find((r) => r.you);
  if (!me || g.rows.length < 2) return null;
  const first = (s: string) => s.split(" ")[0];
  const level = g.rows.filter((r) => !r.you && r.total === me.total);
  if (level.length) return `tied with ${first(level[0].name)}${level.length > 1 ? ` and ${level.length - 1} more` : ""}`;
  const above = g.rows.filter((r) => r.total > me.total).sort((a, b) => a.total - b.total)[0];
  if (above) return `${num(above.total - me.total)} behind ${first(above.name)}`;
  const below = g.rows.filter((r) => r.total < me.total).sort((a, b) => b.total - a.total)[0];
  return below ? `${num(me.total - below.total)} ahead of ${first(below.name)}` : null;
}

/**
 * Row 2: the chosen game's people. A lineup's starters with tonight's points; a team's castaways, who's out in place; a pool's pick;
 * tonight's calls with how each came out. The kicker is the game's name and one fact (never the place: the chip has it). The door at
 * the end opens the game's card in the top.
 */
export function YoursRow({ game, calls, sc, n, night = null, onFace, onDoor, onAnswer }: { game: Game | null; calls: YourCall[] | null; sc: ScoreIt | null; n: number; night?: OwnNight | null; onFace: (name: string) => void; onDoor: () => void; onAnswer: (id: string) => void }) {
  let kicker = "";
  let people: React.ReactNode[] = [];
  let door = "";
  if (calls) {
    const decided = calls.filter((c) => c.yours && c.decision && !c.decision.covered && c.decision.answer);
    const right = decided.filter((c) => c.decision!.answer === c.yours).length;
    kicker = decided.length ? `${right} of ${decided.length} right` : "Tonight's calls";
    door = "Open tonight's calls";
    const waiting = calls.filter((c) => c.openness === "open" && !c.yours);
    people = [
      ...waiting.map((w) => (
        <button key={`answer:${w.id}`} type="button" data-wa-answer={w.id} onClick={() => onAnswer(w.id)} aria-label={`Answer: ${w.question}`} className="nd-press relative flex h-11 flex-none items-center">
          <span className="flex h-8 max-w-[170px] items-center gap-1.5 rounded-[2px] px-2.5 text-[12.5px] font-bold outline-1 -outline-offset-1 outline-edge">
            <i aria-hidden className="size-2 flex-none rounded-full bg-chyron-line" />
            <span className="truncate">Answer: {w.question.replace(/\?$/, "")}</span>
          </span>
        </button>
      )),
      ...calls
        .filter((c) => c.yours)
        .map((c) => {
          const shown = c.decision && !c.decision.covered && c.decision.answer ? c.decision.answer : null;
          const right = shown != null && shown === c.yours;
          const word = (
            <span className="flex items-center gap-1 text-muted-foreground">
              {right && <Check className="size-3 text-good" strokeWidth={3} aria-hidden />}
              {c.segmentName ?? "Call"}
            </span>
          );
          const tone = shown == null ? "rest" : right ? "right" : "wrong";
          const person = sc?.cast.some((x) => x.name === c.yours) || sc?.gone?.some((x) => x.name === c.yours);
          if (person && sc)
            return <Person key={c.id} name={c.yours!} sc={sc} second={word} tone={tone} onOpen={() => onFace(c.yours!)} label={`Your call, ${c.yours}, ${c.segmentName ?? ""}${right ? ", right" : shown ? ", wrong" : ""}`} />;
          const group = sc?.groups.find((x) => x.name === c.yours);
          return (
            <button key={c.id} type="button" data-wa-call={c.id} onClick={() => onAnswer(c.id)} aria-label={`Your call: ${c.yours}`} className={`nd-press flex h-11 flex-none items-center gap-1.5 pr-1 text-left ${tone === "wrong" ? "opacity-55" : ""}`}>
              {group ? (
                <span aria-hidden className="type-kicker grid size-7 place-items-center rounded-[3px] text-chyron-foreground" style={{ background: group.color ?? "var(--secondary)" }}>
                  {group.name.slice(0, 2).toUpperCase()}
                </span>
              ) : null}
              <span className="flex min-w-0 flex-col leading-tight">
                <b className="block max-w-[96px] truncate text-[12.5px] font-semibold">{c.yours}</b>
                <span className="block text-[12px]">{word}</span>
              </span>
            </button>
          );
        }),
    ];
    if (!people.length) people = [<span key="none" className="flex h-11 items-center text-detail text-muted-foreground">{calls.length ? "None of yours yet" : "No calls yet"}</span>];
  } else if (game) {
    const me = game.rows.find((r) => r.you) ?? null;
    const pic = game.picture;
    door = `Open ${game.name}`;
    if (night && pic?.kind === "calls") {
      // Lane 5, C20: Weekly Calls' night is its calls; the chip has the place.
      kicker = "Tonight's calls";
      people = [<CallsTonight key="calls" n={n} sc={sc} night={night} onFace={onFace} />];
    } else if (night && pic?.kind === "card") {
      // Lane 5, C22: Bingo Night's night is your card.
      kicker = "Your card";
      people = [<CardTonight key="card" n={n} night={night} />];
    } else if (sc && me && pic?.kind === "lineup") {
      const mine = pic.players.find((p) => p.playerId === me.playerId);
      kicker = factOf(game);
      // In the cast's order all night (PFD R4: the row reordered after a score).
      const castAt = (name: string) => {
        const i = sc.cast.findIndex((c) => c.name === name);
        return i < 0 ? 999 : i;
      };
      people = [...(mine?.faces ?? [])].sort((a, b) => castAt(a.name) - castAt(b.name)).map((f) => (
        <Person
          key={f.name}
          name={f.name}
          sc={sc}
          second={<b className={`type-num text-detail font-normal ${f.points ? "" : "text-muted-foreground"}`}>{f.points > 0 ? `+${num(f.points)}` : num(f.points)}</b>}
          onOpen={() => onFace(f.name)}
          label={`${f.name}, your starter, ${num(f.points)} points tonight. Opens their page.`}
        />
      ));
      if (mine?.bench.length)
        people.push(
          <span key="bench" aria-hidden className="flex h-11 flex-none items-center border-l border-border pl-2 type-label text-muted-foreground">
            Bench
          </span>,
          ...[...mine.bench].sort((a, b) => castAt(a.name) - castAt(b.name)).map((f) => (
            <span key={`b:${f.name}`} className="opacity-60">
              <Person
                name={f.name}
                sc={sc}
                tone="gone"
                second={<b className="type-num text-detail font-normal text-muted-foreground">{f.points > 0 ? `+${num(f.points)}` : num(f.points)}</b>}
                onOpen={() => onFace(f.name)}
                label={`${f.name}, on your bench, ${num(f.points)} points tonight. Opens their page.`}
              />
            </span>
          ))
        );
    } else if (sc && me && pic?.kind === "team") {
      const mine = pic.players.find((p) => p.playerId === me.playerId);
      const best = mine?.best ?? null;
      // Best ball (l3-shape.md A13): tonight's best n, never Outlast's "2 of 3 still in".
      const yours = best ? (best.tonight !== 0 ? `Your best ${best.of} · ${num(best.tonight)} so far` : `Your best ${best.of} count tonight`) : mine ? (mine.in ? `${mine.in} of ${mine.team.length} still in` : `All ${mine.team.length} out`) : null;
      kicker = game.life ? game.life.line : [yours, game.lead.fact].filter(Boolean).join(" · ");
      people = (mine?.team ?? []).map((f) => {
        const tonight = f.outEp === n;
        const gone = f.outEp != null && !tonight;
        if (best && !gone)
          return (
            <span key={f.name} className={f.counts || tonight ? "" : "opacity-60"}>
              <Person
                name={f.name}
                sc={sc}
                tone={tonight ? "out" : "rest"}
                second={
                  f.counts ? (
                    <b className="text-[12px] font-bold text-good">{`${f.points > 0 ? "+" : ""}${num(f.points)} counts`}</b>
                  ) : tonight ? (
                    <b className="text-[12px] font-bold text-live">Out</b>
                  ) : (
                    <span className="text-[12px] text-muted-foreground">{f.points > 0 ? `+${num(f.points)}` : num(f.points)}</span>
                  )
                }
                onOpen={() => onFace(f.name)}
                label={`${f.name}, on your team, ${num(f.points)} points tonight${f.counts ? ", counting" : ""}${tonight ? ", out tonight" : ""}. Opens their page.`}
              />
            </span>
          );
        return (
          <Person
            key={f.name}
            name={f.name}
            sc={sc}
            tone={tonight ? "out" : gone ? "gone" : "rest"}
            // Still in or out, never the season's total dressed as tonight's "+6" (lane 3, l3-shape.md §D: the door carries totals).
            second={tonight ? <b className="text-[12px] font-bold text-live">Out</b> : gone ? <span className="text-muted-foreground">Out Ep {f.outEp}</span> : <span className="text-[12px] text-muted-foreground">Still in</span>}
            onOpen={() => onFace(f.name)}
            label={`${f.name}, on your team${tonight ? ", out tonight" : gone ? `, out in episode ${f.outEp}` : `, ${num(f.points)} points`}. Opens their page.`}
          />
        );
      });
    } else if (sc && me && pic?.kind === "picks" && pic.coop) {
      // Co-op (lane 4, A27): your answer tonight, then the couch's lives (the lead).
      const mine = pic.picks.find((p) => p.playerId === me.playerId);
      kicker = factOf(game);
      people = mine?.castaway
        ? [<Person key={mine.castaway} name={mine.castaway} sc={sc} tone="rest" second={<b className="text-badge font-bold uppercase tracking-[0.04em]">Your answer</b>} onOpen={() => onFace(mine.castaway!)} label={`${mine.castaway}, your answer. Opens their page.`} />]
        : [
            <span key="none" className="flex h-11 items-center text-detail text-muted-foreground">
              {pic.coop.question ?? "Your answer"} · not answered
            </span>,
          ];
    } else if (sc && me && pic?.kind === "picks" && pic.scored) {
      // Fresh picks (lane 4, A21): your picks with their points tonight, as a lineup's starters; the lead over them.
      const mine = pic.picks.find((p) => p.playerId === me.playerId);
      kicker = factOf(game);
      const names = mine ? [mine.castaway, mine.second].filter((x): x is string => !!x) : [];
      people = names.length
        ? names.map((name, i) => {
            const v = mine?.points?.[i] ?? 0;
            return <Person key={name} name={name} sc={sc} second={<b className={`type-num text-detail font-normal ${v ? "" : "text-muted-foreground"}`}>{v > 0 ? `+${num(v)}` : num(v)}</b>} onOpen={() => onFace(name)} label={`${name}, your pick, ${num(v)} points tonight. Opens their page.`} />;
          })
        : [
            <span key="none" className="flex h-11 items-center text-detail text-muted-foreground">
              No picks for Ep {n}
            </span>,
          ];
    } else if (sc && me && pic?.kind === "picks") {
      const mine = pic.picks.find((p) => p.playerId === me.playerId);
      const best = Math.max(0, ...pic.picks.filter((p) => p.playerId !== me.playerId).map((p) => p.streak));
      const leader = game.rows.find((r) => !r.you && pic.picks.find((p) => p.playerId === r.playerId)?.streak === best);
      kicker = game.life ? game.life.line : mine?.out ? `Run ended at ${mine.streak}${leader && best ? ` · ${leader.name.split(" ")[0]} has ${best}` : ""}` : factOf(game);
      people = mine?.castaway
        ? [
            <Person
              key={mine.castaway}
              name={mine.castaway}
              sc={sc}
              tone={mine.out ? "out" : "rest"}
              second={mine.out ? <b className="text-[12px] font-bold text-live">Out</b> : <b className="text-badge font-bold uppercase tracking-[0.04em]">Your pick</b>}
              onOpen={() => onFace(mine.castaway!)}
              label={`${mine.castaway}, your pick${mine.out ? ", out tonight" : ""}. Opens their page.`}
            />,
          ]
        : [
            // Locked with none (l4-shape.md A2): what that costs, said once.
            <span key="none" className="flex h-11 items-center text-detail text-muted-foreground">
              No pick for Ep {n} · counts as a miss
            </span>,
          ];
    } else {
      kicker = factOf(game);
    }
  }
  // The finale's made call (lane 3 part 3, season-calls): the row says it while the finale plays ("Your winner: Linnea · still in").
  // (Made only on the finale's eve, so it's said until the game ends; the live read's life is null while an episode airs.)
  if (game?.call && game.life?.state !== "end" && game.life?.state !== "archived") kicker = [`Your winner: ${game.call.name.split(" ")[0]} · ${game.call.out ? "out" : "still in"}`, game.life ? null : game.lead.fact].filter(Boolean).join(" · ");
  return (
    <div data-wa-row={calls ? "calls" : (game?.leagueId ?? "")} role="tabpanel" aria-label={kicker} className="relative flex h-[52px] items-stretch">
      <div className="flex min-w-0 flex-1 flex-col justify-center pl-3">
        <small className="flex min-w-0 items-center gap-1.5 truncate text-detail font-medium leading-none text-muted-foreground">
          <span className="min-w-0 truncate">{kicker.charAt(0).toUpperCase() + kicker.slice(1)}</span>
        </small>
        {people.length > 0 && (
          <div className="-mb-1.5 -mt-0.5 flex min-w-0 gap-2 overflow-x-auto pr-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style={{ maskImage: "linear-gradient(to right, #000 calc(100% - 16px), transparent)", WebkitMaskImage: "linear-gradient(to right, #000 calc(100% - 16px), transparent)" }}>
            {people}
          </div>
        )}
      </div>
      <button type="button" data-wa-door={calls ? "calls" : (game?.leagueId ?? "")} aria-label={door} onClick={onDoor} className="nd-press grid w-11 flex-none place-items-center text-muted-foreground">
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </div>
  );
}

/** The Yours panel: the chips, a hairline, the chosen game's row, on one connected panel; one polite line says a change. */
export function YoursPanel({ chips, row, said, rowRef }: { chips: React.ReactNode; row: React.ReactNode | null; said: string | null; rowRef?: React.Ref<HTMLDivElement> }) {
  return (
    <section data-wa-yours aria-label="Yours" className="mx-4 flex-none overflow-hidden rounded-[4px] bg-card [&>div+div]:border-t [&>div+div]:border-border">
      <div>{chips}</div>
      {row && <div ref={rowRef}>{row}</div>}
      <p role="status" aria-live="polite" className="sr-only">
        {said}
      </p>
    </section>
  );
}

/** A result in a card's words: what happened, its face (a person) or group, who scored it. */
function said(r: LiveSeen, sc: ScoreIt) {
  const w = whatOf(r.result!, sc);
  const by = r.research ? "research" : r.mine ? (r.by.length > 1 ? `you and ${r.by.length - 1} more` : "you") : r.names.length > 1 ? `${r.names[0]} and ${r.names.length - 1} more` : (r.names[0] ?? "");
  return { face: r.result!.group ? null : (r.result!.people[0] ?? null), group: r.result!.group ?? null, by, stage: w.what, line: r.result!.group ? `${w.who} ${w.what}`.trim() : w.who };
}

/**
 * A scored moment as a card in the chat at its time: the time and the stage, what happened, who scored it and each of your games it
 * moved ("LL +5"). Covered: the hatch and "A result · covered" (a tap opens Tonight at it). Research's isn't a button.
 */
export function MomentCard({ r, sc, when, moved, onTap }: { r: LiveSeen; sc: ScoreIt; when: string; moved: { id: string; name: string; plus: number }[]; onTap?: () => void }) {
  if (r.covered || !r.result)
    return (
      <li data-chat-result={r.id} data-chat-moment="covered" className="motion-safe:animate-[chat-in_.22s_cubic-bezier(.2,.8,.3,1)_both]">
        <button type="button" onClick={onTap} disabled={!onTap} className="nd-press grid min-h-[60px] w-full grid-cols-[36px_1fr_auto] items-center gap-2.5 rounded-[4px] bg-plate px-2.5 py-2 text-left">
          <span aria-hidden className="held-hatch size-9 rounded-[4px]" />
          <span className="min-w-0">
            <span className="type-num block text-[12px] text-muted-foreground">{when}</span>
            <b className="block truncate text-row font-semibold text-muted-foreground">A result · covered</b>
          </span>
          {onTap && <ChevronRight className="size-4 text-muted-foreground" aria-hidden />}
        </button>
      </li>
    );
  const s = said(r, sc);
  const out = r.result.kind === "elimination";
  const group = s.group ? sc.groups.find((g) => g.name === s.group) : null;
  return (
    <li data-chat-result={r.id} data-chat-moment className="motion-safe:animate-[chat-in_.22s_cubic-bezier(.2,.8,.3,1)_both]">
      <button type="button" onClick={onTap} disabled={!onTap} className="nd-press grid min-h-[60px] w-full grid-cols-[auto_1fr_auto] items-center gap-2.5 rounded-[4px] bg-plate px-2.5 py-2 text-left">
        {s.face ? (
          <CastFace name={s.face} sc={sc} size={36} />
        ) : group ? (
          <span aria-hidden className="type-caption grid size-9 place-items-center rounded-[4px] text-[12px] text-chyron-foreground" style={{ background: group.color ?? "var(--secondary)" }}>
            {group.name.slice(0, 2).toUpperCase()}
          </span>
        ) : (
          <span aria-hidden className="w-0" />
        )}
        <span className="min-w-0">
          <span className="flex items-center gap-1.5 type-label text-muted-foreground">
            <span className="type-num text-[12px] font-normal normal-case tracking-normal">{when}</span>
            {(out || s.stage) && <span className={`truncate ${out ? "text-live" : ""}`}>{out ? "Out" : s.stage}</span>}
          </span>
          <b className="block truncate text-row font-semibold">{s.line}</b>
          <span className="flex items-center gap-2 text-detail text-muted-foreground">
            <span className="min-w-0 flex-1 truncate">Scored by {s.by}</span>
            {moved.map((m) => (
              <span key={m.id} data-moment-moved={m.id} className="flex flex-none items-center gap-1">
                <FoldMarkSmall id={m.id} name={m.name} />
                <b className="type-num text-[12.5px] font-normal text-good">+{num(m.plus)}</b>
              </span>
            ))}
          </span>
        </span>
        {onTap && <ChevronRight className="size-4 text-muted-foreground" aria-hidden />}
      </button>
    </li>
  );
}

function FoldMarkSmall({ id, name }: { id: string; name: string }) {
  return <Tag id={id} name={name} on square />;
}

export { FoldMark };
