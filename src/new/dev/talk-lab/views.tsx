"use client";

// The talk round's views (docs/design-round/talk/shape.md): watching, the episode's page, Chat, the couch's shows, and an answer that finds
// you. Watching and being answered are the same in all three ways; the rest say which way they're drawing. Local development only.
import { Bell, CalendarDays, CornerUpLeft, ChevronDown, ChevronLeft, ChevronRight, Gamepad2, MessageCircle, Pause, Tv, Users, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { inkOf } from "../../games";
import { After, Box, Face, Faces, Held, list, Loose, MomentHead, nameOf, NightPart, NightTop, Photo, Poster, restOf, ShowBar, talkers, Thread, TwoLines, useLab, type Aim, type View } from "./parts";
import { momentOf, tell, threads, twoOf } from "./rules";
import { clock, minuteOf, night, NIGHTS, PEOPLE, REDDIT, SHOWS, t, type Line, type Moment, type Night, type ShowKey } from "./world";

const TAB = 66;

/** The show's tabs. Way B has no Chat. */
function Tabs({ on, show }: { on: "tonight" | "episodes" | "chat"; show: ShowKey }) {
  const { way, go, at } = useLab();
  const here = night(at).show === show ? at : (NIGHTS.filter((n) => n.show === show).pop()?.key ?? at);
  const all: { k: string; word: string; Icon: typeof Tv; to?: View }[] = [
    { k: "tonight", word: "Tonight", Icon: Tv, to: show === "patriots" ? undefined : "between" },
    { k: "episodes", word: show === "patriots" ? "Schedule" : "Episodes", Icon: CalendarDays, to: "episode" },
    { k: "games", word: "Games", Icon: Gamepad2 },
    { k: "cast", word: show === "patriots" ? "Players" : show === "survivor" ? "Castaways" : "Cast", Icon: Users },
    ...(way === "b" ? [] : [{ k: "chat", word: "Chat", Icon: MessageCircle, to: "chat" as const }]),
  ];
  return (
    <nav aria-label="Show" className="nd-fixed-x fixed bottom-0 z-30 grid border-t border-border bg-panel-menu" style={{ height: TAB, gridTemplateColumns: `repeat(${all.length}, 1fr)` }}>
      {all.map(({ k, word, Icon, to }) => (
        <button key={k} type="button" aria-current={k === on ? "page" : undefined} onClick={to ? () => go({ view: to, at: here, show, focus: null }) : undefined} className={`relative flex flex-col items-center justify-center gap-1.5 text-badge font-semibold ${k === on ? "text-foreground" : "text-muted-foreground"}`}>
          {k === on && <i aria-hidden className="absolute -top-px h-[3px] w-10 rounded-b-[2px] bg-chyron-line" />}
          <Icon className={`size-5 ${k === on ? "text-chyron-line" : ""}`} aria-hidden />
          {word}
        </button>
      ))}
    </nav>
  );
}

/** Lands on the line a tap was about, or at the newest. */
function useLanding(foot: boolean, key: string) {
  const { focus } = useLab();
  useLayoutEffect(() => {
    const el = focus && document.getElementById(`line-${focus}`);
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 330 });
    else window.scrollTo({ top: foot ? document.documentElement.scrollHeight : 0 });
  }, [foot, focus, key]);
}

// ---------- watching ----------

/** The watch along, with its talk as built (docs/PLAN-watch-along-talk.md) and what this round adds: an answer to a line, a line on its way,
 *  and, for whoever's watching later, their friends at their own minute. */
