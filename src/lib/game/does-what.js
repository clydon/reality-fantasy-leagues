// A moment of a rulebook's as something to ask about: "Won the Daily Challenge" is "win the Daily Challenge", so "Does Kilby win the Daily Challenge?" (docs/PLAN-story-games.md, "On every show").
// A rulebook says its moments as things that happened, each its own way, and a question that reads wrong is worse than one fewer to pick from: so whatever isn't plainly a verb, or one of the
// few other ways they're written, is null and isn't asked. And the one place a question made from a moment gets its words (askOfMoment), and a game already going has its own read the same way (askNow,
// askThen): a guess never reads as a fact, so it's "Who wins the Daily?" until it's been. Pure, and CommonJS as start-gallery is; tests/story-shapes.test.js, tests/asks-aloud.test.js.

/** The verbs that don't just take "ed" off, as moments use them. */
const BASE = {
  won: "win", lost: "lose", got: "get", had: "have", gave: "give", took: "take", went: "go", came: "come", made: "make", found: "find", left: "leave", fell: "fall", broke: "break", sat: "sit", beat: "beat",
  told: "tell", said: "say", began: "begin", became: "become", chose: "choose", ran: "run", kept: "keep", held: "hold", hid: "hide", stole: "steal", threw: "throw", fought: "fight", bought: "buy", sold: "sell",
  caught: "catch", brought: "bring", built: "build", swore: "swear", led: "lead", met: "meet", spoke: "speak", stood: "stand", quit: "quit", split: "split", hit: "hit", cut: "cut", put: "put", bid: "bid", set: "set",
  let: "let", shot: "shoot", drew: "draw", drove: "drive", flew: "fly", wore: "wear", woke: "wake", sent: "send", spent: "spend", slept: "sleep", saw: "see", did: "do", tied: "tie", lied: "lie", died: "die", named: "name", withdrew: "withdraw", undertook: "undertake", forgot: "forget", forgave: "forgive", froze: "freeze", sang: "sing", wrote: "write", shook: "shake", struck: "strike", stuck: "stick", rode: "ride", rose: "rise", drank: "drink", swam: "swim", taught: "teach",
  thought: "think", felt: "feel", heard: "hear", knew: "know", grew: "grow", blew: "blow", bit: "bite", dug: "dig", hung: "hang", hurt: "hurt", shut: "shut", burst: "burst", paid: "pay", tore: "tear", wept: "weep", fed: "feed", spun: "spin", slid: "slide",
};
/** Things done to somebody, where a moment opens on them: "Nominated for the Arena" is to get nominated. */
const DONE_TO = /^(?:nominated|sent|chosen|picked|credited|blamed|targeted|accused|saved|promoted|criticized|criticised|recruited|disqualified|dismissed|warned|banned|named|crowned|medically|put|caught|swapped|exiled|banished|robbed|kicked|replaced|eliminated|evicted|removed|selected|murdered|invited|fired|demoted|given|voted (?:out|off)(?= (?:with|at|by|in|as|on|during)\b|$))\b/i;
const DID_TO = /^(?:(?:nominated|accused|blamed|targeted|saved|robbed|swapped|sent|banished|criticized|criticised|recruited|eliminated|removed|selected|murdered|invited|picked|chosen) (?:an?|another|someone|somebody) |put (?:an?|another|someone|somebody|their) |named an? .+ as )/i;
/** Where somebody came or stood, with no verb of its own. */
const PLACE = [
  [/^(first|last|second|third|fourth|1st|2nd|3rd|4th) (in|at) /i, "come $1 $2 "],
  [/^at risk (at|in) /i, "end up at risk $1 "],
  [/^in the bottom\b/i, "end up in the bottom"],
  [/^received votes at (.+) and survived$/i, "get votes at $1 and stay"],
  [/^zero votes (at|in) /i, "get no votes $1 "],
];
const lower = (s) => (/^\p{Lu}\p{Lu}/u.test(s) ? s : s.replace(/^\p{Lu}/u, (c) => c.toLowerCase()));

