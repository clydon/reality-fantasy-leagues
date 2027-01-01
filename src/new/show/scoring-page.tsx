"use client";

import { useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Pencil } from "lucide-react";
import type { GameView } from "@/lib/game/game-view";
import type { Receipt, ReceiptGroup, ReceiptLine, ReceiptPerson, ScoringMoment, ScoringRead } from "@/lib/game/scoring-page";
import { differ, folded, moreWords, noteWords, ordered, pts, whyWords } from "@/lib/game/scoring-words";
import { seasonTail } from "@/lib/game/season-name.js";
import { epName, epTitle } from "@/lib/game/show-words";
import { useGameScoring } from "../data";
import { CountsLine } from "../sports/counts";
import { NavLink } from "../nav";
import { paths } from "../routes";
import type { ShowData } from "../screens/show-space";
import { PushedPage, usePushedPage } from "../ui/page";
import { CaptainTag, scoresSay } from "../ui/captain";
import { Btn } from "../ui/parts";
import { ShowArt } from "../ui/show-bar";
import { castName, faceIn } from "./moves";
import { Face } from "./parts";
import { ChangedRow, CountList, EffectBox, NameSheet, ResetRow, SaveBar, SetsSheet, Steps, pointsName, useChange, useEffectOfDraft, type Change, type Placed } from "./scoring-change";

// Scoring (docs/design-round/scoring-spec.md, "Big numbers, as it's built"; the user, 2026-12-23: "Scoring I pick Big Numbers"): what's
// worth how many points in this game, a bar a moment, the number on its slanted plate, best at the top and what costs you under it. A
// bar opens where it is, on who's done it. See why adds one of your episodes up, a line a moment. For everybody in a game scored by
// moments, and whoever's watching it on the couch; whoever runs the game changes them here (scoring-change.tsx). A page pushed over the game (?page=scoring&game=&ep=); the sums are lib/game/scoring-page.ts, read at your own mark.

/** Whether a game has a Scoring page: a show's, scored by what people do. */
export const hasScoring = (g: GameView) => g.page.facts.scoreBy === "moments";

/** Scoring, opened from anywhere on a game's page: `ep`, on See why at that episode. */
export function useScoringPage() {
  const page = usePushedPage("scoring", ["game", "ep"]);
  return { ...page, openOn: (g: GameView, ep?: number) => page.showWith({ game: g.leagueId, ...(ep != null ? { ep: String(ep) } : {}) }) };
}

/** What a show's game counts, in a line: "Fantasy points" and which points they are, by the names this page has for them. Only what's always so
 *  till they're read; where only some things score, or each is worth one, there's no table to name. */
export function FantasyPoints({ g }: { g: GameView }) {
  const d = useGameScoring(g.leagueId, hasScoring(g)).data?.scoring;
  if (d?.some) return <CountsLine counts={{ name: "Only some things score", kind: null }} />;
  return <CountsLine counts={{ name: "Fantasy points", kind: d ? pointsName(d, null) : null }} />;
}

/** `games`: the games this page may be asked for (a game in stages: the stage on now, and the game itself). */
export function ScoringPage({ show, games, art }: { show: ShowData; games: GameView[]; art: string | null }) {
  const page = useScoringPage();
  const params = useSearchParams();
  const asked = params.get("game");
  const g = games.find((x) => x.leagueId === asked) ?? games.find(hasScoring) ?? games[0];
  const ep = Number(params.get("ep")) || null;
  const name = `${(show.header?.show.name ?? "").replace(/^The /, "")}${seasonTail(show.header)}`;
  return (
    <PushedPage
      open={page.open}
      onClose={page.close}
      title="Scoring"
      head={
        <header className="scp-top">
          <ShowArt seasonId={`scoring-${g.leagueId}`} artUrl={art} name={name} bare className="scp-art" position="right 20%" />
          <h1 tabIndex={-1} className="type-title outline-none">Scoring</h1>
          <p className="scp-of">
            {g.name} · {name}
          </p>
        </header>
      }
    >
      <Body key={`${g.leagueId}:${ep ?? ""}`} show={show} g={g} ep={ep} />
    </PushedPage>
  );
}

