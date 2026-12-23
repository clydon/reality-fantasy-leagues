"use client";

// What are we playing? (docs/design-round/guests-shape.md, "Running a room"): the host's one list, how tonight works for everyone else, and
// making a season of it. The calls are always on; one more can go beside them, and it pays into the same points. Local development only.
import { useState, type ReactNode } from "react";
import { ChevronRight, EyeOff, Grid3x3, ListChecks, ListOrdered, UserMinus, type LucideIcon } from "lucide-react";
import { Chip } from "../../ui/chip";
import { Sheet } from "../../ui/sheet";
import { eachOf, offeredOf, PAYS, type GameId } from "./games";
import { Pet } from "./pet";
import { Bar } from "./room";
import type { Night } from "./night";

const ICON: Record<Exclude<GameId, "calls">, LucideIcon> = { blind: EyeOff, turns: ListOrdered, squares: Grid3x3, sheet: ListChecks, home: UserMinus, bingo: Grid3x3 };
const Mark = ({ id }: { id: GameId }) => {
  if (id === "calls") return <Chip size={24} />;
  const I = ICON[id];
  return <I className="size-6 flex-none text-muted-foreground" aria-hidden />;
};

/** The host's: one tap picks it, and the lobby says so on every phone. */
export function Playing({ open, onClose, night, n, value, onPick, begun = false, show = false, season = false }: { open: boolean; onClose: () => void; night: Night; n: number; value: GameId; onPick: (g: GameId) => void; begun?: boolean; show?: boolean; /** Opened on the season's page. */ season?: boolean }) {
  const [page, setPage] = useState(season);
  const list = offeredOf({ night, n, begun, show });
  return page ? (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title="Make it a season" back={{ label: "Back to tonight’s games", onClick: () => setPage(false) }}>
      <Season />
    </Sheet>
  ) : (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title="What are we playing?" subtitle="Questions all game. Add one more if you like">
      <div data-playing={value}>
        <div role="radiogroup" aria-label="Tonight’s game" className="overflow-hidden rounded-[4px] bg-background">
          {list.map((g) => {
            const on = g.id === value;
            return (
              <button key={g.id} type="button" role="radio" aria-checked={on} disabled={!!g.off} data-game={g.id} onClick={() => (onPick(g.id), onClose())} className={`nd-press flex min-h-[66px] w-full items-center gap-3 border-t border-border px-3 py-2.5 text-left first:border-t-0 ${on ? "chosen" : ""}`}>
                <span className={g.off ? "opacity-45" : ""}>
                  <Mark id={g.id} />
                </span>
                <span className="min-w-0 flex-1">
                  <b className={`type-head block ${g.off ? "text-muted-foreground" : ""}`}>{g.name}</b>
                  <span className="mt-0.5 block text-body-small text-muted-foreground">{g.off ?? g.line}</span>
                </span>
                {g.takes && !g.off && <span className="flex-none text-body-small font-semibold text-muted-foreground">{g.takes}</span>}
              </button>
            );
          })}
        </div>
        <p className="mt-2.5 px-1 text-body-small text-muted-foreground">{`What you add pays into the same points, up to ${PAYS[0]} a person.`}</p>
        <button type="button" data-season onClick={() => setPage(true)} className="nd-press mt-3 flex min-h-[60px] w-full items-center gap-3 rounded-[4px] px-3 py-2 text-left outline-1 -outline-offset-1 outline-edge">
          <span className="min-w-0 flex-1">
            <b className="type-head block">Make it a season</b>
            <span className="mt-0.5 block text-body-small text-muted-foreground">For weeks, not a night. Everyone signs up</span>
          </span>
          <ChevronRight className="size-5 flex-none" aria-hidden />
        </button>
      </div>
    </Sheet>
  );
}

const Fact = ({ t, s }: { t: string; s: string }) => (
  <li className="border-t border-border py-3 first:border-t-0">
    <b className="type-head block">{t}</b>
    <span className="mt-0.5 block text-body text-muted-foreground">{s}</span>
  </li>
);

/** A season is an account each, a couch, and a game started on it: said before anything's asked. Tonight isn't touched by it. */
function Season() {
  return (
    <div data-season-page>
      <ul className="rounded-[4px] bg-background px-3.5">
        <Fact t="Everyone signs up" s="It takes an email. Whoever doesn’t still plays tonight" />
        <Fact t="This room becomes your couch" s="A place that’s yours, with everybody who says yes. They keep their animal and their name" />
        <Fact t="You pick the game next" s="A team for the rest of the NFL season, a weekly pick, or a show" />
      </ul>
      <div className="mt-4">
        <Bar title="Sign in and make it" line="Then we ask everyone here" end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} data="season" />
      </div>
    </div>
  );
}

