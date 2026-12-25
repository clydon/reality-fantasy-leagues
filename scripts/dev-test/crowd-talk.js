// Dev-only: what a crowd watching a football game types, written here and by nobody real: about the play that's just been, the two teams, or nothing much.
//   say({ sides: [{ short }, …], play, by: its team's side, man, mine: the side they're for })  ->  a line
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
const ANY = [
  "here we go", "no way", "who has the over", "I'm so far behind", "hold on my stream is frozen", "ok", "lol", "one more drive", "I need a snack", "is anybody else's feed behind", "this crowd is loud", "love this game",
  "first time in one of these, this is fun", "how do you get more points", "I put 40 on that one like an idiot", "20 on every question, that's the way", "why did I tap no", "good call whoever had that", "up to 260!!", "I'm in last lol",
  "same, I had no", "told my wife one quarter, it's been three", "these commercials are killing me", "how many timeouts do they have", "that wind looks rough", "anyone watching with kids", "my dog slept through all of it", "merry christmas everybody",
  "I picked him in pick a few and he hasn't touched the ball", "who took the squares with 0 and 7", "I have 3 and 8, worst square there is", "is it snowing there?", "just got here, what did I miss", "back", "gotta go put the baby down, somebody win for me",
];
const TEAM = [
  "{us} by 10, easy", "come on {us}", "let's go {us}!!", "{them} can't stop anybody", "I never trust {us} with a lead", "{them} fans are too quiet in here", "why are {us} running on second and long again", "{us} need a stop here", "our line is getting beat every snap",
  "that's the best {us} have looked all year", "{them} look tired", "I've seen {us} lose this exact game", "somebody cover the tight end please", "is anyone else a {us} fan in here", "{them} have no answer for that",
];
const PLAY = {
  gain: ["{man} again", "nobody touched {man}", "{n} yards, too easy", "give {man} the ball every time", "great block on that", "how is {man} that open", "there it is", "ok {man}", "what a throw", "that's {n} on one play"],
  none: ["throw it away!!", "nothing there", "they knew that was coming", "bad call", "he had somebody open", "drop", "no gain, shocker", "that's holding"],
  score: ["LET'S GO", "TOUCHDOWN", "{man}!!!", "called it", "wow", "too easy", "what a drive", "I had yes!! +30", "there goes my night", "that's game", "he walked in", "no flag? no flag", "sick", "not again", "I'm crying", "kick it and let's go"],
  bad: ["OH NO", "how do you throw that", "intercepted lol", "ball don't lie", "there it is, there's the turnover", "I can't watch", "gift"],
};
function say({ sides, play, man, mine }) {
  const us = sides[mine]?.short ?? "them";
  const them = sides[1 - mine]?.short ?? "them";
  const kind = !play ? null : play.scoring ? "score" : /intercept|fumble/i.test(play.text ?? "") ? "bad" : (play.yards ?? 0) > 6 ? "gain" : (play.yards ?? 0) < 1 ? "none" : null;
  const from = kind && Math.random() < (kind === "score" ? 0.9 : 0.6) ? PLAY[kind].filter((x) => man || !x.includes("{man}")) : Math.random() < 0.45 ? TEAM : ANY;
  const x = pick(from).replace(/{man}/g, man ?? "").replace(/{n}/g, String(play?.yards ?? 0)).replace(/{us}/g, us).replace(/{them}/g, them);
  return Math.random() < 0.06 ? x.toUpperCase() : Math.random() < 0.35 ? x.toLowerCase() : x;
}
module.exports = { say };
