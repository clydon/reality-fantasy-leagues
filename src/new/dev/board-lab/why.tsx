"use client";

// The small question mark (the user, 2026-12-25: "a subtle and very small information or question button that opens a longer explanation of something ... only when expanding, or up to you, we want it subtle so it
// doesn't hurt the UI"). One for whatever's open and none on anything shut: beside a row's name in Advanced, beside a sheet's title. A tap says, right there and above the choices, what the choice you're on does,
// in a sentence or two; tap another and it says that one's. Words only: never a control in them.
import type { ReactNode } from "react";

export const Ask = ({ about, on, onClick }: { about: string; on: boolean; onClick: () => void }) => (
  <button type="button" data-why aria-expanded={on} aria-label={`What does ${about} mean?`} onClick={(e) => (e.stopPropagation(), onClick())} className="nd-press -my-3 -ml-1 grid size-11 flex-none place-items-center">
    <span className={`grid size-[18px] place-items-center rounded-full text-[12px] font-bold leading-none ${on ? "bg-foreground text-background" : "bg-foreground/[.14] text-muted-foreground"}`}>?</span>
  </button>
);
export const Said = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <p data-said key={String(children)} className={`board-in text-pretty text-body-small font-medium leading-snug text-foreground/80 ${className}`}>{children}</p>
);

/** What an Advanced row does: one for each way it can be, or one for them all. */
export const ROWS: Record<string, string | string[]> = {
  pool: "Untick a group and nobody can pick them. Everybody ticked means everybody’s there to pick.",
  must: "Every team has to end up with at least this many. The draft won’t let you finish without them.",
  lineup: "How many of each you start every week. Flex takes a running back, a receiver or a tight end.",
  day: ["You start it with a button, once everybody’s here.", "It opens by itself at 8 tonight, and everybody’s told.", "Any day and time you like. Everybody’s told an hour before."],
  clock: ["Everybody takes as long as they need. Good when you can’t all be there at once.", "Quick, with all of you there. Run out of time and the best one left is picked for you.", "A draft over an afternoon. Run out of time and the best one left is picked for you.", "A draft over a few days. Run out of time and the best one left is picked for you."],
  ir: "Somebody who’s hurt can wait here without taking up a place on your bench.",
  miss: ["Forget to pick and it counts as a wrong one.", "Forget to pick and nothing happens. You just don’t score.", "Forget to pick and you get the best one you haven’t used."],
  double: "Everything scored that night counts twice. Tap as many as you like.",
  bonus: "Extra for a big day, on top of the usual points.",
  every: ["The same questions come back each time, with new answers.", "Every second time, so there’s less to keep up with.", "Asked once, at the start, and settled when it happens."],
  rare: "Right when nobody else was? It pays more than when you all got it.",
  hide: "Nobody sees your answers till it starts, so nobody can copy them.",
  playoffs: "From here only the top of the table play on, till one of you is left.",
  odd: ["With an odd number of you, somebody has nobody to play each week. They play the middle score of everybody else’s.", "With an odd number of you, one of you has the week off."],
  again: ["You play everybody once before you play anybody twice.", "Drawn each week, so you could meet the same friend twice running."],
  first: "The first time somebody’s knocked out. Everybody’s safe till then.",
  many: "The lowest scores that night are out of the game.",
  theirs: ["Whoever’s knocked out, their people can be picked by the rest of you.", "Their people leave the game with them."],
  swaps: "Trade somebody on your team for somebody nobody has, this many times.",
  who: ["Two of you want the same person? Whoever’s lower in the table gets them.", "Two of you want the same person? You take turns going first.", "Whoever taps first gets them."],
  forget: ["If somebody on your team goes home and you don’t pick, the best person left joins by themselves.", "Your place stays empty, and scores nothing, till you fill it."],
  starts: "Points count from here on. Whatever happened before doesn’t.",
  late: ["Once it starts, your picks are locked.", "You can still change your picks for two hours after it starts.", "You can still change your picks for a day after it starts."],
  hidden: "Nobody sees yours till it starts, so nobody can copy them.",
};
export const whyRow = (id: string, v: number | null) => {
  const w = ROWS[id];
  return Array.isArray(w) ? (w[v ?? 0] ?? w[0]) : (w ?? null);
};

/** What a control in a sheet does, by the catalogue's change and control; and by value where they differ. */
const LEVERS: Record<string, string | Record<string, string>> = {
  "size.each": "How many people are on your team.",
  "size.n": "How many of them score for you each time. The rest sit out, and you can switch them before the next one.",
  "stats.preset": { standard: "Only yards, touchdowns and mistakes count. A catch by itself is worth nothing.", half: "Half a point for every catch, on top of the yards. What most leagues use.", ppr: "A point for every catch. Good for receivers who get a lot of short ones.", own: "The numbers you’ve set yourself." },
  "captain.times": "Pick one of your team each time. What they score is multiplied.",
  "draft.order": { snake: "You take turns, one at a time. Whoever picks last in a round goes first in the next.", blind: "Everybody picks at once, in secret. Two of you can end up with the same person.", draw: "Your team’s dealt to you.", auction: "Everybody has the same money, and you bid for each person." },
  "draft.own": { exclusive: "Once somebody’s on your team, nobody else can have them.", shared: "Any number of you can have the same person." },
  "matchups.playoffs": "The top of the table play each other at the end.",
  "matchups.odd": { median: "With an odd number of you, somebody plays the middle score of everybody else’s.", bye: "With an odd number of you, one of you has the week off." },
  "standing.lives": "How many times you can be wrong before you’re out.",
  "traitors.count": "This many of you are told in secret. The rest try to work out who.",
};
export const whyLever = (key: string, v: unknown) => {
  const w = LEVERS[key];
  return typeof w === "string" ? w : (w?.[String(v)] ?? null);
};
/** What a whole part is about, for a sheet of pictures that has no controls with names. */
export const PARTS: Record<string, string> = {
  win: "How the winner’s decided. The points are counted the same way whichever you choose.",
  out: "What happens to your team when somebody on it goes home.",
  due: "When your picks have to be in. Whoever watches later has till they start watching.",
  points: "What each thing somebody does is worth. Whoever’s on your team earns it for you.",
  season: "When the game ends. Nothing after that counts.",
  people: "Who can come in, and whether you have to say yes first.",
};
