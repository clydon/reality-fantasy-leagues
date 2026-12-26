"use client";

// The talk round's parts, the same in all three ways (docs/design-round/talk/shape.md): a line, an answer under it, a moment with what was
// said at it, a night as a card, a night you haven't seen, and the one box that says where your words will land. Local development only.
import { ChevronDown, ChevronLeft, ChevronRight, CornerDownRight, CornerUpLeft, Send, WifiOff, X } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { animalSrc } from "@/lib/animals";
import { inkOf } from "../../games";
import { threeOf, twoOf, whoTalked, type Part, type Said } from "./rules";
import { minuteOf, minutesIn, night, PEOPLE, SHOWS, TEAMS, type Case, type Line, type Moment, type Night, type PersonId, type ShowKey } from "./world";

export type Way = "a" | "b" | "c";
export type View = "live" | "later" | "episode" | "chat" | "home" | "push" | "bell" | "notes" | "between";
/** What the box is about to say something to: a line, a moment, or a night as a whole. */
export type Aim = { night: string; line?: Line; moment?: Moment };

export type LabState = {
  way: Way;
  view: View;
  me: PersonId;
  case: Case;
  couch: PersonId[];
  lines: Line[];
  /** No signal. */
  off: boolean;
  /** The night a view's about, and the line to land on. */
  at: string;
  focus: string | null;
  /** Chat's poster picked (way C), or everything. */
  show: ShowKey | null;
  say: (l: Partial<Line> & { night: string }) => void;
  go: (to: Partial<Pick<LabState, "view" | "at" | "focus" | "show">>) => void;
  react: (id: string, emoji: string) => void;
  pick: (id: string, word: string) => void;
  seen: (n: Night, who: PersonId) => boolean;
};
export const Lab = createContext<LabState>(null!);
export const useLab = () => useContext(Lab);

export const nameOf = (id: PersonId, me: PersonId) => (id === me ? "You" : PEOPLE[id].name);
export const list = (names: string[]) => (names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);
/** Who's in a night's talk, as you'd say it: "Riley, Casey and you"; on a big couch, "All twelve of you" is more than anybody needs. */
export const whoIn = (ids: PersonId[], me: PersonId, couch: number) => {
  const others = ids.filter((i) => i !== me).map((i) => PEOPLE[i].name);
  if (couch > 5) return "The whole couch";
  return list([...others, ...(ids.includes(me) ? ["you"] : [])]);
};

// ---------- people ----------

export function Face({ id, size = 28, ring, className = "", style }: { id: PersonId; size?: number; ring?: string; className?: string; style?: CSSProperties }) {
  const { me } = useLab();
  const p = PEOPLE[id];
  const edge = ring ?? (id === me ? "#fff" : null);
  return (
    <span className={`relative block flex-none overflow-hidden rounded-[3px] ${className}`} style={{ width: size, height: size, background: p.colour, boxShadow: edge ? `0 0 0 1.5px ${edge}` : undefined, ...style }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a drawing the app ships */}
      <img src={animalSrc(p.face)} alt="" draggable={false} className="absolute inset-[7%] size-[86%]" />
    </span>
  );
}
export function Faces({ ids, size = 22, max = 4 }: { ids: PersonId[]; size?: number; max?: number }) {
  const shown = ids.slice(0, max);
  return (
    <span className="flex flex-none items-center" aria-hidden>
      {shown.map((id, i) => (
        <Face key={id} id={id} size={size} ring="var(--tl-ground, var(--background))" className={i ? "-ml-1" : ""} />
      ))}
      {ids.length > max && <span className="type-num ml-1.5 text-body-small text-muted-foreground">+{ids.length - max}</span>}
    </span>
  );
}

// ---------- a line ----------

const stateWords = (l: Line) => (l.state === "sending" ? "Sending" : l.state === "kept" ? "Sends when you’re back" : null);

function Emoji({ l }: { l: Line }) {
  const { me, react } = useLab();
  const all = Object.entries(l.emoji ?? {}).filter(([, w]) => w.length);
  if (!all.length) return null;
  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {all.map(([e, who]) => (
        <button
          key={e}
          type="button"
          onClick={(ev) => {
            ev.stopPropagation();
            react(l.id, e);
          }}
          aria-pressed={who.includes(me)}
          aria-label={`${e} from ${list(who.map((w) => nameOf(w, me)))}`}
          className={`relative inline-flex h-6 items-center gap-1 rounded-[3px] px-1.5 text-body-small before:absolute before:-inset-2.5 before:content-[''] ${who.includes(me) ? "chosen" : "bg-secondary"}`}
        >
          {e}
          {who.length > 1 && <span className="type-num text-detail">{who.length}</span>}
        </button>
      ))}
    </span>
  );
}

