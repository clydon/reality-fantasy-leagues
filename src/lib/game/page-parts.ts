import { leadOf } from "./modules";
import { finaleNeed, type NeedSeat } from "./finale-need";
import { has } from "./game-page/compile";
import type { GameView, LineupMove } from "./game-view";
import { askLine, firstName, num, plural, type GlanceM } from "./glance";
import type { StageStep } from "./slide-rows";
import { inShowWords, isOneNight, yourTeam } from "./show-words";

// What a game's page reads of its own rule from the game's view (lane 8, part 4; docs/design-round/l8-p4-page-shape.md): the line under its
// name, who won each episode, when a race was won, how a guillotine's season is cut, what makes you win at the finale. Pure, for the tests;
// own-part.tsx draws them.

const r1 = (n: number) => Math.round(n * 10) / 10;
const COUNT = ["no", "one", "two", "three", "four", "five", "six"];
const andThen = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")}, then ${xs[xs.length - 1]}`);

/** Fewer start in this one than usually do, never more than half of who's left (the spec's count.upTo): said where you set yours. `carried`: nobody's touched it, and its first ones play. `people`: what
 *  the show calls them ("castaways"). */
export function fewerWords(l: Pick<LineupMove, "slots" | "fewer">, carried: boolean, people: string): string | null {
  if (!l.fewer) return null;
  const says = (n: number) => COUNT[n] ?? num(n), one = l.slots === 1;
  return `${says(l.slots).replace(/^./, (c) => c.toUpperCase())} start${one ? "s" : ""} tonight: only ${says(l.fewer.left)} ${people} are left.${carried ? ` ${one ? "Your first one plays" : `Your first ${says(l.slots)} play`} unless you change it.` : ""}`;
}

/** The line under a game's name: what you do, then how you win ("Start 3 each episode · first to 85 wins"), in every state. `slots`: how
 *  many your lineup starts, where the game's own number isn't known. `words`: the show's for its people and its groups. */
