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
    if ((def.short === "REC" && def.group !== "receiving") || def.short === "NO" || def.short === "2PT") return short(def.noun, n);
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
      // A game's bracket (a team defense's "game allowing 14 to 20"): what it is, never "1 game".
      const bracket = def && n === 1 ? /^game (.+)$/.exec(def.noun) : null;
      return bracket ? bracket[1] : `${n} ${def ? box(def, n) : x.key}`;
    })
    .join(" · ");
}

/** A box score's prefix for a group's yards and touchdowns ("pass yds", "rush TD", "rec yds"). */
const BOX_GROUP: Record<string, string> = { passing: "pass", rushing: "rush", receiving: "rec" };
/** Box-score words said in lower case ("6 rec", "14 car"); the rest keep their caps ("INT", "FGM", "PTS"). */
const BOX_LOWER = new Set(["REC", "CAR", "SACKS"]);
