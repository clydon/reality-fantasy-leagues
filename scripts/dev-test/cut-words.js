// Dev-only: what runs off the side of a phone, or is cut where it says something, and one word left by itself under a line of them. Required by ask-look.js and room-game.js, not run by itself:
//   const { cut } = require("./cut-words");   await cut(page) is a list of what's wrong with what's on it now, in words; empty when nothing is
/** What runs off the side, or is cut where it says something. */
const cut = (p) =>
  p.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`sideways ${document.documentElement.scrollWidth}`);
    for (const el of document.querySelectorAll("b,span,p,button,h2,small")) {
      const r = el.getBoundingClientRect();
      if (!r.width || !el.textContent.trim() || el.closest("[aria-hidden=true],.sr-only") || el.children.length) continue;
      if (r.right > innerWidth + 1 || r.left < -1) out.push(`off the side "${el.textContent.trim().slice(0, 40)}"`);
      const box = el.closest("button,dialog,[data-you-bar]")?.getBoundingClientRect();
      if (box && (r.right > box.right + 1 || r.left < box.left - 1)) out.push(`out of its box "${el.textContent.trim().slice(0, 40)}"`);
      if (getComputedStyle(el).textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1) out.push(`cut "${el.textContent.trim().slice(0, 40)}"`);
    }
    // One word by itself under a line of them.
    for (const el of document.querySelectorAll("dialog[open] h2 + p, [data-ask-one] b, [data-ask-waits] b")) {
      const g = document.createRange();
      g.selectNodeContents(el);
      const lines = [...new Set([...g.getClientRects()].map((r) => Math.round(r.top)))].length;
      const last = [...g.getClientRects()].at(-1);
      if (lines > 1 && last.width < el.getBoundingClientRect().width * 0.22) out.push(`a word by itself: "${el.textContent.trim().slice(0, 60)}"`);
    }
    return [...new Set(out)].slice(0, 6);
  });

module.exports = { cut };
