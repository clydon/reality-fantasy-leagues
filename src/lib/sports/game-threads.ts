// Which of a subreddit's posts is a game's live thread, by its title and when it was posted. Written from what the 124 teams' subreddits
// really title theirs (read 2026-12-22: scripts/dev-test/reddit-titles.js; tests/fixtures/reddit-game-threads.json):
//   the words    "Game Thread", "GAMETHREAD", "GDT", "Game-Day Thread", "Gameday Thread", "Game Chat", "Game Day Talk", "Game 162: ..."
//   the teams    in full, by nickname ("Jets at Preds") or by code ("VGK @ ANA")
//   posted       from the start itself to a day and a half before it (r/CHIBears; r/NewYorkIslanders 13 hours, r/NOLAPelicans 24)
// Never a pre- or post-game thread, another game's, or yesterday's against the same team. Everything the app knows of these titles is
// here: the finder (src/lib/server/reddit.ts findThread) takes gameThread, and a list to choose from by hand takes liveThreads.

import { majorOf } from "./subreddits";

export type ThreadPost = { title: string; /** When it was posted (ms). */ at: number; comments: number };
/** The game: ESPN's codes for its two teams, and the names the phone has for them (read for a team NAMES doesn't have). */
export type ThreadGame = { league: string; teams: string[]; names?: string[]; startsAt: number };

const MIN = 60_000;
const HOUR = 60 * MIN;

/** What titles call each team, by ESPN's code: its nickname first, then what its fans say. No towns: a town is another club's too
 *  ("New England Revolution @ Vancouver Whitecaps", in r/canucks). */
const NAMES: Record<string, Record<string, string>> = {
  "football/nfl": {
    ARI: "Cardinals|Cards", ATL: "Falcons", BAL: "Ravens", BUF: "Bills", CAR: "Panthers", CHI: "Bears", CIN: "Bengals", CLE: "Browns",
    DAL: "Cowboys", DEN: "Broncos", DET: "Lions", GB: "Packers", HOU: "Texans", IND: "Colts", JAX: "Jaguars|Jags", KC: "Chiefs",
    LV: "Raiders", LAC: "Chargers", LAR: "Rams", MIA: "Dolphins|Fins", MIN: "Vikings|Vikes", NE: "Patriots|Pats", NO: "Saints",
    NYG: "Giants", NYJ: "Jets", PHI: "Eagles", PIT: "Steelers", SF: "49ers|Niners", SEA: "Seahawks|Hawks", TB: "Buccaneers|Bucs",
    TEN: "Titans", WSH: "Commanders",
  },
  "basketball/nba": {
    ATL: "Hawks", BOS: "Celtics|C's", BKN: "Nets", CHA: "Hornets", CHI: "Bulls", CLE: "Cavaliers|Cavs", DAL: "Mavericks|Mavs",
    DEN: "Nuggets|Nuggs", DET: "Pistons", GS: "Warriors|Dubs", HOU: "Rockets", IND: "Pacers", LAC: "Clippers|Clips", LAL: "Lakers",
    MEM: "Grizzlies|Grizz", MIA: "Heat", MIL: "Bucks", MIN: "Timberwolves|Wolves", NO: "Pelicans|Pels", NY: "Knicks", OKC: "Thunder",
    ORL: "Magic", PHI: "76ers|Sixers", PHX: "Suns", POR: "Blazers|Trailblazers", SAC: "Kings", SA: "Spurs", TOR: "Raptors|Raps",
    UTAH: "Jazz", WSH: "Wizards|Wiz",
  },
  "baseball/mlb": {
    ARI: "Diamondbacks|D-backs|Dbacks", ATL: "Braves", BAL: "Orioles|O's", BOS: "Red Sox", CHC: "Cubs", CHW: "White Sox", CIN: "Reds",
    CLE: "Guardians|Guards", COL: "Rockies", DET: "Tigers", HOU: "Astros|Stros", KC: "Royals", LAA: "Angels|Halos", LAD: "Dodgers",
    MIA: "Marlins", MIL: "Brewers", MIN: "Twins", NYM: "Mets", NYY: "Yankees|Yanks", ATH: "Athletics|A's",
    PHI: "Phillies|Phils", PIT: "Pirates|Buccos|Bucs", SD: "Padres", SF: "Giants", SEA: "Mariners|M's", STL: "Cardinals|Cards",
    TB: "Rays", TEX: "Rangers", TOR: "Blue Jays|Jays", WSH: "Nationals|Nats",
  },
  "hockey/nhl": {
    ANA: "Ducks", BOS: "Bruins|B's", BUF: "Sabres", CGY: "Flames", CAR: "Hurricanes|Canes", CHI: "Blackhawks|Hawks",
    COL: "Avalanche|Avs", CBJ: "Blue Jackets|Jackets", DAL: "Stars", DET: "Red Wings|Wings", EDM: "Oilers", FLA: "Panthers",
    LA: "Kings", MIN: "Wild", MTL: "Canadiens|Canadians|Habs", NSH: "Predators|Preds", NJ: "Devils", NYI: "Islanders|Isles",
    NYR: "Rangers", OTT: "Senators|Sens", PHI: "Flyers", PIT: "Penguins|Pens", SJ: "Sharks", SEA: "Kraken", STL: "Blues",
    TB: "Lightning|Bolts", TOR: "Maple Leafs|Leafs", UTAH: "Mammoth", VAN: "Canucks|Nucks", VGK: "Golden Knights|Knights",
    WSH: "Capitals|Caps", WPG: "Jets",
  },
};
/** A team's code as its league writes it (or as ESPN's schedule does: the Mammoth's is UTA there, UTAH in its list of teams), where NAMES has
 *  another. */
