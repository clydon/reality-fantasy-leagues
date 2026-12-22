"use client";

// Channels, the user's pick for the hub (2026-12-22; docs/design-round/hub-channels.md): one thing I watch fills the phone, and the row of
// posters under it changes the channel, by a tap or by sliding a thumb along it. The page is always the same five lines, and what's true
// of the show fills them: what it says (one state), where everyone is on it, one thing to do, the newest thing anyone did or said, and
// the row. Its light is the channel's own (pass A's Lit): the picture's colours fall down the page, and in the row what has something for
// me is lit and the rest stands by.
import { ChevronRight, History, Lock, Mail, Plus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { colourField } from "../../sports/team-field";
import { NavLink, useNav } from "../../nav";
import { paths } from "../../routes";
import { openCouchSheet } from "../../couch/couch-sheets";
import { usePushedPage } from "../../ui/page";
import { openWatching } from "../../watching/sheets";
import { ordinal } from "../../games";
import { AskButton, BigNumber, DoneMark, EASE, Face, Faces, Fit, GetStarted, League, Life, Logo, Rest, Scene, Steps, nameLines, small, useSince } from "./kit";
import { channelsOf, names, type Chan, type News, type Stage, type Watch } from "./model";
import { Fields, Flash, LiveDot, Roll, useLiveGame, versus } from "./game";
import { Everyone, useNote, useShelf, useWho } from "./sheets";

/** The channel last on, while the app's open: gone with it. */
let left: string | null = null;

const H = 640;
/** Say I've seen an episode, from here: my face steps along the line. */
export type Seen = (seasonId: string, n: number) => void;

export function Channels({ st, onStart, start, onYellow, onSeen }: { st: Stage; onStart: () => void; /** The lab's: a channel's name to open on. */ start?: string | null; /** Whether this channel wears the screen's yellow; where it doesn't and a move is due, Games does. */ onYellow: (on: boolean) => void; onSeen: Seen }) {
  const chans = useMemo(() => channelsOf(st), [st]);
  const asked = start ? chans.findIndex((c) => `${c.name}`.toLowerCase().includes(start.toLowerCase())) : -1;
  // Back from a show lands on the channel I left by; opened afresh, on what can't wait.
  const [sel, setSel] = useState(() => ({ i: Math.max(0, asked >= 0 ? asked : chans.findIndex((x) => x.id === left)), dir: 0 }));
  const i = Math.min(sel.i, chans.length - 1);
  const c = chans[i];
  useEffect(() => {
    left = c?.id ?? null;
  }, [c?.id]);
  const router = useNav();
  const yellow = !!c && (c.live || (c.kind === "show" && c.act?.kind === "move"));
  useEffect(() => onYellow(yellow), [yellow, onYellow]);
  const go = useCallback((n: number) => setSel((s) => (s.i === n ? s : { i: n, dir: n > s.i ? 1 : -1 })), []);
  if (!c) return null;
  return (
    <div data-direction="channels">
      <section data-page className="dark relative isolate flex h-[calc(100svh-46px)] min-h-[600px] flex-col justify-end text-white">
        <Light c={c} moved={sel.dir !== 0} />
        {/* The channel either side stands ready, so the next one is there the moment it's asked for. */}
        <div className="absolute inset-x-0 top-0 -z-10 h-[640px] overflow-hidden [mask-image:linear-gradient(180deg,#000_52%,transparent_92%)]">
          {chans.map((x, n) => (Math.abs(n - i) <= 1 ? <Picture key={x.id} st={st} c={x} on={n === i} dir={sel.dir} /> : null))}
        </div>
        <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,transparent_30%,rgba(6,8,12,.5)_52%,rgba(6,8,12,.7)_70%,rgba(6,8,12,.46)_100%)]" />
        {c.kind === "team" && <Flash g={st.team!.mine} className="top-[250px] h-[96px]" />}
        <Door c={c} />
        <div key={c.id} data-channel={c.name} className={`pointer-events-none relative [&_a]:pointer-events-auto [&_button]:pointer-events-auto ${sel.dir ? "hs-in" : ""}`} style={{ "--hs-dx": `${sel.dir * 26}px` } as CSSProperties}>
          <div className="px-4">{c.kind === "team" ? <TeamSays st={st} /> : <Says st={st} c={c} w={c.w} onSeen={onSeen} />}</div>
          <Living st={st} c={c} first={i === 0} go={go} chans={chans} />
        </div>
        {/* The poster that's lit already: a second tap goes in. */}
        <Row st={st} chans={chans} i={i} go={(n) => (n === i ? router.push(c.kind === "team" ? paths.matchup("football/nfl", c.game) : paths.show(c.w.id)) : go(n))} />
      </section>
      {/* The page under the picture: the light still falls on it at night, and by day it's paper. */}
      <div className="relative bg-background dark:bg-transparent">
        <LeagueLine st={st} />
        <Everyone st={st} />
        <Life st={st} skip={st.hot ? [st.hot.key] : []} />
        <GetStarted st={st} onStart={onStart} />
        <BigNumber st={st} />
        <Rest st={st} />
      </div>
    </div>
  );
}

function LeagueLine({ st }: { st: Stage }) {
  return <League st={st} held={useLiveGame().held} />;
}

// ---------- the light and the picture ----------

/** What the channel throws on the room: its own picture, a few pixels of it, grown until it's only light. */
function Light({ c, moved }: { c: Chan; moved: boolean }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-x-0 -bottom-[340px] top-[240px] -z-20 block overflow-hidden bg-[#06080c] [mask-image:linear-gradient(180deg,#000_60%,transparent)]">
      <span key={c.id} className={`absolute inset-0 block ${moved ? "hs-fade" : ""}`}>
        {c.kind === "team" ? (
          <span className="absolute inset-0 block opacity-70" style={{ background: `radial-gradient(120% 70% at 20% 30%, ${colourField(c.away, "lit")}, transparent 70%), radial-gradient(120% 70% at 90% 40%, ${colourField(c.home, "lit")}, transparent 70%)` }} />
        ) : (
          !c.w.poster ? (
            <span className="absolute inset-0 block opacity-70" style={{ background: plain(c.w.id) }} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- the season's own poster, its smallest file
            <img src={small(c.w.poster)} alt="" className="absolute -inset-10 h-[calc(100%+80px)] w-[calc(100%+80px)] max-w-none object-cover opacity-75 blur-[34px] brightness-[1.15] saturate-[1.7]" />
          )
        )}
      </span>
      {/* Under the page's end the room goes dark again, at the same depth the picture's shade leaves off. */}
      <span className="absolute inset-x-0 bottom-0 block h-[340px] bg-[linear-gradient(180deg,rgba(6,8,12,.46),rgba(6,8,12,.94)_78%)]" />
    </span>
  );
}

