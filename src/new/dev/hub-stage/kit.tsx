"use client";

// What the hub stage's three directions share (local development only: docs/design-round/hub-j-shape.md, round 3): a small round face, a
// line of type set to its width, a picture with its figure cut out so a title stands behind them, what changed since you were last here
// (it plays once), asking someone about what they just watched, the page's life, one number, the league's quiet line and the rest.
import { ArrowRight, ArrowUpRight, Check, ChevronDown, ChevronRight, Lock, Play, Send } from "lucide-react";
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { openCouchSheet } from "../../couch/couch-sheets";
import { usePushedPage } from "../../ui/page";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { useStatsPage } from "../../show/stats";
import { useLookOrNull } from "../../show/people-look";
import { NotesBell } from "../../hub/notes";
import { Wordmark } from "../../ui/bars";
import { faceUri } from "../../ui/face-art";
import { Sheet } from "../../ui/sheet";
import { toast } from "../../ui/toast";
import { openWatching } from "../../watching/sheets";
import { anyWon, wonDoor } from "../../won/door";
import { dayOf } from "../../clock";
import type { Person } from "../hub-lab/model";
import { names, type News, type Stage, type Watch } from "./model";
import type { Side, TeamGame } from "./read";

/** The house curve; everything here is a transform or an opacity, and under half a second. */
export const EASE = "cubic-bezier(.16,1,.3,1)";

// ---------- a face: small and round, whatever it is ----------

export function Face({ p, size = 32, ring, live, className = "" }: { p: Person; size?: number; ring?: "you" | "ground" | "none"; live?: boolean; className?: string }) {
  const look = useLookOrNull();
  const pic = look?.picture(p.id) ?? null;
  const seed = look?.face(p.id) ?? null;
  const edge = ring ?? (p.you ? "you" : "ground");
  return (
    <span className={`relative inline-block flex-none ${className}`} style={{ width: size, height: size }} data-face={p.you ? "you" : p.name}>
      {live && <i aria-hidden className="hs-breathe absolute -inset-[5px] rounded-full bg-live/70" />}
      <span
        className="relative block size-full overflow-hidden rounded-full"
        style={{ background: look?.colour(p.id) ?? "#5089c9", boxShadow: edge === "you" ? "0 0 0 2.5px #fff, 0 3px 10px rgba(0,0,0,.45)" : edge === "ground" ? "0 0 0 2px rgba(8,10,16,.9), 0 3px 10px rgba(0,0,0,.35)" : undefined }}
      >
        {(pic || seed) && (
          // eslint-disable-next-line @next/next/no-img-element -- their own small picture, or a drawing the app ships
          <img src={pic ?? faceUri(seed!)} alt="" draggable={false} className={pic ? "size-full object-cover" : "absolute inset-[7%] size-[86%]"} />
        )}
      </span>
    </span>
  );
}

export function Faces({ who, size = 28, max = 4, live, count = true }: { who: Person[]; size?: number; max?: number; live?: boolean; /** "+3" after them; off where the words beside them count. */ count?: boolean }) {
  const shown = who.slice(0, who.length > max && count ? max - 1 : max);
  return (
    <span className="flex items-center">
      {shown.map((p, i) => (
        <Face key={p.id} p={p} size={size} live={live} className={i ? "-ml-2" : ""} />
      ))}
      {count && who.length > shown.length && <span className="type-num ml-1.5 text-num-row">+{who.length - shown.length}</span>}
    </span>
  );
}

// ---------- type set to its width ----------

/** One line, as large as its box is wide (never past `max`): a name that owns the screen, whole at any length. */
export function Fit({ children, max = 140, className = "", style }: { children: string; max?: number; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLSpanElement>(null);
  // Before it's measured (the first paint on the server): a guess from its letters, close enough not to jump.
  const guess = Math.min(max, 358 / (children.length * 0.47));
  useLayoutEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    const fit = () => {
      el.style.fontSize = "100px";
      const w = el.getBoundingClientRect().width / (el.getBoundingClientRect().height / el.offsetHeight || 1);
      el.style.fontSize = `${Math.min(max, Math.floor((98 * box.clientWidth) / w))}px`;
    };
    fit();
    let on = true;
    void document.fonts?.ready.then(() => on && fit());
    // The condensed italic can land after everything else is ready.
    document.fonts?.addEventListener("loadingdone", fit);
    return () => {
      on = false;
      document.fonts?.removeEventListener("loadingdone", fit);
    };
  }, [children, max]);
  return (
    <span ref={ref} className={`inline-block whitespace-nowrap ${className}`} style={{ fontSize: guess, ...style }}>
      {children}
    </span>
  );
}

