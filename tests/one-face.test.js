// One card for a face (docs/design-round/one-face.md): whatever screen you're on, a face you tap opens that person's card, the same one; where a tap
// picks them instead, there's an i on the face that opens it. Read from the source, so a new screen that opens something of its own fails here.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { faceTaps } = require("./helpers/face-taps.js");
const root = path.join(__dirname, "..");

const screens = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    // The labs and the desk aren't screens anybody plays on; the card's own faces are the card.
    if (e.isDirectory()) !["dev", "desk", "face"].includes(e.name) && walk(p);
    else if (/\.tsx?$/.test(e.name)) screens.push({ f: path.relative(root, p).split(path.sep).join("/"), src: fs.readFileSync(p, "utf8") });
  }
})(path.join(root, "src", "new"));

// A tap on a face that does neither, on purpose, and why. Anything here is a decision: a new one goes to whoever's reviewing the screen.
const SAYING = "saying who did something: a tap is the answer, one after another, on a night somebody's scoring";
const CLOCK = "a call with a few seconds to make it: a card over it would cost you the call";
const ROW = "the row is about something else (a week, a question, a moment), which it opens; the face says who it's about";
const FILLED = "your answer so far: the row opens the list to change it, where every face has its i";
const PAIR = "a pair or a tribe, not one person: each of them is a tap away on the page";
const RUNNER = "the runner's own tools: a team set right by hand, names and nothing else";
const NOT_OURS = {
  "src/new/backstage/results.tsx#ByHandSheet": SAYING,
  "src/new/backstage/waivers.tsx#ClaimFor": RUNNER,
  "src/new/manage/person.tsx#MoveFor": RUNNER,
  "src/new/show/couch-moments.tsx#AnswerSheet": SAYING,
  "src/new/show/story/count.tsx#CountWall": SAYING,
  "src/new/show/live-view.tsx#ScoreItSheet": SAYING,
  "src/new/show/live-view.tsx#ExactlySheet": SAYING,
  "src/new/show/score-stages.tsx#OneStage": SAYING,
  "src/new/show/score-stages.tsx#OtherSheet": SAYING,
  "src/new/show/record/moment-sheet.tsx#PickWho": SAYING,
  "src/new/show/record/moment-sheet.tsx#PickUnit": SAYING,
  "src/new/show/something-wrong.tsx#DisputeSheet": SAYING,
  "src/new/show/show-calls.tsx#PickTwo": CLOCK,
  "src/new/show/show-calls.tsx#Answers": CLOCK,
  "src/new/show/call-plate.tsx#Choices": CLOCK,
  "src/new/show/night-polls.tsx#Faces": CLOCK,
  "src/new/show/night-polls.tsx#PollLine": ROW,
  "src/new/sports/midgame/parts.tsx#Pair": CLOCK,
  "src/new/sports/midgame/ask.tsx#AskList": "a question, which a tap asks: the face is who it's about, or who else wants it",
  "src/new/show/trivia.tsx#Round": "a trivia answer: their card could give it away",
  "src/new/couch/ready/ready-card.tsx#ReadyCard": "somebody's first pick, one tap from an invite: nothing else on it to get lost in",
  "src/new/start/match.tsx#MatchOne": FILLED,
  "src/new/start/first-tap.tsx#FirstTap": "a tap is the pick and the start at once, and the page says so over them",
  "src/new/sports/make-game.tsx#Setup": FILLED,
  "src/new/show/calls.tsx#CallRows": FILLED,
  "src/new/show/bets.tsx#BetRows": FILLED,
  "src/new/show/questions.tsx#SheetRows": FILLED,
  "src/new/show/waivers.tsx#OpenWeek": FILLED,
  "src/new/show/replace/faces.tsx#TeamLine": FILLED,
  "src/new/show/cap/parts.tsx#Bar": "yours, in the bar of what they cost: the × on each takes them out, and their cards are on the page under it",
  "src/new/show/story/choices.tsx#WallRow": FILLED,
  "src/new/show/story/result.tsx#Result": ROW,
  "src/new/ui/captain.tsx#CaptainTray": "the few you've just tapped, under the wall they came from, where every face has its i",
  "src/new/ui/captain.tsx#CaptainPick": "your own team, on the page or the sheet it's drawn on, where every face has its card: here a tap is who scores double",
  "src/new/show/dock.tsx#SlotRow": PAIR,
  "src/new/show/dock.tsx#GroupRows": PAIR,
  "src/new/show/league-moments.tsx#PairSlotPanel": PAIR,
  "src/new/show/questions.tsx#BootBoard": "lights them in everybody's order, and their name over it opens the card",
  "src/new/show/live-cards.tsx#Compare": "opens what the two of them did tonight, side by side, and there each face opens its card",
  "src/new/show/cast.tsx#FaceWall": "Compare's own wall, from a card: the next face goes beside the first",
  "src/new/show/every/people.tsx#PickPerson": "Compare's own list: the next face goes beside the first",
  "src/new/show/every/people.tsx#TwoPage": "side by side: a tap swaps who's on that side",
  "src/new/hub/couch-pages.tsx#StatRow": ROW,
  "src/new/hub/couch-pages.tsx#ShowRecap": ROW,
  "src/new/show/night/pages.tsx#ListPage": ROW,
  "src/new/show/episodes.tsx#SeenRow": ROW,
  "src/new/show/every/home.tsx#LeaderPlate": ROW,
  "src/new/show/every/home.tsx#StatRow": ROW,
  "src/new/show/games.tsx#YourMoveCard": ROW,
  "src/new/show/league-page.tsx#YourSeason": ROW,
  "src/new/show/live-view.tsx#Line": ROW,
  "src/new/show/live-view.tsx#SplitLine": ROW,
  "src/new/show/record/pieces.tsx#Third": ROW,
  "src/new/show/record/pieces.tsx#Line": ROW,
  "src/new/show/stats.tsx#StatOfTheWeek": ROW,
  "src/new/show/waivers.tsx#WaiverEpisodeRowBody": ROW,
  "src/new/show/watch-overview.tsx#Person": "drawn by a lab alone since the watch along's one page (new/dev/guests-lab)",
  "src/new/show/watch-along.tsx#StartPanel": ROW,
  "src/new/sports/one-matchup-asks.tsx#PersonPicks": ROW,
  "src/new/sports/watch-yours.tsx#AnswerChip": ROW,
};

