"use client";

// Tonight A 2.0's sections below the recap (docs/design-round/tonight-a2/): trivia (always on: this week's round, the couch's scores,
// last week's answers one tap down), the roster and Gone (B's wall, the user's pick, with the gone as small greyed faces: the user
// struck out the big Out cards), the final order (B's, crowned), Best on the night (B's bars) and the season's stats (two side by
// side, names whole). Dev only (the lab).
import { backIn } from "@/lib/game/away";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { m, useInView } from "@/new/ui/motion";
import { endsOf, wasA, whoWon } from "@/lib/game/finished";
import { arePairs } from "@/lib/game/pairs";
import { resultIn } from "@/lib/game/part-words";
import { newsOf, numberOf, unitOf, type Standing, type Stat } from "@/lib/stats/every";
import { useTrivia, type SeasonStats } from "../../data";
import { Avatar } from "../../ui/bars";
import { FitLine, FitName } from "../../ui/fit-line";
import { useMe } from "../../session";
import type { ShowData } from "../../screens/show-space";
import { openTrivia } from "../../show/trivia";
import { statColour } from "../../show/board-row";
import { useEvery } from "../../show/every/page";
import { upTo } from "../../show/every/home";
import { useOpenStats } from "../../show/every/pieces";
import { useNav } from "../../nav";
import { paths } from "../../routes";
import { first, nth, tribesOf, winnersOf, type Lab, type LabCast } from "./data";
import { FinalsLine, Head, Photo, Tag } from "./parts";
import { Crowd, isCrowd } from "../crowd";
import { PairTile } from "../pair-tile";
import { rosterMarks, triviaAnswers, type Answered } from "./words";
import { ColourShift, EASE, Enter, Rise, STEP, T, useLook, Waits } from "./motion";
import { useSay } from "../say";

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const shortOf = (lab: Lab) => (name: string) => lab.short[name] ?? first(name);

/** Grows from its left end the first time it's scrolled into view on a news look (a wave, one bar a beat); otherwise simply there. */
function Bar({ pct, i, className, style }: { pct: number; i: number; className: string; style?: React.CSSProperties }) {
  const { look } = useLook();
  return (
    <m.i
      aria-hidden
      className={`absolute inset-y-0 left-0 origin-left ${className}`}
      style={{ ...style, width: `${pct}%` }}
      initial={look === "news" ? { scaleX: 0 } : false}
      whileInView={{ scaleX: 1 }}
      viewport={{ once: true, amount: 0.6 }}
      transition={{ duration: T.slow, delay: 0.08 + i * STEP.standard, ease: EASE }}
    />
  );
}

// ---------- trivia ----------

/**
 * Trivia, always on (the gallery pass, part 4: "an always on 'game' on the tonight screen, and show last weeks answers"): one plate.
 * First view: this week's round (how many questions, Play; or your score), and the couch's right answers this season as ranked
 * bars. One tap: the answers (EpisodeExtras' trivia, folded in: body-shape.md, 5): this week's once you've played it, then the round
 * before with the couch's scores on it, each question's right answer with its face, yours ticked or said, and who on the couch got it.
 */
