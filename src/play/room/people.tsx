"use client";

// Who's here, and doing something about somebody (docs/PLAN-guests.md, "Who's here, and who isn't", "Taking someone out"; drawn in the lab:
// people.tsx): the list in words, one person's sheet, the room's vote, and the cards that go over the talk. What each can do is the room's to
// allow (rooms/src/room.ts); this only shows what it would.
import { useState, type ReactNode } from "react";
import { Check, ChevronDown, ChevronRight, Flag, MessageSquare, MessageSquareOff, Pencil, UserMinus, Users, Volume2, VolumeX, WifiOff, type LucideIcon } from "lucide-react";
import { needsOf, type Asker, type Vote, type Who } from "../../../rooms/src/protocol";
import { TimeLeft } from "../../new/sports/midgame/parts";
import { Sheet } from "../parts";
import { FacesContext, Pet } from "../pet";
import { Words } from "./foot";
import { inWords } from "./gif";
import { About, Btn, Note } from "./kit";

/** A phone that's said nothing first: this long, or it was only a tunnel. */
const LOST_MS = 30_000;
/** Lost this long, they've left. */
const LEFT_MS = 10 * 60_000;
const MISSED = 3;
export interface Seen {
  line: "here" | "quiet" | "away" | "lost" | "left" | "out";
  words: string;
}
const ago = (ms: number) => (ms < 60_000 ? "just now" : `${Math.floor(ms / 60_000)} min ago`);
/** How somebody's doing at the other end, always in words. `missed`: how many questions have gone by without them. */
export function seenOf(w: Who, at: number, o: { missed?: number; lobby?: boolean } = {}): Seen {
  const gone = at - w.since;
  if (w.out) return { line: "out", words: "Removed" };
  if (w.line === "left" || (w.line === "lost" && gone > LEFT_MS)) return { line: "left", words: `Left ${ago(gone)}` };
  if (w.line === "lost" && gone > LOST_MS) return { line: "lost", words: `Lost connection, ${ago(gone)}` };
  if (w.line === "away") return { line: "away", words: gone < 60_000 ? "Phone’s away" : `Phone’s away, ${Math.floor(gone / 60_000)} min` };
  if ((o.missed ?? 0) >= MISSED) return { line: "quiet", words: `Missed the last ${o.missed} questions` };
  if (w.behind && w.behind >= 10) return { line: "here", words: `TV’s ${w.behind} seconds behind` };
  return { line: "here", words: w.late && !o.lobby ? "Came once it was on" : "" };
}
export const isIn = (s: Seen) => s.line !== "left" && s.line !== "out";

function Here({ w, seen, you, size }: { w: Who; seen: Seen; you: boolean; size: number }) {
  const off = seen.line === "lost" || seen.line === "left" || seen.line === "out";
  return (
    <span className="relative flex-none">
      <span className={`block ${off ? "opacity-45 grayscale" : ""} ${you ? "rounded-[3px] outline-2 outline-offset-1 outline-foreground" : ""}`}>
        <Pet id={w.id} size={size} />
      </span>
      {seen.line === "lost" && (
        <span className="absolute -bottom-1 -right-1 grid size-[18px] place-items-center rounded-full bg-card">
          <WifiOff className="size-3 text-live" strokeWidth={2.75} aria-hidden />
        </span>
      )}
    </span>
  );
}

export interface Room {
  who: Who[];
  me: string;
  host: string;
  /** The room's time. */
  at: number;
  missed: (id: string) => number;
  /** How many lines they've typed in the last four minutes. */
  typed: (id: string) => number;
  /** You've muted them. */
  muted?: (id: string) => boolean;
  lobby: boolean;
}
/** Everybody: whoever's lost their connection first, since that's what anyone opens this to see; then the host, you and the rest as they came; then
 *  whoever's left. A crowd is two across, and in one whoever's typing the most is on top: they're who a host comes here for, and in the talk itself
 *  their lines go by faster than a thumb (2026-12-24, a hundred in). */
