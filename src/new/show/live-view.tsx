"use client";

import { called } from "@/lib/game/cast-name.js";
import { useMemo, useState } from "react";
import { Check, Info, MoreHorizontal, Plus, Undo2 } from "lucide-react";
import type { Landing } from "@/lib/game/score-stages";
import type { Entry } from "@/lib/game/formats/rulebook-entry.js";
import { runtimeText } from "@/lib/game/watch-along";
import type { CoveredRead, LiveSeen, ScoreAdd, ScoreIt } from "../data";
import { Btn } from "../ui/parts";
import { Avatar } from "../ui/bars";
import { FitFirst, FitName } from "../ui/fit-line";
import { Sheet } from "../ui/sheet";
import { CoveredLine } from "./covered";

// The live view's results and Score it (docs/PLAN-community-scoring.md slice 3), as the chosen designs draw them: Round 2b's feed
// (tonight's results newest first, a friend's covered by a fake blur that names nothing), Round 2f's universal tap-through (one
// question a screen, only possible answers, a miniature of the next screen on each tile), and Round 2l's approach B without the
// swipes (the picker is the editor: tap a result and its screen comes back, yours lit, a friend's marked with their face; a
// different answer lands beside theirs as one split line; Hide Jordan's for me).

type Seg = ScoreIt["shapes"]["segments"][number];
type Found = { entry: Entry; seg: Seg | null };

/** Every entry by its key, with its segment (null: any time). */
export function entriesOf(sc: ScoreIt): Map<string, Found> {
  const out = new Map<string, Found>();
  for (const seg of sc.shapes.segments) for (const entry of seg.entries) out.set(entry.key, { entry, seg });
  for (const entry of sc.shapes.anyTime) out.set(entry.key, { entry, seg: null });
  return out;
}

/** A segment as a line names it ("Immunity", "Tribal Council"), and as the thumb does ("Tribal"). */
const shortSeg = (name: string) => cap(name.replace(/\s+(challenge|competition|ceremony)$/i, ""));
const thumbSeg = (name: string) => cap(name.replace(/\s+(challenge|competition|ceremony|council)$/i, ""));
/** Someone by first name, as the mock names them (whole, when two share it). */
export const firstOf = (sc: ScoreIt, name: string) => {
  const f = called(name);
  return sc.cast.filter((c) => called(c.name) === f).length > 1 ? name : f;
};
const lower1 = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s);
/** The segment an event belongs to, as a line names it ("Reward"), or null for an event no segment records. */
export function segmentOfEvent(sc: ScoreIt, event: string): string | null {
  const seg = sc.shapes.segments.find((s) => s.entries.some((e) => e.moments.some((m) => ev(sc, m) === event)));
  return seg ? shortSeg(seg.name) : null;
}
const ev = (sc: ScoreIt, id: string) => sc.events[id] ?? id;

/** What a result says, as the mock's lines do: what happened ("Dina won", "Mike voted out", "Jelly got 2 votes") and where. */
/** The group a result names, when it's every one of a group's people (research names people, a group's win names the group). */
export function groupOf(sc: ScoreIt, r: Pick<NonNullable<LiveSeen["result"]>, "group" | "people">): string | null {
  if (r.group) return r.group;
  const gs = [...new Set(r.people.map((n) => sc.cast.find((c) => c.name === n)?.group ?? null))];
  if (gs.length !== 1 || !gs[0]) return null;
  return sc.cast.filter((c) => c.group === gs[0]).every((c) => r.people.includes(c.name)) ? gs[0] : null;
}

/** A group's win as the couch's says it, research's included (research names each of its people: "Toka won", not four names). */
const groupWin = (r: NonNullable<LiveSeen["result"]>, sc: ScoreIt) => r.group ?? (entriesOf(sc).get(r.entry)?.entry.type === "group" ? groupOf(sc, r) : null);

/** A way out in the middle of a line: "voted out", "banished as a Traitor" (what they were keeps its capital). */
const wentAs = (way: string) => way.replace(/^(.*?)(?= as an? |$)/i, (w) => w.toLowerCase());

export function whatOf(r: NonNullable<LiveSeen["result"]>, sc: ScoreIt): { who: string; what: string } {
  const found = entriesOf(sc).get(r.entry);
  const seg = found?.seg ? shortSeg(found.seg.name) : "";
  const label = sc.labels[r.moment] ?? found?.entry.label ?? "";
  const firsts = r.people.map((n) => firstOf(sc, n));
  const names = firsts.join(", ");
  // Who went home: nobody (W4's Nobody went home), one, or two at one vote ("Kristin and Jelly voted out").
  if (r.kind === "elimination") return { who: firsts.length ? `${firsts.length > 1 ? `${firsts.slice(0, -1).join(", ")} and ${firsts[firsts.length - 1]}` : names} ${wentAs(r.method ?? "out")}` : "Nobody went home", what: seg || "Left the game" };
  const g = groupWin(r, sc);
  if (g) return { who: `${g} won`, what: seg || label };
  if (r.votes != null) return { who: `${names} got ${r.votes} ${r.votes === 1 ? "vote" : "votes"}`, what: seg };
  if (r.on?.length) return { who: `${names} → ${r.on.map((n) => firstOf(sc, n)).join(", ")}`, what: label };
  if (r.member) return { who: `${r.member} did ${seg || label}`, what: names };
  if (!r.people.length) return { who: label || seg, what: seg && label ? seg : "the night" };
  return { who: `${names} ${lower1(label)}`, what: seg || (r.units != null && found?.entry.type === "amount" ? String(r.units) : "") };
}

// ---- faces ----

/** One of the cast: their photo, else their initial; a group's colour along the bottom where it has one. */
export function CastFace({ name, sc, size = 40, mark }: { name: string; sc: ScoreIt; size?: number; mark?: React.ReactNode }) {
  // Someone who's left still shows on a lineup or a team (keep voted-out visible): their face from who's gone (score-it.ts `gone`),
  // with their old group's colour (2026-12-02: Carter, out, showed as a "C" on a lineup).
  const c = sc.cast.find((x) => x.name === name);
  const gone = c ? null : (sc.gone ?? []).find((x) => x.name === name);
  const color = c?.group ? sc.groups.find((g) => g.name === c.group)?.color : (gone?.color ?? null);
  const photo = c?.photo ?? gone?.photo ?? null;
  return (
    <span className="relative inline-grid flex-none place-items-center overflow-hidden rounded-[4px] bg-secondary" style={{ width: size, height: size }}>
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- the season's own cast photo
        <img src={photo} alt="" className="size-full object-cover" />
      ) : (
        <b className="type-caption text-row">{name[0]}</b>
      )}
      {color && <i className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: color }} />}
      {mark}
    </span>
  );
}

