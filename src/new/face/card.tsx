"use client";

// One card for a face (docs/design-round/one-face.md): whoever is tapped, wherever, this sheet comes up over what you were doing, with the same
// parts in the same order: who they are; in your games; night by night, one night open under it; then votes, every stat and the whole story, shut
// with their number showing; Compare; and where somebody's being chosen, the button that chooses, in the foot. What was tapped is open and marked
// where it always is, and brought into view; it never moves to the top. model.ts says what's on it.
// face.tsx reads somebody and shows it; this only draws.
import { useEffect, useEffectEvent, useId, useImperativeHandle, useRef, useState, type ReactNode, type RefObject } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, EyeOff, Info } from "lucide-react";
import type { Band } from "@/lib/game/moment-bands";
import { CostStrip } from "../show/cap/cost";
import { Face } from "../show/parts";
import { FitLine, FitName } from "../ui/fit-line";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { openNight, signed, type FaceCard, type From, type GameRow, type Moment, type Night, type StatRow, type VoteRow } from "./model";

/** One green, one grey, one orange: for, nothing, against. */
const BAND = (b: Band) => (b === "great" || b === "good" ? "var(--nd-band-great)" : `var(--nd-band-${b})`);
/** The user, 2026-12-19: "separate there positive moments, neutrals, and negative". */
const GROUPS: { word: string; bands: Band[] }[] = [
  { word: "Good", bands: ["great", "good"] },
  { word: "Neutral", bands: ["neutral"] },
  { word: "Bad", bands: ["setback"] },
];
const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const press = "nd-press text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
/** Five show whole; past that, four and the rest a tap down. What was tapped is never behind the tap. */
const GAMES_SHOWN = 5;

/** The button that chooses, where a face is being chosen: always the card's foot. `also`: a second, smaller choice beside it (Queue). */
export interface Choose {
  label: string;
  note?: string;
  onChoose?: () => void;
  also?: { label: string; on: boolean; onTap?: () => void };
  /** It can't be done now: the note says why. */
  off?: boolean;
  /** It takes back (Bench, Unpick): not the yellow. */
  quiet?: boolean;
}

/** Where the card's own doors go. One that isn't given isn't drawn: an athlete has nothing to fix, a league's list no games of yours. */
export interface Acts {
  onGame?: (game: string) => void;
  /** Somebody who has them, in that game. */
  onHolder?: (game: string, player: string) => void;
  /** Everybody by that stat. */
  onStat?: (key: string) => void;
  onCompare?: () => void;
  /** To that night's own page, to put something right. */
  onFix?: (night: number) => void;
  /** On that night's own page already: its moments open where they're put right, each with what's been said about it. */
  fixing?: { night: number; /** AI looked some of it up, which is said with where to put it right. */ ai?: boolean; onMoment: (type: string) => void; news?: (type: string) => ReactNode };
}
/** Who it is, before their season is read: what the face that was tapped already knows. */
export type Who = Pick<FaceCard, "called" | "name" | "photos">;

export function FaceCardSheet({ card, who, from = {}, choose, foot, acts = {}, more, empty, plain, open, onOpenChange, lead = false }: { /** Null while it's read. */ card: FaceCard | null; who?: Who; from?: From; choose?: Choose; /** Where choosing takes more than a button (a draft's turn). */ foot?: ReactNode; acts?: Acts; /** Under the last part, once it's open (an athlete's seasons before this one). */ more?: ReactNode; /** Read, and there's nothing to say of them. */ empty?: string; /** Over another sheet. */ plain?: boolean; open: boolean; onOpenChange: (open: boolean) => void; /** Lab only: what was tapped goes first (the other way round, tried on two cold readers). */ lead?: boolean }) {
  const head = card ?? { called: who?.called ?? "", name: who?.name ?? "", photos: who?.photos ?? [null], sub: null, standing: { word: "", tone: "in" as const } };
  const { word, tone } = head.standing;
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<PartId | null>(null);
  const jump = useRef<(id: PartId) => void>(null);
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      tall={!(card?.told && !card.told.length && !card.games?.length && !card.photos[0])}
      clear
      plain={plain}
      cover={<Cover card={head} />}
      title={
        <span className="block max-w-[min(218px,57vw)]" data-face-name={head.name}>
          <FitLine two="first" leading={0.88} sizes={[38, 34, 30, 27, 24, 21]}>
            {head.called}
          </FitLine>
        </span>
      }
      subtitle={
        <span className="block max-w-[min(208px,58vw)]">
          <span className={`type-row block font-bold leading-snug ${tone === "won" ? "text-(--nd-good)" : tone === "out" ? "text-live" : "text-foreground"}`}>{word}</span>
          <span className="type-small block leading-snug">{[head.name !== head.called ? head.name : null, head.sub].filter(Boolean).join(" · ")}</span>
        </span>
      }
      bar={card && <Jumps card={card} at={at} onJump={(id) => jump.current?.(id)} />}
      foot={foot ?? (choose && <Foot c={choose} />)}
    >
      {card ? (
        <Body key={card.id} box={box} jump={jump} onAt={setAt} card={card} from={from} lead={lead} acts={acts} more={more} />
      ) : empty ? (
        <p className="py-4 text-body-small text-muted-foreground">{empty}</p>
      ) : (
        <div aria-busy data-face-held className="flex flex-col gap-3 pt-4">
          {[40, 220, 124].map((h) => (
            <span key={h} className="animate-pulse rounded-[4px] bg-secondary/60" style={{ height: h }} />
          ))}
        </div>
      )}
    </Sheet>
  );
}

