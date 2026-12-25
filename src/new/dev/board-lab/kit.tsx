"use client";

// The board round's lab (docs/design-round/game-board-shape.md): a game's settings seen at a glance, and what to play tonight. Drawn from the app's own faces, type
// and team colours on Survivor 51 and last season's Vikings at Lions, with a made-up couch. This file: who and what is drawn, and the small pieces every drawing shares.
import { createContext, useContext, useMemo, type CSSProperties, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { Avatar } from "../../ui/bars";
import { Pictogram } from "../../couch/gallery-bold/icons";
import { PicProvider } from "../../couch/gallery-bold/pictures";
import { teamField } from "../../sports/team-field";

export interface World {
  art: string;
  cast: { id: string; name: string; call: string; photo: string; out: number | null }[];
  top: { id: string; label: string; points: number }[];
  things: number;
}
export type Who = "sam" | "mo" | "rose" | "kim" | "dev" | "bot";
export const PEOPLE: Record<Who, { id: string; name: string; face: string; colour: string }> = {
  sam: { id: "z:sam", name: "Sam", face: "animal:fox", colour: "#5089c9" },
  mo: { id: "z:mo", name: "Mo", face: "animal:bear", colour: "#f2804b" },
  rose: { id: "z:rose", name: "Rose", face: "animal:rabbit", colour: "#e86f9a" },
  kim: { id: "z:kim", name: "Kim", face: "animal:panda", colour: "#8db85e" },
  dev: { id: "z:dev", name: "Dev", face: "animal:owl", colour: "#a76bb0" },
  bot: { id: "bot-1", name: "Bot", face: "", colour: "" },
};
export const COUCH: Who[] = ["sam", "mo", "rose", "kim", "dev"];

export interface Star { id: string; last: string; team: "MIN" | "DET"; role: string }
/** Last season's Vikings at Lions: who'd be picked. */
export const STARS: Star[] = [
  { id: "4262921", last: "Jefferson", team: "MIN", role: "WR" },
  { id: "4429795", last: "Gibbs", team: "DET", role: "RB" },
  { id: "4374302", last: "St. Brown", team: "DET", role: "WR" },
  { id: "3046779", last: "Goff", team: "DET", role: "QB" },
  { id: "3042519", last: "Jones", team: "MIN", role: "RB" },
  { id: "4430027", last: "LaPorta", team: "DET", role: "TE" },
  { id: "4433970", last: "McCarthy", team: "MIN", role: "QB" },
  { id: "4035538", last: "Montgomery", team: "DET", role: "RB" },
  { id: "4429205", last: "Addison", team: "MIN", role: "WR" },
];
export const TEAMS = { MIN: { id: "16", name: "Vikings", color: "4f2683", logo: "one-room/min.png" }, DET: { id: "8", name: "Lions", color: "0076b6", logo: "one-room/det.png" } } as const;

const Ctx = createContext<{ world: World; sport: boolean }>(null as never);
export const useWorld = () => useContext(Ctx);
export function Lab({ world, sport = false, children }: { world: World; sport?: boolean; children: ReactNode }) {
  const qc = useQueryClient();
  useMemo(() => {
    const member = (w: Who) => ({ userId: PEOPLE[w].id, name: PEOPLE[w].name, role: "member", face: PEOPLE[w].face, colour: PEOPLE[w].colour, picture: null });
    qc.setQueryDefaults(["new-design"], { staleTime: Infinity, retry: false });
    qc.setQueryData(["new-design", "home"], { user: { id: PEOPLE.sam.id, name: "Sam", face: PEOPLE.sam.face, colour: PEOPLE.sam.colour, picture: null }, couches: [{ id: "couch", name: "The couch", members: COUCH.map(member) }], mates: [], shows: [], couchShows: [], moves: [], backstage: [], plans: [] });
    qc.setQueryData(["new-design", "team-pictures"], { "team:football/nfl:16": TEAMS.MIN.logo, "team:football/nfl:8": TEAMS.DET.logo });
  }, [qc]);
  const v = useMemo(() => ({ world, sport }), [world, sport]);
  // Today's small scenes of a game (couch/start-range/kind-pic.tsx), for a kind with no cover of its own.
  const pic = useMemo(
    () => ({
      couch: COUCH.map((w) => ({ id: PEOPLE[w].id, name: PEOPLE[w].name })),
      faces: sport ? STARS.map((s) => ({ name: s.last, photo: headshot(s.id) })) : world.cast.filter((c) => !c.out || c.out > 7).map((c) => ({ name: c.call, photo: c.photo })),
      eps: [], more: false, stageAt: null, stageName: null, groups: [], perOne: null, ep: "episode", person: "castaway", people: "castaways", group: "tribe", bets: [],
    }),
    [world, sport]
  );
  return <Ctx.Provider value={v}><PicProvider value={pic as never}>{children}</PicProvider></Ctx.Provider>;
}

// ---------- small pieces ----------

/** One of the couch. */
export const You = ({ who, size = 28, ring = false, dim = false, cut = false }: { who: Who; size?: number; ring?: boolean; dim?: boolean; cut?: boolean }) => (
  <span className={`relative block flex-none ${dim || cut ? "opacity-40 grayscale" : ""} ${ring ? "rounded-[3px] outline-2 outline-offset-1 outline-foreground" : ""}`}>
    <Avatar id={PEOPLE[who].id} name={PEOPLE[who].name} size={size} bot={who === "bot"} />
    {cut && <Stroke />}
  </span>
);
/** Out: the red stroke, as everywhere. */
export const Stroke = () => (
  <svg aria-hidden viewBox="0 0 10 10" preserveAspectRatio="none" className="absolute inset-0 size-full text-live">
    <line x1="0" y1="9" x2="10" y2="1" stroke="currentColor" strokeWidth="0.9" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 3 }} />
  </svg>
);