/** One person cut out of the picture who hides no more than a quarter of the name: it stands behind them. Anything else (a crowd, someone
 *  too wide, no one, a poster, a cut-out somebody took off): it stands in front, whole. */
const behind = (w: Watch) => !!w.cut && !w.cut.crowd && w.cut.cover <= 0.25 && !w.old && nameLines(w.s.name).lines.length === 1;

/** Where every channel's name starts. It never moves: the picture is set to it, not it to the picture. */
const NAME = 88;
const ZOOM = 1.2;
/** On a short phone the picture is smaller too, so its faces stay above the words. */
const zoomed = () => (typeof window !== "undefined" && window.innerHeight < 740 ? 0.92 : ZOOM);
/** A show with no picture has a colour of its own, the same every time: its field, its poster, its light. */
const HUES = ["#a76bb0", "#5089c9", "#35a596", "#e0703f", "#d1567f", "#6f77d6"];
const hueOf = (id: string) => HUES[[...id].reduce((t, x) => t + x.charCodeAt(0), 0) % HUES.length];
const plain = (id: string) => `linear-gradient(155deg, ${colourField(hueOf(id), "lit")}, ${colourField(hueOf(id), "rest")} 78%)`;

function Name({ the, lines, max }: { the: string | null; lines: string[]; max: number }) {
  return (
    <span className="absolute inset-x-4 block" style={{ top: NAME }}>
      {the && <span className="type-title block hs-26">{the}</span>}
      {lines.map((l) => (
        <span key={l} className="type-title block [text-shadow:0_6px_26px_rgba(0,0,0,.45)]">
          <Fit max={max}>{l}</Fit>
        </span>
      ))}
    </span>
  );
}

function Picture({ st, c, on, dir }: { st: Stage; c: Chan; on: boolean; dir: number }) {
  // The next picture comes in over the last, which stays whole under it: a fade through black is a flicker under a thumb.
  const style = { opacity: on ? 1 : 0, transition: on ? "opacity .24s ease" : "opacity 0s linear .26s", zIndex: on ? 2 : 1 } as const;
  const moved = on && dir !== 0;
  // The name slides a little as the channel comes in, the figure further: near and far.
  const slide = (px: number) => ({ className: moved ? "hs-in block" : "block", style: { "--hs-dx": `${dir * px}px` } as CSSProperties });
  if (c.kind === "team") {
    const g = st.team!.mine;
    const one = versus(g).length <= 18;
    return (
      <span data-picture className="hs-t absolute inset-0 block" style={style}>
        <Fields g={g} mark={226} lit={st.team!.mineIsHome ? "home" : "away"} y={43} />
        <span {...slide(24)}>
          <Name the={null} lines={one ? [versus(g)] : [g.away.name, `at ${g.home.name}`]} max={64} />
        </span>
      </span>
    );
  }
  const w = c.w;
  const { the, lines } = nameLines(w.s.name);
  const max = lines.length > 1 ? 84 : 118;
  // How far down the name reaches, near enough: the picture starts its faces under it.
  const foot = NAME + (the ? 24 : 0) + lines.reduce((t, l) => t + Math.min(max, 358 / (l.length * 0.47)) * 0.84, 0);
  const zoom = zoomed();
  const top = (w.cut?.top ?? 0.14) * H * zoom;
  // Behind: their head crosses the lower half of the letters, so every one of them can still be read over it.
  const y = behind(w) ? NAME + 24 - top : Math.min(170, foot - (w.cut?.crowd ? 14 : 8) - top);
  const name = <Name the={the} lines={lines} max={max} />;
  return (
    <span data-picture data-depth="top" data-art-scope={on || undefined} className="hs-t absolute inset-0 block" style={{ ...style, "--hs-dx": `${dir * 54}px`, "--hs-y": `${Math.max(0, y)}px` } as CSSProperties}>
      {/* Its own colours above a picture that starts lower down, so there's no edge. */}
      {(w.poster || w.s.art) && (
        // eslint-disable-next-line @next/next/no-img-element -- the picture's smallest file
        <img src={small(w.s.art && !w.old ? w.s.art : w.poster!).replace("/w92/", "/w300/")} alt="" aria-hidden className="absolute -inset-x-6 -top-6 h-[340px] w-[calc(100%+48px)] max-w-none object-cover object-top blur-[22px]" />
      )}
      {w.old || !w.s.art ? (
        <>
          {/* A season of its own, long over: its poster is its picture (the show's banner is this year's), its own title on it. */}
          {w.poster ? (
            // eslint-disable-next-line @next/next/no-img-element -- the season's own poster, any host
            <img src={w.poster.split("#")[0]} alt="" draggable={false} data-art={w.id} className="absolute inset-x-0 top-[94px] h-[540px] w-full object-cover object-[50%_10%] [mask-image:linear-gradient(180deg,transparent,#000_70px,#000_38%,transparent_60%)]" />
          ) : (
            <span data-art={w.id} className="absolute inset-0" style={{ background: plain(w.id) }} />
          )}
          <span aria-hidden className="absolute inset-x-0 top-0 h-[230px] bg-[linear-gradient(180deg,rgba(6,8,12,.5)_50%,transparent)]" />
          <span {...slide(24)}>{w.old ? <Name the={null} lines={[w.s.full]} max={64} /> : name}</span>
        </>
      ) : (
        <Scene w={w} h={H} zoom={zoom} at={0.52} y={y} near={moved ? "hs-in" : ""} layer={y > 0 ? "[mask-image:linear-gradient(180deg,transparent_var(--hs-y),#000_calc(var(--hs-y)_+_64px))]" : ""} shade="bg-[linear-gradient(180deg,rgba(6,8,12,.38),rgba(6,8,12,.28)_30%,transparent_48%)]">
          {behind(w) && <span {...slide(24)}>{name}</span>}
        </Scene>
      )}
      {!w.old && w.s.art && !behind(w) && <span {...slide(24)}>{name}</span>}
    </span>
  );
}