function Cover({ card }: { card: Pick<FaceCard, "called" | "photos" | "standing"> }) {
  return (
    <span className="absolute inset-0 bg-plate">
      <span className="absolute inset-y-0 right-0 w-[48%] [mask-image:linear-gradient(270deg,#000_66%,transparent)]">
        {card.photos.map((src, i, all) => (
          <span key={i} className="absolute inset-y-0 overflow-hidden" style={{ left: `${(i * 100) / all.length}%`, width: `${100 / all.length}%` }}>
            <Face src={src} name={all.length > 1 ? (card.called.split(" & ")[i] ?? card.called) : card.called} out={card.standing.tone === "out"} className="absolute inset-0 size-full object-[50%_18%] text-headline" />
          </span>
        ))}
      </span>
      {/* Close sits on the photo's corner: it keeps its own dark there. */}
      <span className="absolute right-0 top-0 h-24 w-24 bg-[radial-gradient(circle_at_100%_0,rgba(8,10,16,.72),transparent_70%)]" />
      <span className="absolute inset-x-0 bottom-0 h-px bg-border" />
    </span>
  );
}

type PartId = "games" | "nights" | "votes" | "stats" | "story";
/** Somebody in a story has your games and what's been told of them; a part with nothing in it isn't there. */
const partsOf = (card: FaceCard): PartId[] => (card.told ? [...(card.games?.length ? (["games"] as const) : []), ...(card.told.length ? (["story"] as const) : [])] : [...(card.games ? (["games"] as const) : []), "nights", ...(card.votes ? (["votes"] as const) : []), "stats", "story"]);

/** The parts, always under the head in their order, the one you're at lit: opened partway down, the card still says what's above. */
function Jumps({ card, at, onJump }: { card: FaceCard; at: PartId | null; onJump: (id: PartId) => void }) {
  const word: Record<PartId, string> = { games: "Games", votes: "Votes", ...card.jumps };
  const ids = partsOf(card);
  if (ids.length < 2) return null;
  return (
    <nav aria-label="On this card" data-jumps className="flex flex-none gap-1 border-b border-border px-2">
      {ids.map((id) => {
        const on = id === (at ?? ids[0]);
        return (
          <button key={id} type="button" data-jump={id} aria-current={on || undefined} onClick={() => onJump(id)} className={`nd-press type-small min-h-11 flex-1 text-center font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${on ? "text-foreground shadow-[inset_0_-2px_0_var(--foreground)]" : "text-muted-foreground"}`}>
            {word[id]}
          </button>
        );
      })}
    </nav>
  );
}