test("a face you tap opens their card, or has an i that does", () => {
  const taps = faceTaps(screens.filter((x) => x.f.endsWith(".tsx")));
  // It's reading the app: a scan that finds nothing would pass too.
  assert.ok(taps.filter((t) => t.how === "card").length > 50, "the doors");
  assert.ok(taps.filter((t) => t.how === "i").length > 12, "the i's");
  const wrong = taps.filter((t) => !t.how && !NOT_OURS[`${t.f}#${t.in}`]);
  assert.deepEqual(wrong.map((t) => `${t.f}:${t.line} (${t.in}) does this instead: ${t.why}`), [], "Open the card (openFace, or a sheet's {kind: \"cast\"}), or put a <Peek> on the face where the tap picks. If it's neither on purpose, say why above.");
  const used = new Set(taps.filter((t) => !t.how).map((t) => `${t.f}#${t.in}`));
  assert.deepEqual(Object.keys(NOT_OURS).filter((k) => !used.has(k)), [], "no longer needed above");
});

test("nothing but the card reads or draws one person", () => {
  // Their games as they went, and the card's own pieces: read or drawn anywhere else, that's a second page about somebody.
  const only = /\b(usePlayerLog|usePlayerGames|FaceCardSheet|castCard|athleteCard)\b/;
  const past = /\buseAthleteHistory\b/;
  const bad = screens.filter((x) => x.f !== "src/new/data.ts" && (only.test(x.src) || (past.test(x.src) && x.f !== "src/new/show/past-seasons.tsx"))).map((x) => x.f);
  assert.deepEqual(bad, [], "This belongs on the card: src/new/face");
});

