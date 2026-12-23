// Dev-only: keep-season.js's second half: the run it played, drawn by the app's own wall (Games) in a browser, and the card's markup kept at each step of it.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the scripts */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { SEATS, RUN, KEPT, SEASON, arg } = require("./keep-season");

/** The card as it's drawn, less what only the app needs: its door (whose name says who's on whose team), what's folded away in it, and every mark a check
 *  reads but the ones its own styles go by. A seat's face is the page's own animal, yours left for whoever's looking. */
const cleanIn = (seats) => {
  const el = document.querySelector("[data-run-card]");
  if (!el) return null;
  const c = el.cloneNode(true);
  c.querySelectorAll("[data-loud], [data-run-card] > button, button, [data-game-card] > div, [data-place-chip], svg").forEach((x) => x.remove());
  const as = (x, tag) => {
    const y = document.createElement(tag);
    for (const k of ["class", "style"]) if (x.getAttribute(k)) y.setAttribute(k, x.getAttribute(k));
    y.append(...x.childNodes);
    x.replaceWith(y);
  };
  c.querySelectorAll("a").forEach((x) => as(x, "section"));
  for (const x of c.querySelectorAll("[data-face-of]")) {
    const seat = seats.find((y) => `${y.id}-face` === x.dataset.faceOf);
    const img = x.querySelector("img");
    if (!seat || !img) throw new Error(`no seat for ${x.dataset.faceOf}`);
    x.style.background = seat.colour ?? "";
    img.setAttribute("src", seat.animal ? `@a/${seat.animal}.svg` : "");
    img.removeAttribute("draggable");
    if (!seat.animal) x.setAttribute("data-yours", "");
  }
  const keep = new Set(["class", "style", "src", "alt", "data-game-card", "data-launch-name", "data-card-goal", "data-yours"]);
  // (Its room round it is the page's to give.)
  c.setAttribute("class", c.className.replace(/(^|\s)(mt-\S+|px-4)(?=\s|$)/g, ""));
  for (const x of [c, ...c.querySelectorAll("*")]) {
    for (const { name } of [...x.attributes]) if (!keep.has(name)) x.removeAttribute(name);
    for (const k of ["data-game-card", "data-launch-name", "data-card-goal"]) if (x.hasAttribute(k)) x.setAttribute(k, "");
    if (x.getAttribute("class")) x.setAttribute("class", x.getAttribute("class").trim().replace(/\s+/g, " "));
  }
  // A class's own marks as they're written, so the page's stylesheet finds them (both are fine in an attribute).
  return c.outerHTML.replaceAll("&amp;", "&").replaceAll("&gt;", ">");
};

