// Words over words (the user, 2026-11-15: a chart's "−0.5" sat on its episode "2" through every look at a round's frames): every
// visible text's drawn box (a text node's glyph boxes, an SVG label's box, each cut to whatever clips it, its own box included, so a
// truncated name counts only up to its ellipsis), shrunk by a pixel so touching isn't overlapping, against every other's. A box
// covered by another layer (a sheet over the page) doesn't count; a word on a word does. Used by the screenshot story's capture
// (story-situations.js) and the game page's first look (check-game-page.js).
//   const { overlapsIn, overlapsDown } = require("./overlaps");
//   await overlapsIn(page, viewportHeight)   -> [[word, word], ...] in the view as it stands
//   await overlapsDown(page, viewportHeight) -> the same for the whole page, a screen at a time (scrolled back to the top after)
//
// Words cut short (2026-12-22, "Johnny Bananas" where "John" had been): each of `names` as it's drawn, anywhere it's said on the page,
// against every box that clips it. Something that scrolls sideways isn't a cut; what's under a sheet or folded away isn't looked at.
//   const { cutIn } = require("./overlaps");
//   await cutIn(page, ["Johnny Bananas", "CT"])   -> [{ name, how, of, text, at }, ...], once each:
//     how    ellipsis (it ends in "…"), clipped (its box ends mid-letter), off (past the screen's edge), broken (a word of it runs on to
//            the next line), over (whole, but wider than the place it's in)       of   the share of it that's drawn (0 to 1)
//     at     where: the nearest data- name, tag and classes
//
// Faces out of line (2026-12-22): in a row of faces, one that sits higher than the others because its name takes two lines (a button
// centres what's in it: `self-start` holds it to the top).
//   const { offLine } = require("./overlaps");
//   await offLine(page)   -> [[words, pixels], ...]
// Reports; never fails a run by itself.

const inView = (h) => {
    const boxes = [];
    // Hidden: by style, or folded away in a closed <details> (its contents still lay out and hit-test, so they'd count otherwise).
    const visible = (el) => {
      if (el.checkVisibility && !el.checkVisibility()) return false;
      const sum = el.closest("summary");
      for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
        if (e.tagName === "DETAILS" && !e.open && !(sum && sum.parentElement === e)) return false;
        const cs = getComputedStyle(e);
        if (cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) === 0) return false;
      }
      return true;
    };
    // Covered means another layer is over it (a sheet over the page, a higher sheet over a lower one, a pinned bar or a table's
    // pinned column over what scrolls under it), not another word: a word on a word is what's being looked for.
    const layer = (e) => {
      for (let x = e; x && x !== document.body; x = x.parentElement) {
        if (x.getAttribute("role") === "dialog") return x;
        const pos = getComputedStyle(x).position;
        if (pos === "fixed" || pos === "sticky") return x;
      }
      return document.body;
    };
    const onTop = (el, r) => { const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!hit && layer(hit) === layer(el); };
    // What's drawn of a word: its box cut to every box that clips it, its own included (a truncated name's text runs on past its
    // ellipsis, unseen; a row scrolled under a sheet's pinned header isn't seen at all). Null when nothing of it shows.
    const shown = (el, r) => {
      let l = r.left, t = r.top, rr = r.right, bb = r.bottom;
      for (let e = el; e && e !== document.body; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
        const x = e.getBoundingClientRect();
        if (cs.overflowX !== "visible") (l = Math.max(l, x.left)), (rr = Math.min(rr, x.right));
        if (cs.overflowY !== "visible") (t = Math.max(t, x.top)), (bb = Math.min(bb, x.bottom));
      }
      return rr - l >= 2 && bb - t >= 2 ? { left: l, top: t, right: rr, bottom: bb, width: rr - l, height: bb - t } : null;
    };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent.trim(), el = n.parentElement;
      if (!text || !el || !visible(el)) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const rects = el.closest("svg") ? [el.getBoundingClientRect()] : [...range.getClientRects()];
      for (const r0 of rects) {
        const r = r0.width < 2 || r0.height < 2 ? null : shown(el, r0);
        if (!r || r.bottom <= 0 || r.top >= h || !onTop(el, r)) continue;
        boxes.push({ text: text.slice(0, 40), el, l: r.left + 1, t: r.top + 1, r: r.right - 1, b: r.bottom - 1 });
      }
    }
    const out = [];
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), hh = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      if (w > 1 && hh > 1) out.push([a.text, b.text]);
    }
    return out;
  };

