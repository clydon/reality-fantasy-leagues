// Round e3f: one set of words for a season decided as far as everyone else has played, waiting on whoever is still to play at their
// own pace, or to watch it at all (GameView.waitingOn; still-to-watch.ts has the rule, and the words Home says too), and for how it ended
// once everyone has. The game page's line, the reveal's table beat and the own-pace reveal's end all read these, so they can't disagree
// (docs/design-round/e3f-spec.md).
import type { GameView } from "@/lib/game/game-view";
import { andList } from "@/lib/game/modules";
import { whoAt } from "@/lib/game/next-up";
import { epName } from "@/lib/game/show-words";
import { waitsOnLine } from "@/lib/game/still-to-watch";
import type { ShowData } from "../screens/show-space";
import { someNamed } from "@/lib/game/people-named";

const first = (n: string) => n.split(/\s+/)[0];
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
const gap = (a: number, b: number) => Math.round(Math.abs(a - b) * 10) / 10;

/** "Drive-by leads · Fan still has to watch Ep 12 and 13"; two or more: "Drive-by leads · still to watch: Drive-by Ep 13, Fan Ep 12 and 13". */
export function waitingWords(words: ShowData["words"], wg: GameView): { lead: string; rest: string } | null {
  const w = wg.waitingOn;
  if (!w) return null;
  const youName = wg.you?.name ?? null;
  const who = (n: string) => (n === youName ? "You" : first(n));
  // You first, as Home says it; three level or more by the first and how many (twelve level at the top was twelve names).
  const leaders = w.leaders.map(who).sort((a, b) => Number(b === "You") - Number(a === "You"));
  const lead = `${andList(leaders)} ${leaders.length === 1 && leaders[0] !== "You" ? "leads" : "lead"}`;
  // Each seat still to watch by name, the leader too ("Drive-by leads, with Ep 13 still to play" read as nobody's Ep 13: e3f's check).
  return { lead, rest: waitsOnLine(w.seats, (n) => epName(words, n, "short"), youName) };
}

/** How a finished game ended for you, in its points: "You won the Fantasy league by 8.5", "Drive-by won · you finished 2nd, 8.5
 *  behind", "You tied for 1st with Fan". Null before it's over, or without a seat or a table of points. */
export function endingWords(wg: GameView): string | null {
  if (!wg.over || !wg.you || wg.table.length < 2) return null;
  const rows = [...wg.table].sort((a, b) => a.place - b.place);
  const me = rows.find((r) => r.you)!;
  const tied = rows.filter((r) => !r.you && r.place === me.place);
  if (tied.length) return me.place === 1 ? `You tied for 1st with ${someNamed(tied.map((r) => first(r.name)))}` : `You finished tied ${ordinal(me.place)} with ${someNamed(tied.map((r) => first(r.name)))}`;
  if (me.place === 1) return `You won the ${wg.name} by ${gap(me.total, rows[1].total)}`;
  const champs = rows.filter((r) => r.place === 1).map((r) => first(r.name));
  const above = rows.filter((r) => r.place < me.place).sort((a, b) => b.place - a.place)[0];
  return `${someNamed(champs)} won · you finished ${ordinal(me.place)}, ${gap(above.total, me.total)} behind${above.place === 1 ? "" : ` ${whoAt(rows.filter((r) => r.place === above.place).map((r) => first(r.name)), above.place)}`}`;
}