export function headLine(wg: Pick<GameView, "page"> & Partial<Pick<GameView, "teams" | "table">>, episode: string, slots: number | null = null, words: { people: string; group: string } = { people: "people", group: "group" }): string {
  const one = { episode, episodes: episode };
  const line = isOneNight(one) ? inShowWords(headWords(wg, "Episode", slots, words), one) : headWords(wg, episode, slots, words);
  // Nobody else in it (lane 7 part 19): what you do, and no winning over anyone.
  if (wg.table?.length !== 1) return line;
  return line
    .replace(/ · (?:most points|most fantasy points|most lines|the biggest bank|longest streak|the most valuable team) wins$/, "")
    .replace(/ · last one standing$/, "")
    .replace(/(first to \S+) wins$/, "$1")
    .replace(/ · you win or lose together$/, wg.page.facts.lives ? ` · ${plural(wg.page.facts.lives, "life", "lives")}` : "");
}
/** A team by its size: "A team of 5", "One each", and "5 teams each" on a show whose people are teams (never "a team of 5 teams"). */
const teamSays = (each: number, people: string) => (each === 1 ? "One each" : yourTeam({ people }) === "teams" ? `${num(each)} teams each` : `A team of ${num(each)}`);
function headWords(wg: Pick<GameView, "page"> & Partial<Pick<GameView, "teams">>, episode: string, slots: number | null, words: { people: string; group: string }): string {
  const { page } = wg;
  const f = page.facts;
  const each = `each ${episode.toLowerCase()}`;
  const stages = page.stages?.filter((s) => !s.alongside) ?? [];
  if (stages.length > 1) return `${COUNT[stages.length] ? COUNT[stages.length].replace(/^./, (c) => c.toUpperCase()) : stages.length} parts: ${andThen(stages.map((s) => s.name))}`;
  const kind = askLine(page);
  const eps = `${episode.toLowerCase()}s`;
  if (page.rank === "coop") return `${kind} · you win or lose together`;
  if (f.bank != null) return `Bet from your bank ${each} · the biggest bank wins`;
  if (page.get === "none" && page.rank === "total" && kind.length < 26) return `${kind} · most points wins`;
  if (page.get === "card" && page.rank === "total") return `${kind} · most lines wins`;
  // A pool whose picks have to stay.
  if (page.main === "ladder") {
    const pick = f.waysOut ? `Pick who won't be ${f.waysOut}` : "Pick who stays";
    if (f.lives) return `${pick} · ${plural(f.lives, "life", "lives")} · last one standing`;
    if (page.rank === "streak") return `${pick} ${each} · longest streak wins`;
    if (page.rank === "matchups") return `${pick} ${each} · head to head`;
  }
  // A secret role is the game: without it, this read word for word as the league beside it.
  const secret = has(page, "badge", "role") && page.rank === "total" ? "someone has a secret role" : null;
  const cut = f.cut ? `${f.cut.out === "half" ? "the bottom half goes" : f.cut.out && f.cut.out > 1 ? `the last ${f.cut.out} go` : "last place goes"} ${f.cut.every ? (f.cut.every === 1 ? each : `every ${f.cut.every} ${eps}`) : f.cut.episode ? `after Ep ${f.cut.episode}` : f.cut.phase ? "partway" : "as it goes"}` : null;
  const win =
    secret ??
    cut ??
    (f.raceTo
      ? `first to ${num(f.raceTo)} wins`
      : page.rank === "weeks"
        ? `win the most ${eps}`
        : page.rank === "matchups"
          ? page.get === "pick"
            ? "head to head"
            : "win your matchups"
          : page.rank === "worth"
            ? "the most valuable team wins"
            : page.rank === "total" && f.scoreBy !== "place"
              ? f.teams
                ? `the best team ${wg.teams?.score === "mean" ? "average" : "total"} wins`
                : f.scoreBy === "moments" && !f.some
                  ? "most fantasy points wins"
                  : "most points wins"
              : null);
  const does =
    page.get === "pick"
      ? (f.each ?? 1) === 1
        ? `Pick ${f.scoreBy === "survive" ? "who stays" : f.fresh ? "someone new" : "someone"} ${each}`
        : `Pick ${num(f.each!)} ${f.fresh ? "new people" : words.people} ${each}`
      : f.best && f.best !== f.each
        ? `Your best ${num(f.best)} count ${each}`
        : (slots ?? f.start)
          ? `Start ${num((slots ?? f.start)!)} ${each}`
          : page.get === "draft" && f.each
            ? has(page, "move", "spread")
              ? `Someone from each ${words.group}`
              : teamSays(f.each, words.people)
            : null;
  if (!does || page.get === "none" || page.get === "card" || page.get === "squares") return kind;
  if (f.scoreBy === "place") return `${does} · ${f.reverse ? "the sooner they go, the better" : "the longer they last, the better"}`;
  return win ? `${does} · ${win}` : kind;
}

/** Who won each episode of a game ranked by episodes won, and by how much over the next side; nobody where nobody scored. */
export function episodesWon(wg: Pick<GameView, "plays">): { episode: number; winners: string[]; margin: number | null; points: number }[] {
  return wg.plays.episodes.map((n) => {
    const sq = Object.entries(wg.plays.rows).flatMap(([id, xs]) => {
      const x = xs.find((s) => s.episode === n);
      return x && x.points != null ? [{ id, points: x.points, won: !!x.won }] : [];
    });
    const winners = sq.filter((x) => x.won);
    const top = winners.length ? Math.max(...winners.map((x) => x.points)) : 0;
    const next = sq.filter((x) => !x.won).reduce<number | null>((m, x) => (m == null || x.points > m ? x.points : m), null);
    return { episode: n, winners: winners.map((x) => x.id), margin: winners.length === 1 && next != null ? r1(top - next) : null, points: r1(top) };
  });
}

