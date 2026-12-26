// Dev-only: what a look at a screen would miss, for any script that shoots one (board-lab.js, game-board-shots.js): `await page.evaluate(faults)` answers a list of it, nothing where it's right.
// It reads whatever's on top: a sheet over a page, else the page.
/** What a look would miss: words cut off, words on words, anything wider than the phone. */
const faults = () => {
  const out = [];
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`sideways ${document.documentElement.scrollWidth}`);
  // What's on top: a page pushed over another, or a sheet over that.
  const sheet = [...document.querySelectorAll('[role="dialog"]')].filter((d) => d.checkVisibility({ visibilityProperty: true })).at(-1);
  const boxes = [];
  const walk = document.createTreeWalker(sheet ?? document.body, NodeFilter.SHOW_TEXT);
  for (let t = walk.nextNode(); t; t = walk.nextNode()) {
    const s = t.textContent.trim();
    const el = t.parentElement;
    if (!s || el.closest("script, style, .sr-only") || !el.checkVisibility({ opacityProperty: true })) continue;
    const r = document.createRange();
    r.selectNodeContents(t);
    const b = r.getBoundingClientRect();
    if (b.width < 2 || b.bottom < 0 || b.top > innerHeight) continue;
    if (b.right > innerWidth + 1 || b.left < -1) out.push(`off the side "${s.slice(0, 40)}"`);
    const cs = getComputedStyle(el);
    if (el.scrollWidth > el.clientWidth + 1 && cs.overflowX === "hidden" && cs.textOverflow === "ellipsis") out.push(`cut "${s.slice(0, 40)}"`);
    const mid = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, b.left + b.width / 2)), Math.min(innerHeight - 1, Math.max(0, b.top + b.height / 2)));
    if (mid && !el.contains(mid) && !mid.contains(el)) continue;
    boxes.push({ s: s.slice(0, 30), b });
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const [a, b] = [boxes[i].b, boxes[j].b];
    const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (w > 3 && h > 4) out.push(`on each other "${boxes[i].s}" / "${boxes[j].s}"`);
  }
  // A picture past the edge of the button it's in.
  for (const b of (sheet ?? document.body).querySelectorAll("button")) {
    const r = b.getBoundingClientRect();
    if (!r.width || !b.checkVisibility({ visibilityProperty: true })) continue;
    for (const x of b.querySelectorAll("img, svg, i")) {
      // (An arrow at the end of a row hangs over its edge by a hair, so it lines up with the ones that don't.)
      if (/(^|\s)-m[lrx]-/.test(x.getAttribute("class") ?? "")) continue;
      // (As much of it as shows: a photo's often bigger than the frame it's cut to.)
      let { left, right } = x.getBoundingClientRect();
      for (let up = x.parentElement; up && up !== b; up = up.parentElement) if (getComputedStyle(up).overflowX !== "visible") { const c = up.getBoundingClientRect(); left = Math.max(left, c.left); right = Math.min(right, c.right); }
      if (right - left > 2 && (left < r.left - 1 || right > r.right + 1) && !x.closest(".sr-only")) { out.push(`past its edge "${(b.innerText || b.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 30)}"`); break; }
    }
  }
  for (const i of document.images) if (i.complete && !i.naturalWidth) out.push(`no picture ${i.getAttribute("src").slice(0, 80)}`);
  return [...new Set(out)];
};

module.exports = { faults };