/** Somebody you could pick: a castaway's photo, or a player on their team's colour. `i` counts through whoever's there. */
export function Pick({ i = 0, w, h, dim = false, out = false, className = "", style, children }: { i?: number; w?: number | string; h?: number | string; dim?: boolean; out?: boolean; className?: string; style?: CSSProperties; children?: ReactNode }) {
  const { world, sport } = useWorld();
  const inn = useMemo(() => world.cast.filter((c) => !c.out || c.out > 7), [world]);
  const box = `relative block overflow-hidden rounded-[3px] ${className}`;
  const grey = out ? "opacity-55 grayscale" : dim ? "opacity-40 grayscale" : "";
  if (sport) {
    const s = STARS[i % STARS.length];
    return (
      <span className={box} style={{ width: w, height: h, background: teamField(TEAMS[s.team].color, "lit"), ...style }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- the lab's */}
        <img src={headshot(s.id)} alt="" className={`absolute inset-x-0 bottom-0 mx-auto h-[92%] w-[132%] max-w-none -translate-x-[12%] object-cover object-top ${grey}`} />
        {out && <Stroke />}
        {children}
      </span>
    );
  }
  const c = inn[i % inn.length];
  return (
    <span className={`${box} bg-secondary`} style={{ width: w, height: h, ...style }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the lab's */}
      <img src={c.photo} alt="" className={`size-full object-cover object-[50%_16%] ${grey}`} />
      {out && <Stroke />}
      {children}
    </span>
  );
}
/** Nobody yet. */
export const Blank = ({ w, h, children, className = "" }: { w?: number | string; h?: number | string; children?: ReactNode; className?: string }) => (
  <span className={`grid place-items-center rounded-[3px] bg-foreground/[.1] text-muted-foreground ${className}`} style={{ width: w, height: h }}>
    {children}
  </span>
);
export const Num = ({ children, size = 34, className = "" }: { children: ReactNode; size?: number; className?: string }) => (
  <b className={`type-num leading-none ${className}`} style={{ fontSize: size }}>
    {children}
  </b>
);
export const Heart = ({ on = true, size = 26 }: { on?: boolean; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden className={`flex-none ${on ? "fill-live" : "fill-foreground/20"}`}>
    <path d="M12 20.5s-8-4.9-8-11A4.6 4.6 0 0112 6.700a4.600 4.600 0 018 2.800c0 6.100-8 11-8 11z" />
  </svg>
);
export const Icon = ({ id, size = 34, className = "" }: { id: string; size?: number; className?: string }) => (
  <span className={`block flex-none ${className}`} style={{ width: size, height: size }}>
    <Pictogram id={id} className="size-full" />
  </span>
);
export const Tick = ({ size = 18 }: { size?: number }) => (
  <span className="grid flex-none place-items-center rounded-full bg-good text-good-foreground" style={{ width: size, height: size }}>
    <svg viewBox="0 0 12 12" width={size * 0.62} height={size * 0.62} aria-hidden>
      <path d="M2 6.500l2.700 2.700L10 3.500" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </span>
);
/** A team's square with its logo on it. */
export const Logo = ({ t, size = 40 }: { t: "MIN" | "DET"; size?: number }) => (
  // eslint-disable-next-line @next/next/no-img-element -- the lab's
  <img src={TEAMS[t].logo} alt="" className="flex-none rounded-[3px] object-cover" style={{ width: size, height: size }} />
);

/** A player's picture: beside the page when it's one to tap through, else where the app has it. */
export const headshot = (id: string) => (globalThis as { BOARD_TRY?: boolean }).BOARD_TRY ? `nfl/${id}.png` : `https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/${id}.png&w=560&h=408&cb=1`;

/** The app's sheet, over whatever it was opened from. */
export function Over({ title, children, foot, h = "88%", aside = null, done = false, sub = null, ask = null }: { /** Beside its title: the small question mark. */ ask?: ReactNode; /** Under its title: from when what's changed counts, or how the saving went. */ sub?: ReactNode; title: ReactNode; children: ReactNode; foot?: ReactNode; h?: string; aside?: ReactNode; /** What's tapped is kept as it's tapped: it closes on Done, never an X that looks like taking it back. */ done?: boolean }) {
  return (
    <div className="absolute inset-0 z-40 flex flex-col justify-end">
      <span className="absolute inset-0 bg-black/60" />
      <section role="dialog" className="sheet-up relative flex flex-col overflow-hidden rounded-t-[14px] bg-popover" style={{ height: h }}>
        <span aria-hidden className="mx-auto mb-1 mt-2 h-1 w-10 flex-none rounded-full bg-edge" />
        <div className="flex flex-none items-center justify-between gap-3 px-4 pb-2.5 pt-1">
          <span className="min-w-0">
            <span className="flex items-center gap-1.5"><h2 className="type-sheet-title text-[30px] leading-none">{title}</h2>{ask}</span>
            {sub && <span className="mt-1.5 block text-detail font-semibold text-muted-foreground">{sub}</span>}
          </span>
          <span className="-mr-2 flex flex-none items-center">
            {aside}
            {done ? (
              <button type="button" aria-label="Close" className="nd-press mr-2 h-10 rounded-[3px] bg-foreground/[.12] px-4 text-row font-bold">Done</button>
            ) : (
              <button type="button" aria-label="Close" className="grid size-11 place-items-center">
                <X className="size-5" aria-hidden />
              </button>
            )}
          </span>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">{children}</div>
        {foot && <div className="flex-none border-t border-border bg-popover px-4 pb-4 pt-3">{foot}</div>}
      </section>
    </div>
  );
}
/** The one yellow thing to do. */
export const Go = ({ children, line, onClick }: { children: ReactNode; line?: ReactNode; onClick?: () => void }) => (
  <button type="button" data-go onClick={onClick} className="nd-press relative isolate flex min-h-[58px] w-full items-center gap-3 px-4 text-left text-chyron-foreground">
    <span aria-hidden className="absolute inset-0 -z-10 bg-chyron [clip-path:polygon(0_0,100%_0,calc(100%_-_15px)_100%,0_100%)]" />
    <b className="type-caption block whitespace-nowrap text-[25px] leading-none">{children}</b>
    {line && <span className="mr-4 ml-auto text-body-small font-bold">{line}</span>}
  </button>
);