/** The episode each seat got to a race's target in, by player id; nobody who hasn't. Points a rule moved (a bounty) are in the total and in no
 *  episode's plays: whoever's there by them got there in the last one, since the race ends that night. */
export function reachedAt(wg: Pick<GameView, "plays" | "page"> & Partial<Pick<GameView, "table" | "through">>): Record<string, number> {
  const to = wg.page.facts.raceTo;
  if (!to) return {};
  const out: Record<string, number> = {};
  for (const [id, xs] of Object.entries(wg.plays.rows)) {
    const at = xs.find((s) => (s.total ?? 0) >= to);
    if (at) out[id] = at.episode;
  }
  for (const r of wg.table ?? []) if (wg.through != null && !out[r.playerId] && r.total >= to) out[r.playerId] = wg.through;
  return out;
}

/** A guillotine's season as its track: who's left between one cut and the next, to the last one. `last`: the game's last episode. */
export function cutSteps(wg: Pick<GameView, "page" | "table" | "from" | "through"> & Partial<Pick<GameView, "season">>, last: number, ep: (n: number) => string): StageStep[] {
  const cut = wg.page.facts.cut;
  if (!cut?.every) return [];
  const go = cut.out ?? 1;
  const from = Math.max(1, wg.from ?? 1);
  const steps: StageStep[] = [];
  let left = wg.table.length;
  for (let at = from; at <= last && left > 1; at += cut.every) {
    const to = Math.min(last, at + cut.every - 1);
    // Who went after it, once they have.
    const went = wg.table.filter((r) => wg.season?.cutAt?.[r.playerId] === to).map((r) => (r.you ? "You" : firstName(r.name)));
    // (Nothing's on before the first of them starts.)
    steps.push({ key: String(at), name: `${left} left`, state: wg.through >= to ? "done" : wg.through >= from && wg.through + 1 >= at ? "now" : "next", when: to > at ? `${ep(at)} to ${to}` : ep(at), ...(went.length ? { won: `${went.join(" and ")} out` } : {}) });
    left -= go === "half" ? Math.floor(left / 2) : go;
  }
  return steps;
}

/** What makes you win when the next episode is the game's last (finale-need.ts, said before the night), and what each other seat has to
 *  make up; nothing where it can't be sure. `through`: only what the reader has seen. */
