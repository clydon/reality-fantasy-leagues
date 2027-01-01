// The live view's football field, play by play (the user, 2026-12-02: "implement this"; the design: docs/design-round/
// field-plays-spec.md, its mock .impeccable/mocks/field-top): the field from above as the sports apps draw it, the ball only,
// each play drawn as it happens (a throw an arc, a run a straight line forward, a kick tumbling end over end, a flag turning the
// yards walked off yellow), one word for it painted on the grass (field-words.js), then settled into the facts: the yards, who did
// it. Who has the ball is a tag in their colour on the line of scrimmage, its arrow the way they're going; the down goes by the
// clock in the score over it, which is told it (onState).
//
// A play is read from its words and its spots (the one before it and its own), as ESPN gives them: compile() turns it into a
// timeline (the ball's legs, the marks, the captions), scene() reads that at any moment and the player draws it. Plain DOM and
// SVG on a timeline, so a frame never waits on React; live-strip.tsx's FieldPlay lays out the strip and hands it the plays.

import { fieldOf, teamLook as kitOf } from "../../lib/team-look/colours";
import { lettersInside, wideOf } from "../../lib/team-look/draw";
import { grassAt, inTurn, wordsDone } from "./field-words";

const W = 358, H = 96, YD = W / 120;
const X = (yl) => (10 + (100 - yl)) * YD;
// The top band is the possession tag's, so the ball keeps below it.
const Yf = (f) => 31 + f * (H - 43);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, u) => a + (b - a) * u;
const E = {
  out: (u) => 1 - Math.pow(1 - u, 3),
  outQ: (u) => 1 - Math.pow(1 - u, 2),
  inOut: (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2),
  lin: (u) => u,
  burst: (u) => 1 - Math.pow(1 - u, 2.4),
  expo: (u) => (u >= 1 ? 1 : 1 - Math.pow(2, -10 * u)),
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/* ---- Colours: a team's on the dark field (a near-black lifted) ---- */
const rgb = (c) => [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16));
const lift = (c) => {
  // A team colour bright enough to read on the dark turf: mixed toward white until it reaches a floor, its hue kept.
  let v = rgb(c), k = 0;
  while (0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] < 118 && k < 0.8) { k += 0.05; v = rgb(c).map((x) => Math.round(x + (255 - x) * k)); }
  return `rgb(${v.join(",")})`;
};
function teamLook(game) {
  const [away, home] = [game.sides.find((s) => !s.home), game.sides.find((s) => s.home)];
  const close = Math.hypot(...rgb(away.color).map((v, i) => v - rgb(home.color)[i])) < 90;
  const out = {};
  // Its letters are our own lettering (lib/team-look), drawn once in the field's defs: a tag that moves with the ball is parsed again every frame, so it only points at them.
  // What it's filled with is the one colour everything of this game is (team-look `fieldOf`: its square in the score, the down by the clock, a fan's mark), which white can always be read on.
  for (const s of [away, home]) out[s.id] = { kit: kitOf(s), fill: fieldOf(kitOf(s)), ink: "#fff", mark: s === home && close ? "#f4f2f8" : lift(s.color) };
  return out;
}

const lettersOf = (look, id, h) => `<svg class="fp-letters" aria-hidden="true" viewBox="0 0 ${Math.round(wideOf(look[id].kit.abbr) * 1000)} 1000" height="${h}" width="${(wideOf(look[id].kit.abbr) * h).toFixed(1)}"><use href="#fp-letters-${esc(id)}"/></svg>`;

/* ---- Reading a play's words: spots, names, the kind ---- */
const NM = "[A-Z][a-z]{0,2}\\.[A-Z][A-Za-z'-]+(?:\\.? [A-Z][a-z][A-Za-z'-]*)?";
const SPOT = "(?:[A-Z]{2,4} -?\\d+|50)";
/** What the sport's reader calls a play, for one whose words say it some way of their own. */
const READ = { rush: "run", catch: "pass", pass: "pass", incomplete: "incomplete", sack: "sack", spike: "spike", kneel: "kneel", safety: "safety", punt: "punt", "field-goal": "fg", kickoff: "kickoff", interception: "interception", "no-play": "flag", "aborted-snap": "badsnap" };
function kindOf(text, type) {
  if (/^Timeout|Official Timeout|Two-minute|End (Quarter|Period|of)/i.test(type)) return "break";
  if (/^(?:\([^)]*\) )*(?:[A-Z]\.\w+ reported in as eligible\.\s+)?PENALTY on/.test(text)) return "flag";
  if (/PENALTY on .*No Play/i.test(text)) return "flag-wiped";
  if (/SAFETY/.test(text)) return "safety";
  if (/ sacked /.test(text)) return "sack";
  if (/INTERCEPTED/.test(text)) return "interception";
  if (/ punts |punt is BLOCKED/.test(text)) return "punt";
  if (/ kicks (?:onside )?\d+ yards?/.test(text)) return "kickoff";
  if (/field goal is/.test(text)) return "fg";
  if (/pass incomplete/.test(text)) return "incomplete";
  if (/ pass (?:short|deep)/.test(text)) return "pass";
  if (/ kneels/.test(text)) return "kneel";
  if (/ spiked the ball/.test(text)) return "spike";
  if (/Aborted/.test(text)) return "badsnap";
  if (/(left|right) (end|tackle|guard|side)|up the middle|scrambles|[A-Z]\.\S+ runs /.test(text)) return "run";
  return READ[type] ?? (/TOUCHDOWN/.test(text) ? "score" : "other");
}
const shown = (n) => (n ? n.replace(/^([A-Z][a-z]{0,2})\.(?=\S)/, "$1. ") : "");
const last = (n) => (n ? n.replace(/^[A-Z][a-z]{0,2}\.\s?/, "") : "");
function teamOfCode(game, code) {
  const exact = game.sides.find((s) => s.abbr === code);
  if (exact) return exact;
  const score = (s) => ((s.abbr ?? "")[0] === code[0] ? 2 : 0) + [...code].filter((ch) => (s.abbr ?? "").includes(ch)).length;
  return [...game.sides].sort((a, b) => score(b) - score(a))[0];
}
function ylOf(game, spot) {
  if (!spot) return null;
  if (/^50$/.test(spot.trim())) return 50;
  const m = /^([A-Z]{2,4}) (-?\d+)$/.exec(spot.trim());
  if (!m) return null;
  return teamOfCode(game, m[1]).home ? +m[2] : 100 - +m[2];
}
const ddOf = (s) => {
  const m = /^(.+?) at (.+)$/.exec(s?.text ?? "");
  return m ? { dd: m[1].replace(/Goal/i, "Goal"), at: m[2] } : null;
};