/** "Won" → "win", "Searched" → "search", "Carried" → "carry", "Dropped" → "drop", "Voted" → "vote". Null for a word that isn't a verb in the past. */
function baseOf(word) {
  const w = word.toLowerCase();
  if (BASE[w]) return BASE[w];
  if (!/^[a-z]{2,}ed$/.test(w) || /^(?:need|speed|seed|bleed|feed|indeed|red)$/.test(w)) return null;
  if (/[^aeiou]ied$/.test(w)) return `${w.slice(0, -3)}y`;
  const stem = w.slice(0, -2);
  // Dropped, planned; never called, missed, buzzed.
  if (/([^aeioulsz])\1$/.test(stem)) return stem.slice(0, -1);
  // The ones whose own e went with the d: voted, used, danced, changed, survived, argued, completed, promised.
  if (/(?:[^aeiou][aiou]t|let|ret|[aeiou]s|rs|c|v|[lrdn]g|ag|ng|u|[^aeiou][aiou]r|quir|[aeiou]k(?<!ook|eak|oak|eek)|[^aeiouls]l|[aeiou]z|[^e]id|[^aeiou][aou]d|[^aeiou][ao]p|[aiu]n(?<!ain|oin|een|awn))$/.test(stem) && !/(?:it|sh|ch|ck|visit|cur|fer|ear|oot|eat|at(?<=[aeiou]at))$/.test(stem)) return `${stem}e`;
  return stem;
}

