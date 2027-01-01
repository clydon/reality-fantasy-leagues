"use client";

// Tonight A 2.0's Last time (docs/design-round/tonight-a2/): the recap pager, a card an episode you've seen, opening on your last,
// moving with the season strip above it (EpisodeFocus: a tap on the strip opens its card here; a swipe here moves the strip's ring).
// A card leads with a short caps headline that says who left ("Kristin and Kilby out"; nobody: the episode's title), the episode's
// own sentence under it in sentence case (never a whole sentence in caps: the main session's call), then the write-up, who left by
// place (the finale's winner first), the box score one tap down, and the door to the episode's page. The write-up keeps today's rules
// (words.ts writeUpOf); with none, the card holds the ask for one (`ask`) or nothing. The real Tonight's Last time and the lab's A2.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { epTitle, type ShowWords } from "@/lib/game/show-words";
import { ChevronDown, ChevronLeft, ChevronRight, Crown } from "lucide-react";
import type { EpisodeRow } from "@/lib/server/season-episodes";
import { endsOf, finishedAs, wasA, whoWon } from "@/lib/game/finished";
import { m } from "@/new/ui/motion";
import { aired, first, names, nth, type Lab } from "./data";
import { Photo, Tag } from "./parts";
import { EASE, STEP, T, useLook } from "./motion";
import { mentionOrder, useEpisodeFocus } from "./strip";
import { writeUpOf } from "./words";
import { alike, Crowd } from "../crowd";
import { NavLink } from "../../nav";
import { useSay } from "../say";

const DEPTH = `
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    [data-a2-depth] > article { animation: a2-depth linear both; animation-timeline: view(inline); }
  }
}
@keyframes a2-depth {
  0% { opacity: .5; transform: translateX(-9px) scale(.95); }
  40%, 58% { opacity: 1; transform: none; }
  100% { opacity: .5; transform: translateX(9px) scale(.95); }
}`;

type Out = NonNullable<EpisodeRow["out"]>[number];
/** How they left, by the show's own rules (lib/game/finished.ts): never by a place, or a way out's words. */
const kind = (c: Out) => finishedAs(c) ?? ("out" as const);
/** What the row under their name says: how they left and where they finished, with what they were, on a show with secret roles, first; and whoever
 *  was with them (a dancer's pro). */
const saidOf = (c: Out, lab: Lab) => {
  const [k, place] = [kind(c), c.place ? nth(c.place) : null];
  const was = wasA(c.role ?? lab.was[c.name], c.method);
  const how = k === "won" ? "won the season" : k === "final" ? [place, "finalist"].filter(Boolean).join(" · ") : [c.method, place].filter(Boolean).join(" · ");
  const said = [was, lab.mate[c.name] ? `with ${lab.mate[c.name]}` : null, how].filter((x): x is string => !!x);
  return said.map((x, i) => (i ? x : x.charAt(0).toUpperCase() + x.slice(1))).join(" · ");
};

/** The card's caps headline: who left, in first names, else the episode's title, else its number. Short, never a whole sentence. */
export function capsHeadline(e: EpisodeRow, lab: Lab, words: ShowWords): string {
  const short = (c: { name: string }) => lab.short[c.name] ?? first(c.name);
  const outs = e.out ?? [];
  const won = whoWon(outs);
  // A story's episode is its name, whoever's gone by the end of it.
  if (lab.story && !won.length && lab.titles[e.number]) return lab.titles[e.number];
  if (won.length) return won.length === 1 ? `${short(won[0])} ${/\s(?:&|and)\s/.test(short(won[0])) ? "win" : "wins"}` : won.length === 2 ? `${short(won[0])} and ${short(won[1])} win` : `${won.length} winners`;
  const gone = mentionOrder(outs.filter((c) => kind(c) === "out"), e);
  // Somebody back in the game is the rarer news, so it leads: "Ada back, Cal out" (docs/PLAN-returns.md).
  const back = e.back ?? [];
  if (back.length) {
    const said = (list: { name: string }[], word: string) => (list.length > 2 ? `${list.length} ${word}` : `${list.map(short).join(" and ")} ${word}`);
    return [said(back, "back"), gone.length ? said(gone, "out") : null].filter(Boolean).join(", ");
  }
  if (gone.length === 1) return `${short(gone[0])} out`;
  if (gone.length === 2) return `${short(gone[0])} and ${short(gone[1])} out`;
  if (gone.length > 2) return `${gone.length} out`;
  return lab.titles[e.number] ?? epTitle(words, e.number);
}