/** The others', once the host has: asked once, and tonight goes on behind it. */
export function SeasonAsk() {
  return (
    <Sheet open onOpenChange={() => {}} title="Sam’s making it a season" subtitle="The same people, for the rest of the NFL season">
      <div data-season-ask>
        <div className="flex items-center gap-3">
          <span className="flex gap-1">
            {["g:sam", "g:priya", "g:mo", "g:dee"].map((id) => (
              <Pet key={id} id={id} size={34} />
            ))}
          </span>
          <span className="text-body font-semibold">Sam and 3 more are in</span>
        </div>
        <p className="mt-3 text-body text-muted-foreground">It takes an email, so you can get back in next week. You’re still playing tonight either way.</p>
        <div className="mt-4">
          <Bar title="I’m in" line="Sign up, and come back to the game" end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} data="in" />
        </div>
        <button type="button" className="nd-press mt-1.5 h-11 w-full text-row font-bold underline underline-offset-4">
          Only tonight
        </button>
      </div>
    </Sheet>
  );
}

/** How tonight goes, for whoever isn't the host: what happens, in the order it happens. */
export function How({ open, onClose, night, n, game }: { open: boolean; onClose: () => void; night: Night; n: number; game: GameId }) {
  const pay = `Most at the end gets ${PAYS[0]} points, then ${PAYS[1]}, then ${PAYS[2]}`;
  const stats = { t: "What they do in the game scores", s: `A touchdown is 6, or 4 if it’s thrown. Ten yards is 1, a catch is half, a field goal is 3 to 5. ${pay}` };
  const steps: Record<GameId, { t: string; s: string }[]> = {
    calls: [],
    blind: [{ t: "Pick 3 players in secret", s: "You get two minutes. A lot of you can have the same one" }, { t: "See everyone’s at once", s: "As soon as the last person’s in" }, stats],
    turns: [{ t: `Take turns, ${eachOf("turns", n)} players each`, s: "Across, then back. Twenty seconds each, and if you run out it takes the first on your list" }, stats],
    squares: [{ t: "Take some squares", s: "Each one is a pair of numbers, drawn once everybody has theirs" }, { t: "Watch the score’s last digits", s: "Your square at the end of a quarter gets 20 points, and 40 at the final" }],
    sheet: [{ t: "Make three picks", s: `Who wins, who throws for the most yards, and over or under ${night.total}` }, { t: "Each one you get right", s: "Is 30 points, once it’s over" }],
    home: [{ t: "Pick who goes home", s: "Before it starts" }, { t: "Get it right", s: "And split 100 points with everyone else who did" }],
    bingo: [{ t: "You each get nine squares", s: "Things that could happen tonight. No two cards are alike" }, { t: "Tap one as you see it", s: "It counts once two of you have. The first line gets 100 points, then 50, then 25" }],
  };
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title="How tonight works">
      <ul data-how={game} className="rounded-[4px] bg-background px-3.5">
        {[...steps[game], { t: "Questions all night", s: "One every few minutes, about what happens next. You each get 200 points to bet on them, and so does anyone who comes late" }].map((x) => (
          <Fact key={x.t} {...x} />
        ))}
      </ul>
    </Sheet>
  );
}

export type JoinRule = "yes" | "ask" | "no";
/** Whether new people can come in, in the words both the lobby's button and the night's use. */
export const JOIN: [JoinRule, string, string][] = [
  ["yes", "Can join", "They get 200 points and the questions"],
  ["ask", "Ask me first", "You say yes to each one"],
  ["no", "Can’t join", "Anyone who’s been here can still come back"],
];
/** The host's two for the room, the same in the lobby and all night: new people, and whether they can type. Neither touches whoever's here. */
export function Rules({ join, onJoin, type, onType }: { join: JoinRule; onJoin: (v: JoinRule) => void; type: boolean; onType: (v: boolean) => void }) {
  return (
    <div className="divide-y divide-border rounded-[4px] bg-background">
      <div className="px-3 pb-2.5 pt-2.5">
        <b id="new-people" className="type-head block">
          New people
        </b>
        <div role="radiogroup" aria-labelledby="new-people" className="mt-2 grid grid-cols-3 gap-[3px]" data-join={join}>
          {JOIN.map(([id, word]) => (
            <button key={id} type="button" role="radio" aria-checked={join === id} data-join-rule={id} onClick={() => onJoin(id)} className={`nd-press h-11 rounded-[3px] text-body-small font-bold ${join === id ? "chosen" : "bg-foreground/[.06] text-muted-foreground"}`}>
              {word}
            </button>
          ))}
        </div>
        <p className="mt-2 text-body-small text-muted-foreground">{JOIN.find((x) => x[0] === join)![2]}</p>
      </div>
      <Switch id="type" name="New people can type" note={type ? "Everyone can" : "Only whoever’s here now, or has signed in"} on={type} onChange={onType} />
    </div>
  );
}
function Switch({ id, name, on, onChange, note }: { id: string; name: string; on: boolean; onChange: (v: boolean) => void; note: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={on} data-switch={id} onClick={() => onChange(!on)} className="nd-press flex min-h-[60px] w-full items-center gap-3 px-3 py-2 text-left">
      <span className="min-w-0 flex-1">
        <b className="type-head block">{name}</b>
        <span className="mt-0.5 block text-body-small text-muted-foreground">{note}</span>
      </span>
      <span aria-hidden className={`relative h-8 w-[52px] flex-none rounded-full transition-colors duration-200 ${on ? "bg-good" : "bg-edge"}`}>
        <i className={`absolute left-1 top-1 block size-6 rounded-full bg-[#06080c] transition-transform duration-200 ${on ? "translate-x-5" : ""}`} />
      </span>
    </button>
  );
}