/** A show's name in one line or two, its "The" small above: "THE / TRAITORS", "AMAZING / RACE". */
export function nameLines(name: string): { the: string | null; lines: string[] } {
  const the = /^The /.test(name) ? "The" : null;
  const rest = the ? name.slice(4) : name;
  if (rest.length <= 11 || !rest.includes(" ")) return { the, lines: [rest] };
  const words = rest.split(" ");
  let best = [rest];
  let score = Infinity;
  for (let i = 1; i < words.length; i++) {
    const l = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const s = Math.max(...l.map((x) => x.length));
    if (s < score) [best, score] = [l, s];
  }
  return { the, lines: best };
}

// ---------- a picture and the person cut out of it ----------

const src = (u: string | null) => u?.split("#")[0] ?? null;
/** A picture's smallest file: its light and its colour, never itself. */
export const small = (u: string) => src(u)!.replace(/\/w\d+\//, "/w92/");

/** Where a 16:9 backdrop sits in a w by h box so its figure stands at `at` across it: both layers share it. */
function placed(w: Watch, H: number, at: number, zoom: number, y: number) {
  const ih = H * zoom;
  const iw = (ih * 16) / 9;
  const x = w.cut?.x ?? 0.5;
  // Percent of the column, so it holds on a narrower phone.
  const left = Math.min(0, Math.max(390 - iw, at * 390 - x * iw));
  return { position: "absolute", height: ih, width: iw, left, top: y, maxWidth: "none" } as const;
}

/** A show's picture filling a box, `children` (its title) behind the figure when it has one. The picture drifts slower than the figure
 *  as the page scrolls (stage.css), so the two read as near and far. */
export function Scene({ w, h, at = 0.5, zoom = 1, y = 0, children, className = "", layer = "", near = "", shade = "", art = true }: { near?: string; w: Watch; h: number; at?: number; zoom?: number; y?: number; children?: ReactNode; className?: string; /** On each picture layer alone (a fade at its edges), never on the title between them. */ layer?: string; /** Over the far picture, under the title. */ shade?: string; /** Carries the picture into the show (tune-in.tsx finds it by this). */ art?: boolean }) {
  const box = placed(w, h, at, zoom, y);
  const cut = w.cut && !w.cut.crowd ? w.cut : null;
  return (
    <span className={`absolute inset-0 block overflow-hidden ${className}`}>
      <span className={`hs-far absolute inset-0 block ${layer}`}>
        {w.s.art ? (
          <>
            {/* The whole picture, which the tune in carries into the show; over it, the same without its figure, who stands nearer. */}
            {/* eslint-disable-next-line @next/next/no-img-element -- the show's own art, any host */}
            <img src={src(w.s.art)!} alt="" draggable={false} style={box} {...(art ? { "data-art": w.id } : {})} />
            {/* eslint-disable-next-line @next/next/no-img-element -- the same, the figure filled in */}
            {cut && <img src={cut.far} alt="" draggable={false} style={box} />}
          </>
        ) : (
          <span className="absolute inset-0 bg-[linear-gradient(135deg,#1a2030,#080a10)]" data-art={w.id} />
        )}
      </span>
      {shade && <span aria-hidden className={`absolute inset-0 ${shade}`} />}
      {children}
      {cut && (
        <span className={`hs-near pointer-events-none absolute inset-0 block ${layer} ${near}`} aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element -- the same art, its figure alone */}
          <img src={cut.src} alt="" draggable={false} style={box} />
        </span>
      )}
    </span>
  );
}

// ---------- what changed since you were last here ----------

interface Kept {
  at: number;
  marks: Record<string, number>;
  out: Record<string, number>;
  todo: { key: string; title: string; game: string | null }[];
}
export interface Since {
  /** 0 as you left it, 1 as it is now: the page paints the first and moves to the second, once. */
  step: 0 | 1;
  /** Where someone stood then; null when they haven't moved (or you'd never seen them). */
  from: (person: string, watch: string) => number | null;
  /** An episode came out since. */
  arrived: (watch: string) => boolean;
  /** A move you made since: it leaves. */
  done: { title: string; game: string | null } | null;
}
const SinceContext = createContext<Since>({ step: 1, from: () => null, arrived: () => false, done: null });
export const useSince = () => useContext(SinceContext);