test("the seven it replaced stay gone", () => {
  for (const f of ["show/cast-sheet.tsx", "stats/player-sheet.tsx"]) assert.ok(!fs.existsSync(path.join(root, "src/new", f)), f);
  const old = /<(CastSheet|PlayerSheet|PersonPage)\b/;
  assert.deepEqual(screens.filter((x) => old.test(x.src)).map((x) => x.f), []);
});

// ---------- the check itself ----------

const one = (src, more = []) => faceTaps([{ f: "a.tsx", src }, ...more]).map((t) => t.how);
test("the check: a door to the card passes, however it's wired", () => {
  assert.deepEqual(one(`function A(){ return <button onClick={() => drill.open({ kind: "cast", id })}><Face src={x} /></button>; }`), ["card"]);
  assert.deepEqual(one(`function Row({ onFace }){ return <button onClick={() => onFace(1)}><Face src={x} /></button>; } function B(){ const go = (n) => openFace(s, n); return <Row onFace={go} />; }`), ["card"]);
  assert.deepEqual(one(`function Row(v){ return <button onClick={() => v.open(1)}><Face src={x} /></button>; } function B(){ const a = { open: (n) => openFace(s, n) }; return <Row {...a} />; }`), ["card"]);
  assert.deepEqual(one(`function B(){ const [who, setWho] = useState(null); return <><button onClick={() => setWho(1)}><Face src={x} /></button><SeasonFace who={who} /></>; }`), ["card"]);
});
test("the check: a face that opens something else is caught, whatever it's called", () => {
  assert.deepEqual(one(`function B(){ const [who, setWho] = useState(null); return <><button onClick={() => setWho(1)}><Face src={x} /></button><Sheet open={!!who}>{who}</Sheet></>; }`), [null]);
  assert.deepEqual(one(`function Row({ onFace }){ return <button onClick={() => onFace(1)}><Face src={x} /></button>; } function B(){ return <Row onFace={(id) => nav.push(id)} />; }`), [null]);
  // One screen of two is enough.
  assert.deepEqual(one(`export function Row({ onFace }){ return <button onClick={() => onFace(1)}><Face src={x} /></button>; } function B(){ return <Row onFace={(n) => openFace(s, n)} />; }`, [{ f: "b.tsx", src: `function C(){ return <Row onFace={() => setOpen(true)} />; }` }]), [null]);
  // Its insides kept in a name are still inside it.
  assert.deepEqual(one(`function B(){ const body = <Face src={x} />; return <button onClick={() => pick(1)}>{body}</button>; }`), [null]);
});
test("the check: a list somebody else draws can be handed the i, and one that isn't is caught", () => {
  const list = `function Row({ onOpen, look }){ return <div><button onClick={() => onOpen(1)}><Face src={x} /></button>{look?.(1)}</div>; }`;
  assert.deepEqual(one(`${list} function B(){ return <Row onOpen={(id) => pick(id)} look={(r) => <Peek who={r} />} />; }`), ["card"]);
  assert.deepEqual(one(`${list} function B(){ return <Row onOpen={(id) => pick(id)} look={(r) => <b>{r}</b>} />; }`), [null]);
});
test("the check: a tap that picks needs the i beside it, not somewhere on the page", () => {
  const pick = `<button onClick={() => pick(1)}><Face src={x} /></button>`;
  assert.deepEqual(one(`function B(){ return <div>${pick}<Peek who={x} /></div>; }`), ["i"]);
  assert.deepEqual(one(`function B(){ return <div><Peek who={y} /><div>${pick}</div></div>; }`), [null]);
});