async function draw() {
  const { open, BASE } = require("../dev-test/browser");
  const url = new URL(process.env.AUTH_DATABASE_URL);
  if (!/^restore_\w+$/.test(arg("db", ""))) throw new Error("--db=restore_<name>");
  url.pathname = `/${arg("db", "")}`;
  const db = new Pool({ connectionString: url.toString(), max: 2 });
  const token = crypto.randomBytes(16).toString("hex");
  const run = JSON.parse(fs.readFileSync(RUN, "utf8"));
  const on = arg("on", "");
  try {
    await db.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") SELECT $1, $2, id, now() + interval '1 hour', now(), now() FROM "user" WHERE username = $3`, [crypto.randomUUID(), token, arg("who", "")]);
    const b = await open({ width: Number(arg("w", 390)), height: 844, motion: "on" });
    const p = b.page;
    await p.context().addCookies([{ name: "better-auth.session_token", value: encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`), url: BASE }]);
    const list = { through: run.through, seats: SEATS.length, kinds: [{ id: SEASON.kind, picture: "cut" }], making: false };
    const answer = (at) => (new URL(at, BASE).searchParams.get("kind") ? { ...run, key: "kept", label: "", seasonId: on } : list);
    const ours = (at) => at.includes(`/seasons/${on}/what-ifs`);
    await p.context().route(/\/api\/(screen|seasons\/[^/]+\/what-ifs)/, async (r) => {
      const at = r.request().url();
      if (!at.includes("/api/screen")) return ours(at) ? r.fulfill({ json: answer(at) }) : r.fulfill({ json: { ...list, kinds: [] } });
      const res = await r.fetch();
      const d = await res.json();
      return r.fulfill({ response: res, json: { parts: d.parts.map(([k, status, x]) => (ours(k) ? [k, 200, answer(k)] : [k, status, x])) } });
    });
    await p.goto(`${BASE}/games`, { waitUntil: "load", timeout: 120_000 });
    // The wall's show, by its name's own button, till it's the one this run is laid on.
    for (let i = 0; i < 12 && !(await p.locator(`[data-wall-show="${on}"]`).count()); i++) {
      await p.locator("[data-wall-show]").waitFor({ timeout: 60_000 });
      await p.locator("[data-wall-show]").click();
      await p.waitForTimeout(700);
    }
    await p.waitForSelector("[data-run-card]", { timeout: 60_000 }).catch(async (e) => {
      await p.screenshot({ path: path.join(path.dirname(RUN), "stuck.png") });
      throw e;
    });
    // Each step as the app draws it, and how long it holds. What moves between two is the app's own transitions, which the page has.
    const steps = await p.evaluate(async ({ src, seats }) => {
      const clean = new Function("seats", `return (${src})(seats)`);
      document.querySelector("[data-run-card]").scrollIntoView({ block: "center" });
      const out = [];
      const t0 = performance.now();
      let last = null;
      while (performance.now() - t0 < 30_000) {
        const html = clean(seats);
        if (html && html !== last) out.push({ at: performance.now(), html: (last = html) });
        else if (out.length > 3 && performance.now() - out.at(-1).at > 4_000) break;
        await new Promise((f) => requestAnimationFrame(f));
      }
      return out.map((x, i) => ({ ms: Math.round((out[i + 1]?.at ?? x.at) - x.at), html: x.html }));
    }, { src: cleanIn.toString(), seats: SEATS });
    fs.writeFileSync(path.join(path.dirname(RUN), "steps.json"), JSON.stringify(steps, null, 1));
    console.log(`${steps.length} steps: ${steps.map((s) => `${s.ms} ms, ${s.html.length}`).join(" · ")}`);
    await p.screenshot({ path: path.join(path.dirname(RUN), "drawn.png") });
    await b.close();
  } finally {
    await db.query("DELETE FROM session WHERE token = $1", [token]);
    await db.end();
  }
  keep();
}

/** What's kept for the page: each step's markup and how long it holds, and who's in it, in the order they go. */
function keep() {
  const steps = JSON.parse(fs.readFileSync(path.join(path.dirname(RUN), "steps.json"), "utf8"));
  const run = JSON.parse(fs.readFileSync(RUN, "utf8"));
  const gone = run.weeks.at(-1).table.filter((x) => x.outAt != null).sort((a, b) => a.outAt - b.outAt).map((x) => ({ name: x.name, episode: x.outAt }));
  const cast = run.weeks[0].cast.flatMap((c) => c.name.split(" ").filter((w) => w.length > 2));
  const text = steps.map((x) => x.html.replace(/<[^>]+>/g, " ")).join(" ");
  const named = [...new Set(cast)].filter((w) => new RegExp(`\\b${w}\\b`).test(text) && !SEATS.some((x) => x.name === w));
  if (named.length) throw new Error(`the card names somebody on the show: ${named.join(", ")}`);
  fs.writeFileSync(KEPT, `${JSON.stringify({ show: "Survivor 49", from: run.from, to: run.through, gone, steps }, null, 1)}\n`);
  const zlib = require("zlib");
  console.log(`${path.relative(process.cwd(), KEPT)}: ${steps.length} steps, ${Math.round(zlib.gzipSync(fs.readFileSync(KEPT)).length / 102.4) / 10} KB compressed`);
}

module.exports = { draw, keep };
