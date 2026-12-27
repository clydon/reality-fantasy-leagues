// A screen of the real app, copied as it stands (scripts/front/screens.js): its own boxes, type, colours and faces, so it's as sharp as the app is, weighs a few KB where a
// photo of it weighs a hundred, and can go from one state to the next. Nothing's drawn again by hand.
//
//   const tree = await copy(page, { hooks, size })      what's on that page's screen now, as a tree of plain boxes ({ k, s, c }): whatever may not be shown is taken off that
//       cut: y          only as far down as that, where whatever it's on cuts it off: straight across, so a line of words or a face that would be cut through isn't there
//       hooks: { name: selector }: what the front page has to find again in the copy, each a class h-<name>
//   const kept = pack("p", [[tree, tree, ...], ...], picture)   several phones' states as one: { css, drawings, phones: [[html, [[path, html], ...], ...]] }
//       a phone's first state whole, and of every one after it only what changed; `picture(src)` says what each picture is on the front page
//
// WHAT'S LEFT BEHIND, on purpose: every attribute (ids, data-, aria-, addresses, keys), every script and listener, whatever's hidden, off the screen, scrolled
// out of sight, under something that fills the screen, or only for a screen reader. What's copied is boxes, words, drawings and the way they look, and nothing else: tests/front-screens.test.js holds what's kept to that.
const inPage = ({ hooks, size, cut }) => {
  const [W, H] = size;
  /** What would be cut through: the row it's in keeps its place and its colour, and has nothing on it. */
  const hushed = new Set();
  if (cut) {
    const across = (r) => r.width > 1 && r.height > 1 && r.height < 90 && r.top < cut - 1.5 && r.bottom > cut + 1;
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const range = n.nodeType === 3 && n.data.trim() ? document.createRange() : null;
      range?.selectNodeContents(n);
      const e = range ? n.parentElement : n;
      if (range ? [...range.getClientRects()].some(across) : /^(IMG|svg|CANVAS)$/.test(n.tagName) && across(n.getBoundingClientRect())) hushed.add(e.closest("li, button, p") ?? e.parentElement);
    }
  }
  // What's coming in has come in: a card's own way in is under a second, and it's the front page's to do again.
  for (const a of document.getAnimations()) if (a.playState === "running" && Number(a.effect?.getComputedTiming().endTime) < 1000) try { a.finish(); } catch { /* one that never ends */ }
  /** What a box may look like: each is left out where it's what any box has. The first list goes down to what's inside it, the second doesn't. */
  const DOWN = ["color", "font-family", "font-size", "font-weight", "font-stretch", "font-style", "font-variation-settings", "font-feature-settings", "font-variant-numeric", "line-height", "letter-spacing", "word-spacing", "text-align", "text-transform", "text-shadow", "white-space-collapse", "text-wrap-mode", "text-wrap-style", "overflow-wrap", "word-break", "writing-mode", "text-orientation", "-webkit-text-stroke-width", "-webkit-text-stroke-color"];
  const OWN = ["display", "position", "z-index", "margin-top", "margin-right", "margin-bottom", "margin-left", "padding-top", "padding-right", "padding-bottom", "padding-left", "border-top-width", "border-right-width", "border-bottom-width", "border-left-width", "border-top-style", "border-right-style", "border-bottom-style", "border-left-style", "border-top-color", "border-right-color", "border-bottom-color", "border-left-color", "border-top-left-radius", "border-top-right-radius", "border-bottom-right-radius", "border-bottom-left-radius", "background-color", "background-image", "background-size", "background-position-x", "background-position-y", "background-repeat", "background-clip", "box-shadow", "opacity", "transform", "translate", "scale", "rotate", "filter", "backdrop-filter", "mix-blend-mode", "isolation", "clip-path", "mask-image", "mask-size", "mask-position", "mask-repeat", "mask-composite", "overflow-x", "overflow-y", "flex-direction", "flex-wrap", "align-items", "justify-content", "align-content", "align-self", "justify-self", "justify-items", "order", "row-gap", "column-gap", "grid-template-columns", "grid-template-rows", "grid-auto-flow", "grid-row-start", "grid-row-end", "grid-column-start", "grid-column-end", "object-fit", "object-position", "outline-width", "outline-style", "outline-color", "outline-offset", "text-overflow", "text-decoration-line", "text-decoration-color", "text-decoration-thickness", "text-underline-offset", "vertical-align", "-webkit-line-clamp", "-webkit-box-orient"];
  /** Of a drawing (an SVG), beside its own shape. */
  const INK = ["color", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "stroke-dashoffset", "fill-opacity", "stroke-opacity", "fill-rule", "font-family", "font-size", "font-weight", "font-stretch", "font-style", "font-variation-settings", "letter-spacing", "text-anchor", "dominant-baseline", "writing-mode"];
  const INK_OWN = ["opacity", "filter", "clip-path", "mask-image", "stop-color", "stop-opacity"];
  const SHAPE = new Set(["viewBox", "preserveAspectRatio", "d", "x", "y", "x1", "x2", "y1", "y2", "cx", "cy", "r", "rx", "ry", "fx", "fy", "dx", "dy", "points", "width", "height", "offset", "gradientUnits", "gradientTransform", "patternUnits", "patternTransform", "clipPathUnits", "maskUnits", "pathLength", "transform"]);
  const plain = document.createElement("div");
  plain.style.cssText = "all:initial;display:block;box-sizing:border-box";
  document.body.append(plain);
  const usual = Object.fromEntries([...DOWN, ...OWN, ...INK, ...INK_OWN].map((p) => [p, getComputedStyle(plain).getPropertyValue(p)]));
  plain.remove();
  Object.assign(usual, { "stop-color": "rgb(0, 0, 0)" });
  const px = (v) => v.replace(/(\d+\.\d{3})\d+px/g, "$1px").replace(/(\d+\.\d{3})\d+(?=[ ,)/])/g, "$1");
  const near = (v) => v.replace(/(\d+\.\d{2})\d+/g, "$1");
  const ids = new Map();
  const ref = (v) => v.replace(/url\("?#([^")]+)"?\)/g, (_, id) => `url(#${ids.get(id) ?? ids.set(id, `@${ids.size}@`).get(id)})`);
  const named = Object.entries(hooks).flatMap(([name, sel]) => [...document.querySelectorAll(sel)].map((e) => [e, name]));
  /** An edge that isn't drawn has no width, style or colour of its own; nor has a line round something, or under words, that isn't there. */
  const bare = (look, s) => {
    for (const side of ["top", "right", "bottom", "left"]) if (s.getPropertyValue(`border-${side}-style`) === "none" || s.getPropertyValue(`border-${side}-width`) === "0px") for (const k of ["width", "style", "color"]) delete look[`border-${side}-${k}`];
    if (s.outlineStyle === "none") for (const k of ["width", "style", "color", "offset"]) delete look[`outline-${k}`];
    if (s.textDecorationLine === "none") for (const k of ["text-decoration-color", "text-decoration-thickness", "text-underline-offset"]) delete look[k];
    if (!/flex|grid/.test(s.display)) for (const k of ["row-gap", "column-gap", "flex-direction", "flex-wrap", "align-items", "justify-content", "align-content", "justify-items"]) delete look[k];
    if (!/grid/.test(s.display)) for (const k of ["grid-template-columns", "grid-template-rows", "grid-auto-flow"]) delete look[k];
    if (look.display === "list-item") delete look.display;
    if (!["transform", "translate", "scale", "rotate"].every((p) => s.getPropertyValue(p) === "none")) look["transform-origin"] = px(s.transformOrigin);
    return look;
  };
  /** Pinned to the screen: they're put over the page, wherever in it they're written. */
  const pinned = [];
  const lines = (from, list, skip) => Object.fromEntries(list.map((p) => [p, px(from.getPropertyValue(p))]).filter(([p, v]) => v !== "" && v !== skip(p)));

  function drawing(svg, up) {
    const seen = (e, above) => {
      const s = getComputedStyle(e);
      if ((s.display === "none" || (e !== svg && Number(s.opacity) === 0)) && e.tagName !== "stop") return "";
      const at = {};
      for (const a of e.attributes) if (SHAPE.has(a.name)) at[a.name] = near(a.value);
      if (e.id) at.id = ids.get(e.id) ?? ids.set(e.id, `@${ids.size}@`).get(e.id);
      const now = {};
      for (const p of INK) now[p] = px(s.getPropertyValue(p));
      const ink = Object.fromEntries(Object.entries(now).filter(([p, v]) => v !== above[p]));
      for (const p of INK_OWN) if (s.getPropertyValue(p) && s.getPropertyValue(p) !== usual[p]) ink[p] = s.getPropertyValue(p);
      if (e !== svg && s.transform !== "none" && !e.hasAttribute("transform") && !e.hasAttribute("patternTransform") && !e.hasAttribute("gradientTransform")) Object.assign(ink, { transform: s.transform, "transform-origin": s.transformOrigin, "transform-box": s.transformBox });
      const esc = (v) => String(v).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
      const kids = [...e.childNodes].map((k) => (k.nodeType === 3 ? (k.data.trim() ? esc(k.data) : "") : k.nodeType === 1 && !/^(title|desc|style|script|animate\w*)$/.test(k.tagName) ? seen(k, now) : "")).join("");
      const style = Object.entries(ink).map(([p, v]) => `${p}:${ref(v)}`).join(";");
      return e === svg ? { at, style: ink, kids } : `<${e.tagName}${Object.entries(at).map(([k, v]) => ` ${k}="${esc(ref(v))}"`).join("")}${style ? ` style="${esc(style)}"` : ""}>${kids}</${e.tagName}>`;
    };
    return seen(svg, up);
  }

  /** One of it: a box, a picture, a drawing or words. `up`: what it has from whatever it's in; `clip`: what can be seen of it from there ([left, top, right, bottom]). */
  function box(e, up, top = false, clip = [0, 0, W, cut ?? H]) {
    const s = getComputedStyle(e);
    if (s.display === "none" || /^(SCRIPT|STYLE|TEMPLATE|LINK|NOSCRIPT|IFRAME|TITLE)$/.test(e.tagName)) return null;
    const b = e.getBoundingClientRect();
    const loose = /absolute|fixed/.test(s.position);
    const unseen = Number(s.opacity) === 0 || s.visibility === "hidden";
    // Only said aloud: a pixel of it, clipped.
    if (loose && (unseen || (b.width <= 1.5 && b.height <= 1.5))) return null;
    if (s.position === "fixed" && !top) return void pinned.push([e, up]);
    // (One that sticks, on a page that's scrolled, is where it's stuck, and its own place in the page stays empty.)
    if (s.position === "sticky" && scrollY > 0 && !top) {
      pinned.push([e, up]);
      return { k: "box", h: [], c: [], s: { width: px(s.width), height: px(s.height), "margin-top": s.marginTop, "margin-bottom": s.marginBottom } };
    }
    // Off the screen, or scrolled out of what it's in: its place is kept, and nothing of what it says.
    // (One that's only a wrapper has no place of its own: what's in it has.)
    const through = s.display === "contents";
    const off = !through && (b.bottom < clip[1] - 1 || b.top > clip[3] + 1 || b.right < clip[0] - 1 || b.left > clip[2] + 1);
    if (off && loose && !e.children.length) return null;
    const drawn = e.tagName.toLowerCase() === "svg";
    const inline = s.display === "inline" && e.tagName !== "IMG" && !drawn;
    const now = {};
    for (const p of DOWN) now[p] = px(s.getPropertyValue(p));
    const look = { ...Object.fromEntries(Object.entries(now).filter(([p, v]) => v !== up[p])), ...lines(s, OWN, (p) => usual[p]) };
    bare(look, s);
    // Where it is, as it came out: nothing's worked out again on the front page.
    if (s.position === "sticky") look.position = "relative";
    if (s.position === "fixed") look.position = "absolute";
    if (top && e !== document.body) Object.assign(look, { position: "absolute", top: `${b.top}px`, left: `${b.left}px`, "margin-top": "0px", "margin-left": "0px" });
    else if (loose) Object.assign(look, { top: px(s.top), left: px(s.left) });
    if (s.position === "relative") for (const k of ["top", "left"]) if (s[k] !== "auto" && s[k] !== "0px") look[k] = px(s[k]);
    if (!inline && !through) Object.assign(look, { width: px(s.width), height: px(s.height) });
    // (A drawing in a line of words is as large as it is there.)
    if (drawn && s.display === "inline") look.display = "inline-block";
    // A button keeps what's in it in its middle by itself; a box is told to.
    if (e.tagName === "BUTTON" && /^(block|inline-block)$/.test(s.display)) Object.assign(look, { display: s.display === "block" ? "grid" : "inline-grid", "align-content": "center" });
    const node = { k: "box", s: look, c: [], h: named.filter(([x]) => x === e).map(([, n]) => n) };
    if (e.tagName === "IMG") {
      return { ...node, k: "img", src: e.currentSrc || e.src };
    }
    if (e.tagName === "CANVAS") return { ...node, k: "img", src: e.toDataURL("image/webp", 0.9) };
    if (e.tagName.toLowerCase() === "svg") {
      const d = drawing(e, { ...Object.fromEntries(INK.map((p) => [p, usual[p]])), ...now });
      return { ...node, k: "svg", s: { ...look, ...d.style }, at: d.at, svg: d.kids };
    }
    if (hushed.has(e)) return { ...node, c: [] };
    if (off || unseen) return { ...node, s: Object.fromEntries(Object.entries(look).filter(([p]) => !/background|shadow|border|outline/.test(p) || /width/.test(p))) };
    for (const [which, first] of [["::before", true], ["::after", false]]) {
      const x = getComputedStyle(e, which);
      if (x.content === "none" || x.content === "normal" || x.display === "none" || Number(x.opacity) === 0) continue;
      const own = {};
      for (const p of DOWN) own[p] = px(x.getPropertyValue(p));
      const it = { ...Object.fromEntries(Object.entries(own).filter(([p, v]) => v !== now[p])), ...lines(x, OWN, (p) => usual[p]), ...(x.display === "inline" ? {} : { width: px(x.width), height: px(x.height) }), ...(/absolute|relative/.test(x.position) ? { top: px(x.top), left: px(x.left) } : {}) };
      bare(it, x);
      // (Room for a thumb, with nothing drawn in it.)
      if (/^""$/.test(x.content) && x.position === "absolute" && x.backgroundColor === "rgba(0, 0, 0, 0)" && x.backgroundImage === "none" && x.boxShadow === "none" && x.borderStyle === "none") continue;
      node[first ? "before" : "after"] = { k: "box", s: it, c: /^"(.+)"$/.test(x.content) ? [{ k: "text", t: x.content.slice(1, -1) }] : [], h: [] };
    }
    if (/^(INPUT|TEXTAREA)$/.test(e.tagName)) {
      const p = getComputedStyle(e, "::placeholder");
      node.s = { ...node.s, display: "flex", "align-items": "center" };
      node.c = [{ k: "box", h: [], s: e.value ? {} : { color: p.color, ...(p.fontSize !== s.fontSize && { "font-size": p.fontSize }) }, c: [{ k: "text", t: e.value || e.placeholder }] }];
      return node;
    }
    for (const k of e.childNodes) {
      if (k.nodeType === 3) {
        const t = /pre/.test(s.whiteSpace) ? k.data : k.data.replace(/\s+/g, " ");
        if (t) node.c.push({ k: "text", t });
      } else if (k.nodeType === 1) {
        const x = box(k, now, false, s.overflowX === "visible" && s.overflowY === "visible" ? clip : [Math.max(clip[0], b.left), Math.max(clip[1], b.top), Math.min(clip[2], b.right), Math.min(clip[3], b.bottom)]);
        if (x) node.c.push(x);
      }
    }
    // (A gap in what the page was written as is only a gap between words.)
    const word = (x) => x && (x.k === "text" ? x.t !== " " : /^inline/.test(x.s.display ?? "") || x.inline);
    node.c = node.c.filter((x, i, l) => x.k !== "text" || x.t !== " " || (!/flex|grid/.test(s.display) && word(l[i - 1]) && word(l[i + 1])));
    if (node.before) node.c.unshift(node.before);
    if (node.after) node.c.push(node.after);
    delete node.before;
    delete node.after;
    // Scrolled: what's in it stands that much higher.
    const first = node.c.find((x) => x.k === "box" && !/absolute/.test(x.s.position ?? ""));
    if (e.scrollTop > 0 && first && e !== document.body) {
      const own = parseFloat(first.s["margin-top"]) || 0;
      first.s["margin-top"] = `${own - e.scrollTop}px`;
      // (But for one that sticks to the top of it, which is where it's stuck.)
      const stuck = [...e.children].find((x) => getComputedStyle(x).display !== "none");
      if (stuck && getComputedStyle(stuck).position === "sticky") first.s.top = px(`${stuck.getBoundingClientRect().top - b.top - parseFloat(s.borderTopWidth) - parseFloat(s.paddingTop) - own + e.scrollTop}px`);
    }
    if (e.scrollLeft > 0 && first) first.s["margin-left"] = `${(parseFloat(first.s["margin-left"]) || 0) - e.scrollLeft}px`;
    return node;
  }

  const body = box(document.body, Object.fromEntries(DOWN.map((p) => [p, usual[p]])), true);
  Object.assign(body.s, { position: "absolute", top: `${-scrollY}px`, left: "0px" });
  const whole = { k: "box", h: [], s: { position: "absolute", top: "0px", left: "0px", width: `${W}px`, height: `${cut ?? H}px`, "overflow-x": "hidden", "overflow-y": "hidden", "background-color": [document.body, document.documentElement].map((e) => getComputedStyle(e).backgroundColor).find((c) => c !== "rgba(0, 0, 0, 0)") ?? "rgb(11, 14, 21)" }, c: [body] };
  for (let i = 0; i < pinned.length; i++) {
    const x = box(pinned[i][0], Object.fromEntries(DOWN.map((p) => [p, usual[p]])), true);
    if (x) whole.c.push(x);
  }
  return whole;
};

