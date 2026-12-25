"use client";

// Trivia at half-time, drawn (docs/design-round/halftime-trivia.md; what it says and when is half.ts's): the game's own graphic in the game's own place
// (game.tsx Plate, sports/midgame/parts.tsx Pair), which slides out, shuts, shows who said what and tells it as a question with points on it does. A
// paper crown is where the two teams' marks go, and it says "No points" where the chips were. Between rounds, one line over the talk says who has the
// crown and asks who'd have more; in the talk itself, one line of all of it and never one a question.
import { useEffect, useState, type ReactNode } from "react";
import { JUST_MS, type Who } from "../../../rooms/src/protocol";
import type { CallView } from "../../lib/sports/call-view";
import { headshotOf, Pair, TimeLeft } from "../../new/sports/midgame/parts";
import { YOU } from "../alone";
import { FEW, Split } from "../game";
import { ordinal, textScale } from "../parts";
import { PaperCrown, Pet } from "../pet";
import { LEAGUE } from "../sports";
import type { CrownLine, HalfCard, HalfRow } from "./half";
import type { Together } from "./together";
import { written } from "./trivia";

/** A phone with little to spare, as its own words measure it: the crown goes in with the small line, and the talk has the rest. */
export const roomFor = () => innerHeight / textScale();
const COUNT = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const and = (xs: string[]) => (xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
interface Names {
  me: string | null;
  of: (id: string) => string;
}
/** "Mo has", "You have". */
const has = (n: Names, id: string, them: string, you: string) => (id === n.me ? `You ${you}` : `${n.of(id)} ${them}`);
const face = (n: Names, id: string) => (id === n.me ? YOU : id);

/** What's in the question's place at half-time, and the next one's two faces asked for before it's up. */
export function HalfTile({ z, g, now, names }: { z: HalfCard; g: Together; now: number; names: ReadonlyMap<string, Who> }) {
  const quiz = g.link.s.quiz;
  const next = quiz?.ids[quiz.k + 1];
  const pool = g.pool;
  useEffect(() => {
    const q = next && pool ? written(next, pool, true) : null;
    for (const a of q?.answers ?? []) new Image().src = headshotOf(LEAGUE, a.who);
  }, [next, pool]);
  const n: Names = { me: g.link.s.me, of: (id) => names.get(id)?.name ?? "" };
  return z.phase === "title" ? <Title z={z} n={n} /> : z.phase === "crown" ? <Crowned z={z} n={n} /> : <Asked z={z} g={g} now={now} n={n} />;
}

const Graphic = ({ mark, children, ...rest }: { mark: ReactNode; children: ReactNode; "data-half": string; role?: string }) => (
  <div {...rest} className="flex items-start gap-3 pb-3.5 pl-3 pr-5 pt-3">
    {mark}
    <span className="min-w-0 flex-1">{children}</span>
  </div>
);
const Small = ({ children, className = "text-muted-foreground" }: { children: ReactNode; className?: string }) => <span className={`type-small mt-0.5 block ${className}`}>{children}</span>;

/** Said once, before there's anything to answer: what it is, that there's nothing on it, and that the crown's anybody's again. */
function Title({ z, n }: { z: Extract<HalfCard, { phase: "title" }>; n: Names }) {
  const had = z.had[0];
  const many = COUNT[z.of] ?? z.of;
  return (
    <Graphic data-half="title" role="status" mark={<PaperCrown width={40} className="mt-1 flex-none" />}>
      <b className="type-head block">{z.again ? `${many} more for the crown` : "Trivia for the crown"}</b>
      <Small>{z.again ? "On top of the last ones, and still no points" : `${many} questions, no points. Most right wears it for the 2nd half`}</Small>
      {had && (
        <span className="mt-2.5 flex items-center gap-2">
          <Pet id={face(n, had)} size={24} />
          <small className="type-small font-semibold leading-tight">
            {z.had.length > 1 ? `${z.had.length} of you have one now` : has(n, had, "has it now", "have it now")}
            {z.right != null ? `, with ${z.right} right` : ". It’s up for grabs again"}
          </small>
        </span>
      )}
    </Graphic>
  );
}

function Asked({ z, g, now, n }: { z: Extract<HalfCard, { phase: "ask" | "closed" | "told" }>; g: Together; now: number; n: Names }) {
  const { q, said } = z;
  const v: CallView = { lead: `Trivia, ${z.n} of ${z.of}`, ask: q.ask, short: q.ask, title: q.ask, answers: q.answers.map((a, i) => ({ value: String(i), label: a.label, person: a.who })), team: null, person: null, track: null };
  // Once it's shut, only what the room had in time.
  const mine = z.phase === "ask" ? z.mine : (said.find((x) => x[0] === n.me)?.[1] ?? null);
  const [ms] = useState(z.left);
  const people = said.map(([id, a]) => ({ who: id, name: n.of(id), userId: face(n, id), you: id === n.me, bot: false, answer: String(a) }));
  const shown = z.phase === "closed" ? people : z.phase === "ask" && mine != null ? [{ who: YOU, name: "You", userId: YOU, you: true, bot: false, answer: String(mine) }] : [];
  const [tight] = useState(() => roomFor() < 700);
  const told = z.phase === "told" ? { right: String(q.right), n: Object.fromEntries(q.answers.map((a, i) => [String(i), a.n])) } : null;
  return (
    <div data-half={z.phase} data-half-of={q.id} className={`pl-3 pr-5 ${tight ? "pb-2.5 pt-2" : "pb-3 pt-2.5"}`}>
      <div className={`flex items-start gap-2.5 ${tight ? "mb-2" : "mb-2.5"}`}>
        {!tight && (
          <span className="grid size-10 flex-none place-items-center">
            <PaperCrown width={36} />
          </span>
        )}
        <span className="min-w-0 flex-1" aria-live="polite">
          <span className="type-small flex items-center gap-1.5 font-semibold text-plate-muted">
            {tight && <PaperCrown width={20} className="flex-none" />}
            <span className="type-caption rounded-[2px] bg-accent px-1.5 py-[3px] text-detail leading-none text-plate-foreground">Trivia</span>
            {z.n} of {z.of}
          </span>
          <b className="type-head mt-1 block text-balance font-bold">{v.ask}</b>
        </span>
      </div>
      {z.phase === "closed" && said.length > FEW ? (
        <Split v={v} answers={people} mine={mine == null ? null : String(mine)} />
      ) : (
        <Pair v={v} odds={null} sides={g.facts.sides} league={LEAGUE} mine={mine == null ? null : String(mine)} said={shown} trivia told={told} onAnswer={z.shut ? undefined : (x) => g.pick(z.k, Number(x) as 0 | 1)} />
      )}
      <div className={`flex min-h-6 items-center gap-2 ${tight ? "mt-1.5" : "mt-2"}`}>{z.phase === "told" ? <Had z={z} n={n} /> : <small className="type-small min-w-0 text-muted-foreground">{z.phase === "closed" ? ((of) => (said.length < of ? `Time’s up. ${said.length} of ${of} answered` : said.length > 1 ? "Everybody’s in" : `Only ${said[0][0] === n.me ? "you" : n.of(said[0][0])} answered`))(here(g, now).length) : <Foot z={z} g={g} now={now} n={n} tapped={mine != null} />}</small>}</div>
      {z.phase === "ask" && <TimeLeft key={z.key} ms={ms} held={false} />}
    </div>
  );
}
const here = (g: Together, now: number) => g.people(now).filter((w) => w.line === "here" && !w.out);
/** Under the two, where a question's chips are: that there's nothing on it, who's in front and how you're doing; then who it's waiting for. */
function Foot({ z, g, now, n, tapped }: { z: Extract<HalfCard, { phase: "ask" | "closed" | "told" }>; g: Together; now: number; n: Names; tapped: boolean }): ReactNode {
  if (z.shut) return "Time’s up";
  if (!tapped) {
    const top = z.table[0];
    const own = z.table.find((x) => x.id === n.me);
    return (
      <>
        <b className="font-bold text-plate-foreground">No points</b>
        {!top || top.right < 2 ? ", just the crown" : top === own ? (z.table.length > 1 ? `. You’re in front, with ${top.right} right` : `. You have ${top.right} right`) : own ? `. ${n.of(top.id)} has ${top.right} right, you have ${own.right}` : `. ${n.of(top.id)}’s in front, with ${top.right} right`}
      </>
    );
  }
  const quiz = g.link.s.quiz!;
  // As the room has it (room.ts quizEarly): whoever's playing, or has only just come or come back.
  const played = (w: Who) => z.n < 3 || quiz.t - w.since < JUST_MS || [1, 2].some((i) => quiz.said[z.k - i]?.some((x) => x[0] === w.id));
  const left = here(g, now).filter((w) => w.id !== n.me && !z.in.includes(w.id) && played(w)).map((w) => w.name);
  return left.length && left.length < 3 ? `Waiting for ${and(left)}` : "You can still change it";
}
/** Who had it, as a question with points on it says so. */
function Had({ z, n }: { z: Extract<HalfCard, { phase: "ask" | "closed" | "told" }>; n: Names }) {
  const { q, said } = z;
  const own = said.find((x) => x[0] === n.me);
  const had = said.filter((x) => x[1] === q.right && x[0] !== n.me).map((x) => x[0]);
  const names = had.length > 2 ? `${had.length} ${own ? "others" : "of you"}` : and(had.map(n.of));
  const right = own?.[1] === q.right;
  const line = !said.length ? "Nobody answered" : right ? (had.length ? `, with ${names}` : said.length > 1 ? ", and nobody else did" : "") : `${own ? `You said ${q.answers[own[1]].label}. ` : ""}${had.length ? `${names} had it` : "Nobody had it"}`;
  return (
    <span role="status" data-half-had={right ? "you" : had.length} className="flex min-w-0 items-center gap-2">
      {had.length > 0 && (
        <span className="flex flex-none gap-0.5">
          {had.slice(0, 5).map((id) => (
            <Pet key={id} id={id} size={20} />
          ))}
        </span>
      )}
      <small className="type-small min-w-0 text-muted-foreground">
        {right && <b className="font-bold text-good">You had it</b>}
        {line}
      </small>
    </span>
  );
}

/** The crown changes heads: once a round. */
function Crowned({ z, n }: { z: Extract<HalfCard, { phase: "crown" }>; n: Names }) {
  const [top, next] = z.table;
  const own = z.table.find((x) => x.id === n.me);
  const yours = !!n.me && z.crowns.includes(n.me);
  const one = z.crowns.length === 1;
  const over = z.rounds > 1 ? ` over ${z.rounds === 2 ? "both" : `all ${z.rounds}`} rounds` : "";
  return (
    <Graphic data-half="crown" role="status" mark={one ? <span className="mt-3 block flex-none"><Pet id={face(n, top.id)} size={48} /></span> : <PaperCrown width={40} className="mt-1 flex-none" />}>
      <b className="type-head block">{one ? (z.kept ? has(n, top.id, "keeps the crown", "keep the crown") : has(n, top.id, "has the crown", "have the crown")) : `${z.crowns.length} of you have crowns`}</b>
      <Small>
        {one ? `${top.right} of ${z.of} right${over}${next?.right === top.right ? `, and quicker than ${next.id === n.me ? "you" : n.of(next.id)}` : ""}` : `The best had ${top.right} of ${z.of} right${over}`}
      </Small>
      {!one && (
        <span className="mt-4 flex gap-1.5">
          {z.crowns.slice(0, 5).map((id) => (
            <Pet key={id} id={face(n, id)} size={36} />
          ))}
        </span>
      )}
      {own && !(one && yours) && <Small className={`font-semibold ${one ? "" : "pt-1.5"}`}>{yours ? "One of them’s yours" : `You had ${own.right}, ${ordinal(z.table.indexOf(own) + 1)} of ${z.table.length}`}</Small>}
    </Graphic>
  );
}

/** Between rounds. It takes more than one of you: whoever taps it first is told so, and everybody else is asked. */
export function HalfRowLine({ row, names, me, onAnother }: { row: HalfRow; names: ReadonlyMap<string, Who>; me: string | null; onAnother: () => void }) {
  // At once under a thumb: the room says so a moment later.
  const [tapped, setTapped] = useState(false);
  const n: Names = { me, of: (id) => names.get(id)?.name ?? "" };
  const mine = tapped || (!!me && row.want.includes(me));
  const others = row.want.filter((id) => id !== me);
  const left = Math.max(1, row.needs - others.length - 1);
  const words = mine
    ? `You asked for ${row.more} more. It takes ${left === 1 ? "one" : left} more of you`
    : others.length
      ? `${others.length > 2 ? `${others.length} of you` : and(others.map(n.of))} want${others.length === 1 ? "s" : ""} ${row.more} more questions`
      : row.alone
        ? `${has(n, row.alone.id, "had", "had")} ${row.alone.right} right. It takes two to win the crown`
        : row.crowns.length > 1
          ? `${row.crowns.length} of you have crowns`
          : row.crowns.length
            ? has(n, row.crowns[0], "has the crown", "have the crown")
            : "Nobody has the crown";
  const who = mine ? [YOU, ...others] : others.length ? others : (row.alone ? [row.alone.id] : row.crowns).map((id) => face(n, id));
  return (
    <div data-half-row={mine ? "asked" : others.length ? "wanted" : "over"} className="flex min-h-[52px] flex-none items-center gap-3 border-b border-border pl-4 pr-2">
      {who.length > 0 && (
        <span className="flex flex-none gap-1" aria-hidden>
          {who.slice(0, 3).map((id) => (
            <Pet key={id} id={id} size={24} />
          ))}
        </span>
      )}
      <span role="status" className="type-small min-w-0 flex-1 font-semibold leading-tight">{words}</span>
      {!mine && (
        <button type="button" data-another onClick={() => (setTapped(true), onAnother())} className="nd-press h-11 flex-none rounded-[3px] px-2.5 text-row font-bold underline decoration-1 underline-offset-4 focus-visible:outline-2 focus-visible:outline-foreground">
          {others.length ? "Me too" : `${row.more} more questions`}
        </button>
      )}
    </div>
  );
}

/** A round, in the talk, for whoever was in the kitchen: whose crown it is and how, and not one question of it. */
export function CrownItem({ x, names, me }: { x: CrownLine; names: ReadonlyMap<string, Who>; me: string | null }) {
  const n: Names = { me, of: (id) => names.get(id)?.name ?? "" };
  const one = x.crowns.length === 1;
  return (
    <li data-crown-line={x.crowns.join(" ")} className="flex flex-none items-center gap-2.5 rounded-[3px] bg-card px-3 pb-2 pt-2.5">
      <span className="flex flex-none gap-1">
        {x.crowns.slice(0, 3).map((id) => (
          <Pet key={id} id={face(n, id)} size={26} />
        ))}
      </span>
      <span className="min-w-0 flex-1 leading-snug">
        <span className="block text-row">
          <b className="font-bold">{one ? (x.crowns[0] === n.me ? "You" : n.of(x.crowns[0])) : `${x.crowns.length} of you`}</b> won halftime trivia
        </span>
        <span className="block text-body-small text-muted-foreground">{`${one ? "" : "Up to "}${x.right} of ${x.of} right${x.rounds > 1 ? ` over ${x.rounds === 2 ? "both" : `all ${x.rounds}`} rounds` : ""}, and ${one ? "the crown" : "a crown each"}`}</span>
      </span>
    </li>
  );
}
