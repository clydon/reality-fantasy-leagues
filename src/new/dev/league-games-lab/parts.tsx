"use client";

// The pieces every way of the Games tab is made from (docs/design-round/league-games-spec.md), out of the app's own: its team marks and fields, its button,
// its section head, its faces. Nothing here reads anything: it's all handed in.

import type { ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, Eye, Gamepad2, ListOrdered, MessageCircle, MoreHorizontal, Users } from "lucide-react";
import { Pictogram } from "../../couch/gallery-bold/icons";
import { TeamMark } from "../../sports/parts";
import { teamField, type FieldState } from "../../sports/team-field";
import { Btn } from "../../ui/parts";
import { begun, dayKey, gameOf, personOf, whenWord, whoWords, winnerOf, type Came, type Ended, type Night, type Person, type Playing, type RealGame, type Team, type World } from "./model";

/** Where a tap goes. */
export type Go =
  | { to: "tab" }
  | { to: "week"; round: string }
  | { to: "pair"; who: string; round: string | null }
  | { to: "season" }
  | { to: "picks" }
  | { to: "start"; /** Open on this long: tonight, this week, all season. */ length?: Playing["length"] }
  | { to: "ask"; night: string }
  | { to: "game"; game: string }
  | { to: "play"; id: string };
export interface Doing {
  go: (g: Go) => void;
  back: () => void;
  /** Shows what's held: these games, or everything. */
  show: (ids: string[]) => void;
  /** In on a night, or not after all. */
  join: (night: string) => void;
  joinGame: (id: string) => void;
}

/** Somebody's face on their colour, as the app's Avatar draws it; yours ringed in white. */
export function Seat({ p, size = 28, className = "" }: { p: Pick<Person, "face" | "colour" | "you">; size?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- our own drawn face
    <img src={`/art/faces/animals-v1/${p.face}.svg`} alt="" width={size} height={size} draggable={false} className={`block flex-none rounded-[3px] ${p.you ? "outline-2 outline-foreground" : ""} ${className}`} style={{ background: p.colour, width: size, height: size }} />
  );
}
/** The tick on a pick that came true, on a team's letters or on a face. */
const Tick = ({ small }: { small?: boolean }) => (
  <span className={`absolute grid place-items-center rounded-full bg-good text-good-foreground ring-2 ring-card ${small ? "-bottom-1 -right-1 size-3" : "-bottom-1.5 -right-1.5 size-4"}`}>
    <Check className={small ? "size-2" : "size-3"} strokeWidth={4} aria-hidden />
  </span>
);
/** A few faces side by side, and how many more; ticked where what they said came true. */
export function Seats({ w, ids, size = 24, max = 4, tick }: { w: World; ids: string[]; size?: number; max?: number; tick?: boolean }) {
  const shown = ids.length > max ? ids.slice(0, max - 1) : ids;
  if (!ids.length) return null;
  return (
    <span className={`flex flex-none items-center ${tick ? "gap-2" : "gap-[5px]"}`} aria-hidden>
      {shown.map((id) => (
        <span key={id} className="relative block">
          <Seat p={personOf(w, id)} size={size} />
          {tick && <Tick small />}
        </span>
      ))}
      {ids.length > shown.length && <b className="type-num text-num-row text-muted-foreground">+{ids.length - shown.length}</b>}
    </span>
  );
}

/** A team's letters on its colour. After the final the loser fades, as everywhere in the app; a pick that came true has its tick. */
export function Mark({ t, faded, tick, size = "xs" }: { t: Team; faded?: boolean; tick?: boolean; size?: "xs" | "sm" | "md" }) {
  return (
    <span className="relative inline-block flex-none">
      <span className={`block ${faded ? "opacity-45 grayscale-[.8]" : ""}`}>
        <TeamMark abbr={t.abbr} color={t.color} size={size} />
      </span>
      {tick && <Tick />}
    </span>
  );
}