/** The whole picture goes into the show (or the game): its art carries there (tune-in.tsx). */
function Door({ c }: { c: Chan }) {
  const cls = "absolute inset-x-0 top-0 h-[60%] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white";
  return c.kind === "team" ? (
    <NavLink href={paths.matchup("football/nfl", c.game)} aria-label={`Open ${c.name}`} className={cls} />
  ) : (
    <span data-art-scope className="contents">
      <NavLink href={paths.show(c.w.id)} channel aria-label={`Open ${c.w.s.name}`} className={cls} />
    </span>
  );
}

// ---------- what the show says, who's where, and the one thing to do ----------

function Says({ st, c, w, onSeen }: { st: Stage; c: Chan & { kind: "show" }; w: Watch; onSeen: Seen }) {
  return (
    <>
      {/* What the show says, and the way into it. */}
      <NavLink href={paths.show(w.id)} data-head className="-mb-2.5 -mt-2 flex min-h-11 items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-white">
        {c.live && (
          <span className="type-caption mr-1 flex items-center gap-1.5 bg-live py-1.5 pl-2 pr-4 text-body-small text-live-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_8px)_100%,0_100%)]">
            <i aria-hidden className="hs-blink size-1.5 rounded-full bg-current" />
            On now
          </span>
        )}
        <b className="hs-lead">{c.head}</b>
        <ChevronRight className="size-5 flex-none text-white/75" strokeWidth={2.5} aria-hidden />
      </NavLink>
      {c.under && <span className="mt-0.5 block text-row text-white/85">{c.under}</span>}
      <Where st={st} w={w} pace={c.pace} />
      <Act c={c} onSeen={onSeen} />
    </>
  );
}

/** A channel's faces step once, the first time it's seen: not again each time it's passed. */
const stepped = new Set<string>();
function useFirst(id: string) {
  const [first] = useState(() => !stepped.has(id));
  useEffect(() => {
    const t = setTimeout(() => stepped.add(id), 1200);
    return () => clearTimeout(t);
  }, [id]);
  return first;
}

/** Where everyone is on this show, with no tap. One to five of us: each by name over the episode we're on, along the season, the next one
 *  waiting at the end of the line. Six or more: me, and three groups that say what matters (behind me, with me, ahead). A tap has them all. */
