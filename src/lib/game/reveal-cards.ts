import { LINES } from "./bingo";
import type { FactAsk, FactPerson, FactSaid, FactScore, RevealFacts } from "./reveal-facts";

// What the reveal says of each of your games, from what everybody in it did (reveal-facts.ts): the headline, everybody's column, where that leaves you, and your guesses in one place
// (docs/design-round/reveal-and-bets-spec.md; the user's yes, 2027-01-01). Nothing of React's in it: tests/reveal-cards.test.js reads it, and the drawing (src/new/dev/reveal-lab) is drawn with the same types.

export type Who = { id: string; name: string; you?: boolean; bot?: boolean; total: string; /** What their number is, where it isn't the same thing for everybody. */ unit?: string; place: number; was: number; /** How far they've got, where that's short of this one: in their place's place. */ upTo?: string; /** They left it, and what's here is the guess put in for them. */ guessed?: boolean };
/** One thing stacked in somebody's column: whose face, how much it was worth (its height), and how it came out. */
export type Slice = { key: string; name: string; photo?: string | null; /** A bet on two at once: the other one. */ also?: string | null; size: number; worth?: string; tag?: string; state?: "right" | "wrong" | "gone" };
export type Cell = { name: string; photo?: string | null; /** Two picked that episode: the other one. */ also?: string | null; tag?: string; worth?: string; state?: "right" | "wrong" | "gone"; /** They left it: filled in for them. */ left?: true };
export type Line = { name: string; photo: string | null; tag?: string; why: string; p: number };
export type Col = {
  who: Who;
  /** The night's, over the column. */
  top?: string;
  slices: Slice[];
  under?: Slice[];
  /** What they bet, for each of the card's questions in turn. */
  bets?: Slice[][];
  ranks?: { key: string; name: string; photo: string | null; at: number }[];
  cells?: (Cell | null)[];
  bingo?: { on: number[]; line: number[]; words?: string[] };
  /** Nothing in for them: said, never blamed. */
  none?: string;
  /** What a screen reader says of it. */
  says: string;
  lines?: Line[];
};
export type Card = {
  id: string;
  game: string;
  colour: string;
  /** `weeks`: an episode a row, the latest on top, in `rows` and in everybody's `cells`. */
  kind: "stack" | "bets" | "rank" | "grid" | "weeks" | "bingo";
  /** Something happened to you: it takes its turn, and has a row of its own in the list. */
  news: boolean;
  headline: string;
  /** Its row's in the list. */
  line: string;
  about: { name: string; photo: string | null; gone?: boolean; squares?: { on: number[]; line: number[] } } | null;
  cols: Col[];
  rows?: { ask: string; was?: string }[];
  /** What every face on it was picked for, where it's one question, and what happened. */
  ask?: { ask: string; was?: string };
  of?: number;
  /** What either end of a list is, where it isn't how sure you were. */
  ends?: [string, string];
  unit?: string;
  /** Only yours to see (a secret role), or a word about your own: under the headline. */
  secret?: string;
  /** Everybody's hearts, in a game you play together. */
  hearts?: { to: number; of: number };
  foot: [string, string];
};
export type Said = { name: string; photo?: string | null; state: "right" | "wrong" | "open"; paid: string; from: string };
export type Guess = { ask: string; was: { name: string; photo?: string | null } | null; said: Said[] };
export type Night = { n: number; episode: string; headline: string; cards: Card[]; guesses: Guess[]; rightOf: { id: string; name: string; bot?: boolean; n: number }[]; /** You called some of it while you watched: your guesses have a page of their own with one game too. */ called?: true };

