"use client";

import { useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import type { GameView } from "@/lib/game/game-view";
import { ordered, type Receipt, type ReceiptGroup, type ReceiptLine, type ReceiptPerson, type ScoringMoment, type ScoringRead } from "@/lib/game/scoring-page";
import { folded, moreWords, noteWords, pts, whyWords } from "@/lib/game/scoring-words";
import { epName } from "@/lib/game/show-words";
import { useGameScoring } from "../data";
import { NavLink } from "../nav";
import { paths } from "../routes";
import type { ShowData } from "../screens/show-space";
import { PushedPage, usePushedPage } from "../ui/page";
import { Btn } from "../ui/parts";
import { ShowArt } from "../ui/show-bar";
import { castName, faceIn } from "./moves";
import { Face } from "./parts";
import "./scoring-page.css";

// Scoring (docs/design-round/scoring-spec.md, "Big numbers, as it's built"; the user, 2026-12-23: "Scoring I pick Big Numbers"): what's
// worth how many points in this game, a bar a moment, the number on its slanted plate, best at the top and what costs you under it. A
// bar opens where it is, on who's done it. See why adds one of your episodes up, a line a moment. For everybody in a game scored by
// moments, and whoever's watching it on the couch; it changes nothing (release 1): whoever runs the game keeps today's way, Change the
// points. A page pushed over the game (?page=scoring&game=&ep=); the sums are lib/game/scoring-page.ts, read at your own mark.

/** Whether a game has a Scoring page: a show's, scored by what people do. */
export const hasScoring = (g: GameView) => g.page.facts.scoreBy === "moments";

/** Scoring, opened from anywhere on a game's page: `ep`, on See why at that episode. */
export function useScoringPage() {
  const page = usePushedPage("scoring", ["game", "ep"]);
  return { ...page, openOn: (g: GameView, ep?: number) => page.showWith({ game: g.leagueId, ...(ep != null ? { ep: String(ep) } : {}) }) };
}

/** `games`: the games this page may be asked for (a game in stages: the stage on now, and the game itself). */
export function ScoringPage({ show, games, art }: { show: ShowData; games: GameView[]; art: string | null }) {
  const page = useScoringPage();
  const params = useSearchParams();
  const asked = params.get("game");
  const g = games.find((x) => x.leagueId === asked) ?? games.find(hasScoring) ?? games[0];
  const ep = Number(params.get("ep")) || null;
  const name = [(show.header?.show.name ?? "").replace(/^The /, ""), show.header?.seasonNumber].filter(Boolean).join(" ");
  return (
    <PushedPage
      open={page.open}
      onClose={page.close}
      title="Scoring"
      head={
        <header className="scp-top">
          <ShowArt seasonId={`scoring-${g.leagueId}`} artUrl={art} name={name} bare className="scp-art" position="right 20%" />
          <h1 className="type-title">Scoring</h1>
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
    <div className="scp" aria-busy aria-label="Loading">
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
  const list = useRef<HTMLDivElement>(null);
  const nameOf = (id: string) => castName(faceIn(g, id), g);
  // A line of the receipt opens its moment, wherever it's folded away.
  const toMoment = (id: string) => {
    setOpen(id);
    requestAnimationFrame(() => list.current?.querySelector(`[data-moment="${CSS.escape(id)}"]`)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }));
  };
  return (
    <div className="scp" data-scoring={g.leagueId} data-through={d.through} ref={list}>
      <section className="scp-card" aria-label="This game’s points">
        <WhoseRow show={show} g={g} d={d} />
        {at !== null && last !== null ? <WhyRow show={show} d={d} at={at} onAt={setAt} open={why} onOpen={setWhy} /> : <NotYet show={show} g={g} d={d} />}
        {why && at !== null && <ReceiptBody key={at} g={g} d={d} r={d.receipts.find((r) => r.ep === at)!} episode={show.words.episode} nameOf={nameOf} onLine={toMoment} />}
      </section>
      <MomentBars moments={d.moments} open={open} onOpen={setOpen} yoursIn={(m) => (last === null ? [] : (m.did.find(([n]) => n === last)?.[1] ?? []).filter((id) => d.yours[last]?.includes(id)))} faceOf={(id) => <Who g={g} id={id} size={26} yours />}>
        {(m) => <Opened show={show} g={g} d={d} m={m} nameOf={nameOf} />}
      </MomentBars>
      <p className="type-small px-4 pb-10 pt-6 text-muted-foreground">
        {d.through ? "Our AI reads the recaps after each episode and finds who did what. If it’s got something wrong, say so on the episode’s page." : "After each episode our AI reads the recaps and finds who did what. Nobody has to keep score."}
      </p>
    </div>
  );
}

// ---------- the card at the top: whose points these are, and yours ----------

/** Which points this game plays by, and who can change them. */
function WhoseRow({ show, g, d }: { show: ShowData; g: GameView; d: ScoringRead }) {
  const n = d.moments.filter((m) => m.was !== undefined).length;
  const counting = d.moments.filter((m) => m.points !== 0).length;
  const few = d.some && counting <= 8;
  const runs = g.yourRole === "commissioner" && !g.archived && !d.frozen;
  const runner = (g.runnerIds ?? []).map((id) => g.table.find((r) => r.playerId === id)).find((r) => !!r);
  return (
    <div className="scp-row" data-scoring-whose>
      <span className="min-w-0 flex-1">
        <b className="type-head block">{few ? `Only ${counting} ${counting === 1 ? "thing scores" : "things score"} here` : n ? `Using the show’s points, ${n} changed` : "Using the show’s points"}</b>
        {!runs && <small className="type-small mt-0.5 block text-muted-foreground">{d.frozen ? "Locked for the season" : runner?.you ? "You run this game" : `Only ${runner ? runner.name.split(" ")[0] : "whoever runs it"} can change these`}</small>}
      </span>
      {runs && show.header && (
        <NavLink href={paths.backstage(show.header.seasonId, "rules")} data-change-points className="scp-small nd-press">
          Change the points
        </NavLink>
      )}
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
    <button type="button" aria-label={label} disabled={!to} onClick={() => to && onAt(to.ep)} className="scp-step nd-press">
      <Icon className="size-5" aria-hidden />
    </button>
  );
  return (
    <div className="scp-row" data-scoring-why={at} data-open={open || undefined}>
      {steps && step(before, ChevronLeft, `The ${show.words.episode.toLowerCase()} before`)}
      <span className={`min-w-0 ${steps ? "" : "flex-1"}`}>
        <span className="type-row block">
          {epName(show.words, at, "long")}
          {steps ? "" : " gave you"}
        </span>
        {(steps || out) && <small className="type-small block text-muted-foreground">{out ? "You were out after it" : "gave you"}</small>}
      </span>
      {steps && step(after, ChevronRight, `The ${show.words.episode.toLowerCase()} after`)}
      <b className="type-num ml-auto text-num-lead" data-scoring-total>
        {pts(r.total, false)}
      </b>
      <button type="button" aria-expanded={open} aria-label={open ? "Hide why" : "See why"} onClick={() => onOpen(!open)} className="scp-small nd-press">
        {open ? <ChevronUp className="size-5" aria-hidden /> : "See why"}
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
      <span className="type-row">{airs ? `It starts ${airs.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}` : `It starts with ${epName(show.words, from, "long")}`}</span>
    </div>
  );
}

// ---------- See why: the episode, added up ----------

/** More than this many people and each one folds to their number: a tap has their lines. */
const FEW = 5;

function ReceiptBody({ g, d, r, episode, nameOf, onLine }: { g: GameView; d: ScoringRead; r: Receipt; episode: string; nameOf: (id: string) => string; onLine: (id: string) => void }) {
  const many = r.people.length + r.groups.length > FEW;
  const counted = r.people.filter((p) => !p.out);
  const out = r.people.filter((p) => p.out);
  const line = { labelOf: (l: ReceiptLine) => (l.why ? whyWords(l.why, episode) : l.who ? nameOf(l.who) : `${l.label ?? d.moments.find((m) => m.id === l.id)?.label ?? ""}${(l.n ?? 1) > 1 ? `, ${l.n} times` : ""}`), nameOf, onLine };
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
            </p>
          ))}
        </section>
      )}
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
        <div className="scp-star">{head}</div>
      )}
      {(!folds || open) && p.lines.map((l, i) => <Line key={i} l={l} {...ways} />)}
      {!many && !p.lines.length && p.total === 0 && <p className="scp-line type-small text-muted-foreground">Nothing that scores</p>}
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
      </div>
      {x.lines.map((l, i) => (
        <Line key={i} l={l} {...ways} />
      ))}
    </section>
  );
}

