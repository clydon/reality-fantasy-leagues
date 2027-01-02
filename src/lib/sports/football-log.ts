// Football's play log as the live view shows it (the user, 2026-12-06: "the biggest bit of information to relay is the +/- yardage.
// Then what type of play it was"; option A of the mock, .impeccable/mocks/nfl-play-log/, chosen alone, no folding). A game's plays
// (sport.timeline) become its drives, ESPN's own (Play.unit), each a list of rows: a play's signed yards from the offense's side, its
// type in a word, who and which way, the down and distance it was run on, and whether it moved the chains; or a marker (a timeout,
// the two-minute warning, a quarter's end). Pure: the live view draws it (src/new/sports/play-log.tsx), tests read it.
import type { Play } from "./sport";

/** A side as the log needs it: ESPN's team id, its code ("ARI": a play's words may say "ARZ") and whether it's at home. */
export type LogSide = { id: string; abbr: string | null; home: boolean };

export type LogPlay = {
  kind: "play";
  play: Play;
  /** "Run", "Pass", "Sack", "Scramble", "Penalty", "Kickoff", "Punt", "Field goal", ... */
  type: string;
  /** A word after the type: "incomplete", "no play", "good", "no good", "intercepted", "fumble lost". */
  note: string | null;
  /** Whether the note is bad news for the offense (a turnover, a missed kick). */
  noteBad: boolean;
  /** Yards gained (minus lost) from the offense's side; null for a kick, whose distance is in `who`. */
  yards: number | null;
  /** A kick's icon in the yards column in place of a number. */
  icon: "kick" | "goal" | null;
  /** Who and which way: "J.Brissett to Mi.Wilson, deep right", "Offensive holding, G.Kittle (SF)", "E.Pineiro 55, J.Brooks returned 24". Ours always, never the feed's own sentence: where a
   *  play's told in some way this doesn't know, it's whoever's named first in it, or nothing. */
  who: string;
  /** Who has the ball now that it's gone over: whoever picked the pass off or got the fumble. */
  took: string | null;
  /** Where the ball went, a kick's: "ARI ball at ARI 34". */
  after: string | null;
  /** The down and distance it was run on: "3rd & 2", "1st & Goal"; null for a kick or a try. */
  dd: string | null;
  firstDown: boolean;
  td: boolean;
  /** A touchdown's extra point. */
  xp: "good" | "missed" | null;
  /** A flag on a play that still counted, or one that called a touchdown back: "Touchdown called back: offensive holding, G.Kittle (SF)". */
  flag: string | null;
  /** The side that scored on it, when it changed the score. */
  scored: string | null;
};

/** A play everybody'd look up for: a score, the ball gone over, or a kick at goal that missed. */
export const bigPlay = (r: LogPlay): boolean => !!r.scored || r.noteBad;

export type LogMarker = { kind: "marker"; play: Play; words: string };
export type LogRow = LogPlay | LogMarker;

export type LogDrive = {
  unit: string;
  /** The side with the ball. */
  team: string;
  /** Oldest first. */
  rows: LogRow[];
  plays: number;
  yards: number | null;
  /** Its time of possession, in seconds of game clock. */
  secs: number | null;
  /** How it ended: "Touchdown", "Field goal", "Missed FG", "Punt", "Interception", "Fumble", "Safety", "Downs", "End of half",
   *  "End of game"; null while it's on the field. */
  result: string | null;
};

const ord = (n: number) => `${n}${["th", "st", "nd", "rd"][n] ?? "th"}`;
const sentence = (t: string) => t.charAt(0) + t.slice(1).toLowerCase();
/** Somebody, as a play names them: "B.Purdy", "Mi.Wilson", "A.St. Brown", "D.Lee Jr.". */
const NAME = "([A-Z][a-z]{0,3}\\.(?:St\\. )?[A-Za-z'-]+(?:\\.[A-Z][a-z'][A-Za-z'-]*)*(?: (?:[JS]r\\.|I{2,3}\\b|IV\\b))?)";
const WAY = "(left end|left tackle|left guard|up the middle|right guard|right tackle|right end)";

/** A side from a code in a play's words ("ARZ" is the Cardinals' "ARI"): the exact code, else the closest. */
export function sideOfCode<S extends LogSide>(sides: S[], code: string): S | null {
  const exact = sides.find((s) => s.abbr === code);
  if (exact || !sides.length) return exact ?? null;
  const score = (s: S) => ((s.abbr ?? "")[0] === code[0] ? 2 : 0) + [...code].filter((ch) => (s.abbr ?? "").includes(ch)).length;
  return [...sides].sort((a, b) => score(b) - score(a))[0];
}