function Where({ st, w, pace }: { st: Stage; w: Watch; pace: string | null }) {
  const { from } = useSince();
  const first = useFirst(w.id);
  const open = useWho();
  if (w.out === 0 && w.who.length < 1) return null;
  const node = (key: string, faces: ReactNode, top: string, n: ReactNode, first: boolean) => (
    <span key={key} className={`relative flex min-w-0 flex-col ${first ? "items-start" : "items-center last:items-end"}`}>
      <span className="flex h-[38px] items-center">{faces}</span>
      <span className="mt-1 flex items-baseline gap-1 whitespace-nowrap text-detail leading-none">
        <span className="font-semibold text-white/90">{top}</span>
        {/* The number's height, where there's none: every label stands on one line. */}
        {n === "" && <span className="type-num hs-17 w-0">&#8203;</span>}
        {n !== "" && (
          <span className="text-white/80">
            Ep <span className="type-num hs-17 text-white">{n}</span>
          </span>
        )}
      </span>
    </span>
  );
  const me = w.who.find((x) => x.p.you);
  // Alone on it: the season is the company, and the pace it's going at.
  if (w.who.length === 1 && me)
    return (
      <span data-where="solo" className="mt-3 block">
        <Meter w={w} />
        <span className="mt-1.5 flex justify-between text-detail">
          <span className="font-semibold">
            {me.n} of {w.total}
          </span>
          {pace && <span className="text-white/85">{pace}</span>}
        </span>
      </span>
    );
  const upcoming = w.s.next && !w.s.over && !w.s.next.live && w.out > 0 ? w.s.next : null;
  let cols: ReactNode[] = [];
  if (w.who.length > 5 && me) {
    const [behindMe, withMe, ahead] = [w.who.filter((x) => x.n < me.n), w.who.filter((x) => x.n === me.n && !x.p.you), w.who.filter((x) => x.n > me.n)];
    // Three stops: who's behind, me with whoever's level, who's ahead. One person in a group is themself.
    const group = (k: string, xs: Watch["who"], word: string) => xs.length > 0 && (xs.length === 1 ? node(k, <Face p={xs[0].p} size={36} />, xs[0].p.name, xs[0].n || "", k === "behind") : node(k, <Faces who={xs.map((x) => x.p)} size={34} max={4} />, `${xs.length} ${word}`, "", k === "behind"));
    const mid = (
      <span className="flex">
        <Face p={me.p} size={36} className="z-[2]" />
        {withMe.slice(0, 2).map((x) => (
          <Face key={x.p.id} p={x.p} size={34} className="-ml-2.5" />
        ))}
      </span>
    );
    cols = [group("behind", behindMe, "behind"), node("you", mid, withMe.length ? `You and ${withMe.length > 1 ? withMe.length : withMe[0].p.name}` : "You", me.n, !behindMe.length), group("ahead", ahead, "ahead")].filter(Boolean) as ReactNode[];
  } else {
    const by = new Map<number, Watch["who"]>();
    // Whoever's in the one that's on stands on it.
    const on = w.s.next?.live ? w.s.next.n : 0;
    const inIt = (x: Watch["who"][number]) => on > 0 && st.now.some((y) => y.w?.id === w.id && y.p.id === x.p.id);
    for (const x of w.who.map((x) => (inIt(x) ? { ...x, n: on } : x)).sort((a, b) => a.n - b.n)) by.set(x.n, [...(by.get(x.n) ?? []), x]);
    const groups = [...by.entries()];
    cols = groups.map(([n, xs], i) => {
      const faces = (
        <span className="flex">
          {xs.map((x, j) => {
            const was = from(x.p.id, w.id);
            const steps = first && was != null && was < x.n;
            const note = !x.p.you && st.m.extra.sealed.some((s) => s.userId === x.p.id && s.seasonId === w.id);
            return (
              <span key={x.p.id} className={`relative ${j ? "-ml-2.5" : ""}`} style={{ zIndex: steps ? 5 : x.p.you ? 3 : 2 - j }}>
                <Steps dx={steps ? (i > 0 || w.s.over ? -110 : -46) : 0}>
                  <Face p={x.p} size={36} live={inIt(x)} />
                </Steps>
                {note && (
                  <span className="absolute -right-1 -top-1 grid size-[18px] place-items-center rounded-full bg-white text-[#0b0e15]">
                    <Mail className="size-[11px]" strokeWidth={2.75} aria-hidden />
                  </span>
                )}
              </span>
            );
          })}
        </span>
      );
      const all = groups.length === 1 && xs.length > 1;
      const who = w.out === 0 ? (xs.length > 2 ? "All of you are watching it" : `${names(xs.map((x) => ({ name: x.p.you ? "You" : x.p.name })))} ${xs.length > 1 || xs[0].p.you ? "are" : "is"} watching it`) : n === 0 ? (xs.length > 1 ? "Not started" : `${xs[0].p.you ? "You" : xs[0].p.name}, not started`) : all ? (xs.length === 2 ? "Both on" : "All on") : xs.length > 2 ? `${xs[0].p.you ? "You" : xs[0].p.name} and ${xs.length - 1}` : xs.map((x) => (x.p.you ? "You" : x.p.name)).join(", ");
      return node(String(n), faces, who, w.out === 0 || n === 0 ? "" : n, i === 0 && !(groups.length === 1 && w.s.over));
    });
    const top = groups[groups.length - 1]?.[0] ?? 0;
    const dot = (k: string, n: number, word: string, solid: boolean) =>
      node(k, <span className={`type-num hs-17 grid size-9 place-items-center rounded-full ${solid ? "bg-white text-[#0b0e15]" : "bg-[rgba(6,8,12,.5)] shadow-[inset_0_0_0_2px_rgba(255,255,255,.6)]"}`}>{n}</span>, word, "", false);
    if (on > top) cols.push(dot("on", on, "On now", true));
    else if (w.out > top && cols.length < 4) cols.push(dot("out", w.out, "Out now", true));
    else if (upcoming && cols.length < 4) cols.push(dot("next", upcoming.n, w.nextDay ?? "Next", false));
  }
  return (
    <button type="button" data-where={w.who.length} onClick={() => open(w)} aria-label={`Where everyone is on ${w.s.name}: ${w.who.map((x) => `${x.p.you ? "you" : x.p.name} ${x.n ? `on Episode ${x.n}` : "not started"}`).join(", ")}`} className="nd-press relative mt-3 flex min-h-[60px] w-full items-start justify-between focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
      {(cols.length > 1 || w.s.over) && <span aria-hidden className="absolute inset-x-4 top-[18px] h-[2px] bg-white/40" />}
      {/* All of us at the end of a season: we stand at the end of its line. */}
      {cols.length === 1 && w.s.over && <span />}
      {cols}
    </button>
  );
}

/** A season as its episodes: seen, out, and still to come. */
function Meter({ w }: { w: Watch }) {
  const me = w.who.find((x) => x.p.you)?.n ?? 0;
  return (
    <span className="flex gap-[3px]" role="img" aria-label={`${me} of ${w.total} episodes seen`}>
      {Array.from({ length: w.total }, (_, i) => (
        <span key={i} className={`h-[7px] flex-1 rounded-full ${i < me ? "bg-white" : i < w.out ? "bg-white/35" : "bg-white/15"}`} />
      ))}
    </span>
  );
}

/** The one thing to do here: a move due is yellow; something to watch, join or start is glass. With neither, how my game here stands. */
function Act({ c, onSeen }: { c: Chan & { kind: "show" }; onSeen: Seen }) {
  const { done, step } = useSince();
  const gone = c.first ? done : null;
  const a = c.act;
  const note = useNote();
  if (!a)
    return c.standing ? (
      <NavLink href={c.standing.href} data-standing className="nd-press mt-2.5 flex min-h-11 items-center gap-2.5 text-row">
        <span className="type-num text-num">{c.standing.rank ? ordinal(c.standing.rank) : ""}</span>
        <span className="min-w-0 flex-1 truncate">
          <b className="font-bold">{c.standing.name}</b>
          <span className="text-white/80">, {c.standing.fact}</span>
        </span>
        <ChevronRight className="size-4 flex-none text-white/80" aria-hidden />
      </NavLink>
    ) : (
      <span className="block h-1.5" />
    );
  // The screen's one yellow: a move of mine that's due, or, with none due here, the thing that's on this minute.
  const due = a.kind === "move" || (a.kind === "join" && c.live);
  const seen = a.kind === "watch" ? a.n : null;
  const inside = (
    <>
      <span aria-hidden className={`absolute inset-0 -z-10 [clip-path:polygon(0_0,100%_0,calc(100%_-_15px)_100%,0_100%)] ${due ? "bg-chyron" : "bg-white/[.24]"}`} />
      {/* Who's seen it, or who's in it: nothing plays here, so nothing looks as if it does. */}
      {"faces" in a && a.kind !== "start" && a.faces.length > 0 && <Faces who={a.faces} size={34} max={a.kind === "join" ? 2 : 1} count={false} live={a.kind === "join"} />}
      {a.kind === "note" && <Mail className="size-6 flex-none" aria-hidden />}
      <span className="min-w-0 flex-1 text-left">
        <b className="type-caption block whitespace-nowrap hs-26">{a.title}</b>
        <span className={`mt-1 flex items-center gap-1.5 text-body-small font-semibold ${due ? "opacity-80" : "text-white/85"}`}>
          {a.kind === "move" && a.soon && <i aria-hidden className="hs-blink size-2 rounded-full bg-current" />}
          {a.line}
        </span>
      </span>
      {seen == null && <ChevronRight className="mr-3 size-7 flex-none" strokeWidth={2.75} aria-hidden />}
    </>
  );
  const cls = `nd-press absolute inset-y-0 left-0 ${seen == null ? "right-0" : "right-[104px]"} isolate flex items-center gap-3 px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${due ? "text-chyron-foreground" : "text-white"} ${gone ? (step ? "hs-rise" : "opacity-0") : ""}`;
  return (
    <>
      <span className="relative mt-3 block h-[70px]">
        {gone && (
          <span className={`absolute inset-0 flex items-center rounded-[3px] bg-[rgba(18,24,36,.92)] px-4 ${step ? "hs-leave" : ""}`} style={{ animationDelay: "700ms" }}>
            <DoneMark title={gone.title} />
          </span>
        )}
        {a.kind === "note" ? (
          <button type="button" data-act="note" onClick={() => note(a.p, c.w)} className={`${cls} w-full`}>
            {inside}
          </button>
        ) : (
          <NavLink href={a.href} data-act={a.kind} data-move={a.kind === "move" || undefined} className={cls} style={gone ? { animationDelay: "950ms" } : undefined}>
            {inside}
          </NavLink>
        )}
        {/* Watched it already, on the TV, last night: said from here, and my face steps along. */}
        {seen != null && (
          <button type="button" data-seen={seen} onClick={() => onSeen(c.w.id, seen)} className="nd-press absolute inset-y-0 right-0 isolate flex w-[112px] items-center justify-center pl-3 text-row font-bold leading-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            <span aria-hidden className="absolute inset-0 -z-10 bg-white/[.13] [clip-path:polygon(15px_0,100%_0,calc(100%_-_15px)_100%,0_100%)]" />
            I&rsquo;ve seen it
          </button>
        )}
      </span>
    </>
  );
}

// ---------- the one living line ----------

/** The newest thing, always in the same place: on the channel the page opens on, whatever a friend just did anywhere; on any other, what's
 *  newest about that show: friends in it now, who just finished one, a note, the last word or GIF. One line, one way to answer. */
function Living({ st, c, first, go, chans }: { st: Stage; c: Chan; first: boolean; go: (i: number) => void; chans: Chan[] }) {
  const line = (key: string, face: ReactNode, top: ReactNode, under: ReactNode, end: ReactNode, onClick?: () => void) => (
    <div key={key} data-living={key} className="mt-1.5 flex min-h-[60px] items-center gap-3 px-4">
      {face}
      {onClick ? (
        <button type="button" onClick={onClick} className="nd-press min-h-11 min-w-0 flex-1 text-left">
          <b className="block text-row font-bold leading-snug">{top}</b>
          <span className="block text-body-small text-white/85">{under}</span>
        </button>
      ) : (
        <span className="min-w-0 flex-1">
          <b className="block text-row font-bold leading-snug">{top}</b>
          <span className="block text-body-small text-white/85">{under}</span>
        </span>
      )}
      {end}
    </div>
  );
  const pill = "nd-press relative z-10 flex h-11 flex-none items-center gap-1.5 rounded-full bg-white/[.18] px-4 text-row font-bold";
  const idea = useSearchParams().get("idea");
  const [waiting, setWaiting] = useState(false);
  const story = usePushedPage("previously");
  const w = c.kind === "show" ? c.w : null;
  const friend = (id: string) => st.m.friends.find((p) => p.id === id);

  // The page opened on something that's on this minute, and a move of mine is due elsewhere: it says so here, before any news.
  const move = first && c.live ? st.todo.find((x) => x.kind === "move") : undefined;
  if (move?.kind === "move")
    return line(
      "due",
      <span className="relative h-[52px] w-[42px] flex-none">
        {/* eslint-disable-next-line @next/next/no-img-element -- the season's own poster, small */}
        {move.w.poster && <img src={small(move.w.poster).replace("/w92/", "/w154/")} alt="" className="h-[52px] w-[35px] rounded-[3px] object-cover shadow-[0_3px_10px_rgba(0,0,0,.5)]" />}
        <i aria-hidden className="absolute -top-1 right-0.5 size-3.5 rounded-full border-[2.5px] border-[#0a0d13] bg-chyron-line" />
      </span>,
      move.title,
      `${move.w.s.name}, ${move.by}`,
      <NavLink href={move.href} data-also className={pill}>
        Do it
      </NavLink>
    );
  // In it now.
  const inIt = st.now.filter((x) => (first ? !(c.kind === "team" && !x.w) : w && x.w?.id === w.id));
  if (inIt.length && !(w && c.kind === "show" && c.act?.kind === "join" && inIt.every((x) => x.w?.id === w.id))) {
    const x = inIt[0];
    const who = inIt.filter((y) => y.what === x.what).map((y) => y.p);
    return line(
      "now",
      <Faces who={who} size={38} live />,
      `${names(who)} ${who.length > 1 ? "are" : "is"} ${x.w ? "in" : "watching"}`,
      x.w ? x.what : x.what.charAt(0).toUpperCase() + x.what.slice(1),
      x.w ? (
        <NavLink href={paths.watch(x.w.id, x.n)} data-join className={pill}>
          Join
        </NavLink>
      ) : (
        <span className="flex items-center gap-1.5 text-detail font-bold text-live">
          <i aria-hidden className="hs-blink size-2 rounded-full bg-live" />
          Now
        </span>
      )
    );
  }
  // A note I've just reached.
  // Two of this pass's own ideas (hub-channels.md, "Mine"), each on its own channel for the lab: ?idea=wait, ?idea=recap.
  if (idea === "wait" && w && w.left > 0) {
    const p = w.who.find((x) => !x.p.you && x.n === w.s.mine)?.p;
    if (p)
      return line(
        "wait",
        <Face p={p} size={40} ring="none" />,
        waiting ? `Saved for you and ${p.name}` : `“Wait for me?”`,
        waiting ? "It asks before you start it alone" : `${p.name} hasn’t seen Episode ${w.s.mine! + 1} either`,
        <button type="button" data-wait onClick={() => setWaiting((x) => !x)} className={pill}>
          {waiting ? "Undo" : "I’ll wait"}
        </button>
      );
  }
  if (idea === "recap" && w && w.left > 0)
    return line(
      "recap",
      <span className="grid size-10 flex-none place-items-center rounded-full bg-white/15">
        <History className="size-5" aria-hidden />
      </span>,
      "It’s been three weeks",
      `Where Episode ${w.s.mine} left everyone`,
      <button type="button" onClick={() => story.show()} className={pill}>
        Remind me
      </button>
    );
  const found = w && st.found && st.found.seasonId === w.id ? st.found : null;
  if (found) return <Found key={`${found.userId}${found.episode}`} st={st} found={found} />;
  // Who just finished one.
  // (Not where the button above has just said it: that they've seen the one I haven't. Then the note, or the last word, says more.)
  const told = (x: News) => c.kind === "show" && c.act?.kind === "watch" && x.w.id === c.id && x.n >= c.act.n;
  const hot = st.hot && !told(st.hot) && !(c.live && c.kind === "show" && st.hot.w.id !== c.id) ? st.hot : null;
  const n: News | undefined = first ? (hot ?? undefined) : w ? st.news.find((x) => x.w.id === w.id && !told(x) && st.at - x.at < 36 * 3_600_000) : undefined;
  const at = n ? chans.findIndex((x) => x.id === n.w.id) : -1;
  if (n && !(c.kind === "show" && c.act?.kind === "note")) {
    const other = n.w.id !== c.id;
    // Another show's news wears that show: its poster behind their face, and a tap goes there.
    const face = other && n.w.poster ? (
      <button type="button" tabIndex={-1} aria-hidden onClick={() => go(at)} className="relative h-[52px] w-[50px] flex-none">
        {/* eslint-disable-next-line @next/next/no-img-element -- the season's own poster, small */}
        <img src={small(n.w.poster).replace("/w92/", "/w154/")} alt="" className="absolute left-0 top-0 h-[52px] w-[35px] rounded-[3px] object-cover shadow-[0_3px_10px_rgba(0,0,0,.5)]" />
        <Face p={n.p} size={32} className="!absolute -right-0.5 bottom-0" />
      </button>
    ) : (
      <Face p={n.p} size={40} ring="none" />
    );
    return line("news", face, `${n.p.name} ${n.verb}`, other ? `${n.w.s.name}, Episode ${n.n}` : `Episode ${n.n}, ${n.ago}`, n.open ? <AskButton n={n} /> : null, other && at > 0 ? () => go(at) : undefined);
  }
  if (!w) {
    const t = st.team!;
    return t.mine.state !== "in" && t.fansOf.length ? line("fans", <Faces who={t.fansOf} size={40} />, `${names(t.fansOf)} ${t.fansOf.length > 1 ? "follow" : "follows"} them too`, `The ${t.own.name}, same as you`, null) : <span className="block h-2" />;
  }
  // A note that's waiting further on.
  const sealed = st.m.extra.sealed.filter((x) => x.seasonId === w.id && friend(x.userId)).sort((a, b) => a.episode - b.episode)[0];
  if (sealed)
    return line(
      "note",
      <span className="relative flex-none">
        <Face p={friend(sealed.userId)!} size={40} ring="none" />
        <span className="absolute -bottom-1 -right-1.5 grid size-[22px] place-items-center rounded-full bg-white text-[#0b0e15]">
          <Lock className="size-3" strokeWidth={2.75} aria-hidden />
        </span>
      </span>,
      `${friend(sealed.userId)!.name} left you a note`,
      `It opens at Episode ${sealed.episode}`,
      null
    );
  // The last thing anyone said or sent, up to where I am.
  const said = st.m.extra.bits.filter((b) => b.seasonId === w.id && friend(b.userId));
  const word = said.find((b) => b.text);
  const gif = said.filter((b) => b.gif).sort((a, b) => b.episode - a.episode)[0];
  const b = word ?? gif;
  if (b)
    return (
      <NavLink key="said" href={paths.show(w.id, "chat")} data-living="said" className="nd-press mt-1.5 flex min-h-[60px] items-center gap-3 px-4">
        <Face p={friend(b.userId)!} size={40} ring="none" />
        <span className="min-w-0 flex-1">
          <b className="block text-row font-bold leading-snug text-pretty">{word?.text ?? friend(b.userId)!.name}</b>
          <span className="block text-body-small text-white/85">
            {word ? `${friend(b.userId)!.name}, ` : ""}Episode {b.episode}
          </span>
        </span>
        {gif && (
          // eslint-disable-next-line @next/next/no-img-element -- a GIF from the GIF service's own hosts
          <img src={gif.gif!.url} alt={gif.gif!.title} className="h-[52px] w-[74px] flex-none rounded-[3px] object-cover" />
        )}
      </NavLink>
    );
  // On my own with it: the night it aired still has its talk, up to where I am.
  if (st.m.friends.length === 0 && w.yours && (w.s.mine ?? 0) > 0)
    return (
      <NavLink key="then" href={paths.show(w.id, "chat")} data-living="then" className="nd-press mt-1.5 flex min-h-[60px] items-center gap-3 px-4">
        <span className="type-num hs-17 grid size-10 flex-none place-items-center rounded-full bg-white/15">{w.s.mine}</span>
        <span className="min-w-0 flex-1">
          <b className="block text-row font-bold leading-snug">What Reddit said that night</b>
          <span className="block text-body-small text-white/85">Episode {w.s.mine}, no further than you&rsquo;ve seen</span>
        </span>
        <ChevronRight className="size-5 flex-none text-white/80" aria-hidden />
      </NavLink>
    );
  return <span className="block h-2" />;
}

/** A note found: my face lands on the episode, and the envelope that was waiting there opens into what they wrote. */
function Found({ st, found }: { st: Stage; found: NonNullable<Stage["found"]> }) {
  const { step } = useSince();
  const [open, setOpen] = useState(false);
  const p = st.m.friends.find((x) => x.id === found.userId)!;
  useEffect(() => {
    if (step === 0 || !found.text) return;
    const t = setTimeout(() => setOpen(true), 1000);
    return () => clearTimeout(t);
  }, [step, found.text]);
  return (
    <NavLink href={paths.show(found.seasonId, "chat")} data-living="found" data-open={open || undefined} className="nd-press mt-1.5 flex min-h-[60px] items-center gap-3 px-4">
      <Face p={p} size={40} ring="none" />
      <span className="relative min-h-11 min-w-0 flex-1">
        <span className="hs-t absolute inset-0 flex items-center" style={{ opacity: open ? 0 : 1, transform: open ? "translateY(-12px)" : "none", transition: `opacity .2s ease, transform .3s ${EASE}` }}>
          <span className="flex items-center gap-2.5 rounded-full bg-white px-4 py-2.5 text-row font-bold text-[#0b0e15]">
            <Mail className="size-[18px]" strokeWidth={2.5} aria-hidden />A note from {p.name}
          </span>
        </span>
        <span className="hs-t block" style={{ opacity: open ? 1 : 0, transform: open ? "none" : "translateY(16px) scale(.97)", transition: `opacity .3s ease .1s, transform .42s ${EASE} .1s` }}>
          <b className="block text-body font-bold leading-snug text-pretty">{found.text}</b>
          <span className="block text-body-small text-white/85">
            {p.name}, left for you at Episode {found.episode}
          </span>
        </span>
      </span>
    </NavLink>
  );
}

// ---------- the row ----------

const TILE = 78;

/** The posters. A tap tunes to one; a thumb sliding the row tunes through them as it goes, the lit edge travelling with it. Mine first,
 *  by what they need; past a gap, what only the others watch, their faces on it; at the end, the shelf of finished ones. */
function Row({ st, chans, i, go }: { st: Stage; chans: Chan[]; i: number; go: (n: number) => void }) {
  const row = useRef<HTMLDivElement>(null);
  const thumb = useRef(false);
  const shelf = useShelf();
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const place = (n: number) => {
    const el = row.current;
    const max = el ? el.scrollWidth - el.clientWidth : 0;
    return chans.length > 1 ? (n / (chans.length - 1)) * max : 0;
  };
  // Opened on another channel than the first (the lab's), or changed from outside the row: the row goes with it.
  useEffect(() => {
    if (!thumb.current) row.current?.scrollTo({ left: place(i), behavior: still() ? "auto" : "smooth" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);
  const onScroll = () => {
    const el = row.current;
    if (!thumb.current || !el) return;
    const max = el.scrollWidth - el.clientWidth;
    if (max < TILE) return;
    const n = Math.round((Math.max(0, Math.min(max, el.scrollLeft)) / max) * (chans.length - 1));
    if (n !== i) {
      go(n);
      navigator.vibrate?.(4);
    }
  };
  return (
    <div
      ref={row}
      data-row
      onScroll={onScroll}
      onTouchStart={() => (thumb.current = true)}
      onTouchEnd={() => setTimeout(() => (thumb.current = false), 700)}
      className="mt-1 flex gap-2 overflow-x-auto px-4 pb-3 pt-3 [scrollbar-width:none]"
    >
      {chans.map((x, n) => (
        <Tile
          key={x.id}
          st={st}
          c={x}
          on={n === i}
          gap={n > 0 && x.theirs && !chans[n - 1].theirs}
          onClick={() => {
            thumb.current = false;
            go(n);
          }}
        />
      ))}
      {st.finished.length > 0 && (
        <button type="button" data-tile="finished" onClick={() => shelf()} className="nd-press relative ml-3 w-[70px] flex-none text-center">
          <span className="relative block h-[98px]">
            {st.finished.slice(0, 3).map((w, k) => (
              <span key={w.id} className="absolute inset-x-0 block h-[90px] overflow-hidden rounded-[4px] bg-card shadow-[0_2px_8px_rgba(0,0,0,.6)]" style={{ top: 8 - k * 4, left: k * 4, right: -k * 4, zIndex: 3 - k, filter: "brightness(.55) saturate(.6)" }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- the season's own poster */}
                {w.poster && <img src={w.poster.split("#")[0].replace("/w500/", "/w342/")} alt="" draggable={false} className="size-full object-cover" />}
              </span>
            ))}
          </span>
          <span className="mt-1.5 block whitespace-nowrap hs-12 font-semibold text-white/80">{st.finished.length} finished</span>
        </button>
      )}
      <button type="button" data-add onClick={() => openWatching({ kind: "add" })} className="nd-press w-[70px] flex-none text-center">
        <span className="grid h-[98px] place-items-center rounded-[4px] bg-white/[.12]">
          <Plus className="size-6" aria-hidden />
        </span>
        <span className="mt-1.5 block hs-12 font-semibold text-white/80">Add</span>
      </button>
    </div>
  );
}

function Tile({ st, c, on, gap, onClick }: { st: Stage; c: Chan; on: boolean; gap: boolean; onClick: () => void }) {
  const { step, arrived, from } = useSince();
  const w = c.kind === "show" ? c.w : null;
  const hot = st.hot && w && st.hot.w.id === w.id ? st.hot : null;
  const fresh = hot ? from(hot.p.id, w!.id) != null && from(hot.p.id, w!.id) !== hot.n : false;
  const here = w ? st.now.filter((x) => x.w?.id === w.id).map((x) => x.p) : (st.team?.watchers ?? []);
  const others = w && !w.yours ? w.who.slice(0, 2).map((x) => x.p) : [];
  const face = hot ? [hot.p] : here.length ? here.slice(0, 1) : others;
  return (
    <button
      type="button"
      data-tile={c.name}
      data-lit={c.lit || undefined}
      aria-pressed={on}
      aria-label={[c.name, c.tag, c.due && "your move", c.live && "on now"].filter(Boolean).join(", ")}
      onClick={onClick}
      className={`relative w-[70px] flex-none text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${gap ? "ml-3.5" : ""}`}
    >
      {/* On: it throws its light on the shelf. Standing by: dim. */}
      {c.lit && w?.poster && (
        // eslint-disable-next-line @next/next/no-img-element -- the poster's smallest file, as its light
        <img src={small(w.poster)} alt="" aria-hidden draggable={false} className="absolute inset-x-0 top-3 -z-10 h-[100px] w-full scale-x-110 object-cover opacity-90 blur-[13px] brightness-150 saturate-[1.9]" />
      )}
      <span className="hs-t relative block h-[98px] overflow-hidden rounded-[4px] bg-card" style={{ transform: on ? "translateY(-7px)" : "none", transition: `transform .3s ${EASE}` }}>
        {w ? (
          w.poster ? (
            // eslint-disable-next-line @next/next/no-img-element -- the season's own poster
            <img src={w.poster.split("#")[0].replace("/w500/", "/w342/")} alt="" draggable={false} className="size-full object-cover" />
          ) : (
            <span className="type-caption grid size-full place-items-center px-1 text-detail leading-none" style={{ background: plain(w.id) }}>{w.s.name}</span>
          )
        ) : (
          <span className="grid size-full place-items-center" style={{ background: `linear-gradient(160deg, ${colourField(st.team!.own.color, "lit")}, ${colourField(st.team!.own.color, "rest")})` }}>
            <Logo t={st.team!.own} size={58} />
          </span>
        )}
        <span aria-hidden className="hs-t absolute inset-0 bg-[#0a0d13]" style={{ opacity: c.lit || on ? 0 : 0.52, transition: "opacity .3s ease" }} />
        <span aria-hidden className={`hs-t absolute inset-x-0 top-0 h-[3px] bg-white ${on ? "" : "opacity-0"}`} style={{ transition: "opacity .2s" }} />
        {w && arrived(w.id) && <span aria-hidden className="hs-t absolute inset-0 bg-white" style={{ opacity: step ? 0 : 0.4, transition: "opacity .45s ease" }} />}
      </span>
      {c.due && !on && <i aria-hidden className="absolute -right-1 -top-1 size-3.5 rounded-full border-[2.5px] border-[#0a0d13] bg-chyron-line" />}
      {c.live && <i aria-hidden className="hs-blink absolute -right-1 -top-1 size-3.5 rounded-full border-[2.5px] border-[#0a0d13] bg-live" />}
      {face.length > 0 && (
        <span className="hs-t absolute bottom-[15px] right-[-5px] flex" style={fresh ? { transform: step ? "none" : "translate(-8px,-64px) scale(1.25)", opacity: step ? 1 : 0, transition: `transform .46s ${EASE}, opacity .2s ease` } : undefined}>
          {fresh && step === 1 && <i aria-hidden className="hs-land absolute inset-0 rounded-full border-2 border-white" />}
          {face.map((p, k) => (
            <Face key={p.id} p={p} size={others.length ? 26 : 31} live={here.length > 0} className={k ? "-ml-2" : ""} />
          ))}
        </span>
      )}
      <span className={`mt-1.5 block whitespace-nowrap hs-12 leading-tight ${on || c.lit ? "font-bold text-white" : "font-semibold text-white/75"}`}>{c.tag}</span>
    </button>
  );
}

// ---------- my team's channel ----------

/** Held unless you've asked for scores (the app's spoiler shield), before, during and after. What's never held: that it's on, who's in it,
 *  and the way in. */
function TeamSays({ st }: { st: Stage }) {
  const t = st.team!;
  const g = t.mine;
  const live = useLiveGame();
  const on = g.state === "in";
  const over = g.state === "post";
  const told = (on || over) && !live.held;
  const won = (t.own.score ?? 0) > (t.other.score ?? 0);
  const clock = new Date(g.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(":00", "").split(" ");
  const show = (on || over) && live.held && (
    <button type="button" data-show-score onClick={live.show} className="nd-press h-11 flex-none rounded-full bg-white/[.18] px-4 text-row font-bold">
      Show the score
    </button>
  );
  return (
    <>
      {/* Before it starts, when it starts is the number. */}
      {!on && !over && (
        <span className="mb-2 flex items-baseline gap-2">
          <span className="type-score hs-96 leading-[.86]">{clock[0]}</span>
          <span className="type-caption hs-28">{clock[1]}</span>
        </span>
      )}
      {told && (
        <span className="mb-2 flex items-end justify-between">
          {[live.away, live.home].map((n, i) => (
            <Roll key={i} n={n} className={`type-score hs-96 leading-[.86] ${(n ?? 0) < ((i ? live.away : live.home) ?? 0) ? "text-white/60" : ""}`} />
          ))}
        </span>
      )}
      <span className="flex min-h-11 items-center justify-between gap-3">
        <span className="min-w-0">
          <b className="block hs-lead tabular-nums">
            {on && <LiveDot className="mr-2 align-middle" />}
            {told ? (on ? live.clock : `The ${t.own.name} ${won ? "won" : "lost"}`) : on ? "On now" : over ? "It’s over" : st.teamDay}
          </b>
          <span className="mt-0.5 block text-row text-white/85">
            {on ? (told ? `On ${g.network}` : "The score’s hidden till you ask") : over ? (g.next ? `Next: ${g.next.home ? "home to" : "at"} the ${g.next.name}, ${new Date(g.next.at).toLocaleDateString("en-US", { weekday: "long" })}` : "Final") : [t.own.record && `${t.own.name} ${t.own.record}`, t.other.record && `${t.other.name} ${t.other.record}`].filter(Boolean).join(", ")}
          </span>
        </span>
        {show}
      </span>
      {!over ? (
        <span className="relative mt-3 block h-[70px]">
          <NavLink href={paths.matchup("football/nfl", g.id)} data-act={on ? "join" : "matchup"} className={`nd-press absolute inset-0 isolate flex items-center gap-3 px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${on ? "text-chyron-foreground" : ""}`}>
            <span aria-hidden className={`absolute inset-0 -z-10 [clip-path:polygon(0_0,100%_0,calc(100%_-_15px)_100%,0_100%)] ${on ? "bg-chyron" : "bg-white/[.24]"}`} />
            {on && t.watchers.length > 0 && <Faces who={t.watchers} size={34} live />}
            <span className="min-w-0 flex-1">
              <b className="type-caption block hs-26">{on ? "Watch along" : "See the matchup"}</b>
              <span className={`mt-1 block text-body-small font-semibold ${on ? "opacity-80" : "text-white/85"}`}>{!on ? "Both teams, side by side" : t.watchers.length ? `${names(t.watchers)} ${t.watchers.length > 1 ? "are" : "is"} in` : "The plays, with the couch’s chat"}</span>
            </span>
            <ChevronRight className="mr-3 size-7 flex-none" strokeWidth={2.75} aria-hidden />
          </NavLink>
        </span>
      ) : null}
    </>
  );
}

export const openPerson = (st: Stage, userId: string) => openCouchSheet({ kind: "person", couchId: st.m.couch.id, userId });
