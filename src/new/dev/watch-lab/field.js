// THE LAB'S COPY of src/new/sports/field-motion.js (2026-12-31), standing in for it only in the lab's page (swap.json): the same field, with the three places the down could go and the words painted
// on the grass. Every line that isn't the live one's says LAB. `data-down` over the strip says which: "today" (as it's live), "flag" (A), "clock" (B), "grass" (C).
// The live view's football field, play by play (the user, 2026-12-02: "implement this"; the design: docs/design-round/
// field-plays-spec.md, its mock .impeccable/mocks/field-top): the field from above as the sports apps draw it, the ball only,
// each play drawn as it happens (a throw an arc, a run a straight line forward, a kick tumbling end over end, a flag turning the
// yards walked off yellow), then settled into the facts: the yards, the next down, who did it. Who has the ball is a tag in
// their colour on the line of scrimmage, its arrow the way they're going.
//
// A play is read from its words and its spots (the one before it and its own), as ESPN gives them: compile() turns it into a
// timeline (the ball's legs, the marks, the captions), scene() reads that at any moment and the player draws it. Plain DOM and
// SVG on a timeline, so a frame never waits on React; live-strip.tsx's FieldPlay lays out the strip and hands it the plays.

import { fieldOf, teamLook as kitOf } from "../../../lib/team-look/colours";
import { lettersInside, wideOf } from "../../../lib/team-look/draw";
import { downOnGrass, lineOf, paintOf, saidTwice, wordOnGrass } from "./paint"; // LAB

/** LAB: where the down is. */
let MODE = "today";
/** LAB: how long a play's word has the grass in C, before the next down takes it. */
const TURN_MS = 2300;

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

/* ---- Colours: a team's on the dark field (a near-black lifted), its tag's ink ---- */
const rgb = (c) => [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16));
const lum = (c) => { const [r, g, b] = rgb(c); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const lift = (c) => {
  // A team colour bright enough to read on the dark turf: mixed toward white until it reaches a floor, its hue kept.
  let v = rgb(c), k = 0;
  while (0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] < 118 && k < 0.8) { k += 0.05; v = rgb(c).map((x) => Math.round(x + (255 - x) * k)); }
  return `rgb(${v.join(",")})`;
};
const inkOn = (c) => (lum(c) > 150 ? "#121018" : "#fff");
function teamLook(game) {
  const [away, home] = [game.sides.find((s) => !s.home), game.sides.find((s) => s.home)];
  const close = Math.hypot(...rgb(away.color).map((v, i) => v - rgb(home.color)[i])) < 90;
  const out = {};
  // Its letters are our own lettering (lib/team-look), drawn once in the field's defs: a tag that moves with the ball is parsed again every frame, so it only points at them.
  for (const s of [away, home]) out[s.id] = { kit: kitOf(s), fill: `#${s.color}`, ink: inkOn(s.color), mark: s === home && close ? "#f4f2f8" : lift(s.color), ...(MODE !== "today" && { fill: fieldOf(kitOf(s)), ink: "#fff" }) }; // LAB: the colour white can always be read on, the one its logo stands on
  return out;
}

const lettersOf = (look, id, h) => `<svg class="fp-letters" aria-hidden="true" viewBox="0 0 ${Math.round(wideOf(look[id].kit.abbr) * 1000)} 1000" height="${h}" width="${(wideOf(look[id].kit.abbr) * h).toFixed(1)}"><use href="#fp-letters-${esc(id)}"/></svg>`;