/** What was said, in a night that's told: name and words on one run, so three people fit where one bubble did. A tap answers it. */
export function SaidLine({ l, onAnswer, small, minute, lit }: { l: Line; onAnswer?: (l: Line) => void; small?: boolean; minute?: boolean; lit?: boolean }) {
  const { me } = useLab();
  const mine = l.by === me;
  const wait = stateWords(l);
  return (
    <div id={`line-${l.id}`} data-line={l.id} className={`${l.fresh ? "motion-safe:animate-[chat-in_.24s_cubic-bezier(.16,1,.3,1)_both]" : ""} ${lit ? "tl-lit" : ""}`}>
      <button type="button" onClick={onAnswer ? () => onAnswer(l) : undefined} disabled={!onAnswer} aria-label={`${nameOf(l.by, me)}: ${l.text}. Answer`} className={`flex w-full items-start gap-2.5 text-left ${small ? "py-2" : "py-1.5"}`}>
        <Face id={l.by} size={small ? 20 : 24} />
        <span className="min-w-0 flex-1 text-row leading-[1.35] [overflow-wrap:anywhere]">
          <b className="mr-1.5 text-body-small font-bold" style={{ color: mine ? "#fff" : inkOf(PEOPLE[l.by].colour) }}>
            {nameOf(l.by, me)}
          </b>
          <span className="font-medium">{l.text}</span>
          {minute && l.at != null && !wait && <span className="type-num ml-1.5 whitespace-nowrap text-body-small text-muted-foreground">{minuteOf(night(l.night), l.at)}</span>}
          {wait && <span className="ml-1.5 text-detail text-muted-foreground">{wait}</span>}
        </span>
        {onAnswer && !mine && <CornerUpLeft className="mt-1 size-4 flex-none text-edge" aria-hidden />}
      </button>
      {!!Object.keys(l.emoji ?? {}).length && (
        <span className={`-mt-0.5 block pb-1 ${small ? "pl-[30px]" : "pl-[34px]"}`}>
          <Emoji l={l} />
        </span>
      )}
    </div>
  );
}

