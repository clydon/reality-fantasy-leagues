// Every face somebody can tap, and what the tap does, read from the source (one-face.test.js). A face here is one drawn from a season's cast or a
// league's players (Face with a `src`, Pic, Two, CastFace, UnitPic, Shot with a `who`), inside a button or a link. For each: does the tap open their card, is there an i
// beside it that does, or neither? It follows a handler through the props it's passed by, a local function, and the state a card is drawn from, so
// calling a door "onFace" isn't enough: every screen that passes it has to end at the card.
const ts = require("typescript");

const TAP = /^(button|a|m\.button|m\.a|Link|NavLink)$/;
const CARD = /kind:\s*"cast"|\bopenFace\(|\bopenCast\(/;
const SHEET = /^(ShowFace|AthleteFace|SeasonFace|FaceCardSheet|AthleteDoor)$/;
const MARK = /^(Peek|WhoMark|LookAt)$/;

const el = (n) => (ts.isJsxElement(n) ? n.openingElement : ts.isJsxSelfClosingElement(n) ? n : null);
const tagOf = (n) => el(n)?.tagName.getText() ?? null;
const attrOf = (o, name) => {
  const a = o.attributes.properties.find((x) => ts.isJsxAttribute(x) && x.name.getText() === name);
  return a?.initializer ? (ts.isJsxExpression(a.initializer) ? a.initializer.expression : a.initializer) : null;
};
const each = (n, f) => {
  f(n);
  ts.forEachChild(n, (c) => each(c, f));
};
/** The nearest component a thing is in. */
const compName = (n) => {
  if (ts.isFunctionDeclaration(n) && n.name && /^[A-Z]/.test(n.name.text)) return n.name.text;
  if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && /^[A-Z]/.test(n.name.text) && n.initializer && /=>|function/.test(n.initializer.getText())) return n.name.text;
  return null;
};
const owner = (n) => {
  for (let p = n; p; p = p.parent) if (compName(p)) return { name: compName(p), node: p };
  return null;
};
/** One of a show's people or a league's players: not a person of the couch (their Face takes `p`), nor a game's picture (its Pic has a caption). */
const isFace = (n) => {
  const o = el(n), t = tagOf(n);
  return (t === "Face" && !!attrOf(o, "src")) || (t === "Pic" && !attrOf(o, "cap")) || (t === "Two" && !!attrOf(o, "photos")) || t === "CastFace" || t === "UnitPic" || (t === "Shot" && !!attrOf(o, "who"));
};

/** `files`: [{ f: "src/new/…", src }]. Each tap: { f, line, in, how: "card" | "i" | null, why }. */
function faceTaps(files) {
  const all = files.map(({ f, src }) => ({ f, sf: ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX) }));
  const calls = new Map();
  const sheets = new Set();
  // Each file's calls by the name called.
  const runs = new Map(all.map((x) => [x.sf, new Map()]));
  for (const x of all)
    each(x.sf, (n) => {
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) runs.get(x.sf).set(n.expression.text, [...(runs.get(x.sf).get(n.expression.text) ?? []), n]);
      const t = tagOf(n);
      if (t && /^[A-Z]/.test(t)) calls.set(t, [...(calls.get(t) ?? []), { ...x, o: el(n), node: n }]);
      // A sheet that is the card with its own foot (a pick's, a waiver's): somebody comes in as a prop, and the card is what's drawn.
      if (t && SHEET.test(t) && owner(n)) sheets.add(owner(n).name);
    });
  const drawsCard = (t) => SHEET.test(t) || (sheets.has(t) && /(Face|FaceSheet|LookUp)$/.test(t));

  /** Everywhere a component is drawn. Two files can each have a Row of their own: one kept to its file is drawn only there. */
  const defined = new Set();
  for (const x of all) each(x.sf, (n) => compName(n) && defined.add(`${x.f}#${compName(n)}`));
  const drawn = (c) => {
    const f = all.find((x) => x.sf === c.node.getSourceFile()).f;
    const out = ts.isFunctionDeclaration(c.node) ? c.node : c.node.parent.parent;
    const exported = (ts.getModifiers(out) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    return (calls.get(c.name) ?? []).filter((k) => k.f === f || (exported && !defined.has(`${k.f}#${c.name}`)));
  };

  /** Where a name comes from: a prop, a local, or a piece of state. */
  const decl = (name, from) => {
    for (let p = from; p; p = p.parent) {
      if (ts.isFunctionLike(p))
        for (const q of p.parameters ?? []) {
          if (ts.isIdentifier(q.name) && q.name.text === name) return { param: p, whole: true };
          if (ts.isObjectBindingPattern(q.name)) for (const e of q.name.elements) if (e.name.getText() === name) return { param: p, prop: (e.propertyName ?? e.name).getText() };
        }
      if (ts.isBlock(p) || ts.isSourceFile(p))
        for (const s of p.statements) {
          if (ts.isFunctionDeclaration(s) && s.name?.text === name) return { node: s };
          if (ts.isVariableStatement(s))
            for (const d of s.declarationList.declarations) {
              if (ts.isIdentifier(d.name)) {
                if (d.name.text === name) return { node: d.initializer };
              } else for (const e of d.name.elements) if (e.name?.getText() === name) return { node: d.initializer, at: d, state: ts.isArrayBindingPattern(d.name) ? d.name.elements[0]?.name?.getText() : null, bound: ts.isObjectBindingPattern(d.name) ? { from: d.initializer, prop: (e.propertyName ?? e.name).getText() } : null };
            }
        }
    }
    return null;
  };
  /** A piece of state somebody is put in, and their card drawn from it (or handed to whoever draws it). */
  const stateDraws = (state, at) => {
    const top = owner(at)?.node;
    if (!top || !state) return false;
    // `const f = face ?? last`: one step from the state is still the state.
    const names = new Set([state]);
    each(top, (n) => ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && uses(n.initializer, names) && names.add(n.name.text));
    let ok = false;
    each(top, (n) => {
      const t = tagOf(n);
      if (t && drawsCard(t) && uses(el(n), names)) ok = true;
      if (ts.isCallExpression(n) && n.arguments.some((a) => ts.isIdentifier(a) && a.text === state) && ts.isIdentifier(n.expression)) {
        const d = decl(n.expression.text, n);
        const c = d?.param && !d.whole && owner(d.param);
        if (c && drawn(c).some((k) => { const v = attrOf(k.o, d.prop); let r = false; if (v) each(v, (m) => { if (tagOf(m) && drawsCard(tagOf(m))) r = true; }); return r; })) ok = true;
      }
    });
    return ok;
  };
  const uses = (n, names) => {
    let r = false;
    each(n, (m) => { if (ts.isIdentifier(m) && names.has(m.text) && !(ts.isPropertyAccessExpression(m.parent) && m.parent.name === m) && !ts.isJsxAttribute(m.parent) && !(ts.isPropertyAssignment(m.parent) && m.parent.name === m)) r = true; });
    return r;
  };

  const handsAnI = (v) => {
    let r = false;
    if (v) each(v, (n) => { if (MARK.test(tagOf(n) ?? "")) r = true; });
    return r;
  };
  /** A prop, wherever its component is drawn: true if every one of them ends at the card. */
  const viaProp = (prop, param, seen, arg) => {
    // A plain function's own argument (`sheetTonight(…, onFace)`): what it's called with.
    if (ts.isFunctionDeclaration(param) && param.name && !compName(param)) {
      const key = `${param.getStart()}(${arg})`;
      if (seen.has(key)) return true;
      const next = new Set(seen).add(key);
      const at = param.parameters.findIndex((q) => q.name.getText() === arg);
      const given = [];
      for (const n of runs.get(param.getSourceFile()).get(param.name.text) ?? []) if (n.arguments[at]) given.push(opens(n.arguments[at], next));
      return given.length ? (given.find((x) => x !== true) ?? true) : null;
    }
    const c = owner(param);
    if (c && c.node !== param && c.node.initializer !== param && !(c.node.initializer && ts.isCallExpression(c.node.initializer))) return null;
    const key = c && `${c.name}.${prop}`;
    if (!c || !prop) return null;
    if (seen.has(key)) return true;
    const next = new Set(seen).add(key);
    const passed = drawn(c).flatMap((k) => {
      // Its tap picks, and whoever draws it hands it the i for each face (`look`: stats-table.tsx).
      if (handsAnI(attrOf(k.o, "look"))) return [{ k, r: true }];
      const v = attrOf(k.o, prop);
      if (v) return [{ k, r: opens(v, next) }];
      // <Row {...a} />: what `a` holds under that name.
      const spread = k.o.attributes.properties.filter((a) => ts.isJsxSpreadAttribute(a)).map((a) => held(a.expression, prop, next)).filter((x) => x !== null);
      return spread.length ? [{ k, r: spread.find((x) => x === true) ?? spread[0] }] : [];
    });
    const bad = passed.filter((y) => y.r !== true);
    if (passed.length && !bad.length) return true;
    return `<${c.name} ${prop}> ${bad.length ? bad.map((y) => `${y.k.f}: ${y.r}`).join(" | ") : "nobody passes it"}`;
  };
  /** What a thing holds under a name ({ onFace: … }, however it got here): true, what it does instead, or null for not there. */
  const held = (of, name, seen) => {
    const key = `${of.getStart()}.${name}@${of.getSourceFile().fileName}`;
    if (seen.has(key)) return null;
    const next = new Set(seen).add(key);
    let n = of;
    while (ts.isParenthesizedExpression(n) || ts.isNonNullExpression(n) || ts.isAsExpression(n)) n = n.expression;
    if (ts.isIdentifier(n)) {
      const d = decl(n.text, n);
      if (d?.param && d.whole) return viaProp(name, d.param, next);
      if (d?.param) {
        const c = owner(d.param);
        const all = (c ? drawn(c) : []).map((k) => attrOf(k.o, d.prop)).filter(Boolean).map((v) => held(v, name, next)).filter((x) => x !== null);
        return all.length ? (all.find((x) => x !== true) ?? true) : null;
      }
      return d?.node ? held(d.node, name, next) : null;
    }
    let r = null;
    each(n, (m) => {
      if (r !== null || !ts.isObjectLiteralExpression(m)) return;
      for (const q of m.properties) {
        if (ts.isPropertyAssignment(q) && q.name.getText() === name) r = opens(q.initializer, next);
        else if (ts.isShorthandPropertyAssignment(q) && q.name.text === name) r = opens(q.name, next);
        else if (ts.isSpreadAssignment(q)) r ??= held(q.expression, name, next);
      }
    });
    return r;
  };

  /** true, or what it does instead. */
  const opens = (expr, seen = new Set()) => {
    if (!expr) return "nothing";
    const text = expr.getText();
    if (CARD.test(text)) return true;
    let why = text.replace(/\s+/g, " ").slice(0, 90);
    let done = false;
    each(expr, (id) => {
      if (done || !ts.isIdentifier(id)) return;
      // `cast!.onOpen` is `cast.onOpen`.
      let me = id;
      while (ts.isNonNullExpression(me.parent)) me = me.parent;
      const p = me.parent;
      if (ts.isPropertyAccessExpression(p) && p.name === me) return;
      // Only what's run or passed on: an argument isn't a door.
      const run = me === expr || (ts.isCallExpression(p) && p.expression === me) || (ts.isPropertyAccessExpression(p) && (p === expr || (ts.isCallExpression(p.parent) && p.parent.expression === p))) || ts.isConditionalExpression(p) || (ts.isBinaryExpression(p) && p.right === me);
      if (!run) return;
      const d = decl(id.text, id);
      if (!d) return;
      let r = null;
      if (d.param && !d.whole && ts.isPropertyAccessExpression(p)) r = held(id, p.name.text, seen);
      else if (d.param) r = viaProp(d.whole ? (ts.isPropertyAccessExpression(p) ? p.name.text : null) : d.prop, d.param, seen, id.text);
      else if (d.bound && ts.isIdentifier(d.bound.from)) {
        // const { onTap } = props;
        const up = decl(d.bound.from.text, d.at);
        if (up?.param && up.whole) r = viaProp(d.bound.prop, up.param, seen);
      } else if (d.state) r = stateDraws(d.state, d.at) || null;
      else if (d.node && ts.isPropertyAccessExpression(p) && !ts.isArrowFunction(d.node)) r = held(id, p.name.text, seen);
      else if (d.node && !seen.has(d.node)) r = opens(d.node, new Set(seen).add(d.node));
      if (r === true) done = true;
      else if (r) why = r;
    });
    return done || why;
  };

  /** An i of its own beside it: in what holds the two of them, and nothing wider. */
  const marked = (tap) => {
    let p = tap.parent;
    while (p && !el(p) && !ts.isJsxFragment(p)) p = p.parent;
    let r = false;
    if (p) for (const c of p.children ?? []) if (c !== tap) each(c, (n) => { if (MARK.test(tagOf(n) ?? "")) r = true; });
    return r;
  };

  const out = [];
  for (const x of all) {
    const seen = new Set();
    const walk = (n, tap, via) => {
      const o = el(n);
      if (o && TAP.test(o.tagName.getText()) && (attrOf(o, "onClick") || attrOf(o, "href"))) tap = { o, node: n, on: attrOf(o, "onClick") ?? attrOf(o, "href") };
      if (o && tap && isFace(n) && !seen.has(tap.node)) {
        seen.add(tap.node);
        const r = opens(tap.on);
        out.push({ f: x.f, line: x.sf.getLineAndCharacterOfPosition(tap.o.getStart()).line + 1, in: owner(tap.node)?.name ?? "", how: r === true ? "card" : marked(tap.node) ? "i" : null, why: r === true ? "" : r });
      }
      // A tile's insides kept in a name (`{body}`) are still inside it.
      if (tap && !via && ts.isJsxExpression(n) && n.expression && ts.isIdentifier(n.expression) && !ts.isJsxAttribute(n.parent)) {
        const d = decl(n.expression.text, n);
        if (d?.node) walk(d.node, tap, true);
      }
      ts.forEachChild(n, (c) => walk(c, tap, via));
    };
    walk(x.sf, null, false);
  }
  return out;
}

module.exports = { faceTaps };