export function Watching({ later, start, still }: { later: boolean; start: number; still: boolean }) {
  const { me, lines, at, couch, case: which, go, off } = useLab();
  const n = night(at);
  const [now, setNow] = useState(start);
  const [aim, setAim] = useState<Aim>({ night: at });
  const held = useRef(now);
  useEffect(() => {
    held.current = now;
  }, [now]);
  useEffect(() => {
    if (still) return;
    const id = window.setInterval(() => setNow((x) => x + 1000), 1000);
    return () => window.clearInterval(id);
  }, [still]);
  // Later, a friend's line is there half a minute after its moment: their screen and yours never quite agree.
  const heard = lines.filter((l) => l.night === at && !l.when && l.at != null && l.at <= now - (later && l.by !== me ? 30_000 : 0));
  const rows = useMemo(() => {
    const said = threads(heard).map((s) => ({ key: s.line.id, at: s.line.at!, s }));
    const reddit = REDDIT.filter((r) => n.show === "survivor" && n.ep === 12 && r.from <= now - 20_000).map((r) => ({ key: `r${r.from}`, at: r.from, r }));
    return [...said, ...reddit].sort((a, b) => a.at - b.at) as ({ key: string; at: number } & ({ s: (typeof said)[number]["s"]; r?: undefined } | { r: (typeof REDDIT)[number]; s?: undefined }))[];
  }, [heard, now, n]);
  const others = couch.filter((c) => c !== me && (later ? true : which === "twelve" || c === "riley"));
  const foot = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (foot.current) foot.current.scrollTop = foot.current.scrollHeight;
  }, [rows.length, aim, off]);
  const left = later && now < 120_000;
  return (
    <main data-view={later ? "later" : "live"} className="flex h-[calc(100dvh-var(--tl-top,0px))] flex-col overflow-hidden">
      <header className="flex-none bg-[linear-gradient(100deg,#4a2107,#0b0e15_72%)] px-4 pb-3 pt-2.5">
        <div className="flex items-center gap-3">
          <button type="button" aria-label="Leave" onClick={() => go({ view: "episode" })} className="grid size-11 place-items-center rounded-[3px] bg-card">
            <X className="size-5" aria-hidden />
          </button>
          <span className="min-w-0 flex-1">
            <b className="type-caption block text-num">{n.title}</b>
            <span className="mt-1 flex items-center gap-1.5 text-body-small text-white/75">
              {later ? "Thursday, on your own" : <><i aria-hidden className="size-2 rounded-full bg-live" /> Live</>}
            </span>
          </span>
          <span className="type-num tl-34">{clock(now)}</span>
          <span className="type-caption grid h-11 w-12 place-items-center rounded-[3px] text-center text-detail leading-[1.05] outline-1 -outline-offset-1 outline-input">{later ? <Pause className="size-5" aria-label="Pause" /> : <>Ad<br />break</>}</span>
        </div>
      </header>
      <div className="relative mx-4 h-4 flex-none">
        <i aria-hidden className="absolute inset-x-0 top-1.5 h-1 rounded-full bg-secondary" />
        <i aria-hidden className="absolute left-0 top-1.5 h-1 rounded-full bg-edge" style={{ width: `${(now / (n.minutes * 60_000)) * 100}%` }} />
        <i aria-hidden className="absolute top-0 h-4 w-[3px] bg-white" style={{ left: `${(now / (n.minutes * 60_000)) * 100}%` }} />
      </div>
      <div className="mx-4 mt-2 grid flex-none grid-cols-4 overflow-hidden rounded-[4px] bg-card">
        {[["Couch Cup", "1st"], ["Lineup", now < t("51:05") ? "2nd" : "Tied 2nd"], ["Tonight", now < t("8:10") ? "2 calls" : "3 scored"], ["Cast", n.ep === 13 ? "3 left" : now > t("1:21:40") ? "5 left" : "6 left"]].map(([a, b], i) => (
          <span key={a} className={`flex h-[50px] flex-col items-center justify-center gap-1 ${i ? "border-l border-border" : ""}`}>
            <span className="type-caption text-detail text-muted-foreground">{a}</span>
            <span className="type-num text-row">{b}</span>
          </span>
        ))}
      </div>
      <div className="mt-2 flex h-10 flex-none items-center gap-2 border-t border-border px-4 text-body-small">
        <Faces ids={others} size={22} max={3} />
        <span className="min-w-0 flex-1 truncate font-semibold text-muted-foreground">{later ? "Watched Wednesday" : others.length > 1 ? `${others.length} friends here` : `${PEOPLE[others[0]].name}’s here`}</span>
        <span className="flex flex-none items-center gap-1.5 text-muted-foreground">
          <i aria-hidden className="size-1.5 rounded-full bg-[#ff4500]" /> Reddit <b className="text-foreground">a few</b>
          <ChevronDown className="size-4" aria-hidden />
        </span>
      </div>
      <div ref={foot} className="min-h-0 flex-1 overflow-y-auto px-3" style={{ paddingBottom: (aim.line ? 190 : 82) + (off ? 30 : 0) }}>
        <div className="flex min-h-full flex-col justify-end gap-2 py-2">
          {left && (
            <p data-left-some className="type-row flex items-center gap-3 px-1 py-2">
              <Faces ids={others} size={28} />
              {list(others.map((o) => PEOPLE[o].name))} left you some things along the way
            </p>
          )}
          {rows.map((x, i) =>
            x.r ? (
              <span key={x.key} className="flex h-7 items-center gap-2 px-1 text-detail">
                <i aria-hidden className="size-2 flex-none rounded-full bg-[#ff4500] opacity-60" />
                <span className="flex-none text-muted-foreground">{x.r.n} from Reddit</span>
                <span className="min-w-0 flex-1 truncate text-foreground/75">{x.r.body}</span>
                <ChevronRight className="size-3.5 flex-none text-muted-foreground" aria-hidden />
              </span>
            ) : (
              <WatchLine key={x.key} s={x.s!} tight={!!rows[i - 1]?.s && x.at - rows[i - 1].at < 8_000 && x.s!.line.by !== me && !x.s!.answers.length} onAnswer={(l) => setAim({ night: at, line: l })} />
            )
          )}
        </div>
      </div>
      <Box
        aim={aim}
        onAim={setAim}
        hint="Tell your friends…"
        minute={() => held.current}
        still={still}
        before={
          !aim.line && (
            <span className="type-caption flex h-[46px] flex-none flex-col justify-center rounded-[4px] bg-chyron px-3 text-body-small text-chyron-foreground">
              Score it
            </span>
          )
        }
      />
    </main>
  );
}