function Body({ card, from, lead, acts, more, box, jump, onAt }: { card: FaceCard; from: From; lead: boolean; acts: Acts; more?: ReactNode; box: RefObject<HTMLDivElement | null>; jump: RefObject<((id: PartId) => void) | null>; onAt: (id: PartId) => void }) {
  const [night, setNight] = useState(() => openNight(card, from));
  const [shut, setShut] = useState<Partial<Record<PartId, boolean>>>({ votes: !from.votes, stats: !from.stat, story: true });
  const flip = (id: PartId) => setShut((s) => ({ ...s, [id]: !s[id] }));
  // Where you are on it, for the row of parts; not while it's on its way somewhere.
  const going = useRef(0);
  useEffect(() => {
    const el = box.current?.parentElement;
    if (!el) return;
    const look = () => {
      if (Date.now() < going.current) return;
      const top = el.getBoundingClientRect().top + 90;
      const here = [...el.querySelectorAll<HTMLElement>("[data-part]")].filter((x) => x.getBoundingClientRect().top <= top).at(-1);
      if (here) onAt(here.dataset.part as PartId);
    };
    el.addEventListener("scroll", look, { passive: true });
    return () => el.removeEventListener("scroll", look);
  }, [box, onAt]);
  const to = (id: PartId, inner?: string) => {
    onAt(id);
    going.current = Date.now() + 700;
    // Once what it opened is drawn.
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>(inner ?? `[data-part="${id}"]`)?.scrollIntoView({ block: inner ? "center" : "start", behavior: reduced() ? "auto" : "smooth" }));
  };
  useImperativeHandle(jump, () => (id: PartId) => {
    setShut((s) => ({ ...s, [id]: false }));
    to(id);
  });
  // What was tapped, brought into view where it always is, once the sheet is up.
  const far: PartId | null = lead ? null : from.votes ? "votes" : from.stat ? "stats" : from.game ? null : from.night ? "nights" : null;
  const arrive = useEffectEvent(() => {
    if (far) to(far, from.stat ? `[data-stat="${CSS.escape(from.stat)}"]` : undefined);
  });
  useEffect(() => {
    const t = setTimeout(() => arrive(), 420);
    return () => clearTimeout(t);
  }, []);

  const parts: Record<PartId, ReactNode> = {
    games: card.games && (!card.told || card.games.length > 0) && <Games key="games" rows={card.games} from={from.game ?? null} called={card.called} acts={acts} />,
    nights: !card.told && <Nights key="nights" card={card} at={night} onAt={setNight} acts={acts} />,
    votes: card.votes && !card.told && (
      <Fold key="votes" id="votes" title="Votes" said={card.votes.said} shut={!!shut.votes} onFlip={() => flip("votes")}>
        <Votes rows={card.votes.rows} called={card.called} from={from.votes ? (from.night ?? null) : null} ep="Ep" />
      </Fold>
    ),
    stats: !card.told && (
      <Fold key="stats" id="stats" title={card.stats.title} said={card.stats.said} shut={!!shut.stats} onFlip={() => flip("stats")}>
        {card.stats.groups.length ? <Stats groups={card.stats.groups} from={from.stat ?? null} night={from.night ?? null} onEverybody={acts.onStat} /> : <Quiet>{card.none ?? "They fill in as you watch."}</Quiet>}
      </Fold>
    ),
    story: card.told ? (
      <ToldOf key="story" told={card.told} photo={card.games?.length ? null : card.photos[0]} more={more} />
    ) : (
      <Fold key="story" id="story" title={card.story.title} said={card.story.said} shut={!!shut.story} onFlip={() => flip("story")}>
        <Story story={card.story} />
        {more}
      </Fold>
    ),
  };
  const order: PartId[] = ["games", "nights", "votes", "stats", "story"];
  const first: PartId | null = !lead ? null : from.votes ? "votes" : from.stat ? "stats" : from.game ? "games" : from.night ? "nights" : null;
  if (first) order.sort((a, b) => Number(b === first) - Number(a === first));
  return (
    <div ref={box} data-face-card={card.id} className="pb-1">
      {card.best && (
        <div data-best className="flex items-center gap-4 pb-2 pt-3.5">
          <span className="min-w-0 flex-1">
            <b className="type-head block text-balance leading-tight">{card.best.label}</b>
            <span className="type-small block text-muted-foreground">{card.best.say}</span>
          </span>
          <b className="type-num flex-none text-headline leading-none">{card.best.number}</b>
        </div>
      )}
      {card.about.length > 0 && <p className="pb-2 pt-3.5 text-body-small leading-snug text-muted-foreground" data-about>{card.about.join(" ")}</p>}
      {order.map((id) => parts[id])}
      {acts.onCompare && !card.told && (
        <button type="button" data-compare onClick={acts.onCompare} className={`${press} flex min-h-[52px] w-full items-center gap-3 border-t border-border`}>
          <span className="type-row min-w-0 flex-1 font-bold">Compare {card.called} with somebody</span>
          <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
        </button>
      )}
    </div>
  );
}

/** Somebody nothing's been told of yet: who they are, large. */
const Portrait = ({ photo }: { photo: string | null }) => photo && <Face src={photo} className="mt-3 aspect-[4/5] w-full rounded-[3px]" />;

/** What a story has told of somebody, by episode, the newest first: what happened to them, plainly, then the sentences that name them. */
function ToldOf({ told, photo, more }: { told: NonNullable<FaceCard["told"]>; photo: string | null; more?: ReactNode }) {
  if (!told.length)
    return (
      <>
        {more}
        <Portrait photo={photo} />
      </>
    );
  return (
    <section data-part="story" className="scroll-mt-1 pt-1.5">
      {told.map((x, i) => (
        <div key={x.n} data-told-night={x.n} className={i ? "mt-6" : "pt-3"}>
          {/* eslint-disable-next-line @next/next/no-img-element -- its listing's own picture */}
          {x.still && <img src={x.still} alt="" className="mb-2.5 aspect-[16/9] w-full rounded-[3px] object-cover object-[50%_30%]" />}
          <h3 className="type-small text-muted-foreground">{[x.title, x.name].filter(Boolean).join(" · ")}</h3>
          {x.big.map((b) => (
            <b key={b} data-big className="type-head mt-1 block leading-tight">
              {b}
            </b>
          ))}
          {x.words.map((w) => (
            <p key={w} className="type-body mt-1 text-pretty leading-snug">
              {w}
            </p>
          ))}
        </div>
      ))}
      {more}
    </section>
  );
}