const KEY = "hub-stage";
const readKept = (id: string): Kept | null => {
  try {
    return JSON.parse(localStorage.getItem(`${KEY}:${id}`) ?? "null");
  } catch {
    return null;
  }
};

export function SinceProvider({ st, mode, children }: { st: Stage; mode: "replay" | "settled" | "seen" | null; children: ReactNode }) {
  const [before] = useState<Kept | null>(() => {
    if (typeof window === "undefined" || mode === "settled") return null;
    if (mode !== "replay") return readKept(st.you.id);
    // The recordings': you were last here this morning, before the newest of them moved and the newest episode came out.
    const n = st.hot;
    const all = [...st.mine, ...st.finished, ...st.theirs];
    return {
      at: st.at - 10 * 3_600_000,
      marks: Object.fromEntries(all.flatMap((w) => w.who.map((x) => [`${x.p.id}|${w.id}`, n && x.p.id === n.p.id && w.id === n.w.id ? x.n - 1 : x.n]))),
      out: Object.fromEntries(all.map((w) => [w.id, w.fresh ? w.out - 1 : w.out])),
      todo: [],
    };
  });
  const [step, setStep] = useState<0 | 1>(before ? 0 : 1);
  useEffect(() => {
    if (!before) return;
    const t = setTimeout(() => setStep(1), 420);
    return () => clearTimeout(t);
  }, [before]);
  const now = JSON.stringify({
    at: st.at,
    marks: Object.fromEntries([...st.mine, ...st.finished, ...st.theirs].flatMap((w) => w.who.map((x) => [`${x.p.id}|${w.id}`, x.n]))),
    out: Object.fromEntries([...st.mine, ...st.finished, ...st.theirs].map((w) => [w.id, w.out])),
    todo: st.todo.map((t) => ({ key: t.key, title: t.title, game: t.kind === "move" ? t.game : null })),
  } satisfies Kept);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(`${KEY}:${st.you.id}`, now);
      } catch {}
    }, 1600);
    return () => clearTimeout(t);
  }, [now, st.you.id]);
  const keys = st.todo.map((t) => t.key).join();
  const value = useMemo<Since>(() => {
    const gone = before?.todo.find((t) => t.game && !keys.split(",").includes(t.key)) ?? null;
    return {
      step,
      from: (p, w) => {
        const n = before?.marks[`${p}|${w}`];
        return n == null ? null : n;
      },
      arrived: (w) => {
        const all = [...st.mine, ...st.finished, ...st.theirs];
        const o = before?.out[w];
        return o != null && o < (all.find((x) => x.id === w)?.out ?? 0);
      },
      done: gone ? { title: gone.title, game: gone.game } : null,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, before, keys]);
  return <SinceContext.Provider value={value}>{children}</SinceContext.Provider>;
}

/** A face at its place now, which it steps to from where it was, `dx` px back, once: up, over and down onto the next number, with a
 *  ring going out from where it lands. */
export function Steps({ dx, children }: { dx: number; children: ReactNode }) {
  const { step } = useSince();
  if (!dx) return <span className="block">{children}</span>;
  return (
    <span className="relative block" style={{ "--hs-from": `${dx}px` } as CSSProperties}>
      {step === 1 && <i aria-hidden className="hs-land absolute inset-0 rounded-full border-2 border-white" />}
      <span className={`relative block ${step === 1 ? "hs-step" : "hs-before"}`}>{children}</span>
    </span>
  );
}

/** Words that come in with the news, after the face has moved. */
export function Arrives({ on = true, delay = 260, children, className = "" }: { on?: boolean; delay?: number; children: ReactNode; className?: string }) {
  const { step } = useSince();
  const wait = on && step === 0;
  return (
    <span className={`hs-t block ${className}`} style={{ opacity: wait ? 0 : 1, transform: wait ? "translateY(10px)" : "none", transition: `opacity .3s ease ${delay}ms, transform .42s ${EASE} ${delay}ms` }}>
      {children}
    </span>
  );
}

// ---------- the top, over the picture ----------

