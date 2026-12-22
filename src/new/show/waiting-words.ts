// Round e3f: one set of words for a season decided as far as everyone else has played, waiting on whoever is still to play at their
// own pace (GameView.waitingOn), and for how it ended once everyone has. The game page's line, the reveal's table beat and the own-pace
// reveal's end all read these, so they can't disagree (docs/design-round/e3f-spec.md).
import type { GameView } from "@/lib/game/game-view";
import { whoAt } from "@/lib/game/next-up";
import { epName } from "@/lib/game/show-words";
import type { ShowData } from "../screens/show-space";

const first = (n: string) => n.split(/\s+/)[0];
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
const gap = (a: number, b: number) => Math.round(Math.abs(a - b) * 10) / 10;

/** "Drive-by leads · Fan still to play Ep 12 and 13"; two or more: "Drive-by leads · still to play: Drive-by Ep 13, Fan Ep 12 and 13". */
export function waitingWords(words: ShowData["words"], wg: GameView): { lead: string; rest: string } | null {
  const w = wg.waitingOn;
  if (!w) return null;
  const youName = wg.you?.name ?? null;
  const who = (n: string) => (n === youName ? "You" : first(n));
  const leaders = w.leaders.map(who);
  const lead = `${leaders.length > 2 ? `${leaders.slice(0, -1).join(", ")} and ${leaders.at(-1)}` : leaders.join(" and ")} ${leaders.length === 1 && leaders[0] !== "You" ? "leads" : "lead"}`;
  const eps = (s: { from: number; to: number }) => (s.from === s.to ? epName(words, s.from, "short") : s.to === s.from + 1 ? `${epName(words, s.from, "short")} and ${s.to}` : `${epName(words, s.from, "short")} to ${s.to}`);
  // Each seat still to play by name, the leader too ("Drive-by leads, with Ep 13 still to play" read as nobody's Ep 13: e3f's check).
  const one = (s: { name: string; from: number; to: number }) => `${who(s.name) === "You" ? "you" : who(s.name)} ${eps(s)}`;
  const rest = w.seats.length === 1 ? `${one(w.seats[0]).replace(/^(\S+) /, "$1 still to play ")}` : `still to play: ${w.seats.map(one).join(", ")}`;
  return { lead, rest };
}

/** How a finished game ended for you, in its points: "You won the Fantasy league by 8.5", "Drive-by won · you finished 2nd, 8.5
 *  behind", "You tied for 1st with Fan". Null before it's over, or without a seat or a table of points. */
export function endingWords(wg: GameView): string | null {
  if (!wg.over || !wg.you || wg.table.length < 2) return null;
  const rows = [...wg.table].sort((a, b) => a.place - b.place);
  const me = rows.find((r) => r.you)!;
  const tied = rows.filter((r) => !r.you && r.place === me.place);
  if (tied.length) return me.place === 1 ? `You tied for 1st with ${tied.map((r) => first(r.name)).join(" and ")}` : `You finished tied ${ordinal(me.place)} with ${tied.map((r) => first(r.name)).join(" and ")}`;
  if (me.place === 1) return `You won the ${wg.name} by ${gap(me.total, rows[1].total)}`;
  const champs = rows.filter((r) => r.place === 1).map((r) => first(r.name));
  const above = rows.filter((r) => r.place < me.place).sort((a, b) => b.place - a.place)[0];
  return `${champs.join(" and ")} won · you finished ${ordinal(me.place)}, ${gap(above.total, me.total)} behind${above.place === 1 ? "" : ` ${whoAt(rows.filter((r) => r.place === above.place).map((r) => first(r.name)), above.place)}`}`;
}