/** ESPN's words without the formation, the clock a college feed starts with and its jersey numbers: "(Shotgun) B.Purdy pass ...",
 *  "(03:00) No Huddle-Shotgun #10 M.Reed pass ..." read "B.Purdy pass ...", "M.Reed pass ...". Nor who came on as a blocker, or who it was snapped straight to. A play the replay changed is
 *  told twice, as it was called and as it came out: the second's what happened (a touchdown taken off the board isn't one). */
const clean = (t: string) =>
  t
    .slice(((i) => (i >= 0 && t.slice(i + 9).trim() ? i + 9 : 0))(t.lastIndexOf("REVERSED.")))
    .replace(/^\s*(\([^)]*\)\s*)+/, "")
    .replace(/^(?:No Huddle-?)?(?:Shotgun|Pistol|Under Center)\s+/i, "")
    .replace(/^(?:\S.*? reported in as eligible\.\s*)+/, "")
    .replace(/^\s*(\([^)]*\)\s*)+/, "")
    .replace(/^Direct snap to \S+\s+(?:(?:[JS]r\.|I{2,3}\.?|IV\.?)\s+)?/, "")
    .replace(/#\d+\s+/g, "")
    .replace(/,?\s*\b(Center|Holder)-[A-Z][\w.'-]*/g, "")
    .trim();

/** The play's yards from its words: "for 7 yards", "for -3 yards", "for no gain", "for 5 yds", "for a loss of 4". */
function wordsYards(t: string): number | null {
  const m = /for (?:(-?\d+) (?:yards?|yds?)|a loss of (\d+)|no gain)/i.exec(t);
  if (!m) return null;
  return m[1] != null ? +m[1] : m[2] != null ? -m[2] : 0;
}

/** A spot as a broadcast says it: "ARI 34", "SF 20", "50". */
function spotWords(sides: LogSide[], yl: number): string {
  const home = sides.find((s) => s.home), away = sides.find((s) => !s.home);
  return yl === 50 ? "50" : `${(yl < 50 ? home : away)?.abbr ?? ""} ${yl < 50 ? yl : 100 - yl}`.trim();
}

const flagWords = (f: NonNullable<Extract<Play["spot"], { sport: "football" }>["flag"]>, sides: LogSide[]) => {
  const on = f.team ? sides.find((s) => s.id === f.team)?.abbr : null;
  return `${sentence(f.foul)}${f.name ? `, ${f.name}` : ""}${on ? ` (${on})` : ""}`;
};

/** An entry that isn't a play run: its words, or null for one the log leaves out (a TV break). */
function markerOf(p: Play, sides: LogSide[]): string | null | undefined {
  if (p.kind === "official-timeout" || p.kind === "replaced") return null;
  if (p.kind === "timeout") {
    // The side that called it is in its words ("Timeout #1 by ARZ at 10:22."), not the play's team (the offense).
    const m = /Timeout #(\d) by (\w+)/i.exec(p.text);
    const who = m ? sideOfCode(sides, m[2].toUpperCase())?.abbr ?? m[2] : null;
    return who ? `${who} timeout${m ? `, ${Math.max(0, 3 - +m[1])} left` : ""}` : "Timeout";
  }
  if (p.kind === "two-minute-warning") return "Two-minute warning";
  if (p.kind === "end-of-game") return "Final";
  if (p.kind === "end-of-half") return "Halftime";
  if (/^end/.test(p.kind)) return `End of the ${ord(p.period)} quarter`;
  return undefined;
}

/**
 * A game's plays (in order, the final's correction left out) as its drives and rows, oldest first. `sides`: the two teams, for the
 * spots' words and for which way each one goes (yards are from the home side's goal line: football.ts Spot).
 */
export function footballLog(plays: Play[], sides: LogSide[]): LogDrive[] {
  const home = sides.find((s) => s.home);
  const fwd = (team: string | null) => (team === home?.id ? 1 : -1);
  const toGoal = (team: string | null, yl: number) => (team === home?.id ? 100 - yl : yl);
  type FootballSpot = Extract<Play["spot"], { sport: "football" }>;
  let before: FootballSpot | null = null;
  let score: Record<string, number> = {};
  const rows: LogRow[] = [];
  for (const p of plays) {
    if (p.final) continue;
    const sp = p.spot?.sport === "football" ? p.spot : null;
    const mk = markerOf(p, sides);
    if (mk !== undefined) {
      if (mk) rows.push({ kind: "marker", play: p, words: mk });
      if (sp?.yardLine != null) before = sp;
      continue;
    }
    const t = clean(p.text);
    const off = p.team;
    const run = before && before.ball === off && before.down ? before : null;
    const los = before?.yardLine ?? null;
    const same = !!sp && sp.ball === off && before?.ball === off;
    const spotYards = los != null && sp?.yardLine != null && same ? (sp.yardLine - los) * fwd(off) || 0 : null;
    const td = /TOUCHDOWN/.test(t) && !/NULLIFIED/i.test(t);
    const goalYards = los != null && before?.ball === off ? toGoal(off, los) : null;
    let type = sentence(p.kind.replace(/-/g, " "));
    let note: string | null = null;
    let noteBad = false;
    let yards: number | null = null;
    let icon: LogPlay["icon"] = null;
    let who = (new RegExp(NAME).exec(t)?.[1] ?? "").replace(/\.$/, "");
    let took: string | null = null;
    let after: string | null = null;
    let flag: string | null = null;
    const k = p.kind;
    if (k === "rush" || k === "catch" || k === "incomplete" || k === "interception" || k === "sack" || k === "spike" || k === "kneel" || k === "aborted-snap") {
      if (k === "rush") {
        type = /scrambles/.test(t) ? "Scramble" : "Run";
        // "J.Love right guard to ...", a college feed's "T.Brown rush middle for 2 yards gain".
        const m = new RegExp(`^${NAME} (?:scrambles |rush )?(${WAY.slice(1, -1)}|left|middle|right)\\b`).exec(t);
        if (m) who = `${m[1]}, ${m[2]}`;
      } else if (k === "catch" || k === "incomplete" || k === "interception") {
        type = "Pass";
        if (k === "incomplete") note = "incomplete";
        if (k === "interception") [note, noteBad] = ["intercepted", true];
        // (Not always the first thing said: "C.Ward to TEN 24 for -5 yards. FUMBLES, and recovers at TEN 17. C.Ward pass incomplete deep right".)
        const m = new RegExp(`(?:^|\\s)${NAME} pass(?: complete| incomplete)?(?: (short|deep) (left|middle|right))?(?: (?:to|intended for) ${NAME})?`).exec(t);
        if (m) who = `${m[1]}${m[4] ? ` ${k === "catch" ? "to" : "for"} ${m[4]}` : ""}${m[2] ? `, ${m[2]} ${m[3]}` : ""}`;
        took = k === "interception" ? (new RegExp(`INTERCEPTED by ${NAME}`, "i").exec(t)?.[1] ?? null) : null;
        if (took) who = `${who}, picked off by ${took}`;
      } else if (k === "sack") {
        type = "Sack";
        const m = new RegExp(`^${NAME} sacked [^.]*?\\((?:sack split by )?${NAME}(?: and ${NAME})?`).exec(t);
        if (m) who = `${m[1]}, by ${m[2]}${m[3] ? ` and ${m[3]}` : ""}`;
      } else if (k === "spike") [type, who] = ["Spike", `${t.split(" ")[0]} stops the clock`];
      else if (k === "kneel") [type, who] = ["Kneel", /^Kneel down by (?:#\d+ )?(?!Team\b)(\S+)/.exec(t)?.[1] ?? /^(\S+) kneels/.exec(t)?.[1] ?? ""];
      else {
        // "C.Williams FUMBLES (Aborted) at CHI 37, and recovers at CHI 34.", "M.Penix Aborted. R.Neuzil FUMBLES at ATL 19, recovered by ATL-M.Penix at ATL 15."
        type = "Fumbled snap";
        const got = new RegExp(`recovered by \\w+-${NAME}`).exec(t)?.[1] ?? (/and recovers/.test(t) ? who : null);
        if (got) who = `${got} gets it back`;
      }
      if (/FUMBLES/.test(t) && sp?.ball && sp.ball !== off) {
        [note, noteBad] = ["fumble lost", true];
        took = new RegExp(`RECOVERED by \\w+-${NAME}`).exec(t)?.[1] ?? null;
      }
      yards = k === "incomplete" || k === "spike" ? 0 : td ? goalYards : /Lateral/i.test(t) && spotYards != null ? spotYards : wordsYards(t) ?? spotYards ?? 0;
      if (k === "interception") yards = 0;
      if (/NULLIFIED/i.test(t)) {
        yards = spotYards ?? yards;
        const f = /PENALTY on (\w+)-([\w.']+), ([^,]+)/.exec(p.text);
        flag = f ? `Touchdown called back: ${f[3].toLowerCase()}, ${f[2]} (${sideOfCode(sides, f[1])?.abbr ?? f[1]})` : "Touchdown called back";
      } else if (sp?.flag) {
        const f = sp.flag;
        flag = f.call === "declined" ? `Flag declined: ${flagWords(f, sides)}` : f.call === "offsetting" ? `Offsetting flags: ${flagWords(f, sides)}` : `Flag: ${flagWords(f, sides)}${f.yards ? `, ${f.yards} yards` : ""}`;
      }
    } else if (k === "no-play") {
      type = "Penalty";
      note = "no play";
      // (A college feed's: "PENALTY ALA False Start (T.Miller) 5 yards from TAM03 to TAM08. NO PLAY".)
      const f = sp?.flag ? null : new RegExp(`PENALTY (?:on )?([A-Z]{2,5})[ ,-]+([A-Z][A-Za-z' -]*?)(?: \\(${NAME}\\))?,? \\d+ yards`).exec(t);
      who = sp?.flag ? flagWords(sp.flag, sides) : f ? `${sentence(f[2])}${f[3] ? `, ${f[3]}` : ""} (${sideOfCode(sides, f[1])?.abbr ?? f[1]})` : "";
      yards = spotYards ?? 0;
    } else if (k === "kickoff" || k === "punt") {
      type = k === "punt" ? "Punt" : /onside/i.test(t) ? "Onside kick" : "Kickoff";
      icon = "kick";
      const m = new RegExp(`^${NAME} (?:punts?|kicks(?: onside)?|kickoff) (\\d+) yards?`).exec(t);
      const blocked = new RegExp(`BLOCKED(?: by ${NAME})?`).exec(t);
      // Taken all the way, and a college feed's "J.Derry return 20 yards to the UCF22".
      const far = new RegExp(`${NAME} (?:for (\\d+) yards?, TOUCHDOWN|return (\\d+) yards?)`).exec(t);
      const ret = new RegExp(`\\. ${NAME}(?: MUFFS catch, and recovers at \\w+ \\d+\\. \\w\\.\\w+)? (?:to|pushed ob at|ran ob at) \\w+ -?\\d+ for (\\d+|no gain)`).exec(t);
      const end = /Touchback/i.test(t) ? "touchback" : /fair catch/i.test(t) ? "fair catch" : /downed/i.test(t) ? "downed" : /MUFFS catch, RECOVERED by (\w+)/.test(t) ? `muffed, ${sideOfCode(sides, /RECOVERED by (\w+)/.exec(t)![1])?.abbr ?? ""} recovered` : ret ? `${ret[1]} returned ${ret[2] === "no gain" ? 0 : ret[2]}` : far ? `${far[1]} returned ${far[2] ?? far[3]}` : "";
      // (Brought back, and then lost on the way: the side that kicked it has it.)
      const dropped = end && sp?.ball === off && /FUMBLES/.test(t) ? `, ${sides.find((s) => s.id === off)?.abbr ?? ""} recovered` : "";
      if (m) who = `${m[1]} ${m[2]}${end ? `, ${end}${dropped}` : ""}`;
      else if (blocked) who = `${who}${blocked[1] ? `, blocked by ${blocked[1]}` : ", blocked"}`;
      if (sp?.ball && sp.yardLine != null) after = `${sides.find((s) => s.id === sp.ball)?.abbr ?? ""} ball at ${spotWords(sides, sp.yardLine)}`;
    } else if (k === "field-goal") {
      type = "Field goal";
      icon = "goal";
      // "C.Ryland 49 yard field goal is GOOD", a college feed's "C.Talty field goal attempt from 36 yards NO GOOD".
      const m = new RegExp(`^${NAME} (?:(\\d+) yard field goal is|field goal attempt from (\\d+) yards?) (GOOD|No Good|BLOCKED)`, "i").exec(t);
      const good = m ? /^good$/i.test(m[4]) : /GOOD/.test(t) && !/No Good/i.test(t);
      [note, noteBad] = [good ? "good" : /BLOCKED/i.test(t) ? "blocked" : "no good", !good];
      if (m) who = `${m[1]} from ${m[2] ?? m[3]}`;
    } else if (k === "safety") {
      type = "Safety";
      yards = spotYards;
    }
    const xp = td ? (/extra point is GOOD/i.test(t) ? "good" : /extra point is No Good/i.test(t) ? "missed" : null) : null;
    // A new set of downs: 1st down after a later down, or the line reached on 1st; a flag on 1st with yards that leaves a 1st & 10
    // is the automatic one (a false start's 1st & 15 isn't).
    const firstDown = !td && yards != null && !!run && !!sp && same && sp.down === 1 && (run.down! > 1 || yards >= (run.distance ?? 99) || (k === "no-play" && yards > 0 && (sp.distance ?? 0) >= 10));
    const up = sides.find((s) => (p.score[s.id] ?? 0) > (score[s.id] ?? 0));
    if (Object.keys(p.score).length) score = p.score;
    rows.push({
      kind: "play",
      play: p,
      type,
      note,
      noteBad,
      yards: icon ? null : yards,
      icon,
      who,
      took,
      after,
      dd: run && run.down ? `${ord(run.down)} & ${run.distance != null && run.yardLine != null && run.distance >= toGoal(off, run.yardLine) ? "Goal" : run.distance}` : null,
      firstDown,
      td,
      xp,
      flag,
      scored: up?.id ?? null,
    });
    if (sp?.yardLine != null || sp?.ball) before = sp;
  }

  // ESPN's drives (Play.unit): a kickoff starts one, then the receiving side's snaps. Its side is the one with the most snaps.
  const drives: LogDrive[] = [];
  for (const r of rows) {
    const unit = r.play.unit ?? "";
    let d = drives[drives.length - 1];
    if (!d || d.unit !== unit) drives.push((d = { unit, team: r.play.team ?? "", rows: [], plays: 0, yards: null, secs: null, result: null }));
    d.rows.push(r);
  }
  const secsOf = (p: Play) => {
    const m = /^(\d+):(\d+)/.exec(p.clock ?? "");
    return m ? (p.period - 1) * 900 + 900 - (+m[1] * 60 + +m[2]) : null;
  };
  drives.forEach((d, i) => {
    const snaps = d.rows.filter((r): r is LogPlay => r.kind === "play" && r.type !== "Kickoff" && r.type !== "Onside kick");
    const count: Record<string, number> = {};
    for (const r of snaps) if (r.play.team) count[r.play.team] = (count[r.play.team] ?? 0) + 1;
    d.team = Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] ?? d.team;
    const own = snaps.filter((r) => r.play.team === d.team);
    d.plays = own.filter((r) => r.type !== "Punt" && r.type !== "Field goal").length;
    // Its yards: from the first snap's line to where it ended (a touchdown the goal line, a kick its line).
    let start: number | null = null;
    let end: number | null = null;
    let b: FootballSpot | null = null;
    for (const p of plays) {
      const sp = p.spot?.sport === "football" ? p.spot : null;
      if (own.some((r) => r.play === p)) {
        if (start == null && b?.ball === d.team && b.yardLine != null) start = b.yardLine;
        const r = own.find((x) => x.play === p)!;
        end = r.td ? (d.team === home?.id ? 100 : 0) : r.type === "Punt" || r.type === "Field goal" ? (b?.yardLine ?? end) : (sp?.yardLine ?? end);
      }
      if (sp?.yardLine != null || sp?.ball) b = sp;
    }
    d.yards = start != null && end != null ? (end - start) * fwd(d.team) || 0 : null;
    const t0 = own[0] ? secsOf(own[0].play) : null;
    const t1 = own.length ? secsOf(own[own.length - 1].play) : null;
    d.secs = t0 != null && t1 != null && t1 >= t0 ? t1 - t0 : null;
    const last = [...d.rows].reverse().find((r): r is LogPlay => r.kind === "play");
    const ended = d.rows.some((r) => r.kind === "marker" && /Halftime|Final/.test(r.words));
    const next = drives[i + 1];
    d.result = !last
      ? null
      : last.td
        ? "Touchdown"
        : last.type === "Field goal"
          ? last.noteBad ? "Missed FG" : "Field goal"
          : last.type === "Punt"
            ? "Punt"
            : last.type === "Safety"
              ? "Safety"
              : last.note === "intercepted"
                ? "Interception"
                : last.note === "fumble lost"
                  ? "Fumble"
                  : last.type === "Kneel" && ended
                    ? "End of game"
                    : ended
                      ? (d.rows.some((r) => r.kind === "marker" && r.words === "Final") ? "End of game" : "End of half")
                      : next && next.team !== d.team
                        ? "Downs"
                        : null;
  });
  return drives;
}