export const num = (x: number) => (x < 0 ? `−${Math.abs(x).toLocaleString("en-US")}` : x.toLocaleString("en-US"));
export const plus = (x: number) => (x > 0 ? `+${num(x)}` : num(x));
export const th = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const WORD = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const word = (k: number) => WORD[k] ?? String(k);
export const and = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}` : (l[0] ?? ""));
const first = (name: string) => name.split(" ")[0];


export const LATE = "Hasn’t watched yet";
export const WE_GUESSED = "We guessed for you";

/** How tall every bet is drawn, all of them on one scale: the same stake is the same height in every row, and a bigger one is always taller. In proportion where
 *  there's the room; where there isn't, the smallest is as short as a face and its name can be (`least`; `tagged` with a mark on it too) and the rest stand over
 *  it. A row is as tall as its tallest column. `fits` is false where even that's more than the room there is:
 *  then they're as much taller as it takes for the room's edge to cut through one (`cut`), so it's plain there's more. */
export function barsOf(rows: Pick<Slice, "size" | "tag">[][][], room: number, least: number, tagged: number, cut: (rows: number[]) => boolean = () => true, most = 260) {
  const all = rows.flat(2), sizes = all.map((b) => b.size);
  const small = Math.min(...sizes), big = Math.max(...sizes);
  const base = all.some((b) => b.tag && b.size === small) ? tagged : least;
  const at = (k: number) => (s: number) => Math.max(0, base - k * small) + k * s;
  const tall = (k: number) => rows.map((cols) => Math.max(0, ...cols.map((l) => l.reduce((t, b) => t + at(k)(b.size), 0))));
  const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);
  // (Never so flat that the biggest doesn't stand out, or that a mark has no room.)
  const flat = Math.max(0, ...(big > small ? [(least * 0.4) / (big - small)] : []), ...all.filter((b) => b.tag && b.size > small).map((b) => (tagged - base) / (b.size - small)));
  let [lo, hi] = [flat, Math.max(flat, most / (big || 1))];
  for (let i = 0; i < 30; i++) { const k = (lo + hi) / 2; if (sum(tall(k)) > room) hi = k; else lo = k; }
  const fits = sum(tall(lo)) <= room + 0.5;
  if (!fits) for (let k = lo, i = 0; i < 60; i++, k += 1 / (big || 1)) if (cut(tall(k))) { lo = k; break; }
  return { of: at(lo), rows: tall(lo), fits };
}

/** What everybody's number is, under it. */
const UNIT: Record<RevealFacts["unit"], string> = { points: "points", bank: "to bet", lines: "lines", calls: "right", streak: "best run", episodes: "episodes won", worth: "team worth", none: "" };

/** You first, then whoever's watched by where they stand, then whoever hasn't by what they have. */
const inOrder = (l: FactPerson[]) => [...l].sort((a, b) => Number(!!b.you) - Number(!!a.you) || Number(!!a.late) - Number(!!b.late) || a.place - b.place || b.total - a.total || a.name.localeCompare(b.name));

/** One game's card. `episode`: what this episode's called ("Episode 7"); `short`: how somebody's own mark is ("Ep 6"). */
export function cardOf(f: RevealFacts, o: { colour?: string; episode: string; short?: (n: number) => string }): Card {
  const short = o.short ?? ((n: number) => `Ep ${n}`);
  const people = inOrder(f.people);
  const me = people.find((p) => p.you) ?? people[0];
  const late = people.some((p) => p.late), others = people.filter((p) => p !== me && !p.late), alone = people.length === 1;
  // (Never a word that somebody who hasn't watched could make untrue.)
  const tonight = late || f.soFar ? "so far" : "tonight";
  const called = (p: FactPerson) => (p.you ? "You" : first(p.name));
  const person = (id: string) => f.cast[id] ?? { name: id, photo: null };
  const face = (id: string) => ({ name: person(id).name, photo: person(id).photo });
  const names = (ids: string[]) => and(ids.map((x) => person(x).name));
  /** Across from the question there's room for about thirty letters: past that, how many they were. */
  const few = (ids: string[], tail = "") => { const all = `${names(ids)}${tail}`; return ids.length > 2 && all.length > 32 ? `${word(ids.length).replace(/^./, (c) => c.toUpperCase())}${tail || " people"}` : all; };
  const moved = !!me.was && me.place !== me.was;
  const night = (p: FactPerson) => p.night ?? 0;
  // (Money, in a market: what somebody has, and what it moved by.)
  const cash = f.unit === "worth", has = (x: number) => (cash ? `${x < 0 ? "−" : ""}$${num(Math.abs(x))}` : num(x)), by = (x: number) => (cash ? `${x > 0 ? "+" : ""}${has(x)}` : num(x));
  const sides = f.teams ?? null, sideOf = (p: FactPerson) => sides?.find((t) => t.ids.includes(p.face) || t.ids.includes(p.id));

  const who = (p: FactPerson, unit?: string, total = p.said ?? (me.said ? "" : has(p.total))): Who => ({ id: p.face, name: first(p.name), you: p.you, bot: p.bot, total, place: sides ? 0 : p.place, was: p.was, ...(unit ? { unit } : {}), ...(p.guessed ? { guessed: true } : {}), ...(p.late && p.late.upTo !== null ? { upTo: p.late.upTo > 0 ? short(p.late.upTo) : "Not started" } : {}) });
  /** Everybody's column; somebody who hasn't watched has nothing in theirs. */
  const cols = (c: (p: FactPerson) => Partial<Col> & { unit?: string; total?: string }): Col[] =>
    people.map((p) => {
      if (p.late) return { who: who(p, undefined, f.hearts || me.lives ? "" : undefined), slices: [], none: LATE, says: "hasn’t watched yet" };
      const { unit, total, ...rest } = c(p);
      return { slices: [], says: `${p.place ? `${th(p.place)}, ` : ""}${p.said ?? num(p.total)}`, ...rest, who: who(p, unit, total) };
    });

  const foot = (): [string, string] => {
    if (alone) return [UNIT[f.unit] && f.unit !== "streak" ? `${has(me.total)}${cash ? " in all" : ` ${UNIT[f.unit]} in all`}` : "", ""];
    // (Where the number isn't what places you, lives or a side's, nobody's ahead or level by it.)
    const had = (p: FactPerson) => (p.lives && p.lives.of > 1 ? p.lives.to : p.total);
    const level = others.filter((p) => had(p) === had(me) && p.place === me.place);
    const gap = (() => {
      if (!me.place || me.said || others.some((p) => (had(p) > had(me) && p.place > me.place) || (had(p) < had(me) && p.place < me.place) || (had(p) === had(me)) !== (p.place === me.place))) return "";
      const ahead = others.filter((p) => had(p) > had(me)).sort((a, b) => had(a) - had(b))[0];
      const behind = others.filter((p) => had(p) < had(me)).sort((a, b) => had(b) - had(a))[0];
      // (Two level with each other are both named where there's room; else whoever stands nearest you.)
      const name = (p: FactPerson) => {
        const same = others.filter((x) => had(x) === had(p)).map(called);
        return same.length === 2 && same.join("").length < 12 ? and(same) : same[0];
      };
      return level.length ? `Level with ${level.length > 2 ? `${level.length} others` : and(level.map(called))}` : ahead ? `${has(round(had(ahead) - had(me)))} behind ${name(ahead)}` : behind ? `${has(round(had(me) - had(behind)))} ahead of ${name(behind)}` : "";
    })();
    // (A team's place is everybody's in it, and what it goes by is the team's.)
    const mine = sides?.find((t) => t.you), best = mine && sides!.filter((t) => t !== mine).sort((a, b) => b.after - a.after)[0];
    if (mine && best) {
      const at = mine.after === best.after ? "Your teams are level" : sides!.length === 2 ? (mine.after > best.after ? "Your team leads" : "Your team’s behind") : `Your team’s ${th(mine.place)} of ${sides!.length}`;
      return [at, mine.after === best.after ? `${num(round(mine.after))} each` : `${num(round(mine.after))} to ${num(round(best.after))}${mine.mean ? ", on average" : ""}`];
    }
    if (!me.place) return [others.length ? "Nobody’s scored yet" : "", ""];
    const of = late ? " so far" : ` of ${people.length}`;
    return [!me.was || me.place === me.was ? `${late || !me.was ? "" : "Still "}${th(me.place)}${of}` : me.place < me.was ? `Up to ${th(me.place)}${of}` : `Down to ${th(me.place)}${of}`, gap];
  };
  const base = { id: f.leagueId, game: f.name, colour: o.colour ?? "#5089c9", unit: me.said ? (people.some((p) => (p.said ?? "").split("–").length > 2) ? "won, lost, tied" : "won, lost") : UNIT[f.unit], foot: foot(), ...(me.guessed ? { secret: `${WE_GUESSED}.` } : {}) };
  // (A season's last night ends it for everybody: whoever won it wasn't lost, and somebody who got to the end is where they finished.)
  const wonIt = (x: string) => person(x).place === 1;
  const tonightOnly = (ids: string[]) => ids.filter((x, i, l) => person(x).out === f.episode && l.indexOf(x) === i);
  const lost = (ids: string[]) => tonightOnly(ids).filter((x) => !wonIt(x));
  /** In a line with room for two names: more of them are how many they were. */
  const some = (ids: string[]) => (ids.length > 2 || names(ids).length > 24 ? `${word(ids.length)} of yours` : names(ids));
  const went = (ids: string[]) => { const last = ids.filter((x) => person(x).place).sort((a, b) => person(a).place! - person(b).place!)[0]; return last ? `${person(last).name} finished ${th(person(last).place!)}` : `lost ${some(ids)}`; };

  // An episode with a winner of its own: who, and by how much.
  const won = (): { headline: string; line: string } | null => {
    if (f.unit !== "episodes") return null;
    const w = people.filter((p) => f.won?.includes(p.id)), best = Math.max(0, ...people.filter((p) => !p.late && !w.includes(p)).map(night));
    if (!w.length) return late ? null : { headline: `Nobody won ${o.episode}`, line: `Nobody won ${o.episode}` };
    if (w.length > 1) { const l = `${and(w.map(called))} tied ${o.episode}`; return { headline: l, line: w.includes(me) ? "You tied for it" : `${and(w.map(called))} tied` }; }
    const by = round(night(w[0]) - best);
    return { headline: `${called(w[0])} won ${o.episode}${by > 0 && (others.length > 1 || w[0] !== me || others.length) && !late ? ` by ${num(by)}` : ""}`, line: `${called(w[0])} won it${by > 0 && !late && !alone ? ` by ${num(by)}` : ""}` };
  };

  if (f.kind === "stack") {
    const mine = (me.scored ?? []).filter((s) => !s.bench), sum = round(night(me));
    const yours = (me.scored ?? []).filter((s) => !s.group).map((s) => s.id), gone = lost(yours), champs = tonightOnly(yours).filter(wonIt);
    const more = others.filter((p) => night(p) > sum).length, same = others.filter((p) => night(p) === sum).length;
    const how = sum <= 0 ? (alone && !cash && sum ? "" : ` ${tonight}`) : alone ? "" : more ? `, ${th(more + 1)} most ${tonight}` : same ? `, nobody ${tonight === "tonight" ? "had more" : "has more so far"}` : `, the most ${tonight}`;
    const best = [...mine].sort((a, b) => b.points - a.points)[0];
    const unit = f.unit === "lines" ? (Math.abs(sum) === 1 ? "line" : "lines") : f.unit === "calls" ? "right" : Math.abs(sum) === 1 ? "point" : "points";
    const made = cash ? (sum ? `${sum > 0 ? "Up" : "Down"} ${has(Math.abs(sum))}` : "No change") : sum ? `${num(sum)} ${unit}` : f.unit === "lines" ? "No lines" : f.unit === "calls" ? "None right" : "No points", w = won();
    // Somebody cut is what's news, whoever they are.
    const cut = people.filter((p) => p.cut === f.episode), out = cut.length ? (cut.includes(me) ? "You’re out" : `${and(cut.map(called))} ${cut.length > 1 ? "are" : "is"} out`) : null, before = me.cut !== undefined && me.cut < f.episode;
    const plain = !people.some((p) => p.scored?.length);
    // (What was paid for whoever of yours went home is yours to spend again: one line, so three of them, or two with long names, are how many they were.)
    const back = mine.filter((s) => s.back !== undefined), them = names(back.map((s) => s.id)), spend = back.length ? `${back.length > 2 || them.length > 24 ? `${word(back.length).replace(/^./, (c) => c.toUpperCase())} of yours` : them} went home: $${num(back.reduce((t, s) => t + s.back!, 0))} back to you.` : "";
    const none = !mine.length && !plain, nil = !sum && !others.some(night) && !cash;
    const nobody = `No ${f.unit === "lines" ? "lines" : f.unit === "calls" ? "calls right" : "points"} ${alone ? "" : "for anybody "}${tonight}`;
    return {
      ...base, kind: "stack", ...(spend ? { secret: [base.secret, spend].filter(Boolean).join(" ") } : {}), news: moved || gone.length > 0 || champs.length > 0 || cut.length > 0 || !!f.won?.includes(me.id),
      headline: w?.headline ?? out ?? (before ? `You went out in ${short(me.cut!)}` : none ? (me.spent ? "You’ve nobody left" : "No lineup this time") : nil ? nobody : `${made}${how}`),
      line: w?.line ?? out ?? (before ? `You went out in ${short(me.cut!)}` : nil && !none && !gone.length && !champs.length ? nobody : champs.length ? `${made}, ${some(champs)} won` : gone.length ? `${made}, ${went(gone)}` : none ? (me.spent ? "You’ve nobody left" : "No lineup this time") : `${made}${how.replace(", the most", ", most").replace(/^, nobody ha.*/, `, most ${tonight}`)}`),
      about: best ? { ...face(best.id), ...(best.group ? { name: best.group } : {}), gone: person(best.id).out === f.episode && !wonIt(best.id) } : null,
      cols: cols((p) => {
        const all = (p.scored ?? []).filter((s) => !s.bench), extra = p.more ?? [];
        const s = (x: FactScore, i: number): Slice => ({ key: `${x.id}${i}`, ...face(x.id), ...(x.group ? { name: x.group } : {}), size: Math.abs(x.points), worth: by(x.points), tag: x.times ? `×${x.times}` : undefined, state: x.points <= 0 ? "gone" : undefined });
        const blocks = [...all.map(s), ...extra.map((m, i): Slice => ({ key: `more${i}`, name: m.label, size: Math.abs(m.points), worth: by(m.points), state: m.points <= 0 ? "gone" : undefined })), ...(plain && night(p) ? [{ key: "night", name: "", size: Math.abs(night(p)), ...(night(p) < 0 ? { state: "gone" as const } : {}) }] : [])];
        const is = (b: Slice) => b.state !== "gone";
        // (Under the line there's room for one: more of them are said together, and a tap has each.)
        const low = blocks.filter((b) => !is(b)), few = low.filter((b) => b.photo !== undefined), worth = round(all.filter((x) => x.points <= 0).reduce((t, x) => t + x.points, 0));
        if (p.cut !== undefined && p.cut < f.episode) return { unit: "out", none: `Out in ${short(p.cut)}`, says: `out in ${short(p.cut)}` };
        return {
          ...(p.cut !== undefined ? { unit: "out" } : sides ? { unit: sideOf(p)?.you ? (p === me ? undefined : "your team") : sides.length === 2 ? "other team" : sideOf(p)?.name } : {}),
          top: plain && !night(p) ? "0" : by(round(night(p))),
          slices: blocks.filter(is).sort((a, b) => a.size - b.size),
          under: few.length > 1 ? [{ key: "low", name: `${few.length} people`, photo: few[0].photo, also: few[1].photo, size: Math.abs(worth), worth: by(worth), state: "gone" as const }, ...low.filter((b) => b.photo === undefined)] : low,
          none: all.length || plain ? undefined : p.spent ? "Nobody left" : "No lineup",
          says: `${by(round(night(p)))} ${tonight}${p.cut !== undefined ? ", out" : ""}`,
          lines: [...all].sort((a, b) => b.points - a.points).map((x): Line => ({ ...face(x.id), ...(x.group ? { name: x.group } : {}), tag: x.times ? `×${x.times}` : undefined, why: x.note ?? (x.why.map((y) => `${y.label} ${num(y.points)}`).join(" · ") || (x.group ? "Everybody in it" : "Nothing that scores")) + (x.back !== undefined ? ` · $${num(x.back)} back` : ""), p: x.points }))
            .concat(extra.map((m) => ({ name: m.label, photo: null, why: "", p: m.points })))
            .concat((p.scored ?? []).filter((x) => x.bench).map((x) => ({ ...face(x.id), why: "On the bench", p: x.points }))),
        };
      }),
    };
  }

  if (f.kind === "bingo") {
    const got = (p: FactPerson) => LINES.filter((l) => l.every((i) => p.bingo?.line.includes(i))).length, k = got(me);
    const head = !me.bingo ? "No card this time" : k > 1 ? `You got ${word(k)} lines` : k ? "You got a line" : "No line this time";
    const waits = f.waits ? `${f.waits === 1 ? "A full line waits" : `${f.waits} full lines wait`} for somebody else to say it happened.` : "";
    return {
      ...base, kind: "bingo", news: moved || k > 0, headline: head, line: head, about: me.bingo ? { name: "Your card", photo: null, squares: me.bingo } : null, ...(waits ? { secret: waits } : {}),
      cols: cols((p) => (p.bingo ? { bingo: p.bingo, says: got(p) ? (got(p) > 1 ? `${word(got(p))} lines` : "a line") : "no line" } : { none: "No card", says: "no card" })),
    };
  }

  const asks = f.asks ?? [];
  const known = (a: FactAsk) => a.was !== null && !a.off;
  const wasOf = (a: FactAsk) => (a.off ? "Didn’t count" : a.was === null ? undefined : a.was.length ? few(a.was) : "Nobody");

  if (f.kind === "bets") {
    const bets = (p: FactPerson) => (p.answers ?? []).filter((s) => s.stake);
    const shown = asks.filter((a) => people.some((p) => bets(p).some((b) => b.ask === a.id)));
    const legs = Math.max(2, ...people.flatMap((p) => (p.answers ?? []).map((s) => s.on?.length ?? 0)));
    const askOf = (a: FactAsk) => (a.ticket ? (legs > 2 ? "All of them right?" : "Both right?") : a.ask);
    const wasTicket = (a: FactAsk) => {
      const on = [...new Set(people.flatMap((p) => (p.answers ?? []).filter((s) => s.ask === a.id).map((s) => JSON.stringify(s.on))))];
      const of = on.length === 1 ? (JSON.parse(on[0]) as string[]).map((id) => asks.find((x) => x.id === id)) : [];
      return of.length && of.every((x) => x && known(x)) ? and(of.map((x) => names(x!.was!) || "Nobody")) : undefined;
    };
    const stakeOn = (s: FactSaid) => (s.on ? (s.ids.length > 2 ? `All ${s.ids.length}` : "Both") : person(s.ids[0]).photo || f.cast[s.ids[0]]?.out !== undefined ? person(s.ids[0]).name : `“${person(s.ids[0]).name}”`);
    // (A night that cost you says so, whatever one of them won.)
    const mine = bets(me), e = round(night(me)), good = e < 0 ? undefined : mine.filter((b) => b.right).sort((a, b) => b.net - a.net)[0], most = good ?? [...mine].sort((a, b) => (b.stake ?? 0) - (a.stake ?? 0))[0];
    const head = good ? `${stakeOn(good)} won you ${num(good.net)}` : e < 0 ? `You lost ${num(-e)}` : !mine.length ? "No bets this time" : mine.some((b) => b.right === null && !asks.find((a) => a.id === b.ask)?.off) ? "Your bets are still on" : mine.some((b) => b.right === false) ? "Your free chips covered it" : "It didn’t count";
    return {
      ...base, kind: "bets", rows: shown.map((a) => ({ ask: askOf(a), was: a.ticket ? wasTicket(a) : wasOf(a) })), news: moved || e !== 0, headline: head, line: head === "Your free chips covered it" ? "Free chips covered it" : head,
      about: most ? { ...face(most.ids[0]), gone: !most.right } : null,
      cols: cols((p) => {
        const had = f.unit === "bank" ? p.before + (f.free ?? 0) : 0, of = had > 0 ? ` of ${num(had)}` : "", l = bets(p).sort((a, b) => Number(a.right) - Number(b.right) || (a.stake ?? 0) - (b.stake ?? 0));
        const bar = (b: FactSaid): Slice => ({ key: b.ask + b.ids.join("+"), ...face(b.ids[0]), ...(b.on ? { name: b.ids.length > 2 ? `All ${b.ids.length}` : "Both", also: person(b.ids[1] ?? b.ids[0]).photo } : {}), size: b.stake ?? 0, worth: b.right ? plus(b.net) : num(b.stake ?? 0), tag: (b.stake ?? 0) >= had && had > 0 ? "All in" : undefined, state: b.right === null ? undefined : b.right ? "right" : "wrong" });
        return {
          top: l.length ? plus(round(night(p))) : undefined,
          none: l.length ? undefined : "No bets",
          bets: shown.map((a) => l.filter((b) => b.ask === a.id).map(bar)),
          says: l.length ? `${plus(round(night(p)))}, bet ${num(l.reduce((t, b) => t + (b.stake ?? 0), 0))}${of}` : "no bets",
          lines: l.map((b): Line => { const a = asks.find((x) => x.id === b.ask); return { ...face(b.ids[0]), ...(b.on ? { name: and(b.ids.map((x) => person(x).name)) } : {}), why: `${a ? askOf(a) : ""} ${num(b.stake ?? 0)}${of}${a?.off ? ": it didn’t count, so it came back" : ""}`.trim(), p: b.net }; }).reverse()
            .concat((p.more ?? []).filter((m) => m.points).map((m) => ({ name: "Free chips", photo: null, why: `The first ${num(f.free ?? 0)} lost is free`, p: m.points }))),
        };
      }),
    };
  }

  if (f.kind === "rank") {
    const ask = asks[0], out = ask?.was ?? [];
    const at = (p: FactPerson) => (p.answers ?? []).filter((s) => s.at).sort((a, b) => a.at! - b.at!), listed = (p: FactPerson) => !!p.answers?.length;
    const mine = at(me), had = mine.map((s) => `${person(s.ids[0]).name} ${th(s.at!)}`);
    // (A list of who goes when is paid at the end of the season: tonight it's only where you had them.)
    const going = ask?.nth !== undefined || !!ask?.once, later = going && !people.some(night);
    const all = cols((p) => ({ top: later ? undefined : listed(p) ? plus(round(night(p))) : undefined, none: !listed(p) ? "No list" : out.length && !at(p).length && !later ? `Not in ${p.you ? "your" : "their"} ${word(f.of ?? 13)}` : undefined, ranks: at(p).map((s) => ({ key: s.ids[0], ...face(s.ids[0]), at: s.at! })), says: listed(p) ? at(p).map((s) => `${person(s.ids[0]).name} ${th(s.at!)}`).join(", ") || "none of them" : "no list", ...(later ? { total: "" } : {}) }));
    const head = had.length ? `${me.guessed ? "Our guess had" : "You had"} ${and(had)}` : ask?.off ? "It didn’t count" : !ask?.was ? "Still to come" : out.length ? `${names(out)} ${f.cast[out[0]]?.out === f.episode ? "went home" : ""}`.trim() : "Nobody went home";
    return {
      ...base, kind: "rank", news: moved || night(me) !== 0, headline: head, line: had.length > 1 ? had.slice(0, 2).join(", ") : head, about: out[0] ? { ...face(out[0]), gone: true } : null, ask: { ask: ask?.ask ?? "", was: ask ? `${wasOf(ask) ?? ""}${ask.nth && out.length ? `, ${th(ask.nth)} out` : ""}` || undefined : undefined }, of: f.of ?? 13,
      ...(going ? { ends: ["First out", "Last out"] as [string, string] } : {}), ...(later ? { foot: ["Points come at the finale", ""] as [string, string], unit: "" } : {}),
      cols: later ? all.map((c) => ({ ...c, who: { ...c.who, total: "", place: 0, was: 0 } })) : all,
    };
  }

  if (f.kind === "weeks") {
    const l = me.weeks ?? [], mine = l.at(-1) ?? null, scored = l.some((w) => w?.points) || people.some((p) => p.weeks?.some((w) => w?.points));
    const rows = l.map((_, i) => ({ ask: `${f.episode - i}` }));
    const last = (p: FactPerson) => p.weeks?.at(-1) ?? null;
    const made = (w: NonNullable<typeof mine>) => round((w.points ?? []).reduce((t, x) => t + x, 0));
    const name = mine ? names(mine.ids) : "";
    if (scored) {
      const head = !mine ? "No pick this time" : me.guessed ? `${name} scored ${num(made(mine))}` : `${name} scored you ${num(made(mine))}`;
      return {
        ...base, kind: "weeks", ask: { ask: "Who has the best night?", was: f.best ? (f.best.ids.length > 2 ? `${f.best.ids.length} on ${num(f.best.points)}` : f.best.ids.length ? `${names(f.best.ids)}, ${num(f.best.points)}` : "Nobody") : undefined }, news: moved || (!!mine && made(mine) !== 0), headline: head, line: head, about: mine ? face(mine.ids[0]) : null, rows,
        ...(me.left !== undefined ? { secret: [me.guessed ? `${WE_GUESSED}.` : "", `${me.left ? num(me.left) : "Nobody left"}${me.left ? " you haven’t used" : " you haven’t used"}.`].filter(Boolean).join(" ") } : {}),
        cols: cols((p) => ({ cells: (p.weeks ?? []).map((w): Cell | null => w && { ...face(w.ids[0]), ...(w.ids[1] ? { name: names(w.ids).replace(" and ", " & "), also: person(w.ids[1]).photo } : {}), worth: num(made(w)) }).reverse(), says: last(p) ? `${names(last(p)!.ids)}, ${num(made(last(p)!))}` : "no pick" })),
      };
    }
    const hearts = me.lives, run = me.run ?? 0, out = asks[0]?.was ?? [];
    const before = (() => { const back = l.slice(0, -1).reverse(); const k = back.findIndex((w) => !w?.stayed); return k < 0 ? back.length : k; })();
    const won = mine?.stayed ? mine.ids.filter(wonIt) : [];
    const safe = !won.length && mine?.stayed && mine.ids.some((x) => person(x).out === f.episode);
    const left = hearts && hearts.of > 1 ? (hearts.to ? `: ${hearts.to === 1 ? "one life" : `${word(hearts.to)} lives`} left` : ": no lives left") : hearts && !hearts.to ? ": you’re out" : "";
    const went = mine?.ids.filter((x) => person(x).out === f.episode) ?? [];
    const head = !mine ? `No pick this time${left}` : mine.stayed === null ? "Still to come" : won.length ? `${names(won)} won it all` : safe ? "Your pick is safe" : mine.stayed ? `${name} stayed${run > 1 ? `: ${num(run)} in a row` : ""}` : `${names(went.length ? went : mine.ids)} went home${left || (before > 1 ? ` after ${num(before)} in a row` : "")}`;
    const count = (p: FactPerson) => (p.weeks ?? []).filter((w) => w?.stayed).length;
    // (A pick that stayed in is a run that grew, as a right guess is anywhere else: never "No change".)
    return {
      ...base, kind: "weeks", ask: { ask: asks[0]?.ask || "Who stays?", was: f.crown?.length ? few(f.crown, " won") : out.length ? few(out, " went home") : "Nobody went home" }, news: moved || (!!mine && mine.stayed !== null) || (!!hearts && !mine), headline: head, line: mine ? (mine.stayed ? (safe || won.length ? head : `${name}${run > 1 ? `: ${num(run)} in a row` : " stayed"}`) : mine.stayed === null ? head : `${names(went.length ? went : mine.ids)} went home`) : "No pick this time",
      about: mine ? { ...face(mine.ids[0]), gone: mine.stayed === false } : null, rows,
      cols: cols((p) => ({
        cells: (p.weeks ?? []).map((w): Cell | null => w && { ...face(w.ids[0]), ...(w.ids[1] ? { name: names(w.ids).replace(" and ", " & "), also: person(w.ids[1]).photo } : {}), state: w.stayed === null ? undefined : w.stayed ? "right" : "wrong" }).reverse(),
        // (The number is the longest run: only somebody still on theirs has it in a row. On lives it's how many are left; on one, how many they got right.)
        ...(p.lives && p.lives.of > 1 ? { total: num(p.lives.to), unit: p.lives.to === 1 ? "life left" : "lives left" } : p.lives ? { total: num(count(p)), unit: p.lives.to ? "still in" : "out" } : { unit: f.unit === "streak" && !p.said ? (p.run === p.total && p.total > 0 ? "in a row" : "best run") : undefined }),
        says: `${last(p) ? `${names(last(p)!.ids)}, ${last(p)!.stayed ? "who stayed" : "who went home"}` : "no pick"}${p.lives ? "" : `. ${num(p.total)} ${p.run === p.total ? "in a row" : "was their best run"}`}`,
      })),
    };
  }

  // ---- the grid: a row a question, a face an answer
  const gone = (x: string): Cell => { const c = person(x); return { ...face(x), state: c.out !== undefined && !wonIt(x) ? "gone" : undefined, tag: wonIt(x) ? "Won" : c.place && c.out === f.episode ? th(c.place) : c.out === f.episode ? "Out" : c.out !== undefined ? short(c.out) : undefined }; };
  if (f.hearts) {
    const h = f.hearts, ask = asks[0], a = me.answers?.[0];
    const right = people.filter((p) => p.answers?.some((x) => x.right) && !p.guessed), guess = people.some((p) => p.answers?.some((x) => x.right) && p.guessed);
    const savers = [...right].sort((x, y) => Number(!!x.you) - Number(!!y.you)).map((p) => (p.you ? "you" : first(p.name)));
    const size = Math.max(1, ...people.map((p) => p.answers?.[0]?.ids.length ?? 0)), saved = h.to >= h.from, left = `${h.to === 1 ? "1 heart" : `${h.to} hearts`} left`;
    const head = h.result === "won" ? (alone ? "You won" : "You won it together") : h.result === "lost" ? "That was your last heart" : !saved ? "You lost a heart" : alone ? (a?.right ? "You saved your heart" : "You kept your hearts") : savers.length ? `Saved by ${savers.length > 3 ? `${savers.length} of you` : and(savers)}` : guess ? "A lucky guess saved you" : "You kept your hearts";
    return {
      ...base, kind: "grid", unit: "", news: !saved || !!h.result || right.includes(me), headline: head, line: head, about: a?.ids[0] ? { ...face(a.ids[0]), gone: !a.right } : ask?.was?.[0] ? { ...face(ask.was[0]), gone: true } : null,
      rows: Array.from({ length: size }, (_, i) => (i ? { ask: "" } : { ask: ask?.ask ?? "", was: ask?.was?.length ? names(ask.was) : undefined })), hearts: { to: h.to, of: h.of }, foot: [left, ""],
      // (Somebody who may name a few has a row for each, whoever was right on top.)
      cols: cols((p) => {
        const s = p.answers?.[0], ids = [...(s?.ids ?? [])].sort((x, y) => Number(!!ask?.was?.includes(y)) - Number(!!ask?.was?.includes(x)));
        return { total: "", cells: Array.from({ length: size }, (_, i): Cell | null => (ids[i] ? { ...face(ids[i]), state: (ids.length > 1 ? ask?.was?.includes(ids[i]) : s?.right) ? "right" : "wrong" } : null)), says: s ? `${names(s.ids)}, ${s.right ? "right" : "not this time"}` : "no answer" };
      }),
    };
  }
  if (f.lasts) {
    // Everybody's own people, and who's still in.
    const team = [...(me.team ?? [])], left = team.filter((x) => person(x).out === undefined), lostNow = lost(team), crowned = !!f.crown?.length;
    const placed = team.filter((x) => person(x).out === f.episode && person(x).place).sort((a, b) => person(a).place! - person(b).place!)[0];
    const head = crowned
      ? placed ? `${person(placed).name} ${person(placed).place === 1 ? "won it all" : `finished ${th(person(placed).place!)}`}` : lostNow.length ? `${names(lostNow)} went home` : team.length ? "Yours went before the finale" : "Nobody on your team"
      : f.reverse && !lostNow.length && left.length ? "None of yours went home"
      : lostNow.length ? `${names(lostNow)} went home: ${left.length ? `${word(left.length)} of yours left` : "that’s everybody"}`
      : !team.length ? "Nobody on your team" : !left.length ? "Yours have all gone" : left.length === team.length ? "All your people are safe" : left.length === 1 ? "The one you have left is safe" : `The ${word(left.length)} you have left are safe`;
    const about = crowned && placed ? placed : (lostNow[0] ?? left[0] ?? team[0]);
    const size = Math.max(1, ...people.map((p) => p.team?.length ?? 0));
    const order = (l: string[]) => [...l].sort((a, b) => (crowned ? (person(a).place ?? 99) - (person(b).place ?? 99) : 0) || (person(a).out ?? 99) - (person(b).out ?? 99));
    return {
      ...base, kind: "grid", news: moved || lostNow.length > 0 || (crowned && !!placed), headline: head, line: crowned || !lostNow.length ? head.replace(/^(The|All) .* safe$/, "Your people are safe") : `${f.reverse ? `${person(lostNow[0]).name} went home` : `Lost ${some(lostNow)}`}: ${left.length ? `${word(left.length)} left` : "that’s everybody"}`,
      about: about ? { ...face(about), gone: person(about).out === f.episode && !wonIt(about) } : null, rows: Array.from({ length: size }, () => ({ ask: "" })), ask: { ask: f.reverse ? "Who goes home first?" : "Who lasts longest?" },
      cols: cols((p) => ({ cells: Array.from({ length: size }, (_, i) => { const x = order(p.team ?? [])[i]; return x ? gone(x) : null; }), says: `${(p.team ?? []).filter((x) => person(x).out === undefined).length} left` })),
    };
  }
  // What everybody said. Somebody naming a few to one question has a row each.
  const said = (p: FactPerson, a: FactAsk) => p.answers?.find((s) => s.ask === a.id) ?? null;
  const deep = asks.map((a) => Math.max(1, ...people.map((p) => said(p, a)?.ids.length ?? 0)));
  const rows = asks.flatMap((a, i) => Array.from({ length: deep[i] }, (_, j) => ({ ask: j ? "" : a.ask, was: j ? undefined : wasOf(a) })));
  const cells = (p: FactPerson) => asks.flatMap((a, i) => Array.from({ length: deep[i] }, (_, j): Cell | null => {
    const s = said(p, a), x = s?.ids[j];
    if (!s || x === undefined) return null;
    if (!known(a)) return a.lasts ? gone(x) : face(x);
    const ok = s.ids.length > 1 ? a.was!.includes(x) : s.right;
    return { ...face(x), state: ok === null ? undefined : ok ? "right" : "wrong", ...(s.left ? { left: true as const } : {}) };
  }));
  const season = asks.length > 0 && asks.every((a) => a.once) && !asks.some(known);
  if (season) {
    // Asked once and still to settle: what's news is one of yours going home, where staying in is what it's about.
    const lasting = new Set(asks.filter((a) => a.lasts).map((a) => a.id)), hidden = asks.some((a) => a.open) && others.length > 0;
    const ids = (p: FactPerson) => [...new Set((p.answers ?? []).filter((s) => lasting.has(s.ask)).flatMap((s) => s.ids))], still = (p: FactPerson) => ids(p).filter((x) => person(x).out === undefined).length;
    const mine = ids(me), lostNow = lost(mine), any = !!me.answers?.length, first = mine[0] ?? me.answers?.[0]?.ids[0];
    const head = !any ? "No guesses from you" : !mine.length ? "Still to come" : lostNow.length ? (mine.length === 1 ? `${names(lostNow)} was your pick` : lostNow.length > 1 ? `${names(lostNow)} were yours` : `${names(lostNow)} was one of yours`) : mine.length === 1 ? (still(me) ? `${names(mine)} is still in` : `${names(mine)} is out of it`) : mine.some((x) => person(x).out !== undefined) ? "No more of yours went home" : "All of yours are still in";
    const pays = asks.every((a) => a.pair), few = (p: FactPerson) => ids(p).length > 1;
    const all = cols((p) => ({ cells: cells(p), ...(pays ? {} : { total: few(p) ? `${still(p)} of ${ids(p).length}` : "" }), ...(few(p) ? { unit: "still in" } : {}), says: ids(p).length ? `${still(p)} of ${ids(p).length} still in` : p.answers?.length ? p.answers.flatMap((s) => s.ids.map((x) => person(x).name)).join(", ") : hidden && p !== me ? "hidden till it closes" : "no answer" }));
    return {
      ...base, kind: "grid", news: lostNow.length > 0, headline: head, line: head, about: first && person(first).photo ? { ...face(lostNow[0] ?? first), gone: lostNow.length > 0 } : null, rows, ...(pays ? {} : { unit: "", foot: ["Points come at the finale", ""] as [string, string] }),
      ...(hidden ? { secret: "Only you see yours until the finale." } : {}), cols: pays ? all : all.map((c) => ({ ...c, who: { ...c.who, ...(c.who.upTo ? { total: "" } : {}), place: 0, was: 0 } })),
    };
  }
  const count = (p: FactPerson) => (p.answers ?? []).filter((s) => s.right && known(asks.find((a) => a.id === s.ask) ?? { id: "", ask: "", was: null })).length;
  const settled = asks.filter(known).length, k = count(me), any = !!me.answers?.length, one = settled === 1 && asks.length === 1, w = won();
  const was = one && asks[0].was!.length ? names(asks[0].was!) : "";
  const head = w?.headline ?? (f.films ? (!any ? "None of them were yours" : !settled ? "Still to come" : k ? `Yours won ${k} of ${settled}` : "None of yours won") : !any ? (me.guessed === undefined && asks.length === 1 ? "No guess this time" : "No guesses this time") : !settled ? (asks.every((a) => a.off) ? "It didn’t count" : "Still to come") : one ? (k ? (me.guessed ? `Our guess was right: ${was}` : `You had it: ${was}`) : others.some((p) => count(p)) || late || alone ? `It was ${was || "nobody"}` : "Nobody saw that coming") : k ? `${k} of ${settled} right` : others.some((p) => count(p)) || late || alone ? "None right this time" : "Nobody saw that coming");
  const pick = (me.answers ?? []).flatMap((s) => s.ids.map((x) => ({ x, ok: s.right }))).sort((a, b) => Number(b.ok) - Number(a.ok) || Number(!!person(b.x).photo) - Number(!!person(a.x).photo)).find((s) => person(s.x).photo);
  return { ...base, kind: "grid", news: moved || night(me) !== 0 || !!f.won?.includes(me.id), headline: head, line: w?.line ?? head, about: pick ? { ...face(pick.x), gone: !pick.ok } : null, rows, cols: cols((p) => ({ cells: cells(p), none: undefined, says: f.films ? `won ${count(p)} of ${settled}` : p.answers?.length ? `${count(p)} of ${settled} right` : "no answers" })) };
}
const round = (x: number) => Math.round(x * 10) / 10;

/** A question as it was put to you in a game or while you watched, and what you said to it. */
export interface MyCall {
  ask: string;
  was: { name: string; photo?: string | null }[] | null;
  off?: boolean;
  said: Omit<Said, "from">;
  from: string;
}
/** Every question you answered that episode, each once, with everything you said to it beside what it was. */
export function guessesOf(facts: RevealFacts[], calls: MyCall[] = []): Guess[] {
  const out: Guess[] = [];
  const say = (ask: string, was: Guess["was"], s: Said) => {
    // (The same words asked twice, and a different answer: two questions.)
    let g = out.find((x) => x.ask === ask && (!x.was || !was || x.was.name === was.name));
    if (!g) out.push((g = { ask, was, said: [] }));
    g.was ??= was;
    g.said.push(s);
  };
  const joined = (l: { name: string; photo?: string | null }[]) => (l.length ? { name: and(l.map((x) => x.name)), photo: l[0].photo } : { name: "Nobody" });
  for (const f of facts) {
    const me = f.people.find((p) => p.you);
    if (!me?.answers || f.kind === "rank") continue;
    const face = (x: string) => ({ name: f.cast[x]?.name ?? x, photo: f.cast[x]?.photo ?? null });
    for (const s of me.answers) {
      const a = f.asks?.find((x) => x.id === s.ask);
      if (!a || a.once || a.ticket || !s.ids.length) continue;
      const open = a.off || a.was === null || s.right === null;
      say(a.ask, a.off ? { name: "Didn’t count" } : a.was ? joined(a.was.map(face)) : null, { ...(s.ids.length > 1 ? { name: and(s.ids.map((x) => face(x).name)), photo: face(s.ids[0]).photo } : face(s.ids[0])), state: open ? "open" : s.right ? "right" : "wrong", paid: f.hearts ? "" : open ? "0" : plus(s.net), from: me.guessed || s.left ? `${f.name} · our guess` : f.name });
    }
  }
  for (const c of calls) say(c.ask, c.off ? { name: "Didn’t count" } : c.was ? joined(c.was) : null, { ...c.said, from: c.from });
  return out;
}

/** The whole night: each game's card, the ones you went up in first, and your guesses. `colour`: a game's own; `said`: what a game with a picture of its own (head to head) says of its night. */
export function nightOf(facts: RevealFacts[], o: { n: number; episode: string; short?: (n: number) => string; /** What you called while you watched, and how many of those each of the others had right. */ calls?: { mine: MyCall[]; right: Record<string, number> } | null; colour?: (id: string, name: string) => string; said?: Record<string, string> }): Night {
  const cards = facts.map((f) => {
    const c = cardOf(f, { colour: o.colour?.(f.leagueId, f.name), episode: o.episode, short: o.short }), own = o.said?.[f.leagueId];
    return own ? { ...c, news: true, headline: own, line: own } : c;
  });
  const order = (c: Card) => { const w = c.cols[0].who; return !w.was || w.place === w.was ? 2 : w.place < w.was ? 0 : 1; };
  const up = cards.filter((c) => order(c) === 0).length, down = cards.filter((c) => order(c) === 1).length;
  // (Where you stand, and no more than that: somebody of yours may have gone home on a night no place changed.)
  const headline = up && down ? `Up in ${word(up)}, down in ${word(down)}` : up ? `Up in ${word(up)} ${up > 1 ? "games" : "game"}` : down ? `Down in ${word(down)}` : cards.some((c) => c.cols[0].who.place) ? (cards.length > 1 ? "You kept every place" : "You kept your place") : o.episode;
  const guesses = guessesOf(facts, o.calls?.mine);
  // How many each of you had right, in the games you all answered (your own counts everything).
  const right = new Map<string, { id: string; name: string; bot?: boolean; n: number }>();
  for (const f of facts) for (const p of f.people) {
    if (p.late || f.kind === "rank") continue;
    const n = (p.answers ?? []).filter((s) => s.right && !f.asks?.find((a) => a.id === s.ask)?.ticket && !f.asks?.find((a) => a.id === s.ask)?.once).length;
    if (!p.answers) continue;
    const key = p.bot ? `bot:${p.name}` : p.face, was = right.get(key);
    right.set(key, { id: p.face, name: first(p.name), ...(p.bot ? { bot: true } : {}), n: (was?.n ?? 0) + n });
  }
  for (const [id, k] of Object.entries(o.calls?.right ?? {})) { const was = right.get(id); if (was) right.set(id, { ...was, n: was.n + k }); }
  const mine = facts.flatMap((f) => f.people).find((p) => p.you)?.face;
  const rightOf = [...right.values()].map((r) => (r.id === mine ? { ...r, n: guesses.flatMap((g) => g.said).filter((s) => s.state === "right").length } : r)).sort((a, b) => Number(b.id === mine) - Number(a.id === mine) || b.n - a.n);
  return { n: o.n, episode: o.episode, headline, cards: [...cards].sort((a, b) => order(a) - order(b)), guesses, rightOf, ...(o.calls?.mine.length ? { called: true as const } : {}) };
}