/** A captain's times at the corner of their face, in a span that's `relative`: the game page's quiet tag, never a white block. */
export function CaptainTag({ times }: { times: number }) {
  return (
    <b data-wa-captain className="type-num absolute right-0 top-0 rounded-bl-[3px] bg-[#0b0e15]/85 px-[3px] text-badge leading-[13px] text-foreground">
      ×{times}
    </b>
  );
}

export function GroupChip({ name, sc }: { name: string; sc: ScoreIt }) {
  const color = sc.groups.find((g) => g.name === name)?.color ?? "var(--secondary)";
  return (
    <span className="type-caption inline-grid h-[30px] min-w-[46px] flex-none place-items-center rounded-[3px] px-1.5 text-[12px] tracking-[0.04em] text-[#121018]" style={{ background: color }}>
      {name.toUpperCase()}
    </span>
  );
}

// ---- the feed ----

/** Who added it, as a line says it: you, or their face and "from" their name. */
const byText = (r: LiveSeen) => (r.mine ? (r.by.length > 1 ? `you and ${r.by.length - 1} more` : "you") : r.names.length > 1 ? `${r.names[0]} and ${r.names.length - 1} more` : r.names[0] ?? "");
function By({ r }: { r: LiveSeen }) {
  if (r.mine) return <>{byText(r)}</>;
  return (
    <span className="inline-flex min-w-0 items-center gap-1 align-middle font-semibold text-foreground">
      <Avatar id={r.by[0]} name={r.names[0] ?? ""} size={16} />
      <span className="truncate">from {byText(r)}</span>
    </span>
  );
}

/** A covered result's ways in (W5): which line is open, its tap's read, and the hold. */
export interface CoverActs {
  pos: number;
  open: string | null;
  onOpen: (id: string | null) => void;
  ask: (id: string) => Promise<CoveredRead | null>;
  reveal: (r: LiveSeen) => Promise<boolean>;
}

function Line({ r, sc, fresh, pts, onTap, cover, onAnother }: { r: LiveSeen; sc: ScoreIt; fresh: boolean; pts: number | null; onTap: (r: LiveSeen) => void; cover: CoverActs; onAnother?: (r: LiveSeen) => void }) {
  const time = <span className="text-detail tabular-nums text-muted-foreground">{runtimeText(r.at)}</span>;
  // Covered until you say (W5): "Tap to reveal" naming nothing; tapped, its part and who marked it, then the hold.
  if (r.covered || !r.result) {
    return <CoveredLine r={r} sc={sc} pos={cover.pos} open={cover.open === r.id} onOpen={(o) => cover.onOpen(o ? r.id : null)} ask={cover.ask} reveal={cover.reveal} />;
  }
  const x = r.result;
  const { who, what } = whatOf(x, sc);
  // No research words in the watch along (the user, 2026-12-02: research only confirms, and corrects silently at the final run;
  // the game pages are research's): a result is a result, research's own named as who added it.
  return (
    <li data-result={r.id} data-mine={r.mine ? "1" : "0"} data-verdict={r.verdict} className={`border-t border-border first:border-t-0 ${fresh ? "-mx-4 bg-[rgba(244,242,248,.08)] px-4" : ""}`}>
      <div className="grid min-h-14 grid-cols-[46px_1fr] items-center gap-x-2.5">
        {time}
        <button type="button" onClick={() => onTap(r)} disabled={r.research} className="flex min-w-0 items-center gap-2.5 py-2 text-left">
          {groupWin(x, sc) ? <GroupChip name={groupWin(x, sc)!} sc={sc} /> : x.people[0] ? <CastFace name={x.people[0]} sc={sc} size={30} /> : null}
          <span className="min-w-0 flex-1">
            <b className="block truncate text-row font-semibold">{who}</b>
            <small className="flex min-w-0 items-center gap-1 text-detail text-muted-foreground">
              {what && <span className="min-w-0 shrink truncate">{what} ·</span>}
              <span className="flex min-w-0 shrink-[0.2] items-center truncate">
                {r.research ? <span>Research</span> : <By r={r} />}
              </span>
            </small>
          </span>
          {pts != null && <b data-pts className={`flex-none text-body-small tabular-nums ${pts > 0 ? "text-good" : "text-live"}`}>{pts > 0 ? "+" : ""}{Number.isInteger(pts) ? `${pts}.0` : pts}</b>}
          {!r.research && <MoreHorizontal className="size-5 flex-none text-muted-foreground" aria-hidden />}
        </button>
      </div>
      {fresh && r.mine && x.group && onAnother && (
        <button type="button" data-another onClick={() => onAnother(r)} className="flex h-11 w-full items-center gap-2 border-t border-dashed border-border pl-[56px] text-[14.5px] font-bold">
          <Plus className="size-4" aria-hidden />
          Another {sc.words.group ?? "group"} won too
        </button>
      )}
    </li>
  );
}

/** Two answers for one: one line, a side each; a tap on either says which you saw (approach B). */
function SplitLine({ sides, sc, onSide }: { sides: LiveSeen[]; sc: ScoreIt; onSide: (r: LiveSeen) => void }) {
  const first = sides[0];
  const found = first.result ? entriesOf(sc).get(first.result.entry) : null;
  const q = found ? (first.result?.kind === "elimination" ? "Who's out?" : first.result?.group ? `Which ${sc.words.group ?? "group"} won ${found.seg ? shortSeg(found.seg.name) : ""}?` : `${found.entry.label}?`) : "Which is right?";
  // The newest confirmed counts (community scoring): it goes first with a tick, the rest read as replaced (BACKLOG 569's check).
  const ordered = [...sides].sort((a, b) => Number(b.counts) - Number(a.counts));
  return (
    <li data-result-split={sides.length} className="grid min-h-14 grid-cols-[46px_1fr] items-start gap-x-2.5 border-t border-border py-2 first:border-t-0">
      <span className="pt-0.5 text-detail tabular-nums text-muted-foreground">{runtimeText(Math.max(...sides.map((s) => s.at)))}</span>
      <div className="min-w-0">
        <p className="flex items-baseline justify-between gap-2 text-body-small">
          <span className="truncate">{q}</span>
          <b className="flex-none font-semibold text-muted-foreground">{sides.length} answers</b>
        </p>
        <div className="mt-1.5 flex gap-2">
          {ordered.map((s) => (
            <button key={s.id} type="button" data-side={s.id} data-counts={s.counts ? "1" : "0"} onClick={() => onSide(s)} className={`flex min-w-0 flex-1 items-center gap-2 rounded-[3px] bg-secondary p-2 text-left ${s.mine ? "outline-2 -outline-offset-2 outline-foreground" : ""} ${s.counts ? "" : "opacity-60"}`}>
              {s.result?.group ? <GroupChip name={s.result.group} sc={sc} /> : s.result?.people[0] ? <CastFace name={s.result.people[0]} sc={sc} size={30} /> : null}
              <span className="min-w-0">
                <b className="block text-row leading-tight">{s.result ? (s.result.group ?? s.result.people.map((n) => firstOf(sc, n)).join(", ")) : ""}</b>
                <small className="block truncate text-detail text-muted-foreground">
                  {s.counts ? (
                    <span className="inline-flex items-center gap-0.5 font-bold text-good">
                      <Check className="size-3" strokeWidth={3} aria-hidden />
                      Counts
                    </span>
                  ) : (
                    "Replaced"
                  )}
                  {" · "}
                  {byText(s)}
                </small>
              </span>
            </button>
          ))}
        </div>
      </div>
    </li>
  );
}

