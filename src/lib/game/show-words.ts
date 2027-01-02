// What a show calls things (db/migrations/0142): one of its episodes (shows.episode_term: "Episode", a baseball series'
// "Game", F1's "Race") and one of its people (shows.castaway_term: "Castaway", "Player", "Driver"). The show's tabs and every
// "Episode 4" its screens say read them through showWords, so a sport reads as games and players, not episodes and a cast.
//
// An award show is one night, once a year: nothing about it is an episode, a finale, a premiere or a season. Its word is "Show" (ONE_NIGHT), and its one is "the show", never numbered: epName says it, and
// epTitle where it starts a line (useSay on a screen with no show to hand: src/new/show/say.tsx). Name a night any other way and it says "Episode 1".

export interface ShowWords {
  /** "Episode", "Game", "Race". */
  episode: string;
  episodes: string;
  /** Before a number where room is short: "Ep 4", but "Game 4" (only Episode has a short form people know). */
  ep: string;
  /** "Castaway", "Player", "Cast member". */
  person: string;
  people: string;
  /** The people tab: "Castaways", "Players", else "Cast" when the word won't fit a tab. */
  peopleTab: string;
  /** The episodes tab: "Episodes", "Races", else "Schedule" (when the word is long, or would read as the Games tab). */
  episodesTab: string;
  /** A team's season: each game's name by episode (epName); absent for a show. */
  names?: Record<number, GameLabel> | null;
}

/** An award show's word for its one night (shows.episode_term, add-show.ts termsOf). */
export const ONE_NIGHT = "Show";
/** Whether it's one of those. */
export const isOneNight = (words: { episode: string } | null | undefined): boolean => words?.episode === ONE_NIGHT;
/** How far somebody is in one: there's no number to it. `now`: they're watching it this minute. */
export const nightWords = (seen: number, now = false): string => (now ? "Watching now" : seen > 0 ? "Seen it" : "Hasn’t seen it");

/** A sport's game by what it is (server sports/game-names.ts): "Week 11 at Bengals", "at Bengals", "@CIN". */
export interface GameLabel {
  long: string;
  short: string;
  tag: string;
  /** A narrow column's (a season grid's): the opponent from the team's side, "KC", "@CIN". */
  col?: string;
  /** The two teams' ids, away then home (or the season's team first when neither is home): their pictures (game-art.ts). */
  sides?: string[];
  /** An award show's night: the show's own name, which a game on it is called after ("Predictions · The Lantern Awards"). */
  of?: string;
}

/** An award show's one night, among the names (server sports/game-names.ts): so whatever says an episode by its name says "the show", whether or not it was told the show's word. */
export const nightLabel = (show: string): GameLabel => ({ long: "the show", short: "the show", tag: "the show", col: ONE_NIGHT, of: show });
/** What a game on one episode alone is named after: its game ("Week 11 at Bengals"), or the award show itself. */
export const namedAfter = (g: GameLabel | null | undefined): string | null => g?.of ?? g?.long ?? null;

// The kind words a tournament's name ends in, which its tag leaves out ("Cedar Ridge Invitational" is "Cedar Ridge"): never "Open"
// ("US Open" is no "US").
const EVENT_KIND = /\s+(Championship|Invitational|Classic|Tournament|Masters Tournament)$/i;

/**
 * An event of a field or a draw (a golf tournament, a tennis major: no teams) by its own name (lane 6 part 25), never "Game 3": `long`
 * and `short` its name, `tag` without its kind word ("Cedar Ridge", "TOUR"), `col` a narrow column's (its words' initials, "CR", or
 * the one word whole up to five letters, "TOUR", else its first three, "LAK").
 */
export function eventLabel(name: string): GameLabel {
  const full = name.replace(/\s+/g, " ").trim();
  const tag = full.replace(EVENT_KIND, "").trim() || full;
  const words = tag.split(" ").filter((w) => /[A-Za-z0-9]/.test(w));
  const col = words.length > 1 ? words.map((w) => w[0].toUpperCase()).join("").slice(0, 4) : tag.length <= 5 ? tag : tag.slice(0, 3).toUpperCase();
  return { long: full, short: full, tag, col };
}

/**
 * An episode as people name it: a team's game by its opponent ("Week 11 at Bengals"; `short` "at Bengals", `tag` "@CIN"), else the
 * show's word and its number ("Episode 4", "Ep 4"). Never "Game 10" for a game that has a name (docs/design-round/props-table-spec.md).
 */
export function epName(words: { episode: string; ep?: string; names?: Record<number, GameLabel> | null }, n: number, form: "long" | "short" | "tag" | "col" | "narrow" = "long"): string {
  if (isOneNight(words) && n === 1) return form === "col" || form === "narrow" ? ONE_NIGHT : "the show";
  const g = words.names?.[n];
  if (form === "col") return g?.col ?? String(n);
  // A narrow cell that said "Ep 4" (a week strip, a chart's axis): the opponent for a team's game, else "Ep 4" as it was.
  if (form === "narrow") return g?.col ?? `${words.ep ?? epShort(words.episode)} ${n}`;
  if (g) return g[form];
  // A tag or a short name in full where its short form is one letter (a sport's "G"): the narrow cell keeps "G 4", a chip says
  // "Game 1" (the live test, 2026-12-20: a sport's draft tagged "G 1"; the hub's plate read it in full already).
  const unit = words.ep ?? epShort(words.episode);
  return form === "long" ? `${words.episode} ${n}` : `${unit.length > 1 ? unit : words.episode} ${n}`;
}