/** "9 of 15": the count in the app's figures, what it's out of small beside it. Where no heading over it says what's counted, `right` does. */
export function Count({ n, of, best = true, size = "text-num-lead", right }: { n: number; of: number; best?: boolean; size?: string; right?: boolean }) {
  if (!of) return <span className="text-detail text-muted-foreground">Not yet</span>;
  return (
    <span className="whitespace-nowrap">
      <b className={`type-num ${size} ${best ? "text-foreground" : "text-foreground/60"}`}>{n}</b>
      <span className="text-detail text-muted-foreground">{` of ${of}${right ? " right" : ""}`}</span>
    </span>
  );
}
/** A count nobody's told you yet: the app's still hatch, never a blur. */
export const Held = ({ className = "h-6 w-12" }: { className?: string }) => <span role="img" aria-label="hidden" className={`held-hatch inline-block rounded-[3px] ${className}`} />;

export const Head = ({ children, aside }: { children: ReactNode; aside?: ReactNode }) => (
  <div className="flex items-end justify-between gap-3">
    <h2 className="type-section">{children}</h2>
    {aside}
  </div>
);
/** A door in words at the end of a panel. */
export function Door({ children, onClick, data }: { children: ReactNode; onClick: () => void; data?: string }) {
  return (
    <button type="button" data-door={data} onClick={onClick} className="nd-press flex min-h-12 w-full items-center justify-between gap-2 border-t border-border px-3.5 text-left text-row font-semibold">
      {children}
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

// ---------- the league's own bar and tabs, as they are today ----------

export function LeagueTop({ w }: { w: World }) {
  return (
    <header className="relative isolate overflow-hidden bg-[linear-gradient(135deg,#1a2030,#080a10)] px-2 pb-3 pt-2 text-foreground">
      {/* eslint-disable-next-line @next/next/no-img-element -- the app's own photo */}
      <img src={w.league.art} alt="" className="absolute inset-0 -z-[2] size-full object-cover" />
      <span aria-hidden className="absolute inset-0 -z-[1] bg-[linear-gradient(180deg,rgba(16,14,21,.3),rgba(16,14,21,.55)_45%,rgba(16,14,21,.92))]" />
      <div className="flex h-11 items-center">
        <span className="flex items-center gap-0.5 pl-1 text-row font-semibold">
          <ChevronLeft className="size-5" aria-hidden />
          Home
        </span>
        <span className="ml-auto flex h-9 items-center gap-1.5 rounded-full bg-[rgba(11,14,21,.66)] px-3.5 text-body-small font-semibold">
          <Check className="size-4" strokeWidth={2.5} aria-hidden />
          Following
        </span>
        <span className="grid size-11 place-items-center">
          <MoreHorizontal className="size-5" aria-hidden />
        </span>
      </div>
      <h1 className="type-caption truncate px-2 pt-2 text-headline-card leading-none">{w.league.name}</h1>
      <p className="mt-1.5 h-[18px] truncate px-2 text-detail font-semibold text-foreground/80">{w.league.sub}</p>
    </header>
  );
}
const TABS = [
  ["Schedule", ListOrdered],
  ["Games", Gamepad2],
  ["Players", Users],
  ["Chat", MessageCircle],
] as const;
export function TabBar({ onTab }: { onTab: (name: string) => void }) {
  return (
    <nav aria-label="League" className="nd-fixed-x fixed bottom-0 z-30 grid h-[calc(66px+env(safe-area-inset-bottom,0px))] grid-cols-4 border-t border-border bg-panel-menu/94 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-[14px]">
      {TABS.map(([label, Icon]) => {
        const on = label === "Games";
        return (
          <button key={label} type="button" aria-current={on ? "page" : undefined} onClick={() => onTab(label)} className={`flex flex-col items-center justify-center gap-[5px] text-badge font-semibold ${on ? "text-foreground" : "text-muted-foreground"}`}>
            <Icon className={`size-5 ${on ? "-translate-y-0.5 text-chyron-line" : ""}`} aria-hidden />
            {label}
          </button>
        );
      })}
      <i aria-hidden className="absolute -top-px left-[calc(25%+7.5%)] h-[3px] w-[10%] rounded-b-[2px] bg-chyron-line" />
    </nav>
  );
}
/** A page opened from the tab: its way back, its name, and whatever steps it on. */
export function PageBar({ back, title, onBack }: { back: string; title: ReactNode; onBack: () => void }) {
  return (
    <header className="sticky top-[var(--lab-top,0px)] z-20 grid grid-cols-[1fr_auto_1fr] items-center border-b border-border bg-background/95 px-2.5 backdrop-blur-md">
      <button type="button" data-back onClick={onBack} className="flex h-14 items-center gap-0.5 justify-self-start rounded-[3px] pl-1 pr-2.5 text-row font-semibold">
        <ChevronLeft className="size-5" aria-hidden />
        {back}
      </button>
      <h1 className="type-bar-title">{title}</h1>
      <span />
    </header>
  );
}
/** One before, one after, round what you're on. */
export function Steps({ label, prev, next, onStep }: { label: ReactNode; prev: boolean; next: boolean; onStep: (d: -1 | 1) => void }) {
  const arrow = "nd-press grid size-11 place-items-center rounded-[3px] disabled:opacity-25";
  return (
    <span className="flex items-center justify-between">
      <button type="button" aria-label="The one before" data-step="-1" disabled={!prev} onClick={() => onStep(-1)} className={arrow}>
        <ChevronLeft className="size-6" aria-hidden />
      </button>
      <b className="type-head">{label}</b>
      <button type="button" aria-label="The one after" data-step="1" disabled={!next} onClick={() => onStep(1)} className={arrow}>
        <ChevronRight className="size-6" aria-hidden />
      </button>
    </span>
  );
}

// ---------- what to do now ----------

/** The one thing due, as a show's Games tab has it since release 5.7: which week, how many and when the first one starts (each can be changed until its
 *  own game does), then the move on its button. The page's one yellow. */
export function Due({ w, go, quiet = false }: { w: World; go: Doing["go"]; quiet?: boolean }) {
  if (!w.due) return w.quiet ? <p data-quiet className="px-4 pt-5 text-row text-muted-foreground">{w.quiet}</p> : null;
  const round = w.rounds.find((r) => r.key === w.due!.round);
  const all = w.games.filter((g) => g.round === w.due!.round);
  const left = all.filter((g) => Date.parse(g.at) > Date.parse(w.now) && !w.picks.some((p) => p.who === w.you && p.game === g.id)).length;
  const some = left < all.length && w.picks.some((p) => p.who === w.you && all.some((g) => g.id === p.game));
  // "The first game", until one of them has begun.
  const which = all.length === 1 ? "It" : all.some((g) => begun(w, g)) ? "The next game" : "The first game";
  const [head, line] = left
    ? [all.length === 1 ? "One winner to pick" : `${left} ${left === 1 ? "winner" : "winners"}${some ? " left" : ""} to pick`, `${which} starts at ${w.due.by}`]
    : [all.length === 1 ? "You’ve picked it" : `All ${all.length} picked`, all.length === 1 ? "Change it until it starts" : "Change one until its game starts"];
  return (
    <section className="px-4 pt-3" data-todo={left} data-quiet={left ? undefined : ""}>
      <div className="overflow-hidden rounded-[3px] bg-plate pb-3 text-plate-foreground shadow-plate">
        <div className="flex min-h-[44px] items-stretch">
          <span className="type-caption -mr-[13px] flex flex-none items-center whitespace-nowrap bg-background pl-[11px] pr-[22px] text-row tracking-[0.04em] [clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)]">{round?.label ?? "This week"}</span>
          <span className="flex min-w-0 flex-1 flex-col justify-center py-2.5 pl-5 pr-3">
            <b className="type-row block leading-tight">{head}</b>
            <span className="mt-0.5 block text-detail leading-tight text-plate-foreground/75">{line}</span>
          </span>
        </div>
        <div className="px-3 pt-2.5">
          <Btn tone={quiet || !left ? "optional" : "must"} wide {...(left ? { "data-pick-now": "" } : { "data-see-picks": "" })} onClick={() => go({ to: "picks" })}>
            {!left ? (all.length === 1 ? "See your pick" : "See your picks") : left === 1 ? "Pick who wins" : some ? "Finish your picks" : "Make your picks"}
          </Btn>
        </div>
      </div>
    </section>
  );
}

// ---------- a big night ----------

/** Two teams' colours meeting, their names on them and the hour between: the matchup's own head, at three sizes. Under the hour: the day, where it isn't
 *  today or it has a name (`said`: a heading over it says that already); else who shows it. */
export function Fields({ w, g, n, size, said }: { w: World; g: RealGame; n?: Night; size: "strip" | "card" | "big"; said?: boolean }) {
  const [a, h] = [w.teams[g.away], w.teams[g.home]];
  const held = n?.state === "on" && w.held.includes(g.id);
  const score = n?.state === "on" && !held ? n.score : winnerOf(w, g) ? g.score : null;
  const won = winnerOf(w, g);
  const H = { strip: 64, card: 104, big: 176 }[size];
  const day = !said && n?.occasion ? n.occasion : dayKey(g.at) === dayKey(w.now) || begun(w, g) ? g.net : whenWord(g.at, w.now);
  const half = (t: Team, left: boolean) => {
    const state: FieldState = won && won !== "tie" && won !== t.id ? "lost" : "rest";
    // Whoever's team it is stands by it: what makes a game between two of you yours.
    const fans = w.people.filter((p) => p.team === t.id && w.league.id.startsWith("football"));
    return (
      <span className={`relative flex min-w-0 flex-1 overflow-hidden ${left ? "justify-start" : "justify-end"} items-end`} style={{ background: teamField(t.color, state) }}>
        {size !== "big" && (
          <span aria-hidden className={`type-score absolute top-[14%] text-white/[0.13] ${left ? "left-3" : "right-3"}`} style={{ fontSize: size === "card" ? "10.4cqw" : 28 }}>
            {t.abbr}
          </span>
        )}
        <span className={`relative flex min-w-0 items-center gap-2 ${left ? "" : "flex-row-reverse"} ${size === "big" ? "px-4 pb-4" : size === "card" ? "px-3 pb-2.5" : "px-3 pb-2"}`}>
          {fans.map((p) => <Seat key={p.id} p={p} size={size === "big" ? 32 : 22} />)}
          <b className={`type-caption min-w-0 truncate text-white [text-shadow:0_1px_2px_rgba(0,0,0,.5)] ${size === "big" ? "text-headline-card" : size === "card" ? "text-num" : "text-body"} ${state === "lost" ? "opacity-60" : ""}`}>{t.short}</b>
        </span>
      </span>
    );
  };
  return (
    <span className="@container relative flex w-full" style={{ height: H }} aria-label={`${a.short} at ${h.short}`}>
      {half(a, true)}
      {half(h, false)}
      <span aria-hidden className="absolute inset-y-0 left-1/2 w-20 -translate-x-1/2" style={{ background: `linear-gradient(90deg, transparent, color-mix(in oklab, ${teamField(a.color, "rest")} 50%, ${teamField(h.color, "rest")}) 50%, transparent)` }} />
      <span className={`absolute left-1/2 -translate-x-1/2 bg-background text-center shadow-[0_8px_20px_rgba(0,0,0,.45)] [clip-path:polygon(9px_0,100%_0,calc(100%_-_9px)_100%,0_100%)] ${size === "big" ? "top-7 min-w-[148px] px-6 py-3" : size === "card" ? "top-4 min-w-[104px] px-4 py-2" : "top-2.5 min-w-[78px] px-3 py-1.5"}`}>
        {score ? (
          <span className={`type-score flex items-center justify-center gap-3 ${size === "big" ? "text-headline" : size === "card" ? "text-num-lead" : "text-body"}`}>
            <span className={score[0] < score[1] ? "opacity-55" : ""}>{score[0]}</span>
            <span className={score[1] < score[0] ? "opacity-55" : ""}>{score[1]}</span>
          </span>
        ) : (
          <span className={`type-num block whitespace-nowrap ${size === "big" ? "text-headline-card" : size === "card" ? "text-num" : "text-body"}`}>{held ? "Started" : (/\d+(:\d+)? [AP]M/.exec(n?.when ?? "")?.[0] ?? "")}</span>
        )}
        {size !== "strip" && <span className="mt-1 block whitespace-nowrap text-badge text-muted-foreground">{n?.state === "on" ? (held ? "Score hidden" : n.clock) : day}</span>}
      </span>
    </span>
  );
}

/** Who's in: by name, or how many once their faces are three. */
export const inWords = (w: World, ids: string[]) => {
  if (!ids.length) return "Nobody’s in yet";
  if (ids.length > 2) return `${["Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"][ids.length - 3] ?? ids.length} of you`;
  const s = whoWords(w, ids);
  return `${s} ${ids.length === 1 && !ids.includes(w.you) ? "is" : "are"} in`;
};

/** A series under its night's game: seven squares, whose each one was, and who each of you took to win it. */
function SeriesRow({ w, n }: { w: World; n: Night }) {
  const s = n.series!;
  const next = s.won.indexOf(null);
  const sides = [...new Set(s.took.map((t) => t.side))];
  return (
    <div className="border-b border-border px-3.5 pb-3 pt-3.5" data-series>
      <b className="type-row block">{s.says}</b>
      <ol className="mt-3 grid grid-cols-7 gap-1.5">
        {s.won.map((side, i) => (
          <li key={i} aria-label={`Game ${i + 1}: ${side ? w.teams[side].short : i === next ? "tonight" : "to come"}`} className={`grid h-10 place-items-center rounded-[3px] ${i === next ? "chosen" : side ? "" : "bg-foreground/[0.04]"}`}>
            {side ? <Mark t={w.teams[side]} size="sm" /> : <b className={`type-num text-body ${i === next ? "" : "text-muted-foreground"}`}>{i + 1}</b>}
          </li>
        ))}
      </ol>
      <p className="mt-3 flex flex-col gap-1.5">
        {sides.map((side) => {
          const ids = s.took.filter((t) => t.side === side).map((t) => t.who);
          return (
            <span key={side} className="flex items-center gap-2 text-body-small text-muted-foreground">
              <Seats w={w} ids={ids} size={22} />
              {`${whoWords(w, ids)} said the ${w.teams[side].short}`}
            </span>
          );
        })}
      </p>
    </div>
  );
}

/** A night we watch together: one card, the same on the league, on Home and on the Games page. Before it: the two teams, the hour, who's watching. While
 *  it's on: the score, everybody's points, the way in. Over: one line, who won it. */
export function NightCard({ w, n, doing, big, yellow }: { w: World; n: Night; doing: Doing; big?: boolean; yellow?: boolean }) {
  const g = gameOf(w, n.game);
  if (n.state === "over") return <NightLine w={w} n={n} go={doing.go} />;
  const mine = n.in.includes(w.you);
  const lead = [...(n.points ?? [])].sort((x, y) => y.n - x.n);
  return (
    <article data-night={n.id} data-state={n.state} className="@container overflow-hidden rounded-[4px] bg-card">
      <button type="button" onClick={() => doing.go({ to: "game", game: g.id })} className="block w-full text-left" aria-label={`${w.teams[g.away].short} at ${w.teams[g.home].short}, ${n.when}`}>
        <Fields w={w} g={g} n={n} size={big ? "big" : "card"} said={big} />
      </button>
      {n.series && <SeriesRow w={w} n={n} />}
      {n.state === "on" ? (
        <div className="px-3.5 pb-3.5 pt-3">
          <ul className="grid grid-cols-2 gap-x-6">
            {lead.slice(0, 4).map((x) => {
              const p = personOf(w, x.who);
              return (
                <li key={x.who} className="flex min-h-10 items-center gap-2.5">
                  <Seat p={x.who === "guest" ? { face: "penguin", colour: "#cfc8bb" } : p} size={24} />
                  <span className={`min-w-0 flex-1 truncate text-row ${x.who === w.you ? "font-extrabold" : "font-semibold"}`}>{x.name}</span>
                  <b className="type-num text-num">{x.n}</b>
                </li>
              );
            })}
          </ul>
          <Btn tone={yellow ? "must" : "optional"} wide className="mt-3" onClick={() => doing.go({ to: "game", game: g.id })}>
            Watch along
          </Btn>
        </div>
      ) : (
        <div className="px-3.5 pb-1.5 pt-2.5">
          <div className="flex items-center gap-2">
            <b className="type-head min-w-0 flex-1">Who’s watching?</b>
            <button type="button" data-join-night={n.id} aria-pressed={mine} onClick={() => doing.join(n.id)} className={`nd-press flex h-11 flex-none items-center gap-1.5 rounded-[3px] px-4 text-row font-bold ${mine ? "chosen" : "outline-1 -outline-offset-1 outline-edge"}`}>
              {mine && <Check className="size-4" aria-hidden />}
              {mine ? "You’re in" : "I’m in"}
            </button>
          </div>
          <div className="mt-0.5 flex min-h-11 items-center gap-2">
            <Seats w={w} ids={n.in} size={24} max={5} />
            <span className={`min-w-0 flex-1 truncate text-body-small text-muted-foreground ${n.in.length > 4 ? "@max-[340px]:invisible" : ""}`}>{inWords(w, n.in)}</span>
            <button type="button" data-ask={n.id} onClick={() => doing.go({ to: "ask", night: n.id })} className="nd-press -mr-1 flex h-11 flex-none items-center px-1 text-body-small font-bold underline underline-offset-[3px]">
              Ask a friend
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
/** One game of a day with several: its two teams and its hour, who's in, and in. The one two of you follow stands taller. */
export function NightRow({ w, n, doing, tall }: { w: World; n: Night; doing: Doing; tall?: boolean }) {
  const g = gameOf(w, n.game);
  const mine = n.in.includes(w.you);
  return (
    <div data-night={n.id} data-state={n.state} className="border-t border-border first:border-t-0">
      <button type="button" onClick={() => doing.go({ to: "game", game: g.id })} className="block w-full" aria-label={`${w.teams[g.away].short} at ${w.teams[g.home].short}, ${n.when}`}>
        <Fields w={w} g={g} n={n} size={tall ? "card" : "strip"} said />
      </button>
      <div className="flex min-h-[52px] items-center gap-2 pl-3.5 pr-1.5">
        <Seats w={w} ids={n.in} size={22} max={5} />
        <span className="min-w-0 flex-1 truncate text-body-small text-muted-foreground">{inWords(w, n.in)}</span>
        <button type="button" data-join-night={n.id} aria-pressed={mine} onClick={() => doing.join(n.id)} className={`nd-press flex h-11 flex-none items-center gap-1.5 rounded-[3px] px-3 text-row font-bold ${mine ? "text-muted-foreground" : ""}`}>
          {mine && <Check className="size-4" aria-hidden />}
          {mine ? "You’re in" : "I’m in"}
        </button>
      </div>
    </div>
  );
}
/** A night that's over: one line. */
export function NightLine({ w, n, go }: { w: World; n: Night; go: Doing["go"] }) {
  const top = [...(n.points ?? [])].sort((a, b) => b.n - a.n)[0];
  const g = gameOf(w, n.game);
  return (
    <button type="button" data-night={n.id} data-state="over" onClick={() => go({ to: "game", game: g.id })} className="nd-press flex min-h-[60px] w-full items-center gap-3 px-3.5 py-2 text-left">
      {top && <Seat p={personOf(w, top.who)} size={36} />}
      <span className="min-w-0 flex-1">
        <b className="type-row block">{top ? `${top.who === w.you ? "You" : top.name} won, ${top.n} points` : "Nobody played"}</b>
        <span className="block text-pretty text-detail text-muted-foreground">{`${n.when}’s watch along, ${w.teams[g.away].short} at ${w.teams[g.home].short}`}</span>
      </span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

// ---------- our other games ----------

/** How long a game lasts, as a friend would say it: tonight (or the day it's on), this week, all season. */
const longWords = (w: World, l: Playing["length"], xs: Playing[]) => (l === "week" ? "This week" : l === "season" ? "All season" : xs[0]?.on ? whenWord(gameOf(w, xs[0].on).at, w.now) : "Tonight");
export function PlayLine({ w, x, doing }: { w: World; x: Playing; doing: Doing }) {
  const g = x.on ? gameOf(w, x.on) : null;
  return (
    <div className="flex items-center gap-3 border-t border-border pr-3.5 first:border-t-0">
      <button type="button" data-play={x.id} onClick={() => doing.go({ to: "play", id: x.id })} className="nd-press flex min-h-[68px] min-w-0 flex-1 items-center gap-3 py-2 pl-3.5 text-left">
        <span className="grid size-10 flex-none place-items-center rounded-[3px] bg-secondary">
          <Pictogram id={x.icon} className="size-6" />
        </span>
        <span className="min-w-0 flex-1">
          <b className="type-row block text-pretty">{g ? `${x.name}, ${w.teams[g.away].short} at ${w.teams[g.home].short}` : x.name}</b>
          <span className="mt-0.5 block text-pretty text-detail text-muted-foreground">{x.says}</span>
        </span>
        {!x.join && <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />}
      </button>
      {x.join && (
        <button type="button" data-join={x.id} onClick={() => doing.joinGame(x.id)} className="nd-press h-11 flex-none rounded-[3px] px-3.5 text-row font-bold outline-1 -outline-offset-1 outline-edge">
          Join
        </button>
      )}
    </div>
  );
}
/** Our games of a week that are done, on that week's page: what it was, and how it went. */
export function EndedList({ w, round, go }: { w: World; round: string; go: Doing["go"] }) {
  const nights = w.nights.filter((n) => n.state === "over" && gameOf(w, n.game).round === round);
  const xs: Ended[] = w.ended.filter((x) => x.round === round);
  if (!nights.length && !xs.length) return null;
  return (
    <section className="mt-8" data-ended={xs.length + nights.length}>
      <Head>What else we played</Head>
      <div className="mt-4 overflow-hidden rounded-[4px] bg-card [&>*:first-child]:border-t-0">
        {nights.map((n) => <NightLine key={n.id} w={w} n={n} go={go} />)}
        {xs.map((x) => (
          <button key={x.id} type="button" data-ended-game={x.id} onClick={() => go({ to: "play", id: x.id })} className="nd-press flex min-h-[64px] w-full items-center gap-3 border-t border-border px-3.5 py-2 text-left">
            <span className="grid size-10 flex-none place-items-center rounded-[3px] bg-secondary">
              <Pictogram id={x.icon} className="size-6" />
            </span>
            <span className="min-w-0 flex-1">
              <b className="type-row block text-pretty">{x.name}</b>
              <span className="mt-0.5 block text-pretty text-detail text-muted-foreground">{x.says}</span>
            </span>
            <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
          </button>
        ))}
      </div>
    </section>
  );
}
/** What's on besides picks, by how long it lasts: tonight, this week, all season. One panel, one kind of line. */
export function PlayList({ w, doing, only }: { w: World; doing: Doing; only?: Playing["length"][] }) {
  const over = w.nights.filter((n) => n.state === "over");
  const groups = (["night", "week", "season"] as const).filter((l) => !only || only.includes(l)).map((l) => ({ l, xs: w.playing.filter((x) => x.length === l) })).filter((x) => x.xs.length);
  if (!groups.length && !over.length) return null;
  return (
    <div className="overflow-hidden rounded-[4px] bg-card">
      {over.map((n) => <NightLine key={n.id} w={w} n={n} go={doing.go} />)}
      {groups.map(({ l, xs }, i) => (
        <div key={l} data-length={l}>
          <p className={`type-label bg-foreground/[0.04] px-3.5 py-2 text-muted-foreground ${i || over.length ? "border-t border-border" : ""}`}>{longWords(w, l, xs)}</p>
          {xs.map((x) => <PlayLine key={x.id} w={w} x={x} doing={doing} />)}
        </div>
      ))}
    </div>
  );
}

/** Everything held, said once, with the one way to see it. */
export function ShowAll({ w, doing, label }: { w: World; doing: Doing; label: string }) {
  if (!w.held.length) return null;
  return (
    <button type="button" data-show-all onClick={() => doing.show(w.held)} className="nd-press flex min-h-12 w-full items-center justify-center gap-2 border-t border-border text-row font-bold">
      <Eye className="size-[18px]" aria-hidden />
      {label}
    </button>
  );
}
export const CAME_WORDS: Record<Came, string> = { right: "right", wrong: "wrong", tie: "a tie", held: "hidden", waiting: "to come" };