/** Tonight's results, newest first: five, the rest folded. One result per reveal (W5): no Reveal all, each covered line held to see. */
export function ResultFeed({ results, sc, fresh, yours, onTap, cover, onSide, onAnother }: {
  results: LiveSeen[];
  sc: ScoreIt;
  /** What each result is worth to you in your first game (the line's +1.5). */
  yours: Record<string, number>;
  /** The one you just scored: lit, with "Another tribe won too" under a group's win (Round 2g). */
  fresh: string | null;
  onAnother: (r: LiveSeen) => void;
  onTap: (r: LiveSeen) => void;
  cover: CoverActs;
  onSide: (r: LiveSeen) => void;
}) {
  const [all, setAll] = useState(false);
  // A split shows once, as one line, where its newest side would be.
  const rows = useMemo(() => {
    const byId = new Map(results.map((r) => [r.id, r]));
    const done = new Set<string>();
    const out: ({ kind: "one"; r: LiveSeen } | { kind: "split"; sides: LiveSeen[]; at: number })[] = [];
    for (const r of [...results].sort((a, b) => b.at - a.at)) {
      if (done.has(r.id)) continue;
      if (r.split?.length && !r.covered) {
        const sides = [r, ...r.split.map((id) => byId.get(id)).filter((s): s is LiveSeen => !!s && !s.covered)];
        sides.forEach((s) => done.add(s.id));
        if (sides.length > 1) {
          out.push({ kind: "split", sides, at: r.at });
          continue;
        }
      }
      done.add(r.id);
      out.push({ kind: "one", r });
    }
    return out;
  }, [results]);
  if (!results.length) return null;
  const shown = all ? rows : rows.slice(0, 5);
  return (
    <div data-result-feed className="px-4 pt-1">
      <ul>
        {shown.map((row) =>
          row.kind === "split" ? <SplitLine key={row.sides.map((s) => s.id).join("+")} sides={row.sides} sc={sc} onSide={onSide} /> : <Line key={row.r.id} r={row.r} sc={sc} fresh={row.r.id === fresh} pts={yours[row.r.id] ?? null} onTap={onTap} cover={cover} onAnother={onAnother} />
        )}
      </ul>
      {rows.length > shown.length && (
        <button type="button" onClick={() => setAll(true)} className="h-9 text-detail text-muted-foreground">
          {rows.length - shown.length} earlier
        </button>
      )}
    </div>
  );
}

// ---- the bar ----

/** Score it in the chat bar (docs/PLAN-watch-along-split.md W1; the mock's first phone): the screen's one yellow, at the thumb,
 *  naming the next stage under it as the stages row does ("next: Vote out", W4's `next`) where all of its name fits (never "next: Head o…"),
 *  with a count of the calls waiting to be scored. Before it airs, when it opens. `expanded`: it opens the stages above it (W4), and says whether they're open. */
export function ScorePill({ sc, results, opensAt, onScore, waiting = 0, next: named, expanded }: { sc: ScoreIt | null; results: LiveSeen[]; opensAt: string | null; onScore: () => void; waiting?: number; next?: string | null; expanded?: boolean }) {
  const seg = sc && named === undefined ? nextSegment(sc, results) : null;
  const nextName = named !== undefined ? named : seg ? thumbSeg(seg.name) : null;
  return (
    <button
      type="button"
      data-score-it
      onClick={onScore}
      disabled={!!opensAt || !sc}
      aria-expanded={expanded}
      aria-label={`Score it${nextName && !opensAt ? `, next: ${nextName}` : ""}${waiting ? `, ${waiting} ${waiting === 1 ? "call" : "calls"} to score` : ""}`}
      className="nd-press relative flex h-11 w-[98px] flex-none flex-col justify-center rounded-[4px] bg-chyron px-2.5 text-left text-chyron-foreground disabled:bg-card disabled:text-muted-foreground"
    >
      {waiting > 0 && <i data-score-waiting aria-hidden className="absolute -right-1.5 -top-1.5 grid h-[20px] min-w-[20px] place-items-center rounded-full bg-secondary px-1 text-[11.5px] font-extrabold not-italic text-foreground outline-1 -outline-offset-1 outline-edge shadow-[0_0_0_2px_var(--color-background)]">{waiting}</i>}
      <span className="type-caption block text-[19px] leading-[.95]">Score it</span>
      {(opensAt || nextName) && (
        <small data-score-next className="block text-badge font-bold leading-[1.15] has-[span:empty]:hidden">
          <FitFirst>{opensAt ? [`opens ${opensAt}`, opensAt] : [`next: ${nextName}`, nextName!, ""]}</FitFirst>
        </small>
      )}
    </button>
  );
}

/** The first segment nothing's been scored in yet tonight (by what you can see). */
function nextSegment(sc: ScoreIt, results: LiveSeen[]): Seg | null {
  const scored = new Set(results.filter((r) => r.result && r.result.segment).map((r) => r.result!.segment));
  return sc.shapes.segments.find((s) => s.entries.length && !scored.has(s.id)) ?? null;
}

// ---- Score it ----

