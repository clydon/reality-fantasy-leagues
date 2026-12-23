// The four leagues, as the page has a show: a name, a light, what scores, what always happens and what a couch says. Nobody's named, and no result: a season's
// always on somewhere. Which goes first is seasons.js's, the letters are marks.js's.
//
// pair: the two that meet on the page · eight: the bracket's · tiles: the ones on the wall
export const LEAGUES = {
  nfl: {
    key: "nfl", name: "NFL Sundays", short: "NFL", lines: ["NFL", "Sundays"], pair: ["BUF", "DEN"], eight: ["BUF", "KC", "DET", "GB", "BAL", "SF", "PHI", "DEN"], tiles: ["KC", "SF", "GB", "CHI"], days: ["Sun", "Mon", "Wed"],
    art: { far: "a/night-football.webp", wide: "a/night-football.webp" }, look: { c: "#2f7d3a", deep: "#06120c", glow: "#d9f27a" },
    score: [["+6", "A touchdown"], ["+3", "A field goal from way back"], ["+2", "A sack"], ["+1", "Every ten yards"], ["−2", "Throws it to the other team"]],
    bingo: ["A flag on the play", "Two-minute warning", "It hits the post", "A coach yells", "Fourth and one", "A trick play", "Under review", "Snow, somehow", "Overtime"],
    say: ["Pick one team a week, never the same one twice. Lose and you’re out", "One and done", "One team a week · never twice"],
    chat: [["dev", 6, "go for it. GO FOR IT"], ["r", 14, "that was a catch in every other century"], ["maya", 27, "why is he throwing"], ["riley", 38, "RUN. RUN RUN RUN"], ["r", 39, "I have woken the baby"], ["dev", 55, "best sport on earth"]],
  },
  nba: {
    key: "nba", name: "NBA Nights", short: "NBA", lines: ["NBA", "Nights"], pair: ["BOS", "PHX"], eight: ["BOS", "OKC", "MIA", "DEN", "CLE", "MIL", "TOR", "PHX"], tiles: ["OKC", "TOR", "MIL", "CLE"], days: ["Tue", "Wed", "Fri"], art: {}, look: { c: "#b5611f", deep: "#180b05", glow: "#ffc27a" },
    score: [["+5", "A triple-double"], ["+3", "A shot from the logo"], ["+2", "A steal"], ["+2", "A block into row five"], ["−1", "Gives it away"]],
    bingo: ["A poster dunk", "From the logo", "A technical", "An ankle, broken", "A challenge", "The bench goes wild", "A buzzer-beater", "Free throws, missed", "Overtime"],
    say: ["Five players each. Best night of the week counts, the rest don’t", "Best night", "Pick five · only your best night counts"],
    chat: [["riley", 5, "from THERE?"], ["r", 13, "he’s heating up. somebody stop him"], ["dev", 24, "foul. foul! FOUL"], ["maya", 36, "I can’t look"], ["r", 37, "off the glass. off the GLASS"], ["riley", 47, "goodnight. what a game"]],
  },
  nhl: {
    key: "nhl", name: "NHL Nights", short: "NHL", lines: ["NHL", "Nights"], pair: ["MTL", "BOS"], eight: ["MTL", "TOR", "EDM", "VAN", "PIT", "DET", "DAL", "BOS"], tiles: ["EDM", "DAL", "DET", "VAN"], days: ["Tue", "Thu", "Sat"], art: {}, look: { c: "#2f7fb0", deep: "#05131d", glow: "#c9f0ff" },
    score: [["+5", "A hat trick"], ["+3", "A goal"], ["+2", "The pass before it"], ["+1", "A big save"], ["−2", "Two minutes in the box"]],
    bingo: ["Gloves off", "Off the post", "A hat on the ice", "An empty net", "A power play", "A tooth, gone", "The puck’s in the crowd", "A save with his face", "Overtime"],
    say: ["One goalie each. Every goal he lets in, you do a push-up", "Push-ups", "A goalie each · you pay for his goals"],
    chat: [["maya", 7, "SHOOT IT"], ["r", 15, "the post. the POST"], ["dev", 26, "pull the goalie, you cowards"], ["riley", 38, "how did he save that"], ["r", 39, "with his face. he saved it with his face"], ["maya", 52, "I’ve lost my voice"]],
  },
  mlb: {
    key: "mlb", name: "MLB Nights", short: "MLB", lines: ["MLB", "Nights"], pair: ["SEA", "ATL"], eight: ["SEA", "HOU", "PHI", "TOR", "SD", "CLE", "DET", "ATL"], tiles: ["TOR", "SD", "PHI", "HOU"], days: ["Mon", "Wed", "Fri"], art: {}, look: { c: "#2b7a57", deep: "#06140f", glow: "#ffe3a8" },
    score: [["+4", "A home run"], ["+3", "Steals home"], ["+2", "A strikeout"], ["+1", "Gets on base"], ["−1", "Swings at that"]],
    bingo: ["A bat flip", "Seventh-inning stretch", "A foul into the nachos", "The manager’s out there", "Bases loaded", "A diving catch", "A long talk at the mound", "Rain delay", "Extra innings"],
    say: ["Pick one player a day to get a hit. How long can you go?", "The streak", "One hitter a day · don’t miss"],
    chat: [["dev", 8, "he’s stealing. he’s STEALING"], ["r", 17, "that ball has left the state"], ["riley", 29, "bunt?? now??"], ["maya", 41, "bases loaded, I feel sick"], ["r", 42, "full count. of course it is"], ["dev", 58, "BACK. BACK. GONE"]],
  },
};
for (const l of Object.values(LEAGUES)) Object.assign(l, { kind: "sport", league: l.key, who: "players", one: "player", ask: "Who wins?", gone: "The upset" });

/** What people type for one. */
export const SPOKEN = { football: "nfl", nfl: "nfl", "american football": "nfl", "sunday night football": "nfl", "monday night football": "nfl", "super bowl": "nfl", basketball: "nba", nba: "nba", baseball: "mlb", mlb: "mlb", "world series": "mlb", hockey: "nhl", nhl: "nhl", "ice hockey": "nhl", "stanley cup": "nhl" };
