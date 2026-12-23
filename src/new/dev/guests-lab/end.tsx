"use client";

// The end of a guest's night (docs/design-round/guests-shape.md): who won, on every phone at once; then your night, drawn from your own
// calls; then the one offer, the hub's own page with your animal already on it and three seats beside it. Local development only.
import { useMemo, useState, type CSSProperties } from "react";
import { CalendarPlus, ChevronRight, Plus } from "lucide-react";
import type { NightRow, PointCall } from "@/lib/sports/call-points";
import { colourField } from "../../sports/team-field";
import { Pet } from "./pet";
import { faceUri } from "../../ui/face-art";
import { Bar, Crowd, Fit, useFilm } from "./room";
import { lineOf, lookOf, ordinal, rareOf, tableAt, type Guest, type Night } from "./night";

export function End({ night, room, calls, film = false, joined = false, start = 0, only }: { night: Night; room: Guest[]; calls: PointCall[]; film?: boolean; /** They said yes: it's their hub. */ joined?: boolean; /** Which channel it opens on. */ start?: number; only?: "podium" | "night" | "offer" }) {
  const table = useMemo(() => tableAt(calls, calls.length), [calls]);
  const me = table.find((r) => r.you)!;
  return (
    <main data-end className="dark bg-[#06080c] text-white">
      {(!only || only === "podium") && <Podium table={table} room={room} me={me} film={film} />}
      {(!only || only === "night") && <YourNight night={night} room={room} calls={calls} me={me} />}
      {(!only || only === "offer") && <Offer joined={joined} start={start} />}
    </main>
  );
}

// ---- who won ----

const STAND = [
  { at: 1, h: 46, face: 78, delay: 350 },
  { at: 0, h: 112, face: 132, delay: 1500 },
  { at: 2, h: 22, face: 66, delay: 0 },
];

/** The top three, third first, the winner's own colour behind them, the room in front; then where you came. */
export function Podium({ table, room, me, film, what = "the night", unit = "" }: { table: NightRow[]; room: Guest[]; me: NightRow; film: boolean; /** What was won. */ what?: string; /** What the numbers count, where it isn't points. */ unit?: string }) {
  const t = useFilm(film, 60);
  const won = table[0];
  const three = STAND.map((s) => ({ ...s, r: table[s.at] })).filter((s) => s.r);
  const shown = (ms: number) => !film || t > ms;
  const short = typeof window !== "undefined" && window.innerHeight < 740;
  const rest = useMemo(() => room.filter((g) => !table.slice(0, 3).some((r) => r.who === g.id)), [room, table]);
  // Bone deepens to a brown: the night's own slate for whoever wears it.
  const colour = ((c) => (c === "#cfc8bb" ? "#7c86a3" : c))(lookOf(won.who).colour);
  return (
    <section data-podium className="relative isolate flex h-[100svh] min-h-[600px] flex-col overflow-hidden px-4">
      <span aria-hidden className="absolute inset-0 -z-10 transition-opacity duration-500" style={{ background: `linear-gradient(170deg, ${colourField(colour, "lit")}, ${colourField(colour, "rest")} 62%, #06080c)`, opacity: shown(1500) ? 1 : 0.25 }} />
      <div className="min-h-[150px] pt-9">
        {shown(1700) && (
          <h1 className={`type-title ${film ? "gl-in" : ""}`}>
            <span className="block">
              <Fit max={118}>{won.you ? "You" : won.name}</Fit>
            </span>
            <span className="gl-44 mt-1.5 block">{won.you ? "win" : "wins"} {what}</span>
          </h1>
        )}
      </div>
      <div className="mx-auto mt-auto flex w-full items-end gap-1.5">
        {three.map((s) => (
          <div key={s.at} className="flex flex-1 flex-col items-center overflow-hidden pt-1.5" style={s.at ? undefined : { flex: 1.35 }}>
            {shown(s.delay) && (
              <span className={`flex w-full flex-col items-center ${film ? "gl-rise" : ""}`}>
                <span className={`block rounded-[3px] ${s.r.you ? "outline-[3px] outline-offset-2 outline-white" : ""}`}>
                  <Pet id={s.r.who} name={s.r.name} size={short ? Math.round(s.face * 0.6) : s.face} />
                </span>
                {s.at > 0 && <b className="mt-2 max-w-full truncate text-body font-bold">{s.r.you ? "You" : s.r.name}</b>}
                <span className={`mt-2 flex w-full flex-col items-center bg-[rgba(6,8,12,.5)] pt-2.5 ${s.at ? "" : "shadow-[inset_0_3px_0_#fff]"}`} style={{ height: (short ? s.h * 0.6 : s.h) + 44 }}>
                  <b className={s.at ? "type-num gl-30" : "type-score gl-44"}>{s.r.bank}</b>
                  {unit && <span className="mt-1 text-detail font-semibold text-white/80">{unit}</span>}
                </span>
              </span>
            )}
          </div>
        ))}
      </div>
      {/* The room, in front of them. */}
      {rest.length > 0 && <Crowd key={shown(1700) ? "up" : "still"} people={rest} all={rest} said={null} cheer={film && shown(1700)} named={room.length <= 4} className={room.length <= 4 ? "mt-3 h-[84px]" : room.length <= 12 ? "mt-3 h-[52px]" : "mt-3 h-[118px]"} />}
      <div className="flex-none pb-[calc(18px+env(safe-area-inset-bottom,0px))] pt-3">
        <p className={`flex h-[58px] items-center gap-3 border-t-[3px] border-white bg-[rgba(6,8,12,.55)] px-3 transition-opacity duration-300 ${shown(3200) ? "" : "opacity-0"}`} data-came-in>
          <Pet id={me.who} name={me.name} size={34} />
          <b className="gl-20 min-w-0 flex-1 font-bold">{me.place === 1 ? "That’s you" : `You came ${ordinal(me.place ?? table.length)} of ${room.length}`}</b>
          {(me.place ?? 9) > 3 ? <b className="type-num gl-30">{me.bank}</b> : <span className="text-body font-semibold text-white/85">{me.place === 1 ? "" : `${won.bank! - me.bank!} behind ${won.name}`}</span>}
        </p>
      </div>
    </section>
  );
}

