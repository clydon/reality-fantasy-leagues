// Describe's small ask's menu (docs/PLAN-describe-anything.md D3; first the writer spike's, the reader spike: how far a reader with
// no generative AI gets at turning a typed request into a game). The Start-a-game gallery's catalog (../../start-gallery) is a
// closed menu that reaches every value the engine plays, so "words to a game" is choosing from it: a base, its changes, and their
// controls' values. This file lays that menu out as data a reader can match against: every base (name, square line, two sentences,
// effort, length), every change (its row, name, line, the kinds of game it's offered on), every control's options (value, label,
// sub-line), every numeric slot (a stepper's range, a chip's options and its "other" range), the question kinds Add a question
// offers and their own controls; and, per page, the moments research answers (id and label), the stages still to come, the
// properties and the cast's names.
//
// Pure, CommonJS like the catalog: Describe's route asks with it (./index.js), and the writer spike's readers require it through
// scripts/dev-test/writer-spike/menu.js, which keeps its command line (it moved here, unchanged, when D3 went live).
//
//   const M = require("./menu.js");  M.menu()  M.pageMenu(pg)  M.slotsFor(changeId)  M.optionLabel(changeId, controlId, value)
//
// Reimplemented here (the catalog doesn't export them): nothing; this only reads the catalog's exports.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, like the catalog (../../start-gallery) */
const C = require("../../start-gallery/index.js");
const { MOVED } = require("../../start-gallery/menu.js");

const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const ROWNAME = Object.fromEntries(C.ROWS.map((r) => [r.id, r.name]));

/** A base as the reader sees it: its words, its kind of game, and whether it can be made now. */
function baseEntry(b, sport) {
  const cat = C.CATS.find((c) => c.id === b.cat) || {};
  // One the app has no screen for yet stays on the list, so asking for it by name is answered: it isn't ready.
  const state = sport ? "sport" : b.coming || b.noScreen ? "coming" : !b.spec ? "needs" : "ready";
  return {
    id: b.id, cat: b.cat, catName: cat.name || b.cat, also: b.also || null, name: b.name, plain: b.plain, about: b.about,
    effort: b.effort, len: b.len, sport: !!sport, coming: b.coming || null, needs: b.needs || null, moment: !!b.moment,
    state, kind: b.spec ? C.kindOf(C.expand(b.spec)) : null,
    doc: `${b.name}. ${b.plain}. ${b.about}`,
  };
}

/** A control's options as [{ value, label, sub }], its numeric slot when it holds a number. */
function controlEntry(change, k) {
  const options = (k.options || []).map(([value, label, sub]) => ({ value, label, sub: sub || null }));
  const numeric = k.kind === "stepper" || (k.kind === "chips" && (options.some((o) => isNum(o.value)) || isObj(k.other)));
  const slot = numeric
    ? {
        min: k.kind === "stepper" ? k.range[0] : k.other ? k.other.min : Math.min(...options.filter((o) => isNum(o.value)).map((o) => o.value)),
        max: k.kind === "stepper" ? k.range[1] : k.other ? k.other.max : Math.max(...options.filter((o) => isNum(o.value)).map((o) => o.value)),
        step: k.kind === "stepper" ? 1 : (k.other && k.other.step) || 1,
        words: options.filter((o) => !isNum(o.value)).map((o) => o.value),
      }
    : null;
  return { change, id: k.id, key: `${change}.${k.id}`, label: k.label, kind: k.kind, vocab: k.vocab || null, options, def: k.def, more: !!k.more, slot };
}

/** A change as the reader sees it: its row, words, the kinds of game it's offered on, its controls. */
function changeEntry(c) {
  return {
    id: c.id, row: c.row, rowName: ROWNAME[c.row] || c.row, name: c.name, line: c.line, icon: c.icon, kinds: c.kinds || null,
    coming: c.coming || null, sheet: c.sheet || null, start: c.start || null, sport: !!c.sport, needs: c.needs || null,
    always: !c.apply && !c.sheet && !c.start && !c.coming,
    controls: (c.controls || []).filter((k) => !k.kept).map((k) => controlEntry(c.id, k)),
    doc: `${c.name}: ${c.line}`,
  };
}

let MENU = null;
/** The page-independent menu: bases, changes, their controls and numeric slots, the question kinds and their controls. */
function menu() {
  if (MENU) return MENU;
  // (One that's been dropped for good is on none either: asked for by name, the nearest that play are what's offered, never that it's on its way.)
  const bases = [...C.BASES.filter((b) => !(b.noScreen && MOVED[b.id] === "dropped")).map((b) => baseEntry(b, false)), ...C.SPORT.map((b) => baseEntry(b, true))];
  // What has no screen for its next move is on no menu (start-gallery/no-screen.js).
  const changes = C.CHANGES.filter((c) => !c.kept).map(changeEntry);
  const controls = changes.flatMap((c) => c.controls);
  const options = controls.flatMap((k) => k.options.map((o) => ({ change: k.change, control: k.id, ...o })));
  const slots = controls.filter((k) => k.slot);
  const questions = C.QUESTION_KINDS.map((q) => ({ ...q, doc: q.name }));
  const questionControls = C.QUESTION_CONTROLS.filter((k) => !k.ballot).map((k) => controlEntry("q", k));
  MENU = { bases, changes, controls, options, slots, questions, questionControls, cats: C.CATS, rows: C.ROWS };
  return MENU;
}

/** What a page adds to the menu: its moments (what research answers), the stages still to come, properties, the cast's names. */
function pageMenu(pg) {
  const moments = ((pg && pg.moments) || []).map((m) => ({ id: m.id, label: m.label || m.id }));
  const cast = (pg && Array.isArray(pg.cast) ? pg.cast : []).map((c) => (typeof c === "string" ? c : c.name)).filter(Boolean);
  const groups = [...new Set((pg && Array.isArray(pg.cast) ? pg.cast : []).map((c) => c && c.group).filter(Boolean))];
  return {
    moments,
    later: (pg && pg.later) || [],
    phases: (pg && pg.phases) || [],
    properties: (pg && pg.properties) || [],
    cast,
    groups,
    show: (pg && pg.show) || "",
    couch: pg ? pg.couch : null,
  };
}

const baseOf = (id) => menu().bases.find((b) => b.id === id) || null;
const changeOf = (id) => menu().changes.find((c) => c.id === id) || null;
const controlOf = (change, id) => (change === "q" ? menu().questionControls : (changeOf(change) || { controls: [] }).controls).find((k) => k.id === id) || null;
const slotsFor = (change) => menu().slots.filter((k) => k.change === change);
const optionLabel = (change, control, value) => {
  const k = controlOf(change, control);
  const o = k && k.options.find((x) => String(x.value) === String(value));
  return o ? o.label : String(value);
};

/** Whether a value fits a control: one of its options, or a number in its slot's range (a chip's "other" too). */
function valueFits(k, v) {
  if (!k) return false;
  if (k.kind === "switch") return typeof v === "boolean";
  if (k.kind === "text") return typeof v === "string" && v.length <= (k.max || 40);
  if (k.kind === "checklist") return Array.isArray(v) && v.every((x) => k.options.some((o) => o.value === x));
  if (k.options.some((o) => String(o.value) === String(v))) return true;
  if (k.slot && isNum(v)) return v >= k.slot.min && v <= k.slot.max && (k.slot.step < 1 ? Math.abs(v / k.slot.step - Math.round(v / k.slot.step)) < 1e-9 : true);
  return false;
}

module.exports = { menu, pageMenu, baseOf, changeOf, controlOf, slotsFor, optionLabel, valueFits, ROWNAME };