/** Each answer type's miniature: a small drawing of the screen the tap opens (Round 2f). */
function Mini({ type, on }: { type: Entry["type"]; on?: boolean }) {
  const f = on ? "fill-background" : "fill-foreground";
  const e = on ? "fill-none stroke-background/60" : "fill-none stroke-muted-foreground";
  const cells = (on: (i: number) => boolean) => [0, 1, 2].flatMap((i) => [<rect key={`a${i}`} x={2 + i * 14} y={2} width={11} height={11} rx={2} className={on(i) ? f : e} />, <rect key={`b${i}`} x={2 + i * 14} y={17} width={11} height={11} rx={2} className={on(i + 3) ? f : e} />]);
  const inner: Record<string, React.ReactNode> = {
    one: cells((i) => i === 1),
    faceOff: <><rect x={2} y={3} width={17} height={24} rx={2} className={f} /><rect x={25} y={3} width={17} height={24} rx={2} className={e} /></>,
    any: cells((i) => i === 0 || i === 2 || i === 5),
    exactly: <><rect x={2} y={7} width={18} height={16} rx={2} className={f} /><rect x={24} y={7} width={18} height={16} rx={2} className={e} /></>,
    count: <><rect x={8} y={6} width={18} height={18} rx={2} className={f} /><rect x={22} y={2} width={18} height={11} rx={5.5} className="fill-chyron" /></>,
    tally: <path d="M8 6v18M15 6v18M22 6v18M29 6v18M4 20 33 10" className="fill-none stroke-foreground" strokeWidth={2} />,
    tallyWho: <path d="M8 6v18M15 6v18M22 6v18M29 6v18M4 20 33 10" className="fill-none stroke-foreground" strokeWidth={2} />,
    lands: <path d="M10 15l7 7 17-15" className="fill-none stroke-foreground" strokeWidth={3} />,
    votes: <>{[0, 1, 2].map((i) => <rect key={i} x={2 + i * 14} y={9} width={11} height={13} rx={2} className={i === 2 ? f : e} />)}<path d="M7 26h3M21 26h3M33 26h2M37 26h2M41 26h2" className="stroke-foreground" strokeWidth={2} /></>,
    order: <><rect x={15} y={4} width={14} height={24} rx={1} className={f} /><rect x={1} y={12} width={13} height={16} rx={1} className={e} /><rect x={30} y={17} width={13} height={11} rx={1} className={e} /></>,
    group: <><rect x={2} y={2} width={40} height={7} rx={2} className={e} /><rect x={2} y={11.5} width={40} height={7} rx={2} className={f} /><rect x={2} y={21} width={40} height={7} rx={2} className={e} /></>,
    save: <><rect x={2} y={5} width={12} height={12} rx={2} className={e} /><rect x={16} y={5} width={12} height={12} rx={2} className={f} /><rect x={30} y={5} width={12} height={12} rx={2} className={e} /></>,
    whom: <><rect x={2} y={9} width={12} height={12} rx={2} className={f} /><path d="M17 15h9M23 11l4 4-4 4" className="fill-none stroke-foreground" strokeWidth={2} /><rect x={30} y={9} width={12} height={12} rx={2} className={e} /></>,
    member: <><rect x={4} y={5} width={36} height={20} rx={3} className={e} /><rect x={4} y={5} width={18} height={20} rx={3} className={f} /></>,
    amount: <text x={22} y={21} textAnchor="middle" className="fill-foreground text-body font-bold">#</text>,
  };
  return <svg viewBox="0 0 44 30" className="h-[30px] w-11 flex-none" aria-hidden>{inner[type] ?? inner.one}</svg>;
}
const ASKS: Record<string, string> = {
  one: "pick one", faceOff: "one of two", any: "pick any", exactly: "pick", count: "pick who, +1 each", tally: "+1 here", tallyWho: "+1, who if anyone",
  lands: "it happened", votes: "votes, then who's out", order: "in order", group: "pick a", save: "who, or nobody", whom: "who, then on whom", member: "the one who did it", amount: "who, then how much",
};

/** Who an entry can name tonight, by what you can see (never a covered result): everyone in the game, less its exceptions, said why. */
export function whoCan(sc: ScoreIt, who: Entry["who"], results: LiveSeen[], self?: string): { names: string[]; why: string | null } {
  const seen = results.filter((r) => r.result && !r.covered && r.verdict !== "contradicts").map((r) => r.result!);
  const named = (ids: string[]) => new Set(seen.filter((x) => ids.some((id) => ev(sc, id) === x.moment)).flatMap((x) => x.people));
  let names = sc.cast.map((c) => c.name);
  if (who.among === "named" && who.named) {
    const inn = named(who.named.in);
    const out = named(who.named.out);
    if (inn.size) names = names.filter((n) => inn.has(n) && !out.has(n));
  }
  for (const rule of who.except ?? []) {
    if (rule === "self") names = names.filter((n) => n !== self);
    else if ("groupWonAt" in rule) {
      const won = new Set(seen.filter((x) => x.group && x.segment === rule.groupWonAt).flatMap((x) => x.people));
      names = names.filter((n) => !won.has(n));
    } else if ("wonAt" in rule) {
      const won = new Set(seen.filter((x) => !x.group && x.segment === rule.wonAt && x.moment === ev(sc, `${rule.wonAt}Won`)).flatMap((x) => x.people));
      names = names.filter((n) => !won.has(n));
    } else if ("named" in rule) {
      const n2 = named(rule.named);
      names = names.filter((n) => !n2.has(n));
    }
  }
  return { names, why: who.because ?? null };
}

type Step =
  | { k: "what"; seg: string | null; who: string | null }
  | { k: "pick"; key: string; moment: string; place: number }
  | { k: "out"; key: string; who?: string }
  | { k: "whom"; key: string; by: string | null }
  | { k: "member"; key: string; team: string | null }
  | { k: "amount"; key: string; person: string | null };

export interface ScoreActions {
  /** `at`: when it saves (Score it by stage's save time); else where your clock is now. */
  add: (body: Omit<ScoreAdd, "at"> & { at?: number }, how?: Landing) => Promise<string | null>;
  takeBack: (id: string) => Promise<void>;
  hide: (id: string) => Promise<void>;
}

/** Where Score it opens: its first question, or a result's own screen (approach B: the picker is the editor). */
export type ScoreOpen = { k: "what"; seg?: string | null } | { k: "edit"; r: LiveSeen; adding?: boolean };

