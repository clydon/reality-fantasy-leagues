"use client";

// A room's draft (docs/design-round/guests-shape.md, "Running a room"): tonight's two teams on their own halves, everybody who scores a tap
// away. Blind: everyone at once, in secret, then every animal goes to who it picked. In turns: whose turn it is, what everybody has, and your
// own list to line up while you wait. Real players, their real averages before that night (night/route.ts). Local development only.
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Check, ChevronRight } from "lucide-react";
import { colourField } from "../../sports/team-field";
import { Face } from "../../show/parts";
import { StartWord, startWord } from "@/lib/sports/make-game";
import { CHEERS } from "./board";
import { BLIND_S, TURN_S, blindTeams, eachOf, orderOf, shortOf, teamsFrom, turnsOf, YOURS, type DraftRow, type Teams } from "./games";
import { Pet } from "./pet";
import { Bar, Crowd, Fields, Fit, useFilm } from "./room";
import { ordinal, type Drafted, type Guest, type Night } from "./night";

const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, Math.ceil(s)) % 60).padStart(2, "0")}`;

/** What's left of the time: the page's one bar, white, and red for the last of it. */
function Left({ share, late = false }: { share: number; late?: boolean }) {
  return (
    <span aria-hidden className="block h-1 w-full overflow-hidden rounded-[2px] bg-white/25">
      <i className={`block h-full origin-left transition-transform duration-200 ease-linear ${late ? "bg-live" : "bg-white"}`} style={{ transform: `scaleX(${Math.max(0, Math.min(1, share))})` }} />
    </span>
  );
}

/** One player on their team's half: the face, the name fans use, and what they make a game. `n`: your first, second, third. */
function Tile({ p, pool, n, taken, onTap }: { p: Drafted; pool: Drafted[]; n?: number | "in"; taken?: string; onTap?: () => void }) {
  return (
    <button
      type="button"
      data-player={p.name}
      data-id={p.id}
      aria-pressed={n != null}
      aria-label={`${p.full}, ${p.pos}, ${p.avg} points a game`}
      disabled={!!taken || !onTap}
      onClick={onTap}
      className={`nd-press relative flex h-[56px] w-full items-center gap-2 overflow-hidden rounded-[3px] pr-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-white ${n != null ? "bg-white/[.3] shadow-[inset_0_3px_0_#fff]" : taken ? "bg-[rgba(6,8,12,.3)]" : "bg-[rgba(6,8,12,.46)]"}`}
    >
      <span className="relative block h-full w-[46px] flex-none">
        <Face src={p.photo} name={p.number ?? p.name} out={!!taken} className={`size-full ${taken ? "opacity-40" : ""}`} />
        {taken && (
          <span className="gl-land absolute inset-0 grid place-items-center">
            <Pet id={taken} size={32} />
          </span>
        )}
        {n != null && <span className="gl-roll absolute left-1 top-1.5 grid size-5 place-items-center rounded-full bg-white text-detail font-extrabold leading-none text-[#06080c]">{n === "in" ? <Check className="size-3.5" strokeWidth={4} aria-hidden /> : n}</span>}
      </span>
      <span className={`min-w-0 flex-1 ${taken ? "opacity-45" : ""}`}>
        <b className="type-caption gl-20 block truncate leading-none">{shortOf(p, pool)}</b>
        <span className="mt-1 flex items-baseline justify-between leading-none">
          <small className="text-detail leading-none text-white/80">
            {p.pos}
            {p.number && ` #${p.number}`}
          </small>
          <b className="type-num text-num leading-none">{p.avg.toFixed(1)}</b>
        </span>
      </span>
    </button>
  );
}