const CODES: Record<string, string> = {
  NJD: "NJ", SJS: "SJ", TBL: "TB", LAK: "LA", UTA: "UTAH", WAS: "WSH", NAS: "NSH", GSW: "GS", SAS: "SA", NOP: "NO", NYK: "NY", PHO: "PHX",
  BRK: "BKN", JAC: "JAX", CWS: "CHW", AZ: "ARI", KCR: "KC", SDP: "SD", SFG: "SF", TBR: "TB", WSN: "WSH", OAK: "ATH",
};

const namesIn = (league: string): Record<string, string> => NAMES[majorOf(league) ?? ""] ?? {};
const codeOf = (code: string, names: Record<string, string>) => (names[code] ? code : (CODES[code] ?? code));
const wordIn = (alts: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${alts})(?![\\p{L}\\p{N}])`, "iu");
const nameRes = new Map<string, [code: string, re: RegExp][]>();
const plain = (title: string) => title.replace(/[‘’]/g, "'");

/** The teams of a league a title names, by ESPN's codes: by nickname, or both by code ("VGK @ ANA": a code alone is too often a word). */
export function teamsIn(title: string, league: string): Set<string> {
  const names = namesIn(league);
  const major = majorOf(league) ?? "";
  let res = nameRes.get(major);
  if (!res) nameRes.set(major, (res = Object.entries(names).map(([code, alts]) => [code, wordIn(alts)])));
  const t = plain(title);
  const out = new Set(res.filter(([, re]) => re.test(t)).map(([code]) => code));
  for (const m of t.matchAll(/(?<![A-Za-z])([A-Z]{2,4})(?=\s*(?:@|at|vs?\.?|[-–|/])\s*([A-Z]{2,4})(?![A-Za-z]))/g)) {
    const two = [m[1], m[2]].map((c) => codeOf(c, names));
    if (two.every((c) => names[c])) two.forEach((c) => out.add(c));
  }
  return out;
}

const LIVE = /\bgame[\s-]?thread\b|\bgdt\b|\bgame[\s-]?day[\s-](?:thread|talk|chat|discussion)\b|\bgame[\s-]?chat\b|\b(?:live|in[\s-]?game)[\s-](?:game[\s-])?(?:thread|chat|discussion)\b/i;
const NOT_LIVE = /\b(?:post|pre)[\s-]?game|\bp+gt\b|\bnext[\s-]day\b|\b(?:day|morning)[\s-]after\b|\bother (?:teams|games)\b|\baround the league\b|\bredzone\b|\bgames? of the (?:day|week)\b|\b(?:AHL|ECHL|MLS)\b/i;
/** A few give a game its number and no word for a thread: "Game 162: St. Louis Cardinals (77-84) @ Milwaukee Brewers (102-59) [Sunday,
 *  September 27, 2026; 2:10 PM CT]", "ALDS Game 2 (TB leads 1-0): New York Yankees @ Tampa Bay Rays - 8:00 PM EDT". Taken only with
 *  both teams and a time of day (r/AnaheimDucks' "Game #39: Ducks vs. Golden Knights Gameday Preview" is an article). */
const NUMBERED = /^[^:]{0,24}\bgame\s*#?\d{1,3}\b[^:]{0,24}:/i;

/** A title is a live thread's: a game's while it's on, not one for before it, after it or the league's other games. */
export const isLiveThread = (title: string) => LIVE.test(title) && !NOT_LIVE.test(title);

const MONTHS = ["jan(?:uary)?", "feb(?:ruary)?", "mar(?:ch)?", "apr(?:il)?", "may", "june?", "july?", "aug(?:ust)?", "sept?(?:ember)?", "oct(?:ober)?", "nov(?:ember)?", "dec(?:ember)?"];
const MONTH = `(${MONTHS.join("|")})\\b\\.?`;
const monthOf = (w: string) => MONTHS.findIndex((m) => new RegExp(`^${m}$`, "i").test(w)) + 1;
const DATES: [RegExp, (m: RegExpMatchArray) => [month: number, day: number]][] = [
  // 12/22/2026, 9/27 (a day first, 27/9, read the other way round)
  [/(?<![\d/])(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?(?![\d/])/g, (m) => (Number(m[1]) > 12 ? [Number(m[2]), Number(m[1])] : [Number(m[1]), Number(m[2])])],
  // 2026-12-21
  [/\b20\d\d-(\d\d)-(\d\d)\b/g, (m) => [Number(m[1]), Number(m[2])]],
  // Dec 22 2026, December 21st
  [new RegExp(`\\b${MONTH}\\s+(\\d{1,2})(?!\\d)`, "gi"), (m) => [monthOf(m[1]), Number(m[2])]],
  // 22 Dec 2026
  [new RegExp(`(?<!\\d)(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}`, "gi"), (m) => [monthOf(m[2]), Number(m[1])]],
];
/** The dates a title gives, "12/22" each. */
export const datesIn = (title: string) => new Set(DATES.flatMap(([re, read]) => [...title.matchAll(re)].map(read)).filter(([m, d]) => m >= 1 && m <= 12 && d >= 1 && d <= 31).map((x) => x.join("/")));

const ZONES = { E: "America/New_York", C: "America/Chicago", M: "America/Denver", P: "America/Los_Angeles" };
type Zone = keyof typeof ZONES;
const clocks = Object.fromEntries(
  Object.entries(ZONES).map(([z, timeZone]) => [z, new Intl.DateTimeFormat("en-US", { timeZone, month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" })])
) as Record<Zone, Intl.DateTimeFormat>;
/** A moment in each zone: its date ("12/22") and its minute of the day. */
function placed(at: number): Record<Zone, { date: string; minute: number }> {
  const one = (z: Zone) => {
    const p = Object.fromEntries(clocks[z].formatToParts(at).map((x) => [x.type, Number(x.value)]));
    return { date: `${p.month}/${p.day}`, minute: p.hour * 60 + p.minute };
  };
  return { E: one("E"), C: one("C"), M: one("M"), P: one("P") };
}

/** How far a title's time is from the start, in minutes ("7:05 PM EDT", "7PM", "1800 MT"; one that names no zone read in each of the
 *  four); null when it gives none. */
function clockOff(title: string, start: ReturnType<typeof placed>): { minute: number; off: number } | null {
  const said = [
    ...[...title.matchAll(/(?<![\d:])(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\b\.?(?:\s*([ECMP])[SD]?T\b)?/gi)].map((m) => ({ minute: (Number(m[1]) % 12) * 60 + Number(m[2] ?? 0) + (/p/i.test(m[3]) ? 720 : 0), zone: m[4] })),
    ...[...title.matchAll(/(?<![\d:])([01]\d|2[0-3])([0-5]\d)\s*([ECMP])[SD]?T\b/g)].map((m) => ({ minute: Number(m[1]) * 60 + Number(m[2]), zone: m[3] })),
  ];
  const offs = said.flatMap(({ minute, zone }) =>
    (zone ? [zone.toUpperCase() as Zone] : (Object.keys(ZONES) as Zone[])).map((z) => {
      const d = Math.abs(minute - start[z].minute);
      return { minute, off: Math.min(d, 1440 - d) };
    })
  );
  return offs.sort((a, b) => a.off - b.off)[0] ?? null;
}
/** The second of a day's two games by its label: "(Game 2)", "Game 2 of 2", "Doubleheader Game 2" (never a series' "Game 2"). */
const isSecond = (title: string) => /\(\s*game\s*2\s*\)|\bgame\s*2\s*of\s*2\b|\bdouble\s?header\b.*\bgame\s*2\b/i.test(title);
/** A title's time this near the start is this game's: the second of two games starts a few hours after the first, and a schedule's
 *  time for it is often off by half an hour. */
const SAME_GAME = 75;

/**
 * Whether a post could be this game's thread: 0 no, 2 yes, 1 only if nothing else is (its date is another day's, but it went up within
 * four hours of the start: a date typed wrong). Its title is a live thread's and names our teams: both, or one and no other team of
 * the league. It was posted by two hours after the start and, when its title has the game's own day (either coast's), up to three days
 * before. Without a date, near enough to the start that it can't be yesterday's: 17 hours (r/NYYankees posts at 5 AM for a night game;
 * last night's was up 18 hours before this afternoon's), or in football, a week between a team's games, three days.
 */
export function threadFit(p: ThreadPost, game: ThreadGame): 0 | 1 | 2 {
  const numbered = !LIVE.test(p.title) && NUMBERED.test(p.title);
  if (NOT_LIVE.test(p.title) || !(numbered || LIVE.test(p.title))) return 0;
  if (p.at > game.startsAt + 2 * HOUR || p.at < game.startsAt - 72 * HOUR) return 0;
  const known = namesIn(game.league);
  const codes = game.teams.map((t) => codeOf(t.toUpperCase(), known));
  const named = teamsIn(p.title, game.league);
  const ours = codes.filter((c) => (known[c] ? named.has(c) : (game.names ?? []).some((n) => n.length > 1 && wordIn(n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(plain(p.title)))));
  if (!ours.length || (ours.length < codes.length && [...named].some((c) => !codes.includes(c)))) return 0;
  const start = placed(game.startsAt);
  if (numbered && (ours.length < 2 || !clockOff(p.title, start))) return 0;
  const dates = datesIn(p.title);
  if (dates.has(start.E.date) || dates.has(start.P.date)) return 2;
  const hours = dates.size ? 4 : game.league.startsWith("football/") ? 72 : 17;
  return p.at < game.startsAt - hours * HOUR ? 0 : dates.size ? 1 : 2;
}

/**
 * The game's live thread among a subreddit's posts, or null. When two could be it: a doubleheader's are told apart by the time in the
 * title, then by "Game 2"; one hardly anyone's in (a fan's empty copy) is out; then of two posted hours apart, the later is the game's
 * own (the other is the day's "GDT", or the first game's), and of two posted together, the one more people are commenting in. `sure`
 * is false when it was one of two: worth another look soon.
 */
export function gameThread<P extends ThreadPost>(posts: P[], game: ThreadGame): { post: P; sure: boolean } | null {
  const start = placed(game.startsAt);
  const fits = posts.map((post) => ({ post, fit: threadFit(post, game) })).filter((x) => x.fit);
  const all = fits.filter((x) => x.fit === 2 || !fits.some((y) => y.fit === 2)).map(({ post }) => ({ post, clock: clockOff(post.title, start), second: isSecond(post.title) }));
  // Another time in the title is the day's other game (when anything else could be ours).
  const onTime = all.filter((x) => !x.clock || x.clock.off <= SAME_GAME);
  let left = onTime.length ? onTime : all;
  // "Game 2" beside one that isn't: the first game when the first's own time is the start, else the second.
  const first = left.filter((x) => !x.second);
  if (first.length && first.length < left.length) left = first.some((x) => x.clock && x.clock.off <= SAME_GAME) ? first : left.filter((x) => x.second);
  const most = Math.max(...left.map((x) => x.post.comments));
  left = left.filter((x) => x.post.comments >= most / 10);
  // The later: posted last before the start, or first after it.
  const away = (x: (typeof left)[number]) => (x.post.at <= game.startsAt ? game.startsAt - x.post.at : 24 * HOUR + x.post.at - game.startsAt);
  const nearest = Math.min(...left.map(away));
  const best = left.filter((x) => away(x) - nearest < 3 * HOUR).sort((x, y) => y.post.comments - x.post.comments || away(x) - away(y))[0];
  return best ? { post: best.post, sure: left.length === 1 } : null;
}

const PREGAME = /\bpre[\s-]?game\b/i;
/** A thread somebody who hasn't seen it mustn't open, or that isn't people talking: leaks, guesses, bets and polls. */
export const UNFIT = /(?<!un)(?<!\bno )(?<!\bnon[- ])spoil(?!ers?[- ]free)|(?<!\bno )\bleak|\bpredict|\bboot\b|\bedgic\b|\b(?:power )?rankings?\b|\bbett?(?:s|ing)?\b|\bodds\b|\bparlays?\b|\bdraft\b|\bfantasy\b|\bpolls?\b|\bvot(?:e|ing)\b|\bsurvey\b|\bcasting\b/i;
/** The thread a subreddit puts up for the hours before this game ("Pregame Thread", "Pre-Game Discussion"), by the live one's own rules but for its words (note 1200). */
export function pregameThread<P extends ThreadPost>(posts: P[], game: ThreadGame): P | null {
  const as = posts
    .filter((p) => PREGAME.test(p.title) && /\b(?:thread|talk|chat|discussion)\b/i.test(p.title) && !UNFIT.test(p.title) && p.at < game.startsAt)
    .map((of) => ({ title: `Game Thread: ${of.title.replace(PREGAME, " ").replace(/\bgame[\s-]?thread\b/gi, " ")}`, at: of.at, comments: of.comments, of }));
  return gameThread(as, game)?.post.of ?? null;
}

/** A subreddit's likely live threads for a game (or an episode: `also`, a show's own test of a title), the busiest first: for someone
 *  choosing one by hand when the finder has none, or the wrong one. Whoever it names, posted about when this one's would be and not
 *  dated another day. */
export function liveThreads<P extends ThreadPost>(posts: P[], startsAt: number, also: (title: string) => boolean = () => false): P[] {
  const start = placed(startsAt);
  const today = (title: string) => ((d) => !d.size || d.has(start.E.date) || d.has(start.P.date))(datesIn(title));
  return posts.filter((p) => (LIVE.test(p.title) || also(p.title)) && !NOT_LIVE.test(p.title) && p.at >= startsAt - 36 * HOUR && p.at <= startsAt + 2 * HOUR && today(p.title)).sort((a, b) => b.comments - a.comments);
}

/** What Reddit's search is asked: a live thread's words; then, when nothing's found, the titles naming both teams (r/Cardinals' "Game 162:
 *  ..." has no word for a thread; asked apart, since a busy subreddit's news of a game would bury its thread). */
export function threadQueries(game: ThreadGame): [words: string, both: string | null] {
  const known = namesIn(game.league);
  const both = game.teams.map((t) => known[codeOf(t.toUpperCase(), known)]?.split("|")[0]).filter((n): n is string => !!n);
  return [
    'title:("game thread" OR gamethread OR gdt OR "game day thread" OR "gameday thread" OR "game day talk" OR "game chat" OR "live thread")',
    both.length === 2 ? both.map((n) => `title:"${n}"`).join(" AND ") : null,
  ];
}