/* ---- Reading a play's words: spots, names, the kind ---- */
const NM = "[A-Z][a-z]{0,2}\\.[A-Z][A-Za-z'-]+(?:\\.? [A-Z][a-z][A-Za-z'-]*)?";
const SPOT = "(?:[A-Z]{2,4} -?\\d+|50)";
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
  // Scores: whose they are is what the play before it had (`p.before`), since a throw picked off, a fumble or a kick run back all the way is the other side's: taken off the side with the ball,
  // a pick six had its seven up before it was caught, and seven gone from the side that threw it. Without that, by its words.
  const was = p.before;
  const more = was ? [away, home].find((s) => (s === away ? (p.awayScore ?? 0) : (p.homeScore ?? 0)) > (was[s.id] ?? 0)) : null;
  const scorer = more ?? (/SAFETY/.test(text) || (td && /INTERCEPTED|kicks|punts/.test(text)) ? def : off);
  const scored = td || /field goal is GOOD|SAFETY/.test(text);
  const nextState = (() => {
    // After any score there's a kick, whatever down it was made on.
    if (scored) return { team: scorer.id, dd: "Kickoff", at: "", yl: scorer.home ? 35 : 65, dist: null, down: null, kick: true };
    if (p.end && p.end.down >= 1 && p.end.down <= 4 && !td && !/SAFETY/.test(text)) return { team: p.end.team, ...ddOf(p.end), yl: p.end.yardLine, dist: p.end.distance, down: p.end.down };
    const n = p.next?.start;
    if (n && n.down >= 1) return { team: n.team, ...ddOf(n), yl: n.yardLine, dist: n.distance, down: n.down };
    return { team: n?.team ?? def.id, dd: "Kickoff", at: "", yl: n?.yardLine ?? null, dist: null, down: null, kick: true };
  })();
  ctx.before = startDD ? { team: off.id, ...startDD, yl: los, dist: p.start?.distance, down: p.start?.down } : { team: off.id, dd: "Kickoff", at: "", yl: los, dist: null, down: null, kick: true };
  ctx.after = nextState;
  // ESPN's score is after the play; the points this play scored come off for the score before it.
  const pts = td ? 6 + (/extra point is GOOD/.test(text) ? 1 : 0) + (/ATTEMPT SUCCEEDS/.test(text) ? 2 : 0) : /field goal is GOOD/.test(text) ? 3 : /SAFETY/.test(text) ? 2 : 0;
  const scoreAfter = { [away.id]: p.awayScore ?? 0, [home.id]: p.homeScore ?? 0 };
  const scoreBefore = more ? { [away.id]: was[away.id] ?? 0, [home.id]: was[home.id] ?? 0 } : { ...scoreAfter, [scorer.id]: scoreAfter[scorer.id] - pts };
  Object.assign(ctx, { scoreBefore, scoreAfter, scorer, pts });

  let kind = "other";
  if (/^Timeout|Official Timeout|Two-minute|End (Quarter|Period|of)/i.test(p.type ?? "")) kind = "break";
  else if (/^(\([^)]*\) )?(?:[A-Z]\.\w+ reported in as eligible\.\s+)?PENALTY on/.test(text)) kind = "flag";
  else if (/PENALTY on .*No Play/.test(text)) kind = "flag-wiped";
  else if (/ sacked /.test(text)) kind = /SAFETY/.test(text) ? "safety" : "sack";
  else if (/INTERCEPTED/.test(text)) kind = "interception";
  else if (/FUMBLES/.test(text) && /RECOVERED by/.test(text)) kind = "fumble";
  else if (/ punts /.test(text)) kind = "punt";
  else if (/ kicks .* from /.test(text)) kind = "kickoff";
  else if (/field goal is/.test(text)) kind = "fg";
  else if (/pass incomplete/.test(text)) kind = "incomplete";
  else if (/ pass (short|deep)/.test(text)) kind = "pass";
  else if (/ kneels/.test(text)) kind = "kneel";
  else if (/(left|right) (end|tackle|guard)|up the middle|scrambles/.test(text)) kind = "run";
  ctx.kind = kind;

  const GAP = { "left end": 0.22, "left tackle": 0.37, "left guard": 0.44, "up the middle": 0.5, "right guard": 0.56, "right tackle": 0.63, "right end": 0.78 };
  const SIDE = { left: 0.24, middle: 0.5, right: 0.76 };
  const oob = (side) => /pushed ob|ran ob|out of bounds/.test(text) ? (side < 0.5 ? 0.03 : 0.97) : null;
  // (A name the words didn't give leaves nothing where it would have been.)
  const R = (l1, l2, tag) => (ctx.result = { l1, l2: l2.replace(/^ · /, ""), tag });
  const snapAt = 220;

  // A run of the ball: handoff, the burst through its gap, on to where it ended.
  function run({ carrier, endAt }) {
    const hand = at(0, 0.5);
    c.at(snapAt).leg(220, line(at(0), hand), { ease: E.out });
    c.actor("rb", off.id, last(carrier), hand, snapAt + 120);
    const yards = (endAt - los) * fwd;
    const way = [hand, { yl: endAt, f: 0.5 }];
    const dur = clamp(520 + Math.abs(yards) * 26, 640, 1700);
    const l = c.leg(dur, spline(way), { ease: E.burst, trail: { kind: "solid", team: off.id }, carrier: "rb" });
    return l;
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
  const land = (t, yl) => { ctx.land = t; ctx.landYl = yl; };

  if (kind === "run") {
    const m = new RegExp(`(${NM}) (?:scrambles )?(left end|left tackle|left guard|up the middle|right guard|right tackle|right end)`).exec(text);
    const carrier = m?.[1], gap = m?.[2] ?? "up the middle";
    const yards = p.statYardage ?? 0;
    const endAt = td ? into(off) : endYl(p.end) ?? los + fwd * yards;
    if (yards < 0) {
      // Met at the line and driven back.
      const g = GAP[gap] ?? 0.5;
      const hand = at(0);
      c.at(snapAt).leg(220, line(at(0), hand), { ease: E.out });
      c.actor("rb", off.id, last(carrier), hand, snapAt + 120);
      const hit = at(0.6);
      const tk = new RegExp(`\\((${NM})`).exec(text)?.[1];
      c.actor("tk", def.id, last(tk), at(2.4, lane(g) + (lane(g) > 0.5 ? -0.12 : 0.12)), c.t - 200);
      c.actors.tk.noFocus = true;
      c.leg(380, spline([hand, hit]), { ease: E.burst, trail: { kind: "solid", team: off.id }, carrier: "rb" });
      c.move("tk", c.t - 380, c.t, { yl: hit.yl + fwd * 0.9, f: hit.f }, E.out);
      c.e("ring", { t: c.t, p: hit }).e("shake", { t: c.t, ms: 150 });
      c.wait(140);
      c.leg(360, line(hit, { yl: endAt, f: hit.f }), { ease: E.out, trail: { kind: "solid", team: off.id }, carrier: "rb" });
      c.move("tk", c.t - 360, c.t, { yl: endAt + fwd * 0.9, f: hit.f }, E.out);
      land(c.t, endAt);
      c.e("yards", { t: c.t, text: `−${Math.abs(yards)}` });
      R(`Run −${Math.abs(yards)}`, `${shown(carrier)} · ${gap}`);
    } else {
      const l = run({ carrier, gap, endAt });
      if (td) {
        // The moment it crosses the goal line, not when the runner stops.
        const crossU = Math.abs(atkGoal - los) / Math.abs(endAt - los);
        land(lerp(l.t0, l.t1, clamp(crossU * 0.9, 0, 1)), atkGoal);
        c.e("flood", { t: ctx.land, team: off.id, side: off.home ? "home-attacks" : "away-attacks" });
        c.e("caption", { t: ctx.land + 120, hold: 1700, text: "Touchdown", team: off.id });
        R("Touchdown", `${shown(carrier)} · ${yards}-yd run`);
      } else {
        land(l.t1, endAt);
        c.e("yards", { t: l.t1, text: yards === 0 ? "No gain" : `+${yards}` });
        R(yards === 0 ? "Run · no gain" : `Run +${yards}`, `${shown(carrier)} · ${gap}`);
      }
    }
  }

  if (kind === "pass" || kind === "incomplete" || kind === "interception") {
    const m = new RegExp(`(${NM}) pass (?:incomplete )?(short|deep) (left|middle|right)(?: (?:to|intended for) (${NM}))?`).exec(text);
    const name = m?.[1], deep = m?.[2] === "deep", side = m?.[3] ?? "middle", target = m?.[4];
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
      const toss = c.leg(300, line(caught, back), { h: arc(5), trail: { kind: "dashed" } });
      c.actor("lat", off.id, last(runner), back, lerp(toss.t0, toss.t1, 0.4));
      const far = Math.abs(endAt - back.yl);
      const r = c.leg(clamp(300 + far * 17, 400, 1700), spline([back, { yl: lerp(back.yl, endAt, 0.5), f: 0.32 }, { yl: endAt, f: 0.4 }]), { ease: E.lin, trail: { kind: "solid", team: off.id }, carrier: "lat" });
      // (Three of them: by surname, so the line's whole on a narrow phone.)
      const by = [name, target, runner].map((x) => last(x)).join(" \u2192 ");
      if (td) {
        land(lerp(r.t0, r.t1, clamp(Math.abs(atkGoal - back.yl) / (far || 1), 0, 1)), atkGoal);
        c.e("flood", { t: ctx.land, team: off.id });
        c.e("caption", { t: ctx.land + 120, hold: 1700, text: "Touchdown", team: off.id });
        R("Touchdown", `${by} \u00b7 ${yards} yds`);
      } else {
        land(r.t1, endAt);
        c.e("yards", { t: r.t1, text: yards > 0 ? `+${yards}` : yards < 0 ? `\u2212${-yards}` : "No gain" });
        R(yards > 0 ? `Pass +${yards}` : yards < 0 ? `Pass \u2212${-yards}` : "Pass \u00b7 no gain", by);
      }
    } else if (kind === "pass") {
      const yards = p.statYardage ?? 0;
      const endAt = td ? into(off) : endYl(p.end) ?? los + fwd * yards;
      const yac = p.yardsAfterCatch ?? (deep ? 4 : 3);
      const catchYl = td && yac < 3 ? atkGoal + fwd * 2 : endAt - fwd * Math.min(yac, Math.abs(endAt - los));
      const fEnd = oob(SIDE[side]) ?? lerp(f, 0.5, 0.2);
      const l = throwTo({ name, to: { yl: catchYl, f }, deep });
      c.actor("wr", off.id, last(target), { yl: catchYl, f }, lerp(l.t0, l.t1, 0.55));
      c.e("ring", { t: l.t1, p: { yl: catchYl, f }, soft: true });
      const yacYds = Math.abs(endAt - catchYl);
      const r = c.leg(clamp(220 + yacYds * 38, 260, 1100), spline([{ yl: catchYl, f }, { yl: endAt, f: fEnd }]), { ease: E.outQ, trail: { kind: "solid", team: off.id }, carrier: "wr" });
      if (td) {
        const crossT = yacYds > 0.5 ? lerp(r.t0, r.t1, clamp(Math.abs(atkGoal - catchYl) / yacYds, 0, 1)) : l.t1;
        land(Math.max(l.t1, crossT), atkGoal);
        c.e("flood", { t: ctx.land, team: off.id });
        c.e("caption", { t: ctx.land + 120, hold: 1700, text: "Touchdown", team: off.id });
        R("Touchdown", `${shown(name)} → ${shown(target)} · ${yards} yd${yards === 1 ? "" : "s"}`);
      } else {
        land(r.t1, endAt);
        c.e("yards", { t: r.t1, text: yards > 0 ? `+${yards}` : yards < 0 ? `−${-yards}` : "No gain" });
        if (yards >= 25) c.e("caption", { t: r.t1 + 160, hold: 1100, text: `${yards}-yard catch`, team: off.id, small: true });
        R(yards > 0 ? `Pass +${yards}` : yards < 0 ? `Pass −${-yards}` : "Pass · no gain", `${shown(name)} → ${shown(target)}`);
      }
    } else if (kind === "incomplete") {
      const tYl = los + fwd * (deep ? 24 : 8);
      const l = throwTo({ name, to: { yl: tYl, f }, deep });
      c.actor("wr", off.id, last(target), { yl: tYl + fwd * 1.5, f: f + (f > 0.5 ? 0.05 : -0.05) }, lerp(l.t0, l.t1, 0.6));
      // Off the hands, two bounces, still.
      c.leg(620, line({ yl: tYl, f }, { yl: tYl + fwd * 2.2, f: f + 0.04 }), { ease: E.out, h: bounce(5), spin: "roll" });
      land(l.t1, los);
      c.e("xmark", { t: l.t1 + 80, p: { yl: tYl, f } });
      c.e("ballTo", { t: c.t + 500, p: at(0) });
      R("Incomplete", `${shown(name)} → ${target ? shown(target) + ", " : ""}${deep ? "deep" : "short"} ${side}`);
    } else {
      const im = new RegExp(`INTERCEPTED by (${NM})(?: \\[[^\\]]*\\])?(?: \\([^)]*\\))? at (${SPOT})`).exec(text);
      const picker = im?.[1], pickYl = ylOf(game, im?.[2]) ?? los + fwd * 20;
      // Run back all the way: into the end zone they were attacking.
      const retEnd = td ? into(def) : (endYl(p.end) ?? pickYl);
      const l = throwTo({ name, to: { yl: pickYl, f }, deep });
      c.actor("wr", off.id, last(target), { yl: pickYl + fwd * 2.5, f: f + (f > 0.5 ? -0.07 : 0.07) }, lerp(l.t0, l.t1, 0.5));
      c.actor("db", def.id, last(picker), { yl: pickYl, f }, lerp(l.t0, l.t1, 0.8));
      c.e("shake", { t: l.t1, ms: 200 }).e("ring", { t: l.t1, p: { yl: pickYl, f }, team: def.id }).e("flip", { t: l.t1 });
      c.wait(200);
      const ret = td ? Math.abs((def.home ? 100 : 0) - pickYl) : Math.abs(retEnd - pickYl);
      const r = c.leg(clamp(260 + ret * 40, 320, 1400), spline([{ yl: pickYl, f }, { yl: retEnd, f: lerp(f, 0.5, 0.3) }]), { ease: E.outQ, trail: { kind: "solid", team: def.id }, carrier: "db" });
      land(r.t1, retEnd);
      if (td) {
        c.e("flood", { t: ctx.land, team: def.id });
        c.e("caption", { t: ctx.land + 120, hold: 1700, text: "Touchdown", team: def.id });
        R("Touchdown", `${shown(picker)} · ${ret}-yd interception`, def.id);
      } else {
        c.e("caption", { t: l.t1 + 120, hold: 1500, text: "Intercepted", team: def.id });
        R("Intercepted", `${shown(picker)} · ${ret ? `${ret}-yd return` : "no return"}`, def.id);
      }
    }
  }

  if (kind === "sack" || kind === "safety") {
    const m = new RegExp(`(${NM}) sacked (?:at (${SPOT})|in End Zone) for (-?\\d+) yards?(?:,? SAFETY)? \\((${NM})`).exec(text);
    const name = m?.[1], rusher = m?.[4], yards = Math.abs(p.statYardage ?? +(m?.[3] ?? -6));
    const spot = kind === "safety" ? (off.home ? -2.5 : 102.5) : endYl(p.end) ?? los - fwd * yards;
    c.actor("qb", off.id, last(name), at(0), 0);
    c.at(snapAt).leg(560, line(at(0), { yl: spot + fwd * 0.6, f: 0.5 }), { ease: E.out, carrier: "qb" });
    const from = { yl: los + fwd * 1.5, f: 0.22 };
    c.actor("rush", def.id, last(rusher), from, snapAt);
    c.move("rush", snapAt + 140, c.t + 160, { yl: spot + fwd * 1.4, f: 0.47 }, E.inOut);
    c.wait(160);
    c.leg(220, line({ yl: spot + fwd * 0.6, f: 0.5 }, { yl: spot, f: 0.52 }), { ease: E.out, carrier: "qb" });
    c.e("ring", { t: c.t - 220, p: { yl: spot, f: 0.5 }, team: def.id }).e("shake", { t: c.t - 220, ms: 180 });
    c.focus("rush", c.t);
    land(c.t, spot);
    if (kind === "safety") {
      c.e("flood", { t: c.t, team: def.id });
      c.e("caption", { t: c.t + 120, hold: 1700, text: "Safety", team: def.id });
      R("Safety", `${shown(rusher)} sacks ${shown(name)}`, def.id);
    } else {
      c.e("yards", { t: c.t, text: `−${yards}` });
      R(`Sack −${yards}`, shown(rusher), def.id);
      ctx.sacked = shown(name); // LAB
    }
  }

  if (kind === "fumble") {
    // The play first (a catch or a run), then the ball loose, then who has it.
    const pm = new RegExp(`(${NM}) pass (short|deep) (left|middle|right) to (${NM}) to (${SPOT})`).exec(text);
    const fm = new RegExp(`FUMBLES \\((${NM})\\), RECOVERED by ([A-Z]{2,4})-(${NM}) at (${SPOT})`).exec(text);
    const fumbleYl = ylOf(game, pm?.[5]) ?? los + fwd * 3;
    const recYl = ylOf(game, fm?.[4]) ?? fumbleYl;
    const recTeam = fm ? teamOfCode(game, fm[2]) : def;
    let carrierId = "wr";
    if (pm) {
      const f = lane(SIDE[pm[3]]);
      const catchYl = fumbleYl - fwd * Math.min(p.yardsAfterCatch ?? 2, 2);
      const l = throwTo({ name: pm[1], to: { yl: catchYl, f }, deep: pm[2] === "deep" });
      c.actor("wr", off.id, last(pm[4]), { yl: catchYl, f }, lerp(l.t0, l.t1, 0.55));
      c.leg(300, line({ yl: catchYl, f }, { yl: fumbleYl, f: lerp(f, 0.5, 0.3) }), { ease: E.outQ, trail: { kind: "solid", team: off.id }, carrier: "wr" });
    } else {
      run({ carrier: new RegExp(`(${NM})`).exec(text)?.[1], gap: "up the middle", endAt: fumbleYl });
      carrierId = "rb";
    }
    const fAt = c.legs[c.legs.length - 1].path(1);
    c.actor("ff", def.id, last(fm?.[1]), { yl: fAt.yl + fwd * 1.2, f: fAt.f + 0.08 }, c.t - 200);
    c.e("ring", { t: c.t, p: fAt, team: def.id }).e("shake", { t: c.t, ms: 160 });
    c.wait(160);
    const loose = c.leg(760, spline([fAt, { yl: lerp(fAt.yl, recYl, 0.5) + fwd * 0.6, f: fAt.f - 0.12 }, { yl: recYl, f: fAt.f - 0.05 }]), { ease: E.out, h: bounce(7), spin: "wobble" });
    c.fadeActor(carrierId, loose.t0 + 200, 0.4);
    c.actor("rec", recTeam.id, last(fm?.[3]), { yl: recYl + fwd * 0.8, f: fAt.f - 0.02 }, loose.t0 + 380);
    c.move("rec", loose.t0 + 420, loose.t1, { yl: recYl, f: fAt.f - 0.05 }, E.out);
    const lost = recTeam.id !== off.id;
    c.e("ring", { t: loose.t1, p: { yl: recYl, f: fAt.f - 0.05 }, team: recTeam.id });
    if (lost) c.e("flip", { t: loose.t1 }).e("shake", { t: loose.t1, ms: 200 });
    land(loose.t1, recYl);
    c.e("caption", { t: loose.t1 + 100, hold: 1500, text: lost ? "Fumble · lost" : "Fumble · kept", team: recTeam.id });
    R(lost ? "Fumble · lost" : "Fumble · kept", `${shown(fm?.[3])} recovers`, recTeam.id);
  }

  if (kind === "punt" || kind === "kickoff") {
    const recv = def;
    let kickFrom, landAt, retEnd, returner = null, fair = false, touchback = false, kicker, yds;
    if (kind === "punt") {
      const m = new RegExp(`(${NM}) punts (\\d+) yards? to (${SPOT}|end zone)`).exec(text);
      kicker = m?.[1];
      yds = +(m?.[2] ?? 40);
      kickFrom = los - fwd * 14;
      landAt = m?.[3] === "end zone" ? into(off) : ylOf(game, m?.[3]) ?? los + fwd * yds;
    } else {
      const m = new RegExp(`(${NM}) kicks (\\d+) yards? from (${SPOT}) to (${SPOT}|end zone)`).exec(text);
      kicker = m?.[1];
      yds = +(m?.[2] ?? 60);
      kickFrom = ylOf(game, m?.[3]) ?? los;
      landAt = m?.[4] === "end zone" ? into(off) + fwd * 2 : ylOf(game, m?.[4]) ?? kickFrom + fwd * yds;
    }
    fair = /fair catch by/.test(text);
    touchback = /Touchback/.test(text);
    const rm = new RegExp(`\\. (${NM}) (?:to|pushed ob at|ran ob at) (${SPOT}) for (-?\\d+) yards?`).exec(text);
    if (fair) returner = new RegExp(`fair catch by (${NM})`).exec(text)?.[1];
    if (rm) returner = rm[1];
    if (td) returner = new RegExp(`(${NM}) for \\d+ yards?, TOUCHDOWN`).exec(text)?.[1] ?? returner;
    retEnd = td ? into(recv) : rm ? ylOf(game, rm[2]) : touchback ? (p.end?.yardLine ?? p.next?.start?.yardLine ?? null) : landAt;
    const fLand = 0.5 + (kind === "punt" ? 0.06 : -0.05);
    if (kind === "punt") {
      c.at(snapAt).leg(260, line(at(0), { yl: kickFrom, f: 0.5 }), { ease: E.lin, h: arc(1.5) });
      c.actor("k", off.id, last(kicker), { yl: kickFrom, f: 0.5 }, snapAt - 120);
      c.wait(240);
    } else {
      c.actor("k", off.id, last(kicker), { yl: kickFrom - fwd * 3, f: 0.5 }, 0);
      c.move("k", snapAt - 40, snapAt + 300, { yl: kickFrom - fwd * 0.4, f: 0.5 }, E.inOut);
      c.at(snapAt + 300);
    }
    const hang = kind === "punt" ? 1500 : 1650;
    const kick = c.leg(hang, line({ yl: kickFrom, f: 0.5 }, { yl: landAt, f: fLand }), { ease: E.lin, h: arc(kind === "punt" ? 34 : 30), trail: { kind: "dotted" }, spin: "tumble" });
    c.fadeActor("k", kick.t0 + 400, 0.4);
    c.e("flip", { t: kick.t1 });
    let line2;
    if (touchback) {
      c.leg(520, line({ yl: landAt, f: fLand }, { yl: landAt + fwd * 3, f: fLand + 0.03 }), { ease: E.out, h: bounce(4), spin: "roll" });
      c.e("plate", { t: kick.t1 + 200, p: { yl: landAt, f: 0.8 }, text: "Touchback", hold: 1400 });
      if (retEnd != null) c.e("ballTo", { t: c.t + 450, p: { yl: retEnd, f: 0.5 } });
      land(kick.t1 + 200, retEnd);
      line2 = `Touchback · ${recv.abbr} ${recv.home ? retEnd : 100 - retEnd}`;
    } else if (fair) {
      c.actor("pr", recv.id, last(returner), { yl: landAt, f: fLand }, kick.t1 - 380);
      c.e("plate", { t: kick.t1 + 80, p: { yl: landAt, f: fLand + 0.3 }, text: "Fair catch", hold: 1500 });
      c.e("ring", { t: kick.t1, p: { yl: landAt, f: fLand }, soft: true });
      land(kick.t1, landAt);
      line2 = `Fair catch · ${shown(returner)}`;
    } else {
      c.actor("pr", recv.id, last(returner), { yl: landAt, f: fLand }, kick.t1 - 380);
      c.e("ring", { t: kick.t1, p: { yl: landAt, f: fLand }, soft: true });
      const ret = td ? Math.abs((recv.home ? 100 : 0) - landAt) : Math.abs(retEnd - landAt);
      const r = c.leg(clamp(300 + ret * 34, 420, 1500), spline([{ yl: landAt, f: fLand }, { yl: lerp(landAt, retEnd, 0.5), f: fLand + 0.16 }, { yl: retEnd, f: 0.62 }]), { ease: E.outQ, trail: { kind: "solid", team: recv.id }, carrier: "pr" });
      land(r.t1, retEnd);
      if (td) c.e("flood", { t: ctx.land, team: recv.id }).e("caption", { t: ctx.land + 120, hold: 1700, text: "Touchdown", team: recv.id });
      else c.e("yards", { t: r.t1, text: `${ret}-yd return`, team: recv.id });
      line2 = `${shown(returner)} · ${ret}-yd return`;
    }
    R(td ? "Touchdown" : kind === "punt" ? `Punt ${yds} yds` : touchback ? "Kickoff" : `Kickoff ${yds} yds`, line2, touchback ? null : recv.id);
  }

  if (kind === "fg") {
    const m = new RegExp(`(${NM}) (\\d+) yard field goal is (GOOD|No Good)(?:, (Wide Right|Wide Left|Short|Blocked))?`).exec(text);
    const kicker = m?.[1], yds = +(m?.[2] ?? 40), good = m?.[3] === "GOOD", miss = (m?.[4] ?? "").toLowerCase();
    const hold = at(-7);
    const endLine = off.home ? 110 : -10;
    const half = 3.08 / 53.3;
    const fEnd = good ? 0.5 : miss === "wide left" ? lane(0.5 - half - 0.05) : miss === "wide right" ? lane(0.5 + half + 0.05) : 0.5;
    c.at(snapAt).leg(200, line(at(0), hold), { ease: E.lin, h: arc(1) });
    c.actor("k", off.id, last(kicker), { yl: hold.yl - fwd * 2, f: 0.5 }, 0);
    c.wait(160);
    const toYl = miss === "short" ? endLine - fwd * 4 : endLine + fwd * 1.5;
    const k = c.leg(1150, line(hold, { yl: toYl, f: fEnd }), { ease: E.out, h: arc(26), trail: { kind: "dotted" }, spin: "tumble" });
    const crossT = lerp(k.t0, k.t1, 0.82);
    c.e("posts", { t: crossT, good, side: off.home ? "left" : "right", missF: fEnd });
    land(crossT, null);
    c.e("caption", { t: crossT + 80, hold: 1400, text: good ? "It's good" : "No good", team: good ? off.id : null, quiet: !good });
    if (!good) c.e("flip", { t: crossT + 300 });
    R(good ? "Field goal · good" : "Field goal · no good", `${shown(kicker)} · ${yds} yds${miss ? `, ${miss}` : ""}`);
  }

  if (kind === "flag" || kind === "flag-wiped") {
    const fm = new RegExp(`PENALTY on ([A-Z]{2,4})(?:-(${NM}))?, ([^,]+), (\\d+) yards?, enforced at (${SPOT})`).exec(text);
    const flagged = fm ? teamOfCode(game, fm[1]) : off;
    const who = fm?.[2], foul = fm?.[3] ?? "Penalty", yds = +(fm?.[4] ?? 5), fromYl = ylOf(game, fm?.[5]) ?? los;
    const toYl = p.end?.yardLine ?? fromYl + (flagged.id === off.id ? -fwd : fwd) * yds;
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
    // The flag, tossed in from the near sideline, lands on its spot; then the walk-off.
    const flagTo = { yl: fromYl, f: 0.18 };
    c.e("flag", { t0, t1: t0 + 560, from: { yl: fromYl - fwd * 3, f: -0.15 }, to: flagTo });
    c.e("plate", { t: t0 + 600, p: { yl: fromYl, f: 0.84 }, text: kind === "flag-wiped" ? "No play" : "Flag", hold: 1300, flag: true });
    const walkT = t0 + 900;
    const walkDur = 380 + yds * 45;
    c.e("walk", { t0: walkT, t1: walkT + walkDur, from: fromYl, to: toYl });
    c.e("ballTo", { t: walkT, p: { yl: toYl, f: 0.5 }, dur: walkDur, fromP: { yl: fromYl, f: 0.5 } });
    c.at(walkT + walkDur);
    land(c.t, toYl);
    ctx.flagged = flagged; ctx.flagYds = yds;
    const extra = p.end?.down === 1 && p.start?.down !== 1 && flagged.id !== off.id ? ", 1st down" : "";
    R(`⚑ ${foul.length > 18 ? foul.replace(/^Defensive /, "Def. ").replace(/^Offensive /, "Off. ") : foul}`, `${who ? shown(who) : flagged.short ?? flagged.abbr} · ${yds} yds${extra}`, flagged.id);
  }

  if (kind === "kneel") {
    const m = new RegExp(`(${NM}) kneels`).exec(text);
    c.actor("qb", off.id, last(m?.[1]), at(0), 0);
    c.at(snapAt).leg(360, line(at(0), at(-1)), { ease: E.out, carrier: "qb" });
    c.e("kneel", { t: c.t - 160 });
    land(c.t, los - fwd);
    R("Kneel", `${shown(m?.[1])} · the clock runs`);
  }

  if (kind === "break") {
    const m = /Timeout #(\d) by ([A-Z]{2,4})/.exec(text);
    const team = m ? teamOfCode(game, m[2]) : null;
    c.e("dim", { t: 120, text: m ? "Timeout" : (p.say ?? p.type) });
    land(200, null);
    // (At the half the down it ended on is nobody's any more.)
    ctx.after = p.say === "Halftime" ? { ...ctx.before, dd: "2nd half next", at: "", dist: null, down: null, none: true } : ctx.before;
    R(m ? "Timeout" : (p.say ?? p.type), m ? `${3 - +m[1]} left` : "", team?.id ?? null);
  }

  for (const l of c.legs) if (l.trail?.kind === "solid") { const a = l.path(0), b = l.path(1); l.path = line(a, { yl: b.yl, f: a.f }); }
  // The landing: the yards first, then the new spots and the next down, then the result line (R5).
  const L = ctx.land ?? c.t;
  ctx.losFrom = los;
  ctx.losTo = ctx.after.yl ?? los;
  ctx.ltgFrom = ltgOf(ctx.before, game);
  ctx.ltgTo = ltgOf(ctx.after, game);
  ctx.firstDown = ctx.after.down === 1 && ctx.after.team === ctx.before.team && kind !== "break" && !/kick/i.test(ctx.after.dd ?? "") && (kind === "run" || kind === "pass" || /flag/.test(kind));
  ctx.tLine = L + 150;
  ctx.tHead = L + 320;
  ctx.tResult = L + 440;
  ctx.tScore = ctx.pts ? L : null;
  if (ctx.firstDown) c.e("plate", { t: ctx.tLine + 120, p: { yl: ctx.ltgTo ?? ctx.losTo, f: 0.9 }, text: "1st down", hold: 1500, line: true });
  // LAB: the grass says it, and nothing else says it again.
  if (MODE !== "today") {
    ctx.paint = paintOf(c, p);
    c.ev = c.ev.filter((e) => !saidTwice(e));
    if (MODE === "grass") c.ev.push({ type: "turn", t: (ctx.paint ? ctx.paint.t + TURN_MS : L) + 400 });
  }
  c.dur = Math.max(c.t, ...c.ev.map((e) => (e.t ?? e.t1 ?? 0) + (e.hold ?? 0) + 400), ctx.tResult + 300) + 200;
  return c;
}
/** Who has the ball at t, and when that last changed (a turnover's moment, or the next snap's side once the ball's down). */
function possAt(c, t) {
  const { ctx } = c;
  const flip = c.ev.find((e) => e.type === "flip");
  const mid = flip && t >= flip.t ? ctx.def.id : ctx.before.team;
  const midSince = flip && t >= flip.t ? flip.t : -1;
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
  const paint = el("g", {}, svg); // LAB: on the grass, under every line and number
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
    el("g", { id: `fp-letters-${s.id}` }, defs).innerHTML = lettersInside(kit, `#${s.color}`.toLowerCase(), true);
    el("use", { href: `#fp-letters-${s.id}`, "data-ezt": s.home ? "right" : "left", "data-ezt-team": s.abbr, transform: `rotate(${s.home ? 90 : -90} ${cx} ${H / 2}) translate(${cx - (wide * high) / 2} ${H / 2 - high / 2}) scale(${high / 1000})` }, svg);
    // The uprights, from above: the crossbar at the end line.
    const px = s.home ? W - 1.6 : 1.6;
    const half = (3.08 / 53.3) * (H - 12);
    el("line", { x1: px, x2: px, y1: H / 2 - half, y2: H / 2 + half, stroke: "#f4f2f8", "stroke-width": 1.8, "stroke-linecap": "round", "data-posts": s.home ? "right" : "left" }, svg);
  }
  el("line", { x1: X(0), x2: X(0), y1: 0, y2: H, stroke: "#fff", "stroke-opacity": 0.55 }, svg);
  el("line", { x1: X(100), x2: X(100), y1: 0, y2: H, stroke: "#fff", "stroke-opacity": 0.55 }, svg);
  return {
    paint, // LAB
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
    dim: el("rect", { width: W, height: H, fill: "#0b0a10", opacity: 0 }, svg),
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
const FLAG_SVG =
  '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1v10" stroke="#ffc531" stroke-width="1.4"/><path d="M2 1.4c2-.8 3.6.6 5.6 0 .9-.3 1.7-.4 2.4-.3v5.2c-.7-.1-1.5 0-2.4.3-2 .6-3.6-.8-5.6 0z" fill="#ffc531"/></svg>';

/**
 * The field's player, drawing into a strip the page has laid out (FieldPlay in live-strip.tsx): its header's [data-fp-snap] and
 * [data-fp-result] ([data-fp-l1], [data-fp-l2]), the field's [data-fp-field] with its <svg data-fp-svg> and [data-fp-ov], the
 * replay mark [data-fp-replay] and the spoken line [data-fp-live]. What the score bar shows comes out through onState: who has
 * the ball, the side a flag is on, and the score to hold until the ball lands (null once it has).
 */
export function createFieldPlayer(root, opts = {}) {
  let c = null, game = null, look = null, parts = null, raf = 0, still = true, gameKey = "", said = "";
  let wasPaint = null; // LAB: what the grass said when this play began
  const $ = (s) => root.querySelector(s);
  function load(p, g) {
    MODE = root.closest("[data-down]")?.dataset.down ?? "today"; // LAB
    const key = MODE + g.sides.map((s) => `${s.id}:${s.color}:${s.abbr}:${s.home}`).join("|");
    if (key !== gameKey) {
      gameKey = key;
      game = g;
      look = teamLook(game);
      parts = turf($("[data-fp-svg]"), game, look);
      ballShape(parts.ball);
      flagShape(parts.flag);
    }
    wasPaint = c?.ctx.paint ?? null; // LAB
    c = compile(p, game);
    return c;
  }
  function draw(t) {
    const ctx = c.ctx;
    const S = scene(c, t);
    const after = t >= ctx.tHead;
    // Header: the snap until the ball's down, then the next snap.
    const st = after ? ctx.after : ctx.before;
    const side = game.sides.find((s) => s.id === st.team) ?? ctx.off;
    const drawn = MODE !== "today"; // LAB
    const snap = $("[data-fp-snap]");
    if (drawn) snap.innerHTML = snap.dataset.k = ""; // LAB
    const key = `${st.none ? "" : side.id}|${st.dd}|${st.at}`;
    if (!drawn && snap.dataset.k !== key) {
      snap.dataset.k = key;
      const down = /^(1st|2nd|3rd|4th) & (\d+|Goal)$/.test(st.dd ?? "");
      snap.innerHTML = `${st.none ? "" : `<span class="fp-mark" style="background:${look[side.id].fill};color:${look[side.id].ink}">${lettersOf(look, side.id, 11)}<i class="fp-pic" style="background-image:var(--fp-pic-${esc(side.id)},none)"></i></span>`}<b class="fp-dd"${down ? " data-sport-down" : ""}>${esc(st.dd)}</b>${st.at ? `<span class="fp-at">at ${esc(st.at)}</span>` : ""}`;
    }
    const res = $("[data-fp-result]");
    const showRes = t >= ctx.tResult && !!ctx.result;
    res.classList.toggle("off", !showRes);
    if (drawn && showRes && res.dataset.k !== ctx.result.l1 + ctx.result.l2) {
      // LAB: one line, from the left: who did it.
      res.dataset.k = ctx.result.l1 + ctx.result.l2;
      $("[data-fp-l1]").textContent = "";
      $("[data-fp-l2]").innerHTML = `<span class="fp-l2t">${esc(lineOf(c))}</span>`;
    } else if (showRes && res.dataset.k !== ctx.result.l1 + ctx.result.l2) {
      res.dataset.k = ctx.result.l1 + ctx.result.l2;
      const tagTeam = ctx.result.tag ? game.sides.find((s) => s.id === ctx.result.tag) : null;
      $("[data-fp-l1]").innerHTML = ctx.result.l1.startsWith("⚑") ? `${FLAG_SVG}${esc(ctx.result.l1.slice(2))}` : esc(ctx.result.l1);
      $("[data-fp-l2]").innerHTML = `${tagTeam ? `<span class="fp-tag" style="background:${look[tagTeam.id].fill};color:${look[tagTeam.id].ink}">${lettersOf(look, tagTeam.id, 10)}</span>` : ""}<span class="fp-l2t">${esc(ctx.result.l2)}</span>`;
    }
    if (!showRes) res.dataset.k = "";
    if (showRes && ctx.result) {
      const line = `${ctx.result.l1.replace("⚑ ", "Flag: ")}. ${ctx.result.l2}.`;
      if (line !== said) { said = line; $("[data-fp-live]").textContent = line; }
    }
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
    if (drawn) paint(t, st, after); // LAB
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
    // Marks: rings, the incomplete's cross, the uprights, the walk-off, the flood, the dim.
    parts.marks.innerHTML = "";
    let shake = 0, flood = 0, floodTeam = null, dim = 0, postsGood = null, postsU = 0, walk = null, flagE = null;
    const ovItems = [];
    for (const e of c.ev) {
      const dt = t - (e.t ?? e.t0 ?? 0);
      if (e.type === "ring" && dt >= 0 && dt < 460) { const k = dt / 460; el("circle", { cx: X(e.p.yl), cy: Yf(e.p.f), r: 3 + k * (e.soft ? 9 : 14), fill: "none", stroke: e.team ? look[e.team].mark : "#fff", "stroke-width": 2 * (1 - k) + 0.3, opacity: 1 - k }, parts.marks); }
      if (e.type === "shake" && dt >= 0 && dt < e.ms) shake = Math.sin(dt / 16) * 2.2 * (1 - dt / e.ms);
      if (e.type === "xmark" && dt >= 0) { const k = clamp(dt / 160, 0, 1); const x = X(e.p.yl), y = Yf(e.p.f), s = 3.6 * k; el("path", { d: `M${x - s},${y - s}L${x + s},${y + s}M${x + s},${y - s}L${x - s},${y + s}`, stroke: "#f4f2f8", "stroke-width": 1.8, "stroke-linecap": "round", opacity: 0.85 }, parts.marks); }
      if (e.type === "flood" && dt >= 0) { flood = dt < 260 ? dt / 260 : dt < 1600 ? 1 : Math.max(0.35, 1 - (dt - 1600) / 900); floodTeam = e.team; e._dt = dt; }
      if (e.type === "dim" && dt >= 0) { dim = clamp(dt / 300, 0, 1) * 0.42; ovItems.push({ cls: "fp-plate", text: e.text, x: W / 2, y: H / 2 - 8, o: clamp(dt / 200, 0, 1), rise: 0 }); }
      if (e.type === "posts" && dt >= 0) { postsGood = e.good; postsU = dt; }
      if (e.type === "walk" && t >= e.t0) walk = { ...e, u: E.inOut(clamp((t - e.t0) / (e.t1 - e.t0), 0, 1)) };
      if (e.type === "flag" && t >= e.t0) flagE = e;
      if (e.type === "yards" && dt >= 0) {
        // Beside the ball, on the side it was going (clear of the 1st down plate at the foot of the field).
        const q = e.at ?? { yl: ctx.landYl ?? S.ball.yl, f: S.ball.f };
        const bx0 = X(q.yl), dx = bx0 - X(ctx.los);
        let dir = dx ? Math.sign(dx) : bx0 < W / 2 ? 1 : -1;
        // As long as its words are ("19-yd return" is 108 px from the ball), or the end of the field cuts them.
        const room = Math.max(60, 27 + 6.8 * e.text.length);
        if (bx0 + dir * room < 0 || bx0 + dir * room > W) dir = -dir;
        ovItems.push({ cls: "fp-yds", text: e.text, x: bx0 + dir * 15, anchor: dir > 0 ? "left" : "right", y: Math.min(Yf(q.f) - 11, 44), o: clamp(dt / 140, 0, 1), slide: (1 - clamp(dt / 180, 0, 1)) * -dir * 6 });
      }
      if (e.type === "plate" && dt >= 0 && dt < e.hold + 300) {
        const o = dt < 140 ? dt / 140 : dt > e.hold ? 1 - (dt - e.hold) / 300 : 1;
        if (e.line) {
          // The 1st down plate beside its line, on the side away from the ball.
          const lx = X(e.p.yl);
          let side2 = Math.sign(lx - X(S.ball.yl)) || 1;
          if (lx + side2 * 70 < 0 || lx + side2 * 70 > W) side2 = -side2;
          ovItems.push({ cls: "fp-plate", text: e.text, x: lx + side2 * 3, anchor: side2 > 0 ? "left" : "right", y: H - 24, o, slide: (1 - clamp(dt / 180, 0, 1)) * -side2 * 5 });
        } else ovItems.push({ cls: "fp-plate", text: e.text, x: X(e.p.yl), y: Yf(e.p.f) - 7, o, rise: (1 - clamp(dt / 180, 0, 1)) * 4 });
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
    parts.dim.setAttribute("opacity", dim);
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
      if (Math.abs(x2 - x1) > 3) ovItems.push({ walkTag: true, text: `${ctx.flagged && ctx.flagged.id !== ctx.off.id ? "+" : "−"}${ctx.flagYds ?? Math.round(Math.abs(walk.to - walk.from))} yds`, x: (x1 + x2) / 2, y: H / 2 - 9, o: clamp((t - walk.t0) / 200, 0, 1) });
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
    if (possSide) {
      // LAB: in A the flag has the down, and it comes up as the down changes. At the half there's no down and no flag.
      const says = MODE === "flag" && !st.none ? st.dd : null;
      const turned = says && after && ctx.before.dd !== ctx.after.dd && !still ? clamp(1 - (t - ctx.tHead) / 420, 0, 1) : 0;
      if (drawn && st.none) ovItems.length = 0;
      else if (says) ovItems.push({ poss: true, says, side: possSide, left: !!possSide.home, x: walkX ?? X(losYl), pop: turned * 0.5 });
      const pop = poss.since >= 0 && t - poss.since < 420 && !still ? 1 - Math.min(1, (t - poss.since) / 420) : 0;
      if (!says && !(drawn && st.none)) ovItems.push({ poss: true, side: possSide, left: !!possSide.home, x: walkX ?? X(losYl), pop });
    }
    const fe = c.ev.find((e) => e.type === "flag");
    const flagged = fe && ctx.flagged && t >= fe.t1 ? ctx.flagged.id : null;
    const hold = ctx.tScore != null && t < ctx.tScore ? ctx.scoreBefore : null;
    if (drawn) for (const k of ["los", "ltg", "ball", "shadow", "redzone"]) parts[k].style.visibility = st.none ? "hidden" : ""; // LAB: at the half there's nothing on the field
    report({ poss: drawn && st.none ? null : (possSide?.id ?? null), flagged, hold, ...(drawn && { down: st.none ? null : st.dd, ball: st.team, left: !!side.home }) }); // LAB: the down, for the score
    // Overlays (HTML): the yards, the plates, the caption, the possession tag.
    $("[data-fp-ov]").innerHTML = ovItems
      .map((o) => {
        if (o.caption) {
          const e = o.caption, team = e.team ? game.sides.find((s) => s.id === e.team) : null;
          const inU = E.expo(clamp(o.dt / 300, 0, 1)), outU = clamp((o.dt - e.hold) / 320, 0, 1);
          // On the side away from the ball, so the caption never covers the play it names; it slides in from that edge.
          const right = X(ctx.landYl ?? S.ball.yl) < W / 2;
          const x = (1 - inU + outU) * 280 * (right ? 1 : -1);
          return `<div class="fp-o ${right ? "fp-cap-r" : ""}" style="transform:translate(${(right ? 0 : 6) + x}px,${H - 34}px);opacity:${1 - outU * 0.6}"><div class="fp-caption ${e.quiet ? "quiet" : ""}">${team ? `<span class="fp-ctag" style="background:${look[team.id].fill};color:${look[team.id].ink}">${lettersOf(look, team.id, 12)}</span>` : ""}<span class="fp-cplate" style="font-size:${e.small ? 17 : 22}px">${esc(e.text)}</span></div></div>`;
        }
        if (o.poss) {
          if (o.says) {
            // LAB: behind the ball, as far back as the end of the field; before it where there's no room behind (inside their own 23 or so). Always whole.
            const wide = 29 + 8.6 * o.says.length, room = o.left ? o.x + wide <= W - 3 : o.x - wide >= 3;
            const onRight = o.left === room;
            const way = `<svg width="12" height="15" viewBox="0 0 12 15" aria-hidden="true"><path d="${o.left ? "M12 0L0 7.5L12 15z" : "M0 0L12 7.5L0 15z"}" fill="currentColor"/></svg>`;
            return `<div class="fp-o" style="transform:translate(${o.x}px,3px) translate(${onRight ? "-1px" : "calc(-100% + 1px)"},0) scale(${1 + o.pop * 0.35});transform-origin:${onRight ? "left" : "right"} top"><span class="fp-poss fl-flag" data-fp-poss="${esc(o.side.abbr)}" data-sport-down style="background:${look[o.side.id].fill};color:#fff">${o.left ? way : ""}<span>${esc(o.says)}</span>${o.left ? "" : way}</span></div>`;
          }
          const arrow = `<svg width="11" height="12" viewBox="0 0 9 10" aria-hidden="true"><path d="${o.left ? "M9 0L0 5l9 5z" : "M0 0l9 5-9 5z"}" fill="currentColor"/></svg>`;
          // Behind the ball, but at a side's own goal line, where the end of the field (and Replay, in its corner) has that place.
          const after = o.left ? o.x + 52 <= W - 34 : o.x < 52;
          return `<div class="fp-o" style="transform:translate(${clamp(o.x, 4, W - 4)}px,3px) translate(${after ? "-1px" : "calc(-100% + 1px)"},0) scale(${1 + o.pop * 0.35});transform-origin:${after ? "left" : "right"} top"><span class="fp-poss ${o.pop > 0 ? "popping" : ""}" data-fp-poss="${esc(o.side.abbr)}" style="background:${look[o.side.id].fill};color:${look[o.side.id].ink}">${o.left ? arrow : ""}${lettersOf(look, o.side.id, 12)}${o.left ? "" : arrow}</span></div>`;
        }
        if (o.walkTag) return `<div class="fp-o" style="transform:translate(${clamp(o.x, 30, W - 30)}px,${o.y}px) translate(-50%,-50%);opacity:${o.o}"><span class="fp-wyds" data-fp-walk>${esc(o.text)}</span></div>`;
        if (o.anchor) return `<div class="fp-o" style="transform:translate(${o.x + (o.slide ?? 0)}px,${o.y}px) translate(${o.anchor === "left" ? "0" : "-100%"},0);opacity:${o.o}"><span class="${o.cls}">${esc(o.text)}</span></div>`;
        return `<div class="fp-o" style="transform:translate(${clamp(o.x, 24, W - 24)}px,${o.y + (o.rise ?? 0)}px) translate(-50%,0);opacity:${o.o}"><span class="${o.cls}">${esc(o.text)}</span></div>`;
      })
      .join("");
    $("[data-fp-replay]").style.opacity = t >= c.dur - 100 ? 1 : 0;
  }
  /** LAB: the grass at t: the word from the whistle to the next snap; in C the down, which steps aside for it. */
  function paint(t, st, after) {
    const { ctx } = c, w = ctx.paint, dir = ctx.off.home ? -1 : 1;
    // What's across the grass: from where it began to where the ball is now, and the yards beside it.
    const xs = [X(ctx.los), X(ctx.losTo), X(ctx.landYl ?? ctx.losTo)], busy = ctx.after.none ? null : [Math.min(...xs) - 30, Math.max(...xs) + 30];
    let s = "";
    if (wasPaint && !still && t < 160) s += wordOnGrass(wasPaint.text, { busy: wasPaint.busy, alpha: 0.27 * (1 - t / 160) });
    if (MODE === "grass") {
      const back = w ? w.t + TURN_MS : ctx.tHead;
      const now = t >= back ? ctx.after : ctx.before;
      const seen = w ? (t < w.t ? 1 - clamp((t - w.t + 160) / 160, 0, 1) : clamp((t - back) / 260, 0, 1)) : after ? clamp((t - back) / 260, 0, 1) : 1;
      if (!now.none && !w?.stop) s = (t < 160 && w ? s : "") + (seen > 0 ? downOnGrass(now.dd.toUpperCase(), { seen, busy: now === ctx.before ? [X(ctx.los) - 20, X(ctx.los) + 20] : busy }) : "");
      if (w && (t < back || w.stop)) s += t >= w.t ? wordOnGrass(w.text, { seen: E.expo(clamp((t - w.t) / 380, 0, 1)), alpha: 0.27 * (w.stop ? 1 : 1 - clamp((t - back + 200) / 200, 0, 1)), dir, busy }) : "";
    } else if (w && t >= w.t) s += wordOnGrass(w.text, { seen: still ? 1 : E.expo(clamp((t - w.t) / 380, 0, 1)), alpha: w.stop ? 0.46 : 0.27, dir, busy });
    if (w) w.busy = busy;
    parts.paint.innerHTML = s;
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
    // LAB: held at one moment for a picture: "word", as the grass has it.
    if (MODE !== "today" && root.closest("[data-held=word]") && c.ctx.paint) {
      still = false;
      return draw(c.ctx.paint.t + 1000);
    }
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
