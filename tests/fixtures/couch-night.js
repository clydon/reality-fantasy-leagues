/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// A season's nights played in any of Start a game's own games, with everybody's moves made up: what somebody did on an episode is drawn from `salt`, so the same world can be had again with one
// person's night changed and nothing else (tests/reveal-private.test.js). And a stand-in for the database that answers what the reveal asks of it (server/season-episodes.ts revealSeason), for a
// couch where everybody has watched as far as `marks` says.
//   world(base, { seats, through, salt: (seat, n) => "…" })   → { state, rows } (rows: its game_answers); `people`: { seat: "Jo" }, `photos`: a picture for each of the cast
//   standIn(pool, { state, rows, marks })                     the pool answers for it
const assert = require("node:assert/strict");
const S = require("../../src/lib/game/state-logic.js");
const G = require("../../src/lib/game/game-spec/index.js");
const { plain } = require("../../src/lib/game/awards/names.js");

/** A card's lines, as bingo.ts has them. */
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

const MOMENTS = [["individualImmunity", 3], ["idolPlayed", 2], ["idolFound", 2], ["rewardWin", 1], ["tribeImmunity", 1]];
const ADDED = ["cried", "funny"];
/** Who's on it: made-up people, no two alike. */
const CAST = ["Ada", "Ben", "Cleo", "Dov", "Esme", "Finn", "Gia", "Hank", "Iris", "Joss", "Kaya", "Leo", "Mina", "Ned", "Opal", "Pete", "Quinn", "Rosa"];
/** 0 to 1, the same for the same words. */
const draw = (...words) => {
  let h = 2166136261;
  for (const ch of words.join("|")) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};