/** The same where it starts a line or stands alone: "The show". */
export const epTitle = (...a: Parameters<typeof epName>): string => startsWell(epName(...a));
/** A line of ours that may open on a night's name: "The show aired", "Tonight · The show". Everything else as it was. */
export const startsWell = (text: string): string => text.replace(/(^|[.!?] |· )the show\b/g, "$1The show");

/**
 * Some of a show's episodes, so that one that isn't among them is never said: "Episode 4", "Episodes 11 and 12", "Episodes 7–11", "Episodes 8, 11 and 12",
 * "Episodes 1–4, 8 and 11–12"; in more pieces than three, how many ("6 episodes").
 */
export function epList(words: { episode: string; episodes: string; ep?: string; names?: Record<number, GameLabel> | null }, ns: number[]): string {
  const xs = [...new Set(ns)].sort((a, b) => a - b);
  if (xs.length < 2) return xs.length ? epName(words, xs[0]) : words.episodes;
  const runs: number[][] = [];
  for (const n of xs) {
    const last = runs.at(-1);
    if (last && last.at(-1) === n - 1) last.push(n);
    else runs.push([n]);
  }
  const said = (n: number) => (words.names ? epName(words, n, "short") : String(n));
  const run = (r: number[]) => (r.length === 1 ? said(r[0]) : `${said(r[0])}${words.names ? " to " : "–"}${said(r.at(-1)!)}`);
  const pieces = xs.length <= 3 && !(xs.length === 3 && runs.length === 1) ? xs.map(said) : runs.map(run);
  if (isOneNight(words)) return pieces[0];
  if (pieces.length > 3) return epCount(words.episode, xs.length);
  const list = pieces.length === 1 ? pieces[0] : `${pieces.slice(0, -1).join(", ")} and ${pieces.at(-1)}`;
  return words.names ? list : `${words.episodes} ${list}`;
}

/** A sentence with an episode's number kept beside its word, and an hour beside its AM or PM, so neither starts a line alone ("after you reveal Ep" / "13"):
 *  for where it's drawn, never for what's compared. */
export const unbroken = (words: string): string => words.replace(/\b(Eps?|Episodes?|Weeks?|Games?|Legs?|Nights?|Days?|Rounds?) (?=\d)/g, "$1\u00a0").replace(/(\d) (?=[AP]M\b)/g, "$1\u00a0");

const TAB_ROOM = 11;
// A sport's episodes, as a tab, are its schedule (a slate's weeks, days or rounds: BACKLOG 382; a team's games, the Games tab's twin).
const CALENDAR = new Set(["Games", "Weeks", "Days", "Rounds"]);
// A word for the whole group, not one person (The Traitors' "Cast"): its people are the word, one of them a "Cast member".
const COLLECTIVE = /^(cast|crew)$/i;
// Already plural ("Contestants"): leave it. "-ss/-us/-is" endings are singulars (Class, Bus, Iris).
const LOOKS_PLURAL = /[^sciux]s$/i;

// Words a listing numbers that say when, not what ("Week 3: Bills at Jets", "Night 2", "Part 1"): never a show's word for one.
const NOT_A_WORD = new Set(["Episode", "Ep", "Part", "Chapter", "Night", "Day", "Week", "Show", "Season", "Volume", "Vol", "No"]);

const cap = (w: string) => (w ? w[0].toUpperCase() + w.slice(1) : w);

/** "Game" -> "Games", "Celebrity" -> "Celebrities", "Cast member" -> "Cast members", "Contestants" stays. */
export function pluralWord(word: string): string {
  if (!word || LOOKS_PLURAL.test(word)) return word;
  if (/(s|x|z|ch|sh)$/i.test(word)) return `${word}es`;
  if (/[^aeiou]y$/i.test(word)) return `${word.slice(0, -1)}ies`;
  return `${word}s`;
}

/** So many of a show's episodes, in its own word: "13 episodes", "1 race". */
export const epCount = (episode: string, n: number): string => `${n} ${(n === 1 ? episode : pluralWord(episode)).toLowerCase()}`;

/** A season with every episode out, said of its episodes wherever it's said: "all 13 episodes are out". "All 13 out", on Survivor, is everybody gone home. */
export const allOutWords = (episode: string, n: number): string => (n === 1 ? (isOneNight({ episode }) ? "it’s been on" : `${epCount(episode, n)} out`) : `all ${epCount(episode, n)} are out`);

/** `people`: the show's own word for many of them, when the desk set one (shows.castaway_plural, 0429: "People" for "Person"). */
/** An episode word as a strip or a tag says it, short (U1's sports slice: the strip's unit is the world's, "Wk", "G", "Ep"): the
 *  usual shortenings, else the word itself (never two letters cut off it: "Game" was "Ga"). */