/** A line and what it was answered with, tucked under it. */
export function Thread({ s, onAnswer, minute }: { s: Said; onAnswer?: (l: Line) => void; minute?: boolean }) {
  const { focus } = useLab();
  return (
    <div>
      <SaidLine l={s.line} onAnswer={onAnswer} minute={minute} lit={focus === s.line.id} />
      {s.answers.map((a) => (
        <div key={a.id} className="flex items-start gap-1 pl-2.5">
          <CornerDownRight className="mt-2 size-4 flex-none text-muted-foreground" aria-hidden />
          <div className="min-w-0 flex-1">
            <SaidLine l={a} small onAnswer={onAnswer} lit={focus === a.id} />
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------- a moment and its talk ----------

export function Photo({ m, size = 46 }: { m: Moment; size?: number }) {
  if (!m.photo) return null;
  return (
    <span className="relative block flex-none overflow-hidden rounded-[3px] bg-secondary" style={{ width: size, height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the season's own photo the app ships */}
      <img src={m.photo} alt="" className="size-full object-cover object-[50%_18%]" />
    </span>
  );
}

export function MomentHead({ m, points }: { m: Moment; points?: boolean }) {
  return (
    <span className={`flex items-center gap-3 ${m.photo ? "min-h-[46px]" : "min-h-8"}`}>
      <Photo m={m} />
      <span className="min-w-0 flex-1">
        <span className="type-row block">{m.name}</span>
        {m.what && <span className="type-small block text-muted-foreground">{m.what}</span>}
      </span>
      {points && m.pts && <span className="type-num text-num-row">{m.pts}</span>}
    </span>
  );
}

/** A part of a night: what happened with what was said at it inside one plate; what happened and nobody spoke, a plain row; talk away from
 *  anything that happened, its minute over it. */
export function NightPart({ p, onAnswer, points }: { p: Part; onAnswer: (l: Line, m: Moment | null) => void; points?: boolean }) {
  const { me, focus } = useLab();
  const [whole, setWhole] = useState(() => p.said.some((s) => s.line.id === focus || s.answers.some((a) => a.id === focus)));
  if (p.moment && !p.said.length)
    return (
      <div data-part={p.key} className="px-3">
        <MomentHead m={p.moment} points={points} />
      </div>
    );
  const shown = whole ? p.said : threeOf(p.said, me);
  const more = p.said.length - shown.length;
  return (
    <section data-part={p.key} data-said={p.said.length} className="rounded-[4px] bg-card px-3 pb-2 pt-3" style={{ "--tl-ground": "var(--card)" } as CSSProperties}>
      {p.moment ? <MomentHead m={p.moment} points={points} /> : <p className="type-small text-muted-foreground">{minutesIn(night(p.said[0].line.night), p.at!)}</p>}
      <div className={p.moment ? "mt-2" : "mt-0.5"}>
        {shown.map((s) => (
          <Thread key={s.line.id} s={s} minute={!!p.moment && !p.moment.photo} onAnswer={(l) => onAnswer(l, p.moment)} />
        ))}
      </div>
      {more > 0 && (
        <button type="button" data-more={more} onClick={() => setWhole(true)} className="flex h-11 items-center text-body-small font-bold underline underline-offset-[3px]">
          {more} more
        </button>
      )}
    </section>
  );
}

/** Once it was over: how it was, in pictures and words. */
export function After({ said, onAnswer }: { said: Said[]; onAnswer: (l: Line, m: Moment | null) => void }) {
  const { me } = useLab();
  const gifs = said.filter((s) => s.line.gif);
  const words = said.filter((s) => s.line.text);
  if (!said.length) return null;
  return (
    <section data-after className="rounded-[4px] bg-card px-3 pb-2 pt-3">
      <h3 className="type-row">How was it?</h3>
      {gifs.length > 0 && (
        <div className="mt-2.5 grid grid-cols-3 gap-1.5">
          {gifs.map(({ line }) => (
            <span key={line.id} className="block min-w-0 overflow-hidden rounded-[3px] bg-secondary">
              {/* eslint-disable-next-line @next/next/no-img-element -- the GIF's own address */}
              <img src={line.gif} alt={`${nameOf(line.by, me)}: a GIF`} className="aspect-[4/3] w-full object-cover" />
              <span className="type-row flex h-8 items-center gap-1.5 px-1.5 text-body-small">
                <Face id={line.by} size={18} />
                {nameOf(line.by, me)}
              </span>
            </span>
          ))}
        </div>
      )}
      <div className="mt-1">
        {words.map((s) => (
          <Thread key={s.line.id} s={s} onAnswer={(l) => onAnswer(l, null)} />
        ))}
      </div>
    </section>
  );
}

// ---------- a night ----------

export function Poster({ show, w = 40, h = Math.round(w * 1.4), dim }: { show: ShowKey; w?: number; h?: number; dim?: boolean }) {
  if (show === "patriots")
    return (
      <span className="flex flex-none overflow-hidden rounded-[3px]" style={{ width: w, height: h, opacity: dim ? 0.55 : 1 }}>
        {[TEAMS.away, TEAMS.home].map((x) => (
          <span key={x.logo} className="grid h-full flex-1 place-items-center overflow-hidden" style={{ background: x.colour }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- the lab's local picture */}
            <img src={x.logo} alt="" className="max-w-none" style={{ width: w * 0.46 }} />
          </span>
        ))}
      </span>
    );
  return (
    // eslint-disable-next-line @next/next/no-img-element -- the lab's local picture
    <img src={SHOWS[show].poster} alt="" className="flex-none rounded-[3px] object-cover" style={{ width: w, height: h, opacity: dim ? 0.55 : 1 }} />
  );
}

export const nameFor = (n: Night) => (n.ep == null ? n.title : `${SHOWS[n.show].name}, ${n.title}`);

/** Who's said something on a night, in the order they first did. */
export const talkers = (n: Night, lines: Line[]) => [...new Set(lines.filter((l) => l.night === n.key).map((l) => l.by))];

/** The top of a night's card: the show's picture, the episode in the caps that go on pictures, and who was in it. */
export function NightTop({ n, small, open }: { n: Night; small?: boolean; open?: boolean }) {
  const { me, lines, couch, way } = useLab();
  const s = SHOWS[n.show];
  const who = whoIn(talkers(n, lines), me, couch.length);
  return (
    <span className={`relative isolate flex items-end overflow-hidden px-3 pb-2.5 ${small ? "h-[60px]" : "h-[84px]"}`} style={{ background: s.light }}>
      {n.show === "patriots" ? (
        <span aria-hidden className="absolute inset-0 -z-10 flex">
          {[TEAMS.away, TEAMS.home].map((x, i) => (
            <span key={x.logo} className="relative flex-1 overflow-hidden" style={{ background: x.colour }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- the lab's local picture */}
              <img src={x.logo} alt="" className={`absolute -top-2 h-[96px] max-w-none opacity-50 ${i ? "-right-6" : "-left-6"}`} />
            </span>
          ))}
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- the lab's local picture
        <img src={s.back} alt="" aria-hidden className="absolute inset-0 -z-10 size-full object-cover" style={{ objectPosition: s.focus }} />
      )}
      <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(6,8,12,.86),rgba(6,8,12,.42)_62%,rgba(6,8,12,.2))]" />
      <span className="min-w-0 flex-1">
        <span className="type-caption block truncate text-num text-white">{n.ep == null ? n.title : way === "a" ? n.title : `${s.name} · Ep ${n.ep}`}</span>
        <span className="mt-1 block truncate text-body-small font-medium text-white/85">
          {n.day} · {who}
        </span>
      </span>
      {open ? <ChevronDown className="mb-1 size-5 flex-none rotate-180 text-white" aria-hidden /> : <ChevronRight className={`mb-1 size-5 flex-none text-white ${open === false ? "rotate-90" : ""}`} aria-hidden />}
    </span>
  );
}

/** A night's two lines: whose, what about, the words, and the answer they got. */
export function TwoLines({ n, count = 2 }: { n: Night; count?: number }) {
  const { me, lines } = useLab();
  const two = twoOf(n, lines, me, count);
  return (
    <span className="block">
      {two.map(({ said, moment }) => {
        const a = said.answers[said.answers.length - 1];
        return (
          <span key={said.line.id} className="flex items-start gap-3 border-b border-border py-2.5 last:border-b-0">
            <span className="relative block flex-none pb-1 pr-1">
              <Face id={said.line.by} size={44} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="type-small block truncate text-muted-foreground">
                <b className="font-bold" style={{ color: said.line.by === me ? "#fff" : inkOf(PEOPLE[said.line.by].colour) }}>
                  {nameOf(said.line.by, me)}
                </b>
                {n.show !== "patriots" && moment ? `, at ${moment.short}` : said.line.at != null ? `, ${minutesIn(n, said.line.at)}` : ", after"}
              </span>
              <span className="type-row mt-0.5 line-clamp-2 block [overflow-wrap:anywhere]">{said.line.text}</span>
              {a && (
                <span className="mt-1 flex items-center gap-1.5 text-body-small">
                  <CornerDownRight className="size-3.5 flex-none text-muted-foreground" aria-hidden />
                  <Face id={a.by} size={18} />
                  <span className="min-w-0 truncate">{a.text}</span>
                </span>
              )}
            </span>
            {moment?.photo && <Photo m={moment} size={36} />}
          </span>
        );
      })}
    </span>
  );
}

/** What's left of a night under its two lines. Said only on one you've seen. */
export const restOf = (n: Night, lines: Line[]) => {
  const on = lines.filter((l) => l.night === n.key && !l.when);
  return Math.max(0, on.length - 2);
};

/** A night you haven't seen: who, and nothing else. It never changes and never moves. */
export function Held({ n, plain, name, here }: { n: Night; plain?: boolean; /** Off the show's own pages it says which show. */ name?: boolean; /** On that episode's own page. */ here?: boolean }) {
  const { me, lines, couch, go } = useLab();
  const names = talkers(n, lines).filter((i) => i !== me).map((i) => PEOPLE[i].name);
  return (
    <button type="button" data-held={n.key} onClick={here ? undefined : () => go({ view: "episode", at: n.key, show: n.show, focus: null })} disabled={here} className={`flex w-full items-center gap-3 text-left ${plain ? "py-3" : "px-1 py-1.5"}`}>
      <Poster show={n.show} w={36} dim />
      <span className="min-w-0 flex-1">
        <span className="type-row block">
          {whoTalked(names, couch.length)} talked about {n.show === "patriots" ? "the game" : name ? `${SHOWS[n.show].name}, ${n.title}` : n.title}
        </span>
        <span className="type-small block text-muted-foreground">{here ? "It’s here when you’ve seen it" : "It opens when you’ve seen it"}</span>
      </span>
      {!here && <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />}
    </button>
  );
}

// ---------- between episodes ----------

export function Loose({ l, tag, first = true }: { l: Line; tag?: string; first?: boolean }) {
  const { me, pick } = useLab();
  const mine = l.by === me;
  const wait = stateWords(l);
  return (
    <div data-loose={l.id} className={`flex items-end gap-2 ${mine ? "justify-end" : ""} ${l.fresh ? "motion-safe:animate-[chat-in_.24s_cubic-bezier(.16,1,.3,1)_both]" : ""}`}>
      {!mine && <Face id={l.by} size={28} />}
      <div className={`max-w-[80%] rounded-[4px] px-3 py-2 ${mine ? "chosen" : "bg-card"} ${l.picks ? "w-[80%]" : ""}`}>
        {first && (
          <small className="mb-0.5 flex min-w-0 items-baseline gap-1.5 text-detail text-muted-foreground">
            {!mine && (
              <b className="flex-none" style={{ color: inkOf(PEOPLE[l.by].colour) }}>
                {PEOPLE[l.by].name}
              </b>
            )}
            {tag && <span className="truncate">{tag}</span>}
            <span className="flex-none">{tag ? `· ${wait ?? l.when}` : (wait ?? l.when)}</span>
          </small>
        )}
        <span className="block text-row font-medium leading-[1.35] [overflow-wrap:anywhere]">{l.text}</span>
        {l.picks && (
          <span className="mt-2 block overflow-hidden rounded-[3px] bg-background/45">
            {l.picks.map((p) => (
              <button key={p.word} type="button" onClick={() => pick(l.id, p.word)} aria-pressed={p.who.includes(me)} className={`flex min-h-11 w-full items-center gap-2 border-b border-border px-2.5 text-left text-body-small font-semibold last:border-b-0 ${p.who.includes(me) ? "chosen" : ""}`}>
                <span className="flex-1">{p.word}</span>
                <Faces ids={p.who} size={20} />
              </button>
            ))}
          </span>
        )}
        <Emoji l={l} />
      </div>
    </div>
  );
}

// ---------- the box ----------

const QUICK = ["😂", "😮", "😢", "🔥", "👏", "❤️"];

/** The one box: over it, where the words will land, whenever that isn't plain; who's behind, when they'd read it. */
export function Box({
  aim,
  onAim,
  hint,
  where,
  before,
  after,
  minute,
  foot = 0,
  still,
  loose,
}: {
  aim: Aim;
  onAim: (a: Aim) => void;
  hint: string;
  /** Before it goes to everybody: whether it waits for somebody who isn't there yet. */
  where?: ReactNode;
  /** Beside the field (Score it, a game). */
  before?: ReactNode;
  after?: ReactNode;
  /** Your clock, on a watch along. */
  minute?: () => number;
  /** What's under it (the tab bar). */
  foot?: number;
  still?: boolean;
  /** Said to everybody, about nothing the app's been told: it doesn't claim to know what. */
  loose?: boolean;
}) {
  const { say, me, off, couch, react, seen } = useLab();
  const [text, setText] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const n = night(aim.night);
  const to = aim.line;
  // Somebody who's on this episode and not on the next: they'll read it, and it's you who knows more.
  const next = n.show === "survivor" ? night(`s${n.ep! + 1}`) : undefined;
  const behind = !minute && !loose && next && seen(next, me) ? couch.filter((c) => c !== me && seen(n, c) && !seen(next, c)) : [];
  useEffect(() => {
    if (to && !still) field.current?.focus();
  }, [to, still]);
  const send = () => {
    const words = text.trim();
    if (!words) return;
    say({ night: aim.night, text: words, ...(to ? { answers: to.id, at: to.at } : aim.moment ? { on: aim.moment.id, at: aim.moment.at ?? undefined } : minute ? { at: minute() } : {}) });
    setText("");
    onAim({ night: aim.night });
  };
  return (
    <div data-box className="nd-fixed-x fixed z-20 border-t border-border bg-panel-menu/96 px-4 pt-2 backdrop-blur-[14px]" style={{ bottom: foot, paddingBottom: 10 }}>
      {off && (
        <p className="flex items-center gap-2 pb-2 text-body-small text-muted-foreground">
          <WifiOff className="size-4" aria-hidden /> No signal. It goes when you’re back, at the minute you said it
        </p>
      )}
      {(to || aim.moment) && (
        <div data-aim className="flex items-center gap-2.5 pb-2">
          {to ? <Face id={to.by} size={28} /> : <Photo m={aim.moment!} size={28} />}
          <span className="min-w-0 flex-1 text-body-small leading-tight">
            <b className="block font-bold">{to ? (to.by === me ? "Adding to yours" : `Answering ${PEOPLE[to.by].name}`) : aim.moment!.name}</b>
            <span className="block truncate text-muted-foreground">{to ? to.text : aim.moment!.what}</span>
          </span>
          <button type="button" aria-label="Not to them" onClick={() => onAim({ night: aim.night })} className="-mr-2 grid size-11 place-items-center text-muted-foreground">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}
      {to && to.by !== me && (
        <div className="-mx-1 flex justify-between pb-2">
          {QUICK.map((e) => (
            <button key={e} type="button" aria-label={`${e} on what ${PEOPLE[to.by].name} said`} aria-pressed={!!to.emoji?.[e]?.includes(me)} onClick={() => { react(to.id, e); onAim({ night: aim.night }); }} className="nd-press grid h-11 flex-1 place-items-center text-num">
              {e}
            </button>
          ))}
        </div>
      )}
      {!to && where}
      {behind.length > 0 && (
        <p data-behind className="pb-2 text-body-small text-muted-foreground">
          <b className="font-bold text-foreground">Don’t give away Episode {n.ep! + 1}.</b> {list(behind.map((b) => PEOPLE[b].name))} {behind.length > 1 ? "haven’t" : "hasn’t"} seen it
        </p>
      )}
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        {before}
        <span className="flex h-[46px] min-w-0 flex-1 items-center rounded-[4px] bg-card pl-3 outline-1 -outline-offset-1 outline-input focus-within:outline-foreground">
          <input ref={field} value={text} onChange={(e) => setText(e.target.value)} enterKeyHint="send" placeholder={to ? "Everybody sees your answer" : hint} aria-label={hint} className="h-full min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted-foreground" />
          {!minute && !text && (
            <button type="button" className="type-caption h-full px-3 text-body-small text-foreground/85">
              GIF
            </button>
          )}
          <button type="submit" aria-label="Send" className={`grid h-full w-11 place-items-center ${text.trim() ? "text-foreground" : "text-muted-foreground"}`}>
            <Send className="size-5" aria-hidden />
          </button>
        </span>
        {after}
      </form>
    </div>
  );
}

// ---------- chrome ----------

/** The show's own bar, as it is on every tab but Tonight. */
export function ShowBar({ show, sub }: { show: ShowKey; sub?: ReactNode }) {
  const { go } = useLab();
  const s = SHOWS[show];
  return (
    <header className="sticky top-(--tl-top,0px) z-20 isolate overflow-hidden border-b-[3px]" style={{ borderColor: s.light, background: "#0b0e15" }}>
      {s.back && (
        // eslint-disable-next-line @next/next/no-img-element -- the lab's local picture
        <img src={s.back} alt="" aria-hidden className="absolute inset-0 -z-10 size-full object-cover opacity-60" style={{ objectPosition: s.focus }} />
      )}
      <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(6,8,12,.3),rgba(6,8,12,.72))]" />
      <div className="flex h-[52px] items-center px-2 pt-1">
        <button type="button" onClick={() => go({ view: "home" })} className="flex h-10 items-center gap-1 rounded-[3px] bg-black/45 px-3 text-row font-bold text-white">
          <ChevronLeft className="size-4" aria-hidden /> Home
        </button>
        <span className="type-bar-title min-w-0 flex-1 truncate px-3 text-right text-white">{s.full}</span>
      </div>
      {sub}
    </header>
  );
}