const shuffled = (list, ...words) => [...list].map((x, i) => [draw(...words, i, x), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

/** An answer to a question, of the kinds a word, a face or a list can say; undefined for any other. */
function answerTo(q, faces, seed, pairs) {
  const some = (k) => shuffled(faces, seed, q.id).slice(0, k);
  const said = (() => {
    switch (q.answer) {
      case "person": return (q.pick ?? 1) > 1 ? some(q.pick) : some(1)[0];
      case "yesNo": return draw(seed, q.id) < 0.5 ? "yes" : "no";
      case "choice": return q.options?.length ? shuffled(q.options.map((o) => (typeof o === "string" ? o : o.id)), seed, q.id)[0] : undefined;
      case "confidence": return some(Math.min(q.pick ?? 5, faces.length));
      case "number": return Math.floor(draw(seed, q.id) * 6);
      case "overUnder": return draw(seed, q.id) < 0.5 ? "over" : "under";
      case "order": return some(Math.min(q.pick ?? 3, faces.length));
      case "split": return [5, 2, 1].map((x, i) => x + (draw(seed, q.id) < 0.5 ? [-1, 1, 0][i] : 0));
      case "pairs": return Object.fromEntries((pairs ?? []).map((p) => [p.key, p.ids[draw(seed, q.id, p.key) < 0.5 ? 0 : 1]]));
      default: return undefined;
    }
  })();
  return said === undefined ? undefined : q.wager ? { answer: said, stake: 10 * (1 + Math.floor(draw(seed, q.id, "stake") * 5)) } : said;
}

/** The season it's on, and what it keeps beside the games: an episode's questions, its trivia, what the show's calls ask. */
const SEASON = "00000000-0000-4000-8000-000000000051", COUCH = "00000000-0000-4000-8000-0000000000c0";
const STORY = ["Does somebody cry?", "Is there a fight at camp?", "Does it rain?"], ROUND = ["What was the reward?", "How long was the walk?", "Who cooked?"], CHOICES = ["The first", "The second", "The third", "The fourth"];
const storyOn = (n) => STORY.map((question, k) => ({ id: `see-${n}-${k}`, n, question, points: k + 1, right: draw("story", n, k) < 0.5 ? "yes" : "no" }));
const roundOn = (n) => ROUND.map((question, k) => ({ id: `tv-${n}-${k}`, n, question, answer: CHOICES[Math.floor(draw("trivia", n, k) * 4)] }));
/** A ceremony's awards, its nominees (the same five for all of them, a stand-in's enough) and who took each. */
const AWARDS = ["Picture", "Directing", "Lead actress", "Lead actor", "Supporting actress", "Supporting actor", "Original screenplay", "Adapted screenplay", "Animated feature", "International feature", "Documentary feature", "Song", "Score", "Cinematography", "Costume design", "Film editing", "Makeup and hairstyling", "Production design", "Sound", "Visual effects", "Animated short", "Live action short", "Documentary short"];
const NOMINEES = ["The Long Way Home", "Harbor", "A Quiet Tuesday", "Nine Lanterns", "Salt"];
const awardsIn = (many) => AWARDS.slice(0, many).map((name, k) => ({ key: `aw-${k}`, name, position: k, nominees: NOMINEES.map((n, i) => ({ key: `n${i}`, name: n })), won: `n${Math.floor(draw("award", k) * NOMINEES.length)}` }));
const calledOn = (n) => [0, 1].map((k) => MOMENTS[(n + k) % MOMENTS.length][0]);
/** A card's squares for an episode, as somebody was dealt them. */
const SQUARES = ["Somebody cries", "A torch goes out", "It rains", "Somebody naps", "A speech", "Somebody swims", "A secret kept", "Two people whisper", "A fire is lit", "Somebody sings", "A blindside", "Rice for dinner"];
const squaresFor = (seat, n) => {
  const nine = shuffled(SQUARES.map((label, k) => ({ key: `b:sq-${n}-${k}`, label })), seat, n).slice(0, 9);
  nine[4] = { key: "free", label: "Free" };
  return nine;
};

/** `base`'s game played through episode `through`, its results all in. */
function world(base, { ctx, seats = ["ann", "bo", "cy", "di"], through = 6, salt = (seat, n) => `${seat}${n}`, show = "survivor", people = {}, photos = [], awards = 6 } = {}) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", show);
  S.updateSettings(s, "wikiSeason", 51);
  for (let i = 0; i < 18; i++) S.addCastaway(s, CAST[i]);
  s.castaways.forEach((c, i) => Object.assign(c, { id: `c${i}`, price: 5 + (i % 7), ...(photos[i] ? { photoUrl: photos[i] } : {}) }));
  s.players = seats.map((id) => ({ id, name: people[id] ?? id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  // (A moment the show's own rules don't have is one somebody added.)
  const game = structuredClone(base.spec), words = JSON.stringify(game);
  const known = { ...ctx, moments: [...ctx.moments, ...ADDED.filter((id) => words.includes(`"${id}"`) && !ctx.moments.some((m) => m.id === id)).map((id) => ({ id, label: id, defaultPoints: 1, answeredBy: "research" }))] };
  assert.deepEqual(S.setGame(s, game, { ctx: known }), [], base.id);
  if (s.teamDraw) s.teamDraw.seed = "drawn once";
  const pieces = S.piecesOf(s), rows = [];
  // Everybody's people, where a game deals them out: three each, as a draft would (fewer with more of you than that goes round).
  if (pieces.hasRoster) {
    seats.forEach((id, i) => [i, i + seats.length, i + 2 * seats.length].filter((k) => k < s.castaways.length).forEach((k) => Object.assign(s.castaways[k], { ownerIds: [id], acquiredVia: "draft" })));
    Object.assign(s, { draftOrder: seats, draftPicksMade: 3 * seats.length, draftForceStarted: true });
  }
  const say = (seat, episode, seed) => {
    const in_ = s.castaways.filter((c) => c.status === "active").map((c) => c.id);
    for (const q of S.AnswerLogic.questions(s)) {
      if ((q.asked === "each") !== episode > 0) continue;
      const pairs = q.answer === "pairs" ? G.pairsFrom(q, S.AnswerLogic.startIn(s)).map((ids) => ({ key: G.pairKey(ids), ids })) : undefined;
      const own = { see: q.films ? () => ({ films: shuffled(NOMINEES.map(plain), seed).slice(0, 2) }) : q.awards ? () => Object.fromEntries(awardsIn(awards).map((a) => [a.key, `n${Math.floor(draw(seed, a.key) * NOMINEES.length)}`])) : () => Object.fromEntries(storyOn(episode).map((t) => [t.id, draw(seed, t.id) < 0.5 ? "yes" : "no"])), trivia: () => Object.fromEntries(roundOn(episode).map((t) => [t.id, draw(seed, t.id) < 0.5 ? t.answer : CHOICES[Math.floor(draw(seed, t.id, "which") * 4)]])) }[q.answer];
      if (own) {
        rows.push({ player_id: seat, question: q.id, episode, answer: own(), late: 0, changes: 0, came_late: false, guessed: null });
        continue;
      }
      const answer = answerTo(q, in_, seed, pairs);
      if (answer === undefined || G.answerProblem(q, answer, new Set(pairs ? pairs.flatMap((p) => p.ids.map((id) => `${p.key}:${id}`)) : in_))) continue;
      rows.push({ player_id: seat, question: q.id, episode, answer, late: 0, changes: 0, came_late: false, guessed: null });
    }
  };
  for (const seat of seats) say(seat, 0, seat);
  // What's kept outside the game's own state, where it's played with that: what each called, and each one's card of squares with what they ticked.
  const calls = [], cards = [], decisions = [];
  for (let n = 1; n <= through + 1; n++) {
    const e = S.ensureEpisodeNumber(s, n, false);
    const airs = new Date(Date.now() - (through + 2 - n) * 7 * 86400e3).toISOString();
    const on = s.castaways.filter((c) => c.status === "active").map((c) => c.id);
    for (const seat of seats) {
      const seed = salt(seat, n);
      if (pieces.hasWeeklyPicks) for (const id of shuffled(on, seed)) { try { if (!S.setPickEmPick(s, e.id, seat, id)) break; } catch { /* not that one */ } if (S.pickEmPickFor(s, e.id, seat)) break; }
      if (pieces.hasActiveRoster) {
        const from = s.castaways.filter((c) => on.includes(c.id) && (!pieces.hasRoster || c.ownerIds.includes(seat))).map((c) => c.id), slots = S.ActiveRosterLogic.activeSlots(s) ?? 1;
        // (A cap, or a place for each tribe, refuses some: the first of these it takes.)
        for (let t = 0; t < 60 && !e.lineups?.[seat]; t++) S.setActiveRosterLineup(s, e.id, seat, shuffled(from, seed, t).slice(0, Math.min(slots, from.length)));
        if (process.env.WHY && !e.lineups?.[seat]) console.log(base.id, seat, n, S.ActiveRosterLogic.validateLineup(s, e.id, seat, from.slice(0, slots)));
      }
      say(seat, n, seed);
      if (pieces.hasCalls) for (const question of ["out", ...calledOn(n).map((m) => `m:${m}`)]) calls.push({ user_id: `u-${seat}`, name: people[seat] ?? seat, episode: n, question, answer: question === "out" ? shuffled(on, seed, "calls")[0] : draw(seed, question) < 0.5 ? "yes" : "no", at: 0 });
      if (pieces.hasBingo && n <= through) {
        const ticked = shuffled([0, 1, 2, 3, 5, 6, 7, 8], seed, "ticked").slice(0, 5).concat(4).sort((a, b) => a - b);
        cards.push({ id: `card-${seat}-${n}`, user_id: `u-${seat}`, name: people[seat] ?? seat, episode: n, squares: squaresFor(seat, n), rerolls: 0, ticked, called_lines: LINES.flatMap((l, line) => (l.every((i) => ticked.includes(i)) ? [{ line, at: "2026-01-01T00:00:00.000Z" }] : [])) });
      }
    }
    // (Everybody's in, so it closes.)
    e.airsAt = airs;
    if (n > through) break;
    // What happened, the same whatever anybody did.
    const named = (id) => s.castaways.find((c) => c.id === id).name, out = shuffled(on, "out", n)[0];
    for (const [type] of MOMENTS) for (const id of shuffled(on, "happened", type, n).slice(0, 2)) {
      S.addScoringEvent(s, e.id, type, id);
      if (type !== calledOn(n)[1]) decisions.push({ n, kind: "event", name: named(id), method: null, event: type, units: null });
    }
    S.addElimination(s, e.id, out, "Voted Out");
    decisions.push({ n, kind: "elimination", name: named(out), method: "Voted Out", event: null, units: null });
    e.resultsFinalAt = e.airsAt;
  }
  return { state: S.migrateLeagueState(s), rows, calls, cards, decisions, through, awards };
}

let reads = 0;
/** `pool` answers for one couch's game: whoever's `u-<seat>` has seen through marks[seat]. */
function standIn(pool, { state, rows, marks, calls = [], cards = [], decisions = [], through = 6, awards = 6 }) {
  const seats = state.players.map((p) => p.id), user = (seat) => `u-${seat}`, seat = (u) => String(u).replace(/^u-/, "");
  const asked = [], premiere = new Date(Date.now() - (through + 1) * 7 * 86400e3).toISOString().slice(0, 10);
  const episodes = [...Array(through + 1)].map((_, i) => i + 1), ticks = (c) => c.ticked.filter((i) => i !== 4), whole = (c) => ({ ...c, ticked: ticks(c), squares_ticked: ticks(c), ticked_at: ticks(c).map((i) => i), kept: true });
  pool.query = async (sql, params = []) => {
    const all = (list) => ({ rows: list, rowCount: list.length });
    asked.push(sql);
    if (/AS start_episode/.test(sql)) return all([{ id: "l1", name: "The game", type_id: "x", season_id: SEASON, your_role: "member", show_kind: "competition", runner_ids: [], couch_id: COUCH }]);
    if (/SELECT league_id, user_id, player_id, results_seen_through/.test(sql)) return all(seats.map((p) => ({ league_id: "l1", user_id: user(p), player_id: p, results_seen_through: marks[p] })));
    if (/SELECT m\.player_id, m\.user_id, ss\.id AS season_id/.test(sql)) return all(params[1].map((p) => ({ player_id: p, user_id: user(p), season_id: SEASON })));
    if (/AS told FROM league_memberships/.test(sql)) return all(params[1].map((p) => ({ player_id: p, told: true })));
    if (/AS hash, m\.player_id FROM league_memberships/.test(sql)) return all([{ id: "l1", hash: String((reads += 1)), player_id: seat(params[0]) }]);
    if (/updated_at::text AS hash/.test(sql)) return all([{ id: "l1", hash: String((reads += 1)), state }]);
    if (/SELECT state FROM leagues WHERE id/.test(sql)) return all([{ state: structuredClone(state) }]);
    if (/AS keep_up/.test(sql)) return all([{ mark: marks[seat(params[0])], keep_up: null, sport: false, differ: false, immediate: false }]);
    if (/FROM game_answers WHERE league_id/.test(sql)) return all(rows);
    if (/FROM story_questions q JOIN/.test(sql)) return all(episodes.flatMap(storyOn).map((t) => ({ ...t, own: false, who: null, book: false, shape: "yesno", options: null, answer: t.n <= through ? t.right : null, why: null, settled_by: "research", word: null, how: null, said_why: null })));
    // A ceremony's awards, each given the winner it has by whoever runs the desk.
    if (/SELECT ss\.id AS season, l\.couch_id AS couch/.test(sql)) return all([{ season: SEASON, couch: COUCH, user: params[3] ? user(params[3]) : null }]);
    if (/FROM season_awards WHERE season_id/.test(sql)) return all(awardsIn(awards).map((a) => ({ key: a.key, position: a.position, name: a.name, kind: "film", big: a.position < 6, on_tv: true, link: null, said_by: ["desk"], state: "in" })));
    if (/FROM award_nominees n WHERE/.test(sql)) return all(awardsIn(awards).flatMap((a) => a.nominees.map((n) => ({ award_key: a.key, key: n.key, name: n.name, for_what: "", who: "", link: null, for_link: null, likely: null, scene_asked: null, said_by: ["desk"], state: "in", late: false }))));
    if (/FROM award_voices WHERE season_id/.test(sql)) return all(awardsIn(awards).map((a) => ({ award_key: a.key, source: "desk", couch_id: null, by_user: null, keys: [a.won], since: new Date(a.position * 1000), last: new Date(a.position * 1000) })));
    if (/FROM trivia_questions q JOIN/.test(sql)) return all(episodes.flatMap(roundOn).map((t) => ({ id: t.id, season_id: SEASON, made_after: t.n - 1, episode: Math.max(1, t.n - 1), kind: "choice", question: t.question, options: CHOICES, answer: t.answer, why: null, source: null, created_at: new Date(0) })));
    // The show's calls and its bingo, where a game's played with those: its season, who's on the couch (everybody, openly), and what each of them kept.
    if (calls.length || cards.length) {
      if (/ss\.called, ss\.name, ss\.status/.test(sql)) return all([{ id: SEASON, season_number: 51, called: null, name: null, status: "airing", episode_count: 13, premiere_date: premiere, release: "weekly", drop_at: null, ready: true, league_season: false, filling: null, awards: null, show_id: "sh1", slug: "survivor", show_name: "The show", kind: "competition", go_by: null }]);
      if (/SELECT ss\.id, to_char\(ss\.premiere_date/.test(sql)) return all([{ id: SEASON, premiere_date: premiere, air_time: "20:00", air_tz: "America/New_York", release: "weekly", drop_at: null, episode_count: 13, episode_minutes: 60, status: "airing", air_dates: null, runtimes: null, kind: "competition", titles: null }]);
      if (/shown_from FROM season_cast/.test(sql)) return all(state.castaways.map((c) => ({ id: c.id, name: c.name, goes_by: null, photo_url: c.photoUrl ?? null, shown_from: null })));
      if (/count\(\*\)::int AS n FROM couch_members m JOIN show_follows/.test(sql)) return all([{ n: seats.length - (params[2] ? 1 : 0) }]);
      if (/count\(\*\)::int AS n FROM couch_members/.test(sql)) return all([{ n: seats.length }]);
      if (/FROM couches c LEFT JOIN couch_members/.test(sql)) return all([{ id: COUCH, role: "member" }]);
      if (/FROM season_decisions\s+WHERE season_id = \$1 AND status = 'accepted' AND kind IN/.test(sql)) return all(decisions.filter((d) => d.n <= params[1]));
      if (/FROM episode_research r JOIN/.test(sql)) return all(episodes.filter((n) => n <= Math.min(through, params[1])).map((n) => ({ n })));
      if (/FROM season_calls WHERE/.test(sql)) return all([0, ...episodes].map((n) => ({ episode: n, moments: n ? calledOn(n).map((id) => ({ id, label: `${id} happens` })) : [] })));
      if (/^SELECT question, answer FROM episode_calls/.test(sql)) return all(calls.filter((c) => c.user_id === params[0] && c.episode === params[2]));
      if (/^SELECT user_id, episode, question, answer FROM episode_calls/.test(sql)) return all(calls.filter((c) => params[1].includes(c.user_id) && c.episode >= params[2] && c.episode <= params[3]));
      if (/AS n FROM episode_calls c/.test(sql)) return all([{ n: seats.length }]);
      if (/FROM episode_calls c JOIN/.test(sql)) return all(calls.filter((c) => c.episode === params[1]));
      if (/AS kept\s+FROM bingo_cards/.test(sql)) return all(cards.filter((c) => c.user_id === params[0] && c.episode === params[2]).map(whole));
      if (/FROM bingo_marks WHERE card_id/.test(sql)) return all(cards.filter((c) => c.id === params[0]).flatMap((c) => ticks(c).map((square) => ({ square, marked_at: new Date(square) }))));
      if (/FROM episode_call_says/.test(sql)) return all(cards.filter((c) => params[1].includes(c.episode) && marks[seat(c.user_id)] >= c.episode).flatMap((c) => ticks(c).map((i) => ({ user_id: c.user_id, episode: c.episode, question: c.squares[i].key, happened: true }))));
      if (/AS n FROM bingo_cards c/.test(sql)) return all([{ n: seats.length }]);
      if (/FROM bingo_cards c JOIN "user"/.test(sql)) return all(cards.filter((c) => c.episode === params[1]).map(whole));
      if (/FROM bingo_cards c JOIN bingo_marks/.test(sql)) return all(cards.filter((c) => params[1].includes?.(c.user_id) && c.episode >= params[2] && c.episode <= params[3]).map(whole));
    }
    return all([]);
  };
  pool.connect = async () => ({ query: pool.query, release() {} });
  return asked;
}

module.exports = { world, standIn, draw, MOMENTS, SEASON };