export function Top({ st, onProfile, onStart, yellow }: { st: Stage; onProfile: () => void; onStart: () => void; /** The page has its yellow already; else a move that's due wears it here, on every channel. */ yellow: boolean }) {
  return (
    <header className="dark absolute inset-x-0 top-0 z-20 flex items-center justify-between bg-[linear-gradient(180deg,rgba(6,8,12,.78),rgba(6,8,12,.62)_58%,transparent)] px-4 pb-6 pt-[calc(12px+env(safe-area-inset-top,0px))] text-white">
      <span className="min-w-0">
        <span className="block origin-left scale-[0.8]">
          <Wordmark />
        </span>
        <button type="button" data-hub-couch={st.m.couch.name} onClick={() => openCouchSheet({ kind: "switch" })} className="relative -mb-1 flex h-6 max-w-[190px] items-center gap-0.5 text-detail font-semibold text-white/90 before:absolute before:-inset-y-2.5 before:inset-x-0 before:content-['']">
          <span className="truncate">{st.m.couch.name}</span>
          <ChevronDown className="size-4 flex-none" aria-hidden />
        </button>
      </span>
      <span className="flex flex-none items-center gap-0.5">
        <button type="button" data-top-start onClick={onStart} className="nd-press flex h-11 items-center px-1">
          <span className="flex h-9 items-center gap-1.5 rounded-[3px] bg-white/[.17] px-3 text-row font-bold">
            Games
            {st.m.moves.length > 0 && <span className={`type-num grid h-[19px] min-w-[19px] place-items-center rounded-full px-1 text-detail text-[#0b0e15] ${yellow ? "bg-white" : "bg-chyron"}`}>{st.m.moves.length}</span>}
          </span>
        </button>
        <NotesBell />
        <button type="button" onClick={onProfile} aria-label="Your profile" className="nd-press grid size-11 place-items-center">
          <Face p={st.you} size={34} ring="none" />
        </button>
      </span>
    </header>
  );
}

// ---------- asking someone about it ----------

const AskContext = createContext<(n: News) => void>(() => {});
export const useAsk = () => useContext(AskContext);

const SEEN = ["What did you think?", "Did you see that coming?", "Tell me everything"];
const NEW = ["Is it good?", "Should I start it?", "What's it about?"];

export function AskHost({ children }: { children: ReactNode }) {
  const [n, setN] = useState<News | null>(null);
  const [open, setOpen] = useState(false);
  const ask = (x: News) => {
    setN(x);
    setOpen(true);
  };
  return (
    <AskContext.Provider value={ask}>
      {children}
      <Sheet open={open} onOpenChange={setOpen} title={n ? `Ask ${n.p.name}` : ""} subtitle={n ? `${n.w.s.name}, Episode ${n.n}` : ""}>
        {n && <AskBody key={n.key} n={n} close={() => setOpen(false)} />}
      </Sheet>
    </AskContext.Provider>
  );
}