export function ScoreItSheet({ sc, open, results, onClose, act, top }: { sc: ScoreIt; open: ScoreOpen | null; results: LiveSeen[]; onClose: () => void; act: ScoreActions; top?: React.ReactNode }) {
  const entries = useMemo(() => entriesOf(sc), [sc]);
  const first: Step = { k: "what", seg: (open?.k === "what" ? open.seg : null) ?? nextSegment(sc, results)?.id ?? sc.shapes.segments[0]?.id ?? null, who: null };
  const [trail, setTrail] = useState<Step[]>([first]);
  const [opened, setOpened] = useState<ScoreOpen | null>(null);
  const [lastVoted, setLastVoted] = useState<string | null>(null);
  // A new open starts its own trail: the first question, or the edited result's screen.
  if (open !== opened) {
    setOpened(open);
    if (open?.k === "edit" && open.r.result) {
      const x = open.r.result;
      const found = entries.get(x.entry);
      const e = found?.entry;
      const s: Step = !e ? first
        : x.kind === "elimination" && e.type === "votes" ? { k: "out", key: e.key }
        : e.type === "whom" ? { k: "whom", key: e.key, by: x.people[0] ?? null }
        : e.type === "member" ? { k: "member", key: e.key, team: x.people[0] ?? null }
        : e.type === "amount" ? { k: "amount", key: e.key, person: x.people[0] ?? null }
        : { k: "pick", key: e.key, moment: rawMoment(sc, e, x.moment), place: 0 };
      setTrail([first, s]);
    } else setTrail([first]);
  }
  const step = trail[trail.length - 1];
  const go = (s: Step) => setTrail((t) => [...t, s]);
  const back = () => setTrail((t) => (t.length > 1 ? t.slice(0, -1) : t));
  const editing = open?.k === "edit" ? open.r : null;
  const close = () => onClose();

  // Tonight's results for an entry, as you can see them: yours lit, a friend's marked with their face.
  const tonight = (key: string, moment?: string) => results.filter((r) => r.result && !r.covered && r.result.entry === key && (moment === undefined || r.result.moment === moment));
  // A picker opened on tonight's answers always shows them (yours and a friend's), whatever its rule would leave out.
  const withAnswers = (names: string[], list: LiveSeen[]) => [...new Set([...list.flatMap((r) => (r.result!.group ? [] : r.result!.people)).filter((n) => !names.includes(n)), ...names])];
  const markFor = (list: LiveSeen[], name: string) => {
    const mine = list.find((r) => r.mine && (r.result!.people.includes(name) || r.result!.group === name));
    if (mine) return <b className="absolute right-0.5 top-0.5 grid size-5 place-items-center rounded-full bg-chyron text-chyron-foreground"><Check className="size-3.5" strokeWidth={3} aria-hidden /></b>;
    const theirs = list.find((r) => !r.mine && (r.result!.people.includes(name) || r.result!.group === name));
    if (theirs) return <span className="absolute right-0.5 top-0.5"><Avatar id={theirs.by[0]} name={theirs.names[0] ?? ""} size={20} /></span>;
    return null;
  };

  /** One answer: tap yours again to take it off, another to change it; a first lands at once. */
  const one = async (key: string, moment: string, body: Omit<ScoreAdd, "at" | "entry" | "moment">, isMine: LiveSeen | undefined, mine: LiveSeen | undefined) => {
    if (isMine) {
      await act.takeBack(isMine.id);
      return;
    }
    // Another won too (Round 2g): beside yours, never in its place.
    await act.add({ entry: key, moment, ...body, ...(mine && !(open?.k === "edit" && open.adding) ? { replaces: mine.id } : {}) });
  };

  let body: React.ReactNode = null;
  let title = "What happened?";
  let sub: string | null = null;
  let foot: React.ReactNode = null;

  if (step.k === "what") {
    const seg = sc.shapes.segments.find((s) => s.id === step.seg) ?? null;
    // The segment's moments, then the likeliest any-time ones as tiles up to four; the rest a short row (Round 2f).
    const segList = (seg ? seg.entries : []).filter((e) => !step.who || takesOne(e));
    const allAny = sc.shapes.anyTime.filter((e) => !step.who || takesOne(e));
    const likely = allAny.filter((e) => !sc.labels[e.key] || e.type !== "one" || !/out|left|quit|evacuat|remov|depart/i.test(e.label));
    const list = [...segList, ...likely.slice(0, Math.max(0, 4 - segList.length))];
    const anyTime = allAny.filter((e) => !list.includes(e));
    const tap = async (e: Entry) => {
      const who = step.who;
      if (e.type === "lands" || e.type === "tally") return void (await act.add({ entry: e.key, moment: e.moments[0] }).then((id) => id && close()));
      if (e.type === "whom") return go({ k: "whom", key: e.key, by: who });
      if (e.type === "member") return go({ k: "member", key: e.key, team: who });
      if (e.type === "amount") return go({ k: "amount", key: e.key, person: who });
      if (who && (e.type === "one" || e.type === "any" || e.type === "count" || e.type === "faceOff" || e.type === "save" || e.type === "tallyWho")) {
        if (await act.add({ entry: e.key, moment: e.moments[0], people: [who] })) close();
        return;
      }
      if (who && e.type === "votes") {
        const mine = tonight(e.key).find((r) => r.mine && r.result!.votes != null && r.result!.people[0] === who);
        await act.add({ entry: e.key, people: [who], votes: (mine?.result?.votes ?? 0) + 1, ...(mine ? { replaces: mine.id } : {}) });
        return;
      }
      go({ k: "pick", key: e.key, moment: e.moments[0] ?? "", place: 0 });
    };
    title = step.who ? step.who : "What happened?";
    sub = step.who ? "what did they do?" : "tap who or what first";
    body = (
      <div className="flex flex-col gap-3">
        {!step.who && top}
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" data-score-who>
          {sc.cast.map((c) => (
            <button key={c.name} type="button" aria-pressed={step.who === c.name} onClick={() => setTrail([{ ...step, who: step.who === c.name ? null : c.name }])} className={`flex w-[52px] flex-none flex-col items-center gap-1 rounded-[4px] p-0.5 ${step.who === c.name ? "outline-2 outline-chyron" : ""}`}>
              <CastFace name={c.name} sc={sc} size={44} />
              <small className="w-full text-center text-badge">
                <FitName px={11}>{called(c.name)}</FitName>
              </small>
            </button>
          ))}
        </div>
        {!step.who && sc.shapes.segments.length > 1 && (
          <div className="-mx-4 flex gap-4 overflow-x-auto border-b border-border px-4" role="tablist" data-score-segments>
            {sc.shapes.segments.filter((s) => s.entries.length).map((s) => {
              const scored = results.some((r) => r.result?.segment === s.id && !r.covered);
              return (
                <button key={s.id} type="button" role="tab" aria-selected={s.id === step.seg} onClick={() => setTrail([{ ...step, seg: s.id }])} className={`flex h-9 flex-none items-center gap-1 text-[13.5px] font-bold ${s.id === step.seg ? "border-b-2 border-foreground" : "text-muted-foreground"}`}>
                  {scored && <Check className="size-3.5" aria-hidden />}
                  {shortSeg(s.name)}
                </button>
              );
            })}
          </div>
        )}
        <div className="grid grid-cols-2 gap-2" data-score-tiles>
          {[...(step.who ? [...sc.shapes.segments.flatMap((s) => s.entries.filter(takesOne))] : list)].map((e, i) => (
            <button key={e.key} type="button" data-tile={e.key} data-hot={!step.who && i === 0 ? "1" : undefined} onClick={() => void tap(e)} className={`nd-press flex min-h-[86px] flex-col items-start gap-1.5 rounded-[6px] p-3 text-left ${!step.who && i === 0 ? "bg-foreground text-background" : "bg-secondary"}`}>
              <Mini type={e.type} on={!step.who && i === 0} />
              <b className="type-caption text-body leading-tight">{e.type === "group" ? `${sc.words.group ? cap(sc.words.group) : "Group"} won` : e.label}</b>
              <small className={`text-[12px] ${!step.who && i === 0 ? "opacity-70" : "text-muted-foreground"}`}>{step.who ? (e.type === "whom" ? "on whom ›" : e.type === "amount" ? "how much ›" : e.type === "member" ? "which one ›" : "saves now") : `${ASKS[e.type]}${e.type === "group" ? ` ${sc.words.group ?? "group"}` : e.type === "exactly" ? ` ${e.count}` : ""} ›`}</small>
            </button>
          ))}
        </div>
        {!!anyTime.length && (
          <div>
            <span className="type-label text-muted-foreground">Any time</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {anyTime.map((e) => (
                <button key={e.key} type="button" data-tile={e.key} onClick={() => void tap(e)} className="h-9 rounded-full bg-secondary px-3.5 text-[13.5px] font-semibold">
                  {e.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  } else {
    const found = entries.get(step.key)!;
    const e = found.entry;
    const segName = found.seg ? shortSeg(found.seg.name) : e.label;
    const grid = (names: string[], onPick: (n: string) => void, mark: (n: string) => React.ReactNode = () => null, badge: (n: string) => string | null = () => null) => (
      <div className={`grid gap-2.5 ${names.length <= 4 ? "grid-cols-2" : names.length <= 9 ? "grid-cols-3" : "grid-cols-4"}`} data-score-faces>
        {names.map((n) => (
          <button key={n} type="button" data-face={n} onClick={() => onPick(n)} className="nd-press flex flex-col items-center gap-1">
            <CastFace name={n} sc={sc} size={names.length <= 4 ? 96 : names.length <= 9 ? 76 : 62} mark={mark(n) ?? (badge(n) ? <b className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-chyron px-1 text-badge font-extrabold text-chyron-foreground">{badge(n)}</b> : null)} />
            <span className="w-full text-center text-body-small font-semibold">
              <FitName px={14}>{firstOf(sc, n)}</FitName>
            </span>
          </button>
        ))}
      </div>
    );
    const why = (t: string | null) => t && <p className="flex items-start gap-1.5 text-detail text-muted-foreground"><Info className="mt-px size-3.5 flex-none" aria-hidden />{t}</p>;
    const friendFoot = editing && !editing.mine ? (
      <div className="flex flex-col items-center gap-1">
        <p className="text-detail text-muted-foreground">Tap who you saw: it lands beside {editing.names[0]}&apos;s</p>
        <button type="button" data-hide onClick={async () => { await act.hide(editing.id); close(); }} className="h-10 text-body-small font-bold underline underline-offset-4">
          Hide {editing.names[0]}&apos;s for me
        </button>
      </div>
    ) : editing?.mine ? <p className="text-center text-detail text-muted-foreground">Tap another to change it · tap yours to take it off</p> : null;

    if (step.k === "pick") {
      const places = e.type === "order" ? e.moments : [step.moment];
      const moment = places[step.place] ?? step.moment;
      const list = tonight(e.key, ev(sc, moment));
      const mine = list.find((r) => r.mine);
      const { names, why: because } = whoCan(sc, e.who, results);
      title = e.type === "order" ? `${sc.labels[ev(sc, moment)] ?? e.label}?` : e.type === "group" ? `Which ${sc.words.group ?? "group"} won?` : `${e.label}?`;
      sub = segName;
      if (e.type === "group") {
        const tileOf = (g: { name: string; color: string | null }) => {
          const isMine = list.find((r) => r.mine && r.result!.group === g.name);
          return (
            <button key={g.name} type="button" data-group={g.name} onClick={async () => { await one(e.key, moment, { group: g.name }, isMine, mine); close(); }} className="nd-press relative flex min-h-[92px] flex-col justify-between rounded-[6px] p-2.5 text-left text-[#121018]" style={{ background: g.color ?? "var(--secondary)" }}>
              <span className="type-caption text-[17px]">{g.name}</span>
              <span className="flex -space-x-1.5">{sc.cast.filter((c) => c.group === g.name).slice(0, 5).map((c) => <CastFace key={c.name} name={c.name} sc={sc} size={22} />)}</span>
              {markFor(list, g.name)}
            </button>
          );
        };
        body = (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-3 gap-2">{sc.groups.map(tileOf)}</div>
            {e.orOne && <p className="text-detail text-muted-foreground">Once the {sc.words.groups ?? "groups"} are gone, one {sc.words.person} wins: pick them below.</p>}
            {e.orOne && grid(names, (n) => void one(e.key, moment, { people: [n] }, list.find((r) => r.mine && r.result!.people.includes(n) && !r.result!.group), mine).then(close), (n) => markFor(list.filter((r) => !r.result!.group), n))}
          </div>
        );
      } else if (e.type === "votes") {
        const counts = (n: string) => tonight(e.key).find((r) => r.mine && r.result!.votes != null && r.result!.people[0] === n);
        const total = tonight(e.key).filter((r) => r.mine && r.result!.votes != null).reduce((t, r) => t + r.result!.votes!, 0);
        // Who skipped it, by tonight's results you can see ("Savu and Dina won Immunity, so they skipped Tribal").
        const rule = (e.who.except ?? []).find((x): x is { groupWonAt: string } => typeof x === "object" && "groupWonAt" in x);
        const skipSeg = rule ? sc.shapes.segments.find((s) => s.id === rule.groupWonAt) : null;
        const skipped = rule ? [...new Set(results.filter((r) => r.result?.group && !r.covered && r.verdict !== "contradicts" && r.result.segment === rule.groupWonAt).map((r) => r.result!.group!))] : [];
        const one = [...new Set(names.map((n) => sc.cast.find((c) => c.name === n)?.group).filter(Boolean))];
        title = "Whose name?";
        sub = `tap a face each time a vote is read${one.length === 1 ? ` · ${one[0]}` : ""}`;
        const vote = async (n: string, by: 1 | -1) => {
          const m = counts(n);
          const k = (m?.result?.votes ?? 0) + by;
          if (k <= 0) return m ? act.takeBack(m.id) : undefined;
          await act.add({ entry: e.key, people: [n], votes: k, ...(m ? { replaces: m.id } : {}) });
        };
        body = (
          <div className="flex flex-col gap-3">
            {why(skipped.length && skipSeg ? `${skipped.join(" and ")} won ${shortSeg(skipSeg.name)}, so they skipped ${thumbSeg(found.seg?.name ?? e.label)}` : because)}
            {grid(names, (n) => { setLastVoted(n); void vote(n, 1); }, () => null, (n) => { const v = counts(n)?.result?.votes; return v ? String(v) : null; })}
          </div>
        );
        foot = (
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <button type="button" data-undo-vote disabled={!lastVoted} onClick={() => { if (lastVoted) void vote(lastVoted, -1); setLastVoted(null); }} className="flex h-12 items-center gap-2 rounded-[6px] bg-secondary px-4 text-row font-bold disabled:opacity-40">
              <Undo2 className="size-4" aria-hidden />
              Undo last tap
            </button>
            <button type="button" data-next-out onClick={() => go({ k: "out", key: e.key })} className="nd-press h-12 rounded-[6px] bg-chyron text-row font-bold text-chyron-foreground">
              Next: who&apos;s out{total ? ` · ${total}` : ""}
            </button>
          </div>
        );
      } else if (e.type === "any" || e.type === "count" || e.type === "tallyWho") {
        body = <div className="flex flex-col gap-3">{why(because)}{grid(withAnswers(names, list), (n) => { const m = list.find((r) => r.mine && r.result!.people.includes(n)); void (m && e.type === "any" ? act.takeBack(m.id) : act.add({ entry: e.key, moment, people: [n] })); }, (n) => markFor(list, n))}</div>;
        foot = (
          <div className="flex gap-2">
            {e.type === "tallyWho" && <button type="button" onClick={async () => { if (await act.add({ entry: e.key, moment })) close(); }} className="h-12 flex-1 rounded-[6px] bg-secondary text-body-small font-bold">No one in particular</button>}
            <button type="button" onClick={close} className="nd-press h-12 flex-1 rounded-[6px] bg-foreground text-row font-bold text-background">Done</button>
          </div>
        );
      } else if (e.type === "exactly") {
        return <ExactlySheet sc={sc} e={e} moment={moment} names={names} because={because} mine={mine} act={act} onBack={back} onClose={close} />;
      } else {
        // One answer: a tap lands it (a place in an order moves on to the next).
        body = <div className="flex flex-col gap-3">{why(because)}{grid(withAnswers(names, list), async (n) => {
          await one(e.key, moment, { people: [n] }, list.find((r) => r.mine && r.result!.people.includes(n)), mine);
          if (e.type === "order" && step.place + 1 < places.length) setTrail((t) => [...t.slice(0, -1), { ...step, place: step.place + 1 }]);
          else close();
        }, (n) => markFor(list, n))}</div>;
        if (e.type === "order") foot = <button type="button" onClick={close} className="h-11 w-full text-body-small font-bold text-muted-foreground">That&apos;s all for now</button>;
      }
      foot = foot ?? friendFoot;
    } else if (step.k === "out") {
      const voted = tonight(e.key).filter((r) => r.result!.votes != null).reduce<Record<string, number>>((m, r) => ({ ...m, [r.result!.people[0]]: Math.max(m[r.result!.people[0]] ?? 0, r.result!.votes!) }), {});
      const list = tonight(e.key).filter((r) => r.result!.kind === "elimination");
      const mine = list.find((r) => r.mine);
      const { names } = whoCan(sc, e.who, results);
      const most = Object.entries(voted).sort((a, b) => b[1] - a[1])[0]?.[0];
      const theirs = list.find((r) => !r.mine);
      title = "Who's out?";
      sub = theirs ? `${theirs.names[0]} put in ${firstOf(sc, theirs.result!.people[0])} at ${runtimeText(theirs.at)}` : segName;
      body = grid(withAnswers([...(most ? [most] : []), ...names.filter((n) => n !== most)], list), async (n) => {
        const had = list.find((r) => r.mine && r.result!.people.includes(n));
        // Which way, where the vote has several: asked next.
        if (!had && (e.wayOut?.length ?? 0) > 1) return setTrail((t) => [...t.slice(0, -1), { ...step, who: n }]);
        await one(e.key, "", { out: true, people: [n] }, had, mine);
        close();
      }, (n) => markFor(list, n), (n) => (voted[n] ? String(voted[n]) : null));
      foot = friendFoot;
      if (step.who) {
        const who = step.who;
        title = `${firstOf(sc, who)}: which was it?`;
        body = <div data-out-ways className="flex flex-col gap-2">{(e.wayOut ?? []).map((w) => <Btn key={w} wide data-way={w} action={async () => { await one(e.key, "", { out: true, way: w, people: [who] }, undefined, mine); close(); }}>{sc.labels[w] ?? w}</Btn>)}</div>;
      }
    } else if (step.k === "whom") {
      const list = tonight(e.key);
      if (!step.by) {
        title = `${e.label}: who played it?`;
        body = grid(whoCan(sc, e.who, results).names, (n) => setTrail((t) => [...t.slice(0, -1), { ...step, by: n }]));
      } else {
        title = `${step.by} played it on whom?`;
        sub = e.label;
        const { names, why: because } = whoCan(sc, e.whom ?? { among: "everyone" }, results, step.by);
        body = <div className="flex flex-col gap-3">{why(because)}{grid(names, async (n) => { const mine = list.find((r) => r.mine && r.result!.people[0] === step.by); await one(e.key, e.moments[0], { people: [step.by!], on: [n] }, list.find((r) => r.mine && r.result!.on?.includes(n) && r.result!.people[0] === step.by), mine); close(); }, (n) => markFor(list.map((r) => ({ ...r, result: { ...r.result!, people: r.result!.on ?? [] } })), n))}</div>;
      }
      foot = friendFoot;
    } else if (step.k === "member") {
      const list = tonight(e.key);
      if (!step.team) {
        title = `${e.label}: which ${sc.words.person}?`;
        body = grid(sc.cast.map((c) => c.name), (n) => setTrail((t) => [...t.slice(0, -1), { ...step, team: n }]));
      } else {
        const two = step.team.split(/\s*(?:&|\band\b)\s*/).map((x) => x.trim()).filter(Boolean);
        title = `Who did ${e.label}?`;
        sub = step.team;
        const mine = list.find((r) => r.mine && r.result!.people[0] === step.team);
        body = <MemberPick names={two.length === 2 ? two : []} lit={mine?.result?.member ?? null} onPick={async (m) => { await one(e.key, e.records?.[0] ?? e.key, { people: [step.team!], member: m }, mine?.result?.member === m ? mine : undefined, mine); close(); }} />;
      }
      foot = friendFoot;
    } else if (step.k === "amount") {
      if (!step.person) {
        title = `${e.label}: who?`;
        body = grid(whoCan(sc, e.who, results).names, (n) => setTrail((t) => [...t.slice(0, -1), { ...step, person: n }]));
      } else {
        title = `${step.person}: how much?`;
        sub = e.label;
        const mine = tonight(e.key).find((r) => r.mine && r.result!.people[0] === step.person);
        body = <AmountPick start={mine?.result?.units ?? null} onSave={async (v) => { await act.add({ entry: e.key, moment: e.moments[0], people: [step.person!], amount: v, ...(mine ? { replaces: mine.id } : {}) }); close(); }} />;
      }
    }
  }

  const prev = trail[trail.length - 2];
  return (
    <Sheet
      open={!!open}
      onOpenChange={(o) => !o && close()}
      title={<span className="type-caption text-[22px]" data-score-step={step.k}>{title}</span>}
      subtitle={sub ?? undefined}
      back={prev && !(editing && trail.length === 2) ? { label: prev.k === "what" ? "What happened?" : "Back", onClick: back } : undefined}
      foot={foot ?? undefined}
    >
      {body}
    </Sheet>
  );
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** An entry that a person tapped first can save at once (or ask the one thing left). */
const takesOne = (e: Entry) => ["one", "any", "count", "faceOff", "save", "tallyWho", "votes", "whom", "member", "amount"].includes(e.type);
/** The entry's own moment id for a result's event id. */
const rawMoment = (sc: ScoreIt, e: Entry, moment: string) => e.moments.find((m) => ev(sc, m) === moment) ?? e.moments[0] ?? "";

function ExactlySheet({ sc, e, moment, names, because, mine, act, onBack, onClose }: { sc: ScoreIt; e: Entry; moment: string; names: string[]; because: string | null; mine: LiveSeen | undefined; act: ScoreActions; onBack: () => void; onClose: () => void }) {
  const [on, setOn] = useState<string[]>(mine?.result?.people ?? []);
  const n = e.count ?? 2;
  const tap = async (name: string) => {
    const next = on.includes(name) ? on.filter((x) => x !== name) : [...on, name].slice(-n);
    setOn(next);
    // The last tap saves (picks, 2.8a).
    if (next.length === n) {
      await act.add({ entry: e.key, moment, people: next, ...(mine ? { replaces: mine.id } : {}) });
      onClose();
    }
  };
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={<span className="type-caption text-[22px]">{e.label}</span>} subtitle={`pick ${n} · the last tap saves`} back={{ label: "What happened?", onClick: onBack }}>
      <div className="flex flex-col gap-3">
        {because && <p className="text-detail text-muted-foreground">{because}</p>}
        <div className="grid grid-cols-3 gap-2.5">
          {names.map((name) => (
            <button key={name} type="button" onClick={() => void tap(name)} className="flex flex-col items-center gap-1">
              <CastFace name={name} sc={sc} size={76} mark={on.includes(name) ? <b className="absolute right-0.5 top-0.5 grid size-5 place-items-center rounded-full bg-chyron text-chyron-foreground"><Check className="size-3.5" strokeWidth={3} aria-hidden /></b> : null} />
              <span className="w-full text-center text-detail font-semibold">
                <FitName px={13}>{name}</FitName>
              </span>
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}

function MemberPick({ names, lit, onPick }: { names: string[]; lit: string | null; onPick: (m: string) => void }) {
  const [typed, setTyped] = useState("");
  if (names.length === 2)
    return (
      <div className="grid grid-cols-2 gap-2.5">
        {names.map((m) => (
          <button key={m} type="button" data-member={m} onClick={() => onPick(m)} className={`nd-press h-24 rounded-[6px] text-[18px] font-bold ${lit === m ? "bg-chyron text-chyron-foreground" : "bg-card"}`}>
            {m}
          </button>
        ))}
      </div>
    );
  return (
    <form className="flex gap-2" onSubmit={(ev) => { ev.preventDefault(); if (typed.trim()) onPick(typed.trim()); }}>
      <input value={typed} onChange={(x) => setTyped(x.target.value)} placeholder="Their first name" maxLength={40} aria-label="Their first name" className="h-12 min-w-0 flex-1 rounded-[4px] border border-input bg-card px-3 text-base" />
      <button type="submit" className="h-12 rounded-[4px] bg-foreground px-4 font-bold text-background">Save</button>
    </form>
  );
}

function AmountPick({ start, onSave }: { start: number | null; onSave: (v: number) => void }) {
  const [v, setV] = useState(start != null ? String(start) : "");
  const n = Number(v);
  return (
    <form className="flex gap-2" onSubmit={(ev) => { ev.preventDefault(); if (Number.isInteger(n) && n > 0) onSave(n); }}>
      <input value={v} inputMode="numeric" onChange={(x) => setV(x.target.value.replace(/\D/g, ""))} placeholder="0" aria-label="How much" className="type-num h-14 min-w-0 flex-1 rounded-[4px] border border-input bg-card px-3 text-num-lead" />
      <button type="submit" disabled={!(n > 0)} className="h-14 rounded-[4px] bg-chyron px-5 font-extrabold text-chyron-foreground disabled:bg-secondary disabled:text-muted-foreground">
        <Plus className="inline size-4" aria-hidden /> Save
      </button>
    </form>
  );
}