/** Both teams, a column each on its own half, the ones who make the most first. */
function Pool({ night, tile }: { night: Night; tile: (p: Drafted) => { n?: number | "in"; taken?: string; onTap?: () => void } }) {
  return (
    <div className="grid grid-cols-2 gap-x-3" data-pool>
      {night.sides.map((s, i) => (
        <section key={s.id} aria-label={s.short}>
          <h2 className="mb-1.5 flex items-baseline justify-between px-0.5">
            <span className="type-caption gl-20 leading-none">{s.short}</span>
            <span className="text-detail text-white/80">points a game</span>
          </h2>
          <ul className="flex flex-col gap-[5px]">
            {night.pool
              .filter((p) => p.side === i)
              .map((p) => (
                <li key={p.id}>
                  <Tile p={p} pool={night.pool} {...tile(p)} />
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** The ones you have, or still have room for. */
function Slots({ night, ids, of, onDrop }: { night: Night; ids: string[]; of: number; onDrop?: (id: string) => void }) {
  return (
    <span className="flex flex-none gap-1" data-slots={ids.length}>
      {Array.from({ length: of }, (_, i) => {
        const p = night.pool.find((x) => x.id === ids[i]);
        return p ? (
          <button key={p.id} type="button" disabled={!onDrop} aria-label={`Take ${p.full} out`} onClick={() => onDrop?.(p.id)} className="gl-land relative block h-[58px] w-11 overflow-hidden rounded-[3px] bg-white/[.24] shadow-[inset_0_3px_0_#fff]">
            <Face src={p.photo} name={p.name} className="absolute inset-x-0 bottom-0 top-[3px] h-[55px] w-full" />
          </button>
        ) : (
          <span key={i} aria-hidden className="block h-[58px] w-11 rounded-[3px] bg-[rgba(6,8,12,.4)] shadow-[inset_0_0_0_1.5px_rgba(255,255,255,.4)]" />
        );
      })}
    </span>
  );
}

const Page = ({ night, data, children }: { night: Night; data: string; children: React.ReactNode }) => (
  <main data-draft={data} className="dark relative isolate flex h-[100svh] min-h-[600px] flex-col overflow-hidden bg-[#06080c] text-white">
    <span className="absolute inset-0 -z-10">
      <Fields sides={night.sides} lit="both" />
      <span aria-hidden className="absolute inset-0 block bg-[rgba(6,8,12,.42)]" />
    </span>
    {children}
  </main>
);

// ---- blind: everyone at once, in secret ----

/** Pick three in secret: both teams whole on one page, who's done along the top, the clock. Then everyone's at once. */
export function Blind({ night, room, says, film = false, picked = [], locked = false, late = false, onDone }: { night: Night; room: Guest[]; film?: boolean; /** Already in your three. */ picked?: string[]; locked?: boolean; /** Whoever the host's left out isn't on the page; it says so once. */ says?: string; /** Came after the rest had seen theirs: there's till the game starts. */ late?: boolean; onDone?: (mine: string[]) => void }) {
  const t = useFilm(film, 100);
  const [mine, setMine] = useState<string[]>(picked);
  const [done, setDone] = useState(locked);
  const [doneAt, setDoneAt] = useState(0);
  const others = room.filter((g) => !g.you);
  // The rest are in over the film, all but the last few until you are.
  const since = done ? t - doneAt : 0;
  const inNow = late ? others.length : !film ? Math.round(others.length * (locked ? 0.72 : 0.45)) : Math.min(others.length, Math.floor(others.length * Math.min(0.62, 0.2 + t / 12000)) + (done ? Math.ceil((since / 1500) * others.length) : 0));
  const isIn = new Set(others.filter((_, i) => (i * 7) % others.length < inNow).map((g) => g.id));
  const all = done && inNow >= others.length;
  const total = done ? inNow + 1 : inNow;
  const s = late ? 251 : (film ? 108 : 74) - t / 1000;
  useEffect(() => {
    if (!all || !onDone) return;
    const id = setTimeout(() => onDone(mine), 700);
    return () => clearTimeout(id);
  }, [all, onDone, mine]);
  const tap = (p: Drafted) => {
    if (done) return;
    setMine((m) => (m.includes(p.id) ? m.filter((x) => x !== p.id) : m.length < 3 ? [...m, p.id] : m));
  };
  const left = 3 - mine.length;
  const crowd = room.length > 12;
  return (
    <Page night={night} data={done ? "in" : late ? "late" : "blind"}>
      <header className="flex-none px-4 pt-4">
        <div className="flex items-end justify-between gap-3">
          <h1 className="type-title gl-34 leading-none">{late ? "Pick 3 players" : "Pick 3 in secret"}</h1>
          <b role="timer" className="type-score gl-34 flex-none leading-none">
            {clock(s)}
          </b>
        </div>
        <div className="mt-2.5">
          <Left share={late ? 0.6 : s / BLIND_S} late={s < 15} />
        </div>
        <div className="flex h-10 items-center gap-2.5 text-body font-semibold" data-in={total}>
          {late ? (
            <>You&rsquo;re in time. You&rsquo;ve got till {startWord(night.league)}</>
          ) : (
            <>
              <span className="flex-none">
                <b className="type-num text-num">{total}</b> of {room.length} are in
              </span>
              {!crowd && (
                <span className="flex min-w-0 flex-1 justify-end gap-[3px]">
                  {room.map((g) => {
                    const on = g.you ? done : isIn.has(g.id);
                    return (
                      <span key={`${g.id}${on}`} className={`${on ? "gl-hop" : "opacity-35 grayscale"} ${g.you ? "rounded-[3px] outline-2 outline-offset-1 outline-white" : ""}`}>
                        <Pet id={g.id} size={18} />
                      </span>
                    );
                  })}
                </span>
              )}
            </>
          )}
        </div>
      </header>
      <div className={`min-h-0 flex-1 overflow-y-auto px-4 pb-3 pt-0.5 [scrollbar-width:none] ${done ? "opacity-70" : ""} transition-opacity duration-300`}>
        <Pool night={night} tile={(p) => ({ n: mine.includes(p.id) ? "in" : undefined, onTap: () => tap(p) })} />
      </div>
      <footer className="flex-none bg-[linear-gradient(transparent,rgba(6,8,12,.7)_18%)] px-4 pb-[calc(14px+env(safe-area-inset-bottom,0px))] pt-3">
        <div className="flex items-center gap-2.5">
          <Slots night={night} ids={mine} of={3} onDrop={done ? undefined : (id) => setMine((m) => m.filter((x) => x !== id))} />
          <div className="min-w-0 flex-1">
            {done ? (
              <div className="flex h-[66px] items-center gap-2">
                <span role="status" className="min-w-0 flex-1 leading-snug">
                  <b className="type-caption gl-26 block leading-none">You&rsquo;re in</b>
                  <span className="mt-1.5 block text-body-small font-semibold text-white/85">{all ? "So is everyone" : room.length - total === 1 ? "Waiting for one more" : `Waiting for ${room.length - total} more`}</span>
                </span>
                <button type="button" data-change onClick={() => setDone(false)} className="nd-press h-11 flex-none rounded-[3px] px-3.5 text-row font-bold outline-1 -outline-offset-1 outline-white/50">
                  Change
                </button>
              </div>
            ) : left ? (
              <Bar disabled title={`Pick ${left} more`} line={says ?? "Any three you like"} tone="glass" data="more" />
            ) : (
              <Bar
                title="Lock them in"
                line="Nobody sees them yet"
                onClick={() => {
                  setDoneAt(t);
                  setDone(true);
                }}
                data="lock"
              />
            )}
          </div>
        </div>
        <p className="mt-2 text-center text-body-small text-white/85">{late ? `The others have theirs. You’ll see them at ${startWord(night.league)}` : "Out of time? The computer fills in the rest"}</p>
      </footer>
    </Page>
  );
}

/** Who had whom: each player with everyone who picked them. */
function sharesOf(teams: Teams, night: Night) {
  const by = new Map<string, string[]>();
  for (const [who, ids] of teams) for (const id of ids) by.set(id, [...(by.get(id) ?? []), who]);
  return [...by].map(([id, who]) => ({ p: night.pool.find((x) => x.id === id)!, who })).sort((a, b) => b.who.length - a.who.length || b.p.avg - a.p.avg);
}

/** Everyone's at once: the ones a single person had first, then up to the one the most of you did, each animal jumping to who it picked. */
export function Reveal({ night, room, teams, film = false, onOn }: { night: Night; room: Guest[]; teams: Teams; film?: boolean; onOn?: () => void }) {
  const t = useFilm(film, 60);
  const [short] = useState(() => typeof window !== "undefined" && window.innerHeight < 740);
  const you = room.find((g) => g.you)!;
  const all = useMemo(() => sharesOf(teams, night), [teams, night]);
  const crowd = room.length > 12;
  const many = short ? 5 : crowd ? 7 : 8;
  // Whoever only one person had is its own line; yours is never left off the list.
  const few = room.length <= 6;
  const rows = all.filter((x) => few || x.who.length > 1).slice(0, many);
  const alone = few ? [] : all.filter((x) => x.who.length === 1);
  const rest = all.length - rows.length - alone.length;
  const start = 900 + (alone.length ? 900 : 0);
  const step = 430;
  const shown = (ms: number) => !film || t > ms;
  const over = start + rows.length * step + 500;
  const nameOf = (id: string) => (id === you.id ? "you" : (room.find((g) => g.id === id)?.name ?? ""));
  const mine = teams.get(you.id)!;
  // Who's nearest to you.
  const two = [...teams].filter(([id, xs]) => id !== you.id && xs.filter((x) => mine.includes(x)).length === 2).map(([id]) => nameOf(id));
  const any = [...teams].some(([id, xs]) => id !== you.id && xs.some((x) => mine.includes(x)));
  const same = [...teams].filter(([id, xs]) => id !== you.id && xs.every((x) => mine.includes(x)));
  const says = same.length === 1 ? `${nameOf(same[0][0])} has the same three` : same.length ? `${same.length} others have the same three` : !any ? "Nobody has any of yours" : !two.length ? "Nobody else has your three" : `Nobody else has your three. ${two.length > 2 ? `${two.length} people have` : two.length === 2 ? `${two.join(" and ")} have` : `${two[0]} has`} two`;
  const most = rows[0]?.who.length ?? 1;
  const wide = 234;
  const lines = crowd ? 2 : 1;
  const size = Math.max(11, Math.min(crowd ? 18 : 24, Math.floor(wide / Math.ceil(most / lines)) - 2));
  const tall = crowd ? 68 : few ? 66 : 62;
  return (
    <main data-reveal={over > 0 && shown(over) ? "done" : "going"} className="dark relative isolate flex h-[100svh] min-h-[600px] flex-col overflow-hidden bg-[#06080c] text-white">
      <span className="absolute inset-0 -z-10">
        <Fields sides={night.sides} />
        <span aria-hidden className="absolute inset-0 block bg-[rgba(6,8,12,.62)]" />
      </span>
      <h1 className="type-title flex-none px-4 pt-4">
        <span key={shown(850) ? "picks" : "in"} className={film ? "gl-in block" : "block"}>
          <Fit max={64}>{shown(850) ? "Who everyone picked" : "Everyone’s in"}</Fit>
        </span>
      </h1>
      <ol className="mt-3 flex min-h-0 flex-1 flex-col gap-1.5 px-4">
        {rows.map((x, i) => {
          const at = start + (rows.length - 1 - i) * step;
          const yours = x.who.includes(you.id);
          const who = yours ? [you.id, ...x.who.filter((w) => w !== you.id)] : x.who;
          return (
            <li key={x.p.id} data-had={x.p.name} data-count={x.who.length} className="relative flex-none overflow-hidden rounded-[3px]" style={{ height: tall }}>
              {shown(at) && (
                <span className={`absolute inset-0 flex items-stretch gap-2.5 ${yours ? "shadow-[inset_0_3px_0_#fff]" : ""} ${film ? "gl-fade" : ""}`} style={{ background: `linear-gradient(90deg, ${colourField(`#${night.sides[x.p.side].color}`, "lit", !x.p.side)}, ${colourField(`#${night.sides[x.p.side].color}`, "rest", !x.p.side)} 80%)` }}>
                  <Face src={x.p.photo} name={x.p.name} className={`w-[54px] flex-none ${yours ? "mt-[3px]" : ""}`} />
                  <span className="min-w-0 flex-1 py-2">
                    <b className="type-caption gl-20 block leading-none">{shortOf(x.p, night.pool)}</b>
                    <span className="mt-1.5 flex flex-wrap gap-0.5" style={{ width: wide }}>
                      {who.map((id, k) => (
                        <span key={id} className={`block ${film ? "gl-fly" : ""} ${id === you.id ? "relative z-10 rounded-[3px] outline-2 outline-white" : ""}`} style={{ "--gl-far": `${(rows.length - i) * 40 + 160}px`, animationDelay: `${120 + k * (crowd ? 14 : 45)}ms` } as CSSProperties}>
                          <Pet id={id} size={size} />
                        </span>
                      ))}
                    </span>
                  </span>
                  <b className="type-score gl-30 self-center pr-3 leading-none">{x.who.length}</b>
                </span>
              )}
            </li>
          );
        })}
        {(alone.length > 0 || rest > 0) && shown(900) && (
          <li data-alone className={`flex-none pt-1 text-body ${film ? "gl-in" : ""}`}>
            {alone.length > 0 && !crowd && (
              <span className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                {alone.slice(0, short ? 2 : 4).map((x) => (
                  <span key={x.p.id} className="flex items-center gap-2">
                    <Pet id={x.who[0]} size={24} />
                    <span>
                      Only {nameOf(x.who[0])}: <b className="font-bold">{shortOf(x.p, night.pool)}</b>
                    </span>
                  </span>
                ))}
              </span>
            )}
            {(crowd ? alone.length + rest : rest) > 0 && <span className="block text-white/85">{crowd ? alone.length + rest : rest} more players on somebody&rsquo;s team</span>}
          </li>
        )}
      </ol>
      {/* The room, at the foot, till everyone's gone up to who they picked. */}
      {film && !shown(over) && <Crowd people={room} all={room} said={null} cheer={!shown(850)} cap={crowd ? 26 : 44} className="!absolute inset-x-4 bottom-5 h-[118px]" />}
      <footer className={`flex-none px-4 pb-[calc(14px+env(safe-area-inset-bottom,0px))] pt-2 transition-opacity duration-300 ${shown(over) ? "" : "pointer-events-none opacity-0"}`}>
        <div className="flex items-center gap-3">
          <Slots night={night} ids={mine} of={3} />
          <p className="min-w-0 flex-1 text-body font-bold leading-snug">{says.replace(/^./, (c) => c.toUpperCase())}</p>
        </div>
        <div className="mt-3">
          <Bar title="On to the game" line={`${StartWord(night.league)} in 4 minutes`} onClick={onOn} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} data="on" />
        </div>
      </footer>
    </main>
  );
}

// ---- in turns ----

/** Everyone in it and what they have, whose turn it is lit. Up to three people it's a row each. */
function Board({ night, order, teams, each, now, away, cheer }: { night: Night; order: Guest[]; teams: Teams; each: number; now: string | null; away: Set<string>; cheer: Record<string, string> }) {
  const few = order.length <= 3;
  return (
    <ol data-board-of={order.length} className={few ? "flex flex-col gap-1" : "grid gap-1"} style={few ? undefined : { gridTemplateColumns: `repeat(${order.length}, minmax(0, 1fr))` }}>
      {order.map((g) => {
        const has = teams.get(g.id) ?? [];
        const on = now === g.id;
        return (
          <li key={g.id} data-seat={g.id} className={`relative rounded-[3px] transition-colors duration-200 ${on ? "bg-white/[.26]" : "bg-[rgba(6,8,12,.42)]"} ${few ? "flex h-[52px] items-center gap-1.5 px-1.5" : "flex flex-col items-center gap-1 px-0.5 pb-1 pt-1.5"}`}>
            {cheer[g.id] && <span key={cheer[g.id]} className="gl-cheers gl-26 pointer-events-none absolute left-1/2 top-0 z-10">{cheer[g.id].slice(0, 2)}</span>}
            <span key={`${on}`} className={`${on ? "gl-hop" : ""} ${away.has(g.id) ? "opacity-40 grayscale" : ""} ${g.you ? "rounded-[3px] outline-2 outline-offset-1 outline-white" : ""}`}>
              <Pet id={g.id} size={few ? 34 : 32} />
            </span>
            {few && <b className="w-14 truncate text-body-small font-bold">{g.you ? "You" : g.name}</b>}
            {!few && <span className="max-w-full truncate text-badge font-semibold leading-tight">{g.you ? "You" : g.name}</span>}
            {Array.from({ length: each }, (_, i) => {
              const p = night.pool.find((x) => x.id === has[i]);
              return (
                <span key={p?.id ?? i} className={`relative block overflow-hidden rounded-[2px] ${few ? "h-10 w-[46px]" : "h-[38px] w-full"} ${p ? "gl-land" : "bg-white/[.08]"}`} style={p ? { background: colourField(`#${night.sides[p.side].color}`, "lit", !p.side) } : undefined}>
                  {p && <Face src={p.photo} name={p.name} className="mx-auto h-full w-[46px] max-w-full" />}
                </span>
              );
            })}
          </li>
        );
      })}
    </ol>
  );
}

/** The room taking turns: whose turn, what everyone has, both teams. While you wait a tap lines a player up; on your turn the first of them
 *  still there is one tap. Nobody waits on someone who's gone. */
export function Turns({ night, room, film = false, from = 0, list = [], gone = "g:dee", onDone }: { night: Night; room: Guest[]; film?: boolean; /** How many turns have been. */ from?: number; list?: string[]; /** Whose phone has gone. */ gone?: string; onDone?: () => void }) {
  const [want, setWant] = useState<string[]>(list);
  const [k, setK] = useState(from);
  const [took, setTook] = useState<string[]>([]);
  const [cheer, setCheer] = useState<Record<string, string>>({});
  const order = useMemo(() => orderOf(room), [room]);
  const each = eachOf("turns", order.length);
  const turns = useMemo(() => turnsOf(night, room, [...took, ...want]), [night, room, took, want]);
  const now = turns[k] ?? null;
  const been = turns.slice(0, k);
  const you = room.find((g) => g.you)!;
  const taken = useMemo(() => new Map(been.map((t) => [t.id, t.who])), [been]);
  const yours = now?.who === you.id;
  const next = turns.findIndex((t, i) => i > k && t.who === you.id);
  const s = useTurnClock(k, film);
  const away = useMemo(() => new Set(order.some((g) => g.id === gone) ? [gone] : []), [order, gone]);
  const last = been.at(-1) ?? null;
  const nameOf = (id: string) => (id === you.id ? "You" : (room.find((g) => g.id === id)?.name ?? ""));
  const lined = want.filter((id) => !taken.has(id));
  const best = night.pool.find((p) => p.id === lined[0]) ?? night.pool.find((p) => !taken.has(p.id))!;
  // The film's others: each takes a moment, and whoever's gone takes less.
  useEffect(() => {
    if (!film || !now || yours) return;
    const id = setTimeout(() => setK((x) => x + 1), away.has(now.who) ? 1100 : 1500 + (k % 3) * 350);
    return () => clearTimeout(id);
  }, [film, now, yours, away, k]);
  useEffect(() => {
    if (!film || now || !onDone) return;
    const id = setTimeout(onDone, 1600);
    return () => clearTimeout(id);
  }, [film, now, onDone]);
  // Somebody says something about the pick that's just landed.
  useEffect(() => {
    if (!film || !last || k % 2) return;
    const id = setTimeout(() => setCheer((c) => ({ ...c, [last.who]: `${CHEERS[(k / 2) % 3]}${k}` })), 500);
    return () => clearTimeout(id);
  }, [film, last, k]);
  const take = (id: string) => {
    setTook((x) => [...x, id]);
    setWant((x) => x.filter((y) => y !== id));
    setK((x) => x + 1);
  };
  const tap = (p: Drafted) => (yours ? take(p.id) : setWant((x) => (x.includes(p.id) ? x.filter((y) => y !== p.id) : [...x.filter((y) => !taken.has(y)), p.id].slice(0, 3))));
  const word = (id: string) => {
    const p = night.pool.find((x) => x.id === id);
    return p ? shortOf(p, night.pool) : "";
  };
  return (
    <Page night={night} data={!now ? "over" : yours ? "yours" : "waiting"}>
      <header className="flex-none px-4 pt-3.5">
        <div className="flex items-center gap-3">
          {now && (
            <span key={k} className={`gl-in flex-none rounded-[3px] ${yours ? "outline-[2.5px] outline-offset-2 outline-white" : away.has(now.who) ? "opacity-50 grayscale" : ""}`}>
              <Pet id={now.who} size={46} />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <h1 className="type-title gl-34 truncate leading-none">{!now ? "That’s everyone" : yours ? "Your pick" : `${nameOf(now.who)}’s pick`}</h1>
            <span className="mt-1.5 block truncate pb-0.5 text-body font-semibold leading-tight text-white/90" data-just>
              {yours ? "Tap anyone who’s left" : now && away.has(now.who) ? "Lost connection, so the computer picks" : last ? (want.includes(last.id) && last.who !== you.id ? `${nameOf(last.who)} took ${word(last.id)}, off your list` : `${nameOf(last.who)} ${away.has(last.who) ? "gets" : "took"} ${word(last.id)}`) : "Across, then back"}
            </span>
          </span>
          {now && (
            <b role="timer" className="type-score gl-44 flex-none leading-none">
              {away.has(now.who) ? "" : Math.ceil(s)}
            </b>
          )}
        </div>
        <div className="mb-2 mt-2.5">
          <Left share={now ? (away.has(now.who) ? 0 : s / TURN_S) : 0} late={yours && s < 6} />
        </div>
        {now && <Board night={night} order={order} teams={teamsFrom(been)} each={each} now={now?.who ?? null} away={away} cheer={cheer} />}
      </header>
      <div className="mt-3 min-h-0 flex-1 overflow-y-auto px-4 pb-3 [scrollbar-width:none] [mask-image:linear-gradient(#000_calc(100%-20px),transparent)]">
        {!now && <OnPaper night={night} room={room} order={order} teams={teamsFrom(been)} />}
        {now && <Pool night={night} tile={(p) => ({ taken: taken.get(p.id), n: lined.includes(p.id) ? lined.indexOf(p.id) + 1 : undefined, onTap: () => tap(p) })} />}
      </div>
      <footer className="flex-none bg-[linear-gradient(transparent,rgba(6,8,12,.7)_18%)] px-4 pb-[calc(8px+env(safe-area-inset-bottom,0px))] pt-3">
        {!now ? (
          <Bar title="On to the game" line={`${StartWord(night.league)} in 4 minutes`} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} onClick={onDone} data="on" />
        ) : yours ? (
          <Bar title={`Take ${word(best.id)}`} line={lined.length ? "First on your list. At 0 it’s taken for you" : "The most left. At 0 it’s taken for you"} onClick={() => take(best.id)} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} data="take" />
        ) : (
          <div className="flex h-[58px] items-center gap-2.5">
            {lined.length ? <Slots night={night} ids={lined} of={lined.length} onDrop={(id) => setWant((x) => x.filter((y) => y !== id))} /> : null}
            <p className="min-w-0 flex-1 leading-snug">
              <b className="block text-body font-bold">{next < 0 ? "You’ve got yours" : next - k === 1 ? "You’re next" : `You pick in ${next - k} turns`}</b>
              <span className="block text-body-small text-white/85">{next < 0 ? "The rest are finishing" : lined.length ? "Your list, in order" : "Tap players to line them up"}</span>
            </p>
          </div>
        )}
        {now && (
          <div className="mt-2 flex items-center justify-between border-t border-white/20 pt-1">
            <span className="text-body-small font-semibold text-white/85">{last ? `${nameOf(last.who)}’s pick:`.replace("You’s", "Your") : ""}</span>
            <span className="flex">
              {CHEERS.map((x) => (
                <button key={x} type="button" data-cheer={x} disabled={!last} aria-label={`React ${x} to ${last ? `${nameOf(last.who)}’s pick` : "this"}`} onClick={() => last && setCheer((c) => ({ ...c, [last.who]: `${x}${Date.now()}` }))} className="nd-press gl-22 grid h-11 w-14 place-items-center">
                  {x}
                </button>
              ))}
            </span>
          </div>
        )}
      </footer>
    </Page>
  );
}

/** Everyone's team as it was picked, and what it makes a game between them: who looks good before a ball's been thrown. */
function OnPaper({ night, room, order, teams }: { night: Night; room: Guest[]; order: Guest[]; teams: Teams }) {
  return (
    <ol className="flex flex-col gap-1.5" data-on-paper>
      {order.map((g) => {
        const team = (teams.get(g.id) ?? []).map((id) => night.pool.find((p) => p.id === id)!);
        return (
          <li key={g.id} className={`flex h-[64px] items-center gap-2 rounded-[3px] pl-2.5 pr-3 ${g.you ? "bg-white/[.24] shadow-[inset_0_3px_0_#fff]" : "bg-[rgba(6,8,12,.42)]"}`}>
            <Pet id={g.id} size={34} />
            <b className="w-12 flex-none truncate text-row font-bold">{room.find((x) => x.id === g.id)?.you ? "You" : g.name}</b>
            <span className="flex min-w-0 flex-1 gap-1.5">
              {team.map((p) => (
                <span key={p.id} className="min-w-0 flex-1 text-center">
                  <Face src={p.photo} name={p.name} className="mx-auto h-9 w-11 rounded-[2px]" />
                  <span className="type-caption block truncate text-detail leading-tight">{team.length > 3 ? p.name : shortOf(p, night.pool)}</span>
                </span>
              ))}
            </span>
            <b className="type-num text-num w-11 flex-none text-right leading-none">{team.reduce((t, p) => t + p.avg, 0).toFixed(1)}</b>
          </li>
        );
      })}
      <li className="pt-1 text-right text-body-small text-white/85">What each team makes a game</li>
    </ol>
  );
}

/** Twenty seconds, from the top each turn. */
function useTurnClock(k: number, on: boolean) {
  const [s, setS] = useState(on ? TURN_S : 13);
  useEffect(() => {
    if (!on) return;
    const t0 = performance.now();
    const id = setInterval(() => setS(TURN_S - (performance.now() - t0) / 1000), 100);
    return () => {
      clearInterval(id);
      setS(TURN_S);
    };
  }, [k, on]);
  return s;
}

// ---- once it's on ----

/** Your own players and what they've made, under your points: the whole draft is a tap away. */
export function YourTeam({ row, of, night }: { row: DraftRow; of: number; night: Night }) {
  return (
    <span className="flex h-11 items-center gap-2.5 border-t border-border px-3" data-your-team={row.total}>
      <span className="flex-none text-body-small font-semibold text-muted-foreground">
        Draft <b className="type-num text-num-row text-foreground">{row.total.toFixed(1)}</b>, {row.place === 1 ? "leading" : `${ordinal(row.place)} of ${of}`}
      </span>
      <span className="ml-auto flex gap-2.5">
      {row.team.slice(0, 3).map(({ p, now }) => (
        <span key={p.id} className="flex min-w-0 items-center gap-1">
          <Face src={p.photo} name={p.name} className="size-7 flex-none rounded-[2px]" />
          <b key={now} className="type-num text-num-row gl-roll" aria-label={`${shortOf(p, night.pool)}, ${now}`}>
            {now.toFixed(1)}
          </b>
        </span>
      ))}
      </span>
    </span>
  );
}

/** Everyone's team, the most first: a face each and what they've made. */
export function TeamsTable({ rows, room, night, pays }: { rows: DraftRow[]; room: Guest[]; night: Night; /** Over: what each place got. */ pays: (who: string) => number }) {
  const at = rows.findIndex((r) => room.find((g) => g.id === r.who)?.you);
  const small = rows.length <= 12;
  const show = small ? rows : [...rows.slice(0, 5), ...(at > 5 ? rows.slice(at - 1, at + 2) : rows.slice(5, 7))];
  return (
    <ol className="-mx-3" data-draft-table={rows.length}>
      {show.map((r) => {
        const g = room.find((x) => x.id === r.who)!;
        return (
          <li key={r.who} className={`flex h-[62px] items-center gap-1.5 px-3 ${g.you ? "chosen" : ""}`}>
            <span className="type-num w-5 flex-none text-num-row text-muted-foreground">{r.place}</span>
            <Pet id={r.who} size={28} />
            <b className="type-row min-w-0 flex-1 truncate pl-0.5">{g.you ? "You" : g.name}</b>
            {r.team.map(({ p, now }) => (
              <span key={p.id} className="flex w-[50px] flex-none flex-col items-center" aria-label={`${shortOf(p, night.pool)}, ${now}`}>
                <Face src={p.photo} name={p.name} className="h-7 w-9 rounded-[2px]" />
                <span className="type-caption mt-0.5 block max-w-full truncate text-badge leading-tight">{shortOf(p, night.pool)}</span>
                <b className="type-num text-badge leading-tight text-muted-foreground">{now.toFixed(1)}</b>
              </span>
            ))}
            <span className="w-11 flex-none text-right">
              <b className={`type-num text-num block leading-none ${r.place === 1 || g.you ? "" : "text-muted-foreground"}`}>{r.total.toFixed(1)}</b>
              {pays(r.who) > 0 && <b className="mt-1 block text-badge font-bold leading-none text-good">+{pays(r.who)}</b>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** From the first pick to the game: a blind draft whole, for the films. */
export function BlindNight({ night, room, film, onGame }: { night: Night; room: Guest[]; film: boolean; onGame?: () => void }) {
  const [mine, setMine] = useState<string[] | null>(null);
  const teams = useMemo(() => blindTeams(night, room, mine ?? undefined), [night, room, mine]);
  return mine ? <Reveal night={night} room={room} teams={teams} film={film} onOn={onGame} /> : <Blind night={night} room={room} film={film} onDone={setMine} />;
}
/** The three the stills have. */
export const yourThree = (night: Night) => YOURS.map((n) => night.pool.find((p) => p.name === n)!.id);