function Line({ l, labelOf, nameOf, onLine }: { l: ReceiptLine } & LineWays) {
  const words = (
    <>
      <span className="min-w-0 flex-1 text-left">
        <span className="type-row block font-medium">{labelOf(l)}</span>
        {l.note && <small className="type-small block text-muted-foreground">{noteWords(l.note, nameOf)}</small>}
      </span>
      <b className="type-num text-right text-num">{pts(l.points)}</b>
    </>
  );
  // A line with a bar of its own opens it.
  return l.id && l.label === undefined ? (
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
type Barred = Pick<ScoringMoment, "id" | "label" | "points" | "did" | "end" | "was">;

/**
 * Every moment as a bar: what pays, best first, then what costs, each with its smallest folded together; the season's end apart; what
 * scores nothing last. `children`: what a bar opens on (none: How it works, where a bar is only its number). Bars of one worth sit
 * close, with a step where the number changes.
 */
export function MomentBars<T extends Barred>({ moments, open = null, onOpen, yoursIn, faceOf, children, inset = true }: { moments: T[]; open?: string | null; onOpen?: (id: string | null) => void; yoursIn?: (m: T) => string[]; faceOf?: (id: string) => ReactNode; children?: (m: T) => ReactNode; /** On a page with its own gutter. */ inset?: boolean }) {
  const [unfolded, setUnfolded] = useState<Record<string, boolean>>({});
  const all = ordered(moments);
  const pays = folded(all.filter((m) => m.points > 0 && !m.end));
  // What costs the most first, as what pays the most is.
  const costly = all.filter((m) => m.points < 0 && !m.end);
  const costs = folded([...new Set(costly.map((m) => m.points))].sort((a, b) => a - b).flatMap((p) => costly.filter((m) => m.points === p)), 5);
  const end = all.filter((m) => m.end && m.points !== 0);
  const nil = all.filter((m) => m.points === 0);
  // One opened from a receipt shows, whatever fold it's in.
  const has = (key: string, list: T[]) => !!unfolded[key] || (open !== null && list.some((m) => m.id === open));
  const toggle = (key: string, on: boolean) => {
    setUnfolded((u) => ({ ...u, [key]: on }));
    if (!on) onOpen?.(null);
  };
  const bars = (list: T[], within = false) => (
    <ul className={`scp-bars ${within || !inset ? "scp-bars-in" : ""}`}>
      {list.map((m, i) => (
        <li key={m.id} data-step={i > 0 && list[i - 1].points !== m.points ? "" : undefined}>
          <Bar m={m} open={open === m.id} onOpen={children && onOpen ? () => onOpen(open === m.id ? null : m.id) : undefined} yours={yoursIn?.(m) ?? []} faceOf={faceOf} />
          {open === m.id && children && <div className="scp-opened">{children(m)}</div>}
        </li>
      ))}
    </ul>
  );
  const side = (key: "pays" | "costs", title: string, x: { shown: T[]; small: T[] }) =>
    x.shown.length > 0 && (
      <section data-scoring-side={key}>
        <h2 className={`type-section scp-h ${inset ? "" : "px-0!"}`}>{title}</h2>
        {bars(has(key, x.small) ? [...x.shown, ...x.small] : x.shown)}
        {!has(key, x.small) && x.small.length > 0 && (
          <div className={inset ? "px-4" : ""}>
            <Fold data={key} title={moreWords(x.small.map((m) => m.points), key === "costs")} line={x.small.map((m) => m.label).join(", ")} open={false} onOpen={() => toggle(key, true)} plain />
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
          {end.length > 0 && <Fold data="end" title="At the end of the season" line={`${end.length} more, for whoever gets that far`} open={has("end", end)} onOpen={() => toggle("end", !has("end", end))} />}
          {has("end", end) && end.length > 0 && bars(end, true)}
          {nil.length > 0 && <Fold data="nil" title={`${nil.length} that ${nil.length === 1 ? "scores" : "score"} nothing here`} line={nil.length === 1 ? "It happens, and nobody gets points" : "They happen, and nobody gets points"} open={has("nil", nil)} onOpen={() => toggle("nil", !has("nil", nil))} />}
          {has("nil", nil) && nil.length > 0 && bars(nil, true)}
        </div>
      )}
    </>
  );
}

function Bar<T extends Barred>({ m, open, onOpen, yours, faceOf }: { m: T; open: boolean; onOpen?: () => void; yours: string[]; faceOf?: (id: string) => ReactNode }) {
  const body = (
    <>
      <b className="type-num">{pts(m.points)}</b>
      <span className="type-row">
        {m.label}
        {m.was !== undefined && <small className="type-small block text-muted-foreground">was {pts(m.was)}</small>}
      </span>
      {yours.length > 0 && faceOf && (
        <span className="scp-yours" role="img" aria-label={yours.length === 1 ? "One of yours did it last" : `${yours.length} of yours did it last`}>
          {yours.slice(0, 2).map((id) => (
            <i key={id}>{faceOf(id)}</i>
          ))}
          {yours.length > 2 && <em className="type-num text-num-row">+{yours.length - 2}</em>}
        </span>
      )}
      {onOpen && <ChevronRight className={`mr-5 size-4 flex-none self-center text-muted-foreground transition-transform motion-reduce:transition-none ${open ? "rotate-90" : ""}`} aria-hidden />}
    </>
  );
  return onOpen ? (
    <button type="button" aria-expanded={open} data-moment={m.id} data-points={m.points} data-band={band(m.points)} onClick={onOpen} className="scp-bar nd-press">
      {body}
    </button>
  ) : (
    <div data-moment={m.id} data-points={m.points} data-band={band(m.points)} className="scp-bar">
      {body}
    </div>
  );
}

/** A fold: what's in it, said on it. */
function Fold({ title, line, open, onOpen, plain, data }: { title: string; line: string; open: boolean; onOpen: () => void; /** Under bars, with no rule over it. */ plain?: boolean; data: string }) {
  return (
    <button type="button" aria-expanded={open} data-scoring-fold={data} onClick={onOpen} className={`scp-fold nd-press ${plain ? "border-t-0!" : ""}`}>
      <span className="min-w-0 flex-1 text-left">
        <b className="type-row block">{title}</b>
        <small className="type-small block truncate text-muted-foreground">{line}</small>
      </span>
      <ChevronDown className={`size-5 flex-none text-muted-foreground transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
    </button>
  );
}

// ---------- one moment, opened ----------

/** Who's done it, as far as you've watched, the newest episode first, yours first and ringed. A row goes to that episode, where Fix it is. */
function Opened({ show, g, d, m, nameOf }: { show: ShowData; g: GameView; d: ScoringRead; m: ScoringMoment; nameOf: (id: string) => string }) {
  const [all, setAll] = useState(false);
  const seasonId = show.header?.seasonId ?? "";
  const mine = (ep: number, id: string) => !!d.yours[ep]?.includes(id);
  const rest = all ? 0 : m.did.length - 3;
  return (
    <div data-moment-open={m.id}>
      {m.own && <p className="type-small mb-3 text-muted-foreground">{m.own === "ai" ? "One of your own. Our AI looks for it each episode" : "One of your own. Somebody says who did it on each episode’s page"}</p>}
      <p className="type-label text-muted-foreground">Who’s done it</p>
      {!m.did.length ? (
        <p className="type-small py-2 text-muted-foreground">{d.through ? `Nobody yet, up to ${epName(show.words, d.through, "long")}` : "Nobody yet"}</p>
      ) : (
        <ul>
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
                  <span className="flex flex-none gap-1.5" aria-hidden>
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
      {rest > 0 && (
        <button type="button" data-did-more onClick={() => setAll(true)} className="scp-more nd-press">
          {rest} earlier {rest === 1 ? show.words.episode.toLowerCase() : `${show.words.episode.toLowerCase()}s`}
          <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
        </button>
      )}
    </div>
  );
}