/** A line in the watch along: the plate and face as built, its minute beside the name, and under it what it was answered with. */
function WatchLine({ s, tight, onAnswer }: { s: { line: Line; answers: Line[] }; /** Within seconds of the one before: a smaller face, its words beside the name. */ tight: boolean; onAnswer: (l: Line) => void }) {
  const { me } = useLab();
  const l = s.line;
  const mine = l.by === me;
  const wait = l.state === "sending" ? "Sending" : l.state === "kept" ? "Sends when you’re back" : null;
  if (tight)
    return (
      <button type="button" data-line={l.id} onClick={() => onAnswer(l)} className="-mt-1.5 flex w-full items-start gap-2 rounded-[4px] bg-card px-2.5 py-1 text-left">
        <Face id={l.by} size={20} className="ml-2.5" />
        <span className="min-w-0 flex-1 text-row font-medium leading-[1.35]">
          <b className="mr-1.5 text-detail" style={{ color: inkOf(PEOPLE[l.by].colour) }}>
            {PEOPLE[l.by].name}
          </b>
          {l.text}
        </span>
      </button>
    );
  return (
    <div data-line={l.id} className={`${mine && !s.answers.length ? "ml-auto max-w-[86%]" : ""} ${l.fresh ? "motion-safe:animate-[chat-in_.24s_cubic-bezier(.16,1,.3,1)_both]" : ""}`}>
      <button type="button" onClick={() => onAnswer(l)} className={`flex w-full items-start gap-2.5 rounded-[4px] px-2.5 py-2 text-left ${mine ? "chosen" : "bg-card"} ${s.answers.length ? "rounded-b-none" : ""}`}>
        {(!mine || s.answers.length > 0) && <Face id={l.by} size={30} />}
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2 text-detail font-bold leading-none" style={{ color: mine ? "#fff" : inkOf(PEOPLE[l.by].colour) }}>
            {nameOf(l.by, me)}
            <span className={wait ? "font-medium text-muted-foreground" : "type-num text-detail text-muted-foreground"}>{wait ?? minuteOf(night(l.night), l.at!)}</span>
          </span>
          <span className="mt-1 block text-row font-medium leading-[1.3] [overflow-wrap:anywhere]">{l.text}</span>
        </span>
        {!mine && <CornerUpLeft className="mt-0.5 size-4 flex-none self-center text-edge" aria-hidden />}
      </button>
      {s.answers.length > 0 && (
        <div className="rounded-b-[4px] bg-card px-2.5 pb-1.5">
          {s.answers.map((a) => (
            <div key={a.id} className={`flex items-start gap-2 pt-2 ${a.fresh ? "motion-safe:animate-[chat-in_.24s_cubic-bezier(.16,1,.3,1)_both]" : ""}`}>
              <Face id={a.by} size={22} className="ml-2" />
              <span className="min-w-0 flex-1 pb-1 text-row font-medium leading-[1.3]">
                <b className="mr-1.5 text-detail" style={{ color: a.by === me ? "#fff" : inkOf(PEOPLE[a.by].colour) }}>
                  {nameOf(a.by, me)}
                </b>
                {a.text}
                {a.state && <span className="ml-1.5 text-detail text-muted-foreground">{a.state === "sending" ? "Sending" : "Sends when you’re back"}</span>}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- the episode ----------

function Ruler({ n }: { n: Night }) {
  const { go, seen, me, case: which } = useLab();
  const eps = NIGHTS.filter((x) => x.show === n.show && x.ep != null && (x.key !== "s13" || which === "twelve"));
  return (
    <div className="flex gap-2 px-4 pb-3 pt-1">
      {eps.map((e) => {
        const out = seen(e, me) ? e.moments.find((m) => m.short === "the vote" || m.short === "the win") : null;
        return (
          <button key={e.key} type="button" onClick={() => go({ view: "episode", at: e.key, focus: null })} aria-current={e.key === n.key ? "true" : undefined} className="w-[84px] flex-none text-left">
            <span className="block h-[58px] overflow-hidden rounded-[2px] bg-black/50" style={{ boxShadow: e.key === n.key ? "0 0 0 2px #fff" : undefined }}>
              {out?.photo ? (
                // eslint-disable-next-line @next/next/no-img-element -- the season's own photo
                <img src={out.photo} alt="" className="size-full object-cover object-[50%_20%] opacity-90" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element -- the lab's local picture
                <img src={SHOWS[e.show].back} alt="" className="size-full object-cover opacity-60" />
              )}
            </span>
            <span className="type-num mt-1.5 block text-body-small text-white">EP{e.ep}</span>
          </button>
        );
      })}
    </div>
  );
}

/** An episode's page. B and C: the night, told, with what was said at each part of it. A: as it is today, and a door to the talk. */
export function EpisodeView() {
  const { way, at, lines, me, couch, seen, go, case: which, focus } = useLab();
  const n = night(at);
  const plain = which === "plain" && n.key === "s12";
  const told = useMemo(() => tell(plain ? { ...n, moments: n.moments.map((m) => ({ ...m, at: null })) } : n, lines), [n, lines, plain]);
  const [aim, setAim] = useState<Aim>(() => ({ night: at, line: focus ? lines.find((l) => l.id === focus) : undefined }));
  useLanding(false, at);
  const onAnswer = (l: Line, m: Moment | null) => setAim({ night: at, line: l, moment: m ?? undefined });
  const seenIt = seen(n, me);
  const who = couch.filter((c) => seen(n, c));
  const said = talkers(n, lines).length;
  const loose = lines.filter((l) => l.night === at && l.when);
  if (!seenIt)
    return (
      <main data-view="episode" className="min-h-[calc(100dvh-var(--tl-top,0px))]" style={{ paddingBottom: TAB + 20 }}>
        <ShowBar show={n.show} sub={<Ruler n={n} />} />
        <div className="px-4 pt-6">
          <h1 className="type-section">{n.title}</h1>
          <p className="mt-1 text-body-small text-muted-foreground">{n.day}</p>
          <button type="button" onClick={() => go({ view: "later" })} className="nd-press mt-5 flex h-[52px] w-full items-center justify-center rounded-[3px] bg-chyron type-button text-chyron-foreground">
            Watch {n.title}
          </button>
          <button type="button" className="mt-1 flex h-12 w-full items-center justify-center type-button text-foreground/85">
            I’ve seen it
          </button>
          <div className="mt-4 border-t border-border">
            <Held n={n} plain here />
          </div>
        </div>
        <Tabs on="episodes" show={n.show} />
      </main>
    );
  return (
    <main data-view="episode" className="min-h-[calc(100dvh-var(--tl-top,0px))]" style={{ paddingBottom: TAB + (way === "a" ? 24 : aim.line ? 210 : 84) }}>
      <ShowBar show={n.show} sub={n.show === "patriots" ? undefined : <Ruler n={n} />} />
      <div className="flex items-end gap-3 px-4 pb-4 pt-5">
        <span className="min-w-0 flex-1">
          <h1 className="type-section">{n.title}</h1>
          <span className="mt-1.5 block text-body-small text-muted-foreground">{n.day}</span>
        </span>
        <span className="flex items-center gap-2 text-body-small text-muted-foreground">
          <Faces ids={who} size={24} max={5} />
        </span>
      </div>
      {way === "a" ? (
        <TodaysPage n={n} />
      ) : (
        <div className="flex flex-col gap-3 px-4">
          {told.parts.map((p) => (
            <NightPart key={p.key} p={p} points={n.show !== "patriots"} onAnswer={onAnswer} />
          ))}
          {!said && !loose.length && <p className="px-3 pt-2 text-row text-muted-foreground">Nobody’s said anything about this one yet.</p>}
          <After said={told.after} onAnswer={onAnswer} />
          {loose.length > 0 && (
            <section className="mt-1 flex flex-col gap-2.5">
              {loose.map((l) => (
                <Loose key={l.id} l={l} />
              ))}
            </section>
          )}
        </div>
      )}
      {way !== "a" && <Box aim={aim} onAim={setAim} hint={`Say something about ${n.ep == null ? "the game" : n.title}`} foot={TAB} still={!!focus} />}
      <Tabs on="episodes" show={n.show} />
    </main>
  );
}

/** Way A's episode page: today's, by what happened, and one row to what was said. */
function TodaysPage({ n }: { n: Night }) {
  const { lines, me, go } = useLab();
  const who = talkers(n, lines);
  const two = twoOf(n, lines, me, 1)[0];
  return (
    <div className="px-4">
      <button type="button" data-door-talk onClick={() => go({ view: "chat", at: n.key, show: n.show })} className="nd-press mb-5 flex min-h-[64px] w-full items-center gap-3 rounded-[4px] bg-card px-3 text-left">
        <Faces ids={who} size={24} max={3} />
        <span className="min-w-0 flex-1">
          <span className="type-row block">{who.length ? "What the couch said" : "Talk about it"}</span>
          {two && (
            <span className="type-small block truncate text-muted-foreground">
              {nameOf(two.said.line.by, me)}: {two.said.line.text}
            </span>
          )}
        </span>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </button>
      <div className="flex flex-col">
        {n.moments.map((m) => (
          <div key={m.id} className="border-b border-border py-3 last:border-b-0">
            <MomentHead m={m} points />
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- Chat ----------

type Item = { kind: "night"; n: Night } | { kind: "held"; n: Night } | { kind: "loose"; l: Line };
/** Chat, oldest first: each night where it aired, then what's been said since, about it or nothing much. One you haven't seen stays where it is. */
function useStream(show: ShowKey | null): Item[] {
  const { lines, me, seen } = useLab();
  return useMemo(() => {
    const out: Item[] = [];
    const order = ["t12", "s11", "b4", "b5", "s12", "s13", "p15"];
    for (const key of order) {
      const n = night(key);
      if (show && n.show !== show) continue;
      const said = lines.filter((l) => l.night === key);
      if (said.some((l) => !l.when)) out.push({ kind: seen(n, me) ? "night" : "held", n });
      if (seen(n, me)) out.push(...said.filter((l) => l.when).map((l) => ({ kind: "loose", l }) as Item));
    }
    return out;
  }, [lines, me, seen, show]);
}

/** A night in the chat. A: opens where it is. C: opens the episode. */
function NightCard({ n, fold }: { n: Night; fold: boolean }) {
  const { way, lines, go, at, focus } = useLab();
  const [open, setOpen] = useState(way === "a" && !!focus && at === n.key);
  const told = useMemo(() => tell(n, lines), [n, lines]);
  const [aim, setAim] = useState<Aim | null>(null);
  const big = restOf(n, lines) > 20;
  const left = restOf(n, lines) - (big ? 1 : 0);
  if (fold)
    return (
      <button type="button" data-night={n.key} onClick={() => (way === "a" ? setOpen(true) : go({ view: "episode", at: n.key, focus: null }))} className="nd-press flex min-h-[56px] items-center gap-3 rounded-[4px] bg-card px-3 text-left">
        <Poster show={n.show} w={30} />
        <OneLine n={n} />
        <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
      </button>
    );
  if (way === "a" && open)
    return (
      <section data-night={n.key} data-open className="overflow-hidden rounded-[4px]">
        <button type="button" onClick={() => setOpen(false)} className="block w-full text-left">
          <NightTop n={n} small open />
        </button>
        <div className="mt-2 flex flex-col gap-2">
          {told.parts.filter((p) => p.said.length).map((p) => (
            <NightPart key={p.key} p={p} onAnswer={(l) => setAim({ night: n.key, line: l })} />
          ))}
          <After said={told.after} onAnswer={(l) => setAim({ night: n.key, line: l })} />
        </div>
        {aim && <Box aim={aim} onAim={(a) => setAim(a.line ? a : null)} hint="" foot={TAB} />}
      </section>
    );
  return (
    <button type="button" data-night={n.key} onClick={() => (way === "a" ? setOpen(true) : go({ view: "episode", at: n.key, focus: null }))} className="nd-press block w-full overflow-hidden rounded-[4px] bg-card text-left">
      <NightTop n={n} open={way === "a" ? false : undefined} />
      <span className="block px-3 pb-1">
        <TwoLines n={n} count={big ? 3 : 2} />
      </span>
      {left > 0 && <span className="block px-3 pb-3 text-body-small font-bold underline underline-offset-[3px]">{left} more</span>}
    </button>
  );
}
function OneLine({ n }: { n: Night }) {
  const { lines, me } = useLab();
  const one = twoOf(n, lines, me, 1)[0];
  return (
    <span className="min-w-0 flex-1 py-2">
      <span className="type-row block truncate">{n.ep == null ? n.title : `${SHOWS[n.show].name}, ${n.title}`}</span>
      {one && (
        <span className="type-small block truncate text-muted-foreground">
          {nameOf(one.said.line.by, me)}: {one.said.line.text}
        </span>
      )}
    </span>
  );
}

/** Somebody answered you, over everything else in the chat until you've looked. */
function Answered({ over }: { over?: boolean }) {
  const { lines, me, go } = useLab();
  const mine = new Set(lines.filter((l) => l.by === me).map((l) => l.id));
  const a = [...lines].reverse().find((l) => l.answers && mine.has(l.answers) && l.by !== me && l.at != null && l.night === "s12");
  if (!a) return null;
  const m = momentOf(lines.find((l) => l.id === a.answers)!, night(a.night).moments);
  return (
    <button type="button" data-answered onClick={() => go({ view: "bell" })} className={`${over ? "bg-black/55 shadow-[inset_0_2px_0_#fff]" : "chosen"} mx-4 mb-3 flex min-h-[56px] items-center gap-3 self-stretch rounded-[4px] px-3 py-1.5 text-left [width:calc(100%_-_32px)]`}>
      <Face id={a.by} size={34} />
      <span className="min-w-0 flex-1">
        <span className="type-row block truncate">{PEOPLE[a.by].name} answered you</span>
        <span className="type-small block truncate text-foreground/80">
          {a.text}
        </span>
      </span>
      {m && <Photo m={m} size={36} />}
    </button>
  );
}

export function ChatView() {
  const { way, show, at, go, me, couch, focus, seen, case: which } = useLab();
  const only: ShowKey | null = way === "a" ? night(at).show : show;
  const items = useStream(only);
  const nights = items.filter((x) => x.kind === "night");
  // The last two nights stand open; the ones before them are a row each.
  const recent = new Set(nights.slice(way === "a" ? -1 : -2).map((x) => (x.kind === "night" ? x.n.key : "")));
  const latest = (s: ShowKey) => NIGHTS.filter((n) => n.show === s && seen(n, me)).pop();
  const [aim, setAim] = useState<Aim>(() => ({ night: latest(only ?? (which === "sport" ? "patriots" : "survivor"))!.key }));
  // Said to everybody: held for whoever isn't there yet, unless you say it's nothing to do with the show.
  const [wait, setWait] = useState(true);
  useLanding(!focus, `${only}`);
  const shows: ShowKey[] = which === "twelve" ? ["survivor", "traitors", "challenge", "belowdeck"] : [...(which === "sport" ? (["patriots"] as const) : []), "survivor", "belowdeck", "traitors", "challenge"];
  const target = night(aim.night);
  const notYet = way === "c" && !only && target.show !== "patriots" ? couch.filter((x) => x !== me && !seen(target, x)) : [];
  // Somebody said something there since you last looked.
  const newThere = (s: ShowKey) => (which === "caught" && s === "survivor") || (which === "sport" && (s === "patriots" || s === "survivor"));
  const empty = !items.length;
  const fresh = only ? latest(only) : null;
  return (
    <main data-view="chat" className="flex min-h-[calc(100dvh-var(--tl-top,0px))] flex-col" style={{ paddingBottom: (way === "c" && !only ? 0 : TAB) + (notYet.length ? 150 : 80) }}>
      {way === "a" ? (
        <ShowBar show={only!} sub={only === "survivor" ? <Answered over /> : undefined} />
      ) : (
        <header className="sticky top-(--tl-top,0px) z-20 border-b border-border bg-panel-menu">
          <div className="flex h-[56px] items-center gap-3 px-2">
            <button type="button" aria-label="Home" onClick={() => go({ view: "home" })} className="grid size-11 place-items-center">
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <h1 className="type-bar-title min-w-0 flex-1 truncate">Chat</h1>
            <span className="pr-2" style={{ "--tl-ground": "var(--panel-menu)" } as CSSProperties}>
              <Faces ids={couch} size={26} max={4} />
            </span>
          </div>
          <div className="-mt-1 flex gap-2 overflow-x-auto px-4 pb-3 pt-1 [scrollbar-width:none]">
            <button type="button" aria-pressed={!only} onClick={() => go({ show: null })} className={`type-row h-14 min-w-11 flex-none rounded-[3px] px-3 text-body-small ${only ? "bg-card" : "chosen"}`}>
              All
            </button>
            {shows.map((s) => (
              <button key={s} type="button" aria-pressed={only === s} aria-label={SHOWS[s].name} onClick={() => go({ show: only === s ? null : s })} className={`relative flex-none rounded-[3px] ${only && only !== s ? "opacity-50" : ""}`} style={{ boxShadow: only === s ? "0 0 0 2px #fff" : undefined }}>
                <Poster show={s} w={s === "patriots" ? 56 : 40} h={56} />
                {!only && newThere(s) && <i aria-hidden className="absolute -right-1 -top-1 size-3 rounded-full border-2 border-panel-menu bg-white" />}
              </button>
            ))}
          </div>
          <Answered />
        </header>
      )}
      <div className="flex flex-1 flex-col justify-end gap-3 px-4 pt-3">
        {items.map((x, i) => {
          if (x.kind === "held") return <Held key={x.n.key} n={x.n} name={way === "c" && !only} />;
          if (x.kind === "night") return <NightCard key={x.n.key} n={x.n} fold={!recent.has(x.n.key)} />;
          const p = items[i - 1];
          const n = night(x.l.night);
          return <Loose key={x.l.id} l={x.l} first={!(p?.kind === "loose" && p.l.by === x.l.by && p.l.when === x.l.when)} tag={way === "c" && !only ? `on ${SHOWS[n.show].name}, Ep ${n.ep}` : undefined} />;
        })}
        {empty && fresh && way === "c" && (
          <section className="pb-1">
            <button type="button" onClick={() => go({ view: "episode", at: fresh.key })} className="block w-full overflow-hidden rounded-[4px] bg-card text-left">
              <span className="flex items-center gap-3 px-3 pt-3">
                <Poster show={fresh.show} w={40} />
                <span className="min-w-0 flex-1">
                  <span className="type-row block">Episode 3</span>
                  <span className="type-small block text-muted-foreground">{list(couch.filter((c) => c !== me && seen(fresh, c)).map((c) => PEOPLE[c].name))} and you have seen it. Nobody’s said a word</span>
                </span>
              </span>
              <span className="mt-2 block pb-2">
                {fresh.moments.map((m) => (
                  <span key={m.id} className="mx-3 flex min-h-11 items-center border-t border-border text-row font-semibold">
                    <span className="flex-1">{m.name}</span>
                    <span className="text-body-small font-normal text-muted-foreground">{m.what}</span>
                  </span>
                ))}
              </span>
            </button>
          </section>
        )}
        {empty && way === "a" && (
          <div className="flex-1 pt-40 text-center">
            <p className="type-caption text-num">No messages yet</p>
            <p className="mt-2 text-row text-muted-foreground">Say something about Episode 3</p>
          </div>
        )}
      </div>
      <Box
        aim={aim}
        onAim={setAim}
        loose={way === "c" && !only}
        hint={way === "a" ? "Message the couch" : only ? `Say something about ${target.ep == null ? "the game" : target.title}` : "Say something"}
        foot={way === "c" && !only ? 0 : TAB}
        where={
          notYet.length > 0 && (
            <div data-wait className="pb-2">
              <p className="flex items-center gap-2 text-body-small">
                <Faces ids={notYet} size={22} max={3} />
                <span className="min-w-0 flex-1 text-muted-foreground">
                  <b className="font-bold text-foreground">{list(notYet.map((x) => PEOPLE[x].name))}</b> {notYet.length > 1 ? "haven’t" : "hasn’t"} seen {SHOWS[target.show].name}, {target.title}
                </span>
              </p>
              <div role="radiogroup" aria-label="Who reads it" className="mt-2 grid grid-cols-2 overflow-hidden rounded-[3px] bg-card">
                {([[true, "Wait until they have"], [false, "Show it now"]] as const).map(([k, word]) => (
                  <button key={word} type="button" role="radio" aria-checked={wait === k} onClick={() => setWait(k)} className={`h-10 text-body-small font-semibold ${wait === k ? "chosen" : "text-muted-foreground"}`}>
                    {word}
                  </button>
                ))}
              </div>
            </div>
          )
        }
      />
      {(way === "a" || only) && <Tabs on="chat" show={only ?? "survivor"} />}
    </main>
  );
}

// ---------- the couch's shows, and Tonight ----------

/** Home's end, where the couch is. A and B: a line a show, since there's nowhere else that has them all. C: the last word, and the way in. */
export function HomeView() {
  const { way, lines, me, seen, go, case: which } = useLab();
  const order: ShowKey[] = which === "sport" ? ["patriots", "survivor", "belowdeck", "traitors"] : ["survivor", "belowdeck", "traitors"];
  const lastOf = (s: ShowKey) => {
    const nights = NIGHTS.filter((n) => n.show === s && lines.some((l) => l.night === n.key));
    const n = nights[nights.length - 1];
    return n ? { n, l: [...lines].reverse().find((l) => l.night === n.key && l.text && l.by !== me) } : null;
  };
  useLanding(false, "home");
  return (
    <main data-view="home" className="min-h-[calc(100dvh-var(--tl-top,0px))] pb-10">
      <header className="relative isolate h-[292px] overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element -- the lab's local picture */}
        <img src={SHOWS.survivor.back} alt="" className="absolute inset-0 -z-10 size-full object-cover" style={{ objectPosition: "52% 20%" }} />
        <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(6,8,12,.6),rgba(6,8,12,.15)_40%,var(--background))]" />
        <div className="flex h-14 items-center gap-1 px-4">
          <b className="type-row flex-1">Couch Club</b>
          {way === "c" && (
            <button type="button" aria-label="Chat" data-door-chat onClick={() => go({ view: "chat", show: null })} className="relative grid size-11 place-items-center">
              <MessageCircle className="size-6" aria-hidden />
              <i aria-hidden className="absolute right-2 top-2 size-2.5 rounded-full bg-white" />
            </button>
          )}
          <button type="button" aria-label="Notifications" onClick={() => go({ view: "notes" })} className="relative grid size-11 place-items-center">
            <Bell className="size-6" aria-hidden />
          </button>
          <Face id={me} size={34} />
        </div>
        <div className="absolute inset-x-4 bottom-4">
          <p className="type-title tl-52 text-white">Survivor</p>
          <p className="mt-2 text-row font-bold">{seen(night("s12"), me) ? "Up next: Episode 13" : "Up next: Episode 12"}</p>
          <p className="text-body-small text-white/80">{seen(night("s12"), me) ? "Wednesday, 8 PM" : "Riley and Alex have seen it"}</p>
        </div>
      </header>
      <section className="px-4 pt-6">
        {way === "c" ? (
          <CouchDoor />
        ) : (
          <>
            <h2 className="type-section">Chat</h2>
            <div className="mt-2">
              {order.map((s) => {
                const x = lastOf(s);
                if (!x) return null;
                if (!seen(x.n, me))
                  return (
                    <div key={s} className="border-b border-border last:border-b-0">
                      <Held n={x.n} plain name />
                    </div>
                  );
                return (
                  <button key={s} type="button" data-couch-show={s} onClick={() => go({ view: way === "a" ? "chat" : "episode", at: x.n.key, show: s, focus: null })} className="nd-press flex w-full items-center gap-3 border-b border-border py-3 text-left last:border-b-0">
                    <Poster show={s} w={36} />
                    <span className="min-w-0 flex-1">
                      <span className="type-small block text-muted-foreground">
                        {x.n.ep == null ? x.n.title : `${SHOWS[s].name}, ${x.n.title}`}
                      </span>
                      {x.l && (
                        <span className="mt-0.5 flex items-center gap-2">
                          <Face id={x.l.by} size={22} />
                          <span className="type-row line-clamp-2 min-w-0 flex-1">{x.l.text}</span>
                        </span>
                      )}
                    </span>
                    <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
function CouchDoor() {
  const { lines, me, go, seen } = useLab();
  const last = [...lines].reverse().filter((l) => l.by !== me && l.text && !l.answers && seen(night(l.night), me)).slice(0, 2).reverse();
  return (
    <button type="button" onClick={() => go({ view: "chat", show: null })} className="nd-press block w-full text-left">
      <span className="flex items-center justify-between">
        <span className="type-section">Chat</span>
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
      </span>
      <span className="mt-3 flex flex-col gap-2.5">
        {last.map((l) => (
          <span key={l.id} className="flex items-start gap-2.5">
            <Face id={l.by} size={34} />
            <span className="min-w-0 flex-1">
              <span className="type-row block">{l.text}</span>
              <span className="type-small block text-muted-foreground">
                {PEOPLE[l.by].name} on {SHOWS[night(l.night).show].name}
                {night(l.night).ep == null ? "" : `, ${night(l.night).title}`}
              </span>
            </span>
          </span>
        ))}
      </span>
    </button>
  );
}

/** Between episodes, on the show's Tonight: the last night as one card, in every way. In way B what's said since is here too: there's no chat
 *  for it to be in. */
export function BetweenView() {
  const { way, lines, at, me, seen } = useLab();
  const n = night(at);
  const loose = lines.filter((l) => l.night === at && l.when);
  const [aim, setAim] = useState<Aim>({ night: at });
  useLanding(false, at);
  return (
    <main data-view="between" className="min-h-[calc(100dvh-var(--tl-top,0px))]" style={{ paddingBottom: TAB + (way === "b" ? 90 : 24) }}>
      <ShowBar show={n.show} />
      <div className="px-4 pt-5">
        <h1 className="type-section">Episode {n.ep! + 1}</h1>
        <p className="mt-1.5 text-row text-muted-foreground">Wednesday, 8 PM</p>
        <button type="button" className="mt-4 flex h-[52px] w-full items-center justify-center rounded-[3px] bg-chyron type-button text-chyron-foreground">Set your lineup</button>
        <h2 className="type-section mt-8 text-headline-sub">Last time</h2>
        <div className="mt-3">
          {seen(n, me) ? <NightCard n={n} fold={false} /> : <Held n={n} plain />}
        </div>
        {way === "b" && (
          <section className="mt-6">
            <h2 className="type-section text-headline-sub">Before Episode {n.ep! + 1}</h2>
            <div className="mt-3 flex flex-col gap-2.5">
              {loose.map((l) => (
                <Loose key={l.id} l={l} />
              ))}
            </div>
          </section>
        )}
      </div>
      {way === "b" && <Box aim={aim} onAim={setAim} hint={`Say something before Episode ${n.ep! + 1}`} foot={TAB} />}
      <Tabs on="tonight" show={n.show} />
    </main>
  );
}

// ---------- somebody answered you ----------

function exchange(lines: Line[], me: string) {
  const mine = new Set(lines.filter((l) => l.by === me).map((l) => l.id));
  const a = lines.find((l) => l.answers && mine.has(l.answers) && l.by !== me && l.night === "s12") ?? null;
  return a && { a, l: lines.find((x) => x.id === a.answers)! };
}

/** The phone, locked. */
export function PushView() {
  const { lines, me, go } = useLab();
  const x = exchange(lines, me);
  if (!x) return null;
  return (
    <main data-view="push" className="relative isolate flex h-[calc(100dvh-var(--tl-top,0px))] flex-col items-center bg-[radial-gradient(120%_80%_at_50%_110%,#26304a,#07090e_70%)] px-3 pt-20 text-white">
      <p className="text-row font-semibold text-white/80">Thursday, December 10</p>
      <p className="mt-1 tl-84 font-light leading-none tracking-[-0.03em] tabular-nums">9:41</p>
      <button type="button" data-push onClick={() => go({ view: "bell" })} className="nd-press mt-16 flex w-full items-start gap-3 rounded-[18px] bg-white/14 p-3.5 text-left">
        <span className="type-caption grid size-10 flex-none place-items-center rounded-[9px] bg-chyron text-badge leading-[.95] text-chyron-foreground">Game your show</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <b className="text-row font-bold">{PEOPLE[x.a.by].name} answered you</b>
            <span className="text-detail text-white/65">now</span>
          </span>
          <span className="block text-row leading-snug">{x.a.text}</span>
          <span className="mt-0.5 block text-body-small text-white/70">Survivor, Episode 12</span>
        </span>
      </button>
    </main>
  );
}

/** Where a notification lands, the same from the phone's lock screen and from the bell: what it was about, the two of you, and the box. */
export function AnswerView() {
  const { lines, me, go, way } = useLab();
  const x = exchange(lines, me);
  const [aim, setAim] = useState<Aim>(() => ({ night: "s12", line: x?.a }));
  if (!x) return null;
  const n = night(x.l.night);
  const m = momentOf(x.l, n.moments);
  const s = { line: x.l, answers: lines.filter((l) => l.answers === x.l.id || lines.some((y) => y.id === l.answers && y.answers === x.l.id)) };
  return (
    <main data-view="bell" className="flex min-h-[calc(100dvh-var(--tl-top,0px))] flex-col" style={{ paddingBottom: 200 }}>
      <header className="flex h-14 items-center gap-1 border-b border-border bg-panel-menu px-2">
        <button type="button" aria-label="Home" onClick={() => go({ view: "home" })} className="grid size-11 place-items-center">
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <h1 className="type-bar-title flex-1">{PEOPLE[x.a.by].name} answered you</h1>
      </header>
      <button type="button" data-door-night onClick={() => go({ view: way === "a" ? "chat" : "episode", at: n.key, show: "survivor", focus: x.l.id })} className="nd-press relative isolate flex w-full items-center gap-4 overflow-hidden px-4 py-5 text-left">
        {/* eslint-disable-next-line @next/next/no-img-element -- the lab's local picture */}
        <img src={SHOWS.survivor.back} alt="" aria-hidden className="absolute inset-0 -z-10 size-full object-cover opacity-45" style={{ objectPosition: "50% 24%" }} />
        <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(6,8,12,.35),var(--background))]" />
        {m && <Photo m={m} size={88} />}
        <span className="min-w-0 flex-1">
          <span className="type-caption block text-num-lead text-white">{m?.name}</span>
          <span className="mt-1.5 block text-row text-white/85">{m?.what}</span>
          <span className="mt-2 flex items-center gap-1 text-body-small font-bold text-white">
            Survivor, {n.title} <ChevronRight className="size-4" aria-hidden />
          </span>
        </span>
      </button>
      <div className="px-4 pt-3">
        <Thread s={s} onAnswer={(l) => setAim({ night: n.key, line: l })} />
      </div>
      <Box aim={aim} onAim={setAim} hint={`Answer ${PEOPLE[x.a.by].name}`} still />
    </main>
  );
}

/** The bell. An answer to you can be answered from its row; that you were heard is said once a night, and asks for nothing. */
export function NotesView() {
  const { lines, me, go } = useLab();
  const x = exchange(lines, me);
  return (
    <main data-view="notes" className="min-h-[calc(100dvh-var(--tl-top,0px))]">
      <header className="flex h-14 items-center gap-1 border-b border-border bg-panel-menu px-2">
        <button type="button" aria-label="Home" onClick={() => go({ view: "home" })} className="grid size-11 place-items-center">
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <h1 className="type-bar-title flex-1">Notifications</h1>
      </header>
      <div className="px-4">
        {x && (
          <div className="flex items-start gap-3 border-b border-border py-4">
            <Face id={x.a.by} size={40} />
            <span className="min-w-0 flex-1">
              <span className="type-row block">{PEOPLE[x.a.by].name} answered you</span>
              <span className="mt-0.5 block text-row">{x.a.text}</span>
              <span className="type-small mt-1 block text-muted-foreground">Survivor, Episode 12 · 9:52 PM</span>
            </span>
            <button type="button" onClick={() => go({ view: "bell" })} className="h-11 flex-none rounded-[3px] bg-card px-4 type-button outline-1 -outline-offset-1 outline-input">
              Answer
            </button>
          </div>
        )}
        <div className="flex items-start gap-3 border-b border-border py-4">
          <Face id="casey" size={40} />
          <span className="min-w-0 flex-1">
            <span className="type-row block">Casey watched Episode 12 and heard what you said</span>
            <span className="type-small mt-1 block text-muted-foreground">Survivor · 9:50 PM</span>
          </span>
        </div>
        <div className="flex items-start gap-3 py-4 text-muted-foreground">
          <Poster show="survivor" w={40} />
          <span className="min-w-0 flex-1">
            <span className="type-row block">Results are in for Episode 12</span>
            <span className="type-small mt-1 block">Survivor · Thu 10:20 AM</span>
          </span>
        </div>
      </div>
    </main>
  );
}

export function View({ start, still }: { start: number; still: boolean }): ReactNode {
  const { view, at, show, way, me } = useLab();
  const k = `${view}-${at}-${way}-${me}`;
  if (view === "live" || view === "later") return <Watching key={k} later={view === "later"} start={start || t("1:22:20")} still={still} />;
  if (view === "episode") return <EpisodeView key={k} />;
  if (view === "chat") return <ChatView key={`${k}-${show}`} />;
  if (view === "home") return <HomeView key={k} />;
  if (view === "between") return <BetweenView key={k} />;
  if (view === "push") return <PushView />;
  if (view === "notes") return <NotesView />;
  return <AnswerView key={k} />;
}