async function overlapsIn(p, h) {
  return p.evaluate(inView, h).catch(() => []);
}

async function overlapsDown(p, h) {
  const tall = await p.evaluate(() => document.documentElement.scrollHeight).catch(() => h);
  const seen = new Set(), out = [];
  for (let y = 0; y < tall; y += Math.max(200, h - 120)) {
    await p.evaluate((v) => window.scrollTo(0, v), y);
    await p.waitForTimeout(120);
    for (const hit of await overlapsIn(p, h)) {
      const k = hit.join("\u0000");
      if (!seen.has(k)) seen.add(k), out.push(hit);
    }
  }
  await p.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
  return out;
}

const cut = (names) => {
  const visible = (el) => {
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    for (let e = el; e; e = e.parentElement) if (e.tagName === "DETAILS" && !e.open && !e.querySelector(":scope > summary")?.contains(el)) return false;
    return true;
  };
  const where = (el) => {
    let d = null;
    for (let e = el; e && e !== document.body && !d; e = e.parentElement) d = [...e.attributes].find((a) => /^data-/.test(a.name) && !/^data-(base|state|open|closed|slot|starting|ending|side|align|nested)/.test(a.name));
    return `${d ? `[${d.name}${d.value && d.value.length < 24 ? `=${d.value}` : ""}] ` : ""}<${el.tagName.toLowerCase()} class="${String(el.getAttribute("class") ?? "").slice(0, 110)}">`;
  };
  // The longest first, so "Johnny Bananas" is never read as a "Johnny" of someone else's.
  const all = [...names].sort((a, b) => b.length - a.length);
  const letter = /[\p{L}\p{N}]/u;
  // The open sheet alone where there is one: what's under it is looked at without it.
  const sheets = [...document.querySelectorAll("[role=dialog]")].filter((e) => {
    const b = e.getBoundingClientRect();
    return visible(e) && b.width > 40 && b.height > 40 && b.top < innerHeight - 20 && b.bottom > 20;
  });
  const root = sheets.at(-1) ?? document.body;
  const out = new Map();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    const text = n.textContent;
    if (!el || !text.trim() || el.closest(".sr-only,script,style") || !visible(el)) continue;
    const taken = [];
    for (const name of all) {
      for (let i = text.indexOf(name); i >= 0; i = text.indexOf(name, i + 1)) {
        const j = i + name.length;
        if ((text[i - 1] && letter.test(text[i - 1])) || (text[j] && letter.test(text[j])) || taken.some(([a, b]) => i < b && j > a)) continue;
        taken.push([i, j]);
        const range = document.createRange();
        range.setStart(n, i);
        range.setEnd(n, j);
        const rects = [...range.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5);
        if (!rects.length) continue;
        const width = rects.reduce((t, r) => t + r.width, 0);
        let how = null;
        let drawn = width;
        let side = false;
        for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
          const cs = getComputedStyle(e);
          const clipsX = cs.overflowX !== "visible";
          const clipsY = cs.overflowY !== "visible";
          if (!clipsX && !clipsY) continue;
          const b = e.getBoundingClientRect();
          if (cs.overflowX === "auto" || cs.overflowX === "scroll") side = true;
          if (clipsX && !side) {
            const seen = rects.reduce((t, r) => t + Math.max(0, Math.min(r.right, b.right) - Math.max(r.left, b.left)), 0);
            // An ellipsis takes letters as soon as the words are wider than their box at all.
            const dots = cs.textOverflow === "ellipsis";
            if (seen < Math.min(drawn, width - (dots ? 0.1 : 1.5))) {
              drawn = seen;
              how = dots ? "ellipsis" : "clipped";
            }
          }
          // Lines folded past a clamp ("…" at the end of the last one shown).
          if (clipsY && cs.webkitLineClamp && cs.webkitLineClamp !== "none") {
            const seen = rects.filter((r) => r.top + r.height / 2 < b.bottom).reduce((t, r) => t + r.width, 0);
            if (seen < Math.min(drawn, width - 1.5)) {
              drawn = seen;
              how = "ellipsis";
            }
          }
          if (cs.position === "fixed") break;
        }
        if (!how && !side && rects.some((r) => r.right > innerWidth + 1.5 || r.left < -1.5)) {
          how = "off";
          drawn = rects.reduce((t, r) => t + Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)), 0);
        }
        if (!how) {
          // The place it's in: the first block around it that isn't the measured line itself (ui/fit-line.tsx).
          let box = el;
          while (box !== document.body && /^inline/.test(getComputedStyle(box).display)) box = box.parentElement;
          const b = box.getBoundingClientRect();
          if (b.width > 1 && !side && rects.some((r) => r.right > b.right + 2 || r.left < b.left - 2)) how = "over";
        }
        if (!how) {
          // At a space or after a hyphen is where a name may break.
          for (const word of name.matchAll(/[^\s-]+-?/g)) {
            const w = document.createRange();
            w.setStart(n, i + word.index);
            w.setEnd(n, i + word.index + word[0].length);
            const tops = [...w.getClientRects()].filter((r) => r.width > 0.5).map((r) => r.top);
            if (tops.length > 1 && Math.max(...tops) - Math.min(...tops) > 4) how = "broken";
          }
        }
        // None of it drawn: another week's pane of a pager, or a fold that's shut. Not a cut.
        if (!how || drawn < 0.5) continue;
        const hit = { name, how, of: Math.round((drawn / width) * 100) / 100, text: text.trim().slice(0, 80), at: where(el) };
        const key = [name, how, hit.at].join("\u0000");
        if (!out.has(key)) out.set(key, hit);
      }
    }
  }
  return [...out.values()];
};