/** `ask`: what stands where a write-up would, when an episode has none (the real Tonight's NoRecap); `recap`: its page's address. */
export function A2Pager({ lab, open, className = "", ask, recap }: { lab: Lab; open: (name: string) => void; className?: string; ask?: (n: number) => ReactNode; recap?: (n: number) => string }) {
  const say = useSay();
  const cards = lab.seen;
  const rail = useRef<HTMLDivElement>(null);
  const [place, setAt] = useState(cards.length - 1);
  // (Gone back a few episodes, there are fewer cards than the one it was on.)
  const at = Math.max(0, Math.min(place, cards.length - 1));
  const { active, reduced } = useLook();
  const focus = useEpisodeFocus();
  const [arrived, setArrived] = useState<Set<number>>(() => new Set());
  // Open on your last episode, and keep the card in view in place whenever the rail's width changes: the real Tonight mounts hidden
  // and slides in, so the rail's first width isn't its last, and a scroll set in pixels at the first lands on an early card after
  // (it opened on Ep 2 of 8, Ep 3 of 13).
  const atNow = useRef(at);
  useLayoutEffect(() => {
    atNow.current = at;
  }, [at]);
  useLayoutEffect(() => {
    const el = rail.current;
    if (!el) return;
    let width = 0;
    let opened = false;
    const place = () => {
      if (!el.clientWidth || el.clientWidth === width) return;
      width = el.clientWidth;
      const i = opened ? atNow.current : cards.length - 1;
      opened = true;
      const card = el.children[i] as HTMLElement | undefined;
      el.scrollLeft = i === cards.length - 1 || !card ? el.scrollWidth : card.offsetLeft - el.offsetLeft - 34;
      setAt(i);
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(el);
    return () => watch.disconnect();
  }, [cards.length]);
  const indexOf = (el: HTMLDivElement) => {
    const w = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? el.clientWidth;
    return Math.max(0, Math.min(cards.length - 1, Math.round((el.scrollLeft + 18) / (w + 10))));
  };
  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const onScroll = () => setAt(indexOf(el));
    let start = el.scrollLeft;
    const onEnd = () => {
      if (Math.abs(el.scrollLeft - start) < 4) return;
      start = el.scrollLeft;
      const i = indexOf(el);
      setArrived((s) => (s.has(i) ? s : new Set(s).add(i)));
      // The strip follows the card you came to rest on.
      focus.set(cards[i].number, "pager");
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("scrollend", onEnd);
    return () => {
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("scrollend", onEnd);
    };
  }, [cards.length]); // eslint-disable-line react-hooks/exhaustive-deps
  // The rail is as tall as the card in view, and follows it as it grows (its box score or write-up opening) or shrinks: the card's
  // own state, which never renders the pager again.
  useLayoutEffect(() => {
    const el = rail.current;
    const card = el?.children[at] as HTMLElement | undefined;
    if (!el || !card) return;
    const fit = () => {
      el.style.height = `${card.offsetHeight + 4}px`;
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(card);
    return () => watch.disconnect();
  }, [at, cards.length]);
  const go = (i: number) => {
    const el = rail.current;
    const card = el?.children[i] as HTMLElement | undefined;
    if (el && card) el.scrollTo({ left: card.offsetLeft - el.offsetLeft - 34, behavior: reduced ? "auto" : "smooth" });
  };
  // A tap on the strip opens its card here.
  useEffect(() => {
    if (focus.by !== "strip" || focus.at == null) return;
    const i = cards.findIndex((c) => c.number === focus.at);
    if (i >= 0) go(i);
  }, [focus.at, focus.by]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!cards.length) return null;
  return (
    <div className={className} data-recap-pager>
      {active && <style>{DEPTH}</style>}
      {/* The strip's box moved it from further up the page: said, since nothing where the tap was has changed. */}
      <p aria-live="polite" className="sr-only">{focus.by === "strip" ? `${say.Ep(cards[at]?.number)}: ${cards[at] ? capsHeadline(cards[at], lab, say.words) : ""}` : ""}</p>
      <div ref={rail} data-a2-depth={active ? "" : undefined} className="flex snap-x snap-mandatory items-start gap-2.5 overflow-y-hidden overflow-x-auto transition-[height] duration-300 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none scroll-pl-[34px] px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Episodes you've seen" role="group">
        {cards.map((e, i) => (
          <Card key={e.number} e={e} lab={lab} open={open} arrive={active && !reduced && arrived.has(i)} ask={ask} recap={recap} />
        ))}
        <span aria-hidden className="w-3 flex-none" />
      </div>
      {cards.length > 1 && (
        <div className="mt-2 flex items-center gap-1 px-2">
          <button type="button" onClick={() => go(at - 1)} disabled={at === 0} aria-label={at > 0 ? `Earlier: ${say.ep(cards[at - 1].number)}` : "No earlier episode"} className="nd-press grid size-11 flex-none place-items-center rounded-[3px] text-foreground disabled:text-muted-foreground/40">
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <ol className="flex min-w-0 flex-1 items-center justify-center gap-1 overflow-hidden">
            {cards.map((e, i) => {
              const shown = (k: number) => Math.abs(k - at) <= 1 || k === 0 || k === cards.length - 1;
              if (!shown(i)) return shown(i - 1) ? <li key={e.number} aria-hidden className="px-0.5 text-muted-foreground">…</li> : null;
              return (
                <li key={e.number}>
                  <button type="button" onClick={() => go(i)} aria-current={i === at ? "true" : undefined} aria-label={`${say.Ep(e.number)}`} className={`nd-press grid h-11 min-w-11 place-items-center rounded-[3px] px-1 type-num text-num-row ${i === at ? "text-foreground" : "text-muted-foreground"}`}>
                    <span className="relative pb-1">
                      {e.number}
                      {i === at && (active ? <m.i aria-hidden layoutId="a2-at" className="absolute inset-x-0 bottom-0 h-[2px] bg-foreground" transition={{ duration: T.standard, ease: EASE }} /> : <i aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] bg-foreground" />)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <button type="button" onClick={() => go(at + 1)} disabled={at === cards.length - 1} aria-label={at < cards.length - 1 ? `Later: ${say.ep(cards[at + 1].number)}` : "Your last episode"} className="nd-press grid size-11 flex-none place-items-center rounded-[3px] text-foreground disabled:text-muted-foreground/40">
            <ChevronRight className="size-5" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}

function Card({ e, lab, open, arrive, ask, recap }: { e: EpisodeRow; lab: Lab; open: (name: string) => void; arrive: boolean; ask?: (n: number) => ReactNode; recap?: (n: number) => string }) {
  const say = useSay();
  const [more, setMore] = useState(false);
  const [box, setBox] = useState(false);
  const short = (n: string) => lab.short[n] ?? first(n);
  const title = lab.titles[e.number] ?? null;
  // Who left, by place, best first: the finale reads winner, 2nd, 3rd, then 4th and 5th (never 5th before 4th). Whoever was there when a season
  // nobody wins ended didn't leave: they're said together, under anyone who did.
  const ends = endsOf(e.out ?? []);
  const outs = (e.out ?? []).filter((c) => kind(c) !== "end").sort((a, b) => (a.place ?? 99) - (b.place ?? 99));
  const highs = (e.happened ?? []).filter((h) => h.winners.length);
  // (Never on a story: who did what small thing in it isn't something a recap says, so a list of it is always part of one. The user, 2026-12-26: "So many small nuances aren't covered in recaps".)
  const moments = lab.story ? [] : (lab.moments[e.number] ?? []);
  const caps = capsHeadline(e, lab, say.words);
  // The sentence under the caps: the episode's own headline, where it agrees with the write-up; without one, nothing (the write-up follows).
  const { sentence, summary } = writeUpOf(e, outs.map((c) => c.name), caps, outs.map((c) => short(c.name)));
  return (
    <article className="w-[calc(100%-40px)] flex-none snap-start rounded-[4px] bg-card px-4 pb-3 pt-3.5 outline-1 -outline-offset-1 outline-border" data-card={e.number}>
      {/* A story's opens on a picture from it. */}
      {lab.story && lab.stills[e.number] && (
        // eslint-disable-next-line @next/next/no-img-element -- its listing's own picture
        <img src={lab.stills[e.number]} alt="" loading="lazy" className="-mx-4 -mt-3.5 mb-3 h-[172px] w-[calc(100%+32px)] max-w-none rounded-t-[4px] object-cover object-[50%_30%]" />
      )}
      <h3 className="type-caption text-num-lead leading-[1.02] [text-wrap:balance]">{caps}</h3>
      {sentence && <p className="mt-1.5 type-row leading-snug">{sentence}</p>}
      <p className="mt-1 type-small text-muted-foreground">{[`${say.Ep(e.number, "short")}`, title && caps !== title ? `“${title}”` : null, aired(e.airAt)?.replace(",", ""), e.stage === "early" ? "Early results" : null].filter(Boolean).join(" · ")}</p>
      {summary ? (
        <div className="mt-2.5">
          <p className={`type-body leading-[1.5] text-foreground/90 ${more ? "" : "line-clamp-4"}`}>{summary}</p>
          {!more && summary.length > 200 && (
            <button type="button" onClick={() => setMore(true)} className="nd-press -ml-1 h-11 px-1 type-row underline decoration-1 underline-offset-4">
              Read it all
            </button>
          )}
        </div>
      ) : (
        !e.summary && ask && <div className="mt-2.5">{ask(e.number)}</div>
      )}
      {/* A stage of the season that began with it, by its own name, before who left: a pair goes home together because of it. */}
      {lab.began[e.number] && (
        <div data-stage-began={lab.began[e.number].name} className="mt-3 border-t border-border pt-3">
          <b className="type-row block">{lab.began[e.number].name}</b>
          <small className="type-small block text-muted-foreground">{lab.began[e.number].about}</small>
        </div>
      )}
      {/* Who left; nobody, only where the results say so (an episode with none yet says nothing) and people usually do (never Below Deck). */}
      {(e.back?.length ?? 0) > 0 && (
        <ul data-card-back className={`mt-3 flex flex-col gap-2 border-t border-border pt-3 ${outs.length ? "-mb-1" : ""}`}>
          {e.back!.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => open(c.name)} className="nd-press flex min-h-11 w-full items-center gap-2.5 text-left">
                <Photo c={c} size={40} />
                <span className="min-w-0 flex-1">
                  <b className="block type-row">{c.name}</b>
                  <small className="block type-small text-muted-foreground">{c.left === e.number ? "Left and came back the same night" : `Out since ${say.ep(c.left, "short")}`}</small>
                </span>
                <Tag tone="good">Back</Tag>
              </button>
            </li>
          ))}
        </ul>
      )}
      {(outs.length > 0 || ends.length > 0 || (e.out && lab.leaves && !e.back?.length)) && (
      <div className="mt-3 border-t border-border pt-3">
        {outs.length > 8 ? (
          <>
            {/* A night dozens go (Beast Games): their names, and how, said once where it's the same for all of them. */}
            {alike(outs) && <p className="type-small text-muted-foreground">{alike(outs)}</p>}
            <Crowd people={outs} first={12} onOpen={(c) => open(c.name)} line={(c) => (alike(outs) ? null : (c.method ?? null))} label={`All ${outs.length}`} />
          </>
        ) : outs.length ? (
          <ul className="flex flex-col gap-2">
            {outs.map((c) => {
              const k = kind(c);
              return (
                <li key={c.id}>
                  <button type="button" onClick={() => open(c.name)} className="nd-press flex min-h-11 w-full items-center gap-2.5 text-left">
                    <Photo c={c} size={40} gone={k === "out"} />
                    <span className="min-w-0 flex-1">
                      <b className="block type-row">{c.name}</b>
                      <small className="block type-small text-muted-foreground">{saidOf(c, lab)}</small>
                    </span>
                    {k === "won" ? <Crown className="size-5 text-good" aria-label="Winner" /> : k === "final" ? <Tag tone="quiet">Finalist</Tag> : <Tag tone="live">Out</Tag>}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          !ends.length && <p className="type-row text-muted-foreground">Nobody left this episode</p>
        )}
        {ends.map((x, i) => (
          <div key={x.how} data-ends={x.how} className={outs.length || i ? "mt-3" : ""}>
            <p className="type-row">{x.said}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {x.people.map((c) => (
                <button key={c.id} type="button" aria-label={c.name} onClick={() => open(c.name)} className="nd-press">
                  <Photo c={c} size={44} />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      )}
      {(highs.length > 0 || moments.length > 0) && (
        <div className="mt-2 border-t border-border">
          <button type="button" onClick={() => setBox((b) => !b)} aria-expanded={box} className="nd-press flex h-12 w-full items-center justify-between text-left type-row font-semibold">
            Box score
            <m.span animate={{ rotate: box ? 180 : 0 }} transition={{ duration: T.standard, ease: EASE }} className="grid">
              <ChevronDown className="size-5 text-muted-foreground" aria-hidden />
            </m.span>
          </button>
          {/* Opens in place: the rows rise in as a list (a micro cascade), the pager's rail grows to hold them. */}
          {box && (
            <dl key={arrive ? "a" : "b"} className="flex flex-col gap-2 pb-1.5">
              {highs.map((h, i) => (
                <Row key={h.label} i={i} className="flex items-start gap-3">
                  <dt className="w-[76px] flex-none pt-0.5 type-label text-muted-foreground">{h.label}</dt>
                  <dd className="min-w-0 flex-1 type-row">{names(h.winners.map((w) => (w.members ? w.name : short(w.name))), 3)}</dd>
                </Row>
              ))}
              {moments.map((mo, i) => (
                <Row key={mo.label} i={highs.length + i} className="type-row">
                  <dt className="inline text-muted-foreground">{mo.label}: </dt>
                  <dd className="inline">{names(mo.who, 3)}</dd>
                </Row>
              ))}
            </dl>
          )}
        </div>
      )}
      {recap && (
        <NavLink href={recap(e.number)} data-last-recap={e.number} className="nd-press flex h-12 items-center justify-between border-t border-border type-row font-semibold">
          {say.Ep(e.number, "short")} in full
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
        </NavLink>
      )}
    </article>
  );
}

/** A box score row arriving: in full from the first frame (the check caught a list opening onto nothing), rising 6 px, 30 ms apart. */
function Row({ i, className, children }: { i: number; className?: string; children: React.ReactNode }) {
  const { reduced } = useLook();
  return (
    <m.div className={className} initial={reduced ? false : { y: 6 }} animate={{ y: 0 }} transition={{ duration: T.quick + 0.04, delay: i * STEP.micro, ease: EASE }}>
      {children}
    </m.div>
  );
}