export function epShort(episode: string): string {
  const SHORT: Record<string, string> = { Episode: "Ep", Week: "Wk", Game: "G", Round: "Rd", Matchday: "MD", Gameweek: "GW", Race: "Race", Day: "Day", Night: "Night" };
  return SHORT[episode] ?? episode;
}

/** Whoever you pick, as yours: "your team"; on a show whose people are teams already (The Amazing Race), "your teams", never a team of teams. */
export const yourTeam = (words: Pick<ShowWords, "people">): "team" | "teams" => (/^teams$/i.test(words.people) ? "teams" : "team");

/** An engine's words (its "Episode", the default when it isn't told the show's) in the show's own ("Game 3", "Weeks 1–4"). */
export function inShowWords(text: string, words: Pick<ShowWords, "episode" | "episodes"> & { names?: Record<number, GameLabel> | null }): string {
  if (isOneNight(words))
    return startsWell(
      text
        // A game's life on one night: it starts with the show, and has no finale of its own.
        // (What else there is to say of it says more: that it starts with the show is no news, and isn't so once it's begun.)
        .replace(/^Starts (?:(?:Episode|Ep|Show) 1|the show) · (.)/, (_, c: string) => c.toUpperCase())
        .replace(/\bStarts (?:(?:Episode|Ep|Show) 1|the show)\b/g, "Starts with the show")
        .replace(/^Ended (?:Episode|Ep|Show) 1 · (.)/, (_, c: string) => c.toUpperCase())
        .replace(/^Finale next$/, "The show's next")
        .replace(/^Finale(?: next)? · (.)/, (_, c: string) => c.toUpperCase())
        .replace(/\b(?:Episode|episode|Ep|Show) 1\b/g, "the show")
        // "5 questions an episode" is 5 questions; "what happens in an episode" is in the show.
        .replace(/\b(in|of|on|for|before|after|during|about|until|till) (?:each|every|an|any) episode\b/g, "$1 the show")
        .replace(/(\w) (?:an|each|every) episode\b/g, "$1")
        .replace(/\b(?:[Ee]ach|[Ee]very|[Tt]his|[Aa]n|[Tt]he next|[Tt]he last|[Tt]he) episode\b/g, "the show")
        .replace(/\b[Tt]he (?:season )?(?:finale|premiere)\b/g, "the show")
        .replace(/\bEpisode\b/g, ONE_NIGHT)
        .replace(/\bepisode\b/g, "show")
        .replace(/\b([Ee])pisodes\b/g, (_, e: string) => (e === "E" ? "Shows" : "shows"))
    );
  const said = words.episode === "Episode" ? text : text.replace(/\bEpisodes\b/g, words.episodes).replace(/\bEpisode\b/g, words.episode).replace(/\bepisodes\b/g, words.episodes.toLowerCase()).replace(/\bepisode\b/g, words.episode.toLowerCase());
  // Lane 6 part 27: an event of a field or a draw by its own name ("US Open", never "Tournament 1"), as part 25's grid and race say it.
  // An event's label has no sides (eventLabel); a team's game ("Week 11 at Bengals") keeps its number where the engine says one.
  const names = words.names;
  if (!names) return said;
  return said.replace(new RegExp(`\\b${words.episode} (\\d+)\\b`, "g"), (whole, n: string) => {
    const g = names[Number(n)];
    return g && !g.sides && g.long === g.short ? g.long : whole;
  });
}

export function showWords(terms: { castaway?: string | null; people?: string | null; episode?: string | null } | null | undefined, names?: Record<number, GameLabel> | null): ShowWords {
  const episode = cap((terms?.episode ?? "").trim()) || "Episode";
  const said = cap((terms?.castaway ?? "").trim()) || "Cast member";
  const person = COLLECTIVE.test(said) ? `${said} member` : said;
  const episodes = pluralWord(episode);
  const own = cap((terms?.people ?? "").trim());
  const people = own || (COLLECTIVE.test(said) ? said : pluralWord(person));
  return {
    episode,
    episodes,
    ep: epShort(episode),
    person,
    people,
    peopleTab: people.length <= TAB_ROOM ? people : "Cast",
    episodesTab: episodes.length <= TAB_ROOM && !CALENDAR.has(episodes) ? episodes : "Schedule",
    ...(names && Object.keys(names).length ? { names } : {}),
  };
}

/**
 * A sport's word for one of its episodes from its listing's titles ("Game 4: Brewers at Rays" -> "Game"): the word most titled
 * episodes start with before a number, when it's more than half of them (never one that says when: "Week 3"); else null.
 */
export function episodeWordFromTitles(titles: (string | null | undefined)[]): string | null {
  const counts = new Map<string, number>();
  let titled = 0;
  for (const t of titles) {
    if (!t) continue;
    titled++;
    const m = /^([A-Za-z]+) \d+/.exec(t.trim());
    const w = m ? cap(m[1].toLowerCase()) : null;
    if (w && !NOT_A_WORD.has(w)) counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  const [best] = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  return best && best[1] * 2 > titled ? best[0] : null;
}