async function cutIn(p, names) {
  return p.evaluate(cut, names);
}

const rows = () => {
  // A square that centres its face and its name on purpose (a pool's picks) isn't a row of faces.
  const centred = (face, cell) => {
    for (let e = face.parentElement; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.alignContent === "center" || (/flex/.test(cs.display) && cs.justifyContent === "center")) return true;
      if (e === cell) return false;
    }
    return false;
  };
  const out = [];
  for (const grid of document.querySelectorAll("*")) {
    if (!/grid$/.test(getComputedStyle(grid).display) || grid.children.length < 2) continue;
    const by = new Map();
    for (const c of grid.children) {
      const face = c.querySelector("img");
      const [a, b] = [c.getBoundingClientRect(), face?.getBoundingClientRect()];
      if (!b || !b.height || centred(face, c)) continue;
      by.set(Math.round(a.top), [...(by.get(Math.round(a.top)) ?? []), [c.innerText.trim().replace(/\s+/g, " ").slice(0, 40), b.top]]);
    }
    for (const row of by.values()) {
      const tops = row.map(([, t]) => t).sort((x, y) => x - y);
      const usual = tops[Math.floor(tops.length / 2)];
      // (A line of a name at most: faces a chart stands at different heights are meant to be.)
      for (const [words, t] of row) if (Math.abs(t - usual) > 3 && Math.abs(t - usual) < 20) out.push([words, Math.round((t - usual) * 10) / 10]);
    }
  }
  return out;
};
async function offLine(p) {
  return p.evaluate(rows).catch(() => []);
}

module.exports = { overlapsIn, overlapsDown, cutIn, offLine };