function Body({ show, g, ep }: { show: ShowData; g: GameView; ep: number | null }) {
  const read = useGameScoring(g.leagueId, true);
  if (read.data?.scoring) return <Board show={show} g={g} d={read.data.scoring} ep={ep} />;
  if (read.data || read.error)
    return (
      <div className="px-4 pt-4">
        <p className="type-body text-muted-foreground">{read.data ? "This game isn’t scored by what people do. How to play says how it’s won." : "Scoring didn’t load."}</p>
        {read.error && (
          <Btn className="mt-4" action={() => read.refetch()}>
            Try again
          </Btn>
        )}
      </div>
    );
  return <Waiting you={!!g.you} />;
}

/** The page's own shape while it loads: bars with no words, never a guess. */
function Waiting({ you }: { you: boolean }) {
  return (
    <div className="scp" role="status" aria-busy aria-label="Loading">
      <div className="scp-card animate-pulse motion-reduce:animate-none">
        <div className="scp-row" />
        {you && <div className="scp-row" />}
      </div>
      <h2 className="type-section scp-h">Earns points</h2>
      <ul className="scp-bars animate-pulse motion-reduce:animate-none">
        {Array.from({ length: 8 }, (_, i) => (
          <li key={i}>
            <span className="scp-bar" data-band="nil">
              <b />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Board({ show, g, d, ep }: { show: ShowData; g: GameView; d: ScoringRead; ep: number | null }) {
  const last = d.receipts.at(-1)?.ep ?? null;
  const [why, setWhy] = useState(ep !== null && last !== null);
  const [at, setAt] = useState(ep !== null && d.receipts.some((r) => r.ep === ep) ? ep : last);
  const [open, setOpen] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"sets" | "name" | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const change = useChange(g, d);
  // Another set to start from: what was open shuts, and the page comes back to its top, where what it would do is.
  const c: Change | null = change && {
    ...change,
    pick(key, saved) {
      setOpen(null);
      change.pick(key, saved);
      document.querySelector(`[data-scoring="${g.leagueId}"]`)?.closest("[role=dialog]")?.scrollTo({ top: 0 });
    },
  };
  const answer = useEffectOfDraft(g.leagueId, c);
  const trying = !!c?.dirty && c.draft.set !== null;
  // A set's is at the top for as long as it's being tried. After Clear all it's along the bottom instead, or each thing counted would move
  // the list under a thumb; a number here and there says it on its own bar.
  const boxed = trying && c!.draft.set !== "clear";
  const nameOf = (id: string) => castName(faceIn(g, id), g);
  // A line of the receipt opens its moment, wherever it's folded away.
  const toMoment = (id: string) => {
    setOpen(id);
    requestAnimationFrame(() => {
      const bar = list.current?.querySelector<HTMLElement>(`[data-moment="${CSS.escape(id)}"]`);
      bar?.focus({ preventScroll: true });
      bar?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    });
  };
  const yours = at === null ? null : { when: epTitle(show.words, at, "long"), of: (m: Placed) => (m.did.find(([n]) => n === at)?.[1] ?? []).filter((id) => d.yours[at]?.includes(id)) };
  const face = (id: string) => <Who g={g} id={id} size={26} yours />;
  const opened = (p: Placed) => {
    const m = d.moments.find((x) => x.id === p.id) ?? p;
    return (
      <Opened show={show} g={g} d={d} m={m} nameOf={nameOf}>
        {c && !m.out && (
          <>
            <Steps d={d} c={c} m={m} />
            {c.dirty && !c.none && (
              <div className="pb-5">
                <EffectBox show={show} g={g} {...answer} />
              </div>
            )}
          </>
        )}
      </Opened>
    );
  };
  return (
    <div className="scp" data-scoring={g.leagueId} data-through={d.through} ref={list}>
      <section className="scp-card" aria-label="This game’s points">
        <WhoseRow g={g} d={d} c={c} onSets={() => setSheet("sets")} />
        {c && <ResetRow d={d} c={c} />}
        <CaptainLine show={show} g={g} />
        {d.changed && !trying && <ChangedRow g={g} d={d} x={d.changed} />}
        {trying ? null : at !== null && last !== null ? <WhyRow show={show} d={d} at={at} onAt={setAt} open={why} onOpen={setWhy} /> : <NotYet show={show} g={g} d={d} />}
        {!trying && why && at !== null && <ReceiptBody key={at} show={show} g={g} d={d} r={d.receipts.find((r) => r.ep === at)!} nameOf={nameOf} onLine={toMoment} />}
      </section>
      {boxed && (
        <div className="px-4 pt-3">
          <EffectBox show={show} g={g} {...answer} />
        </div>
      )}
      <MomentBars<Placed> key={c?.draft.set ?? "own"} moments={c?.placed ?? d.moments} giving={!!c} open={open} onOpen={setOpen} yours={yours} faceOf={face}>
        {opened}
      </MomentBars>
      {c && <CountList c={c} bar={(m) => <BarRow m={m} open={open === m.id} onOpen={() => setOpen(open === m.id ? null : m.id)} faces={null} wasToo giving>{opened(m)}</BarRow>} />}
      <p className="type-small px-4 pb-10 pt-6 text-muted-foreground">
        {d.through ? "Our AI reads the recaps after each episode and finds who did what. If it’s got something wrong, say so on the episode’s page." : "After each episode our AI reads the recaps and finds who did what. Nobody has to keep score."}
      </p>
      {c && (
        <>
          <SaveBar show={show} g={g} d={d} c={c} answer={answer} said={c.draft.set !== "clear" && (boxed || open !== null)} onName={() => setSheet("name")} />
          <SetsSheet g={g} d={d} c={c} open={sheet === "sets"} onClose={() => setSheet(null)} onName={() => setSheet("name")} />
          <NameSheet key={sheet === "sets" ? "sets" : "name"} show={show} g={g} d={d} c={c} open={sheet === "name"} onClose={() => setSheet(null)} />
        </>
      )}
    </div>
  );
}

// ---------- the card at the top: whose points these are, and yours ----------

/** Which points this game plays by, and who can change them. */
function WhoseRow({ g, d, c, onSets }: { g: GameView; d: ScoringRead; c: Change | null; onSets: () => void }) {
  const n = d.moments.filter((m) => m.was !== undefined).length;
  const counting = d.moments.filter((m) => m.points !== 0).length;
  const few = d.some && counting <= 8 && !c?.dirty;
  const runner = (g.runnerIds ?? []).map((id) => g.table.find((r) => r.playerId === id)).find((r) => !!r);
  const named = !!d.set || (!!c && c.draft.set !== null);
  const trying = !!c?.dirty && c.draft.set !== null;
  return (
    <div className="scp-row" data-scoring-whose>
      <span className="min-w-0 flex-1">
        {!d.some && <span className="type-small block text-muted-foreground">Fantasy points</span>}
        <b className="type-row block">{few ? `Only ${counting} ${counting === 1 ? "thing scores" : "things score"} here` : `${trying && c?.draft.set !== "clear" ? "Trying: " : ""}${pointsName(d, c)}`}</b>
        {/* How many aren't the show's, never "changed": an older game holds the numbers it was made with, and nobody changed those. */}
        {n > 0 && !named && <small className="type-small mt-0.5 block text-muted-foreground" data-scoring-apart={n}>{differ(n)}</small>}
        <small className="type-small mt-0.5 block text-muted-foreground">
          {c ? (c.draft.set !== null && c.dirty ? "Not saved yet" : "You run this game") : d.frozen ? "Locked for the season" : d.over ? "The game’s finished, so they stay as they are" : d.fixed ? "Everything here is worth one" : runner?.you || g.yourRole === "commissioner" ? "You run this game" : `Only ${runner ? runner.name.split(" ")[0] : "whoever runs it"} can change these`}
        </small>
      </span>
      {c && (
        <button type="button" data-pick-set onClick={onSets} className="scp-small nd-press">
          Use other points
        </button>
      )}
    </div>
  );
}

/** In a game with a captain, what yours does and who it is (BACKLOG 1186). */
function CaptainLine({ show, g }: { show: ShowData; g: GameView }) {
  const times = g.page.facts.captainTimes;
  if (!times) return null;
  const cap = g.over ? null : g.twists?.captain;
  const who = cap?.castawayId ? faceIn(g, cap.castawayId) : null;
  return (
    <div className="scp-row" data-scoring-captain={times}>
      {who && (
        <span className="relative block size-10 flex-none overflow-hidden rounded-[2px]">
          <Face src={who.photo} name={who.name} className="size-full text-row" />
          <CaptainTag times={times} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <b className="type-row block">{g.you ? "Your" : "A"} captain {scoresSay(times)}</b>
        {who && <small className="type-small block text-muted-foreground">{castName(who, g)} in {epName(show.words, cap!.episode, "short")}</small>}
      </span>
    </div>
  );
}

/** One of your episodes, its number, and why. Back and on through them sit by its name once it's open, so the three stay together. */
function WhyRow({ show, d, at, onAt, open, onOpen }: { show: ShowData; d: ScoringRead; at: number; onAt: (n: number) => void; open: boolean; onOpen: (o: boolean) => void }) {
  const i = d.receipts.findIndex((r) => r.ep === at);
  const [before, r, after] = [d.receipts[i - 1], d.receipts[i], d.receipts[i + 1]];
  const steps = open && d.receipts.length > 1;
  const out = d.outAfter === at;
  const step = (to: Receipt | undefined, Icon: typeof ChevronLeft, label: string) => (
    <button type="button" aria-label={label} aria-disabled={!to} onClick={() => to && onAt(to.ep)} className={`scp-step nd-press ${to ? "" : "opacity-35"}`}>
      <Icon className="size-5" aria-hidden />
    </button>
  );
  return (
    <div className="scp-row" data-scoring-why={at} data-open={open || undefined}>
      {steps && step(before, ChevronLeft, `The ${show.words.episode.toLowerCase()} before`)}
      <span className={`min-w-0 ${steps ? "" : "flex-1"}`}>
        <span className="type-head block">
          {epTitle(show.words, at, "long")}
          {steps ? "" : " gave you"}
        </span>
        {(steps || out) && <small className="type-small block text-muted-foreground">{out ? "You were out after it" : "gave you"}</small>}
      </span>
      {steps && step(after, ChevronRight, `The ${show.words.episode.toLowerCase()} after`)}
      <b className="type-num ml-auto text-headline-card" data-scoring-total>
        {pts(r.total, false)}
      </b>
      <span className="sr-only" aria-live="polite">
        {open ? `${epTitle(show.words, at, "long")} gave you ${pts(r.total, false)}` : ""}
      </span>
      <button type="button" data-see-why onClick={() => onOpen(!open)} className="scp-small nd-press">
        {open ? (
          <>
            <span className="max-[340px]:sr-only">Hide</span>
            <ChevronUp className="size-5 min-[341px]:hidden" aria-hidden />
          </>
        ) : (
          "See why"
        )}
      </button>
    </div>
  );
}

/** Playing, and nothing of yours has counted yet: when it does. */
function NotYet({ show, g, d }: { show: ShowData; g: GameView; d: ScoringRead }) {
  if (!g.you) return null;
  const from = Math.max(1, g.from ?? 1);
  if (d.through >= from) return null;
  const airs = show.upNext?.number === from && show.upNext.airAt && !g.ownPace ? new Date(show.upNext.airAt) : null;
  return (
    <div className="scp-row" data-scoring-starts>
      <span className="type-row">{airs ? `Scoring starts ${airs.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}` : `Scoring starts with ${epName(show.words, from, "long")}`}</span>
    </div>
  );
}

// ---------- See why: the episode, added up ----------

/** More than this many people and each one folds to their number: a tap has their lines. */
const FEW = 5;

function ReceiptBody({ show, g, d, r, nameOf, onLine }: { show: ShowData; g: GameView; d: ScoringRead; r: Receipt; nameOf: (id: string) => string; onLine: (id: string) => void }) {
  const many = r.people.length + r.groups.length > FEW;
  const counted = r.people.filter((p) => !p.out);
  const out = r.people.filter((p) => p.out);
  const line = { labelOf: (l: ReceiptLine) => (l.why ? whyWords(l.why, show.words.episode) : l.who ? nameOf(l.who) : `${l.label ?? d.moments.find((m) => m.id === l.id)?.label ?? ""}${(l.n ?? 1) > 1 ? `, ${l.n} times` : ""}`), nameOf, onLine };
  return (
    <div className="scp-receipt" data-scoring-receipt={r.ep}>
      {counted.map((p) => (
        <Person key={p.id} g={g} p={p} many={many} {...line} />
      ))}
      {r.groups.map((x, i) => (
        <Group key={i} g={g} x={x} {...line} />
      ))}
      {r.extras.map((x, i) => (
        <Line key={i} l={x} {...line} />
      ))}
      {!counted.length && !r.groups.length && <p className="type-small py-3 text-muted-foreground">Nobody of yours was in for it.</p>}
      {out.length > 0 && (
        <section>
          <p className="type-label pb-1 pt-3 text-muted-foreground">{r.best === 1 ? "Not counted, your best one is" : `Not counted, your best ${r.best} are`}</p>
          {out.map((p) => (
            <p key={p.id} className="flex min-h-11 items-center gap-3 text-muted-foreground" data-receipt-out={p.id}>
              <Who g={g} id={p.id} size={28} />
              <span className="type-row min-w-0 flex-1">{nameOf(p.id)}</span>
              <b className="type-num text-num">{pts(p.total, false)}</b>
              <Slot />
            </p>
          ))}
        </section>
      )}
      {/* Where somebody disagrees, the way to put it right: that episode's page has who said so, and Fix it. */}
      <NavLink href={paths.episode(show.header?.seasonId ?? "", r.ep)} data-receipt-wrong className="scp-wrong nd-press">
        <span className="min-w-0 flex-1">
          <span className="text-muted-foreground">Something wrong?</span> <b className="font-bold">Go to {epName(show.words, r.ep, "long")}</b>
        </span>
        <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
      </NavLink>
    </div>
  );
}
type LineWays = { labelOf: (l: ReceiptLine) => string; nameOf: (id: string) => string; onLine: (id: string) => void };

function Person({ g, p, many, ...ways }: { g: GameView; p: ReceiptPerson; many: boolean } & LineWays) {
  const [open, setOpen] = useState(false);
  const head = (
    <>
      <Who g={g} id={p.id} size={40} />
      <b className="type-head min-w-0 flex-1 text-left">{ways.nameOf(p.id)}</b>
      <b className="type-num text-num-lead">{pts(p.total, false)}</b>
    </>
  );
  const folds = many && p.lines.length > 0;
  return (
    <section data-receipt-person={p.id}>
      {folds ? (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="scp-star nd-press">
          {head}
          <ChevronDown className={`size-4 flex-none text-muted-foreground transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>
      ) : (
        <div className="scp-star">
          {head}
          <Slot />
        </div>
      )}
      {(!folds || open) && p.lines.map((l, i) => <Line key={i} l={l} {...ways} />)}
      {!many && !p.lines.length && p.total === 0 && <p className="scp-line type-small text-muted-foreground">Nothing that scores</p>}
      {!p.lines.length && p.total !== 0 && <p className="scp-line type-small text-muted-foreground">We can’t break this one down</p>}
    </section>
  );
}

function Group({ g, x, ...ways }: { g: GameView; x: ReceiptGroup } & LineWays) {
  return (
    <section data-receipt-group={x.name ?? ""}>
      <div className="scp-star">
        <span className="flex flex-none gap-1">
          {x.members.slice(0, 2).map((id) => (
            <Who key={id} g={g} id={id} size={28} />
          ))}
        </span>
        <span className="min-w-0 flex-1">
          <b className="type-head block">{x.name ?? "Your group"}</b>
          {(x.mean || x.empty) && <small className="type-small block text-muted-foreground">{x.empty ? "It didn’t count this time" : `The average of the ${x.mean} in it`}</small>}
        </span>
        <b className="type-num text-num-lead">{pts(x.total, false)}</b>
        <Slot />
      </div>
      {x.lines.map((l, i) => (
        <Line key={i} l={l} {...ways} />
      ))}
    </section>
  );
}

/** The room a chevron takes, on a row that opens nothing: the numbers stay one column. */
const Slot = () => <span className="w-4 flex-none" aria-hidden />;

function Line({ l, labelOf, nameOf, onLine }: { l: ReceiptLine } & LineWays) {
  // A line with a bar of its own opens it.
  const opens = !!l.id && l.label === undefined;
  const words = (
    <>
      <span className="min-w-0 flex-1 text-left">
        <span className="type-row block font-medium">{labelOf(l)}</span>
        {l.note && <small className="type-small block text-muted-foreground">{noteWords(l.note, nameOf)}</small>}
      </span>
      <b className="type-num text-right text-num">{pts(l.points)}</b>
      {opens ? <ChevronDown className="size-4 flex-none text-muted-foreground" aria-hidden /> : <Slot />}
    </>
  );
  return opens ? (
    <button type="button" data-receipt-line={l.id} onClick={() => onLine(l.id!)} className="scp-line nd-press">
      {words}
    </button>
  ) : (
    <div className="scp-line" data-receipt-line={l.id ?? l.why?.k ?? "who"}>
      {words}
    </div>
  );
}

function Who({ g, id, size, yours }: { g: GameView; id: string; size: number; yours?: boolean }) {
  const c = faceIn(g, id);
  return (
    <span className={`block flex-none overflow-hidden rounded-[2px] ${yours ? "outline-2 outline-foreground" : ""}`} style={{ width: size, height: size }}>
      <Face src={c?.photo ?? null} name={c?.name} className={`size-full ${size > 30 ? "text-row" : "text-badge"}`} />
    </span>
  );
}

// ---------- the bars ----------

const band = (n: number) => (n < 0 ? "cost" : n >= 3 ? "great" : n >= 1 ? "good" : n > 0 ? "small" : "nil");
/** `now`: what it's worth while it's being changed; it keeps its place by `points` until that's saved. */
type Barred = Pick<ScoringMoment, "id" | "label" | "points" | "did" | "end" | "was" | "out"> & { now?: number; saved?: number };

/**
 * Every moment as a bar: what pays, best first, then what costs, each with its smallest folded together; the season's end apart; what
 * scores nothing last. `children`: what a bar opens on (none: How it works, where a bar is only its number). Bars of one worth sit
 * close, with a step where the number changes.
 */
export function MomentBars<T extends Barred>({ moments, open = null, onOpen, yours = null, faceOf, children, inset = true, giving = false }: { moments: T[]; /** Whoever's looking can give points to what has none. */ giving?: boolean; open?: string | null; onOpen?: (id: string | null) => void; /** Who of yours did a thing in the episode the page is on, and which that is. */ yours?: { when: string; of: (m: T) => string[] } | null; faceOf?: (id: string) => ReactNode; children?: (m: T) => ReactNode; /** On a page with its own gutter. */ inset?: boolean }) {
  const [unfolded, setUnfolded] = useState<Record<string, boolean>>({});
  const all = ordered(moments);
  const apart = moments.filter((m) => m.was !== undefined).length;
  const pays = folded(all.filter((m) => m.points > 0 && !m.end));
  // What costs the most first, as what pays the most is.
  const costly = all.filter((m) => m.points < 0 && !m.end);
  const costs = folded([...new Set(costly.map((m) => m.points))].sort((a, b) => a - b).flatMap((p) => costly.filter((m) => m.points === p)), 5);
  const end = all.filter((m) => m.end && m.points !== 0);
  const nil = all.filter((m) => m.points === 0);
  // One opened from a receipt shows, whatever fold it's in, and the fold stays open once that bar's shut.
  const held = open === null ? null : ([["pays", pays.small], ["costs", costs.small], ["end", end], ["nil", nil]] as const).find(([, list]) => list.some((m) => m.id === open))?.[0];
  if (held && unfolded[held] === undefined) setUnfolded((u) => ({ ...u, [held]: true }));
  const has = (key: string) => !!unfolded[key];
  const facesOf = (ids: string[]) => (ids.length > 0 && faceOf ? <Yours ids={ids} when={yours?.when ?? ""} faceOf={faceOf} /> : null);
  // What a fold hides that somebody would miss: yours in it, and what this game doesn't score as the show does.
  const inFold = (list: T[], words: string) => {
    const n = list.filter((m) => m.was !== undefined).length;
    return n ? `${differ(n)}: ${list.filter((m) => m.was !== undefined).map((m) => m.label).join(", ")}` : words;
  };
  const toggle = (key: string, list: T[]) => {
    setUnfolded((u) => ({ ...u, [key]: !u[key] }));
    if (has(key) && list.some((m) => m.id === open)) onOpen?.(null);
  };
  const bars = (list: T[], within = false) => (
    <ul className={`scp-bars ${within || !inset ? "scp-bars-in" : ""}`}>
      {list.map((m, i) => (
        <BarRow key={m.id} m={m} step={i > 0 && list[i - 1].points !== m.points} open={open === m.id} onOpen={children && onOpen ? () => onOpen(open === m.id ? null : m.id) : undefined} faces={facesOf(yours?.of(m) ?? [])} wasToo={apart <= 5} giving={giving}>
          {open === m.id && children?.(m)}
        </BarRow>
      ))}
    </ul>
  );
  const side = (key: "pays" | "costs", title: string, x: { shown: T[]; small: T[] }) =>
    x.shown.length > 0 && (
      <section data-scoring-side={key}>
        <h2 className={`type-section scp-h ${inset ? "" : "px-0!"}`}>{title}</h2>
        {/* What whoever runs the game does here, said where the numbers are. */}
        {giving && key === (pays.shown.length ? "pays" : "costs") && (
          <p className="type-row -mt-1 px-4 pb-3" data-points-how>
            Tap one to change what it’s worth
          </p>
        )}
        {bars(has(key) ? [...x.shown, ...x.small] : x.shown)}
        {x.small.length > 0 && (
          <div className={inset ? "px-4" : ""}>
            <Fold data={key} title={has(key) ? "Show fewer" : moreWords(x.small.map((m) => m.points))} line={has(key) ? null : inFold(x.small, x.small.map((m) => m.label).join(", "))} faces={has(key) ? null : facesOf([...new Set(x.small.flatMap((m) => yours?.of(m) ?? []))])} open={has(key)} onOpen={() => toggle(key, x.small)} plain />
          </div>
        )}
      </section>
    );
  return (
    <>
      {side("pays", "Earns points", pays)}
      {side("costs", "Costs points", costs)}
      {(end.length > 0 || nil.length > 0) && (
        <div className={`mt-6 ${inset ? "px-4" : ""}`}>
          {end.length > 0 && <Fold data="end" title="At the end of the season" line={inFold(end, `${end.length} more, for whoever gets that far`)} open={has("end")} onOpen={() => toggle("end", end)} />}
          {has("end") && end.length > 0 && bars(end, true)}
          {nil.length > 0 && <Fold data="nil" title={`${nil.length} that ${nil.length === 1 ? "scores" : "score"} nothing here`} line={inFold(nil, giving ? "Give any of them points" : nil.length === 1 ? "It happens, and nobody gets points" : "They happen, and nobody gets points")} open={has("nil")} onOpen={() => toggle("nil", nil)} />}
          {has("nil") && nil.length > 0 && bars(nil, true)}
        </div>
      )}
    </>
  );
}

/** A bar in its list, and what it opens on under it. */
function BarRow<T extends Barred>({ step, children, ...bar }: { step?: boolean; children?: ReactNode } & Parameters<typeof Bar<T>>[0]) {
  return (
    <li data-step={step ? "" : undefined}>
      <Bar {...bar} />
      {bar.open && children && <div className="scp-opened">{children}</div>}
    </li>
  );
}

function Bar<T extends Barred>({ m, open, onOpen, faces, wasToo, giving }: { m: T; open: boolean; /** A tap changes it. */ giving?: boolean; onOpen?: () => void; faces: ReactNode; /** Say what the show gives where this game doesn't: only while a few differ (a game with its own number on every bar says it in each, opened). */ wasToo: boolean }) {
  const v = m.now ?? m.points;
  const moved = m.saved !== undefined && m.saved !== v;
  const body = (
    <>
      <b className="type-num">{pts(v)}</b>
      <span className="type-row">
        {m.label}
        {/* Open, the number itself is under it and says so: nothing's added over − and + while they're being tapped. */}
        {moved && !open && (
          <small className="type-small block text-muted-foreground" data-moment-was={m.saved}>
            It was {pts(m.saved!)}
          </small>
        )}
        {!moved && wasToo && m.was !== undefined && <small className="type-small block text-muted-foreground">The show gives {pts(m.was)}</small>}
      </span>
      {faces}
      {onOpen && giving && !open && <Pencil className="mr-5 size-4 flex-none self-center text-muted-foreground" aria-hidden />}
      {onOpen && (!giving || open) && <ChevronDown className={`mr-5 size-4 flex-none self-center text-muted-foreground transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />}
    </>
  );
  return onOpen ? (
    <button type="button" aria-expanded={open} data-moment={m.id} data-points={v} data-band={band(v)} onClick={onOpen} className="scp-bar nd-press">
      {body}
    </button>
  ) : (
    <div data-moment={m.id} data-points={v} data-band={band(v)} className="scp-bar">
      {body}
    </div>
  );
}

/** Yours who did it in the episode the page is on, ringed: three faces, or two and how many more, in words (a "+1" here would read as points). */
function Yours({ ids, when, faceOf }: { ids: string[]; when: string; faceOf: (id: string) => ReactNode }) {
  return (
    <span className="scp-yours" data-yours={ids.length} role="img" aria-label={`${ids.length === 1 ? "One of yours" : `${ids.length} of yours`}, ${when}`}>
      {ids.slice(0, ids.length > 3 ? 2 : 3).map((id) => (
        <i key={id}>{faceOf(id)}</i>
      ))}
      {ids.length > 3 && <span className="type-small whitespace-nowrap text-muted-foreground">{ids.length - 2} more</span>}
    </span>
  );
}

/** A fold: what's in it, said on it. */
function Fold({ title, line, faces, open, onOpen, plain, data }: { title: string; line: string | null; faces?: ReactNode; open: boolean; onOpen: () => void; /** Under bars, with no rule over it. */ plain?: boolean; data: string }) {
  return (
    <button type="button" aria-expanded={open} data-scoring-fold={data} onClick={onOpen} className={`scp-fold nd-press ${plain ? "border-t-0!" : ""}`}>
      <span className="min-w-0 flex-1 text-left">
        <b className="type-row block">{title}</b>
        {line && <small className="type-small block truncate text-muted-foreground">{line}</small>}
      </span>
      {faces}
      <ChevronDown className={`size-5 flex-none text-muted-foreground transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
    </button>
  );
}

// ---------- one moment, opened ----------

/** Who's done it, as far as you've watched, the newest episode first, yours first and ringed. A row goes to that episode, where Fix it is. */
function Opened({ show, g, d, m, nameOf, children }: { show: ShowData; g: GameView; d: ScoringRead; m: ScoringMoment; nameOf: (id: string) => string; children?: ReactNode }) {
  const [all, setAll] = useState(false);
  const seasonId = show.header?.seasonId ?? "";
  const mine = (ep: number, id: string) => !!d.yours[ep]?.includes(id);
  const rest = all ? 0 : m.did.length - 3;
  const rows = useRef<HTMLUListElement>(null);
  return (
    <div data-moment-open={m.id}>
      {children}
      {m.rare && <p data-moment-rare className="type-small mb-3 text-muted-foreground">Recaps rarely mention this</p>}
      {m.out && <p className="type-small mb-3 text-muted-foreground">This game doesn’t count it</p>}
      {m.own && <p className="type-small mb-3 text-muted-foreground">{m.own === "ai" ? "One of your own. Our AI looks for it each episode" : "One of your own. Somebody says who did it on each episode’s page"}</p>}
      {m.was !== undefined && <p className="type-small mb-3 text-muted-foreground">The show gives {pts(m.was)}</p>}
      <p className="type-label text-muted-foreground">Who’s done it</p>
      {!m.did.length ? (
        <p className="type-small py-2 text-muted-foreground">{m.secret ? "Told once they’ve left" : d.through ? `Nobody yet, up to ${epName(show.words, d.through, "long")}` : "Nobody yet"}</p>
      ) : (
        <ul ref={rows}>
          {(all ? m.did : m.did.slice(0, 3)).map(([ep, ids]) => {
            const who = [...ids].sort((a, b) => Number(mine(ep, b)) - Number(mine(ep, a)));
            const yours = who.filter((id) => mine(ep, id));
            const named = who.slice(0, who.length > 3 ? 2 : 3).map(nameOf);
            const more = who.length - named.length;
            const said = more > 0 ? `${named.join(", ")} and ${more} more` : named.length > 1 ? `${named.slice(0, -1).join(", ")} and ${named.at(-1)}` : named[0];
            return (
              <li key={ep}>
                <NavLink href={paths.episode(seasonId, ep)} data-did={ep} className="scp-did nd-press">
                  <span className="w-9 flex-none">
                    <small className="type-small block text-muted-foreground">{show.words.ep ?? "Ep"}</small>
                    <b className="type-num text-num">{ep}</b>
                  </span>
                  <span className="scp-faces flex flex-none gap-2" aria-hidden>
                    {who.slice(0, 3).map((id) => (
                      <Who key={id} g={g} id={id} size={32} yours={mine(ep, id)} />
                    ))}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="type-row block">{said}</span>
                    {yours.length > 0 && <small className="type-small block text-muted-foreground">{yours.length === who.length ? (yours.length > 1 ? "All yours" : "Yours") : yours.length === 1 ? `${nameOf(yours[0])} is yours` : `${yours.length} of them are yours`}</small>}
                  </span>
                  <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
                </NavLink>
              </li>
            );
          })}
        </ul>
      )}
      {m.secret && m.did.length > 0 && <p className="type-small pb-2 text-muted-foreground">Anyone still in is told once they’ve left</p>}
      {rest > 0 && (
        <button type="button" data-did-more onClick={() => { setAll(true); requestAnimationFrame(() => rows.current?.querySelectorAll<HTMLElement>("[data-did]")[3]?.focus({ preventScroll: true })); }} className="scp-more nd-press">
          {rest} earlier {rest === 1 ? show.words.episode.toLowerCase() : `${show.words.episode.toLowerCase()}s`}
          <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
        </button>
      )}
    </div>
  );
}