// ---- your night ----

/** Your points through the night's calls, over the middle of the room; the call the fewest others had. */
function YourNight({ night, room, calls, me }: { night: Night; room: Guest[]; calls: PointCall[]; me: NightRow }) {
  const steps = useMemo(() => lineOf(calls, room), [calls, room]);
  const rare = useMemo(() => rareOf(night, calls, room), [night, calls, room]);
  const [W, H, L, R, T, B] = [358, 176, 6, 82, 14, 14];
  const pts = [{ bank: 200, low: 200, mid: 200, high: 200, right: null as boolean | null }, ...steps];
  const all = pts.flatMap((p) => [p.bank, p.mid]);
  const [min, max] = [Math.min(...all) - 12, Math.max(...all) + 12];
  const x = (i: number) => L + (i / (pts.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  const line = (k: "bank" | "mid") => pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p[k]).toFixed(1)}`).join("");
  const end = pts[pts.length - 1];
  const rest = room.length - 1;
  const others = rare ? (rare.others === 0 ? "Nobody else did" : `So did ${rare.others} of the other ${rest}`) : null;
  // The two ends' numbers never sit on each other.
  const [ye, ym] = [y(end.bank), y(end.mid)];
  const apart = Math.abs(ye - ym) < 19 ? (ye <= ym ? [ye - (19 - (ym - ye)) / 2, ym + (19 - (ym - ye)) / 2] : [ye + (19 - (ye - ym)) / 2, ym - (19 - (ye - ym)) / 2]) : [ye, ym];
  return (
    <section data-your-night className="px-4 pb-14 pt-12">
      <h2 className="type-title gl-44">Your night</h2>
      <p className="gl-20 mt-2 font-semibold">
        {me.right} of {me.of} calls right
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-4 block w-full" role="img" aria-label={`Your points after each of ${calls.length} calls, from 200 to ${end.bank}. The middle of the room ended on ${end.mid}`}>
        <path d={line("mid")} fill="none" stroke="rgba(255,255,255,.42)" strokeWidth="1.5" />
        <path d={line("bank")} fill="none" stroke="#fff" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((p, i) => i > 0 && p.right != null && <circle key={i} cx={x(i)} cy={y(p.bank)} r={5} fill={p.right ? "var(--good)" : "#06080c"} stroke={p.right ? "#06080c" : "#fff"} strokeWidth="2" />)}
        <text x={W - R + 9} y={apart[0] + 5} className="text-body font-bold" fill="#fff">
          You {end.bank}
        </text>
        <text x={L} y={y(200) + (steps[0].bank > 200 ? 22 : -12)} className="text-body-small" fill="rgba(255,255,255,.72)">
          200
        </text>
        <text x={W - R + 9} y={apart[1] + 5} className="text-body" fill="rgba(255,255,255,.72)">
          Room {end.mid}
        </text>
      </svg>
      {rare && (
        <div className="mt-6 border-t border-white/20 pt-5">
          <h3 className="text-body font-semibold text-white/80">The one you had that most didn&rsquo;t</h3>
          <b className="gl-20 mt-1.5 block font-bold leading-snug">{rare.ask}</b>
          <span className="mt-1.5 block text-body text-white/85">
            You said {rare.said}. {others}.
          </span>
        </div>
      )}
    </section>
  );
}

// ---- the one offer: the hub, with your people's seats on it ----

interface Channel {
  id: string;
  /** This room, again: who's said they're in, and its letters. */
  room?: { code: string; in: string[] };
  lines: string[];
  head: string;
  act: string;
  line: string;
  poster: string | null;
  art?: string;
  cut?: { src: string; far: string; x: number; top: number; behind: boolean };
  teams?: { abbr: string; short: string; color: string }[];
  time?: string;
}
/** What's on after tonight. The team's next game is ESPN's schedule; the shows' pictures are the hub lab's (local, never in the repo). */
const AGAIN: Channel = { id: "again", lines: ["Rams at Seahawks"], head: "Friday night", time: "8:15", act: "I’m in", line: "KQRM opens again on Friday", poster: null, teams: [{ abbr: "LAR", short: "Rams", color: "#003594" }, { abbr: "SEA", short: "Seahawks", color: "#69be28" }], room: { code: "KQRM", in: ["g:sam", "g:priya", "g:mo", "g:dee", "g:kit", "g:jo", "g:bea", "g:al"] } };
const ALONE: Channel[] = [
  { id: "rams", lines: ["Rams at Seahawks"], head: "Friday night", time: "8:15", act: "Start it", line: "Same as tonight, for your friends", poster: null, teams: [{ abbr: "LAR", short: "Rams", color: "#003594" }, { abbr: "SEA", short: "Seahawks", color: "#69be28" }] },
  { id: "survivor", lines: ["Survivor"], head: "Wednesdays at 8 PM", act: "Start it", line: "Who goes home, every week", poster: "/test-art/guests/survivor-poster.jpg", art: "/test-art/guests/survivor-back.jpg", cut: { src: "/test-art/hub-j/survivor.webp", far: "/test-art/hub-j/survivor-far.webp", x: 0.5, top: 0.124, behind: true } },
  { id: "deck", lines: ["Below Deck"], head: "Any season, at your own pace", act: "Start it", line: "Pick your people, week by week", poster: "/test-art/guests/below-deck-poster.jpg", art: "/test-art/guests/below-deck-back.jpg", cut: { src: "/test-art/hub-j/below-deck.webp", far: "/test-art/hub-j/below-deck-far.webp", x: 0.515, top: 0.158, behind: false } },
  { id: "traitors", lines: ["Traitors"], head: "Any season, at your own pace", act: "Start it", line: "Who goes home, every episode", poster: "/test-art/guests/traitors-poster.jpg", art: "/test-art/guests/traitors-back.jpg" },
];

/** A face on the hub: small and round there (home-round-b kit.tsx Face). */
function Round({ id, name, size = 44, you }: { id: string; name: string; size?: number; you?: boolean }) {
  const l = lookOf(id);
  return (
    <span className="relative block flex-none overflow-hidden rounded-full" style={{ width: size, height: size, background: l.colour, boxShadow: you ? "0 0 0 2.5px #fff, 0 3px 10px rgba(0,0,0,.45)" : undefined }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a drawing the app ships */}
      <img src={faceUri(l.animal)} alt={name} className="absolute inset-[7%] size-[86%]" />
    </span>
  );
}

const PIC = 640;
function Picture({ c, dir }: { c: Channel; dir: number }) {
  const slide = { "--gl-dx": `${dir * 26}px` } as CSSProperties;
  const name = (
    <span className="absolute inset-x-4 top-[88px] block" style={slide}>
      {c.id === "traitors" && <span className="type-title gl-26 block">The</span>}
      <span className={`type-title block [text-shadow:0_6px_26px_rgba(0,0,0,.45)] ${dir ? "gl-slide" : ""}`}>
        <Fit max={c.teams ? 64 : 118}>{c.lines[0]}</Fit>
      </span>
    </span>
  );
  if (c.teams)
    return (
      <span className={`absolute inset-0 block ${dir ? "gl-fade" : ""}`}>
        {c.teams.map((t, i) => (
          <span key={t.abbr} className={`absolute inset-y-0 block overflow-hidden ${i ? "left-[43%] right-0 [clip-path:polygon(56px_0,100%_0,100%_100%,0_100%)]" : "left-0 right-[43%]"}`} style={{ background: `linear-gradient(${i ? 250 : 110}deg, ${colourField(t.color, "lit")}, ${colourField(t.color, "rest")} 85%)` }}>
          </span>
        ))}
        {name}
      </span>
    );
  // The picture is set to the name, as on the hub: a 16:9 backdrop, its figure at the middle, its head over the letters' lower half.
  const z = typeof window !== "undefined" && window.innerHeight < 740 ? 0.92 : 1.2;
  const ih = PIC * z;
  const iw = (ih * 16) / 9;
  const left = Math.min(0, Math.max(390 - iw, 0.52 * 390 - (c.cut?.x ?? 0.5) * iw));
  const y = c.cut ? (c.cut.behind ? 88 + 24 : 168) - c.cut.top * ih : 96;
  const box: CSSProperties = { position: "absolute", height: ih, width: iw, left, top: y, maxWidth: "none" };
  const img = (src: string, cls = "") => (
    // eslint-disable-next-line @next/next/no-img-element -- the lab's local pictures
    <img src={src} alt="" draggable={false} style={box} className={cls} />
  );
  return (
    <span className={`absolute inset-0 block ${dir ? "gl-fade" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the same picture, only its light, above where it starts */}
      <img src={c.art} alt="" className="absolute -inset-x-6 -top-6 h-[340px] w-[calc(100%+48px)] max-w-none object-cover object-top blur-[22px]" />
      <span className="absolute inset-0 block" style={{ maskImage: y > 0 ? `linear-gradient(180deg, transparent ${y}px, #000 ${y + 64}px)` : undefined }}>
        {img(c.cut?.behind ? c.cut.far : c.art!)}
      </span>
      <span className="absolute inset-0 block bg-[linear-gradient(180deg,rgba(6,8,12,.38),rgba(6,8,12,.28)_30%,transparent_48%)]" />
      {c.cut?.behind && name}
      {c.cut?.behind && img(c.cut.src)}
      {!c.cut?.behind && name}
    </span>
  );
}