const Quiet = ({ children }: { children: ReactNode }) => <p className="type-small pb-3 text-muted-foreground">{children}</p>;

/** An open part's head: its name, and what it comes to. */
function Head({ title, said }: { title: string; said?: ReactNode }) {
  return (
    <h3 className="flex min-h-10 items-center justify-between gap-3">
      <span className="type-row flex-none font-bold">{title}</span>
      {said && <span className="type-small text-right text-muted-foreground">{said}</span>}
    </h3>
  );
}

/** A part that starts shut, its number showing. */
function Fold({ id, title, said, shut, onFlip, children }: { id: PartId; title: string; said: string; shut: boolean; onFlip: () => void; children: ReactNode }) {
  const at = useId();
  return (
    <section data-part={id} className="scroll-mt-1 border-t border-border">
      <h3>
        <button type="button" aria-expanded={!shut} aria-controls={at} data-fold={id} onClick={onFlip} className={`${press} flex min-h-[52px] w-full items-center gap-3`}>
          <span className="type-row min-w-0 flex-1 font-bold">{title}</span>
          <span className="type-small text-right text-muted-foreground">{said}</span>
          <ChevronDown className={`size-5 flex-none text-muted-foreground transition-transform motion-reduce:transition-none ${shut ? "" : "rotate-180"}`} aria-hidden />
        </button>
      </h3>
      {!shut && (
        <div id={at} className="motion-safe:animate-[nd-fade-in_160ms_ease-out_both]">
          {children}
        </div>
      )}
    </section>
  );
}

// ---------- in your games ----------