export function Trivia({ show, lab }: { show: ShowData; lab: Lab }) {
  const say = useSay();
  const me = useMe();
  const seasonId = show.header!.seasonId;
  const couchId = show.solo ? null : (show.couch?.id ?? null);
  const t = useTrivia(seasonId, couchId, !show.readOnly).data;
  const [open, setOpen] = useState(false);
  if (!t) return null;
  const last = t.last?.questions.length ? t.last : null;
  const tally = t.tally?.people.length ? t.tally : null;
  if (!t.questions.length && !last && !tally) return null;
  const target = { seasonId, couchId };
  const n = t.questions.length;
  const short = (name: string, id: string) => (id === me.id ? "You" : first(name));
  // The couch's season on one scale (right answers), you in white.
  const board = (tally?.people ?? []).slice(0, 5);
  // Bars by rate (right of asked), since people have played different numbers of rounds (the check: "1 of 2" and "1 of 4" drew alike).
  const rate = (p: { right: number; of: number }) => (p.of ? p.right / p.of : 0);
  const faces = new Map([...(t.couch ?? []), ...(last?.couch ?? [])].map((p) => [p.userId, p.name]));
  const lists = triviaAnswers(t);
  const lastRound = last ? (last.episode ? `${say.Ep(last.episode, "short")}` : "Last week") : null;
  const opens = !!lists.week || !!last;
  const label = (s: string) => <p className="mb-2 type-label text-muted-foreground">{s}</p>;
  const answers = (list: Answered[], data: string) => (
    <ol className="flex flex-col gap-3">
      {list.map((q, i) => (
        <m.li key={q.id} {...{ [data]: q.id }} data-right={q.right ? "yes" : "no"} initial={{ y: 6 }} animate={{ y: 0 }} transition={{ duration: T.quick + 0.04, delay: i * STEP.micro, ease: EASE }}>
          <p className="type-small text-muted-foreground">
            {/* The fixture's show is "ZT Survivor": the plate says the show's own name. */}
            {q.lead.replace(/^ZT | ZT /g, (z) => (z.startsWith(" ") ? " " : ""))}
            {q.what ? ` ${q.what}` : ""}
          </p>
          <p className="mt-1 flex items-center gap-2">
            {q.answer.photo && <Photo c={{ name: q.answer.label, photo: q.answer.photo }} size={28} />}
            <b className="min-w-0 flex-1 type-row leading-tight">
              {q.answer.label}
              {q.right ? (
                <Check className="ml-1 inline size-4 align-[-2px] text-good" aria-label="You got it" />
              ) : (
                <small className="ml-1.5 font-normal text-muted-foreground">{q.yours ? `you said ${q.yours}` : "you skipped it"}</small>
              )}
            </b>
            {/* Who on the couch got it (never anyone's wrong answer). */}
            {q.got.length > 0 && (
              <span role="img" className="flex flex-none items-center" aria-label={`Got it: ${q.got.map((id) => faces.get(id) ?? "").join(", ")}`}>
                {q.got.slice(0, 4).map((id, k) => (
                  <span key={id} className={`rounded-[3px] shadow-[0_0_0_2px_var(--card)] ${k ? "-ml-1" : ""}`}>
                    <Avatar id={id} name={faces.get(id) ?? ""} size={20} />
                  </span>
                ))}
              </span>
            )}
          </p>
        </m.li>
      ))}
    </ol>
  );
  return (
    <section className="mt-8 px-4" data-a2-trivia>
      <Head aside={`${lab.show.name}${lab.show.tail}`}>Trivia</Head>
      <div className={`mt-3 rounded-[4px] bg-card px-4 pt-3.5 outline-1 -outline-offset-1 outline-border ${opens ? "pb-1" : "pb-3.5"}`}>
        <div className="flex items-center gap-3">
          <span className="min-w-0 flex-1">
            <b className="block type-caption text-num leading-none">{t.played ? `You got ${t.played.score} of ${t.played.of}` : n ? `${n} new ${n === 1 ? "question" : "questions"}` : "Nothing new yet"}</b>
            {/* Fix 4: the plain promise, never "nothing past where you are". */}
            <small className="mt-1 block type-small text-muted-foreground">{t.played ? "This week's round" : n ? "This week's round · only from episodes you've seen" : "A new round comes with the next episode"}</small>
          </span>
          {n > 0 && !t.played && (
            <button type="button" data-trivia-play onClick={() => openTrivia(target)} className="nd-press flex h-11 flex-none items-center gap-1 rounded-[3px] px-3.5 font-bold outline-1 -outline-offset-1 outline-edge">
              Play
              <ChevronRight className="size-4" aria-hidden />
            </button>
          )}
        </div>
        {board.length > 0 && (
          <div className="mt-3.5" data-trivia-tally>
            <p className="type-label text-muted-foreground">Right answers this season</p>
            <ol className="mt-1.5 flex flex-col gap-1.5">
              {board.map((p, i) => (
                <li key={p.userId} className="flex items-center gap-2.5">
                  <Avatar id={p.userId} name={p.name} size={22} />
                  <span className={`w-16 flex-none type-row ${p.you ? "font-bold" : ""}`}>{short(p.name, p.userId)}</span>
                  <span className="relative h-2 flex-1 overflow-hidden rounded-[1px] bg-secondary">
                    <Bar pct={rate(p) * 100} i={i} className={p.you ? "bg-foreground" : "bg-foreground/45"} />
                  </span>
                  <span className="w-14 flex-none text-right type-num text-num-row">
                    {p.right}
                    <small className="text-detail text-muted-foreground"> of {p.of}</small>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}
        {opens && (
          <div className="mt-3 border-t border-border">
            <button type="button" data-trivia-answers aria-expanded={open} onClick={() => setOpen((o) => !o)} className="nd-press flex h-12 w-full items-center gap-2 text-left">
              <b className="flex-1 type-row">{lists.week ? "This week's answers" : `${lastRound}'s answers`}</b>
              <small className="type-small text-muted-foreground">{lists.week ? (lastRound ? `and ${lastRound.replace(/^Last/, "last")}'s` : null) : `You got ${last!.score} of ${last!.of}`}</small>
              <m.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: T.standard, ease: EASE }} className="grid">
                <ChevronDown className="size-5 text-muted-foreground" aria-hidden />
              </m.span>
            </button>
            {open && (
              <div className="flex flex-col gap-4 pb-3" data-a2-trivia-last>
                {lists.week && (
                  <section data-trivia-week>
                    {label("This week")}
                    {answers(lists.week, "data-trivia-question")}
                  </section>
                )}
                {last && (
                  <section data-trivia-last>
                    {lists.week && label(lastRound!)}
                    {/* The round's scores: yours, then the couch's (EpisodeExtras' line). */}
                    <p className={`type-small ${lists.last.length ? "mb-2.5" : ""}`} data-trivia-last-score>
                      <b className="font-semibold">
                        You got {last.score} of {last.of}
                      </b>
                      {last.couch.length > 0 && <span className="text-muted-foreground"> · {last.couch.map((p) => `${first(p.name)} ${p.score}`).join(" · ")}</span>}
                    </p>
                    {lists.last.length > 0 && answers(lists.last, "data-trivia-last-question")}
                  </section>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

// ---------- the roster and Gone ----------

/** Everyone still in, under their group, the last episode's Immunity and Reward on their faces; then Gone, small greyed faces. Once a season
 *  nobody wins is over, whoever was there at the end of it stands where they did. */
export function Roster({ show, lab, open }: { show: ShowData; lab: Lab; open: (name: string) => void }) {
  const say = useSay();
  const short = shortOf(lab);
  const ended = endsOf(lab.cast);
  const here = [...lab.stillIn, ...ended.flatMap((x) => x.people)];
  const tribes = tribesOf(here);
  const won = winnersOf(lab.last).map((w) => ({ label: w.label, names: w.faces.map((f) => f.name) }));
  const { marks: news, said } = rosterMarks(won, tribes.map((t) => ({ name: t.name, people: t.people.map((p) => p.name) })), short);
  const grouped = tribes.some((t) => t.name !== "—") && tribes.length > 1;
  // Pairs are a tile each under one heading, never nine headings.
  const pairs = grouped && arePairs(tribes, lab.phase?.groups?.type);
  const gone = lab.cast.filter((c) => c.left && !c.won && c.knocked).sort((a, b) => (b.out ?? 0) - (a.out ?? 0) || (a.place ?? 0) - (b.place ?? 0));
  // Where the show keeps whoever's left until they're back or out for good, under its own name for it (docs/PLAN-returns.md).
  const waiting = gone.filter((c) => c.waits);
  const home = gone.filter((c) => !c.waits);
  const word = show.words.people.toLowerCase();
  const { look } = useLook();
  // No cast known (a show nobody's set up): no heading over nothing.
  if (!here.length && !gone.length) return null;
  const tile = (c: LabCast, gone?: boolean) => {
    const mark = news.get(c.name);
    const fresh = gone && c.out === lab.mark && look === "news";
    const back = !gone && backIn(c, lab.mark);
    return (
      <button key={c.id} type="button" onClick={() => open(c.name)} className="nd-press min-w-0 self-start text-left">
        {fresh && c.photo ? (
          // Who left in the episode you just watched: their colour drains the first time Gone comes into view.
          <span className="relative block aspect-square w-full overflow-hidden rounded-[2px] bg-secondary">
            <ColourShift src={c.photo} mode="drain" to={0} delay={0.15} className="absolute inset-0" imgClassName="object-top" greyClassName="opacity-55" inView />
          </span>
        ) : (
          <Photo c={c} gone={gone} className={`aspect-square w-full ${mark?.tone === "good" ? "shadow-[0_0_0_2px_var(--good)]" : ""}`} mark={back ? <Tag tone="good" className="absolute bottom-[3px] left-0 text-badge">Back</Tag> : mark && !gone && <Tag tone={mark.tone} className="absolute bottom-[3px] left-0 max-w-full whitespace-nowrap text-badge">{mark.label}</Tag>} />
        )}
        <span className={`mt-1 block text-badge font-semibold leading-tight ${gone ? "text-muted-foreground" : ""}`}>
          <FitName px={11}>{short(c.name)}</FitName>
        </span>
        {gone && <span className="block type-num text-badge text-muted-foreground">{say.Ep(c.out, "short")}</span>}
        {gone && lab.was[c.name] && <span data-was={lab.was[c.name]} className="block text-badge font-semibold leading-tight">{lab.was[c.name]}</span>}
      </button>
    );
  };
  return (
    <>
      <section className="mt-8 px-4" data-a2-roster>
        <Head aside={lab.mark ? `${lab.phase && !lab.phase.first ? `${lab.phase.name} · after` : "After"} ${say.ep(lab.mark, "short")}` : `${here.length} ${word}`}>{ended.length ? ended.map((x) => x.said).join(", ") : gone.length && !lab.story ? `${lab.stillIn.length} still in` : `The ${word}`}</Head>
        {pairs && (
          <div data-pairs={tribes.length} className="mt-3 grid grid-cols-3 gap-x-2.5 gap-y-3">
            {tribes.map((t) => (
              <PairTile key={t.name} px={12} onOpen={open} pair={{ name: t.name, people: t.people.map((c) => ({ name: c.name, first: short(c.name), photo: c.photo })) }} sub={won.filter((w) => t.people.some((c) => w.names.includes(c.name))).map((w) => resultIn(`Won the ${w.label}`, null, 20)).find(Boolean) || undefined} />
            ))}
          </div>
        )}
        {!pairs && <div className="mt-3 flex flex-col gap-4">
          {tribes.map((t) => (
            <div key={t.name}>
              {grouped && (
                <div className="mb-2 flex items-center gap-2">
                  <i aria-hidden className="h-[3px] w-5 rounded-[1px]" style={{ background: t.colour ?? "var(--edge)" }} />
                  <b className="type-caption text-row tracking-[0.06em]">{t.name}</b>
                  <span className="type-small text-muted-foreground">{[t.people.length, said.get(t.name)].filter(Boolean).join(" · ")}</span>
                </div>
              )}
              {!grouped && said.has(t.name) && <p className="-mt-1.5 mb-2.5 type-small text-muted-foreground">{said.get(t.name)}</p>}
              {isCrowd(t.people) ? <Crowd people={t.people} first={12} onOpen={(c) => open(c.name)} label={`All ${t.people.length} ${word}`} /> : <div className="grid grid-cols-5 gap-x-2 gap-y-2.5">{t.people.map((c) => tile(c))}</div>}
            </div>
          ))}
        </div>}
      </section>
      {waiting.length > 0 && (
        <section className="mt-7 px-4" data-a2-waiting>
          <Head aside={`${waiting.length} could come back`}>{waiting[0].waits}</Head>
          <div className="mt-3 grid grid-cols-5 gap-x-2 gap-y-2.5">{waiting.map((c) => tile(c, true))}</div>
        </section>
      )}
      {home.length > 0 && (
        <section className="mt-7 px-4" data-a2-gone>
          <Head aside={`${home.length} gone`}>Gone</Head>
          <div className="mt-3">{isCrowd(home) ? <Crowd people={home} first={12} onOpen={(c) => open(c.name)} line={(c) => (c.out ? `${say.Ep(c.out, "short")}` : null)} label={`All ${home.length} gone`} /> : <div className="grid grid-cols-5 gap-x-2 gap-y-2.5">{home.map((c) => tile(c, true))}</div>}</div>
        </section>
      )}
    </>
  );
}

// ---------- the final order ----------

/** The season over: whoever won it crowned, the finalists by place, everyone else greyed with their place, then your games in one line. Who
 *  won and who was a finalist is the show's own rules' (lib/game/finished.ts), never a place: eight can make a final. */
export function FinalOrder({ lab, open, seasonId, word, ep }: { lab: Lab; open: (name: string) => void; seasonId: string; /** The show's word for its people ("Castaways"). */ word: string; /** Its short word for an episode ("Ep"). */ ep: string }) {
  const short = shortOf(lab);
  const order = lab.cast.slice().sort((a, b) => (a.place ?? 99) - (b.place ?? 99));
  // Winners by name (The Traitors can have several): one is crowned large, several stand side by side, each with the tag.
  const winners = lab.winners;
  const w = winners.length === 1 ? winners[0] : null;
  const rest = order.filter((c) => !winners.includes(c));
  // The show's own title for it ("Sole Survivor", "Winner"), as its results say it.
  const title = whoWon(lab.seen.flatMap((e) => e.out ?? []))[0]?.method || "Winner";
  const finalists = rest.filter((c) => c.left && !c.knocked);
  const others = rest.filter((c) => !finalists.includes(c));
  // Somebody cut on an earlier night of a final that ran over several: which, beside the place.
  const lastNight = Math.max(...winners.map((c) => c.out ?? 0));
  const reached = (c: LabCast) => (c.out && c.out < lastNight ? `cut in ${ep} ${c.out}` : "finalist");
  return (
    <Waits className="mt-6 px-4" data-final-order="">
      <Head aside={`${lab.cast.length} ${word.toLowerCase()}`}>The final order</Head>
      {w && (
        // The crowning: the plate rises in, her photo blooms from grey into colour, the name rises, the green tag snaps in last.
        <Enter delay={0.2} y={16} duration={T.slow} className="mt-3">
          <button type="button" onClick={() => open(w.name)} className="nd-press grid w-full grid-cols-[132px_1fr] items-stretch overflow-hidden rounded-[3px] bg-plate text-left shadow-plate">
            <span className="relative h-[156px] overflow-hidden rounded-[2px] bg-secondary">
              {w.photo ? <ColourShift src={w.photo} mode="bloom" delay={0.4} className="absolute inset-0" imgClassName="object-top" /> : <Photo c={w} className="size-full" />}
            </span>
            <span className="flex flex-col justify-end gap-1.5 p-3.5">
              <Enter as="span" delay={0.75} x={-16} className="self-start">
                <Tag tone="good">{title}</Tag>
              </Enter>
              <b className="type-caption text-headline-card leading-[.95]">
                <Rise delay={0.5} className="name-gap">{w.name}</Rise>
              </b>
              <small className="type-small text-plate-muted">{[lab.was[w.name] && upper(wasA(lab.was[w.name], title) ?? ""), lab.mate[w.name] && `With ${lab.mate[w.name]}`, `Outlasted ${lab.cast.length - 1}`].filter(Boolean).join(" · ")}</small>
            </span>
          </button>
        </Enter>
      )}
      {winners.length > 1 && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {winners.map((c, i) => (
            <Enter key={c.id} delay={0.2 + i * STEP.standard} y={12} duration={T.slow}>
              <button type="button" onClick={() => open(c.name)} className="nd-press flex w-full flex-col overflow-hidden rounded-[3px] bg-plate text-left shadow-plate">
                <Photo c={c} className="aspect-[4/3] w-full" mark={<Tag tone="good" className="absolute left-0 top-0">{title}</Tag>} />
                <span className="p-2.5">
                  <b className="type-caption block text-num-lead leading-none">
                    <FitLine two="first" leading={1} className="name-gap" sizes={[26, 24, 22, 20, 18, 16]}>
                      {c.name}
                    </FitLine>
                  </b>
                  {(lab.was[c.name] || lab.mate[c.name]) && <small className="mt-1 block type-small text-plate-muted">{[lab.was[c.name] && upper(wasA(lab.was[c.name], title) ?? ""), lab.mate[c.name] && `With ${lab.mate[c.name]}`].filter(Boolean).join(" · ")}</small>}
                </span>
              </button>
            </Enter>
          ))}
        </div>
      )}
      {finalists.length > 0 && (
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {finalists.map((c, i) => (
            <Enter key={c.id} delay={0.9 + i * STEP.standard} y={10}>
              <button type="button" onClick={() => open(c.name)} className="nd-press flex w-full items-center gap-2.5 rounded-[3px] bg-card p-2 text-left">
                <Photo c={c} size={48} />
                <span className="min-w-0">
                  <b className="block type-row leading-tight">{c.name}</b>
                  <small className="block type-small text-muted-foreground">{[c.place ? nth(c.place) : null, reached(c), lab.was[c.name] && wasA(lab.was[c.name]), lab.mate[c.name] && `with ${lab.mate[c.name]}`].filter(Boolean).join(" · ")}</small>
                </span>
              </button>
            </Enter>
          ))}
        </div>
      )}
      <div className="mt-3 grid grid-cols-5 gap-x-2 gap-y-2.5">
        {others.map((c, i) => (
          <Placed key={c.id} i={i} onClick={() => open(c.name)}>
            <Photo c={c} gone className="aspect-square w-full" />
            <span className="mt-1 block text-badge font-semibold leading-tight text-muted-foreground">
              <FitName px={11}>{short(c.name)}</FitName>
            </span>
            <span className="block type-num text-badge text-muted-foreground">{c.place ? nth(c.place) : ""}</span>
            {lab.was[c.name] && <span data-was={lab.was[c.name]} className="block text-badge font-semibold leading-tight">{lab.was[c.name]}</span>}
          </Placed>
        ))}
      </div>
      {lab.finals.length > 0 && (
        <div className="mt-5">
          <FinalsLine lab={lab} seasonId={seasonId} />
        </div>
      )}
    </Waits>
  );
}

/** Everyone else in the final order, brightening in 12 ms steps after the finalists. */
function Placed({ i, onClick, children }: { i: number; onClick: () => void; children: ReactNode }) {
  const { look, hold } = useLook();
  const news = look === "news";
  return (
    <m.button type="button" onClick={onClick} className="nd-press min-w-0 self-start text-left" initial={news ? { opacity: 0.3 } : false} animate={hold && news ? undefined : { opacity: 1 }} transition={{ duration: T.standard, delay: 1.05 + Math.min(i * 0.012, 0.2), ease: EASE }}>
      {children}
    </m.button>
  );
}

// ---------- best on the night ----------

export function BestOnTheNight({ lab, open }: { lab: Lab; open: (name: string) => void }) {
  const say = useSay();
  const short = shortOf(lab);
  const s = (lab.last?.scorers ?? []).slice(0, 4);
  if (!s.length) return null;
  const top = Math.max(...s.map((x) => x.points), 1);
  return (
    <section className="mt-8 px-4" data-a2-best>
      <Head aside={`${say.Ep(lab.last!.number, "short")} · points`}>Best on the night</Head>
      <ol className="mt-3 overflow-hidden rounded-[4px] bg-card [&>*+*]:border-t [&>*+*]:border-border">
        {s.map((x, i) => (
          <li key={x.name}>
            <button type="button" onClick={() => open(x.name)} className="nd-press flex min-h-12 w-full items-center gap-3 px-3 py-1.5 text-left">
              <Photo c={{ name: x.name, photo: x.photo, tribe: null }} size={32} />
              <span className="w-24 flex-none type-row leading-tight">
                <FitName px={15}>{short(x.name)}</FitName>
              </span>
              <span className="relative h-2 flex-1 overflow-hidden rounded-[1px] bg-secondary">
                <Bar pct={(x.points / top) * 100} i={i} className="bg-foreground/70" />
              </span>
              <span className="w-9 flex-none text-right type-num text-num-row">{x.points}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

// ---------- the season's stats ----------

/** The season's stats: the stat of the week (picked from your latest episode), two more side by side (the user's pick), names whole (the user:
 *  "Rainb…" and "Matth…" were cut), then every stat. Counted by Castaways' own book (every/page.tsx), so a number here is the number on the
 *  page it opens: a stat opens its page, someone on a board opens it on them. Read once it's near: it's the last thing on Tonight. */
export function StatsBoard({ d, ...rest }: { d: SeasonStats | null; complete: boolean; show: ShowData }) {
  // (Nobody in a story is counted.)
  return d?.through && !d.story && d.featured.length ? <SeasonBoards d={d} {...rest} /> : null;
}
function SeasonBoards({ d, complete, show }: { d: SeasonStats; complete: boolean; show: ShowData }) {
  const seasonId = show.header!.seasonId;
  const nav = useNav();
  const openStats = useOpenStats();
  const el = useRef<HTMLElement>(null);
  const near = useInView(el, { once: true, margin: "0px 0px 1200px 0px" });
  const { ctx, error } = useEvery(seasonId, show, near);
  const news = useMemo(() => (ctx ? newsOf(ctx.book) : null), [ctx]);
  if (news && !news.length) return null;
  const [week, ...rest] = news ?? [];
  return (
    <section ref={el} className="mt-8 px-4 pb-2" data-a2-stats>
      <Head aside={complete ? "The whole season" : `Up to ${show.words.ep} ${d.through}`}>Stats</Head>
      {ctx && week ? (
        <>
          <WeekPlate {...week} limit={upTo(week.s, ctx)} onOpen={() => nav.open(paths.stat(seasonId, week.s.key))} />
          <div className="mt-3 grid grid-cols-2 gap-3.5">
            {rest.slice(0, 2).map(({ s, rank }) => (
              <div key={s.key} data-board={s.key} className="min-w-0">
                <button type="button" onClick={() => nav.open(paths.stat(seasonId, s.key))} className="nd-press flex min-h-11 w-full items-center gap-1 text-left text-muted-foreground">
                  <span className="type-label min-w-0 flex-1">
                    {s.label}
                    {upTo(s, ctx)}
                  </span>
                  <ChevronRight className="size-4 flex-none" aria-hidden />
                </button>
                <ol className="flex flex-col">
                  {rank.slice(0, 3).map((r, i) => (
                    <li key={r.name}>
                      <button type="button" data-board-person={r.name} onClick={() => nav.open(paths.stat(seasonId, s.key, { who: r.name }))} className="nd-press flex min-h-12 w-full items-center gap-2 py-1 text-left">
                        <span className="w-6 flex-none type-num text-badge text-muted-foreground">{nth(1 + rank.filter((x) => x.v > r.v).length)}</span>
                        <Photo c={r} size={32} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-1">
                            <b className="min-w-0 flex-1 text-detail font-semibold leading-tight">
                              <FitName px={13} least={10}>{r.first}</FitName>
                            </b>
                            <span className="type-num text-num-row">{numberOf(s, r)}</span>
                          </span>
                          <span className="relative mt-1 block h-1.5 overflow-hidden rounded-[1px] bg-secondary">
                            <Bar pct={Math.max(0, r.v / Math.max(1, rank[0].v)) * 100} i={i} className="" style={{ background: statColour(d, s.types[0] ?? s.key) }} />
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
                {/* Level with the last one shown: said, or a third place would pass for third alone. */}
                {rank[3]?.v === rank[2]?.v && rank[3] && (
                  <p data-board-level className="type-small pt-0.5 text-muted-foreground">
                    and {rank.filter((r, i) => i > 2 && r.v === rank[2].v).length} more with {numberOf(s, rank[2])}
                  </p>
                )}
              </div>
            ))}
          </div>
        </>
      ) : error ? null : (
        // Busy only once it's being read: Tonight waits, hidden, for whatever says it's busy (ui/loaded.tsx), and hidden this is never near.
        <div aria-busy={near || undefined} data-held className="mt-3">
          <div className="h-[90px] rounded-[4px] bg-card" />
          <div className="mt-3 h-[212px] rounded-[4px] bg-card" />
        </div>
      )}
      <button type="button" data-all-stats onClick={() => openStats(seasonId)} className="nd-press mt-2.5 flex h-11 w-full items-center justify-center gap-1 rounded-[3px] font-bold outline-1 -outline-offset-1 outline-input">
        {ctx ? `All ${ctx.book.all.length} stats` : "Every stat"} <ChevronRight className="size-4" aria-hidden />
      </button>
    </section>
  );
}

/** The stat of the week as a plate: whoever leads it, the stat, how many. */
function WeekPlate({ s, rank, limit, onOpen }: { s: Stat; rank: Standing[]; /** ", through Ep 9": its last nights aren't in. */ limit: string; onOpen: () => void }) {
  const [top] = rank;
  return (
    <button type="button" data-stat-week={s.key} onClick={onOpen} className="nd-press mt-3 flex w-full items-center gap-3 rounded-[4px] bg-plate p-2.5 text-left text-plate-foreground">
      <Photo c={top} size={56} className="flex-none" />
      <span className="min-w-0 flex-1">
        <span className="type-kicker inline-block bg-plate-foreground py-[3px] pl-1.5 pr-3 text-plate [clip-path:polygon(0_0,100%_0,calc(100%_-_7px)_100%,0_100%)]">Stat of the week</span>
        <b className="type-caption mt-1 block text-num leading-tight">{s.label}</b>
        <small className="block text-detail text-plate-muted">
          {top.first} · {numberOf(s, top)} {unitOf(s, top.v)}
          {limit}
        </small>
      </span>
      <ChevronRight className="size-4 flex-none text-plate-muted" aria-hidden />
    </button>
  );
}
