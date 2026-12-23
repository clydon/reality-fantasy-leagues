// Each team's subreddit, by its league and ESPN's abbreviation (docs/PLAN-live-view.md slice 3; BACKLOG 277): where its game-day
// thread is ("Game Thread: Broncos at Steelers"). Almost every team's subreddit runs one. The NFL, NBA, MLB and NHL first; a league
// or team not here has no thread (the live view says nothing of Reddit), and a name that's wrong finds no thread the same way.
// Facts about public subreddits, not anyone's data; correct one here when its thread isn't found.

const NFL: Record<string, string> = {
  ARI: "azcardinals", ATL: "falcons", BAL: "ravens", BUF: "buffalobills", CAR: "panthers", CHI: "CHIBears", CIN: "bengals",
  CLE: "Browns", DAL: "cowboys", DEN: "DenverBroncos", DET: "detroitlions", GB: "GreenBayPackers", HOU: "Texans", IND: "Colts",
  JAX: "Jaguars", KC: "KansasCityChiefs", LV: "raiders", LAC: "Chargers", LAR: "LosAngelesRams", MIA: "miamidolphins",
  MIN: "minnesotavikings", NE: "Patriots", NO: "Saints", NYG: "NYGiants", NYJ: "nyjets", PHI: "eagles", PIT: "steelers",
  SF: "49ers", SEA: "Seahawks", TB: "buccaneers", TEN: "Tennesseetitans", WSH: "Commanders",
};
const NBA: Record<string, string> = {
  ATL: "AtlantaHawks", BOS: "bostonceltics", BKN: "GoNets", CHA: "CharlotteHornets", CHI: "chicagobulls", CLE: "clevelandcavs",
  DAL: "Mavericks", DEN: "denvernuggets", DET: "DetroitPistons", GS: "warriors", HOU: "rockets", IND: "pacers", LAC: "LAClippers",
  LAL: "lakers", MEM: "memphisgrizzlies", MIA: "heat", MIL: "MkeBucks", MIN: "timberwolves", NO: "NOLAPelicans", NY: "NYKnicks",
  OKC: "Thunder", ORL: "OrlandoMagic", PHI: "sixers", PHX: "suns", POR: "ripcity", SAC: "kings", SA: "NBASpurs",
  TOR: "torontoraptors", UTAH: "UtahJazz", WSH: "washingtonwizards",
};
const MLB: Record<string, string> = {
  ARI: "azdiamondbacks", ATL: "Braves", BAL: "orioles", BOS: "redsox", CHC: "CHICubs", CHW: "whitesox", CIN: "Reds",
  CLE: "ClevelandGuardians", COL: "ColoradoRockies", DET: "motorcitykitties", HOU: "Astros", KC: "KCRoyals", LAA: "angelsbaseball",
  LAD: "Dodgers", MIA: "MiamiMarlins", MIL: "Brewers", MIN: "minnesotatwins", NYM: "NewYorkMets", NYY: "NYYankees", ATH: "athletics",
  OAK: "athletics", PHI: "phillies", PIT: "buccos", SD: "Padres", SF: "SFGiants", SEA: "Mariners", STL: "Cardinals",
  TB: "tampabayrays", TEX: "TexasRangers", TOR: "Torontobluejays", WSH: "Nationals",
};
const NHL: Record<string, string> = {
  ANA: "AnaheimDucks", BOS: "BostonBruins", BUF: "sabres", CGY: "CalgaryFlames", CAR: "canes", CHI: "hawks", COL: "ColoradoAvalanche",
  CBJ: "BlueJackets", DAL: "DallasStars", DET: "DetroitRedWings", EDM: "EdmontonOilers", FLA: "FloridaPanthers", LA: "losangeleskings",
  MIN: "wildhockey", MTL: "Habs", NSH: "Predators", NJ: "devils", NYI: "NewYorkIslanders", NYR: "rangers", OTT: "OttawaSenators",
  PHI: "Flyers", PIT: "penguins", SJ: "SanJoseSharks", SEA: "SeattleKraken", STL: "stlouisblues", TB: "TampaBayLightning",
  TOR: "leafs", UTA: "Utah_Hockey", UTAH: "Utah_Hockey", VAN: "canucks", VGK: "goldenknights", WSH: "caps", WPG: "winnipegjets",
};
const BY_LEAGUE: Record<string, Record<string, string>> = { "football/nfl": NFL, "basketball/nba": NBA, "baseball/mlb": MLB, "hockey/nhl": NHL };

/** The league here whose teams these are: itself, or for a check's stand-in ("football/zt-…") its sport's major league; else null. */
export function majorOf(league: string): string | null {
  const [sport, name] = league.split("/");
  return Object.keys(BY_LEAGUE).find((l) => (name?.startsWith("zt-") ? l.startsWith(`${sport}/`) : l === league)) ?? null;
}

/** A team's subreddit (no "r/"), or null. */
export function subredditOf(league: string, abbreviation: string | null | undefined): string | null {
  const major = majorOf(league);
  return (major && abbreviation && BY_LEAGUE[major][abbreviation.toUpperCase()]) || null;
}