/* ---- A clip: a play as a timeline (the ball's legs, the people, the marks), read at any t ---- */
class Clip {
  constructor(ctx) {
    Object.assign(this, { ctx, legs: [], actors: {}, ev: [], t: 0, settle: null });
  }
  at(ms) { this.t = ms; return this; }
  wait(ms) { this.t += ms; return this; }
  leg(dur, path, o = {}) {
    // (Whoever has the ball goes straight: his trail's a line up the field.)
    if (o.trail?.kind === "solid") { const a = path(0), b = path(1); path = line(a, { yl: b.yl, f: a.f }); }
    const l = { t0: this.t, t1: this.t + dur, path, h: o.h ?? (() => 0), ease: o.ease ?? E.lin, trail: o.trail ?? null, spin: o.spin ?? "none", carrier: o.carrier ?? null, color: o.color ?? null };
    this.legs.push(l);
    this.t += dur;
    return l;
  }
  // A person on the field: where they appear (fading in), where they move to, how they fade.
  actor(id, team, label, p, t0, o = {}) {
    this.actors[id] = { id, team, label, start: p, t0, moves: [], fades: [], ghost: !!o.ghost };
    return this.actors[id];
  }
  focus(id, t) { this.actors[id].focus = [...(this.actors[id].focus ?? []), t]; }
  move(id, t0, t1, p, ease = E.out) { this.actors[id].moves.push({ t0, t1, p, ease }); this.actors[id].moves.sort((a, b) => a.t0 - b.t0); }
  fadeActor(id, t, o) { this.actors[id].fades.push({ t, o }); this.actors[id].fades.sort((a, b) => a.t - b.t); }
  e(type, o) { this.ev.push({ type, ...o }); return this; }
}
function line(a, b) { return (u) => ({ yl: lerp(a.yl, b.yl, u), f: lerp(a.f, b.f, u) }); }
function spline(pts) {
  // Catmull-Rom through the points, read at an even speed (by length on screen).
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  const raw = [];
  for (let i = 1; i < P.length - 2; i++) for (let k = 0; k < 24; k++) {
    const s = k / 24, [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    const c = (a, b, c2, d) => 0.5 * (2 * b + (-a + c2) * s + (2 * a - 5 * b + 4 * c2 - d) * s * s + (-a + 3 * b - 3 * c2 + d) * s * s * s);
    raw.push({ yl: c(p0.yl, p1.yl, p2.yl, p3.yl), f: c(p0.f, p1.f, p2.f, p3.f) });
  }
  raw.push(pts[pts.length - 1]);
  const len = [0];
  for (let i = 1; i < raw.length; i++) len.push(len[i - 1] + Math.hypot(X(raw[i].yl) - X(raw[i - 1].yl), Yf(raw[i].f) - Yf(raw[i - 1].f)));
  const total = len[len.length - 1] || 1;
  return (u) => {
    const d = clamp(u, 0, 1) * total;
    let i = 1;
    while (i < len.length - 1 && len[i] < d) i++;
    const s = (d - len[i - 1]) / (len[i] - len[i - 1] || 1);
    return { yl: lerp(raw[i - 1].yl, raw[i].yl, s), f: lerp(raw[i - 1].f, raw[i].f, s) };
  };
}
const arc = (peak) => (u) => 4 * peak * u * (1 - u);
const bounce = (peak) => (u) => (u < 0.46 ? arc(peak)(u / 0.46) : u < 0.76 ? arc(peak * 0.36)((u - 0.46) / 0.3) : arc(peak * 0.12)((u - 0.76) / 0.24));

/* ---- Building each kind of play from its words and ESPN's spots ---- */
export function compile(p, game) {
  const look = teamLook(game);
  const home = game.sides.find((s) => s.home), away = game.sides.find((s) => !s.home);
  const offId = p.start?.team ?? away.id;
  const off = game.sides.find((s) => s.id === offId) ?? away;
  const def = game.sides.find((s) => s !== off);
  const fwd = off.home ? 1 : -1;
  const lane = (fromLeft) => (off.home ? 1 - fromLeft : fromLeft);
  const los = p.start?.yardLine ?? 50;
  const at = (d, f = 0.5) => ({ yl: los + fwd * d, f });
  const text = (p.text ?? "").replace(/\s+/g, " ");
  const ctx = { p, game, look, off, def, home, away, fwd, los, text };
  const c = new Clip(ctx);
  const atkGoal = off.home ? 100 : 0;
  const endYl = (q) => (q?.yardLine != null ? q.yardLine : null);
  const td = /TOUCHDOWN/.test(text) && !/NULLIFIED/.test(text);
  const into = (side) => (side.home ? 103.5 : -3.5); // a spot in the end zone a side attacks
  const startDD = ddOf(p.start);
  const kind = (ctx.kind = kindOf(text, p.type ?? ""));
  // Scores: whose they are is what the play before it had (`p.before`), since a throw picked off, a fumble or a kick run back all the way is the other side's: taken off the side with the ball,
  // a pick six had its seven up before it was caught, and seven gone from the side that threw it. Without that, by its words.
  const was = p.before;
  const more = was ? [away, home].find((s) => (s === away ? (p.awayScore ?? 0) : (p.homeScore ?? 0)) > (was[s.id] ?? 0)) : null;
  const scorer = more ?? (/SAFETY/.test(text) || (td && /INTERCEPTED|kicks|punts/.test(text)) ? def : off);
  // (Points in a play we've no words for are points all the same.)
  const gained = kind === "other" && more ? (more === away ? p.awayScore : p.homeScore) - (was[more.id] ?? 0) : 0;
  const scored = td || /field goal is GOOD|SAFETY/.test(text) || gained > 0;
  const nextState = (() => {
    // After any score there's a kick, whatever down it was made on.
    if (scored) return { team: scorer.id, dd: "Kickoff", at: "", yl: scorer.home ? 35 : 65, dist: null, down: null, kick: true };
    if (p.end && p.end.down >= 1 && p.end.down <= 4) return { team: p.end.team, ...ddOf(p.end), yl: p.end.yardLine, dist: p.end.distance, down: p.end.down };
    const n = p.next?.start;
    if (n && n.down >= 1) return { team: n.team, ...ddOf(n), yl: n.yardLine, dist: n.distance, down: n.down };
    return { team: n?.team ?? def.id, dd: "Kickoff", at: "", yl: n?.yardLine ?? null, dist: null, down: null, kick: true };
  })();
  ctx.before = startDD ? { team: off.id, ...startDD, yl: los, dist: p.start?.distance, down: p.start?.down } : { team: off.id, dd: "Kickoff", at: "", yl: los, dist: null, down: null, kick: true };
  ctx.after = nextState;
  // ESPN's score is after the play; the points this play scored come off for the score before it.
  const pts = td ? 6 + (/extra point is GOOD/.test(text) ? 1 : 0) + (/ATTEMPT SUCCEEDS/.test(text) ? 2 : 0) : /field goal is GOOD/.test(text) ? 3 : /SAFETY/.test(text) ? 2 : gained;
  const scoreAfter = { [away.id]: p.awayScore ?? 0, [home.id]: p.homeScore ?? 0 };
  const scoreBefore = more ? { [away.id]: was[away.id] ?? 0, [home.id]: was[home.id] ?? 0 } : { ...scoreAfter, [scorer.id]: scoreAfter[scorer.id] - pts };
  Object.assign(ctx, { scoreBefore, scoreAfter, scorer, pts });

  const GAP = { "left end": 0.22, "left tackle": 0.37, "left guard": 0.44, "up the middle": 0.5, "right guard": 0.56, "right tackle": 0.63, "right end": 0.78 };
  const SIDE = { left: 0.24, middle: 0.5, right: 0.76 };
  const oob = (side) => /pushed ob|ran ob|out of bounds/.test(text) ? (side < 0.5 ? 0.03 : 0.97) : null;
  // What it came to, said whole for anybody listening to the page. (A name the words didn't give leaves nothing where it would have been.)
  const R = (l1, l2, tag) => (ctx.result = { l1, l2: l2.replace(/^ · /, ""), tag });
  // The line over the field: who did it, and nothing the grass, the yards beside the ball or the score have. `short` where the whole of it is longer than the field's wide.
  const who = (long, short = long) => (ctx.line = [long, short].map((x) => x.replace(/^(?:, | → )+/, "").replace(/(?: → |, )+(?=,|$)/g, "").trim()));
  // The word on the grass: what's happening, as it happens.
  const words = [];
  const say = (text, t, tier = "play", soon = false) => words.push({ text, t, tier, soon });
  const snapAt = 220;
  const land = (t, yl) => { ctx.land = t; ctx.landYl = yl; };
  const yds = (n) => `${n} yard${n === 1 ? "" : "s"}`;
  const sideOf = (s) => (s === home ? away : home);
  const plus = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "No gain");
  // A spot as it's said: "ARI 18", "the 50".
  const spotSaid = (yl) => (yl === 50 ? "the 50" : `${(yl < 50 ? home : away).abbr} ${yl < 50 ? yl : 100 - yl}`);

  // A score's own caption has the field as it crosses; once that's gone its word is painted there till the next snap, for anybody who looks up late.
  function scores(text, side) {
    say(null, ctx.land);
    c.e("flood", { t: ctx.land, team: side.id });
    c.e("caption", { t: ctx.land + 120, hold: 1700, text, team: side.id });
    say(text, ctx.land + 120 + 1700 + 200, "big");
  }
  // The try after a touchdown, where it's news: one that's missed, or that went for two.
  const tried = /ATTEMPT SUCCEEDS/.test(text) ? ", two points" : /TWO-POINT CONVERSION ATTEMPT/.test(text) ? ", two-point try fails" : /extra point is (?:No Good|Blocked)/i.test(text) ? ", extra point missed" : "";

  // Where the words say whoever had it was stopped, before a fumble or a flag moved it.
  const stopped = ylOf(game, new RegExp(`(?:to|at) (${SPOT}) for (?:-?\\d+ |no gain)`).exec(text)?.[1]);
  // A flag on a play that counts: its yards are walked off from its own spot, once the play's over.
  const tacked = td || /^(?:break|flag|flag-wiped|safety)$/.test(kind) ? null : flagIn(text);
  // The ball loose (a fumble, a catch muffed, a punt blocked): who knocked it out, who has it, and where he got to with it.
  const loose = /FUMBLES|MUFFS|punt is BLOCKED/.test(text) && !/^(?:flag|flag-wiped|incomplete|break|safety)$/.test(kind) ? looseIn(text) : null;
  const moved = loose || tacked;

  function looseIn(t) {
    const r = [...t.matchAll(new RegExp(`(?:RECOVERED|recovered) by ([A-Z]{2,4})-(${NM})(?: at (${SPOT}))?|(and recovers) at (${SPOT})|(ball out of bounds) at (${SPOT})`, "g"))].at(-1);
    const rest = r ? t.slice(r.index + r[0].length) : "";
    const on = new RegExp(`^\\W*(?:[A-Z]{2,4}-)?(${NM}) (?:(?:to|pushed ob at|ran ob at) (${SPOT})|for (\\d+) yards?, TOUCHDOWN)`).exec(rest);
    return {
      by: new RegExp(`(?:FUMBLES|punt is BLOCKED by) \\(?(${NM})`).exec(t)?.[1],
      side: r?.[1] ? teamOfCode(game, r[1]) : null,
      who: r?.[2] ?? null,
      own: !!r?.[4],
      out: !!r?.[6],
      at: ylOf(game, r?.[3] ?? r?.[5] ?? r?.[7]),
      on: on ? { to: on[2] ? ylOf(game, on[2]) : null } : null,
    };
  }
  /** From here the ball's loose: `side`'s `name` (the `id` on the field) had it. Its word goes up as it comes out; the tag turns over as the other side has it. */
  function comesLoose({ from, side, name, id, word = "Fumble", first = `${shown(name)} fumbles`, brief = `${last(name)} fumbles` }) {
    const other = sideOf(side), has = loose.side ?? side, to = loose.at ?? from.yl, ahead = side.home ? 1 : -1;
    const start = c.t;
    if (loose.by) {
      c.actor("ff", other.id, last(loose.by), { yl: from.yl + ahead * 1.2, f: from.f + 0.08 }, start - 200);
      if (/BLOCKED/.test(text)) c.focus("ff", start);
    }
    c.e("ring", { t: start, p: from, team: other.id }).e("shake", { t: start, ms: 160 });
    say(word, start, "big", true);
    c.wait(160);
    const rest = { yl: to, f: from.f - 0.05 };
    const l = c.leg(760, spline([from, { yl: lerp(from.yl, to, 0.5) + ahead * 0.6, f: from.f - 0.12 }, rest]), { ease: E.out, h: bounce(7), spin: "wobble" });
    if (id && c.actors[id]) c.fadeActor(id, l.t0 + 200, 0.4);
    const rec = loose.who ?? (loose.own ? name : null), own = rec === name && has === side && !/^Bad snap/.test(first);
    if (rec) {
      c.actor("rec", has.id, last(rec), { yl: to + ahead * 0.8, f: rest.f + 0.03 }, l.t0 + 380);
      c.move("rec", l.t0 + 420, l.t1, rest, E.out);
      c.e("ring", { t: l.t1, p: rest, team: has.id });
    }
    const lost = has !== side;
    if (lost) c.e("flip", { t: l.t1, team: has.id }).e("shake", { t: l.t1, ms: 200 });
    R(`${word} · ${lost ? "lost" : "kept"}`, rec ? `${shown(rec)} recovers` : "out of bounds", has.id);
    who(
      [first, rec ? (own ? "and gets it back" : `${shown(rec)} has it`) : "out of bounds"].join(own ? " " : ", "),
      [brief, rec ? (own ? "and gets it back" : `${last(rec)} has it`) : "out of bounds"].join(own ? " " : ", "),
    );
    ctx.lost = lost && side === off;
    // And on with it, if he was.
    const goal = td ? into(has) : loose.on?.to;
    if (goal != null && Math.abs(goal - to) >= 1) {
      const far = Math.abs(goal - to);
      const r = c.leg(clamp(260 + far * 30, 320, 1500), line(rest, { yl: goal, f: rest.f }), { ease: E.outQ, trail: { kind: "solid", team: has.id }, carrier: rec ? "rec" : null });
      if (td) {
        land(lerp(r.t0, r.t1, 0.9), has.home ? 100 : 0);
        scores("Touchdown", has);
        R("Touchdown", `${shown(rec)} · ${Math.round(Math.abs((has.home ? 100 : 0) - to))}-yd return`, has.id);
        who(`${shown(rec)} takes the fumble in, ${yds(Math.round(Math.abs((has.home ? 100 : 0) - to)))}${tried}`);
      } else land(r.t1, goal);
      return { lost, has, yl: goal, ran: (goal - to) * (has.home ? 1 : -1), t: r.t0 };
    }
    land(l.t1, to);
    return { lost, has, yl: to, ran: 0 };
  }
  /** A flag in from the near sideline to its spot, then the yards walked off it. The word's up as it lands. */
  function throwFlag(t0, { flagged, yards, from, to, ball }) {
    c.e("flag", { t0, t1: t0 + 560, from: { yl: from - fwd * 3, f: -0.15 }, to: { yl: from, f: 0.18 } });
    say("Flag", t0 + 600, "big");
    const t1 = t0 + 900, dur = 380 + Math.abs(to - from) * 45;
    if (yards) c.e("walk", { t0: t1, t1: t1 + dur, from, to });
    c.e("ballTo", { t: t1, p: { yl: to, f: 0.5 }, dur, fromP: { yl: from, f: 0.5 } });
    c.at(t1 + dur);
    Object.assign(ctx, { flagged, flagYds: yards, flagFor: flagged !== ball });
    land(c.t, to);
  }
  function flagIn(t) {
    const m = new RegExp(`PENALTY on ([A-Z]{2,4})(?:-(${NM}))?, ([^,]+), (?:(\\d+) yards?, enforced at (${SPOT})|placed at (${SPOT}))`).exec(t);
    return m && { side: teamOfCode(game, m[1]), name: m[2], foul: m[3], yards: +(m[4] ?? 0), from: ylOf(game, m[5]), placed: ylOf(game, m[6]) };
  }
  function flagSaid(flagged, name, foul, yards) {
    const less = foul.replace(/^Defensive /, "Def. ").replace(/^Offensive /, "Off. ");
    who([foul, name ? shown(name) : (flagged.short ?? flagged.abbr), yards ? yds(yards) : ""].filter(Boolean).join(", "), [less, name ? last(name) : (flagged.short ?? flagged.abbr), yards ? yds(yards) : ""].filter(Boolean).join(", "));
  }

  // A run of the ball: handoff, the burst through its gap, on to where it ended.
  function run({ carrier, endAt }) {
    const hand = at(0, 0.5);
    c.at(snapAt).leg(220, line(at(0), hand), { ease: E.out });
    c.actor("rb", off.id, last(carrier), hand, snapAt + 120);
    say("Run", c.t);
    const yards = (endAt - los) * fwd;
    const dur = clamp(520 + Math.abs(yards) * 26, 640, 1700);
    return c.leg(dur, line(hand, { yl: endAt, f: 0.5 }), { ease: E.burst, trail: { kind: "solid", team: off.id }, carrier: "rb" });
  }
  // A throw: the dropback, a beat, the ball in the air to where it's caught (or not).
  function throwTo({ name, to, deep }) {
    c.actor("qb", off.id, last(name), at(0), 0);
    const back = deep ? 6.5 : 3;
    c.at(snapAt).leg(deep ? 520 : 300, line(at(0), at(-back)), { ease: E.out, carrier: "qb" });
    c.wait(deep ? 260 : 120);
    const from = at(-back);
    const dist = Math.abs(to.yl - from.yl);
    const dur = clamp((deep ? 600 : 330) + dist * (deep ? 13 : 11), 420, 1400);
    const l = c.leg(dur, line(from, to), { ease: E.lin, h: arc(deep ? clamp(dist * 0.55, 14, 30) : clamp(dist * 0.35, 4, 9)), trail: { kind: "dashed" }, spin: "spiral" });
    c.fadeActor("qb", l.t1, 0.45);
    return l;
  }

  if (kind === "run") {
    const m = new RegExp(`(${NM}) (?:scrambles )?(left end|left tackle|left guard|up the middle|right guard|right tackle|right end|left side|right side)`).exec(text);
    const carrier = m?.[1] ?? new RegExp(`(${NM})`).exec(text)?.[1], gap = m?.[2] ?? "";
    const yards = p.statYardage ?? 0, ran = /scrambles/.test(text) ? " scrambles" : "";
    const endAt = td && !loose ? into(off) : (moved ? stopped : endYl(p.end)) ?? los + fwd * yards;
    who(`${shown(carrier)}${ran}${gap && `, ${gap}`}`, `${last(carrier)}${ran}${gap && `, ${gap}`}`);
    if (yards < 0 && !td) {
      // Met at the line and driven back.
      const g = GAP[gap] ?? 0.5;
      const hand = at(0);
      c.at(snapAt).leg(220, line(at(0), hand), { ease: E.out });
      c.actor("rb", off.id, last(carrier), hand, snapAt + 120);
      say("Run", c.t);
      const hit = at(0.6);
      const tk = new RegExp(`\\((${NM})`).exec(text)?.[1];
      c.actor("tk", def.id, last(tk), at(2.4, lane(g) + (lane(g) > 0.5 ? -0.12 : 0.12)), c.t - 200);
      c.actors.tk.noFocus = true;
      c.leg(380, line(hand, hit), { ease: E.burst, trail: { kind: "solid", team: off.id }, carrier: "rb" });
      c.move("tk", c.t - 380, c.t, { yl: hit.yl + fwd * 0.9, f: hit.f }, E.out);
      c.e("ring", { t: c.t, p: hit }).e("shake", { t: c.t, ms: 150 });
      c.wait(140);
      c.leg(360, line(hit, { yl: endAt, f: hit.f }), { ease: E.out, trail: { kind: "solid", team: off.id }, carrier: "rb" });
      c.move("tk", c.t - 360, c.t, { yl: endAt + fwd * 0.9, f: hit.f }, E.out);
      land(c.t, endAt);
      if (!loose) c.e("yards", { t: c.t, text: plus(yards) });
      R(`Run −${Math.abs(yards)}`, `${shown(carrier)}${gap && ` · ${gap}`}`);
    } else {
      const l = run({ carrier, endAt });
      if (td && !loose) {
        // The moment it crosses the goal line, not when the runner stops.
        const crossU = Math.abs(atkGoal - los) / Math.abs(endAt - los);
        land(lerp(l.t0, l.t1, clamp(crossU * 0.9, 0, 1)), atkGoal);
        scores("Touchdown", off);
        R("Touchdown", `${shown(carrier)} · ${yards}-yd run`);
        who(`${shown(carrier)}, ${yards}-yard run${tried}`);
      } else {
        land(l.t1, endAt);
        if (!loose) c.e("yards", { t: l.t1, text: plus(yards) });
        R(yards === 0 ? "Run · no gain" : `Run +${yards}`, `${shown(carrier)}${gap && ` · ${gap}`}`);
      }
    }
    if (loose) comesLoose({ from: { yl: endAt, f: 0.5 }, side: off, name: carrier, id: "rb" });
  }

  if (kind === "pass" || kind === "incomplete" || kind === "interception") {
    const m = new RegExp(`(${NM}) pass (?:incomplete ?)?(?:(short|deep) (left|middle|right))?(?: ?(?:to|intended for) (${NM}))?`).exec(text);
    const name = m?.[1], deep = m?.[2] === "deep", side = m?.[3] ?? "middle", target = m?.[4];
    const way = m?.[2] ? `, ${m[2]} ${side}` : "";
    const f = lane(SIDE[side]);
    // Caught, and thrown back to somebody else who ran on with it ("... to SF 20 for 2 yards. Lateral to D.Samuel for 80 yards, TOUCHDOWN."): each has his own yards in ESPN's words, and the play's are all
    // of them. (It said 2 yards, and drew an 82-yard throw.)
    const thrownOn = kind === "pass" ? [...text.matchAll(new RegExp(`Lateral to (${NM})[^.]*? for (-?\\d+) yards?`, "g"))] : [];
    if (thrownOn.length) {
      const own = p.statYardage ?? 0, yards = own + thrownOn.reduce((n, x) => n + Number(x[2]), 0), runner = thrownOn.at(-1)[1];
      const endAt = td ? into(off) : endYl(p.end) ?? los + fwd * yards;
      const caught = { yl: los + fwd * own, f }, back = { yl: caught.yl - fwd * 2, f: lerp(f, 0.5, 0.55) };
      const l = throwTo({ name, to: caught, deep });
      c.actor("wr", off.id, last(target), caught, lerp(l.t0, l.t1, 0.55));
      c.e("ring", { t: l.t1, p: caught, soft: true }).wait(120);
      say("Catch", l.t1);
      const toss = c.leg(300, line(caught, back), { h: arc(5), trail: { kind: "dashed" } });
      c.actor("lat", off.id, last(runner), back, lerp(toss.t0, toss.t1, 0.4));
      const far = Math.abs(endAt - back.yl);
      const r = c.leg(clamp(300 + far * 17, 400, 1700), line(back, { yl: endAt, f: back.f }), { ease: E.lin, trail: { kind: "solid", team: off.id }, carrier: "lat" });
      say("Run", r.t0);
      // (Three of them: by surname, so the line's whole on a narrow phone.)
      const by = [name, target, runner].map((x) => last(x)).join(" → ");
      if (td) {
        land(lerp(r.t0, r.t1, clamp(Math.abs(atkGoal - back.yl) / (far || 1), 0, 1)), atkGoal);
        scores("Touchdown", off);
        R("Touchdown", `${by} · ${yards} yds`);
        who(`${by}, ${yds(yards)}${tried}`);
      } else {
        land(r.t1, endAt);
        c.e("yards", { t: r.t1, text: plus(yards) });
        R(yards > 0 ? `Pass +${yards}` : yards < 0 ? `Pass −${-yards}` : "Pass · no gain", by);
        who(by);
      }
    } else if (kind === "pass") {
      const yards = p.statYardage ?? 0;
      const endAt = td && !loose ? into(off) : (moved ? stopped : endYl(p.end)) ?? los + fwd * yards;
      const yac = p.yardsAfterCatch ?? (deep ? 4 : 3);
      const catchYl = td && !loose && yac < 3 ? atkGoal + fwd * 2 : endAt - fwd * Math.min(yac, Math.abs(endAt - los));
      const fEnd = oob(SIDE[side]) ?? lerp(f, 0.5, 0.2);
      const l = throwTo({ name, to: { yl: catchYl, f }, deep });
      c.actor("wr", off.id, last(target), { yl: catchYl, f }, lerp(l.t0, l.t1, 0.55));
      c.e("ring", { t: l.t1, p: { yl: catchYl, f }, soft: true });
      say("Catch", l.t1);
      const yacYds = Math.abs(endAt - catchYl);
      const r = c.leg(clamp(220 + yacYds * 38, 260, 1100), line({ yl: catchYl, f }, { yl: endAt, f: fEnd }), { ease: E.outQ, trail: { kind: "solid", team: off.id }, carrier: "wr" });
      if (td && !loose) {
        const crossT = yacYds > 0.5 ? lerp(r.t0, r.t1, clamp(Math.abs(atkGoal - catchYl) / yacYds, 0, 1)) : l.t1;
        land(Math.max(l.t1, crossT), atkGoal);
        scores("Touchdown", off);
        R("Touchdown", `${shown(name)} → ${shown(target)} · ${yards} yd${yards === 1 ? "" : "s"}`);
        who(`${shown(name)} → ${shown(target)}, ${yds(yards)}${tried}`, `${last(name)} → ${last(target)}, ${yds(yards)}${tried}`);
      } else {
        land(r.t1, endAt);
        if (!loose) c.e("yards", { t: r.t1, text: plus(yards) });
        R(yards > 0 ? `Pass +${yards}` : yards < 0 ? `Pass −${-yards}` : "Pass · no gain", `${shown(name)} → ${shown(target)}`);
        who(`${shown(name)} → ${shown(target)}${way}`, `${last(name)} → ${last(target)}${way}`);
      }
      if (loose) comesLoose({ from: { yl: endAt, f }, side: off, name: target, id: "wr" });
    } else if (kind === "incomplete") {
      const tYl = los + fwd * (deep ? 24 : 8);
      const l = throwTo({ name, to: { yl: tYl, f }, deep });
      c.actor("wr", off.id, last(target), { yl: tYl + fwd * 1.5, f: f + (f > 0.5 ? 0.05 : -0.05) }, lerp(l.t0, l.t1, 0.6));
      // Off the hands, two bounces, still.
      c.leg(620, line({ yl: tYl, f }, { yl: tYl + fwd * 2.2, f: f + 0.04 }), { ease: E.out, h: bounce(5), spin: "roll" });
      land(l.t1, los);
      c.e("xmark", { t: l.t1 + 80, p: { yl: tYl, f } });
      c.e("ballTo", { t: c.t + 500, p: at(0) });
      say("Incomplete", l.t1 + 60, "big");
      R("Incomplete", `${shown(name)} → ${target ? shown(target) + ", " : ""}${deep ? "deep" : "short"} ${side}`);
      who(`${shown(name)} → ${shown(target)}${way}`, `${last(name)} → ${last(target)}${way}`);
    } else {
      const im = new RegExp(`INTERCEPTED by (${NM})(?: \\[[^\\]]*\\])?(?: \\([^)]*\\))? at (${SPOT})`).exec(text);
      const picker = im?.[1] ?? new RegExp(`INTERCEPTED by (${NM})`).exec(text)?.[1], pickYl = ylOf(game, im?.[2]) ?? los + fwd * 20;
      // Run back all the way: into the end zone they were attacking.
      const backTo = ylOf(game, new RegExp(`INTERCEPTED.*?\\. (?:${NM}) (?:to|pushed ob at|ran ob at) (${SPOT}) for`).exec(text)?.[1]);
      const retEnd = td && !loose ? into(def) : ((moved ? backTo : null) ?? (loose ? pickYl : endYl(p.end)) ?? pickYl);
      const l = throwTo({ name, to: { yl: pickYl, f }, deep });
      c.actor("wr", off.id, last(target), { yl: pickYl + fwd * 2.5, f: f + (f > 0.5 ? -0.07 : 0.07) }, lerp(l.t0, l.t1, 0.5));
      c.actor("db", def.id, last(picker), { yl: pickYl, f }, lerp(l.t0, l.t1, 0.8));
      c.e("shake", { t: l.t1, ms: 200 }).e("ring", { t: l.t1, p: { yl: pickYl, f }, team: def.id }).e("flip", { t: l.t1, team: def.id });
      say("Interception", l.t1, "big");
      c.wait(200);
      const ret = Math.round(td && !loose ? Math.abs((def.home ? 100 : 0) - pickYl) : (retEnd - pickYl) * -fwd);
      const r = c.leg(clamp(260 + Math.abs(ret) * 40, 320, 1400), line({ yl: pickYl, f }, { yl: retEnd, f }), { ease: E.outQ, trail: { kind: "solid", team: def.id }, carrier: "db" });
      land(r.t1, retEnd);
      who(`${shown(picker)} picks off ${shown(name)}`, `${last(picker)} picks off ${last(name)}`);
      if (loose) comesLoose({ from: { yl: retEnd, f }, side: def, name: picker, id: "db", first: `${shown(picker)} picks it off and fumbles`, brief: `${last(picker)} picks it, fumbles` });
      else if (td) {
        scores("Touchdown", def);
        R("Touchdown", `${shown(picker)} · ${ret}-yd interception`, def.id);
        who(`${shown(picker)} picks off ${shown(name)}, ${yds(ret)}${tried}`, `${last(picker)} picks off ${last(name)}, ${yds(ret)}${tried}`);
      } else {
        // (A touchback: caught in the end zone and down there.)
        if (/Touchback/.test(text)) c.e("ballTo", { t: c.t + 300, p: { yl: endYl(p.end) ?? retEnd, f: 0.5 } });
        else if (ret) c.e("yards", { t: r.t1, text: `${ret < 0 ? `−${-ret}` : ret}-yd return`, team: def.id });
        R("Intercepted", `${shown(picker)} · ${ret ? `${ret}-yd return` : "no return"}`, def.id);
      }
    }
  }

  if (kind === "sack" || (kind === "safety" && / sacked /.test(text))) {
    const m = new RegExp(`(${NM}) sacked (?:(?:ob )?at (${SPOT})|in End Zone) for (-?\\d+) yards?(?:,? SAFETY)?(?: \\((${NM})(?:(;) (${NM}))?)?`).exec(text);
    const name = m?.[1] ?? new RegExp(`(${NM}) sacked`).exec(text)?.[1], yards = Math.abs(p.statYardage ?? +(m?.[3] ?? -6));
    const by = [m?.[4], m?.[6]].filter(Boolean), rusher = by[0];
    const spot = kind === "safety" ? (off.home ? -2.5 : 102.5) : (moved ? stopped : endYl(p.end)) ?? los - fwd * yards;
    c.actor("qb", off.id, last(name), at(0), 0);
    c.at(snapAt).leg(560, line(at(0), { yl: spot + fwd * 0.6, f: 0.5 }), { ease: E.out, carrier: "qb" });
    const from = { yl: los + fwd * 1.5, f: 0.22 };
    if (rusher) {
      c.actor("rush", def.id, last(rusher), from, snapAt);
      c.move("rush", snapAt + 140, c.t + 160, { yl: spot + fwd * 1.4, f: 0.47 }, E.inOut);
    }
    c.wait(160);
    c.leg(220, line({ yl: spot + fwd * 0.6, f: 0.5 }, { yl: spot, f: 0.52 }), { ease: E.out, carrier: "qb" });
    c.e("ring", { t: c.t - 220, p: { yl: spot, f: 0.5 }, team: def.id }).e("shake", { t: c.t - 220, ms: 180 });
    if (rusher) c.focus("rush", c.t);
    land(c.t, spot);
    // ("(D.Harmon; K.White)": half each.)
    const sack = by.length > 1 ? "sack" : "sacks";
    who(rusher ? `${by.map(shown).join(" and ")} ${sack} ${shown(name) || "the quarterback"}` : `${shown(name)}, sacked`, rusher ? `${by.map(last).join(" and ")} ${sack} ${last(name) || "the quarterback"}` : `${last(name)}, sacked`);
    if (kind === "safety") {
      scores("Safety", def);
      R("Safety", `${shown(rusher)} sacks ${shown(name)}`, def.id);
    } else {
      say("Sack", c.t, "big");
      if (!loose) c.e("yards", { t: c.t, text: plus(-yards) });
      R(yards ? `Sack −${yards}` : "Sack", by.map(shown).join(" and "), def.id);
      if (loose) comesLoose({ from: { yl: spot, f: 0.52 }, side: off, name, id: "qb", ...(rusher && { first: ctx.line[0], brief: ctx.line[1] }) });
    }
  } else if (kind === "safety") {
    // Any other way: the ball back into the end zone it came from.
    const name = new RegExp(`(${NM})`).exec(text)?.[1];
    c.actor("by", def.id, "", at(0), 0);
    c.at(snapAt).leg(900, line(at(0), { yl: off.home ? -2.5 : 102.5, f: 0.5 }), { ease: E.out });
    land(c.t, off.home ? -2.5 : 102.5);
    scores("Safety", def);
    R("Safety", shown(name), def.id);
    who(shown(name));
  }

  if (kind === "badsnap") {
    // The snap itself got away: back to where it was dropped, and loose there.
    const m = new RegExp(`(${NM}) (?:Aborted\\. (?:(${NM}) )?)?FUMBLES(?: \\(Aborted\\))? at (${SPOT})`).exec(text);
    const name = m?.[1], drop = ylOf(game, m?.[3]) ?? los - fwd * 5;
    c.actor("qb", off.id, last(name), { yl: drop, f: 0.5 }, 0);
    c.at(snapAt).leg(360, line(at(0), { yl: drop, f: 0.5 }), { ease: E.out, h: arc(2) });
    if (loose) comesLoose({ from: { yl: drop, f: 0.5 }, side: off, name, id: "qb", first: "Bad snap", brief: "Bad snap" });
    else {
      say("Fumble", c.t, "big");
      land(c.t, drop);
      R("Fumble · kept", shown(name), off.id);
      who(`Bad snap, ${shown(name)}`);
    }
  }

  if (kind === "punt" || kind === "kickoff") {
    const recv = def, punt = kind === "punt", onside = / kicks onside /.test(text), blocked = /punt is BLOCKED/.test(text);
    const m = new RegExp(punt ? `(${NM}) punts (\\d+) yards? to ()(${SPOT}|end zone)` : `(${NM}) kicks (?:onside )?(\\d+) yards?(?: from (${SPOT}))? to (?:landing zone to )?(${SPOT}|end zone)`).exec(text);
    const kicker = m?.[1] ?? new RegExp(`(${NM})`).exec(text)?.[1];
    const yards = +(m?.[2] ?? (punt ? 40 : 60));
    const kickFrom = punt ? los - fwd * 14 : (ylOf(game, m?.[3]) ?? los);
    const landAt = m?.[4] === "end zone" ? into(off) + (punt ? 0 : fwd * 2) : (ylOf(game, m?.[4]) ?? (punt ? los : kickFrom) + fwd * yards);
    const fair = /fair catch by/.test(text), touchback = /Touchback/.test(text), muffed = /MUFFS/.test(text);
    const short = /short of landing zone/.test(text), downed = new RegExp(`downed by (?:[A-Z]{2,4}-)?(${NM})`).exec(text);
    const away2 = !muffed && !short && /, out of bounds/.test(text);
    const rm = new RegExp(`\\. (${NM})(?: \\([^)]*\\))? (?:to|pushed ob at|ran ob at) (${SPOT}) for (-?\\d+|no gain)`).exec(text);
    let returner = rm?.[1] ?? null;
    if (muffed) returner = new RegExp(`(${NM}) MUFFS`).exec(text)?.[1] ?? returner;
    if (fair) returner = new RegExp(`fair catch by (${NM})`).exec(text)?.[1];
    if (td && !loose) returner = new RegExp(`(${NM}) for \\d+ yards?, TOUCHDOWN`).exec(text)?.[1] ?? returner;
    const fLand = 0.5 + (punt ? 0.06 : -0.05);
    if (punt) {
      c.at(snapAt).leg(260, line(at(0), { yl: kickFrom, f: 0.5 }), { ease: E.lin, h: arc(1.5) });
      c.actor("k", off.id, last(kicker), { yl: kickFrom, f: 0.5 }, snapAt - 120);
      c.wait(240);
    } else {
      c.actor("k", off.id, last(kicker), { yl: kickFrom - fwd * 3, f: 0.5 }, 0);
      c.move("k", snapAt - 40, snapAt + 300, { yl: kickFrom - fwd * 0.4, f: 0.5 }, E.inOut);
      c.at(snapAt + 300);
    }
    say(punt ? "Punt" : onside ? "Onside kick" : "Kickoff", c.t);
    // Who it went from and to, and how far; where it ended is beside the ball.
    const went = (far) => who(`${shown(kicker)}${returner ? ` → ${shown(returner)}` : ""}, ${far}`, `${last(kicker)}${returner ? ` → ${last(returner)}` : ""}, ${far}`);
    if (blocked) {
      c.fadeActor("k", c.t + 200, 0.4);
      comesLoose({ from: { yl: kickFrom + fwd, f: 0.5 }, side: off, name: kicker, word: "Blocked", first: loose.by ? `${shown(loose.by)} blocks it` : "Blocked", brief: loose.by ? `${last(loose.by)} blocks it` : "Blocked" });
      // (On 4th down it's the other side's whoever falls on it.)
      if (!loose.side || loose.side === off) c.e("flip", { t: c.t + 200, team: ctx.after.team });
      R("Punt · blocked", ctx.result.l2, ctx.after.team);
    } else {
      const hang = onside ? 800 : punt ? 1500 : 1650;
      const kick = c.leg(hang, line({ yl: kickFrom, f: 0.5 }, { yl: landAt, f: fLand }), { ease: E.lin, h: onside ? bounce(9) : arc(punt ? 34 : 30), trail: { kind: "dotted" }, spin: "tumble" });
      c.fadeActor("k", kick.t0 + 400, 0.4);
      const kept = onside && /RECOVERED by/.test(text) && ctx.after.team === off.id;
      if (!kept) c.e("flip", { t: kick.t1, team: recv.id });
      let line2;
      // One that's nobody's to run back: where it came down, said beside it.
      const dead = (word, t = kick.t1) => {
        land(t, landAt);
        c.e("yards", { t, text: `${word} ${spotSaid(landAt)}`, at: { yl: landAt, f: fLand } });
        line2 = `${word} ${spotSaid(landAt)}`;
        went(yds(yards));
      };
      const placed = endYl(p.end) ?? p.next?.start?.yardLine ?? null;
      if (touchback) {
        c.leg(520, line({ yl: landAt, f: fLand }, { yl: landAt + fwd * 3, f: fLand + 0.03 }), { ease: E.out, h: bounce(4), spin: "roll" });
        say("Touchback", kick.t1 + 200);
        const to = tacked?.from ?? placed;
        if (to != null) c.e("ballTo", { t: c.t + 450, p: { yl: to, f: 0.5 } });
        land(kick.t1 + 200, to);
        line2 = `Touchback · ${to == null ? recv.abbr : spotSaid(to)}`;
        went(`${yds(yards)}`);
      } else if (fair) {
        c.actor("pr", recv.id, last(returner), { yl: landAt, f: fLand }, kick.t1 - 380);
        c.e("ring", { t: kick.t1, p: { yl: landAt, f: fLand }, soft: true });
        say("Fair catch", kick.t1);
        land(kick.t1, landAt);
        line2 = `Fair catch · ${shown(returner)}`;
        went(yds(yards));
      } else if (away2 || short) {
        c.leg(420, line({ yl: landAt, f: fLand }, { yl: landAt + fwd * 2, f: short ? fLand + 0.05 : 0.97 }), { ease: E.out, h: bounce(3), spin: "roll" });
        say(short ? "Too short" : "Out of bounds", kick.t1);
        dead(short ? "Short at" : "Out at", kick.t1);
        // (A kickoff that does either is theirs at the 40.)
        if (!punt && placed != null) c.e("ballTo", { t: c.t + 700, p: { yl: placed, f: 0.5 } });
      } else if (muffed) {
        c.actor("pr", recv.id, last(returner), { yl: landAt, f: fLand }, kick.t1 - 380);
        const got = comesLoose({ from: { yl: landAt, f: fLand }, side: recv, name: returner, id: "pr", first: `${shown(returner)} drops it`, brief: `${last(returner)} drops it` });
        if (got.ran >= 1 && !td) {
          say("Return", got.t);
          c.e("yards", { t: ctx.land, text: yds(Math.round(got.ran)), team: got.has.id });
        }
        line2 = ctx.result.l2;
      } else if (returner && (rm || td)) {
        const retEnd = td ? into(recv) : ylOf(game, rm[2]), ret = td ? Math.round(Math.abs((recv.home ? 100 : 0) - landAt)) : rm[3] === "no gain" ? 0 : +rm[3];
        c.actor("pr", recv.id, last(returner), { yl: landAt, f: fLand }, kick.t1 - 380);
        c.e("ring", { t: kick.t1, p: { yl: landAt, f: fLand }, soft: true });
        const r = c.leg(clamp(300 + Math.abs(ret) * 34, 420, 1500), line({ yl: landAt, f: fLand }, { yl: retEnd, f: fLand }), { ease: E.outQ, trail: { kind: "solid", team: recv.id }, carrier: "pr" });
        land(r.t1, retEnd);
        if (ret || td) say("Return", r.t0);
        line2 = `${shown(returner)} · ${ret ? `${ret < 0 ? `−${-ret}` : ret}-yd return` : "no return"}`;
        went(yds(yards));
        if (td) {
          scores("Touchdown", recv);
          who(`${shown(returner)}, ${ret}-yard return${tried}`);
        } else if (loose) {
          comesLoose({ from: { yl: retEnd, f: fLand }, side: recv, name: returner, id: "pr" });
          line2 = ctx.result.l2;
        } else c.e("yards", { t: r.t1, text: ret ? `${ret < 0 ? "−" : ""}${yds(Math.abs(ret))}` : "No return", team: recv.id });
      } else if (kept) {
        const by = new RegExp(`RECOVERED by (?:[A-Z]{2,4}-)?(${NM})`).exec(text)?.[1];
        land(kick.t1, landAt);
        line2 = `${shown(by)} recovers`;
        who(`${shown(kicker)}, and ${shown(by)} gets it back`, `${last(kicker)}, and ${last(by)} gets it back`);
      } else {
        // Downed, or nothing said of anybody running with it.
        c.leg(360, line({ yl: landAt - fwd, f: fLand }, { yl: landAt, f: fLand }), { ease: E.out, h: bounce(3), spin: "roll" });
        dead("Down at");
        if (downed) line2 += `, ${shown(downed[1])}`;
      }
      R(td ? "Touchdown" : touchback && !punt ? "Kickoff" : `${punt ? "Punt" : onside ? "Onside kick" : "Kickoff"} ${yards} yds`, line2, touchback ? null : (ctx.after.team ?? recv.id));
    }
  }

  if (kind === "fg") {
    const m = new RegExp(`(${NM}) (\\d+) yard field goal is (GOOD|No Good|BLOCKED)(?: \\((${NM})\\))?(?:, (Wide Right|Wide Left|Short|Blocked|Hit [A-Za-z ]+?)(?=[,.]|$))?`).exec(text);
    const kicker = m?.[1], yards = +(m?.[2] ?? 40), good = /field goal is GOOD/.test(text), blocked = m?.[3] === "BLOCKED" || m?.[5] === "Blocked", miss = blocked ? "blocked" : (m?.[5] ?? "").toLowerCase();
    const hold = at(-7);
    const endLine = off.home ? 110 : -10;
    const half = 3.08 / 53.3;
    const off2 = /right/.test(miss) ? 1 : /left/.test(miss) ? -1 : 0;
    const fEnd = good || !off2 ? 0.5 : lane(0.5 + off2 * (half + (/hit/.test(miss) ? 0 : 0.05)));
    c.at(snapAt).leg(200, line(at(0), hold), { ease: E.lin, h: arc(1) });
    c.actor("k", off.id, last(kicker), { yl: hold.yl - fwd * 2, f: 0.5 }, 0);
    c.wait(160);
    say("Field goal", c.t, "big");
    const how = good ? "" : blocked ? (m?.[4] ? `, blocked by ${shown(m[4])}` : ", blocked") : miss ? `, ${miss.replace(/^hit /, "off the ").replace("upright", "post").replace("crossbar", "bar")}` : "";
    who(`${shown(kicker)} from ${yards} yards${how}`, `${last(kicker)} from ${yards}${how}`);
    if (blocked) {
      const hit = { yl: los + fwd * 0.5, f: 0.5 };
      c.leg(260, line(hold, hit), { ease: E.lin, h: arc(3), trail: { kind: "dotted" }, spin: "tumble" });
      if (m?.[4]) c.actor("ff", def.id, last(m[4]), { yl: los + fwd * 1.4, f: 0.44 }, c.t - 160);
      c.e("ring", { t: c.t, p: hit, team: def.id }).e("shake", { t: c.t, ms: 180 });
      say("Blocked", c.t, "big", true);
      land(c.t, null);
      c.leg(700, line(hit, { yl: los - fwd * 4, f: 0.62 }), { ease: E.out, h: bounce(6), spin: "wobble" });
      c.e("flip", { t: c.t, team: def.id });
    } else {
      const toYl = miss === "short" ? endLine - fwd * 4 : endLine + fwd * 1.5;
      const k = c.leg(1150, line(hold, { yl: toYl, f: fEnd }), { ease: E.out, h: arc(26), trail: { kind: "dotted" }, spin: "tumble" });
      const crossT = lerp(k.t0, k.t1, 0.82);
      c.e("posts", { t: crossT, good, side: off.home ? "left" : "right", missF: fEnd });
      land(crossT, null);
      if (good) c.e("caption", { t: crossT + 80, hold: 1400, text: "It's good", team: off.id });
      else {
        say("No good", crossT + 60, "big");
        c.e("flip", { t: crossT + 300, team: def.id });
      }
    }
    R(good ? "Field goal · good" : blocked ? "Field goal · blocked" : "Field goal · no good", `${shown(kicker)} · ${yards} yds${miss && !blocked ? `, ${miss}` : ""}`);
  }

  if (kind === "flag" || kind === "flag-wiped") {
    const fm = flagIn(text);
    // Both sides' fouls: nobody's walked anywhere, and the down's played again.
    const both = /offsetting/i.test(text) && !fm;
    const named = fm ?? (() => { const m = new RegExp(`PENALTY on ([A-Z]{2,4})(?:-(${NM}))?, ([^,]+)`).exec(text); return m && { side: teamOfCode(game, m[1]), name: m[2], foul: m[3] }; })();
    const flagged = named?.side ?? off, foul = named?.foul ?? "Penalty", yards = both ? 0 : (fm?.yards ?? 5), from = fm?.from ?? los;
    const to = both ? los : (p.end?.yardLine ?? from + (flagged === off ? -fwd : fwd) * yards);
    let t0 = snapAt;
    if (kind === "flag-wiped") {
      // The play that didn't count, as a ghost.
      const pm = new RegExp(`(${NM}) pass (short|deep) (left|middle|right) to (${NM}) (?:to|ran ob at|pushed ob at) (${SPOT}) for (-?\\d+)`).exec(text);
      if (pm) {
        const f = lane(SIDE[pm[3]]);
        const endAt = ylOf(game, pm[5]);
        const catchYl = endAt - fwd * Math.min(1, Math.abs(endAt - los));
        c.actor("qb", off.id, last(pm[1]), at(0), 0, { ghost: true });
        c.actors.qb.ghost = true;
        c.at(snapAt).leg(300, line(at(0), at(-3)), { ease: E.out, carrier: "qb", ghost: true });
        c.wait(100);
        const l = c.leg(560, line(at(-3), { yl: catchYl, f }), { h: arc(6), trail: { kind: "dashed", ghost: true }, spin: "spiral" });
        c.actor("wr", off.id, last(pm[4]), { yl: catchYl, f }, lerp(l.t0, l.t1, 0.55), { ghost: true });
        c.leg(300, line({ yl: catchYl, f }, { yl: endAt, f: oob(SIDE[pm[3]]) ?? f }), { trail: { kind: "solid", team: off.id, ghost: true }, carrier: "wr" });
        c.e("ghost", { t: c.t + 520 });
        t0 = c.t + 60;
      }
    }
    throwFlag(t0, { flagged, yards, from, to, ball: off });
    const extra = p.end?.down === 1 && p.start?.down !== 1 && flagged !== off ? ", 1st down" : "";
    R(`⚑ ${foul.length > 18 ? foul.replace(/^Defensive /, "Def. ").replace(/^Offensive /, "Off. ") : foul}`, both ? "both sides, the down's played again" : `${named?.name ? shown(named.name) : flagged.short ?? flagged.abbr} · ${yards} yds${extra}`, flagged.id);
    if (both) who("Fouls on both sides, played again");
    else flagSaid(flagged, named?.name, foul, yards);
  }

  if (kind === "kneel" || kind === "spike") {
    const kneel = kind === "kneel", name = new RegExp(`(${NM}) (?:kneels|spiked)`).exec(text)?.[1] ?? new RegExp(`(${NM})`).exec(text)?.[1];
    c.actor("qb", off.id, last(name), at(0), 0);
    c.at(snapAt).leg(360, line(at(0), at(-1)), { ease: E.out, carrier: "qb" });
    say(kneel ? "Kneel" : "Spike", c.t - 160);
    if (kneel) c.e("kneel", { t: c.t - 160 });
    else {
      c.leg(160, line(at(-1), at(0.4)), { ease: E.lin });
      c.e("ring", { t: c.t, p: at(0.4), soft: true });
      c.e("ballTo", { t: c.t + 500, p: at(0) });
    }
    land(c.t, kneel ? los - fwd : los);
    R(kneel ? "Kneel" : "Spike", `${shown(name)} · ${kneel ? "the clock runs" : "the clock stops"}`);
    who(`${shown(name)}, ${kneel ? "to run the clock" : "to stop the clock"}`);
  }

  if (kind === "break") {
    const m = /Timeout #(\d) by ([A-Z]{2,4})/.exec(text);
    const team = m ? teamOfCode(game, m[2]) : null, by = /^Timeout ([A-Z][^,#]*),/.exec(text)?.[1], said = m ? "Timeout" : (p.say ?? p.type);
    land(200, null);
    say(/^Two-minute/i.test(said) ? "Two minute warning" : /^End of the/.test(said) ? "End of quarter" : said.replace(/^End period$/i, "End of quarter"), 60, "stop");
    // (At the half the down it ended on is nobody's any more, nor is it once the game's over, or stops to be played on.)
    const over = p.say === "Halftime" ? "2nd half next" : p.say === "Final" ? "Final" : p.say === "Overtime" ? "Overtime next" : null;
    ctx.after = over ? { ...ctx.before, dd: over, at: "", dist: null, down: null, none: true } : ctx.before;
    R(said, m ? `${3 - +m[1]} left` : "", team?.id ?? null);
    who(team ? `${team.short ?? team.abbr}, ${3 - +m[1]} left` : (by ?? ""));
  }

  if (kind === "score" || kind === "other") {
    // Words we've no reading for: the ball goes where the play left it, and if there are points in it they're said.
    const name = new RegExp(`(${NM})`).exec(text)?.[1], by = kind === "score" ? new RegExp(`(${NM}) for (\\d+) yards?, TOUCHDOWN`).exec(text) : null;
    const end = ctx.pts >= 6 ? into(scorer) : endYl(p.end);
    if (end != null && Math.abs(end - los) > 0.5) c.at(snapAt).leg(clamp(420 + Math.abs(end - los) * 22, 500, 1700), line(at(0), { yl: end, f: 0.5 }), { ease: E.outQ, trail: { kind: "solid", team: ctx.pts ? scorer.id : off.id } });
    else c.at(snapAt + 300);
    land(c.t, ctx.pts >= 6 ? (scorer.home ? 100 : 0) : end);
    if (ctx.pts >= 6) scores("Touchdown", scorer);
    else if (ctx.pts) say(ctx.pts === 3 ? "Field goal" : ctx.pts === 2 ? "Two points" : "Extra point", c.t, "big");
    if (ctx.pts) R(ctx.pts >= 6 ? "Touchdown" : ctx.pts === 3 ? "Field goal · good" : ctx.pts === 2 ? "Two points" : "Extra point", by ? `${shown(by[1])} · ${by[2]} yds` : shown(name), scorer.id);
    who(by ? `${shown(by[1])}, ${yds(+by[2])}${tried}` : ctx.pts ? shown(name) : "");
  }

  // A flag on a play that counts: thrown once it's over, the yards walked from its spot.
  if (tacked && tacked.from != null && tacked.yards && ctx.after.yl != null) {
    const t0 = Math.max(c.t, ctx.land) + 260, ball = ctx.after.team === home.id ? home : away;
    for (const e of c.ev) if (e.type === "yards") e.until = t0;
    for (const e of c.ev) if (e.type === "yards" && !e.at) e.at = { yl: ctx.landYl, f: c.legs.at(-1)?.path(1).f ?? 0.5 };
    throwFlag(t0, { flagged: tacked.side, yards: tacked.yards, from: tacked.from, to: ctx.after.yl, ball });
    flagSaid(tacked.side, tacked.name, tacked.foul, tacked.yards);
  }

  // The landing: the yards first, then the new spots and the next down, then who did it (R5).
  const L = ctx.land ?? c.t;
  ctx.losFrom = los;
  ctx.losTo = ctx.after.yl ?? los;
  ctx.ltgFrom = ltgOf(ctx.before, game);
  ctx.ltgTo = ltgOf(ctx.after, game);
  ctx.tLine = L + 150;
  ctx.tHead = L + 320;
  ctx.tResult = L + 440;
  ctx.tScore = ctx.pts ? L : null;
  // A new set of downs: 1st after a later one, or the line reached on 1st itself, or a flag that gives one. (A false start's 1st & 15 isn't; nor is the same down played again.)
  const same = ctx.after.team === ctx.before.team && !ctx.pts && !/^(?:break|punt|kickoff)$/.test(kind), went = same ? (ctx.after.yl - los) * fwd : 0;
  ctx.firstDown = same && !ctx.lost && ctx.after.down === 1 && ctx.before.down >= 1 && (ctx.before.down > 1 || went >= (ctx.before.dist ?? 99) || (!!ctx.flagged && ctx.flagged !== off && went > 0 && ctx.after.dist >= 10));
  // Stopped on 4th: the ball's the other side's with nobody having taken it.
  const over = ctx.before.down === 4 && !ctx.pts && !ctx.lost && ctx.after.team !== ctx.before.team && /^(?:run|pass|incomplete|sack|kneel|badsnap)$/.test(kind);
  if (ctx.firstDown || over) say(ctx.firstDown ? "First down" : "Turnover", L + (kind === "incomplete" || kind === "sack" ? 1100 : 150), "big");
  ctx.words = inTurn(words.sort((a, b) => a.t - b.t));
  ctx.line ??= ["", ""];
  c.dur = Math.max(c.t, ...c.ev.map((e) => (e.t ?? e.t1 ?? 0) + (e.hold ?? 0) + 400), ctx.tResult + 300, wordsDone(ctx.words)) + 200;
  return c;
}
/** Who has the ball at t, and when that last changed (each moment it changed hands, or the next snap's side once the ball's down). */
function possAt(c, t) {
  const { ctx } = c;
  const flip = c.ev.filter((e) => e.type === "flip" && t >= e.t).sort((a, b) => a.t - b.t).at(-1);
  const mid = flip?.team ?? ctx.before.team;
  const midSince = flip ? flip.t : -1;
  if (t < ctx.tHead) return { team: mid, since: midSince };
  const team = ctx.after.team ?? mid;
  return { team, since: team === mid ? midSince : ctx.tHead };
}
function ltgOf(state, game) {
  if (!state || state.down == null || state.dist == null || state.yl == null) return null;
  const side = game.sides.find((s) => s.id === state.team);
  const fwd = side?.home ? 1 : -1;
  const goal = side?.home ? 100 : 0;
  const to = state.yl + fwd * state.dist;
  return (fwd > 0 ? to >= goal : to <= goal) ? null : to;
}

/* ---- Reading a clip at t: where everything is ---- */
function scene(c, t) {
  const S = { ball: null, actors: [], trails: [], ev: [], t };
  // The ball: the leg it's on, or the last one it finished.
  let ball = null;
  for (const l of c.legs) {
    if (t < l.t0) break;
    const u = l.ease(clamp((t - l.t0) / (l.t1 - l.t0), 0, 1));
    const g = l.path(u);
    const ahead = l.path(clamp(u + 0.02, 0, 1)), behind = l.path(clamp(u - 0.02, 0, 1));
    ball = { ...g, h: l.h(u), heading: Math.atan2(Yf(ahead.f) - Yf(behind.f), X(ahead.yl) - X(behind.yl)), spin: t < l.t1 ? l.spin : "none", phase: (t - l.t0) / 1000 };
  }
  if (!ball) ball = { yl: c.ctx.los, f: 0.5, h: 0, heading: 0, spin: "none", phase: 0 };
  for (const e of c.ev) if (e.type === "ballTo" && t >= e.t) {
    const u = e.dur ? E.inOut(clamp((t - e.t) / e.dur, 0, 1)) : clamp((t - e.t) / 260, 0, 1);
    const from = e.fromP ?? { yl: ball.yl, f: ball.f };
    if (e.dur) ball = { ...ball, yl: lerp(from.yl, e.p.yl, u), f: lerp(from.f, e.p.f, u), h: 0, spin: "none" };
    else ball = { ...ball, ...(u >= 1 ? e.p : ball), h: 0, spin: "none", o: u < 1 ? 1 - u * 2 : 1 };
  }
  S.ball = ball;
  // People: where their keys put them, or riding the ball while they carry it.
  for (const a of Object.values(c.actors)) {
    let p = a.start;
    for (const m of a.moves) {
      if (t >= m.t1) p = m.p;
      else if (t > m.t0) { const u = m.ease(clamp((t - m.t0) / (m.t1 - m.t0), 0, 1)); p = { yl: lerp(p.yl, m.p.yl, u), f: lerp(p.f, m.p.f, u) }; break; }
      else break;
    }
    let o = clamp((t - a.t0) / 160, 0, 1);
    if (a.noFocus) a.t0f = Infinity;
    for (const fd of a.fades) if (t >= fd.t) { const from = o; o = lerp(from, fd.o, clamp((t - fd.t) / 220, 0, 1)); }
    for (const l of c.legs) if (l.carrier === a.id && t >= l.t0) p = l.path(l.ease(clamp((t - l.t0) / (l.t1 - l.t0), 0, 1)));
    if (o > 0.01) S.actors.push({ ...a, p, o: a.ghost && ghostT(c) != null && t > ghostT(c) ? o * 0.12 : a.ghost ? o * 0.5 : o });
  }
  // One name at a time (R1): the person the play is about now, who came on, took the ball or was made the focus last.
  const gt0 = ghostT(c);
  let focus = null, fT = -1;
  for (const a of S.actors) {
    if (a.ghost && gt0 != null && t > gt0) continue;
    const times = [a.noFocus ? -1 : a.t0, ...(a.focus ?? []), ...c.legs.filter((l) => l.carrier === a.id).map((l) => l.t0)].filter((x) => x <= t);
    const m = Math.max(...times);
    if (m >= fT) { fT = m; focus = a.id; }
  }
  const settledT = (c.ctx.land ?? c.dur) + 650;
  for (const a of S.actors) {
    a.labelO = a.id === focus ? clamp((t - fT) / 150, 0, 1) : 0;
    if (a.id !== focus && t > settledT) a.o *= 0.45;
  }
  S.focus = focus;
  // Trails: each leg that leaves one, as far as the ball has got along it.
  const gt = ghostT(c);
  for (const l of c.legs) {
    if (!l.trail || t <= l.t0) continue;
    const uEnd = l.ease(clamp((t - l.t0) / (l.t1 - l.t0), 0, 1));
    const pts = [];
    const n = Math.max(2, Math.ceil(uEnd * 40));
    for (let i = 0; i <= n; i++) { const u = (i / n) * uEnd; const g = l.path(u); pts.push([X(g.yl), Yf(g.f) - l.h(u)]); }
    const settled = t > c.ctx.land + 600;
    S.trails.push({ ...l.trail, pts, settled, faded: l.trail.ghost && gt != null && t > gt });
  }
  S.ev = c.ev;
  return S;
}
function ghostT(c) { return c.ev.find((e) => e.type === "ghost")?.t ?? null; }

/* ---- Drawing ---- */
const NS = "http://www.w3.org/2000/svg";
const el = (tag, attrs = {}, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); parent?.appendChild(n); return n; };
function turf(svg, game, look) {
  svg.innerHTML = "";
  const defs = el("defs", {}, svg);
  const hatch = el("pattern", { id: "walk", width: 4.5, height: 4.5, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
  el("rect", { width: 1.6, height: 4.5, fill: "#ffc531" }, hatch);
  const shine = el("linearGradient", { id: "shine", x1: 0, x2: 1 }, defs);
  el("stop", { offset: 0, "stop-color": "#fff", "stop-opacity": 0 }, shine); el("stop", { offset: 0.5, "stop-color": "#fff", "stop-opacity": 0.55 }, shine); el("stop", { offset: 1, "stop-color": "#fff", "stop-opacity": 0 }, shine);
  el("rect", { width: W, height: H, fill: "#1b2a20" }, svg);
  for (let y = 0; y < 100; y += 5) if ((y / 5) % 2) el("rect", { x: X(y + 5), y: 0, width: 5 * YD, height: H, fill: "#1f3125" }, svg);
  const g = el("g", { "data-static": "" }, svg);
  for (let y = 5; y < 100; y += 5) el("line", { x1: X(y), x2: X(y), y1: 3, y2: H - 3, stroke: "#fff", "stroke-opacity": y === 50 ? 0.3 : y % 10 ? 0.08 : 0.17, "stroke-width": 1 }, g);
  for (let y = 1; y < 100; y++) if (y % 5) for (const f of [0.406, 0.594]) el("line", { x1: X(y), x2: X(y), y1: Yf(f) - 1.2, y2: Yf(f) + 1.2, stroke: "#fff", "stroke-opacity": 0.13 }, g);
  for (let y = 1; y < 100; y++) for (const yy of [1.5, H - 1.5]) el("line", { x1: X(y), x2: X(y), y1: yy - 1.2, y2: yy + 1.2, stroke: "#fff", "stroke-opacity": 0.12 }, g);
  for (const y of [10, 20, 30, 40, 50, 60, 70, 80, 90]) {
    const n = Math.min(y, 100 - y);
    el("text", { x: X(y), y: H - 9, "text-anchor": "middle", class: "fnum" }, g).textContent = n;
  }
  for (const s of game.sides) {
    const x0 = s.home ? X(0) : X(110);
    el("rect", { x: x0, y: 0, width: 10 * YD, height: H, fill: look[s.id].fill, "data-ez": s.id }, svg);
    for (let k = 0; k < 6; k++) el("line", { x1: x0, x2: x0 + 10 * YD, y1: k * 18 - 6, y2: k * 18 + 24, stroke: "#000", "stroke-opacity": 0.1, "stroke-width": 5 }, svg);
    const cx = x0 + 5 * YD;
    // Its name painted down the end zone, as wide as the field's own numbers leave it room.
    const kit = look[s.id].kit, wide = wideOf(kit.abbr), high = Math.min(19, (H - 26) / wide);
    el("g", { id: `fp-letters-${s.id}` }, defs).innerHTML = lettersInside(kit, look[s.id].fill, true);
    el("use", { href: `#fp-letters-${s.id}`, "data-ezt": s.home ? "right" : "left", "data-ezt-team": s.abbr, transform: `rotate(${s.home ? 90 : -90} ${cx} ${H / 2}) translate(${cx - (wide * high) / 2} ${H / 2 - high / 2}) scale(${high / 1000})` }, svg);
    // The uprights, from above: the crossbar at the end line.
    const px = s.home ? W - 1.6 : 1.6;
    const half = (3.08 / 53.3) * (H - 12);
    el("line", { x1: px, x2: px, y1: H / 2 - half, y2: H / 2 + half, stroke: "#f4f2f8", "stroke-width": 1.8, "stroke-linecap": "round", "data-posts": s.home ? "right" : "left" }, svg);
  }
  el("line", { x1: X(0), x2: X(0), y1: 0, y2: H, stroke: "#fff", "stroke-opacity": 0.55 }, svg);
  el("line", { x1: X(100), x2: X(100), y1: 0, y2: H, stroke: "#fff", "stroke-opacity": 0.55 }, svg);
  const paint = el("g", {}, svg); // on the grass, under every mark of the play
  return {
    paint,
    flood: el("rect", { x: 0, y: 0, width: 10 * YD, height: H, fill: "#fff", opacity: 0 }, svg),
    shineR: el("rect", { x: 0, y: 0, width: 16, height: H, fill: "url(#shine)", opacity: 0 }, svg),
    redzone: el("rect", { x: 0, y: 0, width: 20 * YD, height: H, fill: "#f2545b", opacity: 0 }, svg),
    walk: el("rect", { x: 0, y: 0, width: 0, height: H, fill: "#ffc531", opacity: 0 }, svg),
    losGhost: el("line", { x1: 0, x2: 0, y1: 0, y2: H, stroke: "#fff", "stroke-width": 2, "stroke-dasharray": "4 3", opacity: 0 }, svg),
    trails: el("g", {}, svg),
    marks: el("g", {}, svg),
    los: el("line", { x1: 0, x2: 0, y1: 0, y2: H, stroke: "#fff", "stroke-width": 2, "data-sport-los": "" }, svg),
    arrow: el("path", { d: "M0,-3.5 L5,0 L0,3.5 Z", fill: "#fff" }, svg),
    ltg: el("line", { x1: 0, x2: 0, y1: 0, y2: H, stroke: "#ffc531", "stroke-width": 2.6 }, svg),
    actors: el("g", {}, svg),
    flag: el("g", { opacity: 0 }, svg),
    shadow: el("ellipse", { rx: 7.5, ry: 3.3, fill: "#000", opacity: 0.45 }, svg),
    ball: el("g", {}, svg),
  };
}
function ballShape(g) {
  g.innerHTML = "";
  el("ellipse", { rx: 7.2, ry: 4.4, fill: "#8a4a24", stroke: "#2b160b", "stroke-width": 0.7 }, g);
  const lace = el("g", { "data-lace": "" }, g);
  el("line", { x1: -2.8, x2: 2.8, y1: 0, y2: 0, stroke: "#f4f2f8", "stroke-width": 1 }, lace);
  for (const x of [-1.7, 0, 1.7]) el("line", { x1: x, x2: x, y1: -1.2, y2: 1.2, stroke: "#f4f2f8", "stroke-width": 0.8 }, lace);
}
function flagShape(g) {
  g.innerHTML = "";
  el("path", { d: "M-1,-6 L-1,5", stroke: "#e8b41f", "stroke-width": 1 }, g);
  el("path", { d: "M-1,-6 C2,-7 4,-4 7,-5 L7,0 C4,1 2,-2 -1,-1 Z", fill: "#ffc531" }, g);
}

/* ---- The player: one play on the live view's field, read at t ---- */
/**
 * The field's player, drawing into a strip the page has laid out (FieldPlay in live-strip.tsx): the line over it [data-fp-line],
 * the field's [data-fp-field] with its <svg data-fp-svg> and [data-fp-ov], the replay mark [data-fp-replay] and the spoken line
 * [data-fp-live]. What the score bar shows comes out through onState: who has the ball, the side a flag is on, the score to hold
 * until the ball lands (null once it has), and the down with the side whose it is (score-clock.tsx), which changes once the
 * ball's down.
 */
export function createFieldPlayer(root, opts = {}) {
  let c = null, game = null, look = null, parts = null, raf = 0, still = true, gameKey = "", said = "", was = null;
  const $ = (s) => root.querySelector(s);
  function load(p, g) {
    const key = g.sides.map((s) => `${s.id}:${s.color}:${s.abbr}:${s.home}`).join("|");
    if (key !== gameKey) {
      gameKey = key;
      game = g;
      look = teamLook(game);
      parts = turf($("[data-fp-svg]"), game, look);
      ballShape(parts.ball);
      flagShape(parts.flag);
    }
    // What the grass said when this play began: it goes as the ball's snapped.
    const word = c?.ctx.words.at(-1);
    was = word?.text ? { ...word, busy: c.ctx.busy } : null;
    c = compile(p, game);
    // What's across the grass as it's played: from where it began to where it ended and where it's next snapped, and the yards beside it.
    const { ctx } = c, xs = [ctx.los, ctx.losTo, ctx.landYl ?? ctx.losTo].map(X), tag = c.ev.find((e) => e.type === "yards");
    const its = tag && beside(tag, tag.at?.yl ?? ctx.landYl ?? ctx.losTo);
    ctx.busy = ctx.after.none ? null : [Math.min(...xs.map((x) => x - 30), its ? its.to : W), Math.max(...xs.map((x) => x + 30), its ? its.to : 0)];
    return c;
  }
  /** Where the yards stand: beside the ball, on the side it was going (`team`'s way, for somebody bringing a kick or a ball back), or the other where the end of the field would cut them. `to`: how far they reach. */
  function beside(e, yl) {
    const x = X(yl), dx = x - X(c.ctx.los), back = e.team && game.sides.find((s) => s.id === e.team);
    let dir = back ? (back.home ? -1 : 1) : dx ? Math.sign(dx) : x < W / 2 ? 1 : -1;
    // As long as its words are ("19-yd return" is 108 px from the ball).
    const room = Math.max(60, 27 + 6.8 * e.text.length);
    if (x + dir * room < 0 || x + dir * room > W) dir = -dir;
    return { dir, to: x + dir * room };
  }
  function draw(t) {
    const ctx = c.ctx;
    const S = scene(c, t);
    const after = t >= ctx.tHead;
    // The down it was run on until the ball's down, then the next one.
    const st = after ? ctx.after : ctx.before;
    // The line over the field: who did it, whole, or by surnames where the field's too narrow for that.
    const ln = $("[data-fp-line]"), done = t >= ctx.tResult;
    ln.classList.toggle("off", !done);
    if (done && ln.dataset.k !== ctx.line[0]) {
      ln.dataset.k = ln.textContent = ctx.line[0];
      if (ln.scrollWidth > ln.clientWidth) ln.textContent = ctx.line[1];
    }
    if (done && ctx.result) {
      const line = `${ctx.result.l1.replace("⚑ ", "Flag: ")}. ${ctx.result.l2}.`;
      if (line !== said) { said = line; $("[data-fp-live]").textContent = line; }
    }
    parts.paint.innerHTML = grassAt(ctx.words, t, { dir: ctx.off.home ? -1 : 1, busy: ctx.busy, was, still });
    // At the half and once it's over there's no ball, no line and nobody's down: only the word.
    for (const k of ["los", "ltg", "ball", "shadow", "redzone"]) parts[k].style.visibility = st.none ? "hidden" : "";
    // Lines: scrimmage and to gain slide to the next snap's once the ball's down.
    const u = E.out(clamp((t - ctx.tLine) / 450, 0, 1));
    const losYl = lerp(ctx.losFrom, ctx.losTo, u);
    parts.los.setAttribute("x1", X(losYl)); parts.los.setAttribute("x2", X(losYl));
    const ltgYl = u < 0.5 ? ctx.ltgFrom : ctx.ltgTo;
    parts.ltg.setAttribute("opacity", ltgYl != null ? (u > 0.2 && u < 0.8 ? Math.abs(u - 0.5) * 2 : 1) : 0);
    if (ltgYl != null) { parts.ltg.setAttribute("x1", X(ltgYl)); parts.ltg.setAttribute("x2", X(ltgYl)); }
    parts.arrow.setAttribute("opacity", 0);
    // The red zone: the 20 yards before the goal the next snap attacks.
    const nxt = game.sides.find((s) => s.id === (after ? ctx.after.team : ctx.before.team)) ?? ctx.off;
    const ry = after ? ctx.losTo : ctx.losFrom;
    const inRed = nxt.home ? ry >= 80 : ry <= 20;
    parts.redzone.setAttribute("x", nxt.home ? X(100) : X(20));
    parts.redzone.setAttribute("opacity", inRed ? 0.1 : 0);
    // Trails.
    parts.trails.innerHTML = "";
    for (const tr of S.trails) {
      const d = tr.pts.map((q, i) => `${i ? "L" : "M"}${q[0].toFixed(1)},${q[1].toFixed(1)}`).join("");
      const team = tr.team ? look[tr.team].mark : "#f4f2f8";
      const a = { d, fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" };
      if (tr.kind === "solid") Object.assign(a, { stroke: tr.ghost ? "#a9a4b8" : team, "stroke-width": 2.6, opacity: tr.settled ? 0.7 : 0.95 });
      if (tr.kind === "dashed") Object.assign(a, { stroke: tr.ghost ? "#a9a4b8" : "#f4f2f8", "stroke-width": 1.5, "stroke-dasharray": "3.5 3", opacity: tr.settled ? 0.55 : 0.85 });
      if (tr.kind === "dotted") Object.assign(a, { stroke: "#f4f2f8", "stroke-width": 1.7, "stroke-dasharray": "0.1 4.2", opacity: tr.settled ? 0.45 : 0.7 });
      if (tr.ghost) a.opacity = tr.faded ? 0.18 : 0.5;
      el("path", a, parts.trails);
    }
    // Marks: rings, the incomplete's cross, the uprights, the walk-off, the flood.
    parts.marks.innerHTML = "";
    let shake = 0, flood = 0, floodTeam = null, postsGood = null, postsU = 0, walk = null, flagE = null;
    const ovItems = [];
    for (const e of c.ev) {
      const dt = t - (e.t ?? e.t0 ?? 0);
      if (e.type === "ring" && dt >= 0 && dt < 460) { const k = dt / 460; el("circle", { cx: X(e.p.yl), cy: Yf(e.p.f), r: 3 + k * (e.soft ? 9 : 14), fill: "none", stroke: e.team ? look[e.team].mark : "#fff", "stroke-width": 2 * (1 - k) + 0.3, opacity: 1 - k }, parts.marks); }
      if (e.type === "shake" && dt >= 0 && dt < e.ms) shake = Math.sin(dt / 16) * 2.2 * (1 - dt / e.ms);
      if (e.type === "xmark" && dt >= 0) { const k = clamp(dt / 160, 0, 1); const x = X(e.p.yl), y = Yf(e.p.f), s = 3.6 * k; el("path", { d: `M${x - s},${y - s}L${x + s},${y + s}M${x + s},${y - s}L${x - s},${y + s}`, stroke: "#f4f2f8", "stroke-width": 1.8, "stroke-linecap": "round", opacity: 0.85 }, parts.marks); }
      if (e.type === "flood" && dt >= 0) { flood = dt < 260 ? dt / 260 : dt < 1600 ? 1 : Math.max(0.35, 1 - (dt - 1600) / 900); floodTeam = e.team; e._dt = dt; }
      if (e.type === "posts" && dt >= 0) { postsGood = e.good; postsU = dt; }
      if (e.type === "walk" && t >= e.t0) walk = { ...e, u: E.inOut(clamp((t - e.t0) / (e.t1 - e.t0), 0, 1)) };
      if (e.type === "flag" && t >= e.t0) flagE = e;
      if (e.type === "yards" && dt >= 0 && t < (e.until ?? Infinity)) {
        const q = e.at ?? { yl: ctx.landYl ?? S.ball.yl, f: S.ball.f }, bx0 = X(q.yl), { dir } = beside(e, q.yl);
        ovItems.push({ cls: "fp-yds", text: e.text, x: bx0 + dir * 15, anchor: dir > 0 ? "left" : "right", y: Math.min(Yf(q.f) - 11, 44), o: clamp(dt / 140, 0, 1), slide: (1 - clamp(dt / 180, 0, 1)) * -dir * 6 });
      }
      if (e.type === "caption" && dt >= 0 && dt < e.hold + 320) ovItems.push({ caption: e, dt });
      if (e.type === "kneel" && dt >= 0) ctx._kneel = clamp(dt / 160, 0, 1);
    }
    if (flood && floodTeam) {
      const sideAtk = game.sides.find((s) => s.id === floodTeam);
      // The end zone the scorer attacks (the home side attacks the left one); a safety's is the offence's own.
      const zone = ctx.kind === "safety" ? (ctx.off.home ? "right" : "left") : sideAtk?.home ? "left" : "right";
      const x0 = zone === "left" ? 0 : X(0);
      parts.flood.setAttribute("x", x0); parts.flood.setAttribute("fill", look[floodTeam].mark); parts.flood.setAttribute("opacity", flood * 0.85);
      const sweep = clamp(((c.ev.find((e) => e.type === "flood")._dt ?? 0) - 100) / 700, 0, 1);
      parts.shineR.setAttribute("x", x0 - 16 + sweep * (10 * YD + 16)); parts.shineR.setAttribute("opacity", sweep > 0 && sweep < 1 ? 0.9 : 0);
    } else { parts.flood.setAttribute("opacity", 0); parts.shineR.setAttribute("opacity", 0); }
    const pe = c.ev.find((e) => e.type === "posts");
    root.querySelectorAll("[data-posts]").forEach((pEl) => {
      const hit = postsGood != null && pEl.dataset.posts === pe?.side;
      const lit = hit && postsU < 1200;
      pEl.setAttribute("stroke", hit && postsGood ? "#fff" : lit ? "#a9a4b8" : "#f4f2f8");
      pEl.setAttribute("stroke-width", hit && postsGood ? Math.max(2.6, 4.2 - (postsU / 900) * 1.6) : 1.8);
      if (hit && !postsGood) { const x = pe.side === "left" ? 7 : W - 7, y = Yf(pe.missF ?? 0.3); el("path", { d: `M${x - 3.4},${y - 3.4}L${x + 3.4},${y + 3.4}M${x + 3.4},${y - 3.4}L${x - 3.4},${y + 3.4}`, stroke: "#f4f2f8", "stroke-width": 1.8, "stroke-linecap": "round", opacity: clamp(postsU / 200, 0, 0.85) }, parts.marks); }
      if (hit && postsGood) { const x = pe.side === "left" ? 1.6 : W - 1.6; el("circle", { cx: x, cy: H / 2, r: 9 + Math.min(postsU, 500) / 40, fill: "none", stroke: "#fff", "stroke-width": 1.2, opacity: Math.max(0, 0.7 - postsU / 700) }, parts.marks); }
    });
    let walkX = null;
    if (walk) {
      // The yards walked off: the field between the two spots turns yellow, the old line dashed, the yards signed for the offence.
      const x1 = X(walk.from), x2 = X(lerp(walk.from, walk.to, walk.u));
      parts.walk.setAttribute("x", Math.min(x1, x2)); parts.walk.setAttribute("width", Math.abs(x2 - x1)); parts.walk.setAttribute("opacity", 0.42);
      parts.losGhost.setAttribute("x1", x1); parts.losGhost.setAttribute("x2", x1); parts.losGhost.setAttribute("opacity", 0.75);
      if (t < walk.t1) { parts.los.setAttribute("x1", x2); parts.los.setAttribute("x2", x2); walkX = x2; }
      if (Math.abs(x2 - x1) > 3) ovItems.push({ walkTag: true, text: `${ctx.flagFor ? "+" : "−"}${ctx.flagYds ?? Math.round(Math.abs(walk.to - walk.from))} yds`, x: (x1 + x2) / 2, y: H / 2 - 9, o: clamp((t - walk.t0) / 200, 0, 1) });
    } else { parts.walk.setAttribute("opacity", 0); parts.losGhost.setAttribute("opacity", 0); }
    if (flagE) {
      const k = clamp((t - flagE.t0) / (flagE.t1 - flagE.t0), 0, 1), ke = E.out(k);
      const x = lerp(X(flagE.from.yl), X(flagE.to.yl), ke), y = lerp(Yf(flagE.from.f), Yf(flagE.to.f), ke) - arc(18)(k);
      parts.flag.setAttribute("opacity", 1);
      parts.flag.setAttribute("transform", `translate(${x},${y}) rotate(${(1 - k) * 540})`);
    } else parts.flag.setAttribute("opacity", 0);
    // End-zone letters give way to a flood or to the ball in it.
    const floodSide = flood ? (parts.flood.getAttribute("x") === "0" ? "left" : "right") : null;
    const inZone = (side2) => (S.ball.yl > 100 && side2 === "left") || (S.ball.yl < 0 && side2 === "right");
    root.querySelectorAll("[data-ezt]").forEach((z) => z.setAttribute("opacity", z.dataset.ezt === floodSide ? 0.15 : inZone(z.dataset.ezt) ? 0.25 : 1));
    // The ball and its shadow.
    const b = S.ball, bx = X(b.yl), by = Yf(b.f);
    const kneel = ctx._kneel ?? 0;
    parts.shadow.setAttribute("cx", bx + b.h * 0.18); parts.shadow.setAttribute("cy", by + 3.3);
    parts.shadow.setAttribute("opacity", clamp(0.45 - b.h * 0.009, 0.12, 0.45) * (b.o ?? 1));
    parts.shadow.setAttribute("rx", 7.5 + b.h * 0.08);
    let rot = (b.heading * 180) / Math.PI, sx = 1, laceY = 0, laceX = 0, laceS = 1, laceO = 1;
    if (b.spin === "spiral") laceY = Math.sin(b.phase * 60) * 1.4;
    if (b.spin === "tumble") {
      // A kick in the air turns end over end as if seen from the side: backspin, its top turning back against the way it flies.
      const dir = Math.cos(b.heading) >= 0 ? 1 : -1;
      rot = -dir * b.phase * 2.2 * 360;
    }
    if (b.spin === "roll") {
      // A bounce, from above: the ball shortens along its way to its girth (4.4 of 7.2) and back, the laces riding over the top.
      const th = b.phase * Math.PI * 2 * -1.6, co = Math.cos(th), si = Math.sin(th);
      sx = Math.hypot(co, (4.4 / 7.2) * si);
      laceX = -si * 3.2; laceS = Math.max(0.15, Math.abs(co)); laceO = co > 0 ? 1 : 0;
    }
    if (b.spin === "wobble") rot += Math.sin(b.phase * 30) * 40;
    const sc = 1.5 * (1 + b.h * 0.016);
    parts.ball.setAttribute("transform", `translate(${bx + shake},${by - b.h}) rotate(${rot}) scale(${sx * sc},${sc * (1 - kneel * 0.2)})`);
    parts.ball.setAttribute("opacity", b.o ?? 1);
    const laceEl = parts.ball.querySelector("[data-lace]");
    laceEl.setAttribute("transform", `translate(${laceX / Math.max(sx, 0.01)},${laceY}) scale(${laceS / Math.max(sx, 0.01)},1)`);
    laceEl.setAttribute("opacity", laceO);
    $("[data-fp-svg]").style.transform = shake ? `translateX(${shake}px)` : "";
    // Who has the ball: the tag on the line, and the score bar's football (onState).
    const poss = possAt(c, t);
    const possSide = game.sides.find((s2) => s2.id === poss.team);
    if (possSide && !st.none) {
      const pop = poss.since >= 0 && t - poss.since < 420 && !still ? 1 - Math.min(1, (t - poss.since) / 420) : 0;
      ovItems.push({ poss: true, side: possSide, left: !!possSide.home, x: walkX ?? X(losYl), pop });
    }
    const fe = c.ev.find((e) => e.type === "flag");
    const flagged = fe && ctx.flagged && t >= fe.t1 ? ctx.flagged.id : null;
    const hold = ctx.tScore != null && t < ctx.tScore ? ctx.scoreBefore : null;
    report({ poss: st.none ? null : (possSide?.id ?? null), flagged, hold, down: st.none ? null : (st.dd ?? null), ball: st.team ?? null });
    // Overlays (HTML): the yards, the caption, the possession tag.
    $("[data-fp-ov]").innerHTML = ovItems
      .map((o) => {
        if (o.caption) {
          const e = o.caption, team = e.team ? game.sides.find((s) => s.id === e.team) : null;
          const inU = E.expo(clamp(o.dt / 300, 0, 1)), outU = clamp((o.dt - e.hold) / 320, 0, 1);
          // On the side away from the ball, so the caption never covers the play it names; it slides in from that edge.
          const right = X(ctx.landYl ?? S.ball.yl) < W / 2;
          const x = (1 - inU + outU) * 280 * (right ? 1 : -1);
          return `<div class="fp-o ${right ? "fp-cap-r" : ""}" style="transform:translate(${(right ? 0 : 6) + x}px,${H - 34}px);opacity:${1 - outU * 0.6}"><div class="fp-caption">${team ? `<span class="fp-ctag" style="background:${look[team.id].fill};color:${look[team.id].ink}">${lettersOf(look, team.id, 12)}</span>` : ""}<span class="fp-cplate" style="font-size:22px">${esc(e.text)}</span></div></div>`;
        }
        if (o.poss) {
          const arrow = `<svg width="11" height="12" viewBox="0 0 9 10" aria-hidden="true"><path d="${o.left ? "M9 0L0 5l9 5z" : "M0 0l9 5-9 5z"}" fill="currentColor"/></svg>`;
          // Behind the ball, but at a side's own goal line, where the end of the field (and Replay, in its corner) has that place.
          const after = o.left ? o.x + 52 <= W - 34 : o.x < 52;
          return `<div class="fp-o" style="transform:translate(${clamp(o.x, 4, W - 4)}px,3px) translate(${after ? "-1px" : "calc(-100% + 1px)"},0) scale(${1 + o.pop * 0.35});transform-origin:${after ? "left" : "right"} top"><span class="fp-poss ${o.pop > 0 ? "popping" : ""}" data-fp-poss="${esc(o.side.abbr)}" style="background:${look[o.side.id].fill};color:${look[o.side.id].ink}">${o.left ? arrow : ""}${lettersOf(look, o.side.id, 12)}${o.left ? "" : arrow}</span></div>`;
        }
        if (o.walkTag) return `<div class="fp-o" style="transform:translate(${clamp(o.x, 30, W - 30)}px,${o.y}px) translate(-50%,-50%);opacity:${o.o}"><span class="fp-wyds" data-fp-walk>${esc(o.text)}</span></div>`;
        if (o.anchor) return `<div class="fp-o" style="transform:translate(${o.x + (o.slide ?? 0)}px,${o.y}px) translate(${o.anchor === "left" ? "0" : "-100%"},0);opacity:${o.o}"><span class="${o.cls}">${esc(o.text)}</span></div>`;
        return "";
      })
      .join("");
    $("[data-fp-replay]").style.opacity = t >= c.dur - 100 ? 1 : 0;
  }
  let reported = "";
  function report(state) {
    const k = JSON.stringify(state);
    if (k === reported) return;
    reported = k;
    opts.onState?.(state);
  }
  /** Shows a play: drawn as it happens (animate), or as it stands once it's over. Reduced motion lands it settled, crossfaded. */
  function show(p, g, { animate = false } = {}) {
    cancelAnimationFrame(raf);
    load(p, g);
    const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!animate || reduce) {
      still = true;
      draw(c.dur);
      if (animate) {
        const f = $("[data-fp-field]");
        f.style.transition = "none"; f.style.opacity = 0.2; void f.offsetWidth; f.style.transition = "opacity .18s"; f.style.opacity = 1;
      }
      return;
    }
    still = false;
    const t0 = performance.now();
    const tick = (now) => {
      const t = now - t0;
      draw(Math.min(t, c.dur));
      if (t < c.dur) raf = requestAnimationFrame(tick);
    };
    // Its first moment now, not a frame on: that frame had the score the play ends with on top, before the ball was in the air.
    draw(0);
    raf = requestAnimationFrame(tick);
  }
  /** The field at rest before the first play (wa-overview-shape.md A3): the turf and the end zones, nothing on it, so the strip holds
   *  its height and nothing moves when play starts. The first play draws the field again, whole. */
  function rest(g) {
    cancelAnimationFrame(raf);
    const p = turf($("[data-fp-svg]"), g, teamLook(g));
    for (const k of ["los", "losGhost", "arrow", "ltg", "shadow", "ball"]) p[k].setAttribute("opacity", 0);
    gameKey = "";
  }
  return { show, rest, destroy: () => cancelAnimationFrame(raf) };
}