export function pageNeed(wg: GameView, gl: Pick<GlanceM, "field" | "design">): { line: string | null; rows: Record<string, string> } {
  const lead = leadOf(wg.page);
  const me = wg.table.find((r) => r.you) ?? null;
  const po = wg.matchups?.playoffs ?? null;
  // Head to head's final: its two, level as it starts.
  const fin = lead === "head-to-head" && po?.seeds && wg.matchups?.next?.opponent && me?.record?.alive ? wg.table.find((r) => (r.side?.id ?? r.playerId) === wg.matchups!.next!.opponent) : null;
  if (lead === "head-to-head") return fin ? { line: `You win if you beat ${firstName(fin.name)} in the final`, rows: {} } : { line: null, rows: {} };
  const team = !wg.lineup && wg.page.get === "draft";
  const byPlace = wg.page.facts.scoreBy === "place" && !wg.page.facts.reverse && !wg.refill?.pending;
  // Someone who only watches reads it of whoever leads, alone.
  const watching = !me;
  const lead0 = watching ? gl.field.filter((x) => x.place === 1) : [];
  const as = lead0.length === 1 ? lead0[0].playerId : null;
  const seats: NeedSeat[] = gl.field.map((x) => {
    const r = x.row;
    return {
      id: x.playerId,
      name: x.name,
      you: watching ? x.playerId === as : x.you,
      ...(byPlace ? { most: reachLeft(wg, x.playerId) } : {}),
      value: x.value,
      out: x.out,
      lives: x.lives,
      // Whoever holds nobody still on the show has nothing coming (a team kept all season: a lineup's can still be filled).
      stuck: team && r.team.length > 0 && r.team.every((id) => wg.cast.find((c) => c.id === id)?.left),
      running: r.week === r.total,
      side: r.side ? { id: r.side.id, points: r.side.points } : null,
    };
  });
  const calls = wg.page.questions.filter((q) => q.section === "once").reduce((n, q) => n + (q.points ?? 0) * (q.pick || 1), 0);
  const need = finaleNeed({
    lead,
    seats,
    unit: wg.page.facts.bank != null ? "bank" : wg.page.rank === "worth" ? "worth" : "points",
    raceTo: wg.page.facts.raceTo,
    coop: wg.coop ? { lives: wg.coop.lives, saves: wg.page.facts.saves ?? "one" } : null,
    calls,
    // A bingo card holds eight lines at most, so the last one moves nobody further.
    // A game of trivia alone: the last round's questions, a point each.
    swing: wg.page.main === "card" ? 8 * (wg.linePoints || 1) : wg.sheet?.round && wg.page.get === "none" && wg.page.questions.every((q) => q.control === "trivia") ? wg.sheet.round * (wg.page.questions[0].points ?? 1) : null,
    picks: wg.pick?.second ? 2 : 1,
    ahead: true,
  });
  if (!watching || wg.coop || !need.line) return need;
  // Couch teams' leader is the team.
  const T = wg.teams?.set ? wg.teams.teams.filter((t) => t.place === 1) : [];
  if (lead === "teams" && T.length !== 1) return { ...need, line: null };
  const who = T.length === 1 ? T[0].members.map((id) => firstName(gl.field.find((x) => x.playerId === id)?.name)).join(" and ") : as ? firstName(gl.field.find((x) => x.playerId === as)?.name) : null;
  return { ...need, line: who ? sayOf(need.line, who, T.length === 1) : null };
}

/** What a seat's team can still add in an Outlast: a point a boot for as long as each of theirs still in can last, and what the season's
 *  open call pays (whose isn't known). */
export function reachLeft(wg: Pick<GameView, "cast" | "table" | "page">, playerId: string): number {
  const team = new Set(wg.table.find((r) => r.playerId === playerId)?.team ?? []);
  const inn = wg.cast.filter((c) => team.has(c.id) && !c.left).length;
  const onShow = wg.cast.filter((c) => !c.left).length;
  let more = 0;
  for (let j = 0; j < inn; j++) more += Math.max(0, onShow - 1 - j);
  return more + (wg.cast.some((c) => c.won) ? 0 : wg.page.questions.filter((q) => q.lock === "finale").reduce((n, q) => n + (q.points ?? 0) * (q.pick || 1), 0));
}

/** Your line said of someone else, for whoever only watches ("Alex wins unless Sam wins the finale"); null for one that's only yours. */
function sayOf(line: string, who: string, many: boolean): string | null {
  const win = many ? "win" : "wins";
  if (/^You've won it/.test(line)) return `${who} ${many ? "have" : "has"} won it: nobody can catch ${many ? "them" : "up"}`;
  if (/^(You win|Your team wins) unless /.test(line)) return line.replace(/^(You win|Your team wins)/, `${who} ${win}`).replace(/ outscores? (you|it)\b/, (m, x) => m.replace(x, many ? "them" : who)).replace(/ on (you|it) /, ` on ${many ? "them" : who} `).replace(/ than (you|it) /, ` than ${many ? "them" : who} `);
  if (/^(You win|Your team wins) if nobody /.test(line)) return line.replace(/^(You win|Your team wins)/, `${who} ${win}`).replace(/ outscores (you|it)\b/, " outscores them").replace(/ on (you|it) /, " on them ").replace(/ than (you|it) /, " than them ");
  if (/^First to /.test(line)) return line.replace("you need", `${who} needs`);
  return null;
}