function Games({ rows, from, called, acts }: { rows: GameRow[]; from: string | null; called: string; acts: Acts }) {
  const [on, setOn] = useState<string | null>(null);
  const [all, setAll] = useState(rows.length <= GAMES_SHOWN || rows.findIndex((r) => r.id === from) >= GAMES_SHOWN - 1);
  const shown = all ? rows : rows.slice(0, GAMES_SHOWN - 1);
  return (
    <section data-part="games" className="scroll-mt-1 pt-1.5">
      <Head title="In your games" said={`What ${called.length > 12 ? "they" : called} scored`} />
      {shown.map((r) => {
        const open = on === r.id;
        return (
          <div key={r.id} data-game={r.id} className={r.id === from ? "-mx-2 rounded-[4px] bg-secondary px-2" : ""}>
            <button type="button" aria-expanded={open} onClick={() => setOn(open ? null : r.id)} className={`${press} flex min-h-[52px] w-full items-center gap-2.5 border-t border-border py-1`}>
              <span className="min-w-0 flex-1">
                <span className="type-row block leading-tight [overflow-wrap:anywhere]">{r.name}</span>
                <span className={`type-small block leading-snug ${r.mine ? "text-foreground" : "text-muted-foreground"}`}>{r.who}</span>
              </span>
              <span className="flex-none text-right">
                {r.points !== null && <b className="type-num block whitespace-nowrap text-num leading-none">{signed(r.points)}</b>}
                {r.place && <span className="type-small mt-0.5 block leading-tight text-muted-foreground">{r.place}</span>}
              </span>
              <ChevronDown className={`size-4 flex-none text-muted-foreground ${open ? "rotate-180" : ""}`} aria-hidden />
            </button>
            {/* What they've cost, in the game you came from without asking: it's what somebody who's buying came to see. */}
            {r.costs && (open || r.id === from) && <CostStrip of={r.costs} />}
            {open && (
              <div className="pb-2 pl-3 motion-safe:animate-[nd-fade-in_160ms_ease-out_both]">
                {r.holders.map((h) => (
                  <button key={h.id} type="button" data-holder={h.id} disabled={!acts.onHolder} onClick={() => acts.onHolder?.(r.id, h.id)} className={`${press} flex min-h-11 w-full items-center gap-2 border-t border-border`}>
                    <span className={`type-small min-w-0 flex-1 ${h.you ? "font-semibold text-foreground" : ""}`}>
                      {h.name} <span className="font-normal text-muted-foreground">{h.line}</span>
                    </span>
                    {h.points !== null && <b className="type-num text-num-row">{signed(h.points)}</b>}
                    {acts.onHolder && <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />}
                  </button>
                ))}
                {!r.holders.length && <Quiet>Nobody has them.</Quiet>}
                {acts.onGame && (
                  <button type="button" data-open-game={r.id} onClick={() => acts.onGame!(r.id)} className={`${press} type-small flex min-h-11 w-full items-center gap-1 border-t border-border font-semibold`}>
                    Open {r.name}
                    <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
      {!all && (
        <button type="button" onClick={() => setAll(true)} className={`${press} type-small flex min-h-11 w-full items-center gap-2 border-t border-border text-muted-foreground`}>
          {rows.length - shown.length} more games
          <ChevronDown className="size-4" aria-hidden />
        </button>
      )}
    </section>
  );
}

// ---------- night by night ----------

const H = 84;

function Nights({ card, at, onAt, acts }: { card: FaceCard; at: number | null; onAt: (n: number) => void; acts: Acts }) {
  const [inGame, setInGame] = useState(card.counts[0].id);
  const [asking, setAsking] = useState(false);
  const { nights, scale, name: game, say } = card.counts.find((c) => c.id === inGame) ?? card.counts[0];
  const i = nights.findIndex((n) => n.n === at);
  const n = nights[i];
  const can = (x?: Night) => !!x && x.state !== "gone";
  const step = (d: 1 | -1) => {
    for (let k = i + d; k >= 0 && k < nights.length; k += d) if (can(nights[k])) return nights[k].n;
    return null;
  };
  if (!nights.length || !n)
    return (
      <section data-part="nights" className="scroll-mt-1 border-t border-border">
        <Head title={card.nightsTitle} />
        <Quiet>{card.none ?? "Nothing yet. It fills in as you watch."}</Quiet>
      </section>
    );
  const many = nights.length > 16;
  const unit = H / (scale.up + scale.down);
  const zero = scale.up * unit;
  const arrow = `${press} grid size-11 flex-none place-items-center rounded-[3px] text-muted-foreground disabled:opacity-25`;
  return (
    <section data-part="nights" className="scroll-mt-1 border-t border-border">
      <Head
        title={card.nightsTitle}
        said={
          card.counts.length > 1 ? (
            <button type="button" data-count-in aria-expanded={asking} onClick={() => setAsking((v) => !v)} className={`${press} inline-flex min-h-11 items-center gap-1`}>
              {!say && <span className="max-[359px]:hidden">Points in</span>} <span className="font-semibold text-foreground">{say ?? game}</span>
              <ChevronDown className={`size-4 ${asking ? "rotate-180" : ""}`} aria-hidden />
            </button>
          ) : game ? (
            <>
              <span className="max-[359px]:hidden">Points in</span> {game}
            </>
          ) : (
            (say ?? "Moments each night")
          )
        }
      />
      {asking && (
        <div role="radiogroup" aria-label="What the bars count" className="flex flex-wrap gap-1.5 pb-2">
          {card.counts.map((c) => (
            <button key={c.id} type="button" role="radio" aria-checked={c.id === inGame} onClick={() => (setInGame(c.id), setAsking(false))} className={`${press} type-small min-h-11 rounded-[3px] px-3 font-semibold ${c.id === inGame ? "bg-edge/40 text-foreground" : "bg-secondary text-muted-foreground"}`}>
              {c.say ?? c.name}
            </button>
          ))}
        </div>
      )}
      <div role="group" aria-label={card.nightsTitle} className="flex" style={{ height: H + 40 }}>
        {nights.map((x, k) => {
          const on = x.n === at;
          // From before the game it's counted in: still what they did, and none of its total. A line where it began.
          const dim = x.before ? "opacity-30" : "";
          let up = 0;
          return (
            <button
              key={x.n}
              type="button"
              data-night={x.n}
              data-state={x.state}
              aria-pressed={on}
              disabled={!can(x)}
              aria-label={x.state === "held" ? `${x.title}, hidden` : x.state === "off" ? `${x.title}, ${x.why ?? "nothing"}` : `${x.title}: ${x.moments.length} recorded`}
              onClick={() => onAt(x.n)}
              className={`${press} relative min-w-0 flex-1 rounded-[3px] ${on ? "bg-secondary" : ""}`}
            >
              <i aria-hidden className="absolute inset-x-0 border-t border-edge/60" style={{ top: 16 + zero }} />
              {k > 0 && !x.before && nights[k - 1].before && <i aria-hidden data-began className="absolute bottom-5 left-0 top-3 w-px bg-muted-foreground" />}
              {x.state === "in" &&
                (["neutral", "good", "great"] as Band[]).map((b) => {
                  const v = x.bars[b] ?? 0;
                  if (!v) return null;
                  up += v;
                  return <i key={b} aria-hidden className={`absolute left-1/2 w-[62%] max-w-[26px] -translate-x-1/2 ${dim}`} style={{ top: 16 + zero - up * unit, height: Math.max(2, v * unit), background: BAND(b) }} />;
                })}
              {!!x.bars.setback && <i aria-hidden className={`absolute left-1/2 w-[62%] max-w-[26px] -translate-x-1/2 ${dim}`} style={{ top: 16 + zero + 1, height: Math.max(3, x.bars.setback * unit), background: BAND("setback") }} />}
              {x.state === "in" && x.top && (!many || on) && (
                <span aria-hidden className={`type-num absolute inset-x-0 whitespace-nowrap text-center text-detail leading-none ${on ? "text-foreground" : "text-muted-foreground"}`} style={{ top: zero - up * unit + 2 }}>
                  {x.top}
                </span>
              )}
              {x.state === "held" && <EyeOff aria-hidden className="absolute left-1/2 size-4 -translate-x-1/2 text-muted-foreground" style={{ top: zero - 6 }} />}
              {x.state === "off" && <i aria-hidden className="absolute left-1/2 size-1 -translate-x-1/2 rounded-full bg-muted-foreground" style={{ top: zero + 6 }} />}
              <span aria-hidden className={`type-num absolute inset-x-0 bottom-1 text-center leading-none ${many ? "text-badge" : "text-num-row"} ${on ? "text-foreground" : x.state === "gone" ? "text-muted-foreground/35" : "text-muted-foreground"}`}>
                {!many || on || ((x.n === 1 || x.n % 5 === 0) && Math.abs(x.n - (at ?? 0)) > 1) ? (x.tick ?? x.n) : ""}
              </span>
            </button>
          );
        })}
      </div>
      <div data-receipt={n.n} aria-live="polite" className="min-h-[132px] pb-1 pt-1.5">
        <div className="flex items-center gap-1">
          <span className="min-w-0 flex-1">
            <b className="type-head block leading-tight [overflow-wrap:anywhere]">{n.title}</b>
            {(n.counted || (n.state !== "in" && n.why)) && <span className="type-small block leading-snug text-muted-foreground">{n.state !== "in" ? n.why : n.counted}</span>}
          </span>
          {n.state === "in" && n.total !== null && <b className={`type-num pl-2 text-num-lead ${n.total ? "" : "text-muted-foreground"}`}>{signed(n.total)}</b>}
          <span className="-mr-2.5 ml-1 flex flex-none">
            <button type="button" aria-label="The one before" disabled={step(-1) === null} onClick={() => step(-1) !== null && onAt(step(-1)!)} className={arrow}>
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button type="button" aria-label="The next one" disabled={step(1) === null} onClick={() => step(1) !== null && onAt(step(1)!)} className={arrow}>
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </span>
        </div>
        {n.state === "held" ? <Quiet>Hidden with the score. It shows when you’ve seen the game.</Quiet> : n.state === "in" && (n.moments.length ? <Receipt moments={n.moments} fixing={acts.fixing?.night === n.n ? acts.fixing : undefined} /> : n.counted && card.counts.some((c) => c.id === "place") ? null : <Quiet>Nothing recorded.</Quiet>)}
        {n.state === "in" && acts.fixing?.night === n.n ? (
          n.moments.length > 0 && <p className="type-small flex min-h-11 items-center text-muted-foreground">{acts.fixing.ai ? "Looked up by AI. Not right? Tap it" : "Not right? Tap it"}</p>
        ) : (
          n.state === "in" &&
          acts.onFix && (
            <button type="button" data-not-right onClick={() => acts.onFix!(n.n)} className={`${press} type-small inline-flex min-h-11 items-center text-muted-foreground underline decoration-edge underline-offset-4`}>
              Not right? Fix it
            </button>
          )
        )}
      </div>
    </section>
  );
}

/** What happened that night: the good, the neutral and the bad apart, each with its points. */
function Receipt({ moments, fixing }: { moments: Moment[]; fixing?: Acts["fixing"] }) {
  return (
    <div className="mt-1.5">
      {GROUPS.map((g) => {
        const rows = moments.filter((m) => g.bands.includes(m.band));
        if (!rows.length) return null;
        return (
          <div key={g.word} data-group={g.word} className="grid grid-cols-[62px_1fr] border-t border-border py-1">
            <span className="type-small pt-[5px] text-muted-foreground">{g.word}</span>
            <span>
              {rows.map((m) => {
                const line = (
                  <>
                    <i aria-hidden className="h-3.5 w-1 flex-none rounded-[1px]" style={{ background: BAND(m.band) }} />
                    <span className="min-w-0 flex-1 text-body-small leading-snug">
                      {m.label}
                      {m.times > 1 && !m.counted && <span className="text-muted-foreground"> ×{m.times}</span>}
                      {m.type && fixing?.news?.(m.type)}
                    </span>
                    {m.points !== null && <b className={`type-num flex-none text-num-row ${m.points ? "" : "text-muted-foreground"}`}>{signed(m.points)}</b>}
                  </>
                );
                return fixing && m.type ? (
                  <button key={m.label} type="button" data-moment={`${fixing.night}:${m.type}`} onClick={() => fixing.onMoment(m.type!)} className={`${press} flex min-h-11 w-full items-center gap-2.5 py-[3px]`}>
                    {line}
                    <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
                  </button>
                ) : (
                  <span key={m.label} className="flex min-h-[30px] items-center gap-2.5 py-[3px]">
                    {line}
                  </span>
                );
              })}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ---------- the shut ones ----------

const small = "size-8 flex-none rounded-[2px]";

function Votes({ rows, called, from, ep }: { rows: VoteRow[]; called: string; from: number | null; ep: string }) {
  return (
    <div className="pb-3">
      <div className="type-small grid grid-cols-[40px_1fr_1fr] gap-2 pb-1 text-muted-foreground">
        <span />
        <span>{called} voted for</span>
        <span>Voted for {called}</span>
      </div>
      {rows.map((r) => (
        <div key={r.n} data-vote={r.n} className={`grid min-h-12 grid-cols-[40px_1fr_1fr] items-center gap-2 border-t border-border py-1 ${r.n === from ? "-mx-2 rounded-[4px] bg-secondary px-2" : ""}`}>
          <b className="type-num whitespace-nowrap text-num-row text-muted-foreground">
            {ep} {r.n}
          </b>
          <span className="flex min-w-0 items-center gap-2">
            {r.to ? (
              <>
                <Face src={r.to.photo} name={r.to.name} className={small} />
                <span className="type-small min-w-0 leading-tight">
                  <FitName px={13}>{r.to.name}</FitName>
                  {r.to.went && <span className="block text-badge text-muted-foreground">{r.to.went}</span>}
                </span>
              </>
            ) : (
              <span className="type-small text-muted-foreground">{r.away ? "Didn’t vote" : "Not known"}</span>
            )}
          </span>
          <span className="flex min-w-0 items-center gap-1.5">
            {r.by.slice(0, 3).map((p) => (
              <Face key={p.name} src={p.photo} name={p.name} className="size-7 flex-none rounded-[2px]" />
            ))}
            <b className={`type-num text-num-row ${r.against ? "" : "text-muted-foreground"}`}>{r.away ? "" : r.against}</b>
          </span>
        </div>
      ))}
    </div>
  );
}

function Stats({ groups, from, night, onEverybody }: { groups: FaceCard["stats"]["groups"]; from: string | null; night: number | null; onEverybody?: (key: string) => void }) {
  const [open, setOpen] = useState<string | null>(from);
  return (
    <div className="pb-3">
      {groups.map((g) => (
        <div key={g.label}>
          <h4 className="type-small pb-1 pt-2 text-muted-foreground">{g.label}</h4>
          {g.rows.map((r) => (
            <Stat key={r.key} r={r} on={open === r.key} marked={from === r.key} night={night} onEverybody={onEverybody && (() => onEverybody(r.key))} onTap={() => setOpen((o) => (o === r.key ? null : r.key))} />
          ))}
        </div>
      ))}
    </div>
  );
}

function Stat({ r, on, marked, night, onTap, onEverybody }: { r: StatRow; on: boolean; marked: boolean; night: number | null; onTap: () => void; onEverybody?: () => void }) {
  const many = r.nights.length > 16;
  return (
    <div data-stat={r.key} className={`scroll-mt-1 ${marked ? "-mx-2 rounded-[4px] bg-secondary px-2" : ""}`}>
      <button type="button" aria-expanded={on} onClick={onTap} className={`${press} flex min-h-12 w-full items-center gap-3 border-t border-border py-1.5`}>
        <span className="min-w-0 flex-1">
          <span className="type-row block leading-tight">{r.label}</span>
          <span className="type-small block leading-snug text-muted-foreground">{r.place}</span>
        </span>
        <b className="type-num flex-none text-num [word-spacing:.12em]">{r.number}</b>
        <ChevronDown className={`size-4 flex-none text-muted-foreground ${on ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {on && (
        <div className="pb-1 motion-safe:animate-[nd-fade-in_160ms_ease-out_both]">
          <div className={`${r.nights.length ? "flex" : "hidden"} h-11 items-stretch`} role="img" aria-label={`${r.label}: ${r.nights.map((v, i) => (v && v > 0 ? `${i + 1}${v > 1 ? ` (${v})` : ""}` : "")).filter(Boolean).join(", ")}`}>
            {r.nights.map((v, i) => (
              <span key={i} className={`relative min-w-0 flex-1 rounded-[2px] ${night === i + 1 ? "bg-card" : ""}`}>
                {v === null ? (
                  <i aria-hidden className="absolute left-1/2 top-[14px] h-px w-2 -translate-x-1/2 bg-muted-foreground/60" />
                ) : v === 0 ? (
                  <i aria-hidden className="absolute left-1/2 top-[11px] size-1.5 -translate-x-1/2 rounded-full border border-muted-foreground/70" />
                ) : v > 0 && (many || v === 1) ? (
                  <i aria-hidden className={`absolute left-1/2 -translate-x-1/2 rounded-full ${many ? "top-[11px] size-[7px]" : "top-[9px] size-2.5"}`} style={{ background: BAND(r.bad ? "setback" : "good") }} />
                ) : (
                  v > 0 && <b aria-hidden className="type-num absolute inset-x-0 top-[7px] text-center text-detail leading-none">{v}</b>
                )}
                {(!many || i === 0 || (i + 1) % 5 === 0) && <span className={`type-num absolute inset-x-0 bottom-0.5 text-center text-detail leading-none ${v === -1 ? "text-muted-foreground/35" : "text-muted-foreground"}`}>{r.ticks?.[i] ?? i + 1}</span>}
              </span>
            ))}
          </div>
          {onEverybody && (
            <button type="button" data-everybody={r.key} onClick={onEverybody} className={`${press} type-small flex min-h-11 items-center gap-1 font-semibold`}>
              See everybody’s
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Story({ story }: { story: FaceCard["story"] }) {
  return (
    <div className="pb-3">
      {story.about.map((x) => (
        <p key={x} className="text-body-small leading-snug">
          {x}
        </p>
      ))}
      <ol className={story.about.length ? "mt-2" : ""}>
        {story.nights.map((n) => (
          <li key={n.n} className="border-t border-border py-2">
            <b className="type-small block font-bold">{n.title}</b>
            <span className="text-body-small leading-snug text-muted-foreground">{n.words}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// ---------- choosing ----------

function Foot({ c }: { c: Choose }) {
  return (
    <div data-choose>
      {c.note && <p className="type-small pb-2 text-center text-muted-foreground">{c.note}</p>}
      <div className="flex gap-2">
        {c.also && (
          <Btn tone="optional" aria-pressed={c.also.on} onClick={c.also.onTap} className="flex-none">
            {c.also.label}
          </Btn>
        )}
        <Btn tone={c.quiet ? "optional" : "must"} wide disabled={c.off} onClick={c.onChoose}>
          {c.label}
        </Btn>
      </div>
    </div>
  );
}

/** Who's this? On a face that a tap chooses: always its top right corner, never the choice itself. A finger's 44 px, drawn at 24; on a
 *  small face it hangs to the right, so it covers neither who they are nor the face above: a thumb on the face still picks. `tiny`: on a face of
 *  30 px, where 24 covered half of whoever it was: drawn at 18, most of it off the corner, and a finger's 44 all the same. `snug`: where taps on the
 *  face come quickly and each one counts (a chip on a bet): drawn where it always is, and the finger's 44 reach outward, so the middle's all theirs;
 *  on a small phone, where a pile of chips is on the same face, drawn at 18. */
export function WhoMark({ name, onOpen, small = false, tiny = false, snug = false }: { name: string; onOpen: () => void; small?: boolean; tiny?: boolean; snug?: boolean }) {
  return (
    <button
      type="button"
      data-who={name}
      aria-label={`Who is ${name}?`}
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
      className={`nd-press absolute ${tiny ? "-right-7 -top-3 place-items-start pl-[3px] pt-0.5" : small ? "-right-7 -top-3 place-items-start pt-1" : snug ? "-right-3.5 -top-3.5 place-items-start pl-0.5 pt-[18px]" : "-right-1.5 -top-1.5 place-items-center"} z-[1] grid size-11 focus-visible:outline-2 focus-visible:outline-ring`}
    >
      <span className={`grid place-items-center rounded-full bg-[rgba(8,10,16,.86)] text-white ${tiny ? "size-[18px]" : snug ? "size-6 max-[379px]:ml-1.5 max-[379px]:size-[18px]" : "size-6"}`}>
        <Info className={tiny ? "size-3.5" : snug ? "size-4 max-[379px]:size-3.5" : "size-4"} strokeWidth={2.5} aria-hidden />
      </span>
    </button>
  );
}