const Seat = () => <span aria-hidden className="size-11 flex-none rounded-full bg-[rgba(6,8,12,.45)] shadow-[inset_0_0_0_2px_rgba(255,255,255,.45)]" />;

export function Offer({ joined, start, again = false, inAlready = false }: { joined: boolean; start: number; /** The host's room can open again: it leads. */ again?: boolean; inAlready?: boolean }) {
  const CHANNELS = again ? [AGAIN, ...ALONE.slice(1)] : ALONE;
  const [going, setGoing] = useState(inAlready);
  const [sel, setSel] = useState({ i: start, dir: 0, was: start });
  const c = CHANNELS[sel.i];
  const you = { id: "g:you", name: "Theo" };
  return (
    <section data-offer={c.id} className="relative isolate flex h-[100svh] min-h-[600px] flex-col justify-end overflow-hidden bg-[#06080c]">
      <div className="absolute inset-x-0 top-0 -z-10 h-[640px] overflow-hidden [mask-image:linear-gradient(180deg,#000_52%,transparent_94%)]">
        {/* The next picture comes in over the last, never through black (the hub's own rule). */}
        {sel.was !== sel.i && <Picture key={`${CHANNELS[sel.was].id}-was`} c={CHANNELS[sel.was]} dir={0} />}
        <Picture key={c.id} c={c} dir={sel.dir} />
      </div>
      <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(6,8,12,.4),transparent_16%,transparent_34%,rgba(6,8,12,.55)_56%,rgba(6,8,12,.8)_74%,rgba(6,8,12,.7))]" />
      <h2 className="gl-22 absolute left-4 top-9 font-bold leading-tight">{c.room ? (going ? "See you Friday" : "Same again?") : joined ? "It’s yours. Now fill it" : "Now with your own people"}</h2>
      {!joined && (
        <button type="button" className="nd-press absolute right-4 top-6 flex h-11 items-center text-row font-bold underline underline-offset-4">
          {c.room && going ? "Done" : "Not now"}
        </button>
      )}
      <div key={c.id} className={`px-4 ${sel.dir ? "gl-slide" : ""}`} style={{ "--gl-dx": `${sel.dir * 26}px` } as CSSProperties}>
        {c.time && (
          <span className="mb-3 flex items-baseline gap-2">
            <b className="type-score gl-104">{c.time}</b>
            <span className="type-title gl-34">PM</span>
          </span>
        )}
        <b className="gl-20 block font-bold">{c.head}</b>
        <span className="mt-3 flex items-center gap-2.5">
          {c.room ? (
            <>
              <span className="flex">
                {[...(going ? ["g:you"] : []), ...c.room.in].slice(0, 5).map((id, i) => (
                  <span key={id} className={`${i ? "-ml-3" : "relative z-10"} ${id === "g:you" ? "gl-in" : ""}`}>
                    <Round id={id} name="" you={id === "g:you"} />
                  </span>
                ))}
              </span>
              <span className="ml-1 min-w-0 text-row font-semibold leading-tight text-white/90">{going ? `You and ${c.room.in.length} more are in` : `${c.room.in.length} people are in`}</span>
            </>
          ) : (
            <>
              <Round id={you.id} name={you.name} you />
              {[0, 1, 2].map((i) => (
                <Seat key={i} />
              ))}
              <span className="ml-1 min-w-0 text-row font-semibold leading-tight text-white/90">You and whoever you&nbsp;ask</span>
            </>
          )}
        </span>
      </div>
      <div className="mt-4 px-4">
        {c.room && going ? (
          <div data-in className="gl-in">
            <Bar title="Put it in my calendar" line={`Friday, 8:15 PM, gameyourshow.com/${c.room.code}`} end={<CalendarPlus className="size-6" aria-hidden />} data="calendar" />
          </div>
        ) : (
        <Bar onClick={c.room ? () => setGoing(true) : undefined} title={joined ? "Text your friends" : c.act} line={joined ? "They open it and pick" : c.line} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} data={joined ? "send" : c.room ? "again" : "start"} />
        )}
      </div>
      <h3 className="mb-2 mt-5 px-4 text-row font-bold text-white/90">{joined ? "Your shows" : c.room || again ? "Or start your own" : "Or something else you watch"}</h3>
      <div role="tablist" aria-label="What do you watch?" className="-mt-1.5 flex gap-2 overflow-x-auto px-4 pt-2.5 pb-[calc(20px+env(safe-area-inset-bottom,0px))] [scrollbar-width:none]">
        {CHANNELS.map((x, i) => (
          <button key={x.id} type="button" role="tab" aria-selected={i === sel.i} aria-label={x.lines[0]} onClick={() => setSel((s) => (s.i === i ? s : { i, dir: i > s.i ? 1 : -1, was: s.i }))} className={`nd-press relative h-[92px] w-[65px] flex-none overflow-hidden rounded-[3px] transition-[opacity,transform] duration-200 ${i === sel.i ? "-translate-y-1.5 shadow-[0_-3px_0_#fff]" : "opacity-75"}`}>
            {x.poster ? (
              // eslint-disable-next-line @next/next/no-img-element -- the lab's local pictures
              <img src={x.poster} alt="" className="size-full object-cover" />
            ) : (
              <span className="grid size-full place-items-center" style={{ background: `linear-gradient(120deg, ${colourField(x.teams![0].color, "lit")} 49%, ${colourField(x.teams![1].color, "lit")} 51%)` }}>
                <span className="type-score gl-20 text-white">NFL</span>
              </span>
            )}
          </button>
        ))}
        <button type="button" className="nd-press flex h-[92px] w-[65px] flex-none flex-col items-center justify-center gap-1 rounded-[3px] bg-white/[.14] text-detail font-bold leading-tight">
          <Plus className="size-5" aria-hidden />
          Any
          <br />
          show
        </button>
      </div>
    </section>
  );
}