/** What's on that page's screen, as a tree: whoever asks has let what moves come to rest. The page itself isn't touched. */
async function copy(page, { hooks = {}, size = null, cut = null } = {}) {
  const v = page.viewportSize();
  return page.evaluate(inPage, { hooks, size: size ?? [v.width, v.height], cut });
}

/** Without what's under something that fills the screen: a page a sheet's over is nobody's to read, and there may be anything on it. */
function uncovered(tree) {
  const solid = (c) => c && !/^rgba\(.*, 0(\.\d+)?\)$|\/ 0?\.\d+\)$|transparent/.test(c);
  // (By itself, or by the one box that it is.)
  const fills = (n) => n.k === "box" && parseFloat(n.s.width) >= parseFloat(tree.s.width) - 1 && parseFloat(n.s.height) >= parseFloat(tree.s.height) - 1 && (solid(n.s["background-color"]) || (n.c.length === 1 && fills(n.c[0])));
  const over = tree.c.findLastIndex((n, i) => i > 0 && fills(n));
  return over > 0 ? { ...tree, c: tree.c.slice(over) } : tree;
}

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
/** Several phones' states, as one style and one piece of page each. `name`: what the classes begin with. */
function pack(name, phones, picture) {
  const looks = new Map();
  /** A big drawing (a football field) is on every phone and in every state: it's kept once, and put in its place (kit/phone-put.js). */
  const drawings = [];
  const drawn = (svg) => {
    if (svg.length < 250) return svg;
    if (!drawings.includes(svg)) drawings.push(svg);
    return `{{${drawings.indexOf(svg)}}}`;
  };
  const cls = (s) => {
    const key = Object.entries(s).map(([p, v]) => `${p}:${p === "font-family" ? "Archivo,sans-serif" : v.replace(/url\("([^"]+)"\)/g, (_, u) => (u.startsWith("#") ? `url(${u})` : `url(${picture(u)})`))}`).join(";");
    if (!key) return "";
    return looks.get(key) ?? looks.set(key, `${name}${looks.size.toString(36)}`).get(key);
  };
  const html = (n) => {
    if (n.k === "text") return esc(n.t);
    const c = [cls(n.s), ...(n.h ?? []).map((x) => `h-${x}`)].filter(Boolean).join(" ");
    if (n.k === "img") return `<img class="${c}" src="${picture(n.src)}" alt="">`;
    // (A drawing's own names are its own on this page: two phones may have the same one.)
    if (n.k === "svg") return `<svg class="${c}"${Object.entries(n.at).filter(([k]) => !/^(width|height|id)$/.test(k)).map(([k, v]) => ` ${k}="${v}"`).join("")}>${drawn(n.svg.replace(/@(\d+)@/g, `${name}g$1`))}</svg>`;
    return `<div class="${c}">${n.c.map(html).join("")}</div>`;
  };
  const same = (a, b) => a.k === b.k && a.k === "box" && a.c.length === b.c.length && JSON.stringify([a.s, a.h]) === JSON.stringify([b.s, b.h]);
  const changes = (a, b, path = []) => {
    if (JSON.stringify(a) === JSON.stringify(b)) return [];
    // (Words are no element of their own: whatever they're in is what changes.)
    if (!same(a, b) || a.c.some((x) => x.k === "text") || b.c.some((x) => x.k === "text")) return [[path.join("."), html(b)]];
    return a.c.flatMap((x, i) => changes(x, b.c[i], [...path, i]));
  };
  // One that begins nearly as the first does (the same screen on another evening) is kept as what's different from it, where that's shorter.
  const all = phones.map((states, p) => states.map((t, i) => {
    if (i) return changes(states[i - 1], t);
    const [whole, less] = [html(t), p ? changes(phones[0][0], t) : null];
    return less && JSON.stringify(less).length < whole.length * 0.6 ? less : whole;
  }));
  // (The same field dimmed, or with the ball further on, begins as the other does for most of its length: that much is kept once too, and put before what's left of each.)
  const big = drawings.map((d, i) => i).filter((i) => drawings[i].length > 5000);
  let alike = big.length > 1 ? drawings[big[0]] : "";
  for (const i of big.slice(1)) { let n = 0; while (n < alike.length && alike[n] === drawings[i][n]) n++; alike = alike.slice(0, n); }
  if (alike.length < 5000) return { css: [...looks].map(([s, c]) => `.${c}{${s}}`).join("\n"), drawings, phones: all };
  for (const i of big) drawings[i] = drawings[i].slice(alike.length);
  const first = drawings.push(alike) - 1;
  const put = (h) => h.replace(/\{\{(\d+)\}\}/g, (m, n) => (big.includes(Number(n)) ? `{{${first}}}${m}` : m));
  return { css: [...looks].map(([s, c]) => `.${c}{${s}}`).join("\n"), drawings, phones: all.map((states) => states.map((x) => (typeof x === "string" ? put(x) : x.map(([at, h]) => [at, put(h)])))) };
}
module.exports = { copy, pack, uncovered };