export function Everyone({ room: r, fresh, onOne, onYou, onOutAll }: { /** Your own row: your face and your name, while they can be changed. */ onYou?: () => void; room: Room; /** Just come in, a lot of them at once. */ fresh: Who[]; onOne: (w: Who) => void; onOutAll?: () => void }) {
  const seen = new Map(r.who.map((w) => [w.id, seenOf(w, r.at, { missed: r.missed(w.id), lobby: r.lobby })]));
  const of = (w: Who) => seen.get(w.id)!;
  const first = (w: Who) => (w.id === r.host ? 2 : w.id === r.me ? 1 : 0);
  const on = r.who.filter((w) => isIn(of(w)) && of(w).line !== "lost" && !fresh.includes(w)).sort((a, b) => first(b) - first(a) || a.came - b.came);
  const lost = r.who.filter((w) => of(w).line === "lost");
  const crowd = r.who.length > 12;
  const typing = crowd ? on.filter((w) => w.id !== r.me && r.typed(w.id) >= 3).sort((a, b) => r.typed(b.id) - r.typed(a.id)) : [];
  const parts: [string, Who[]][] = [["Just came in", fresh], ["Typing the most", typing], ["Lost connection", lost], [lost.length || fresh.length || typing.length ? "Here" : "", on.filter((w) => !typing.includes(w))], ["Gone", r.who.filter((w) => !isIn(of(w)))]];
  return (
    <div data-everyone={r.who.length}>
      {fresh.length > 0 && onOutAll && (
        <div data-flood={fresh.length} className="mb-2 mt-2 flex items-center gap-3 rounded-[4px] bg-background py-2.5 pl-3 pr-2.5">
          <span className="min-w-0 flex-1">
            <b className="type-head block">{fresh.length} people just came in</b>
            <span className="mt-0.5 block text-body-small text-muted-foreground">In the last 5 minutes. They’re first below</span>
          </span>
          <button type="button" data-out-all onClick={onOutAll} className="nd-press h-11 flex-none rounded-[3px] px-3 text-row font-bold text-live outline-1 -outline-offset-1 outline-edge focus-visible:outline-2 focus-visible:outline-foreground">
            Remove all {fresh.length}
          </button>
        </div>
      )}
      {parts.map(([name, xs]) =>
        xs.length ? (
          <section key={name}>
            {name && (
              <h3 className="mb-1 mt-4 flex items-baseline gap-1.5 text-body font-bold first:mt-1">
                {name} <span className="type-num text-num-row text-muted-foreground">{xs.length}</span>
              </h3>
            )}
            <ul className={crowd ? "grid grid-cols-2 gap-x-3" : ""}>
              {xs.map((w) => {
                const s = of(w);
                const you = w.id === r.me;
                // Under a heading that's said it already, only when.
                const words = r.muted?.(w.id) ? "Muted" : name === "Typing the most" ? `${r.typed(w.id)} lines in 4 minutes` : name === "Lost connection" ? s.words.replace("Lost connection, ", "").replace(/^./, (c) => c.toUpperCase()) : s.words;
                return (
                  <li key={w.id} className="min-w-0 border-t border-border first:border-t-0">
                    <button type="button" data-person={w.name} data-line={s.line} disabled={you && !onYou} data-own-row={you || undefined} aria-label={you && onYou ? "You. Change your face or your name" : undefined} onClick={() => (you ? onYou?.() : onOne(w))} className={`nd-press flex w-full items-center gap-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${crowd ? "h-[50px]" : "min-h-[52px] py-1.5"}`}>
                      <Here w={w} seen={s} you={you} size={crowd ? 28 : 32} />
                      <span className="min-w-0 flex-1">
                        <b className="type-row block truncate">{you ? "You" : w.name}</b>
                        {words && <small className="type-small block truncate text-muted-foreground">{words}</small>}
                      </span>
                      {w.id === r.host && <span className="type-caption flex-none rounded-[2px] bg-accent px-1.5 py-0.5 text-detail leading-none">Host</span>}
                      {you && onYou && <Pencil className="size-4 flex-none text-muted-foreground" aria-hidden />}
                      {!you && !crowd && <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null
      )}
    </div>
  );
}

const Act = ({ icon: I, t, s, red = false, data, onClick, off = false }: { icon: LucideIcon; t: string; s: string; red?: boolean; data: string; onClick?: () => void; off?: boolean }) => (
  <button type="button" data-act={data} disabled={off} onClick={onClick} className="nd-press flex min-h-[64px] w-full items-center gap-3.5 border-t border-border py-2 text-left first:border-t-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
    <I className={`size-6 flex-none ${red ? "text-live" : "text-muted-foreground"} ${off ? "opacity-45" : ""}`} aria-hidden />
    <span className="min-w-0 flex-1">
      <b className={`block text-body font-bold ${red ? "text-live" : ""} ${off ? "text-muted-foreground" : ""}`}>{t}</b>
      <span className="block text-body-small text-muted-foreground">{s}</span>
    </span>
  </button>
);

/** How somebody's night is going. */
export interface NightOf {
  points: number;
  right: number;
  of: number;
  /** The most any one of them won. */
  best: number | null;
  /** What each of the last few did to their points, the newest last. */
  last: number[];
  /** Every one of them: what it asked, and what they said. */
  all: ReactNode;
}
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
/** The three that say it, and under them the last few: a tap has every answer they've given. */
export function TheirNight({ x }: { x: NightOf }) {
  const [open, setOpen] = useState(false);
  const cells: [string, string][] = [["points", String(x.points)], ...(x.of ? ([["right", `${x.right} of ${x.of}`]] as [string, string][]) : []), ...(x.best ? ([["best call", signed(x.best)]] as [string, string][]) : [])];
  return (
    <div data-their-night={x.of} className="mb-2 rounded-[4px] bg-background">
      <dl className="flex divide-x divide-border py-3">
        {cells.map(([what, n]) => (
          <div key={what} className="flex min-w-0 flex-1 flex-col-reverse gap-1.5 px-3.5">
            <dt className="text-body-small leading-none text-muted-foreground">{what}</dt>
            <dd className="type-num gl-26 whitespace-nowrap leading-none">{n}</dd>
          </div>
        ))}
      </dl>
      {x.last.length > 0 && (
        <>
          <button type="button" data-all-answers aria-expanded={open} onClick={() => setOpen(!open)} className="nd-press flex min-h-12 w-full items-center gap-3 border-t border-border px-3.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
            <span className="flex-none text-row font-semibold">{x.last.length > 1 ? `Last ${x.last.length}` : "The last one"}</span>
            <span className="flex min-w-0 flex-1 items-baseline justify-end gap-3">
              {x.last.map((n, i) => (
                <b key={i} className={`type-num text-num-row leading-none ${n > 0 ? "text-good" : "text-muted-foreground"}`}>
                  {signed(n)}
                </b>
              ))}
            </span>
            <ChevronDown className={`size-4 flex-none text-muted-foreground transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {open && <div className="gl-in max-h-[30dvh] overflow-y-auto overscroll-contain border-t border-border px-3.5 py-1.5">{x.all}</div>}
        </>
      )}
    </div>
  );
}

/** One person, tapped anywhere they are: how they're doing, what they've said, and what there is to do about them. The host takes them out; anyone else mutes
 *  them, or asks the room. A computer's is how it's doing, and no more. */
export function Person({ open: isOpen = false, w, bot = false, night, onClose, line, host, isHost, hostName, said, hidden, reported = false, can, onHide, onHush, onOut, onVote, onReport }: { /** You've reported them: once is all there is. */ reported?: boolean; bot?: boolean; /** Once there's a game to have one in. */ night?: NightOf | null; /** In a public lobby, instead of asking the room. */ onReport?: () => void; /** A public lobby: nobody's asked to take anybody out. */ open?: boolean; w: Who; onClose: () => void; /** When they came, or how they're doing. */ line: string; /** You're the host. */ host: boolean; /** They are. */ isHost: boolean; hostName: string; /** What they've said tonight. */ said: { text: string; when: string }[]; hidden: boolean; /** How many could answer a vote on them, and why there can't be one. */ can: { of: number; not: string | null }; onHide: () => void; onHush: () => void; onOut: () => void; onVote: () => void }) {
  const [ask, setAsk] = useState(false);
  const n = needsOf(can.of);
  return (
    <Sheet open onClose={onClose} lead={ask ? undefined : <Pet id={w.id} size={56} />} title={ask ? `Remove ${w.name}?` : w.name} line={ask ? undefined : line}>
      {ask ? (
        <div data-vote-ask>
          <ul className="rounded-[4px] bg-background px-3.5">
            {[
              ["Everyone gets a minute to say", "Keep them, or remove them"],
              [`${n} people have to say remove`, `Or ${hostName} alone, either way. Not answering counts as keep`],
              ["It says you asked", `Everyone but ${w.name}, who’s only told if they’re removed`],
            ].map(([t, s]) => (
              <li key={t} className="border-t border-border py-3 first:border-t-0">
                <b className="type-head block">{t}</b>
                <span className="mt-0.5 block text-body text-muted-foreground">{s}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-2.5">
            <Btn onClick={() => setAsk(false)}>Never mind</Btn>
            <Btn data="ask-room" onClick={onVote}>
              Start the vote
            </Btn>
          </div>
        </div>
      ) : (
        <div data-person-sheet={w.name}>
          {night && <TheirNight x={night} />}
          <div data-has-said={said.length} className={`${(isOpen || night || bot) && !said.length ? "hidden" : ""} mb-2 rounded-[4px] bg-background px-3.5 py-2.5`}>
            {said.length ? (
              <ul className="flex flex-col gap-1.5">
                {said.slice(-3).map((x, i) => (
                  <li key={i} className="flex items-baseline gap-2.5 text-body leading-snug">
                    <small className="w-[68px] flex-none whitespace-nowrap text-detail text-muted-foreground">{x.when}</small>
                    <span className="min-w-0 [overflow-wrap:anywhere]"><Words>{x.text}</Words></span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-body text-muted-foreground">Hasn&rsquo;t said anything yet</p>
            )}
          </div>
          {bot ? null : host ? (
            <>
              <Act icon={w.hush ? MessageSquare : MessageSquareOff} data="hush" t={w.hush ? "Let them type" : "Stop them typing"} s={w.hush ? "They’re told" : "They’re told, and they can still play"} onClick={onHush} />
              {!w.out && <Act icon={UserMinus} data="remove" red t={`Remove ${w.name}`} s="For the night, unless you say so" onClick={onOut} />}
            </>
          ) : (
            <>
              <Act icon={hidden ? Volume2 : VolumeX} data="hide" t={hidden ? "Unmute" : "Mute"} s={hidden ? "They’re muted for you. They aren’t told" : "You won’t see what they say. They aren’t told"} onClick={onHide} />
              {!isHost && !w.out && !isOpen && <Act icon={Users} data="vote" t="Vote to remove them" s={can.not ?? `It takes ${n} of you, or ${hostName}`} off={!!can.not} onClick={() => setAsk(true)} />}
              {isOpen && <Act icon={Flag} data="report" t={reported ? "Reported" : "Report"} s={reported ? "And muted for you. Enough of these mute them for all" : "Enough reports and they’re muted for everyone"} off={reported} onClick={onReport} />}
            </>
          )}
        </div>
      )}
    </Sheet>
  );
}

/** The room asked about one person: everyone but them, for a minute. Two buttons the same weight; nothing says how it's going. */
export function VoteCard({ v, w, by, host, hostName, left, onSay }: { v: Vote; w: Who; by: string; host: boolean; hostName: string; /** ms. */ left: number; onSay: (out: boolean) => void }) {
  const [mine, setMine] = useState<boolean | null>(null);
  const [ms] = useState(left);
  const btn = (out: boolean, label: string) => (
    <button
      type="button"
      data-ballot={out ? "out" : "keep"}
      aria-pressed={mine === out}
      onClick={() => {
        setMine(out);
        onSay(out);
      }}
      className={`nd-press h-12 min-w-0 flex-1 rounded-[3px] text-row font-bold focus-visible:outline-2 focus-visible:outline-foreground ${mine === out ? "chosen" : "bg-foreground/[.09]"}`}
    >
      {label}
    </button>
  );
  return (
    <Note data="vote" urgent label={`Remove ${w.name}?`}>
      <About id={w.id} t={`Remove ${w.name}?`} s={host ? `${by} asked everyone. You’re the host: what you say settles it` : mine != null ? `You said ${mine ? "remove" : "keep"}. You can still change it` : `${by} asked. It takes ${v.needs} votes, or ${hostName}`} />
      {v.about && <p className="mt-2.5 border-t border-border pt-2.5 text-body leading-snug [overflow-wrap:anywhere]">&ldquo;{inWords(v.about)}&rdquo;</p>}
      <div className="mt-3 flex gap-2">
        {btn(false, "Keep")}
        {btn(true, "Remove")}
      </div>
      <TimeLeft ms={ms} held={false} />
    </Note>
  );
}

export function AskerCard({ a, more, onSay }: { a: Asker; /** Behind this one. */ more: number; onSay: (yes: boolean) => void }) {
  const why = a.why === "back" ? "They were removed tonight, or they’re with somebody who was" : a.why === "many" ? "There are four or more on the same Wi-Fi" : "They typed your letters. New here tonight";
  return (
    <Note data="asks" urgent label={`${a.name} wants to come in`}>
      <FacesContext.Consumer>
        {(faces) => (
          <FacesContext value={new Map([...faces, [a.id, a]])}>
            <About id={a.id} t={`${a.name} wants to come ${a.why === "back" ? "back" : "in"}`} s={more ? `${why}. ${more} more after this` : why} />
          </FacesContext>
        )}
      </FacesContext.Consumer>
      <div className="mt-3 flex gap-2.5">
        <Btn data="let-no" onClick={() => onSay(false)}>
          No
        </Btn>
        <Btn data="let-yes" onClick={() => onSay(true)}>
          Let them in
        </Btn>
      </div>
    </Note>
  );
}

/** The host's two for the room, the same in the lobby and all night: new people, and whether they can type. Neither touches whoever's here. */
export const DOOR = [
  ["yes", "Can join", "They get 200 points and the questions"],
  ["ask", "Ask me first", "You say yes to each one"],
  ["no", "Can’t join", "Anyone who’s been here can still come back"],
] as const;
export function Rules({ door, onDoor, type, onType, children }: { door: "yes" | "ask" | "no"; onDoor: (v: "yes" | "ask" | "no") => void; type: boolean; onType: (v: boolean) => void; children?: ReactNode }) {
  return (
    <div className="divide-y divide-border rounded-[4px] bg-background">
      <div className="px-3 pb-2.5 pt-2.5">
        <b id="new-people" className="type-head block">
          New people
        </b>
        <div role="radiogroup" aria-labelledby="new-people" className="mt-2 grid grid-cols-3 gap-[3px]" data-door-rule={door}>
          {DOOR.map(([id, word]) => (
            <button key={id} type="button" role="radio" aria-checked={door === id} data-rule={id} onClick={() => onDoor(id)} className={`nd-press h-11 rounded-[3px] text-body-small font-bold focus-visible:outline-2 focus-visible:outline-foreground ${door === id ? "chosen" : "bg-foreground/[.06] text-muted-foreground"}`}>
              {word}
            </button>
          ))}
        </div>
        <p className="mt-2 text-body-small text-muted-foreground">{DOOR.find((x) => x[0] === door)![2]}</p>
      </div>
      <Switch id="type" name="New people can type" note={type ? "Everyone can" : "Only whoever was here already"} on={type} onChange={onType} />
      {children}
    </div>
  );
}
/** One switch for the lobby's and half-time's, wherever the host has it. A game played back has no half-time. */
export const TriviaSwitch = ({ on, live, onChange }: { on: boolean; live: boolean; onChange: (v: boolean) => void }) => <Switch id="quiz" name="Trivia" note={!on ? "Off for everyone" : live ? "While you wait, and at halftime. No points" : "While you wait. It stops when you start"} on={on} onChange={onChange} />;
export function Switch({ id, name, on, onChange, note }: { id: string; name: string; on: boolean; onChange: (v: boolean) => void; note: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={on} data-switch={id} onClick={() => onChange(!on)} className="nd-press flex min-h-[60px] w-full items-center gap-3 px-3 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
      <span className="min-w-0 flex-1">
        <b className="type-head block">{name}</b>
        <span className="mt-0.5 block text-body-small text-muted-foreground">{note}</span>
      </span>
      {/* Ink, with a tick: green's a result's (DESIGN.md). */}
      <span aria-hidden className={`relative h-8 w-[52px] flex-none rounded-full transition-colors duration-200 ${on ? "bg-foreground" : "bg-edge/60"}`}>
        <i className={`absolute left-1 top-1 grid size-6 place-items-center rounded-full bg-[#06080c] transition-transform duration-200 ${on ? "translate-x-5" : ""}`}>{on && <Check className="size-4 text-foreground" strokeWidth={3} />}</i>
      </span>
    </button>
  );
}