/** What a rulebook writes for whoever scores it, as somebody would say it to a friend. By the words and never by the show; and only ever another way to say the same thing: it's still that moment that settles it. */
const PLAIN = [
  [/^get (?:in|into|involved in) (?:an? )?(?:heated |verbal )?(?:argument|confrontation|altercation|dispute|row)\b/i, "argue"],
  [/^receive (?:praise|recognition|praise or recognition) from\b/i, "get praised by"],
  [/^(?:receive an? (?:reprimand or warning|warning or reprimand|reprimand)|get reprimanded) (?:from|by)\b/i, "get told off by"],
  [/^receive\b/i, "get"],
  [/ about their (?:work|service|job|performance)$/i, ""],
  [/^obtain /i, "get "],
  [/^accompany (.+?) (on|to) /i, "go with $1 $2 "],
  [/^perform an? (?:[a-z]+ )?(?:act|show|number|routine) for /i, "perform for "],
  [/^perform (an?|the) /i, "do $1 "],
  [/^undertake /i, "go on "],
  [/^participate in /i, "take part in "],
  [/^(get \w+ed) or \w+ed /i, "$1 "],
  [/^(get promoted) to a leadership (?:position|role)$/i, "$1"],
  [/^get credited with an? [a-z]+ contribution to /i, "stand out in "],
  [/^contribute to money earned in /i, "earn money in "],
  [/ a specific /i, " a "],
  [/ main suspicion\b/i, " top suspect"],
  [/ an assigned duty\b/i, " a shift"],
  [/ assigned (?=work|task|dut)/i, " "],
  [/ requiring intervention$/i, ""],
  [/ of the episode$/i, ""],
  [/ a service or operational mistake\b/i, " a mistake at work"],
  [/ targeted at Murder\b/, " targeted for murder"],
  // ("At Round Table": said with "the", as anybody does of a table, a vote or a challenge.)
  [/ (at|in) ((?:[A-Z][\w’']*(?: of)? )*(?:Table|Vote|Challenge|Competition|Ceremony|Mission|Arena|Duel))\b/g, " $1 the $2"],
  [/ up socializing with /i, " up late with "],
  [/ a charter guest\b/i, " a guest"],
  [/ charter guests\b/i, " the guests"],
  // ("Cut or burned themselves", "Denied an accusation or disputed an account": the second thing done is said as the first is.)
  [/ or (\w+) (?=(?:an?|the|it|them|themselves|their|her|his)\b)/gi, (all, v) => (baseOf(v) ? ` or ${baseOf(v)} ` : all)],
  [/^(get|have|play|use|win) (?=(?:[A-Z][a-z]+ )*Power of )/, "$1 the "],
  [/ (The|A|An|At|In|Of) (?=\S)/g, (_, w) => ` ${w.toLowerCase()} `],
  [/ medically Removed\b/, " medically removed"],
];
/** And what somebody is, which only reads after "Who" or "Is anyone": "Who's team captain?", "Who's Star Baker?". */
const BEING = [
  [/^(?:serve|act) as (?:an? |the )?/i, "be "],
  [/^win the (Star [A-Z][a-z]+)$/, "be $1"],
  [/^be late reporting for /i, "be late for "],
];
const asAFriend = (does) => PLAIN.reduce((t, [was, to]) => t.replace(was, to), does);

/**
 * What a moment asks somebody to do, after "Does Kilby": "win the Daily Challenge", "get nominated for the Arena", "come first in the Technical". Null where it can't be said so: a noun, what a
 * whole team did, or two things at once ("Received votes and survived").
 */
function doesWhat(label) {
  // (What it adds after a comma is for whoever scores it: "the highest judges' score of the night, alone or tied".)
  const l = label.replace(/\s+/g, " ").split(/, /)[0].replace(/ (?:of the night|that week|this week|that episode)$/i, "").replace(/[.\s]+$/, "").trim();
  if (!l || l.length > 70) return null;
  for (const [is, to] of PLACE) if (is.test(l)) return l.replace(is, to).replace(/^come (\S+)/, (_, x) => `come ${x.toLowerCase()}`);
  if (/ (?:and|but) /.test(l)) return null;
  if (/^was |^were /i.test(l)) {
    const rest = l.replace(/^(?:was|were) /i, "");
    return /^[a-z]+(?:ed|en|told|sent|put|caught|made|given|left)\b/i.test(rest) ? `get ${lower(rest)}` : null;
  }
  // (With somebody after it, it's them who did it: "Accused another player", "Named a player as their main suspicion".)
  if (DID_TO.test(l)) return `${baseOf(l.split(" ")[0])} ${l.split(" ").slice(1).join(" ")}`;
  if (DONE_TO.test(l)) return `get ${lower(l)}`;
  // ("Publicly accused another player": how, after what.)
  const [first, ...rest] = l.replace(/^(\w{4,}ly) (\w+ed)\b (.+)$/i, (_, how, verb, what) => `${verb} ${what}${/^directly$/i.test(how) ? "" : ` ${how.toLowerCase()}`}`).split(" ");
  const verb = baseOf(first);
  return verb && (rest.length || verb === "quit") ? [verb, ...rest].join(" ") : null;
}

/** What somebody does, after "Who": "go home" is "goes home", "win the Immunity challenge" is "wins the Immunity challenge". */
function doesNow(does) {
  const [verb, ...rest] = does.split(" ");
  const now = NOW[verb] ?? (/(?:ss|x|zz|ch|sh)$/.test(verb) ? `${verb}es` : /[^aeiou]y$/.test(verb) ? `${verb.slice(0, -1)}ies` : `${verb}s`);
  return [now, ...rest].join(" ");
}
const NOW = { be: "is", have: "has", do: "does", go: "goes" };
/** And once it's been: "goes home" is "went home", "ends up in the Gulag" is "ended up in the Gulag". */
function didThen(now) {
  const [verb, ...rest] = now.split(" ");
  const base = Object.keys(NOW).find((b) => NOW[b] === verb) ?? (/[^aeiou]ies$/.test(verb) ? `${verb.slice(0, -3)}y` : /(?:ss|x|zz|ch|sh)es$/.test(verb) ? verb.slice(0, -2) : verb.replace(/s$/, ""));
  const past = base === "be" ? "was" : Object.keys(BASE).find((w) => BASE[w] === base) ?? (/^[^aeiou]*[aeiou][bdgmnprt]$/.test(base) ? `${base}${base.slice(-1)}ed` : base.endsWith("e") ? `${base}d` : /[^aeiou]y$/.test(base) ? `${base.slice(0, -1)}ied` : `${base}ed`);
  return [past, ...rest].join(" ");
}

/** Small print of an episode: true of half of them any week, and nothing anybody would wonder about beforehand. */
const isSmallPrint = (does) => /^(?:sit out|get given|get no votes|learn of|vote (?:with|against)|share|have the lowest|(?:come|finish) (?:third|3rd|second|2nd))\b/i.test(does);

/** The same of a moment that says who does it itself, as a talk show's do: "The host breaks character" is "the host break character", after "Does". Null where it isn't plainly somebody doing something. */
function doesThat(label) {
  const l = label.replace(/\s+/g, " ").replace(/[.\s]+$/, "").trim();
  const m = /^(An?|The) ((?:[a-z][a-z-]* ){1,4}?)([a-z]{2,}[^su]s)( .+)?$/.exec(l);
  if (!m || l.length > 70 || / (?:and|but) /.test(l) || /^(?:is|has|was|does)$/.test(m[3]) || /^ (?:is|are|was|were) /.test(m[4] ?? "") || / between /.test(` ${m[2]}`)) return null;
  const verb = /[^aeiou]ies$/.test(m[3]) ? `${m[3].slice(0, -3)}y` : /(?:ss|x|zz|ch|sh)es$/.test(m[3]) ? m[3].slice(0, -2) : m[3].slice(0, -1);
  return `${m[1].toLowerCase()} ${m[2]}${verb}${m[4] ?? ""}`;
}

// ---- a question made from a moment ----

const cap = (s) => s.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
/** Doing one thing and then another ("Accused at the Round Table and survived"), or being somewhere ("Was late reporting for duty", "Among the best"): said of somebody after all, one part at a time. Null where it isn't about what somebody does. */
function partsOf(label) {
  const as = /^(As an? [^,]+), (.+)$/.exec(label.trim());
  const l = (as ? as[2] : label).replace(/\s+/g, " ").split(/, (?!alone)/)[0].split(", ")[0].replace(/[.?!\s]+$/, "").trim();
  const one = (t) => {
    const two = / (?:and|but) /.test(t);
    const is = !two && /^(?:was|were) (.+)$/i.exec(t);
    const lone = !/ /.test(t) && t && !/^(?:runner-up|finalist|winner|eliminated|murdered)$/i.test(t) ? baseOf(t) : null;
    const what = doesWhat(t), does = what ? asAFriend(what) : (is ? asAFriend(`be ${is[1]}`) : /^(?:among|on|in) /i.test(t) ? `end up ${lower(t)}` : lone);
    return does && BEING.reduce((x, [was, to]) => x.replace(was, to), does);
  };
  const whole = one(l);
  let out = whole ? [whole] : null;
  if (!out) {
    const at = / (and|but) /.exec(l);
    const [a, b] = at ? [one(l.slice(0, at.index)), l.slice(at.index + at[0].length)] : [null, ""];
    // (One we can't put into words, "lip synced for the win", is left out: the first says which one it is.)
    if (a) out = one(b) || !/^\S+(?: \S+)?ed\b/.test(b) ? [a, at[1], one(b) ?? b] : [a];
  }
  if (out && as) out[out.length - 1] += ` ${lower(as[1])}`;
  return out;
}
const baseForm = (p) => p.join(" ");
const nowForm = (p) => p.map((x, i) => (i === 0 || (i === 2 && !/^(?:an?|the|their|her|his) /i.test(x)) ? doesNow(x) : x)).join(" ").replace(/ and stay$/, " and stays").replace(/ or ([a-z]+) (?=(?:an?|the|it|them|themselves|their|her|his)\b)/g, (_, v) => ` or ${doesNow(v)} `);
/** One of something, done: "Hidden idol played", "Idol/advantage found". */
const ONE_DONE = /^(?!an? |the |each |every |no |not |zero |team |\d)\S+(?: \S+){0,3} (?:played|found|used|won|given|awarded|stolen|revealed|added|recruited)\b/i;
/** What there's no one of. */
const SOME = /^(?:money|cash|immunity|food|everyone|somebody|someone)\b/i;
/** "Who is team captain?" as anybody says it: "Who's team captain?". (Once it's been, "Who was".) */
const aloud = (ask) => ask.replace(/^Who is /, "Who's ");
/** Whether it happens, as a yes or no: "Does anyone play an idol?", "Is a hidden idol played?", "Does Kilby win the Daily?". A moment that's only a name for something is asked by its name. */
function whether(label, whom) {
  const l = label.replace(/[.?!\s]+$/, "").trim();
  const team = teamSays(l);
  if (team) return `Does a ${team.one} ${team.does}`;
  const does = ONE_DONE.test(l) && !baseOf(l.split(" ")[0]) ? null : partsOf(l);
  const who = whom || "anyone";
  if (does) return /^be /.test(does[0]) ? `Is ${who} ${nowForm(does).slice(3)}` : `Does ${who} ${baseForm(does)}`;
  const by = whom ? ` by ${whom}` : "";
  if (ONE_DONE.test(l)) return `Is ${SOME.test(l) ? "" : /^[aeiou]/i.test(l) ? "an " : "a "}${lower(l)}${by}`;
  // ("Shield prevented a murder": the thing that did it.)
  const it = /^((?:[A-Z][a-z]+ )?[A-Za-z][a-z]+) ([a-z]+ed) (?=an? |the |another )/.exec(l);
  const did = it && baseOf(it[2]);
  if (did) return `Does ${/^[aeiou]/i.test(l) ? "an" : "a"} ${lower(it[1])} ${did} ${l.slice(it[0].length)}`;
  const that = doesThat(l);
  return that ? `Does ${that}` : null;
}
/** What a whole team does, where a moment says so: "Team Gets Lost", "Tribe won the Immunity challenge". */
function teamSays(l) {
  const m = /^(Team|Tribe|Couple|Pair) ([A-Za-z]+)( .+)?$/.exec(l);
  if (!m) return null;
  const verb = m[2].toLowerCase(), past = baseOf(verb), now = !past && /s$/.test(verb) ? baseOf(didThen(verb)) : null;
  // (Written as a title, "Team Switches Detour Tasks", it's put in plain letters.)
  const rest = m[3] || "";
  return past || now ? { one: m[1].toLowerCase(), does: asAFriend(`${past || now}${past ? rest : rest.toLowerCase()}`) } : null;
}

/**
 * What's asked about a moment, in the words a friend would use, before it's been: "Who wins the Elimination?", "Who gets nominated for the Arena?", "Does anyone play an idol this episode?". `take`: who does it, who does it most or
 * first, or whether it happens at all ('happened'); `whom`: the one it's asked of; `when`: " this episode", for a yes or no. Null where the moment can't be said so.
 */
function askOfMoment(label, take, { whom = "", when = "" } = {}) {
  const l = String(label || "").replace(/[.?!\s]+$/, "").trim();
  if (!l) return null;
  if (take === "happened") {
    const asks = whether(l, whom);
    return asks && `${asks}${when}?`;
  }
  const team = teamSays(l);
  if (team && take === "who") return `Which ${team.one} ${doesNow(team.does)}?`;
  const does = partsOf(l);
  return does && aloud(`Who ${nowForm(does)}${take === "most" ? " the most" : take === "first" ? " first" : ""}?`);
}

/** One way a show sends somebody home, asked of who: "Who's banished?"; and one its rules say as done ("lost The Jungle", "last in a daily challenge") as still to come: "Who loses the Jungle?". `to`: after "likely". */
function askOfWay(word) {
  const does = DONE_TO.test(word) || !(baseOf(word.split(" ")[0]) || PLACE.some(([is]) => is.test(word))) ? null : partsOf(cap(word));
  return does && !/^(?:get|be) /.test(does[0]) ? { who: aloud(`Who ${nowForm(does)}?`), to: `to ${baseForm(does)}` } : { who: `Who's ${word}?`, to: `to be ${word}` };
}

/** Questions whose words we made from a moment, never somebody's own. */
const ours = (q) => !!q && typeof q.ask === "string" && !q.own && !!q.settle && typeof q.settle === "object" && q.settle.by === "moment";
/** Somebody its question's asked of by name, where it is: "Kristin played an idol this episode?". */
const ofOne = (q) => q.settle.who !== undefined || q.settle.about !== undefined || q.each === "person";
/**
 * A game's question as it's asked before it's been. One made before 2027 says it as done ("Who won the Elimination?", "Somebody got a clue this episode?"), and that reads as news: the words only, whatever's asked and whatever it
 * pays. What nobody's words of ours made, or what already asks, is as it is.
 */
function askNow(q) {
  const way = q && !q.own && q.settle && q.settle.take === "out" && q.settle.ways && /^Who[’']s (.+)\?$/.exec(q.ask || "");
  if (way) return askOfWay(way[1]).who;
  if (!ours(q)) return q ? q.ask : "";
  const ask = q.ask.trim(), take = q.settle.take;
  const told = /^Who does it(?: (most|first))?: (.+?)\?$/.exec(ask);
  if (told) return askOfMoment(told[2], told[1] || "who") ?? ask;
  const yes = /^Does it happen: (.+?)\?$/.exec(ask);
  if (yes) return askOfMoment(yes[1], "happened", { when: q.asked === "each" ? " this episode" : "" }) ?? ask;
  const who = /^(Who|Which \S+)(?:(’s|'s)| (?:was|were))? (.+)\?$/.exec(ask);
  if (who) {
    const done = who[2] || / (?:was|were) /.test(ask.slice(0, who[1].length + 6));
    const does = done && !DONE_TO.test(who[3]) ? null : done || DONE_TO.test(who[3]) || baseOf(who[3].split(" ")[0]) ? partsOf(cap(who[3])) : null;
    return aloud(does ? `${who[1]} ${nowForm(does)}?` : ask);
  }
  if (take !== "happened" || ask.includes(": ") || /^(?:Does|Do|Is|Are|Will|How|What|Can|Did|Was)\b/.test(ask)) return ask;
  const at = /^(.+?)(,? (?:this episode|in \S+ \d+))?\?$/.exec(ask);
  if (!at) return ask;
  const when = (at[2] || "").replace(/^,/, "");
  const some = /^Somebody(?:’s|'s)? (.+)$/.exec(at[1]);
  if (some) return askOfMoment(cap(some[1]), "happened", { when }) ?? ask;
  const [what, by] = at[1].split(/, by (?=[^,]+$)/);
  if (ofOne(q)) {
    // (Whoever it's asked of comes first, as many words as they are; then what they did.)
    const words = at[1].split(" ");
    for (let n = 1; n < Math.min(words.length, 7) && !by; n++) {
      const [name, rest] = [words.slice(0, n).join(" ").replace(/(?:’s|'s)$/, ""), cap(words.slice(n).join(" "))];
      if (DONE_TO.test(rest) || baseOf(rest.split(" ")[0])) return askOfMoment(rest, "happened", { whom: name.replace(/^(?:Each|The|One) /, (w) => w.toLowerCase()), when }) ?? ask;
    }
  }
  return askOfMoment(cap(what.replace(/^An? (?=\S+.* (?:played|found|used|won|given|awarded|stolen|revealed)\b)/, "")), "happened", { whom: by || "", when }) ?? ask;
}
/** Past the second of two: "…and survives". Only a verb we know: "idols and advantages" are two things. */
const ALSO = new Set(["survives", "stays", "misses", "is", ...Object.values(BASE).map((b) => doesNow(b))]);
/** And once the episode's been, as what happened: "Who won the Elimination?", "Did anyone play an idol in Episode 6?". */
function askThen(q) {
  const ask = askNow(q);
  if (!ours(q)) return ask;
  const who = /^(Who|Which \S+) (\S+)( .+)?\?$/.exec(ask.replace(/^Who['’]s /, "Who is "));
  if (who) return /s$/.test(who[2]) ? `${who[1]} ${didThen(`${who[2]}${who[3] || ""}`).replace(/ (and|but) (\S+)/, (all, j, w) => (ALSO.has(w) ? ` ${j} ${didThen(w)}` : all))}?` : ask;
  return ask.replace(/^Does /, "Did ").replace(/^Do /, "Did ").replace(/^Is /, "Was ").replace(/^Are /, "Were ");
}

module.exports = { baseOf, doesWhat, asAFriend, doesNow, didThen, isSmallPrint, doesThat, askOfMoment, askOfWay, askNow, askThen };