/** The question is already written; Send sends it to the show's chat, on that episode, so nobody behind it reads the answer. */
function AskBody({ n, close }: { n: News; close: () => void }) {
  const starts = n.w.yours ? SEEN : NEW;
  const [text, setText] = useState(starts[0]);
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {starts.map((x) => (
          <button key={x} type="button" aria-pressed={x === text} onClick={() => setText(x)} className={`nd-press min-h-11 rounded-full px-4 text-row font-semibold ${x === text ? "bg-foreground/20 shadow-[inset_0_0_0_1.5px_var(--foreground)]" : "bg-foreground/[.08]"}`}>
            {x}
          </button>
        ))}
      </div>
      <div className="mt-4 flex items-end gap-2">
        <textarea value={text} rows={1} onChange={(e) => setText(e.target.value)} aria-label={`Your question for ${n.p.name}`} className="min-h-12 min-w-0 flex-1 resize-none rounded-[3px] border border-input bg-background px-3 py-3 text-body outline-0 focus:border-chyron-line" />
        <button
          type="button"
          data-ask-send
          disabled={!text.trim()}
          onClick={() => {
            close();
            toast(`Sent to ${n.p.name}`);
          }}
          className="nd-press flex h-12 flex-none items-center gap-2 rounded-[3px] bg-chyron px-5 text-row font-bold text-chyron-foreground"
        >
          Send
          <Send className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

/** The one way from someone's news into talking: ask them, or, where they're past you, catch up. */
export function AskButton({ n, className = "", solid }: { n: News; className?: string; solid?: boolean }) {
  const ask = useAsk();
  const cls = `nd-press relative z-10 flex h-11 flex-none items-center gap-1.5 rounded-full px-4 text-row font-bold ${solid ? "bg-foreground text-background" : "bg-white/[.18] text-white"} ${className}`;
  return n.open ? (
    <button type="button" data-ask={n.p.name} onClick={() => ask(n)} className={cls}>
      Ask {n.p.name}
    </button>
  ) : (
    <NavLink href={paths.watch(n.w.id, n.w.s.mine! + 1)} data-catch-up className={cls}>
      <Play className="size-4 fill-current" aria-hidden />
      Catch up
    </NavLink>
  );
}

// ---------- the page's life ----------

/** What the others are up to past the first thing: the faces they pulled at the last one you've both seen, what they said about it, who
 *  you could ask something, and what waits for you further on (whose, never what). `tint`: the ground it stands on. */
export function Life({ st, skip = [], title = "On the couch" }: { st: Stage; skip?: string[]; title?: string }) {
  const friend = (id: string) => st.m.friends.find((p) => p.id === id);
  const bits = st.m.extra.bits.filter((b) => friend(b.userId) && !friend(b.userId)!.hidden);
  const said = bits.filter((b) => b.text).filter((b, i, a) => a.findIndex((x) => x.userId === b.userId) === i).slice(0, 2);
  const mineAt = (b: { seasonId: string; episode: number }) => Number(b.episode === st.m.show(b.seasonId)?.mine);
  const gif = bits.filter((b) => b.gif).sort((a, b) => mineAt(b) - mineAt(a))[0];
  const pair = gif ? bits.filter((b) => b.gif && b.seasonId === gif.seasonId && b.episode === gif.episode).slice(0, 2) : [];
  // People you could ask: one each, nothing you'd have to catch up for first (the show itself says that).
  const news = st.news.filter((n) => !skip.includes(n.key) && n.open).filter((n, i, a) => a.findIndex((x) => x.p.id === n.p.id) === i).slice(0, 2);
  // One each, by the first that opens.
  const sealed = st.m.extra.sealed
    .filter((x) => friend(x.userId))
    .sort((a, b) => a.episode - (st.m.show(a.seasonId)?.mine ?? 0) - (b.episode - (st.m.show(b.seasonId)?.mine ?? 0)))
    .filter((x, i, a) => a.findIndex((y) => y.userId === x.userId) === i)
    .slice(0, 2);
  if (!news.length && !said.length && !pair.length && !sealed.length) return null;
  const show = gif ? st.m.show(gif.seasonId)! : null;
  return (
    <section data-life className="pt-14">
      <div className="flex items-baseline justify-between px-4">
        <h2 className="type-section hs-34">{title}</h2>
        {show && (
          <NavLink href={paths.show(show.seasonId, "chat")} className="nd-press -my-2 flex h-11 items-center text-body-small font-bold">
            Open chat
          </NavLink>
        )}
      </div>
      {pair.length > 0 && show && (
        <NavLink href={paths.show(show.seasonId, "episodes")} data-gifs className="nd-press mt-4 block">
          <span className={`grid gap-1 ${pair.length > 1 ? "grid-cols-2" : ""}`}>
            {pair.map((b) => (
              <span key={b.userId} className="relative block h-[196px] overflow-hidden bg-card">
                {/* eslint-disable-next-line @next/next/no-img-element -- a GIF from the GIF service's own hosts */}
                <img src={b.gif!.url} alt={b.gif!.title} className="size-full object-cover" />
                <span className="absolute bottom-2.5 left-3">
                  <Face p={friend(b.userId)!} size={36} />
                </span>
              </span>
            ))}
          </span>
          <span className="mt-3 block px-4 text-row font-semibold">
            {names(pair.map((b) => friend(b.userId)!))} <span className="font-normal text-muted-foreground">on {show.name}, Episode {gif!.episode}</span>
          </span>
        </NavLink>
      )}
      {said.map((b, i) => {
        const p = friend(b.userId)!;
        const s = st.m.show(b.seasonId)!;
        return (
          <NavLink key={i} href={paths.show(s.seasonId, "chat")} data-said={p.name} className="nd-press mt-7 flex items-start gap-3.5 px-4">
            <Face p={p} size={40} ring="none" className="mt-0.5" />
            <span className="min-w-0">
              <span className="block hs-quote text-pretty">{b.text}</span>
              <span className="mt-1.5 block text-body-small text-muted-foreground">
                {p.name}, {s.name}, Episode {b.episode}
              </span>
            </span>
          </NavLink>
        );
      })}
      {(news.length > 0 || sealed.length > 0) && (
        <div className="mt-7">
          {news.map((n) => (
            <Moved key={n.key} n={n} />
          ))}
          {sealed.map((x, i) => {
            const p = friend(x.userId)!;
            const s = st.m.show(x.seasonId)!;
            return (
              <NavLink key={i} href={paths.watch(s.seasonId, (s.mine ?? 0) + 1)} data-sealed className="nd-press flex min-h-[72px] items-center gap-3.5 px-4 py-2">
                <span className="relative flex-none">
                  <Face p={p} size={40} ring="none" />
                  <span className="absolute -bottom-1 -right-1.5 grid size-[22px] place-items-center rounded-full bg-foreground text-background">
                    <Lock className="size-3" strokeWidth={2.75} aria-hidden />
                  </span>
                </span>
                <span className="min-w-0 flex-1 text-row leading-snug">
                  <b className="font-bold">{p.name}</b> left you something
                  <small className="mt-0.5 block text-detail text-muted-foreground">
                    Opens at {s.name}, Episode {x.episode}
                  </small>
                </span>
                <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
              </NavLink>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** Someone watching something this minute, on nothing of yours: a person and what they're on, never a score. */
export function NowLine({ st, x, className = "" }: { st: Stage; x: Stage["now"][number]; className?: string }) {
  return (
    <button type="button" data-now={x.p.name} onClick={() => openCouchSheet({ kind: "person", couchId: st.m.couch.id, userId: x.p.id })} className={`nd-press flex min-h-14 w-full items-center gap-3.5 px-4 text-left ${className}`}>
      <Face p={x.p} size={40} live ring="none" />
      <span className="min-w-0 flex-1 text-body leading-snug">
        <b className="font-bold">{x.p.name}</b>&rsquo;s watching {x.what}
      </span>
      <span className="flex items-center gap-1.5 text-detail font-bold text-live">
        <i aria-hidden className="hs-blink size-2 rounded-full bg-live" />
        Now
      </span>
    </button>
  );
}

/** Friends already on a show you follow, ahead of it or in it: who, on what, and the way in. */
export function HereLine({ st, className = "" }: { st: Stage; className?: string }) {
  const x = st.now.find((y) => y.w);
  if (!x?.w) return null;
  const who = st.now.filter((y) => y.w?.id === x.w!.id).map((y) => y.p);
  return (
    <div data-here className={`flex min-h-[60px] items-center gap-3 px-4 ${className}`}>
      <Faces who={who} size={38} live />
      <span className="min-w-0 flex-1">
        <b className="block text-row font-bold leading-snug">
          {names(who)} {who.length > 1 ? "are" : "is"} in
        </b>
        <span className="block text-body-small text-white/80">{x.what}</span>
      </span>
      <NavLink href={paths.watch(x.w.id, x.n)} data-join className="nd-press relative z-10 flex h-11 flex-none items-center rounded-full bg-white/[.18] px-4 text-row font-bold">
        Join
      </NavLink>
    </div>
  );
}

/** The seasons you've all finished: small, together, and still a tap away. */
export function Shelf({ st, className = "" }: { st: Stage; className?: string }) {
  if (!st.finished.length) return null;
  return (
    <section data-shelf className={`px-4 ${className}`}>
      <h2 className="type-section hs-24">Finished</h2>
      <div className="mt-3 flex flex-wrap gap-4">
        {st.finished.map((w) => (
          <NavLink key={w.id} href={paths.show(w.id)} channel data-art-scope className="nd-press w-[78px]">
            <span className="block h-[110px] overflow-hidden rounded-[4px] bg-card">
              {w.poster && (
                // eslint-disable-next-line @next/next/no-img-element -- the season's own poster
                <img src={src(w.poster)!.replace("/w500/", "/w342/")} alt="" data-art={w.id} draggable={false} className="size-full object-cover" />
              )}
            </span>
            <span className="mt-1.5 block text-detail font-semibold leading-tight">{w.s.full}</span>
          </NavLink>
        ))}
      </div>
    </section>
  );
}

function Moved({ n }: { n: News }) {
  return (
    <div data-moved={n.p.name} className="flex min-h-[68px] items-center gap-3.5 px-4 py-2">
      <Face p={n.p} size={40} ring="none" />
      <NavLink href={paths.show(n.w.id)} className="nd-press min-w-0 flex-1">
        <span className="block text-row leading-snug">
          <b className="font-bold">{n.p.name}</b> watched {n.w.s.name}, Episode {n.n}
        </span>
        <small className="mt-0.5 block text-detail text-muted-foreground">
          {n.ago.charAt(0).toUpperCase() + n.ago.slice(1)}
        </small>
      </NavLink>
      <AskButton n={n} className="!bg-foreground/10 !px-3.5 !text-body-small !text-foreground" />
    </div>
  );
}

// ---------- one number ----------

/** A number that surprises (read.ts surprise), larger than anything else down here, with whose it is standing in it. No surprise, no number. */
export function BigNumber({ st, tint }: { st: Stage; tint?: string }) {
  const page = useStatsPage();
  const s = st.extra.surprise;
  if (!s) return null;
  const show = st.m.show(s.seasonId)!;
  const photo = s.photo ? (/^(https?:|\/)/.test(s.photo) ? s.photo.replace("/w185/", "/w500/") : `/${s.photo}`) : null;
  return (
    <button type="button" data-stat={s.key} aria-label={`${s.name}: ${s.who}, ${s.n}`} onClick={() => page.openAt(s.key, s.seasonId)} className="dark nd-press relative isolate mt-14 block h-[330px] w-full overflow-hidden text-left text-foreground" style={{ background: tint ?? "var(--background)" }}>
      <span aria-hidden className="type-score absolute -left-1 top-3 -z-[2] hs-250 leading-[.78] tracking-[-.06em] text-foreground">
        {s.n}
      </span>
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element -- the season's own cast photo
        <img src={photo} alt={s.who} className="absolute bottom-0 right-0 -z-[1] h-[300px] w-[230px] object-cover object-[50%_12%] [mask-image:linear-gradient(90deg,transparent,#000_34%),linear-gradient(0deg,transparent_4%,#000_40%)] [mask-composite:intersect]" />
      )}
      <span className="absolute inset-x-0 bottom-0 block bg-[linear-gradient(0deg,rgba(8,10,16,.92)_30%,transparent)] px-4 pb-4 pt-20">
        <b className="block max-w-[300px] hs-lead text-balance">{s.name}</b>
        <span className="mt-1.5 flex items-center gap-1 text-body-small text-white/80">
          {s.who}, {show.name}. {s.why}
          <ChevronRight className="size-4 flex-none" aria-hidden />
        </span>
      </span>
    </button>
  );
}

// ---------- the league, one quiet piece ----------

const daySaid = (g: TeamGame) => `${new Date(g.at).toLocaleDateString("en-US", { weekday: "long" })}`;

/** The rest of your team's league: one line that says it's there. While games are on it stands two rows taller, small scores and all,
 *  and goes back to a line after. */
export function League({ st, held, className = "" }: { st: Stage; /** Its scores are hidden, as every score is unless you've asked. */ held: boolean; className?: string }) {
  const l = st.team?.league;
  if (!l) return null;
  const on = l.games.filter((g) => g.state === "in");
  const next = l.games.find((g) => g.state === "pre");
  const line = on.length ? `${on.length} more on now` : next ? `${l.games.filter((g) => g.state === "pre").length} more games, from ${daySaid(next)}` : "That's the week";
  return (
    <section data-league className={`border-y border-border px-4 ${className}`}>
      <NavLink href={paths.league("football/nfl")} className="nd-press flex min-h-[52px] items-center gap-3">
        <b className="type-caption text-body">
          {l.name} Week {l.week}
        </b>
        <span className="min-w-0 flex-1 truncate text-right text-body-small text-foreground/80">{line}</span>
        <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
      </NavLink>
      {on.length > 0 && !held && (
        <div data-league-on className="grid grid-cols-3 gap-x-5 gap-y-3 pb-4 pt-1">
          {on.map((g) => (
            <NavLink key={g.id} href={paths.league("football/nfl")} className="nd-press block">
              {[g.away, g.home].map((x, i) => {
                const other = i ? g.away : g.home;
                return (
                  <span key={x.id} className={`flex min-h-[22px] items-center gap-1.5 text-body-small leading-[1.45] ${(x.score ?? 0) < (other.score ?? 0) ? "text-muted-foreground" : "font-bold"}`}>
                    <Logo t={x} size={16} />
                    <span className="flex-1">{x.abbr}</span>
                    <span className="type-num text-num-row">{x.score}</span>
                  </span>
                );
              })}
            </NavLink>
          ))}
        </div>
      )}
    </section>
  );
}

export function Logo({ t, size, className = "", style }: { t: Side; size: number; className?: string; style?: CSSProperties }) {
  // eslint-disable-next-line @next/next/no-img-element -- the couch's own picture for the team (here, the real mark, local only)
  return <img src={t.logo.replace("/500/", size > 60 ? "/500-dark/" : "/500/")} alt="" draggable={false} className={`pointer-events-none max-w-none select-none object-contain ${className}`} style={{ width: size, height: size, ...style }} />;
}

// ---------- the rest of the hub ----------

function Line({ k, title, line, onClick }: { k: string; title: string; line: string; onClick: () => void }) {
  return (
    <button type="button" data-way={k} onClick={onClick} className="nd-press flex min-h-[60px] w-full items-center gap-4 border-t border-border text-left first:border-t-0">
      <b className="type-caption flex-none hs-lead">{title}</b>
      <span className="min-w-0 flex-1 text-right text-body-small leading-snug text-muted-foreground">{line}</span>
      <ArrowUpRight className="size-[18px] flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}
function PageLine({ k, title, line }: { k: string; title: string; line: string }) {
  const page = usePushedPage(k);
  return <Line k={k} title={title} line={line} onClick={() => page.show()} />;
}

/** Each of the hub's own pages with what's in it now. Games has a place of its own, one tap from the top of every page. */
export function Rest({ st }: { st: Stage }) {
  const m = st.m;
  const r = m.hub?.rankings;
  const top = r ? (r.year ?? r.all)[0] : null;
  const next = [...m.shows].filter((s) => s.next?.at && s.next.at > m.now && s.next.at < m.now + 7 * 86_400_000).sort((a, b) => a.next!.at! - b.next!.at!).slice(0, 2);
  return (
    <section data-rest className="px-4 pb-10 pt-12">
      <h2 className="type-section hs-30">More</h2>
      <div className="mt-2">
        <PageLine k="guide" title="TV guide" line={next.length ? next.map((s) => `${s.name} ${dayOf(s.next!.at!)}`).join(", ") : "Nothing this week"} />
        <Line k="add" title="Add a show" line="Or a team" onClick={() => openWatching({ kind: "add" })} />
        {r && <PageLine k="rankings" title="Couch points" line={top ? `${top.userId === st.you.id ? "You lead" : `${top.name} leads`} with ${top.total}` : "Nobody has any yet"} />}
        <PageLine k="previously" title="The story so far" line="Up to where you are" />
        <PageLine k="numbers" title="Every stat" line={`${m.stats.length} ${m.stats.length === 1 ? "show" : "shows"}`} />
        {anyWon(m.hub) && <PageLine k="won" title="Who’s won" line={wonDoor(m.hub, st.you.id) ?? ""} />}
      </div>
    </section>
  );
}

/** A new couch's first steps: what makes the page fill up. Gone once there's a second show and a game. */
export function GetStarted({ st, onStart }: { st: Stage; onStart: () => void }) {
  if (st.mine.length + st.finished.length > 1 || st.m.games.length) return null;
  const steps = [
    { k: "add", title: "Add what you watch", line: "A show or a team", go: () => openWatching({ kind: "add" }) },
    { k: "invite", title: "Invite someone", line: "They see where you are, you see them", go: () => openCouchSheet({ kind: "invite", couchId: st.m.couch.id }) },
    { k: "game", title: "Make it a game", line: `Something to play on ${st.mine[0]?.s.name ?? "a show"}`, go: onStart },
  ];
  return (
    <section data-get-started className="px-4 pt-12">
      <h2 className="type-section hs-34">Start here</h2>
      <div className="mt-2">
        {steps.map((s) => (
          <button key={s.k} type="button" onClick={s.go} className="nd-press flex min-h-[68px] w-full items-center gap-4 border-t border-border text-left first:border-t-0">
            <span className="min-w-0 flex-1">
              <b className="block text-body font-bold">{s.title}</b>
              <span className="block text-body-small text-muted-foreground">{s.line}</span>
            </span>
            <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
          </button>
        ))}
      </div>
    </section>
  );
}

/** What you just did, said as it goes. */
export function DoneMark({ title }: { title: string }) {
  return (
    <span className="flex items-center gap-3 text-body font-bold">
      <span className="grid size-8 flex-none place-items-center rounded-full bg-good text-good-foreground">
        <Check className="size-5" strokeWidth={3} aria-hidden />
      </span>
      {title.replace(/^Set your lineup$/, "Your lineup is set").replace(/^Pick .*$/, "Your pick is in").replace(/^Watch (.*)$/, "$1 watched")}
    </span>
  );
}

export { ArrowRight };
