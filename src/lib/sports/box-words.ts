// A player's stat line as the couch says it (lane 6 part 7: moved from src/new/show/rule-text.tsx so a check can load it): a box
// score's words in the sport's own order. Pure.
import { ordinal, sportOf } from "@/lib/sports";

/** A stat's noun for more than one: its head word made plural, the one before a qualifier ("interceptions thrown", "yds lost to a
 *  sack", "field goals from 40-49 yards", "tackles for loss"), else the last ("pass TDs", "carries"). */
function plural(noun: string): string {
  const words = noun.split(" ");
  const q = words.findIndex((x, i) => i > 0 && /^(thrown|taken|lost|recovered|defended|made|missed|attempted|allowed|from|for|inside|to)$/.test(x));
  const at = q > 0 ? q - 1 : words.length - 1;
  const w = words[at];
  words[at] = /^[A-Z]+$/.test(w) || w === "yd" ? `${w}s` : /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : /(s|x|ch|sh)$/.test(w) ? `${w}es` : `${w}s`;
  return words.join(" ");
}

/** BACKLOG 471, 10: a player's stats in a game as the couch says them, the sport's own nouns shortened ("118 pass yds · 1 pass TD ·
 *  4 receptions"); a stat the sport doesn't know keeps its key. */
export function statWords(stats: { key: string; value: number }[], league: string | null): string {
  const sport = league ? sportOf(league) : null;
  const short = (noun: string, n: number) => {
    const w = noun.replace(/\bpassing\b/, "pass").replace(/\brushing\b/, "rush").replace(/\breceiving\b/, "rec").replace(/\btouchdown\b/, "TD").replace(/\byard\b/, "yd");
    return n === 1 ? w : plural(w);
  };
  // Lane 6 part 7 (the part 6 check's P1): a box score's words ("246 pass yds · 2 pass TD · 0.7 INT", "6.8 rec · 72 rec yds"),
  // never the engine's nouns ("0.7 interceptions thrown"), in the sport's own order, so a pair of players reads across.
  const box = (def: NonNullable<ReturnType<NonNullable<typeof sport>["stat"]>>, n: number) => {
    const by = BOX_GROUP[def.group];
    if (def.short === "YDS" || def.short === "TD") return by ? `${by} ${def.short === "YDS" ? "yds" : "TD"}` : short(def.noun, n);
    // A short that only reads in its own group ("REC" is a fumble recovered too, "NO" a punt): the noun then.
    if ((def.short === "REC" && def.group !== "receiving") || def.short === "NO" || def.short === "2PT" || def.short === "TGTS") return short(def.noun, n);
    // A made three is a three (lane 6 part 64: "1 FG 3PM").
    if (def.short === "3PM") return n === 1 ? "three" : "threes";
    // A kick by its distance ("1 FG 40-49", "1 FG 50+"), never a bare range.
    if (/^\d/.test(def.short)) return `FG ${def.short}`;
    return BOX_LOWER.has(def.short) ? def.short.toLowerCase() : def.short;
  };
  // A place leads, said as one (lane 6 part 25: golf's "Won · 21 BIR", "3rd · 19 BIR"), never "3 POS".
  const order = (key: string) => {
    if (sport?.stat(key)?.place) return -1;
    const i = sport ? sport.stats.findIndex((s) => s.key === key) : -1;
    return i < 0 ? 999 : i;
  };
  return [...stats]
    .sort((a, b) => order(a.key) - order(b.key))
    .map((x) => {
      const def = sport?.stat(x.key);
      const n = Math.round(x.value * 10) / 10;
      if (def?.place && Number.isInteger(n) && n > 0) return n === 1 ? "Won" : ordinal(n);
      // A team defense that has allowed nothing (the cold read: "1 PA 0-0").
      if (def?.noun === "shutout" && n === 1) return "0 allowed";
      // A game's bracket (a team defense's "game allowing 14 to 20"): what it is, never "1 game".
      const bracket = def && n === 1 ? /^game (.+)$/.exec(def.noun) : null;
      return bracket ? bracket[1] : `${n} ${def ? box(def, n) : x.key}`;
    })
    .join(" · ");
}

/** A player's line where there's room for a stat or three (lane 6 part 47: a team game's faces at your moment, where a QB's chip said
 *  "9 CMP"): what's not 0, a place first, then yards and touchdowns, then the rest, each group in the sport's order; the first `most`,
 *  each in statWords' words ("151 pass yds · 10 CMP · 19 ATT", "80 rec yds · 1 rec TD · 4 rec"); null before there's any. */
export function leadLine(stats: { key: string; value: number }[], league: string | null, most = 3): string | null {
  const sport = league ? sportOf(league) : null;
  const rank = (key: string) => {
    const def = sport?.stat(key);
    return def?.place ? 0 : def && (def.short === "YDS" || def.short === "TD") ? 1 : 2;
  };
  const order = (key: string) => {
    const i = sport ? sport.stats.findIndex((s) => s.key === key) : -1;
    return i < 0 ? 999 : i;
  };
  const kept = stats.filter((x) => x.value !== 0).sort((a, b) => rank(a.key) - rank(b.key) || order(a.key) - order(b.key)).slice(0, most);
  return kept.length ? kept.map((x) => statWords([x], league)).join(" · ") : null;
}

/** A box score's prefix for a group's yards and touchdowns ("pass yds", "rush TD", "rec yds"). */
const BOX_GROUP: Record<string, string> = { passing: "pass", rushing: "rush", receiving: "rec" };
/** Box-score words said in lower case ("6 rec", "14 car"); the rest keep their caps ("INT", "FGM", "PTS"). */
const BOX_LOWER = new Set(["REC", "CAR", "SACKS"]);
